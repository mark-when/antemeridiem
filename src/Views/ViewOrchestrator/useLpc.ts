import type {
  DateFormat,
  DateRangeIso,
  DateTimeGranularity,
} from "@markwhen/parser";
import { getCurrentScope, onScopeDispose, toRaw, watch, type Ref } from "vue";
import type { DisplayScale } from "@/Markwhen/utilities/dateTimeUtilities";
import type {
  AppState,
  DocumentState,
  EventPath,
  InteractionState,
  MarkwhenState,
  ViewThemePayload,
} from "./useStateSerializer";
import {
  attachIframeViewHost,
  type BaseHostToViewRequests,
  type KeystrokePayload,
  type TimelineSpecificRequests,
  type ViewHostConnection,
  type ViewInitialSnapshot,
  type ViewToHostHandlers,
} from "./viewProtocolV2";

export type { KeystrokePayload };

export interface MessageTypes {
  appState: AppState;
  markwhenState: MarkwhenState;
  theme: ViewThemePayload;
  document: DocumentState;
  interaction: InteractionState;
  setHoveringPath: EventPath;
  setDetailPath: EventPath;
  key: string;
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
  jumpToPath: {
    path: EventPath;
  };
  jumpToRange: {
    dateRangeIso: DateRangeIso;
  };
  keystroke: KeystrokePayload;
  getTheme: void;
  getDocument: void;
  getInteraction: void;
}

export type TimelineSpecificMessages = TimelineSpecificRequests;

export type MessageType<ViewSpecificMessageTypes> = keyof (MessageTypes &
  ViewSpecificMessageTypes);
export type MessageParam<VSMT, T extends MessageType<VSMT>> = (MessageTypes &
  VSMT)[T];

export interface Message<VSMT, T extends MessageType<VSMT>> {
  type: T;
  request?: boolean;
  response?: boolean;
  id: string;
  params?: MessageParam<VSMT, T>;
}

export type MessageListeners<VSMT> = {
  [Property in MessageType<VSMT>]?: (
    event: (MessageTypes & VSMT)[Property],
  ) => any;
};

export const getNonce = () => {
  let text = "";
  const possible =
    "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
  for (let i = 0; i < 32; i++) {
    text += possible.charAt(Math.floor(Math.random() * possible.length));
  }
  return text;
};

const toCloneable = <T>(value: T): T => {
  const raw = toRaw(value);
  if (raw === null || raw === undefined || typeof raw !== "object") {
    return raw;
  }
  if (raw instanceof Date) {
    return new Date(raw.getTime()) as unknown as T;
  }
  if (Array.isArray(raw)) {
    return raw.map((item) => toCloneable(item)) as unknown as T;
  }
  const out: Record<string, unknown> = {};
  for (const [key, entry] of Object.entries(raw)) {
    if (typeof entry === "function" || typeof entry === "symbol") {
      continue;
    }
    out[key] = toCloneable(entry);
  }
  return out as T;
};

const pathsEqual = (a?: EventPath, b?: EventPath): boolean => {
  if (a === b) return true;
  if (!a || !b || a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) return false;
  }
  return true;
};

const themesEqual = (
  a?: ViewThemePayload,
  b?: ViewThemePayload,
): boolean => {
  if (a === b) return true;
  if (!a || !b) return false;
  if (
    a.id !== b.id ||
    a.isDark !== b.isDark ||
    a.colorScheme !== b.colorScheme
  ) {
    return false;
  }
  const aKeys = Object.keys(a.tokens);
  const bKeys = Object.keys(b.tokens);
  if (aKeys.length !== bKeys.length) {
    return false;
  }
  for (const key of aKeys) {
    if (a.tokens[key] !== b.tokens[key]) {
      return false;
    }
  }
  return true;
};

const colorMapsEqual = (
  a?: DocumentState["colorMap"],
  b?: DocumentState["colorMap"],
): boolean => {
  if (a === b) return true;
  if (!a || !b) return false;
  const aSources = Object.keys(a);
  const bSources = Object.keys(b);
  if (aSources.length !== bSources.length) return false;
  for (const source of aSources) {
    const aMap = a[source];
    const bMap = b[source];
    if (!bMap) return false;
    const aTags = Object.keys(aMap);
    const bTags = Object.keys(bMap);
    if (aTags.length !== bTags.length) return false;
    for (const tag of aTags) {
      if (aMap[tag] !== bMap[tag]) return false;
    }
  }
  return true;
};

const documentsEqual = (a?: DocumentState, b?: DocumentState): boolean => {
  if (a === b) return true;
  if (!a || !b) return false;
  return (
    a.key === b.key &&
    a.path === b.path &&
    a.rawText === b.rawText &&
    a.parsed === b.parsed &&
    a.transformed === b.transformed &&
    colorMapsEqual(a.colorMap, b.colorMap)
  );
};

