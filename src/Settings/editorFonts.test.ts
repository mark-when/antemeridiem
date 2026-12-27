import { createPinia, setActivePinia } from "pinia";
import { nextTick } from "vue";
import { expect, it, vi } from "vitest";
import { useSettingsStore } from "./settingsStore";

it("registers the remote font only while an editor uses Virgil", async () => {
  setActivePinia(createPinia());
  const fonts = new Set();
  const original = Object.getOwnPropertyDescriptor(document, "fonts");
  Object.defineProperty(document, "fonts", { configurable: true, value: fonts });
  vi.stubGlobal("FontFace", class {
    constructor(public family: string) {}
  });
  vi.stubGlobal("localStorage", { getItem: vi.fn(), setItem: vi.fn() });
  try {
    const store = useSettingsStore();
    expect(fonts.size).toBe(0);
    store.updateEditorAppearance("markdown", { font: "Virgil" });
    await nextTick();
    expect([...fonts]).toEqual([{ family: "Virgil" }]);
    store.updateEditorAppearance("markdown", { font: "system-ui" });
    await nextTick();
    expect(fonts.size).toBe(0);
    store.$dispose();
  } finally {
    vi.unstubAllGlobals();
    if (original) Object.defineProperty(document, "fonts", original);
    else Reflect.deleteProperty(document, "fonts");
  }
});
