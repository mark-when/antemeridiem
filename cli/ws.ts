import crypto from "node:crypto";
import type http from "node:http";
import type { Duplex } from "node:stream";

const WS_MAGIC_GUID = "258EAFA5-E914-47DA-95CA-C5AB0DC85B11";
const DEFAULT_MAX_PAYLOAD_BYTES = 32 * 1024 * 1024; // 32 MiB

export const OPCODE = {
  CONTINUATION: 0x0,
  TEXT: 0x1,
  BINARY: 0x2,
  CLOSE: 0x8,
  PING: 0x9,
  PONG: 0xa,
} as const;

export type WsMessageHandler = (data: string) => void;
export type WsBinaryHandler = (data: Buffer) => void;
export type WsCloseHandler = (code: number, reason: string) => void;
export type WsErrorHandler = (error: Error) => void;
export type WsPongHandler = (payload: Buffer) => void;

export interface WsServerOptions {
  path?: string;
  maxPayloadBytes?: number;
}

/**
 * Compute RFC 6455 Sec-WebSocket-Accept header value.
 */
export function computeAcceptKey(secWebSocketKey: string): string {
  return crypto
    .createHash("sha1")
    .update(secWebSocketKey.trim() + WS_MAGIC_GUID)
    .digest("base64");
}

/**
 * Encode an unmasked server-to-client WebSocket frame (RFC 6455 Section 5.2).
 */
export function encodeServerFrame(
  opcode: number,
  payload: Buffer = Buffer.alloc(0),
  fin = true,
): Buffer {
  const length = payload.length;
  let headerLength = 2;
  if (length >= 126 && length <= 0xffff) {
    headerLength = 4;
  } else if (length > 0xffff) {
    headerLength = 10;
  }

  const frame = Buffer.allocUnsafe(headerLength + length);
  frame[0] = (fin ? 0x80 : 0x00) | (opcode & 0x0f);

  if (length < 126) {
    frame[1] = length;
  } else if (length <= 0xffff) {
    frame[1] = 126;
    frame.writeUInt16BE(length, 2);
  } else {
    frame[1] = 127;
    frame.writeBigUInt64BE(BigInt(length), 2);
  }

  if (length > 0) {
    payload.copy(frame, headerLength);
  }

  return frame;
}

/**
 * Encode a masked client-to-server WebSocket frame (useful for tests/clients).
 */
export function encodeClientFrame(
  opcode: number,
  payload: Buffer = Buffer.alloc(0),
  fin = true,
  maskKey?: Buffer,
): Buffer {
  const key = maskKey ?? crypto.randomBytes(4);
  if (key.length !== 4) {
    throw new Error("WebSocket mask key must be 4 bytes");
  }

  const length = payload.length;
  let headerLength = 2;
  if (length >= 126 && length <= 0xffff) {
    headerLength = 4;
  } else if (length > 0xffff) {
    headerLength = 10;
  }

  const frame = Buffer.allocUnsafe(headerLength + 4 + length);
  frame[0] = (fin ? 0x80 : 0x00) | (opcode & 0x0f);

  if (length < 126) {
    frame[1] = 0x80 | length;
  } else if (length <= 0xffff) {
    frame[1] = 0x80 | 126;
    frame.writeUInt16BE(length, 2);
  } else {
    frame[1] = 0x80 | 127;
    frame.writeBigUInt64BE(BigInt(length), 2);
  }

  key.copy(frame, headerLength);

  const dataOffset = headerLength + 4;
  for (let i = 0; i < length; i++) {
    frame[dataOffset + i] = payload[i] ^ key[i & 3];
  }

  return frame;
}

function buildClosePayload(code?: number, reason?: string): Buffer {
  if (code === undefined) {
    return Buffer.alloc(0);
  }
  const reasonBuf = reason ? Buffer.from(reason, "utf8") : Buffer.alloc(0);
  const payload = Buffer.allocUnsafe(2 + reasonBuf.length);
  payload.writeUInt16BE(code, 0);
  reasonBuf.copy(payload, 2);
  return payload;
}

export class WsConnection {
  private readonly socket: Duplex;
  private readonly maxPayloadBytes: number;
  private buffer: Buffer = Buffer.alloc(0);
  private fragmentedOpcode: number | null = null;
  private fragmentedChunks: Buffer[] = [];
  private fragmentedLength = 0;
  private closed = false;
  private closeFrameSent = false;

  private readonly messageHandlers = new Set<WsMessageHandler>();
  private readonly binaryHandlers = new Set<WsBinaryHandler>();
  private readonly closeHandlers = new Set<WsCloseHandler>();
  private readonly errorHandlers = new Set<WsErrorHandler>();
  private readonly pongHandlers = new Set<WsPongHandler>();

