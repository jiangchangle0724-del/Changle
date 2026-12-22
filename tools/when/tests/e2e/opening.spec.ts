// Opening a gathering: its shape comes first, and after two seconds the page says the network is
// slow (the site's rule for loading). Then the grid is in reach without scrolling.
import { expect, test } from "@playwright/test";
import { ahead, closePhones, newcomer, on, phone, plan, slot } from "./helpers";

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

test("a friend who opens the link can fill in a week without scrolling, whatever the phone", async ({ browser, request }) => {
  const p = await plan(request, "周末火锅", { days: ahead(7), people: { Steve: on(ahead(7), "eve:0") } });
  for (const viewport of [
    { width: 390, height: 844 },
    { width: 375, height: 667 },
    { width: 360, height: 740 },
  ]) {
    const page = await newcomer(browser, { viewport });
    await page.goto(p.url);
    // the first cell and the button that ends it, both in view
    await expect(slot(page, p.days[0], "morning")).toBeInViewport({ ratio: 1 });
    await expect(page.locator(".foot .btn").last()).toBeInViewport({ ratio: 1 });
    const foot = (await page.locator(".foot").boundingBox())!.y;
    const last = (await slot(page, p.days[6], "eve").boundingBox())!;
    // on a phone of today's size the whole week is
    if (viewport.height > 700) expect(last.y + last.height, `${viewport.width} × ${viewport.height}`).toBeLessThanOrEqual(foot);
  }
});
