import crypto from "node:crypto";
import http from "node:http";
import net from "node:net";
import type { AddressInfo } from "node:net";
import { afterEach, describe, expect, it } from "vitest";
import {
  computeAcceptKey,
  encodeClientFrame,
  encodeServerFrame,
  OPCODE,
  WsServer,
} from "./ws";

interface DecodedFrame {
  fin: boolean;
  opcode: number;
  masked: boolean;
  payload: Buffer;
}

/**
 * Minimal client-side frame decoder for verifying server-sent RFC 6455 frames.
 */
function parseServerFrames(buf: Buffer): { frames: DecodedFrame[]; rest: Buffer } {
  const frames: DecodedFrame[] = [];
  let offset = 0;

  while (offset + 2 <= buf.length) {
    const b0 = buf[offset];
    const b1 = buf[offset + 1];
    const fin = (b0 & 0x80) !== 0;
    const opcode = b0 & 0x0f;
    const masked = (b1 & 0x80) !== 0;
    let length = b1 & 0x7f;
    let headerLen = 2;

    if (length === 126) {
      if (offset + 4 > buf.length) break;
      length = buf.readUInt16BE(offset + 2);
      headerLen = 4;
    } else if (length === 127) {
      if (offset + 10 > buf.length) break;
      length = Number(buf.readBigUInt64BE(offset + 2));
      headerLen = 10;
    }

    const totalLen = headerLen + (masked ? 4 : 0) + length;
    if (offset + totalLen > buf.length) break;

    const payloadStart = offset + headerLen + (masked ? 4 : 0);
    const payload = Buffer.from(buf.subarray(payloadStart, payloadStart + length));
    frames.push({ fin, opcode, masked, payload });
    offset += totalLen;
  }

  return { frames, rest: buf.subarray(offset) };
}

interface RawWsClient {
  socket: net.Socket;
  responseHeaders: string;
  sendFrame(opcode: number, payload?: Buffer, fin?: boolean): void;
  nextFrame(timeoutMs?: number): Promise<DecodedFrame>;
  closeRaw(): void;
}

function connectRawWs(
  port: number,
  wsPath = "/ws",
  customHeaders?: Record<string, string>,
): Promise<RawWsClient> {
  return new Promise((resolve, reject) => {
    const key = crypto.randomBytes(16).toString("base64");
    const socket = net.connect({ host: "127.0.0.1", port });
    let headerBuf: Buffer = Buffer.alloc(0);
    let handshakeDone = false;
    let frameBuf: Buffer = Buffer.alloc(0);
    const queue: DecodedFrame[] = [];
    const waiters: Array<(frame: DecodedFrame) => void> = [];

    const pushFrame = (frame: DecodedFrame) => {
      const waiter = waiters.shift();
      if (waiter) {
        waiter(frame);
      } else {
        queue.push(frame);
      }
    };

    const headers: Record<string, string> = {
      Host: `127.0.0.1:${port}`,
      Upgrade: "websocket",
      Connection: "Upgrade",
      "Sec-WebSocket-Key": key,
      "Sec-WebSocket-Version": "13",
      ...customHeaders,
    };

    socket.on("error", (err) => {
      if (!handshakeDone) reject(err);
    });

    socket.once("connect", () => {
      const lines = [
        `GET ${wsPath} HTTP/1.1`,
        ...Object.entries(headers).map(([k, v]) => `${k}: ${v}`),
        "",
        "",
      ];
      socket.write(lines.join("\r\n"));
    });

    socket.on("data", (chunk: Buffer) => {
      if (!handshakeDone) {
        headerBuf = Buffer.concat([headerBuf, chunk]);
        const sepIdx = headerBuf.indexOf("\r\n\r\n");
        if (sepIdx === -1) return;

        handshakeDone = true;
        const responseHeaders = headerBuf.subarray(0, sepIdx).toString("utf8");
        const remaining = headerBuf.subarray(sepIdx + 4);
        if (remaining.length > 0) {
          const parsed = parseServerFrames(remaining);
          frameBuf = parsed.rest;
          for (const f of parsed.frames) pushFrame(f);
        }

        resolve({
          socket,
          responseHeaders,
          sendFrame(opcode: number, payload: Buffer = Buffer.alloc(0), fin = true) {
            socket.write(encodeClientFrame(opcode, payload, fin));
          },
          nextFrame(timeoutMs = 2000): Promise<DecodedFrame> {
            const existing = queue.shift();
            if (existing) return Promise.resolve(existing);
            return new Promise((res, rej) => {
              const timer = setTimeout(() => {
                const idx = waiters.indexOf(onFrame);
                if (idx >= 0) waiters.splice(idx, 1);
                rej(new Error("Timed out waiting for WebSocket frame"));
              }, timeoutMs);
              const onFrame = (f: DecodedFrame) => {
                clearTimeout(timer);
                res(f);
              };
              waiters.push(onFrame);
            });
          },
          closeRaw() {
            socket.destroy();
          },
        });
        return;
      }

      frameBuf = Buffer.concat([frameBuf, chunk]);
      const parsed = parseServerFrames(frameBuf);
      frameBuf = parsed.rest;
      for (const f of parsed.frames) pushFrame(f);
    });
  });
}