  constructor(
    socket: Duplex,
    initialHead: Buffer,
    maxPayloadBytes = DEFAULT_MAX_PAYLOAD_BYTES,
  ) {
    this.socket = socket;
    this.maxPayloadBytes = maxPayloadBytes;

    socket.on("data", this.handleData);
    socket.on("end", this.handleEnd);
    socket.on("close", this.handleSocketClose);
    socket.on("error", this.handleSocketError);

    if (initialHead.length > 0) {
      this.handleData(initialHead);
    }
  }

  get isOpen(): boolean {
    return !this.closed && !this.socket.destroyed && this.socket.writable;
  }

  onMessage(handler: WsMessageHandler): () => void {
    this.messageHandlers.add(handler);
    return () => this.messageHandlers.delete(handler);
  }

  onBinary(handler: WsBinaryHandler): () => void {
    this.binaryHandlers.add(handler);
    return () => this.binaryHandlers.delete(handler);
  }

  onClose(handler: WsCloseHandler): () => void {
    this.closeHandlers.add(handler);
    return () => this.closeHandlers.delete(handler);
  }

  onError(handler: WsErrorHandler): () => void {
    this.errorHandlers.add(handler);
    return () => this.errorHandlers.delete(handler);
  }

  onPong(handler: WsPongHandler): () => void {
    this.pongHandlers.add(handler);
    return () => this.pongHandlers.delete(handler);
  }

  send(text: string): void {
    if (!this.isOpen) return;
    const payload = Buffer.from(text, "utf8");
    this.writeFrame(OPCODE.TEXT, payload);
  }

  sendBinary(data: Buffer): void {
    if (!this.isOpen) return;
    this.writeFrame(OPCODE.BINARY, data);
  }

  ping(payload?: Buffer | string): void {
    if (!this.isOpen) return;
    const buf =
      payload === undefined
        ? Buffer.alloc(0)
        : typeof payload === "string"
          ? Buffer.from(payload, "utf8")
          : payload;
    this.writeFrame(OPCODE.PING, buf);
  }

  close(code = 1000, reason = "", destroyAfterFlush = false): void {
    if (this.closed) return;
    const canWrite =
      !this.closeFrameSent && !this.socket.destroyed && this.socket.writable;
    if (canWrite) {
      this.closeFrameSent = true;
      const frame = encodeServerFrame(
        OPCODE.CLOSE,
        buildClosePayload(code, reason),
        true,
      );
      this.finalizeClose(code, reason);
      try {
        if (destroyAfterFlush) {
          this.socket.end(frame, () => {
            if (!this.socket.destroyed) {
              this.socket.destroy();
            }
          });
        } else {
          this.socket.end(frame);
        }
      } catch {
        if (!this.socket.destroyed) {
          this.socket.destroy();
        }
      }
      return;
    }

    this.finalizeClose(code, reason);
    try {
      if (destroyAfterFlush) {
        this.socket.destroy();
      } else {
        this.socket.end();
      }
    } catch {
      // Ignore errors while closing
    }
  }

  private writeFrame(opcode: number, payload: Buffer): void {
    if (this.socket.destroyed || !this.socket.writable) return;
    try {
      this.socket.write(encodeServerFrame(opcode, payload, true));
    } catch (err) {
      this.emitError(err instanceof Error ? err : new Error(String(err)));
    }
  }

  private handleData = (chunk: Buffer): void => {
    if (this.closed) return;
    this.buffer =
      this.buffer.length === 0 ? chunk : Buffer.concat([this.buffer, chunk]);
    this.drainFrames();
  };

  private handleEnd = (): void => {
    this.finalizeClose(1006, "");
    if (!this.socket.destroyed) {
      this.socket.destroy();
    }
  };

  private handleSocketClose = (): void => {
    this.finalizeClose(1006, "");
  };

  private handleSocketError = (err: Error): void => {
    if (this.closed) {
      // Swallow post-close socket errors (e.g. ECONNRESET from abrupt peer teardown)
      return;
    }
    this.emitError(err);
    this.finalizeClose(1006, err.message);
    if (!this.socket.destroyed) {
      this.socket.destroy();
    }
  };

  private emitError(err: Error): void {
    for (const handler of this.errorHandlers) {
      handler(err);
    }
  }

