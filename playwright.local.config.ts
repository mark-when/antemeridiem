import { defineConfig, devices } from "@playwright/test";

const port = Number(process.env.PLAYWRIGHT_LOCAL_PORT || 18789);

export default defineConfig({
  testDir: "./tests/local",
  outputDir: "test-results/local",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: process.env.CI ? 2 : undefined,
  reporter: "list",
  use: {
    baseURL: `http://127.0.0.1:${port}`,
    serviceWorkers: "block",
    trace: "retain-on-failure",
  },
  projects: [
    {
      name: "chromium",
      use: {
        ...devices["Desktop Chrome"],
        channel: process.env.PLAYWRIGHT_CHROMIUM_CHANNEL,
      },
    },
  ],
  webServer: {
    command: `npm run build:local && npm run preview:local -- --host 127.0.0.1 --port ${port} --strictPort`,
    url: `http://127.0.0.1:${port}`,
    reuseExistingServer: false,
    timeout: 60_000,
    // An inherited legacy flag must not change an explicit local product.
    env: { VITE_MERIDIEM_CLOUD_DOCUMENTS: "true" },
  },
});
