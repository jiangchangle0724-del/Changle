// Phones and a big screen in browsers, against the real server running locally (wrangler dev).
// Locally: Chromium. On GitHub (CI=1): Chromium and WebKit (the engine in iPhone Safari and WeChat on iOS).
// E2E_PORT picks the server's port (default 8787); PW_CHROMIUM points at a Chromium already on the machine.
// The project "3d" is Chromium drawing the real 3D picture without a graphics chip (memory, shadows; the others have
// the flat arena, ?flat=1).
import { defineConfig, devices } from "@playwright/test";

const PORT = Number(process.env.E2E_PORT ?? 8787);
const { defaultBrowserType: _ignored, ...iphone } = devices["iPhone 13"];
const CHROMIUM = process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {};
const IN_3D = /(memory|shadows)\.spec/;
/** (these tell the browser what only Chromium can be told) */
const NOT_WEBKIT = [IN_3D, /island\.spec/];

export default defineConfig({
  testDir: "tests/e2e",
  timeout: 120_000,
  expect: { timeout: 15_000 },
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: { baseURL: `http://127.0.0.1:${PORT}`, ...iphone, locale: "zh-CN", trace: "retain-on-failure" },
  projects: [
    { name: "chromium", testIgnore: IN_3D, use: { browserName: "chromium", launchOptions: CHROMIUM } },
    { name: "3d", testMatch: IN_3D, use: { browserName: "chromium", launchOptions: { ...CHROMIUM, args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] } } },
    ...(process.env.CI ? [{ name: "webkit", testIgnore: NOT_WEBKIT, use: { browserName: "webkit" as const } }] : [])
  ],
  webServer: {
    command: `npx wrangler dev --port ${PORT} --ip 127.0.0.1 --var ALLOW_TEST_SETTINGS:1 --var STANDALONE:1`,
    url: `http://127.0.0.1:${PORT}/hide/`,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
    env: { WRANGLER_SEND_METRICS: "false" }
  }
});
