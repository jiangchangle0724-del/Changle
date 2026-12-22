// The page in a phone's browser: tests/e2e against a stand-in for the Worker (tests/e2e/server.ts) that
// answers with the same pages, the same files and a hand-made list. Locally: Chromium, or this
// computer's own Chrome with PW_CHROME=1 (WebKit too with PW_WEBKIT=1). On GitHub (CI=1): Chromium
// and WebKit, the engine inside iPhone Safari and WeChat on iOS.
import { defineConfig, devices } from "@playwright/test";

const { defaultBrowserType: _ignored, ...iphone } = devices["iPhone 13"];

export default defineConfig({
  testDir: "tests/e2e",
  timeout: 90_000,
  expect: { timeout: 10_000 },
  workers: 1,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  // (the service worker stays out: a page it answers from what it kept would hide what a test changes)
  use: { baseURL: "http://127.0.0.1:8796", ...iphone, locale: "zh-CN", timezoneId: "America/Vancouver", trace: "retain-on-failure", serviceWorkers: "block" },
  projects: [
    { name: "chromium", use: { browserName: "chromium", ...(process.env.PW_CHROME ? { channel: "chrome" } : {}) } },
    ...(process.env.CI || process.env.PW_WEBKIT ? [{ name: "webkit", use: { browserName: "webkit" as const } }] : []),
  ],
  webServer: { command: "node scripts/build.mjs && npx tsx tests/e2e/server.ts", url: "http://127.0.0.1:8796/go/", reuseExistingServer: !process.env.CI, timeout: 60_000 },
});