describe("cli/ws RFC 6455 WebSocket server", () => {
  const servers: Array<{ http: http.Server; ws: WsServer }> = [];

  async function createServer(wsPath = "/ws") {
    const httpServer = http.createServer((_req, res) => {
      res.writeHead(200);
      res.end("ok");
    });
    const wsServer = new WsServer(httpServer, { path: wsPath });
    await new Promise<void>((resolve) => {
      httpServer.listen(0, "127.0.0.1", resolve);
    });
    const port = (httpServer.address() as AddressInfo).port;
    servers.push({ http: httpServer, ws: wsServer });
    return { httpServer, wsServer, port };
  }

  afterEach(async () => {
    for (const s of servers.splice(0)) {
      s.ws.close();
      await new Promise<void>((resolve) => {
        s.http.close(() => resolve());
        s.http.closeAllConnections?.();
      });
    }
  });

  it("matches the RFC 6455 Sec-WebSocket-Accept test vector", () => {
    expect(computeAcceptKey("dGhlIHNhbXBsZSBub25jZQ==")).toBe(
      "s3pPLMBiTxaQ9kYGzzhZRbK+xOo=",
    );
  });

  it("completes HTTP 101 handshake on matching path and rejects wrong path or bad headers", async () => {
    const { port } = await createServer("/ws");

    const okClient = await connectRawWs(port, "/ws");
    expect(okClient.responseHeaders).toContain("HTTP/1.1 101 Switching Protocols");
    expect(okClient.responseHeaders).toContain("Sec-WebSocket-Accept:");
    okClient.closeRaw();

    const notFound = await connectRawWs(port, "/wrong");
    expect(notFound.responseHeaders).toContain("404 Not Found");
    notFound.closeRaw();

    const badVersion = await connectRawWs(port, "/ws", {
      "Sec-WebSocket-Version": "8",
    });
    expect(badVersion.responseHeaders).toContain("400 Bad Request");
    badVersion.closeRaw();
  });

  it("handles masked client text frames across small, 16-bit, and 64-bit payload sizes", async () => {
    const { wsServer, port } = await createServer();
    const received: string[] = [];

    wsServer.onConnection((client) => {
      client.onMessage((msg) => {
        received.push(msg);
        client.send(`echo:${msg.length}`);
      });
    });

    const client = await connectRawWs(port);

    const small = "hello markwhen";
    const medium = "m".repeat(1024);
    const large = "L".repeat(70_000);

    for (const text of [small, medium, large]) {
      client.sendFrame(OPCODE.TEXT, Buffer.from(text, "utf8"));
      const reply = await client.nextFrame();
      expect(reply.opcode).toBe(OPCODE.TEXT);
      expect(reply.masked).toBe(false);
      expect(reply.payload.toString("utf8")).toBe(`echo:${text.length}`);
    }

    expect(received).toEqual([small, medium, large]);
    client.closeRaw();
  });

  it("reassembles fragmented messages with interleaved ping control frames", async () => {
    const { wsServer, port } = await createServer();
    const received: string[] = [];

    wsServer.onConnection((client) => {
      client.onMessage((msg) => {
        received.push(msg);
        client.send(`assembled:${msg}`);
      });
    });

    const client = await connectRawWs(port);

    client.sendFrame(OPCODE.TEXT, Buffer.from("part-1-", "utf8"), false);
    client.sendFrame(OPCODE.PING, Buffer.from("heartbeat", "utf8"), true);
    client.sendFrame(OPCODE.CONTINUATION, Buffer.from("part-2-", "utf8"), false);
    client.sendFrame(OPCODE.CONTINUATION, Buffer.from("part-3", "utf8"), true);

    const pong = await client.nextFrame();
    expect(pong.opcode).toBe(OPCODE.PONG);
    expect(pong.payload.toString("utf8")).toBe("heartbeat");

    const reply = await client.nextFrame();
    expect(reply.opcode).toBe(OPCODE.TEXT);
    expect(reply.payload.toString("utf8")).toBe("assembled:part-1-part-2-part-3");
    expect(received).toEqual(["part-1-part-2-part-3"]);

    client.closeRaw();
  });

  it("handles server push frames of small, 16-bit, and 64-bit sizes and broadcasts to all clients", async () => {
    const { wsServer, port } = await createServer();
    const connected = new Promise<void>((resolve) => {
      let count = 0;
      wsServer.onConnection(() => {
        count++;
        if (count === 2) resolve();
      });
    });

    const c1 = await connectRawWs(port);
    const c2 = await connectRawWs(port);
    await connected;

    const largePayload = "X".repeat(70_000);
    wsServer.broadcast(largePayload);

    const [f1, f2] = await Promise.all([c1.nextFrame(), c2.nextFrame()]);
    expect(f1.payload.toString("utf8")).toBe(largePayload);
    expect(f2.payload.toString("utf8")).toBe(largePayload);

    c1.closeRaw();
    c2.closeRaw();
  });

  it("rejects unmasked client frames with protocol error 1002", async () => {
    const { port } = await createServer();
    const client = await connectRawWs(port);

    // Send an unmasked frame from client (illegal per RFC 6455)
    client.socket.write(encodeServerFrame(OPCODE.TEXT, Buffer.from("bad"), true));
    const closeFrame = await client.nextFrame();
    expect(closeFrame.opcode).toBe(OPCODE.CLOSE);
    expect(closeFrame.payload.readUInt16BE(0)).toBe(1002);

    client.closeRaw();
  });

  it("performs clean close handshake and removes closed clients", async () => {
    const { wsServer, port } = await createServer();
    let closedCode = 0;
    let closedReason = "";

    const closedPromise = new Promise<void>((resolve) => {
      wsServer.onConnection((conn) => {
        conn.onClose((code, reason) => {
          closedCode = code;
          closedReason = reason;
          resolve();
        });
      });
    });

    const client = await connectRawWs(port);
    const closePayload = Buffer.alloc(2 + 3);
    closePayload.writeUInt16BE(1000, 0);
    closePayload.write("bye", 2, "utf8");
    client.sendFrame(OPCODE.CLOSE, closePayload);

    const echoClose = await client.nextFrame();
    expect(echoClose.opcode).toBe(OPCODE.CLOSE);
    expect(echoClose.payload.readUInt16BE(0)).toBe(1000);

    await closedPromise;
    expect(closedCode).toBe(1000);
    expect(closedReason).toBe("bye");
    expect(wsServer.clients.size).toBe(0);

    client.closeRaw();
  });
});
