import crypto from "node:crypto";
import { readFileSync, watch, type FSWatcher } from "node:fs";
import http from "node:http";
import type { AddressInfo } from "node:net";
import path from "node:path";
import {
  buildViewStates,
  renderSelfContainedHtml,
  type CliSort,
  type ThemeMode,
} from "../src/core/index";
import { resolveViewTemplate, type ResolvedViewTemplate } from "./views";
import { WsServer, type WsConnection } from "./ws";

export interface ServeOptions {
  filePath: string;
  view?: string;
  port?: number;
  host?: string;
  theme?: ThemeMode;
  title?: string;
  favicon?: string;
  sort?: CliSort;
  tags?: string[];
  includeUntagged?: boolean;
  cwd?: string;
  cliDir?: string;
  viewsDir?: string;
  env?: NodeJS.ProcessEnv;
  debounceMs?: number;
  onLog?: (message: string) => void;
  onError?: (message: string) => void;
}

export interface ServeHandle {
  readonly host: string;
  readonly port: number;
  readonly url: string;
  readonly wsUrl: string;
  readonly viewName: string;
  readonly filePath: string;
  close(): Promise<void>;
}

interface IncomingLpcMessage {
  id?: unknown;
  type?: unknown;
  request?: unknown;
  response?: unknown;
  params?: unknown;
}

function makeMessageId(): string {
  return `markwhen_${crypto.randomBytes(12).toString("hex")}`;
}

function formatHostForUrl(host: string): string {
  if (host.includes(":") && !host.startsWith("[")) {
    return `[${host}]`;
  }
  return host;
}

