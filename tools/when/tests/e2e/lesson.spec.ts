// 教一下 (2026-12-03): the first time someone fills in, once the grid is scrolled to, a hand drags over
// three slots of a row, which show what they'd become; nothing is answered. Once per phone.
import { expect, test } from "@playwright/test";
import { at, cell, join, make, newcomer, phone } from "./helpers";

const toGrid = (page: import("@playwright/test").Page) => page.locator(".grid").evaluate((el) => el.scrollIntoView({ block: "start" }));

test("once per phone: a hand drags over three slots, and nothing is answered", async ({ browser }) => {
  const host = await phone(browser);
  const { url } = await make(host, "周末火锅");
  const page = await newcomer(browser);
  await join(page, url, "阿May");
  await expect(page.locator(".lesson-hand")).toHaveCount(0);
  await toGrid(page);
  await expect(page.locator(".lesson-hand")).toBeVisible();
  await expect(page.locator(".lesson-tip")).toHaveText("按住拖，一次涂一片");
  // the three light up one after another, dashed: a preview
  await expect(page.locator(".cell[data-ghost]")).toHaveCount(3);
  await expect(page.locator('.cell[data-mine="yes"]')).toHaveCount(0);
  // and it goes by itself
  await expect(page.locator(".lesson-hand")).toHaveCount(0, { timeout: 6000 });
  await expect(page.locator(".cell[data-ghost]")).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.getItem("when.taught"))).toBe("1");
  // not again on this phone
  await page.reload();
  await toGrid(page);
  await page.waitForTimeout(800);
  await expect(page.locator(".lesson-hand")).toHaveCount(0);
});

test("a tap stops it and counts; less motion, or answers already, and there's none", async ({ browser }) => {
  const host = await phone(browser);
  const { url } = await make(host, "周末火锅");
  const page = await newcomer(browser);
  await join(page, url, "小王");
  await toGrid(page);
  await expect(page.locator(".lesson-hand")).toBeVisible();
  await cell(page, at(1, "morning")).click();
  await expect(page.locator(".lesson-hand")).toHaveCount(0);
  await expect(cell(page, at(1, "morning"))).toHaveAttribute("data-mine", "yes");

  const still = await newcomer(browser, { reducedMotion: "reduce" });
  await join(still, url, "Mary Ann");
  await toGrid(still);
  await still.waitForTimeout(800);
  await expect(still.locator(".lesson-hand")).toHaveCount(0);

  // the host has answered: nothing to teach
  await host.goto(url);
  await cell(host, at(0, "eve")).click();
  await host.evaluate(() => localStorage.removeItem("when.taught"));
  await toGrid(host);
  await host.waitForTimeout(800);
  await expect(host.locator(".lesson-hand")).toHaveCount(0);
});
