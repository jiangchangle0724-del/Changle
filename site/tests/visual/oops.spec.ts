import { readFileSync } from "node:fs";
import { extname, join } from "node:path";
import { expect, test, type Page } from "@playwright/test";

/**
 * A page that breaks tells the site by itself (lib/oops.ts, lib/oopsSend.ts). It does so on changle.ca only and
 * never for a browser that a script drives, so this one is told it is at changle.ca, in somebody's hands.
 */
const SITE = "https://changle.ca";
const TYPES: Record<string, string> = { ".js": "text/javascript", ".css": "text/css", ".webp": "image/webp", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".json": "application/json", ".webmanifest": "application/manifest+json", ".png": "image/png", ".jpg": "image/jpeg" };
const dist = join(import.meta.dirname, "../../dist");

async function atHome(page: Page, broken = "", path = "/") {
  const told: Record<string, string>[] = [];
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "webdriver", { get: () => false });
    sessionStorage.setItem("changle.entered", "1");
  });
  await page.route("**/*", (route) => {
    const url = new URL(route.request().url());
    if (url.pathname === "/api/oops") {
      told.push(route.request().postDataJSON());
      return route.fulfill({ status: 204 });
    }
    if (url.origin !== SITE || url.pathname.startsWith("/api/") || url.pathname.startsWith("/cdn-cgi/")) return route.abort();
    if (url.pathname === "/assets/broken-AbCd1234.js") return route.fulfill({ contentType: "text/javascript", body: broken });
    const file = extname(url.pathname) ? url.pathname : "/index.html";
    try {
      return route.fulfill({ contentType: TYPES[extname(file)] ?? "text/html", body: readFileSync(join(dist, file)) });
    } catch {
      return route.fulfill({ status: 404, body: "" });
    }
  });
  await page.goto(SITE + path);
  await expect(page.locator(".party")).toBeVisible();
  const load = () => page.evaluate(() => {
    const s = document.createElement("script");
    s.src = "/assets/broken-AbCd1234.js";
    document.body.append(s);
  });
  return { told, load };
}

test("an error in the site's own code is told of, once, without what anybody typed", async ({ page }) => {
  const { told, load } = await atHome(page, `
    function dealCards(table) { return table.seats.length; }
    setInterval(() => dealCards({}), 50);
    Promise.reject(new TypeError("Load failed"));
    Promise.reject("nothing of ours");`);
  await load();
  await expect.poll(() => told.length).toBe(1);
  await page.waitForTimeout(500);
  expect(told).toHaveLength(1);
  expect(told[0]).toMatchObject({ k: "error", w: "home", m: "TypeError: Cannot read properties of undefined (reading 'length')" });
  expect(told[0].s.split("\n")[0]).toMatch(/^at dealCards \(\/assets\/broken-AbCd1234\.js:2:\d+\)$/);
  expect(told[0].v).toMatch(/^[\w-]{8}$/);
  expect(told[0].b).toMatch(/^\w+( \d+)? Chrome \d+$/);
});

test("brought here by a copy of the site, it tells at which address that was, and puts its own right", async ({ page }) => {
  const { told } = await atHome(page, "", "/?from=xhs&copy=copy.example");
  await expect.poll(() => told.length).toBe(1);
  expect(told[0]).toMatchObject({ k: "copy", m: "copy.example", s: "", w: "home" });
  expect(page.url()).toBe(SITE + "/");
});

test("trouble from before the first paint is told of too, and a page left on purpose is not one the phone closed", async ({ page }) => {
  const { told } = await atHome(page);
  await page.addInitScript(() => {
    // (as the page's own script would: before anything has been drawn)
    addEventListener("DOMContentLoaded", () => {
      const e = Object.assign(new Error("early"), { stack: `Error: early\n    at x (${location.origin}/assets/early-AbCd1234.js:1:1)` });
      void Promise.reject(e);
    });
  });
  await page.reload();
  await expect.poll(() => told.map((t) => t.m)).toEqual(["Error: early"]);
  // closed by the phone, it had no time to say goodbye: the mark is still there when the page opens again
  await page.evaluate(() => (Storage.prototype.removeItem = () => {}));
  await page.reload();
  await expect.poll(() => told.filter((t) => t.k === "killed").map((t) => t.w)).toEqual(["home"]);
});
