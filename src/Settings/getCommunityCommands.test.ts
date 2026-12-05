import { beforeEach, afterEach, expect, it, vi } from "vitest";
import { createPinia, setActivePinia } from "pinia";
import {
  registerApplicationHostServices,
  getOptionalHostCatalogApi,
  getOptionalLocationLookupApi,
  type HostCatalogApi,
} from "@/AppServices/applicationHost";
import { getCommunityCommands } from "./getCommunityCommands";
import { useSettingsStore } from "./settingsStore";

const disposers: (() => void)[] = [];
beforeEach(() => {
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
  vi.restoreAllMocks();
});

it("keeps catalog refresh offline and retains installed commands without a provider", async () => {
  setActivePinia(createPinia());
  vi.stubGlobal("fetch", vi.fn());
  const store = useSettingsStore();
  store.communityCommands = { saved: { script: "return context.text;" } };
  await store.updateCommunityCommands();
  expect(store.loadedCommunityCommands).toEqual([]);
  expect(store.communityCommands.saved.script).toBe("return context.text;");
  expect(fetch).not.toHaveBeenCalled();
});

it("refreshes installed commands only from the supplied catalog and contains its failure", async () => {
  setActivePinia(createPinia());
  const command = {
    name: "saved",
    author: "test",
    script: "return 'updated';",
    version: "2",
    description: "fixture",
  };
  const catalogs: HostCatalogApi = {
    readViewUrls: vi.fn(async () => []),
    readCommunityCommands: vi.fn(async () => [command]),
  };
  disposers.push(registerApplicationHostServices("connected", { catalogs }));
  const store = useSettingsStore();
  store.communityCommands = {
    saved: { script: "old" },
    other: { script: "unchanged" },
  };
  await store.updateCommunityCommands();
  expect(store.communityCommands.saved).toEqual(command);
  expect(store.communityCommands.other.script).toBe("unchanged");
  vi.mocked(catalogs.readCommunityCommands).mockRejectedValue(
    new Error("offline"),
  );
  vi.spyOn(console, "error").mockImplementation(() => {});
  expect(await getCommunityCommands()).toEqual([]);
});

it("owns and disposes catalog/location services without letting a stale disposer remove replacements", () => {
  const catalogs = {} as HostCatalogApi;
  const location = { readLocationName: async () => "Test city" };
  const oldDispose = registerApplicationHostServices("connected", {
    catalogs,
    location,
  });
  const replacement = {} as HostCatalogApi;
  const dispose = registerApplicationHostServices("connected", {
    catalogs: replacement,
    location,
  });
  disposers.push(dispose);
  oldDispose();
  expect(getOptionalHostCatalogApi()).toBe(replacement);
  expect(getOptionalLocationLookupApi()).toBe(location);
  expect(() => registerApplicationHostServices("other", { catalogs })).toThrow(
    "already owned",
  );
  expect(() => registerApplicationHostServices("other", { location })).toThrow(
    "already owned",
  );
  dispose();
  expect(getOptionalHostCatalogApi()).toBeUndefined();
  expect(getOptionalLocationLookupApi()).toBeUndefined();
});
