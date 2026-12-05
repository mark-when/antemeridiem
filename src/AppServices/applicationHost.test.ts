import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createPinia, setActivePinia } from "pinia";
import {
  getOptionalApplicationSessionApi,
  getOptionalHostConfigurationApi,
  registerApplicationHostServices,
  type ApplicationSessionApi,
} from "./applicationHost";
import { useFeatureFlagsStore } from "@/FeatureFlags/featureFlagsStore";
import { useStartingText } from "@/Storage/startingText";
const disposers: (() => void)[] = [];
beforeEach(() => {
  setActivePinia(createPinia());
  vi.stubGlobal("localStorage", {
    getItem: vi.fn(),
    setItem: vi.fn(),
    removeItem: vi.fn(),
  });
});
afterEach(() => {
  disposers
    .splice(0)
    .reverse()
    .forEach((dispose) => dispose());
  vi.unstubAllGlobals();
});
describe("optional application services", () => {
  it("keeps local consumers independent of hosted session/configuration providers", async () => {
    vi.stubGlobal("fetch", vi.fn());
    expect(getOptionalApplicationSessionApi()).toBeUndefined();
    const flags = useFeatureFlagsStore();
    await flags.fetchFlags();
    expect(flags.shouldRefresh()).toBe(false);
    expect(flags.loading).toBe(false);
    expect(useStartingText().get()).toContain("Welcome to Markwhen!");
    expect(fetch).not.toHaveBeenCalled();
  });
  it("isolates service ownership and stale disposers", () => {
    const session = {} as ApplicationSessionApi;
    const oldDispose = registerApplicationHostServices("hosted", { session });
    const replacement = {} as ApplicationSessionApi;
    disposers.push(
      registerApplicationHostServices("hosted", { session: replacement }),
    );
    oldDispose();
    expect(getOptionalApplicationSessionApi()).toBe(replacement);
    expect(() => registerApplicationHostServices("other", { session })).toThrow(
      "already owned",
    );
    expect(getOptionalHostConfigurationApi()).toBeUndefined();
  });
});
