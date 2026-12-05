import { defineConfig, devices } from "@playwright/test";

const localPort = Number(process.env.PLAYWRIGHT_LOCAL_PORT || 18789);
const bridgePort = Number(process.env.PLAYWRIGHT_EDITOR_PORT || 18791);
const localURL = `http://127.0.0.1:${localPort}`;
const bridgeURL = `http://127.0.0.1:${bridgePort}`;

export default defineConfig({
  testDir: "./tests/editor-hosts",
  outputDir: "test-results/editor-hosts",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: 2,
  reporter: "list",
  use: {
    serviceWorkers: "block",
    timezoneId: "America/New_York",
    trace: "retain-on-failure",
  },
  projects: [
    {
      name: "local-chromium",
      testIgnore: "bridge.spec.ts",
      metadata: { host: "local" },
      use: {
        ...devices["Desktop Chrome"],
        baseURL: localURL,
        channel: process.env.PLAYWRIGHT_CHROMIUM_CHANNEL,
      },
    },
    {
      name: "bridge-chromium",
      metadata: { host: "bridge" },
      use: {
        ...devices["Desktop Chrome"],
        baseURL: bridgeURL,
        channel: process.env.PLAYWRIGHT_CHROMIUM_CHANNEL,
      },
    },
    {
      name: "bridge-webkit",
      metadata: { host: "bridge" },
      use: { ...devices["iPhone 13"], baseURL: bridgeURL },
    },
  ],
  webServer: [
    {
      command: `npm run build:local && npm run preview:local -- --host 127.0.0.1 --port ${localPort} --strictPort`,
      url: localURL,
      reuseExistingServer: false,
      timeout: 60_000,
    },
    {
      command:
        "npm --prefix ../editor run build:ios && node tests/editor-hosts/server.mjs",
      env: { PLAYWRIGHT_EDITOR_PORT: String(bridgePort) },
      url: bridgeURL,
      reuseExistingServer: false,
      timeout: 60_000,
    },
  ],
});
