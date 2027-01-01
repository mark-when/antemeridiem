import { afterEach, describe, expect, it, vi } from "vitest";
import { ref } from "vue";
import { parse } from "@markwhen/parser";
import {
  attachIframeViewHost,
  VIEW_INIT_TYPE,
  VIEW_PROTOCOL_VERSION,
  VIEW_READY_TYPE,
} from "./viewProtocolV2";
import { useLpc, type MessageListeners } from "./useLpc";
import type { ViewThemePayload } from "@/Theme/tokens";

const createMockIframe = (attrs: { src?: string; srcdoc?: string }) => {
  const iframe = document.createElement("iframe");
  if (attrs.src) {
    iframe.setAttribute("src", attrs.src);
  }
  if (attrs.srcdoc !== undefined) {
    iframe.setAttribute("srcdoc", attrs.srcdoc);
  }
  const postMessage = vi.fn();
  const fakeContentWindow = { postMessage } as unknown as Window;
  Object.defineProperty(iframe, "contentWindow", {
    value: fakeContentWindow,
    configurable: true,
  });
  return { iframe, contentWindow: fakeContentWindow, postMessage };
};

const flushMicrotasks = () => new Promise((resolve) => setTimeout(resolve, 10));

describe("View Protocol v2 host (viewProtocolV2 & useLpc)", () => {
  const cleanups: Array<() => void> = [];

  afterEach(() => {
    while (cleanups.length) {
      cleanups.pop()?.();
    }
  });

  it("verifies origin & source on mw:view:ready, rejects untrusted origins, and transfers MessagePort on mw:view:init", () => {
    const { iframe, contentWindow, postMessage } = createMockIframe({
      src: "https://views.markwhen.test/timeline/index.html",
    });
    const rejected = vi.fn();
    const connected = vi.fn();

    const conn = attachIframeViewHost({
      iframe,
      onRejectedReady: rejected,
      onConnected: connected,
    });
    cleanups.push(() => conn.close());

    // Wrong origin must be rejected
    window.dispatchEvent(
      new MessageEvent("message", {
        origin: "https://evil.example",
        source: contentWindow,
        data: {
          type: VIEW_READY_TYPE,
          protocolVersion: VIEW_PROTOCOL_VERSION,
        },
      }),
    );
    expect(rejected).toHaveBeenCalledTimes(1);
    expect(postMessage).not.toHaveBeenCalled();
    expect(conn.isConnected()).toBe(false);

    // Opaque "null" origin on non-srcdoc https iframe must be rejected
    window.dispatchEvent(
      new MessageEvent("message", {
        origin: "null",
        source: contentWindow,
        data: {
          type: VIEW_READY_TYPE,
          protocolVersion: VIEW_PROTOCOL_VERSION,
        },
      }),
    );
    expect(rejected).toHaveBeenCalledTimes(2);
    expect(postMessage).not.toHaveBeenCalled();

    // Matching origin succeeds and transfers MessagePort with exact targetOrigin (never "*")
    window.dispatchEvent(
      new MessageEvent("message", {
        origin: "https://views.markwhen.test",
        source: contentWindow,
        data: {
          type: VIEW_READY_TYPE,
          protocolVersion: VIEW_PROTOCOL_VERSION,
        },
      }),
    );

    expect(connected).toHaveBeenCalledTimes(1);
    expect(conn.isConnected()).toBe(true);
    expect(postMessage).toHaveBeenCalledTimes(1);
    const [initMsg, targetOrigin, transfer] = postMessage.mock.calls[0];
    expect(initMsg.type).toBe(VIEW_INIT_TYPE);
    expect(initMsg.protocolVersion).toBe(2);
    expect(targetOrigin).toBe("https://views.markwhen.test");
    expect(Array.isArray(transfer)).toBe(true);
    expect(transfer[0]).toBeInstanceOf(MessagePort);
  });

  it("splits theme, document, and interaction channels in useLpc without re-sending theme on hover or using wildcard postMessage", async () => {
    const { iframe, contentWindow, postMessage } = createMockIframe({
      src: "http://localhost:3000/_bundled-views/timeline/index.html",
    });

    const frames = ref<Set<HTMLIFrameElement>>(new Set([iframe]));
    const showInEditor = vi.fn();
    const setHoveringPath = vi.fn();
    const listeners = ref<MessageListeners<Record<string, any>>>({
      showInEditor,
      setHoveringPath,
    });

    const lpc = useLpc(frames, listeners);
    cleanups.push(() => lpc.close());

    const themeLight: ViewThemePayload = {
      id: "default:light",
      isDark: false,
      colorScheme: "light",
      tokens: { "bg-primary": "#ffffff", accent: "#467445" },
    };
    const parsedDoc = parse("2026-01-01: Event #work");

    // Seed initial state before handshake
    await lpc.postRequest("appState", {
      key: "doc:1",
      path: "/doc",
      isDark: false,
      theme: themeLight,
      hoveringPath: undefined,
      detailPath: undefined,
      colorMap: { default: { work: "22, 163, 76" } },
    });
    await lpc.postRequest("markwhenState", {
      rawText: "2026-01-01: Event #work",
      parsed: parsedDoc,
    });

    // Zero postMessage calls before handshake
    expect(postMessage).not.toHaveBeenCalled();

    // Perform handshake
    window.dispatchEvent(
      new MessageEvent("message", {
        origin: "http://localhost:3000",
        source: contentWindow,
        data: {
          type: VIEW_READY_TYPE,
          protocolVersion: VIEW_PROTOCOL_VERSION,
        },
      }),
    );

    expect(postMessage).toHaveBeenCalledTimes(1);
    const [initMsg, initOrigin, transfer] = postMessage.mock.calls[0];
    expect(initOrigin).toBe("http://localhost:3000");
    expect(initMsg.initial.theme).toEqual(themeLight);
    expect(initMsg.initial.document.key).toBe("doc:1");

    const viewPort = transfer[0] as MessagePort;
    const receivedEvents: Array<{ type: string; params: unknown }> = [];
    viewPort.onmessage = (ev) => {
      if (ev.data?.kind === "event") {
        receivedEvents.push({ type: ev.data.type, params: ev.data.params });
      } else if (ev.data?.kind === "request" && ev.data.type === "jumpToPath") {
        viewPort.postMessage({
          protocolVersion: 2,
          sessionId: initMsg.sessionId,
          id: ev.data.id,
          kind: "response",
          type: "jumpToPath",
          result: { jumped: true },
        });
      }
    };
    viewPort.start();
    cleanups.push(() => viewPort.close());

    // Hover update via appState must ONLY push "interaction" (never re-send "theme" or "document")
    await lpc.postRequest("appState", {
      key: "doc:1",
      path: "/doc",
      isDark: false,
      theme: themeLight,
      hoveringPath: [0],
      detailPath: undefined,
      colorMap: { default: { work: "22, 163, 76" } },
    });
    await flushMicrotasks();

    expect(receivedEvents).toHaveLength(1);
    expect(receivedEvents[0].type).toBe("interaction");
    expect(receivedEvents[0].params).toEqual({
      hoveringPath: [0],
      detailPath: undefined,
    });
    // Still zero additional window.postMessage calls after handshake!
    expect(postMessage).toHaveBeenCalledTimes(1);

    // Theme change pushes ONLY "theme"
    const themeDark: ViewThemePayload = {
      id: "nord:dark",
      isDark: true,
      colorScheme: "dark",
      tokens: { "bg-primary": "#2e3440", accent: "#88c0d0" },
    };
    await lpc.postRequest("appState", {
      key: "doc:1",
      path: "/doc",
      isDark: true,
      theme: themeDark,
      hoveringPath: [0],
      detailPath: undefined,
      colorMap: { default: { work: "22, 163, 76" } },
    });
    await flushMicrotasks();

    expect(receivedEvents).toHaveLength(2);
    expect(receivedEvents[1].type).toBe("theme");
    expect(receivedEvents[1].params).toEqual(themeDark);

    // Host -> View RPC over private MessagePort
    const rpcResult = await lpc.postRequest("jumpToPath", { path: [0, 1] });
    expect(rpcResult).toEqual({ jumped: true });

    // View -> Host event & request over private MessagePort
    viewPort.postMessage({
      protocolVersion: 2,
      sessionId: initMsg.sessionId,
      kind: "event",
      type: "setHoveringPath",
      params: [2],
    });
    viewPort.postMessage({
      protocolVersion: 2,
      sessionId: initMsg.sessionId,
      id: "v_req_1",
      kind: "request",
      type: "showInEditor",
      params: [2],
    });
    await flushMicrotasks();

    expect(setHoveringPath).toHaveBeenCalledWith([2]);
    expect(showInEditor).toHaveBeenCalledWith([2]);
    expect(postMessage).toHaveBeenCalledTimes(1);
  });
});
