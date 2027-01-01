import type {
  DateFormat,
  DateRangeIso,
  DateTimeGranularity,
  Event,
  EventGroup,
  Eventy,
  ParseResult,
  Path,
  Timeline,
} from "@markwhen/parser";
import type { ColorMap } from "@/core/colorMap";
import type { ViewThemePayload } from "@/Theme/tokens";

export const VIEW_PROTOCOL_VERSION = 2 as const;
export const VIEW_READY_TYPE = "mw:view:ready" as const;
export const VIEW_INIT_TYPE = "mw:view:init" as const;

export type EventPath = number[];

export type DisplayScale =
  | "second"
  | "quarterminute"
  | "minute"
  | "quarterhour"
  | "hour"
  | "day"
  | "month"
  | "year"
  | "decade";

export type Source = string;
export type Sourced<T extends Eventy> = T extends Event
  ? T & { source?: Source; originalPath?: Path }
  : T & {
      source?: Source;
      originalPath?: Path;
      children: Array<Sourced<Eventy>>;
    };

export interface DocumentState {
  key: string;
  path?: string;
  rawText?: string;
  parsed: Timeline | ParseResult;
  transformed?: Sourced<EventGroup>;
  colorMap: ColorMap;
}

export interface InteractionState {
  hoveringPath?: EventPath;
  detailPath?: EventPath;
}

export interface ViewInitialSnapshot {
  theme?: ViewThemePayload;
  document?: DocumentState;
  interaction?: InteractionState;
}

export interface KeystrokePayload {
  combo: string;
  key: string;
  code: string;
  altKey: boolean;
  ctrlKey: boolean;
  metaKey: boolean;
  shiftKey: boolean;
  repeat: boolean;
  location: number;
  type: "keydown" | "keyup";
}

export interface HostToViewEvents {
  theme: ViewThemePayload;
  document: DocumentState;
  interaction: InteractionState;
}

export interface BaseHostToViewRequests {
  jumpToPath: { path: EventPath };
  jumpToRange: { dateRangeIso: DateRangeIso };
}

export interface TimelineSpecificRequests {
  toggleMiniMap: void;
  toggleNowLine: void;
  startZoomingIn: void;
  startZoomingOut: void;
  stopZooming: void;
  autoCenter: void;
  collapseAll: void;
  expandAll: void;
  setMode: string;
}

export interface ViewToHostEvents {
  setHoveringPath: EventPath | undefined;
  setDetailPath: EventPath | undefined;
  keystroke: KeystrokePayload;
}

export interface ViewToHostRequests {
  getTheme: void;
  getDocument: void;
  getInteraction: void;
  showInEditor: EventPath;
  setText: {
    text: string;
    at?: {
      from: number;
      to: number;
    };
  };
  newEvent: {
    dateRangeIso: DateRangeIso;
    granularity?: DateTimeGranularity;
    immediate: boolean;
  };
  editEventDateRange: {
    path: EventPath;
    range: DateRangeIso;
    scale: DisplayScale;
    preferredInterpolationFormat: DateFormat | undefined;
  };
}

export interface ViewReadyMessage {
  type: typeof VIEW_READY_TYPE;
  protocolVersion: typeof VIEW_PROTOCOL_VERSION;
  instanceId?: string;
}

export interface ViewInitMessage {
  type: typeof VIEW_INIT_TYPE;
  protocolVersion: typeof VIEW_PROTOCOL_VERSION;
  sessionId: string;
  instanceId?: string;
  initial?: ViewInitialSnapshot;
}

export interface RpcRequest<T extends string = string, P = unknown> {
  protocolVersion: typeof VIEW_PROTOCOL_VERSION;
  sessionId?: string;
  id: string;
  kind: "request";
  type: T;
  params?: P;
}

export interface RpcError {
  code: string;
  message: string;
}

export interface RpcResponse<T extends string = string, R = unknown> {
  protocolVersion: typeof VIEW_PROTOCOL_VERSION;
  sessionId?: string;
  id: string;
  kind: "response";
  type: T;
  result?: R;
  error?: RpcError;
}

export interface RpcEvent<T extends string = string, P = unknown> {
  protocolVersion: typeof VIEW_PROTOCOL_VERSION;
  sessionId?: string;
  kind: "event";
  type: T;
  params: P;
}

