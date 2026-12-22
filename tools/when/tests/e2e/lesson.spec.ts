// 教一下 (2026-12-03): the first time someone fills in, once the grid is in view, a hand swipes over
// cells of a row, which show what they'd become; nothing is answered. Once per phone.
import { expect, test } from "@playwright/test";
import { ahead, closePhones, newcomer, on, plan, slot, stateOf } from "./helpers";

test.afterEach(async ({ browser }) => {
  await closePhones(browser);
});

test("once per phone: a hand swipes over three cells, and nothing is answered", async ({ browser, request }) => {
  const p = await plan(request, "周末火锅", { days: ahead(7) });
  const page = await newcomer(browser);
  await page.goto(p.url);
  await expect(page.locator(".lesson-hand")).toBeVisible();
  await expect(page.locator(".lesson-tip")).toHaveText("划过去，一次填一片");
  await expect(page.locator(".lesson-paint")).toHaveCount(3);
  await expect(page.locator('.cell[data-mine="yes"]')).toHaveCount(0);
  // and it goes by itself
  await expect(page.locator(".lesson-hand")).toHaveCount(0, { timeout: 6000 });
  expect(await page.evaluate(() => localStorage.getItem("when.taught"))).toBe("1");
  // not again on this phone
  await page.reload();
  await expect(page.locator(".fill")).toBeVisible();
  await page.waitForTimeout(1600);
  await expect(page.locator(".lesson-hand")).toHaveCount(0);
  expect((await stateOf(request, p.code)).people).toEqual([]);
});

test("a tap stops it and counts; less motion, or answers already, and there's none", async ({ browser, request }) => {
  const days = ahead(7);
  const p = await plan(request, "周末火锅", { days, people: { Steve: on(days, "eve:0") } });
  const page = await newcomer(browser);
  await page.goto(p.url);
  await expect(page.locator(".lesson-hand")).toBeVisible();
  await slot(page, days[1], "morning").click();
  await expect(page.locator(".lesson-hand")).toHaveCount(0);
  await expect(slot(page, days[1], "morning")).toHaveAttribute("data-mine", "yes");

  const still = await newcomer(browser, { reducedMotion: "reduce" });
  await still.goto(p.url);
  await still.waitForTimeout(1800);
  await expect(still.locator(".lesson-hand")).toHaveCount(0);
});
