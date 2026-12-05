import { beforeEach, expect, test, vi } from "vitest";
const state = vi.hoisted(() => ({
  expose: vi.fn(),
  invoke: vi.fn(),
  on: vi.fn(),
  removeListener: vi.fn(),
}));
vi.mock("electron", () => ({
  contextBridge: { exposeInMainWorld: state.expose },
  ipcRenderer: state,
}));
beforeEach(() => {
  vi.resetModules();
  vi.clearAllMocks();
  vi.stubGlobal("MAIN_WINDOW_VITE_DEV_SERVER_URL", undefined);
});

test("local preload exposes native menus without sync or update capabilities", async () => {
  await import("../products/local/electron/preload");
  const api = state.expose.mock.calls.find(
    ([key]) => key === "electronAPI",
  )![1];
  expect(Object.keys(api).filter((key) => /sync|update/i.test(key))).toEqual(
    [],
  );
  await api.setApplicationMenu([{ id: "open", label: "Open" }]);
  expect(state.invoke).toHaveBeenCalledWith("set-application-menu", [
    { id: "open", label: "Open" },
  ]);
});

