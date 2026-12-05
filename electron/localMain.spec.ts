import { afterEach, beforeEach, expect, test, vi } from "vitest";
const state = vi.hoisted(() => ({
  setName: vi.fn(),
  setPath: vi.fn(),
  start: vi.fn(),
}));
vi.mock("electron", () => ({
  app: {
    getPath: () => "/app-data",
    setName: state.setName,
    setPath: state.setPath,
  },
}));
vi.mock("./desktop", () => ({ startDesktop: state.start }));
beforeEach(() => {
  vi.resetModules();
  vi.clearAllMocks();
  vi.stubEnv("MERIDIEM_LOCAL_USER_DATA", "");
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});
for (const dev of [false, true]) {
  test(`local ${dev ? "development" : "packaged"} profile is separate and supplies no connected services`, async () => {
    vi.stubGlobal(
      "MAIN_WINDOW_VITE_DEV_SERVER_URL",
      dev ? "http://localhost:5174" : undefined,
    );
    await import("../products/local/electron/main");
    expect(state.setName).toHaveBeenCalledWith("Ante Meridiem");
    expect(state.setPath).toHaveBeenCalledWith(
      "userData",
      `/app-data/Meridiem Local${dev ? "/dev" : ""}`,
    );
    expect(state.start).toHaveBeenCalledWith({
      deepLinkScheme: "meridiem-local",
      dockIconProfileName: "Meridiem Local",
    });
  });
}
