import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  hostedServicesEnabled,
  productUi,
} from "@/ProductPackages/productComposition";

const { app, router, callbacks, useRouter } = vi.hoisted(() => {
  const callbacks: (() => void)[] = [];
  const app = {
    use: vi.fn(),
    mount: vi.fn(),
    onUnmount: vi.fn((callback: () => void) => callbacks.push(callback)),
  };
  const router = {};
  return { app, router, callbacks, useRouter: vi.fn(() => router) };
});
vi.mock("vue", async (importOriginal) => ({
  ...(await importOriginal<typeof import("vue")>()),
  createApp: () => app,
}));
vi.mock("./App.vue", () => ({ default: {} }));
vi.mock("../Root.vue", () => ({ default: {} }));
vi.mock("../router", () => ({ useRouter }));
vi.mock("@nuxt/ui/vue-plugin", () => ({ default: {} }));
vi.mock("@vueuse/head", () => ({ createHead: () => ({}) }));
vi.mock("../electronDeepLink", () => ({ setupElectronDeepLinking: vi.fn() }));
vi.mock("../electronNativeFiles", () => ({
  setupElectronNativeFiles: vi.fn(),
}));
vi.mock("@/Toolbar/setupElectronMenu", () => ({ setupElectronMenu: vi.fn() }));

import { startApplication } from "./startApplication";

beforeEach(() => vi.clearAllMocks());
afterEach(() => {
  callbacks.splice(0).forEach((callback) => callback());
  vi.restoreAllMocks();
});

describe("shared application startup", () => {
  it("starts locally when called without a product", () => {
    const result = startApplication();
    expect(hostedServicesEnabled).toBe(false);
    expect(productUi.routes).toEqual([]);
    expect(app.mount).toHaveBeenCalledWith("#app");
    expect(result.router).toBe(router);
  });

  it("configures contributions and services before constructing the router", () => {
    const ui = { routes: [], settings: [], signInDialog: {} };
    const dispose = vi.fn();
    const register = vi.fn(() => {
      expect(hostedServicesEnabled).toBe(true);
      expect(productUi).toBe(ui);
      expect(useRouter).not.toHaveBeenCalled();
      return { dispose };
    });
    startApplication({ id: "connected", hostedServices: true, ui, register });
    expect(register).toHaveBeenCalledOnce();
    callbacks[0]();
    expect(dispose).toHaveBeenCalledOnce();
    expect(hostedServicesEnabled).toBe(false);
    expect(productUi.signInDialog).toBeUndefined();
  });

  it("keeps local recovery available if optional service registration fails", () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    startApplication({
      id: "failed-provider",
      register: () => {
        throw new Error("offline");
      },
    });
    expect(log).toHaveBeenCalled();
    expect(app.mount).toHaveBeenCalledWith("#app");
  });

  it("cleans up failed startup exactly once and permits another product to start", () => {
    const dispose = vi.fn();
    app.mount.mockImplementationOnce(() => {
      throw new Error("mount failed");
    });
    expect(() =>
      startApplication({
        id: "connected",
        hostedServices: true,
        register: () => ({ dispose }),
      }),
    ).toThrow("mount failed");
    callbacks[0]();
    expect(dispose).toHaveBeenCalledOnce();
    expect(hostedServicesEnabled).toBe(false);
    expect(() => startApplication()).not.toThrow();
  });
});
