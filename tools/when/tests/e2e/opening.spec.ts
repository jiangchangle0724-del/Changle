// Interaction and graphics borrowed from Timeful, Crab Fit and Rallly (2026-11-29): the period
// names stay at the top while the days scroll under them; opening shows the page's shape first,
// and after 2 seconds says the network is slow.
import { expect, test } from "@playwright/test";
import { at, cell, join, make, phone } from "./helpers";

test("the period names stay at the top while the days scroll under them", async ({ browser }) => {
  const page = await phone(browser, { viewport: { width: 390, height: 600 } });
  const { url } = await make(page, "周末火锅");
  await join(page, url, "Steve");
  const heads = page.locator(".grid-heads");
  await expect(heads).toContainText("晚上");
  await cell(page, at(13, "eve")).scrollIntoViewIfNeeded();
  await page.evaluate(() => window.scrollBy(0, 200));
  await expect.poll(async () => (await heads.boundingBox())!.y).toBeLessThan(2);
  expect((await cell(page, at(0, "eve")).boundingBox())!.y, "the first days went up under them").toBeLessThan(0);
  await expect(heads).toBeInViewport();
  // a slot near the top still takes a tap: it comes out from under the names
  await cell(page, at(1, "eve")).click();
  await expect(cell(page, at(1, "eve"))).toHaveAttribute("data-mine", "yes");
});

test("opening shows the page's shape, and says so when the network is slow", async ({ browser }) => {
  const host = await phone(browser);
  const { url } = await make(host, "周末火锅");
  const page = await phone(browser);
  // every look at the gathering waits until the test lets it go (WebKit looks twice on opening)
  let release!: () => void;
  const released = new Promise<void>((done) => (release = done));
  await page.route("**/when/api/e/*", async (route) => {
    if (route.request().method() === "GET") await released;
    await route.continue();
  });
  await page.goto(url);
  await expect(page.locator(".skeleton")).toBeVisible();
  await expect(page.locator(".skeleton")).toHaveAttribute("aria-busy", "true");
  await expect(page.locator(".skeleton .sr-only")).toHaveText("正在打开");
  await expect(page.locator(".sk-cell")).toHaveCount(30);
  await expect(page.locator(".skeleton .loading")).toHaveText("网有点慢，马上就好", { timeout: 4000 });
  release();
  await expect(page.locator(".event-head h1")).toHaveText("周末火锅");
  await expect(page.locator(".skeleton")).toHaveCount(0);
});
