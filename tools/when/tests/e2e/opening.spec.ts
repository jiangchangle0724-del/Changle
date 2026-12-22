// Opening a gathering: its shape comes first, and after two seconds the page says the network is
// slow (the site's rule for loading). Then the grid is in reach without scrolling.
import { expect, test } from "@playwright/test";
import type { Part } from "../../src/engine";
import { ahead, closePhones, edit, on, open, phone, plan, savedAs, slot, type Plan } from "./helpers";

test.afterEach(async ({ browser }) => {
  await closePhones(browser);
});

test("opening shows the page's shape, and says so when the network is slow", async ({ browser, request }) => {
  const p = await plan(request, "周末火锅");
  const page = await phone(browser);
  // every look at the gathering waits until the test lets it go (WebKit looks twice on opening)
  let release!: () => void;
  const released = new Promise<void>((ready) => (release = ready));
  await page.route("**/when/api/e/*", async (route) => {
    if (route.request().method() === "GET") await released;
    await route.continue();
  });
  await page.goto(p.url);
  await expect(page.locator(".skeleton")).toBeVisible();
  await expect(page.locator(".skeleton")).toHaveAttribute("aria-busy", "true");
  await expect(page.locator(".skeleton .sr-only")).toHaveText("正在打开");
  await expect(page.locator(".skeleton .loading")).toHaveText("网有点慢，马上就好", { timeout: 4000 });
  release();
  await expect(page.locator(".head h1")).toHaveText("周末火锅");
  await expect(page.locator(".skeleton")).toHaveCount(0);
});

test("someone with a seat at the table sees it at once, by name, and people sit down when they come in", async ({ browser, request }) => {
  const days = ahead(7);
  const p = await plan(request, "周末火锅", { days, people: { Steve: on(days, "eve:0"), 阿May: on(days, "eve:0") } });
  const page = await open(browser, p, "阿May");
  await expect(page.locator(".everyone")).toBeVisible();
  let release!: () => void;
  const released = new Promise<void>((ready) => (release = ready));
  await page.route("**/when/api/e/*", async (route) => {
    if (route.request().method() === "GET") await released;
    await route.continue();
  });
  await page.reload();
  await expect(page.locator(".skeleton svg.table")).toBeVisible();
  await expect(page.locator(".skeleton .sk-cell")).toHaveCount(0);
  await expect(page.locator(".bar-title")).toHaveText("周末火锅");
  release();
  await expect(page.locator("svg.table .seat[data-sits] .seat-face")).toHaveCount(2);
  await expect(page.locator(".skeleton")).toHaveCount(0);
});

/** What browsers leave of a phone: an iPhone's Safari with both its bars, WeChat, an iPhone SE's Safari, a small Android, the smallest there is. */
const PHONES = [
  { width: 390, height: 664 },
  { width: 393, height: 753 },
  { width: 375, height: 553 },
  { width: 360, height: 640 },
  { width: 320, height: 568 },
];

test("a friend who opens the link sees the whole week over the button, evenings and all, whatever the phone", async ({ browser, request }) => {
  const days = ahead(7);
  const p = await plan(request, "周末火锅", { days, people: { Steve: on(days, "eve:0"), 阿May: on(days, "eve:1") } });
  for (const viewport of PHONES)
    for (const who of [undefined, "阿May"]) {
      const page = await open(browser, p, who, { viewport });
      if (who) await edit(page);
      const size = `${viewport.width} × ${viewport.height}, ${who ?? "someone new"}`;
      const button = (await page.locator(".foot-in").boundingBox())!.y;
      const [first, last] = [(await slot(page, days[0], "morning").boundingBox())!, (await slot(page, days[6], "eve").boundingBox())!];
      expect(last.y + last.height, size).toBeLessThanOrEqual(button);
      // and still a finger's size
      expect(first.height, size).toBeGreaterThanOrEqual(44);
      await expect(page.locator("h1")).toHaveText("周末火锅");
      await expect(page.locator("h1")).toBeInViewport({ ratio: 1 });
      await page.context().close();
    }
});

test("a longer title, or fewer days: still over the button", async ({ browser, request }) => {
  const fits = async (p: Plan, last: Part) => {
    const page = await open(browser, p, undefined, { viewport: PHONES[0] });
    const button = (await page.locator(".foot-in").boundingBox())!.y;
    const cell = (await slot(page, p.days[0], last).boundingBox())!;
    expect(cell.y + cell.height).toBeLessThanOrEqual(button + 2);
  };
  await fits(await plan(request, "佳佳生日，大家来吃蛋糕", { days: ahead(14) }), "eve");
  await fits(await plan(request, "周末火锅", { days: ahead(2) }), "eve");
});

test("someone coming back sees the best time and the whole table over the button", async ({ browser, request }) => {
  const days = ahead(7);
  const p = await plan(request, "周末火锅", { days, people: { Steve: on(days, "eve:0"), 阿May: on(days, "eve:0"), 小王: on(days, "eve:0"), 老李: {} }, host: "Steve", invited: ["Steve", "阿May", "小王", "老李", "佳佳"] });
  for (const viewport of PHONES.slice(0, 2)) {
    const page = await open(browser, p, "host", { viewport });
    const button = (await page.locator(".foot .btn-ink").boundingBox())!.y;
    for (const name of await page.locator("svg.table .seat-name").all()) {
      const box = (await name.boundingBox())!;
      expect(box.y + box.height, `${viewport.height}: ${await name.textContent()}`).toBeLessThanOrEqual(button);
    }
  }
});

test("a phone turned on its side: nothing is lost, and nothing slides sideways", async ({ browser, request }) => {
  const days = ahead(7);
  const p = await plan(request, "周末火锅", { days, people: { Steve: on(days, "eve:0"), 阿May: on(days, "eve:0") }, host: "Steve" });
  const page = await open(browser, p, "host", { viewport: PHONES[0] });
  await page.setViewportSize({ width: 750, height: 342 });
  await expect(page.locator("html")).toHaveAttribute("data-room", "tight");
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  await edit(page);
  await slot(page, days[2], "eve").scrollIntoViewIfNeeded();
  await slot(page, days[2], "eve").click();
  await savedAs(request, p.code, "Steve", on(days, "eve:0,2"));
});
