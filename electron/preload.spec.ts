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

  await api.getInitialOpenFiles();
  expect(state.invoke).toHaveBeenCalledWith("get-initial-open-files");
  await api.readNativeFile("/tmp/test.mw");
  expect(state.invoke).toHaveBeenCalledWith("native-file:read", "/tmp/test.mw");
  await api.writeNativeFile("/tmp/test.mw", "hello");
  expect(state.invoke).toHaveBeenCalledWith(
    "native-file:write",
    "/tmp/test.mw",
    "hello",
  );
  await api.getCliPathStatus();
  expect(state.invoke).toHaveBeenCalledWith("cli:status");
  await api.installCliInPath();
  expect(state.invoke).toHaveBeenCalledWith("cli:install");
  await api.uninstallCliFromPath();
  expect(state.invoke).toHaveBeenCalledWith("cli:uninstall");
  await api.listThemes();
  expect(state.invoke).toHaveBeenCalledWith("themes:list");
  await api.openThemesFolder();
  expect(state.invoke).toHaveBeenCalledWith("themes:openFolder");
  await api.listSnippets();
  expect(state.invoke).toHaveBeenCalledWith("snippets:list");
  await api.openSnippetsFolder();
  expect(state.invoke).toHaveBeenCalledWith("snippets:openFolder");
  await api.isSafeThemeMode();
  expect(state.invoke).toHaveBeenCalledWith("themes:is-safe-mode");
});