  private finalizeClose(code: number, reason: string): void {
    if (this.closed) return;
    this.closed = true;
    this.buffer = Buffer.alloc(0);
    this.fragmentedChunks = [];
    this.fragmentedOpcode = null;
    this.fragmentedLength = 0;

    this.socket.off("data", this.handleData);
    this.socket.off("end", this.handleEnd);
    this.socket.off("close", this.handleSocketClose);
    // Keep handleSocketError attached so late TCP errors (e.g. ECONNRESET) never
    // bubble as uncaught exceptions while the socket finishes tearing down.

    for (const handler of this.closeHandlers) {
      handler(code, reason);
    }
  }

  private failProtocol(code: number, reason: string): void {
    this.close(code, reason, true);
  }

  private drainFrames(): void {
    while (!this.closed) {
      if (this.buffer.length < 2) {
        return;
      }

      const firstByte = this.buffer[0];
      const secondByte = this.buffer[1];

      const fin = (firstByte & 0x80) !== 0;
      const rsv = firstByte & 0x70;
      const opcode = firstByte & 0x0f;
      const masked = (secondByte & 0x80) !== 0;
      let payloadLength = secondByte & 0x7f;

      if (rsv !== 0) {
        this.failProtocol(1002, "Unexpected RSV bits");
        return;
      }

      // RFC 6455 Section 5.1: all frames from client to server MUST be masked.
      if (!masked) {
        this.failProtocol(1002, "Client frames must be masked");
        return;
      }

      const isControl = (opcode & 0x08) !== 0;
      if (isControl && (!fin || payloadLength > 125)) {
        this.failProtocol(1002, "Invalid control frame");
        return;
      }

      let offset = 2;
      if (payloadLength === 126) {
        if (this.buffer.length < 4) return;
        payloadLength = this.buffer.readUInt16BE(2);
        offset = 4;
      } else if (payloadLength === 127) {
        if (this.buffer.length < 10) return;
        const bigLen = this.buffer.readBigUInt64BE(2);
        if (bigLen > BigInt(this.maxPayloadBytes)) {
          this.failProtocol(1009, "Payload too large");
          return;
        }
        payloadLength = Number(bigLen);
        offset = 10;
      }

      if (payloadLength > this.maxPayloadBytes) {
        this.failProtocol(1009, "Payload too large");
        return;
      }

      const totalLength = offset + 4 + payloadLength;
      if (this.buffer.length < totalLength) {
        return;
      }

      const maskKey = this.buffer.subarray(offset, offset + 4);
      const maskedPayload = this.buffer.subarray(offset + 4, totalLength);
      const payload = Buffer.allocUnsafe(payloadLength);
      for (let i = 0; i < payloadLength; i++) {
        payload[i] = maskedPayload[i] ^ maskKey[i & 3];
      }

      this.buffer =
        totalLength === this.buffer.length
          ? Buffer.alloc(0)
          : this.buffer.subarray(totalLength);

      this.handleFrame(fin, opcode, payload);
    }
  }

  private handleFrame(fin: boolean, opcode: number, payload: Buffer): void {
    // Control frames may be interleaved between fragmented data frames.
    if (opcode === OPCODE.PING) {
      this.writeFrame(OPCODE.PONG, payload);
      return;
    }

    if (opcode === OPCODE.PONG) {
      for (const handler of this.pongHandlers) {
        handler(payload);
      }
      return;
    }

    if (opcode === OPCODE.CLOSE) {
      let code = 1005;
      let reason = "";
      if (payload.length === 1) {
        this.failProtocol(1002, "Invalid close payload");
        return;
      }
      if (payload.length >= 2) {
        code = payload.readUInt16BE(0);
        reason = payload.subarray(2).toString("utf8");
      }
      const canEcho =
        !this.closeFrameSent && !this.socket.destroyed && this.socket.writable;
      if (canEcho) {
        this.closeFrameSent = true;
        const echoPayload =
          payload.length >= 2 ? buildClosePayload(code, reason) : Buffer.alloc(0);
        const frame = encodeServerFrame(OPCODE.CLOSE, echoPayload, true);
        this.finalizeClose(code, reason);
        try {
          this.socket.end(frame, () => {
            if (!this.socket.destroyed) {
              this.socket.destroy();
            }
          });
        } catch {
          if (!this.socket.destroyed) {
            this.socket.destroy();
          }
        }
        return;
      }
      this.finalizeClose(code, reason);
      if (!this.socket.destroyed) {
        this.socket.destroy();
      }
      return;
    }

    if (opcode === OPCODE.TEXT || opcode === OPCODE.BINARY) {
      if (this.fragmentedOpcode !== null) {
        this.failProtocol(1002, "Expected continuation frame");
        return;
      }
      if (fin) {
        this.dispatchDataMessage(opcode, payload);
      } else {
        this.fragmentedOpcode = opcode;
        this.fragmentedChunks = [payload];
        this.fragmentedLength = payload.length;
      }
      return;
    }

    if (opcode === OPCODE.CONTINUATION) {
      if (this.fragmentedOpcode === null) {
        this.failProtocol(1002, "Unexpected continuation frame");
        return;
      }
      this.fragmentedLength += payload.length;
      if (this.fragmentedLength > this.maxPayloadBytes) {
        this.failProtocol(1009, "Message too large");
        return;
      }
      this.fragmentedChunks.push(payload);
      if (fin) {
        const assembled = Buffer.concat(
          this.fragmentedChunks,
          this.fragmentedLength,
        );
        const messageOpcode = this.fragmentedOpcode;
        this.fragmentedOpcode = null;
        this.fragmentedChunks = [];
        this.fragmentedLength = 0;
        this.dispatchDataMessage(messageOpcode, assembled);
      }
      return;
    }

    this.failProtocol(1002, `Unsupported opcode ${opcode}`);
  }