export type ViewProtocolMessage = RpcRequest | RpcResponse | RpcEvent;

let fallbackCounter = 0;

export const createProtocolId = (prefix = "mw"): string => {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  fallbackCounter += 1;
  return `${prefix}_${Date.now().toString(36)}_${fallbackCounter.toString(36)}_${Math.random()
    .toString(36)
    .slice(2, 10)}`;
};

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;

export const isViewReadyMessage = (value: unknown): value is ViewReadyMessage =>
  isObject(value) &&
  value.type === VIEW_READY_TYPE &&
  value.protocolVersion === VIEW_PROTOCOL_VERSION &&
  (value.instanceId === undefined || typeof value.instanceId === "string");

export const isViewProtocolMessage = (
  value: unknown,
): value is ViewProtocolMessage => {
  if (
    !isObject(value) ||
    value.protocolVersion !== VIEW_PROTOCOL_VERSION ||
    typeof value.type !== "string"
  ) {
    return false;
  }
  if (value.kind === "event") {
    return true;
  }
  if (value.kind === "request" || value.kind === "response") {
    return typeof value.id === "string" && value.id.length > 0;
  }
  return false;
};

export type ViewToHostHandlers = {
  [K in keyof ViewToHostEvents]?: (params: ViewToHostEvents[K]) => void;
} & {
  [K in keyof ViewToHostRequests]?: (
    params: ViewToHostRequests[K],
  ) => unknown | Promise<unknown>;
};

export interface IframeOriginPolicy {
  expectedOrigin?: string;
  allowOpaqueOrigin?: boolean;
}

/**
 * Resolves the expected origin policy for a host-owned view iframe based on
 * its current `srcdoc` / `src` attributes and host location.
 */
export const resolveIframeOriginPolicy = (
  iframe: HTMLIFrameElement,
  hostWindow: Window,
): IframeOriginPolicy => {
  if (iframe.hasAttribute("srcdoc")) {
    return { allowOpaqueOrigin: true };
  }
  const srcAttr = iframe.getAttribute("src") || iframe.src;
  if (!srcAttr) {
    return {};
  }
  try {
    const parsed = new URL(srcAttr, hostWindow.location.href);
    if (
      parsed.protocol === "file:" &&
      hostWindow.location.protocol === "file:"
    ) {
      return { allowOpaqueOrigin: true };
    }
    if (parsed.protocol === "http:" || parsed.protocol === "https:") {
      return { expectedOrigin: parsed.origin, allowOpaqueOrigin: false };
    }
  } catch {
    return {};
  }
  return {};
};

export interface AttachIframeViewHostOptions {
  iframe: HTMLIFrameElement;
  expectedOrigin?: string;
  allowOpaqueOrigin?: boolean;
  resolveOriginPolicy?: () => IframeOriginPolicy;
  instanceId?: string;
  getInitialSnapshot?: () => ViewInitialSnapshot;
  handlers?: ViewToHostHandlers;
  onConnected?: (sessionId: string) => void;
  onRejectedReady?: (info: { origin: string; reason: string }) => void;
  hostWindow?: Window;
}

export interface ViewHostConnection<
  ViewSpecificRequests extends Record<string, unknown> = Record<string, never>,
> {
  pushTheme: (theme: ViewThemePayload) => void;
  pushDocument: (document: DocumentState) => void;
  pushInteraction: (interaction: InteractionState) => void;
  request: <
    K extends keyof (BaseHostToViewRequests & ViewSpecificRequests) & string,
  >(
    type: K,
    params?: (BaseHostToViewRequests & ViewSpecificRequests)[K],
  ) => Promise<unknown>;
  isConnected: () => boolean;
  sessionId: () => string | null;
  close: () => void;
}

/**
 * Attaches an origin-verified View Protocol v2 host to a single iframe.
 * Matches `@markwhen/view-client` v2 `attachIframeViewHost` without importing
 * unpublished npm packages so standalone `export:local` stays green.
 */
export const attachIframeViewHost = <
  ViewSpecificRequests extends Record<string, unknown> = Record<string, never>,
