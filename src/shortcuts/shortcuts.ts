import { useCommandPaletteStore } from "@/CommandPalette/commandPaletteStore";
import { usePageStore } from "@/Pages/pageStore";

const normalizeCombo = (combo: string) =>
  combo
    .split("+")
    .map((part) => part.trim().toLowerCase())
    .filter(Boolean)
    .join("+");

const comboFromEvent = (event: KeyboardEvent) => {
  const parts: string[] = [];
  if (event.metaKey) parts.push("meta");
  if (event.ctrlKey) parts.push("ctrl");
  if (event.altKey) parts.push("alt");
  if (event.shiftKey) parts.push("shift");
  parts.push(event.key.toLowerCase());
  return parts.join("+");
};

const isEditableTarget = (target: EventTarget | null) => {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName.toLowerCase();
  if (tag === "input" || tag === "textarea" || tag === "select") return true;
  return target.isContentEditable;
};

export const useShortcutDispatcher = () => {
  const commandPalette = useCommandPaletteStore();
  const pageStore = usePageStore();

  const handlers: Record<string, () => void> = {
    "meta+p": () => commandPalette.show(),
    "ctrl+p": () => commandPalette.show(),
    "meta+t": () => pageStore.newEmptyPage(),
    "ctrl+t": () => pageStore.newEmptyPage(),
    "meta+w": () => {
      const id = pageStore.activePageId;
      if (typeof id === "number") {
        pageStore.closePage(id);
      }
    },
    "ctrl+w": () => {
      const id = pageStore.activePageId;
      if (typeof id === "number") {
        pageStore.closePage(id);
      }
    },
    "meta+[": () => {
      const pane = pageStore.activePane;
      const activeId = pageStore.activePageId;
      const order = pane?.order ?? [];
      const idx = order.indexOf(activeId ?? -1);
      if (idx > 0) {
        pageStore.activePageId = order[idx - 1];
      }
    },
    "ctrl+[": () => {
      const pane = pageStore.activePane;
      const activeId = pageStore.activePageId;
      const order = pane?.order ?? [];
      const idx = order.indexOf(activeId ?? -1);
      if (idx > 0) {
        pageStore.activePageId = order[idx - 1];
      }
    },
    "meta+]": () => {
      const pane = pageStore.activePane;
      const activeId = pageStore.activePageId;
      const order = pane?.order ?? [];
      const idx = order.indexOf(activeId ?? -1);
      if (idx >= 0 && idx < order.length - 1) {
        pageStore.activePageId = order[idx + 1];
      }
    },
    "ctrl+]": () => {
      const pane = pageStore.activePane;
      const activeId = pageStore.activePageId;
      const order = pane?.order ?? [];
      const idx = order.indexOf(activeId ?? -1);
      if (idx >= 0 && idx < order.length - 1) {
        pageStore.activePageId = order[idx + 1];
      }
    },
    "meta+\\": () => {
      pageStore.activePageState?.split();
    },
    "ctrl+\\": () => {
      pageStore.activePageState?.split();
    },
  };

  const handleCombo = (combo: string, event?: { preventDefault?: () => void }) => {
    const normalized = normalizeCombo(combo);
    const handler = handlers[normalized];
    if (!handler) {
      return false;
    }
    event?.preventDefault?.();
    handler();
    return true;
  };

  const handleKeyEvent = (event: KeyboardEvent) => {
    // Allow combinations when coming from iframe even if target is editable; for host events, respect editable targets.
    if (isEditableTarget(event.target) && !(event.metaKey || event.ctrlKey)) {
      return false;
    }
    const combo = comboFromEvent(event);
    return handleCombo(combo, event);
  };

  const start = () => {
    window.addEventListener("keydown", handleKeyEvent);
  };
  const stop = () => {
    window.removeEventListener("keydown", handleKeyEvent);
  };

  return {
    handleCombo,
    handleKeyEvent,
    start,
    stop,
  };
};
