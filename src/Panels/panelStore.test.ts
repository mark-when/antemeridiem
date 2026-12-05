import { effectScope, nextTick, type EffectScope } from "vue";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { usePanels, type Panel } from "./panelStore";

let scope: EffectScope;

beforeEach(() => {
  const data = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => data.set(key, value),
  });
  scope = effectScope();
});

afterEach(() => {
  scope.stop();
  vi.unstubAllGlobals();
});

const configuration = (visible: "editor" | "visualization"): Panel[] => [
  {
    name: "editor",
    visible: visible === "editor",
    width: 450,
    translation: 12,
  },
  {
    name: "visualization",
    visible: visible === "visualization",
    translation: 0,
  },
];

describe("restored panel configuration", () => {
  it("restores independent views ahead of the global preference without sharing panel objects", async () => {
    localStorage.setItem(
      "panelConfiguration",
      JSON.stringify(configuration("visualization")),
    );
    const savedEditor = configuration("editor");
    const left = scope.run(() => usePanels(savedEditor))!;
    const right = scope.run(() => usePanels(configuration("visualization")))!;

    expect(left.editorPanelState.value.visible).toBe(true);
    expect(right.visualizationPanelState.value.visible).toBe(true);
    expect(left.editorPanelState.value.translation).toBe(0);

    right.setVisibility("editor", true);
    await nextTick();
    left.setVisibility("visualization", true);
    await nextTick();

    expect(right.editorPanelState.value.visible).toBe(true);
    expect(left.visualizationPanelState.value.visible).toBe(true);
    expect(savedEditor).toEqual(configuration("editor"));
  });

  it("uses the legacy preference for tabs without a saved configuration", () => {
    localStorage.setItem(
      "panelConfiguration",
      JSON.stringify(configuration("visualization")),
    );
    const panels = scope.run(() => usePanels())!;

    expect(panels.editorPanelState.value.visible).toBe(false);
    expect(panels.visualizationPanelState.value.visible).toBe(true);
  });
});
