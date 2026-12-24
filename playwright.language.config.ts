import { defineConfig } from "@playwright/test";

const baseURL = process.env.LANGUAGE_TEST_BASE_URL ?? "http://127.0.0.1:4175";

// Focused UI validation for localization. RECORD_LANGUAGE_DEMO=1 keeps a
// recording of the real upload/edit/export/download flow for the PR.
export default defineConfig({
  testDir: "test/e2e",
  testMatch: "language.spec.ts",
  workers: 1,
  timeout: 240_000,
  expect: { timeout: 15_000 },
  reporter: "list",
  use: {
    baseURL,
    locale: "en-US",
    viewport: { width: 1280, height: 800 },
    acceptDownloads: true,
    trace: "retain-on-failure",
    video: process.env.RECORD_LANGUAGE_DEMO
      ? { mode: "on", size: { width: 1280, height: 800 } }
      : "retain-on-failure",
    launchOptions: { slowMo: process.env.RECORD_LANGUAGE_DEMO ? 250 : 0 },
  },
  projects: [
    {
      name: process.env.LANGUAGE_CHROMIUM_CHANNEL === "msedge" ? "edge" : "chrome",
      use: { browserName: "chromium", channel: process.env.LANGUAGE_CHROMIUM_CHANNEL ?? "chromium" },
    },
    {
      name: "firefox",
      use: {
        browserName: "firefox",
        launchOptions: { firefoxUserPrefs: { "network.proxy.type": 0 } },
      },
    },
    { name: "webkit", use: { browserName: "webkit" } },
  ],
  webServer: process.env.LANGUAGE_TEST_BASE_URL ? undefined : {
    command: "node scripts/serve-isolated.mjs 4175",
    url: baseURL,
    env: { ISOLATED: "0" },
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