export async function startServeServer(
  options: ServeOptions,
): Promise<ServeHandle> {
  const filePath = path.resolve(options.cwd ?? process.cwd(), options.filePath);
  const host = options.host ?? "127.0.0.1";
  const requestedPort = options.port ?? 3000;
  const isDark = (options.theme ?? "light") === "dark";
  const debounceMs = options.debounceMs ?? 80;

  let lastRawText = readFileSync(filePath, "utf8");
  let currentState = buildViewStates(lastRawText, {
    sort: options.sort,
    tags: options.tags,
    includeUntagged: options.includeUntagged,
    isDark,
  });

  let currentView: ResolvedViewTemplate = resolveViewTemplate({
    view: options.view,
    parsed: currentState.parsed,
    cwd: options.cwd,
    cliDir: options.cliDir,
    viewsDir: options.viewsDir,
    env: options.env,
  });

  let actualPort = requestedPort;
  let url = "";
  let wsUrl = "";

  const httpServer = http.createServer((req, res) => {
    const method = (req.method ?? "GET").toUpperCase();
    const pathname = new URL(req.url ?? "/", "http://localhost").pathname;

    if (method !== "GET" && method !== "HEAD") {
      res.writeHead(405, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("Method Not Allowed");
      return;
    }

    if (pathname === "/" || pathname === "/index.html") {
      const html = renderSelfContainedHtml(
        currentView.templateHtml,
        {
          markwhenState: currentState.markwhenState,
          appState: currentState.appState,
        },
        {
          title: options.title,
          favicon: options.favicon,
          wssUrl: wsUrl,
        },
      );
      res.writeHead(200, {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "no-store",
      });
      if (method === "HEAD") {
        res.end();
      } else {
        res.end(html);
      }
      return;
    }

    if (pathname === "/favicon.ico") {
      res.writeHead(204);
      res.end();
      return;
    }

    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Not Found");
  });

  const wsServer = new WsServer(httpServer, { path: "/ws" });

  const handleClientMessage = (client: WsConnection, raw: string) => {
    let message: IncomingLpcMessage;
    try {
      message = JSON.parse(raw) as IncomingLpcMessage;
    } catch {
      return;
    }

    if (!message || typeof message !== "object") {
      return;
    }

    // Ignore responses to host-initiated requests (prevents ping-pong loops).
    if (message.response === true) {
      return;
    }

    if (
      message.request !== true ||
      typeof message.id !== "string" ||
      typeof message.type !== "string"
    ) {
      return;
    }

    if (message.type === "appState") {
      // Reply to resolve the client's postRequest("appState") promise,
      // AND proactively push a request so view-client invokes listeners.appState.
      client.send(
        JSON.stringify({
          id: message.id,
          type: "appState",
          response: true,
          params: currentState.appState,
        }),
      );
      client.send(
        JSON.stringify({
          id: makeMessageId(),
          type: "appState",
          request: true,
          params: currentState.appState,
        }),
      );
      return;
    }

    if (message.type === "markwhenState") {
      // Reply to resolve the client's postRequest("markwhenState") promise,
      // AND proactively push a request so view-client invokes listeners.markwhenState.
      client.send(
        JSON.stringify({
          id: message.id,
          type: "markwhenState",
          response: true,
          params: currentState.markwhenState,
        }),
      );
      client.send(
        JSON.stringify({
          id: makeMessageId(),
          type: "markwhenState",
          request: true,
          params: currentState.markwhenState,
        }),
      );
      return;
    }

    // Acknowledge view interaction requests (setHoveringPath, setDetailPath,
    // setText, showInEditor, newEvent, editEventDateRange, keystroke, etc.)
    // cleanly so the view's pending promise never hangs or times out.
    client.send(
      JSON.stringify({
        id: message.id,
        type: message.type,
        response: true,
      }),
    );
  };

  wsServer.onConnection((client) => {
    client.onMessage((raw) => handleClientMessage(client, raw));
  });

  await new Promise<void>((resolve, reject) => {
    const onError = (err: Error) => {
      httpServer.off("listening", onListening);
      reject(err);
    };
    const onListening = () => {
      httpServer.off("error", onError);
      resolve();
    };
    httpServer.once("error", onError);
    httpServer.once("listening", onListening);
    httpServer.listen(requestedPort, host);
  });

  const addr = httpServer.address() as AddressInfo;
  actualPort = addr.port;
  const formattedHost = formatHostForUrl(host);
  url = `http://${formattedHost}:${actualPort}`;
  wsUrl = `ws://${formattedHost}:${actualPort}/ws`;

  // Watch the parent directory and filter by basename so atomic saves
  // (write temp file + rename over target) continue to trigger updates.
  const watchDir = path.dirname(filePath);
  const targetBasename = path.basename(filePath);
  let debounceTimer: ReturnType<typeof setTimeout> | null = null;
  let closed = false;

  const reloadAndBroadcast = () => {
    if (closed) return;
    let nextRawText: string;
    try {
      nextRawText = readFileSync(filePath, "utf8");
    } catch (err) {
      const code = (err as NodeJS.ErrnoException)?.code;
      // File may be momentarily absent during an atomic rename; wait for next event.
      if (code === "ENOENT") return;
      options.onError?.(
        `Failed to read ${filePath}: ${err instanceof Error ? err.message : String(err)}`,
      );
      return;
    }

    if (nextRawText === lastRawText) {
      return;
    }
    lastRawText = nextRawText;

    try {
      currentState = buildViewStates(nextRawText, {
        sort: options.sort,
        tags: options.tags,
        includeUntagged: options.includeUntagged,
        isDark,
      });

      if (!options.view) {
        currentView = resolveViewTemplate({
          parsed: currentState.parsed,
          cwd: options.cwd,
          cliDir: options.cliDir,
          viewsDir: options.viewsDir,
          env: options.env,
        });
      }
    } catch (err) {
      options.onError?.(
        `Failed to update state for ${filePath}: ${err instanceof Error ? err.message : String(err)}`,
      );
      return;
    }

    wsServer.broadcast(
      JSON.stringify({
        id: makeMessageId(),
        type: "markwhenState",
        request: true,
        params: currentState.markwhenState,
      }),
    );
    wsServer.broadcast(
      JSON.stringify({
        id: makeMessageId(),
        type: "appState",
        request: true,
        params: currentState.appState,
      }),
    );
    options.onLog?.(`Reloaded ${targetBasename}`);
  };

  let watcher: FSWatcher | null = null;
  try {
    watcher = watch(watchDir, (_eventType, filename) => {
      if (closed) return;
      if (filename && filename.toString() !== targetBasename) {
        return;
      }
      if (debounceTimer) {
        clearTimeout(debounceTimer);
      }
      debounceTimer = setTimeout(() => {
        debounceTimer = null;
        reloadAndBroadcast();
      }, debounceMs);
    });
    watcher.on("error", (err) => {
      options.onError?.(`File watcher error: ${err.message}`);
    });
  } catch (err) {
    options.onError?.(
      `Could not watch ${watchDir}: ${err instanceof Error ? err.message : String(err)}`,
    );
  }

  let closePromise: Promise<void> | null = null;

  const close = (): Promise<void> => {
    if (closePromise) return closePromise;
    closed = true;

    if (debounceTimer) {
      clearTimeout(debounceTimer);
      debounceTimer = null;
    }
    if (watcher) {
      try {
        watcher.close();
      } catch {
        // Ignore
      }
      watcher = null;
    }

    wsServer.close();

    closePromise = new Promise<void>((resolve) => {
      httpServer.close(() => {
        resolve();
      });
      if (typeof httpServer.closeAllConnections === "function") {
        httpServer.closeAllConnections();
      }
    });

    return closePromise;
  };

  return {
    host,
    port: actualPort,
    url,
    wsUrl,
    get viewName() {
      return currentView.viewName;
    },
    filePath,
    close,
  };
}
