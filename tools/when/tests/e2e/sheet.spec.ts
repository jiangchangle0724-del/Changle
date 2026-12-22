// The sheets (2026-12-21): they come up from the bottom and go the way a phone's own do: dragged down by
// the top, following the finger; a flick; the back button; Escape; a tap beside them. Let go too
// early, one comes back. One sheet opening another is one step back, not two.
import { expect, test, type Page } from "@playwright/test";
import { ahead, closePhones, on, open, plan, sheet } from "./helpers";

test.afterEach(async ({ browser }) => {
  await closePhones(browser);
});
const days = ahead(7);
const top = async (page: Page) => (await sheet(page).boundingBox())!;

test("dragged away, let go too early, flicked, by the back button, and beside it", async ({ browser, request }) => {
  const p = await plan(request, "周末火锅", { days, people: { Steve: on(days, "eve:0"), 阿May: on(days, "eve:0") }, host: "Steve" });
  const page = await open(browser, p, "host");
  const manage = page.getByRole("button", { name: "管理", exact: true });
  const up = async () => {
    await manage.click();
    await expect(sheet(page)).toBeVisible();
    // it has come all the way up
    await sheet(page).evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)));
    return top(page);
  };
  const { x, y, width, height } = await up();
  const grip = { x: x + width / 2, y: y + 14 };

  // it follows the finger exactly, and gives a little upwards
  await page.mouse.move(grip.x, grip.y);
  await page.mouse.down();
  await page.mouse.move(grip.x, grip.y + 60, { steps: 4 });
  expect(Math.abs((await top(page)).y - (y + 60))).toBeLessThan(1.5);
  await page.mouse.move(grip.x, grip.y - 60, { steps: 4 });
  const above = y - (await top(page)).y;
  expect(above).toBeGreaterThan(2);
  expect(above).toBeLessThan(20);
  // let go near where it was: it comes back
  await page.mouse.move(grip.x, grip.y + 30, { steps: 6 });
  await page.waitForTimeout(160);
  await page.mouse.up();
  await expect.poll(async () => Math.round((await top(page)).y)).toBe(Math.round(y));

  // let go more than halfway down: gone, and the page underneath can be used at once
  await page.mouse.move(grip.x, grip.y);
  await page.mouse.down();
  await page.mouse.move(grip.x, grip.y + height * 0.6, { steps: 10 });
  await page.waitForTimeout(160);
  await page.mouse.up();
  await expect(sheet(page)).toHaveCount(0);
  await expect(page.locator("html")).not.toHaveClass(/has-sheet/);
  expect(await page.evaluate(() => history.state?.sheet ?? null)).toBeNull();

  // the phone's back button closes it and stays on the page; Escape; a tap beside it
  await up();
  await page.goBack();
  await expect(sheet(page)).toHaveCount(0);
  await expect(page).toHaveURL(new RegExp(p.code));
  await up();
  await page.keyboard.press("Escape");
  await expect(sheet(page)).toHaveCount(0);
  await up();
  await page.mouse.click(100, 40);
  await expect(sheet(page)).toHaveCount(0);
  await expect(manage).toBeFocused();
});

test("one sheet opens another: one step back closes both, and the page keeps its place", async ({ browser, request }) => {
  const p = await plan(request, "周末火锅", { days: ahead(14), people: { Steve: on(ahead(14), "eve:0"), 阿May: on(ahead(14), "eve:0") }, host: "Steve" });
  const page = await open(browser, p, "host");
  await page.locator(".person", { hasText: "阿May" }).scrollIntoViewIfNeeded();
  await page.evaluate(() => scrollBy(0, 200));
  const place = await page.evaluate(() => scrollY);
  const steps = await page.evaluate(() => history.length);
  await page.locator('.grid-all .cell[data-best]').click();
  await expect(sheet(page).locator("h2")).toContainText("晚上");
  await page.keyboard.press("Escape");
  await expect(sheet(page)).toHaveCount(0);
  expect(await page.evaluate(() => scrollY)).toBe(place);

  await page.evaluate(() => scrollTo(0, 0));
  await page.getByRole("button", { name: "管理", exact: true }).click();
  await sheet(page).getByRole("button", { name: /^替人代填/ }).click();
  await expect(sheet(page).locator("h2")).toHaveText("替人代填");
  await expect(sheet(page).locator("input")).toBeFocused();
  await expect.poll(() => page.evaluate(() => history.length)).toBe(steps + 1);
  await page.goBack();
  await expect(sheet(page)).toHaveCount(0);
  await expect(page).toHaveURL(new RegExp(p.code));
});