>(
  options: AttachIframeViewHostOptions,
): ViewHostConnection<ViewSpecificRequests> => {
  const hostWin =
    options.hostWindow ?? (typeof window !== "undefined" ? window : undefined);
  if (!hostWin) {
    throw new Error("attachIframeViewHost requires a browser window.");
  }

  let port: MessagePort | null = null;
  let activeSessionId: string | null = null;
  let closed = false;

  let latestTheme: ViewThemePayload | undefined;
  let latestDocument: DocumentState | undefined;
  let latestInteraction: InteractionState | undefined;

  const pendingCalls = new Map<
    string,
    { resolve: (value: unknown) => void; reject: (reason?: unknown) => void }
  >();

  const rejectAllPending = (message: string) => {
    for (const [id, entry] of pendingCalls) {
      entry.reject(new Error(message));
      pendingCalls.delete(id);
    }
  };

  const closePort = () => {
    if (port) {
      port.onmessage = null;
      port.close();
      port = null;
    }
    activeSessionId = null;
    rejectAllPending("View host connection closed or reset.");
  };

  const sendEvent = <T extends string, P>(type: T, params: P) => {
    if (!port || !activeSessionId || closed) {
      return;
    }
    const message: RpcEvent<T, P> = {
      protocolVersion: VIEW_PROTOCOL_VERSION,
      sessionId: activeSessionId,
      kind: "event",
      type,
      params,
    };
    port.postMessage(message);
  };

  const sendResponse = (
    id: string,
    type: string,
    result?: unknown,
    error?: { code: string; message: string },
  ) => {
    if (!port || !activeSessionId || closed) {
      return;
    }
    const response: RpcResponse = {
      protocolVersion: VIEW_PROTOCOL_VERSION,
      sessionId: activeSessionId,
      id,
      kind: "response",
      type,
      ...(error ? { error } : { result }),
    };
    port.postMessage(response);
  };

  const handlePortMessage = (event: MessageEvent) => {
    const msg = event.data;
    if (!isViewProtocolMessage(msg)) {
      return;
    }
    if (msg.sessionId && activeSessionId && msg.sessionId !== activeSessionId) {
      return;
    }

    if (msg.kind === "response") {
      const entry = pendingCalls.get(msg.id);
      if (!entry) {
        return;
      }
      pendingCalls.delete(msg.id);
      if (msg.error) {
        entry.reject(new Error(`${msg.error.code}: ${msg.error.message}`));
      } else {
        entry.resolve(msg.result);
      }
      return;
    }

    if (msg.kind === "event") {
      const handler = options.handlers?.[
        msg.type as keyof ViewToHostEvents
      ] as ((params: unknown) => void) | undefined;
      handler?.(msg.params);
      return;
    }

    if (msg.kind === "request") {
      const requestType = msg.type as keyof ViewToHostRequests;
      const builtInGetter = (): unknown => {
        if (requestType === "getTheme") {
          return latestTheme ?? options.getInitialSnapshot?.().theme;
        }
        if (requestType === "getDocument") {
          return latestDocument ?? options.getInitialSnapshot?.().document;
        }
        if (requestType === "getInteraction") {
          return (
            latestInteraction ?? options.getInitialSnapshot?.().interaction
          );
        }
        return undefined;
      };

      const handler = options.handlers?.[requestType] as
        | ((params: unknown) => unknown | Promise<unknown>)
        | undefined;

      if (
        !handler &&
        requestType !== "getTheme" &&
        requestType !== "getDocument" &&
        requestType !== "getInteraction"
      ) {
        sendResponse(msg.id, msg.type, undefined, {
          code: "method_not_found",
          message: `Unhandled host request "${msg.type}".`,
        });
        return;
      }

      Promise.resolve()
        .then(() => (handler ? handler(msg.params) : builtInGetter()))
        .then((result) => {
          sendResponse(msg.id, msg.type, result);
        })
        .catch((err) => {
          sendResponse(msg.id, msg.type, undefined, {
            code: "handler_error",
            message: err instanceof Error ? err.message : String(err),
          });
        });
    }
  };

  const handleWindowMessage = (event: MessageEvent) => {
    if (closed) {
      return;
    }
    if (!isViewReadyMessage(event.data)) {
      return;
    }

    const contentWindow = options.iframe.contentWindow;
    if (!contentWindow || event.source !== contentWindow) {
      return;
    }

    if (
      options.instanceId !== undefined &&
      event.data.instanceId !== options.instanceId
    ) {
      options.onRejectedReady?.({
        origin: event.origin,
        reason: `instanceId mismatch (expected ${options.instanceId}, got ${String(
          event.data.instanceId,
        )})`,
      });
      return;
    }

    const policy: IframeOriginPolicy = options.resolveOriginPolicy
      ? options.resolveOriginPolicy()
      : options.expectedOrigin !== undefined ||
          options.allowOpaqueOrigin !== undefined
        ? {
            expectedOrigin: options.expectedOrigin,
            allowOpaqueOrigin: options.allowOpaqueOrigin,
          }
        : resolveIframeOriginPolicy(options.iframe, hostWin);

    let targetOrigin: string;
    if (event.origin === "null") {
      if (!policy.allowOpaqueOrigin) {
        options.onRejectedReady?.({
          origin: event.origin,
          reason: "Opaque 'null' origin is not allowed for this view.",
        });
        return;
      }
      // Sandboxed srcdoc / local file frames have opaque origin "null";
      // transferring the MessagePort to the verified `contentWindow` requires "*".
      targetOrigin = "*";
    } else {
      if (!policy.expectedOrigin || event.origin !== policy.expectedOrigin) {
        options.onRejectedReady?.({
          origin: event.origin,
          reason: `Origin mismatch (expected ${String(
            policy.expectedOrigin,
          )}, got ${event.origin})`,
        });
        return;
      }
      targetOrigin = policy.expectedOrigin;
    }

    closePort();

    const channel = new MessageChannel();
    const sessionId = createProtocolId("mw_sess");
    activeSessionId = sessionId;
    port = channel.port1;
    port.onmessage = handlePortMessage;
    port.start();

    const providerInitial = options.getInitialSnapshot?.() ?? {};
    const initial: ViewInitialSnapshot = {
      theme: latestTheme ?? providerInitial.theme,
      document: latestDocument ?? providerInitial.document,
      interaction: latestInteraction ?? providerInitial.interaction,
    };

    const initMessage: ViewInitMessage = {
      type: VIEW_INIT_TYPE,
      protocolVersion: VIEW_PROTOCOL_VERSION,
      sessionId,
      ...(options.instanceId !== undefined
        ? { instanceId: options.instanceId }
        : {}),
      initial,
    };

    contentWindow.postMessage(initMessage, targetOrigin, [channel.port2]);
    options.onConnected?.(sessionId);
  };

  hostWin.addEventListener("message", handleWindowMessage);

  const pushTheme = (theme: ViewThemePayload) => {
    latestTheme = theme;
    sendEvent("theme", theme);
  };

  const pushDocument = (doc: DocumentState) => {
    latestDocument = doc;
    sendEvent("document", doc);
  };

  const pushInteraction = (interaction: InteractionState) => {
    latestInteraction = interaction;
    sendEvent("interaction", interaction);
  };

  const request = <
    K extends keyof (BaseHostToViewRequests & ViewSpecificRequests) & string,
  >(
    type: K,
    params?: (BaseHostToViewRequests & ViewSpecificRequests)[K],
  ): Promise<unknown> => {
    if (closed || !port || !activeSessionId) {
      return Promise.reject(
        new Error(`Cannot send "${type}": view channel is not connected.`),
      );
    }
    const id = createProtocolId("mw_rpc");
    const msg: RpcRequest<K, unknown> = {
      protocolVersion: VIEW_PROTOCOL_VERSION,
      sessionId: activeSessionId,
      id,
      kind: "request",
      type,
      params,
    };
    return new Promise((resolve, reject) => {
      pendingCalls.set(id, { resolve, reject });
      port!.postMessage(msg);
    });
  };

  const close = () => {
    if (closed) {
      return;
    }
    closed = true;
    hostWin.removeEventListener("message", handleWindowMessage);
    closePort();
  };

  return {
    pushTheme,
    pushDocument,
    pushInteraction,
    request,
    isConnected: () => !closed && port !== null && activeSessionId !== null,
    sessionId: () => activeSessionId,
    close,
  };
};