export interface UseLpcOptions {
  hostWindow?: Window;
  onRejectedReady?: (info: { origin: string; reason: string }) => void;
}

export function useLpc<
  ViewSpecificMessageTypes extends Record<string, any> = Record<string, never>,
>(
  frames: Ref<Set<HTMLIFrameElement>>,
  listeners: Ref<MessageListeners<ViewSpecificMessageTypes>>,
  options?: UseLpcOptions,
) {
  const connections = new Map<
    HTMLIFrameElement,
    ViewHostConnection<ViewSpecificMessageTypes>
  >();

  let latestTheme: ViewThemePayload | undefined;
  let latestDocument: DocumentState | undefined;
  let latestInteraction: InteractionState | undefined;

  // Cached parts for bridging callers that still invoke postRequest("appState" | "markwhenState")
  let lastAppMeta: {
    key: string;
    path?: string;
    colorMap: DocumentState["colorMap"];
  } = { key: "", colorMap: {} };
  let lastRawMarkwhen: MarkwhenState | undefined;

  const getInitialSnapshot = (): ViewInitialSnapshot => ({
    ...(latestTheme ? { theme: toCloneable(latestTheme) } : {}),
    ...(latestDocument ? { document: toCloneable(latestDocument) } : {}),
    ...(latestInteraction
      ? { interaction: toCloneable(latestInteraction) }
      : {}),
  });

  const getBaseListeners = () =>
    listeners.value as MessageListeners<{}> | undefined;

  const buildHandlers = (): ViewToHostHandlers => ({
    setHoveringPath: (path) => {
      getBaseListeners()?.setHoveringPath?.(path as EventPath);
    },
    setDetailPath: (path) => {
      getBaseListeners()?.setDetailPath?.(path as EventPath);
    },
    keystroke: (payload) => {
      getBaseListeners()?.keystroke?.(payload);
    },
    showInEditor: (path) => getBaseListeners()?.showInEditor?.(path),
    setText: (params) => getBaseListeners()?.setText?.(params),
    newEvent: (params) => getBaseListeners()?.newEvent?.(params),
    editEventDateRange: (params) =>
      getBaseListeners()?.editEventDateRange?.(params),
    getTheme: () => {
      const handler = getBaseListeners()?.getTheme;
      if (handler) {
        return toCloneable(handler(undefined));
      }
      return latestTheme ? toCloneable(latestTheme) : undefined;
    },
    getDocument: () => {
      const handler = getBaseListeners()?.getDocument;
      if (handler) {
        return toCloneable(handler(undefined));
      }
      return latestDocument ? toCloneable(latestDocument) : undefined;
    },
    getInteraction: () => {
      const handler = getBaseListeners()?.getInteraction;
      if (handler) {
        return toCloneable(handler(undefined));
      }
      return latestInteraction ? toCloneable(latestInteraction) : undefined;
    },
  });

  const syncFrames = () => {
    const currentFrames = frames.value;

    for (const [frame, conn] of connections) {
      if (!currentFrames.has(frame)) {
        conn.close();
        connections.delete(frame);
      }
    }

    for (const frame of currentFrames) {
      if (connections.has(frame)) {
        continue;
      }
      const conn = attachIframeViewHost<ViewSpecificMessageTypes>({
        iframe: frame,
        hostWindow: options?.hostWindow,
        getInitialSnapshot,
        handlers: buildHandlers(),
        onRejectedReady: options?.onRejectedReady,
      });
      if (latestTheme) {
        conn.pushTheme(toCloneable(latestTheme));
      }
      if (latestDocument) {
        conn.pushDocument(toCloneable(latestDocument));
      }
      if (latestInteraction) {
        conn.pushInteraction(toCloneable(latestInteraction));
      }
      connections.set(frame, conn);
    }
  };

  const stopWatch = watch(
    () => Array.from(frames.value),
    () => {
      syncFrames();
    },
    { immediate: true },
  );

  const pushTheme = (nextTheme: ViewThemePayload) => {
    syncFrames();
    if (themesEqual(latestTheme, nextTheme)) {
      return;
    }
    latestTheme = nextTheme;
    const payload = toCloneable(nextTheme);
    for (const conn of connections.values()) {
      conn.pushTheme(payload);
    }
  };

  const pushDocument = (nextDoc: DocumentState) => {
    syncFrames();
    if (documentsEqual(latestDocument, nextDoc)) {
      return;
    }
    latestDocument = nextDoc;
    const payload = toCloneable(nextDoc);
    for (const conn of connections.values()) {
      conn.pushDocument(payload);
    }
  };

  const pushInteraction = (nextInteraction: InteractionState) => {
    syncFrames();
    if (
      latestInteraction &&
      pathsEqual(latestInteraction.hoveringPath, nextInteraction.hoveringPath) &&
      pathsEqual(latestInteraction.detailPath, nextInteraction.detailPath)
    ) {
      return;
    }
    latestInteraction = nextInteraction;
    const payload = toCloneable(nextInteraction);
    for (const conn of connections.values()) {
      conn.pushInteraction(payload);
    }
  };

  const request = <
    K extends keyof (BaseHostToViewRequests & ViewSpecificMessageTypes) & string,
  >(
    type: K,
    params?: (BaseHostToViewRequests & ViewSpecificMessageTypes)[K],
  ): Promise<unknown> => {
    syncFrames();
    const connected = Array.from(connections.values()).filter((conn) =>
      conn.isConnected(),
    );
    if (connected.length === 0) {
      return Promise.resolve(undefined);
    }
    const payload = params !== undefined ? toCloneable(params) : undefined;
    return Promise.all(
      connected.map((conn) =>
        conn
          .request(type, payload as (BaseHostToViewRequests & ViewSpecificMessageTypes)[K])
          .catch(() => undefined),
      ),
    ).then((results) => results[0]);
  };

  /**
   * Unified entry point that routes v2 split channels (`theme`, `document`,
   * `interaction`), bridges legacy `appState` / `markwhenState` callers cleanly
   * onto v2 split channels (without re-sending theme on hover), and forwards
   * host-to-view RPC calls over the private `MessagePort`.
   */
  const postRequest = <T extends MessageType<ViewSpecificMessageTypes>>(
    type: T,
    params?: MessageParam<ViewSpecificMessageTypes, T>,
  ): Promise<unknown> => {
    syncFrames();

    if (type === "theme" && params) {
      pushTheme(params as unknown as ViewThemePayload);
      return Promise.resolve(undefined);
    }
    if (type === "document" && params) {
      pushDocument(params as unknown as DocumentState);
      return Promise.resolve(undefined);
    }
    if (type === "interaction" && params) {
      pushInteraction(params as unknown as InteractionState);
      return Promise.resolve(undefined);
    }

    if (type === "appState" && params) {
      const appState = params as unknown as AppState;
      if (appState.theme) {
        pushTheme(appState.theme);
      } else if (typeof appState.isDark === "boolean") {
        const fallbackTheme: ViewThemePayload = {
          id: appState.isDark ? "default:dark" : "default:light",
          isDark: appState.isDark,
          colorScheme: appState.isDark ? "dark" : "light",
          tokens: {},
        };
        if (!latestTheme || latestTheme.isDark !== fallbackTheme.isDark) {
          pushTheme(fallbackTheme);
        }
      }

      pushInteraction({
        hoveringPath: appState.hoveringPath,
        detailPath: appState.detailPath,
      });

      const metaChanged =
        lastAppMeta.key !== appState.key ||
        lastAppMeta.path !== appState.path ||
        !colorMapsEqual(lastAppMeta.colorMap, appState.colorMap);
      lastAppMeta = {
        key: appState.key,
        path: appState.path,
        colorMap: appState.colorMap,
      };
      if (metaChanged && lastRawMarkwhen) {
        pushDocument({
          key: lastAppMeta.key,
          path: lastAppMeta.path,
          rawText: lastRawMarkwhen.rawText,
          parsed: lastRawMarkwhen.parsed,
          transformed: lastRawMarkwhen.transformed,
          colorMap: lastAppMeta.colorMap,
        });
      }
      return Promise.resolve(undefined);
    }

    if (type === "markwhenState" && params) {
      const mwState = params as unknown as MarkwhenState;
      lastRawMarkwhen = mwState;
      pushDocument({
        key: lastAppMeta.key,
        path: lastAppMeta.path,
        rawText: mwState.rawText,
        parsed: mwState.parsed,
        transformed: mwState.transformed,
        colorMap: lastAppMeta.colorMap,
      });
      return Promise.resolve(undefined);
    }

    return request(
      type as keyof (BaseHostToViewRequests & ViewSpecificMessageTypes) & string,
      params as (BaseHostToViewRequests & ViewSpecificMessageTypes)[keyof (BaseHostToViewRequests &
        ViewSpecificMessageTypes) &
        string],
    );
  };

  const hasConnectedFrame = () => {
    syncFrames();
    for (const conn of connections.values()) {
      if (conn.isConnected()) {
        return true;
      }
    }
    return false;
  };

  const close = () => {
    stopWatch();
    for (const conn of connections.values()) {
      conn.close();
    }
    connections.clear();
  };

  if (getCurrentScope()) {
    onScopeDispose(close);
  }

  return {
    postRequest,
    pushTheme,
    pushDocument,
    pushInteraction,
    request,
    hasConnectedFrame,
    close,
  };
}