  private dispatchDataMessage(opcode: number, payload: Buffer): void {
    if (opcode === OPCODE.TEXT) {
      const text = payload.toString("utf8");
      for (const handler of this.messageHandlers) {
        handler(text);
      }
    } else if (opcode === OPCODE.BINARY) {
      for (const handler of this.binaryHandlers) {
        handler(payload);
      }
    }
  }
}

function rejectUpgrade(socket: Duplex, statusCode: number, reason: string): void {
  socket.on("error", () => {
    // Ignore socket errors during upgrade rejection
  });
  if (!socket.destroyed && socket.writable) {
    socket.end(
      `HTTP/1.1 ${statusCode} ${reason}\r\nConnection: close\r\nContent-Length: 0\r\n\r\n`,
      () => {
        if (!socket.destroyed) {
          socket.destroy();
        }
      },
    );
  } else if (!socket.destroyed) {
    socket.destroy();
  }
}

export class WsServer {
  readonly clients = new Set<WsConnection>();
  private readonly server: http.Server;
  private readonly path: string;
  private readonly maxPayloadBytes: number;
  private readonly connectionHandlers = new Set<
    (client: WsConnection, req: http.IncomingMessage) => void
  >();

  constructor(server: http.Server, options: WsServerOptions = {}) {
    this.server = server;
    this.path = options.path ?? "/ws";
    this.maxPayloadBytes = options.maxPayloadBytes ?? DEFAULT_MAX_PAYLOAD_BYTES;

    this.server.on("upgrade", this.handleUpgrade);
  }

  onConnection(
    handler: (client: WsConnection, req: http.IncomingMessage) => void,
  ): () => void {
    this.connectionHandlers.add(handler);
    return () => this.connectionHandlers.delete(handler);
  }

  broadcast(text: string): void {
    for (const client of this.clients) {
      if (client.isOpen) {
        client.send(text);
      }
    }
  }

  close(): void {
    this.server.off("upgrade", this.handleUpgrade);
    for (const client of [...this.clients]) {
      client.close(1001, "Server shutting down", true);
    }
    this.clients.clear();
  }

  private handleUpgrade = (
    req: http.IncomingMessage,
    socket: Duplex,
    head: Buffer,
  ): void => {
    const pathname = new URL(req.url ?? "/", "http://localhost").pathname;
    if (pathname !== this.path) {
      rejectUpgrade(socket, 404, "Not Found");
      return;
    }

    const upgradeHeader = String(req.headers.upgrade ?? "").toLowerCase();
    const connectionHeader = String(req.headers.connection ?? "").toLowerCase();
    const secKey = req.headers["sec-websocket-key"];
    const secVersion = req.headers["sec-websocket-version"];

    const hasUpgradeToken = connectionHeader
      .split(",")
      .some((part) => part.trim() === "upgrade");

    if (
      upgradeHeader !== "websocket" ||
      !hasUpgradeToken ||
      typeof secKey !== "string" ||
      secKey.trim().length === 0 ||
      secVersion !== "13"
    ) {
      rejectUpgrade(socket, 400, "Bad Request");
      return;
    }

    const acceptKey = computeAcceptKey(secKey);
    const responseHeaders = [
      "HTTP/1.1 101 Switching Protocols",
      "Upgrade: websocket",
      "Connection: Upgrade",
      `Sec-WebSocket-Accept: ${acceptKey}`,
      "",
      "",
    ].join("\r\n");

    socket.write(responseHeaders);

    const client = new WsConnection(socket, head, this.maxPayloadBytes);
    this.clients.add(client);
    client.onClose(() => {
      this.clients.delete(client);
    });

    for (const handler of this.connectionHandlers) {
      handler(client, req);
    }
  };
}
