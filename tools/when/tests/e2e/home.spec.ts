// The home page: a gathering without typing a word. The table turns under a finger and rests with a
// dish in front, which writes the title; words of one's own bring their dish round; plates go on days
// with a tap or a swipe; and what most never need is one tap away.
import { expect, test, type Page } from "@playwright/test";
import { addDays, dayPicks, vancouverDay } from "../../src/engine";
import { closePhones, phone, sheet, stateOf } from "./helpers";

test.afterEach(async ({ browser }) => {
  await closePhones(browser);
});

const today = vancouverDay(Date.now());
const title = (page: Page) => page.locator('input[name="title"]');
const front = (page: Page) => page.locator('.wheel-dish[aria-pressed="true"]');
const lit = (page: Page) => page.locator('.cal-day[aria-pressed="true"]').evaluateAll((els) => els.map((el) => (el as HTMLElement).dataset.day));
/** The table has come to rest. */
const rest = async (page: Page) => {
  let last = "";
  await expect
    .poll(
      async () => {
        const now = await page.locator(".wheel-dish").first().evaluate((el) => (el as HTMLElement).style.transform);
        const still = now === last;
        last = now;
        return still;
      },
      { intervals: [120] },
    )
    .toBe(true);
};

test("the table turns under the finger, goes on by itself, and rests with a dish in front", async ({ browser }) => {
  const page = await phone(browser);
  await page.goto("/when/");
  await rest(page);
  await expect(front(page)).toHaveAccessibleName("吃火锅");
  await expect(title(page)).toHaveValue("吃火锅");
  // dragged to the left by about a dish: the next one comes round
  const box = (await page.locator(".wheel").boundingBox())!;
  const y = box.y + 70;
  await page.mouse.move(box.x + 260, y);
  await page.mouse.down();
  await page.mouse.move(box.x + 160, y, { steps: 8 });
  await page.mouse.up();
  await rest(page);
  await expect(front(page)).toHaveCount(1);
  await expect(front(page)).not.toHaveAccessibleName("吃火锅");
  // (flicked as fast as this it can go as far as the pencil, which leaves the title to be written)
  const dishName = (await front(page).getAttribute("aria-label"))!;
  await expect(title(page)).toHaveValue(dishName === "自己写" ? "" : dishName);
  // it always rests square: the one in front is in the middle
  const dish = (await front(page).boundingBox())!;
  expect(Math.abs(dish.x + dish.width / 2 - (box.x + box.width / 2))).toBeLessThan(2);
});

test("a tap brings a dish round; words of one's own bring theirs, and are kept", async ({ browser }) => {
  const page = await phone(browser);
  await page.goto("/when/");
  await rest(page);
  await page.getByRole("button", { name: "喝咖啡" }).click();
  await expect(title(page)).toHaveValue("喝咖啡");
  await expect(front(page)).toHaveAccessibleName("喝咖啡");
  // the dish in front, tapped: its words are ready to be written over
  await rest(page);
  await front(page).click();
  await expect(title(page)).toBeFocused();
  await title(page).fill("周末去唱歌");
  await expect(front(page)).toHaveAccessibleName("去唱K");
  await expect(title(page)).toHaveValue("周末去唱歌");
  // something the table doesn't know: the pencil, and the words stay
  await title(page).fill("开个会");
  await expect(front(page)).toHaveAccessibleName("自己写");
  await expect(title(page)).toHaveValue("开个会");
  // in English the dishes speak English
  await page.click(".bar-lang");
  await expect(page.getByRole("button", { name: "A birthday" })).toHaveCount(1);
  await expect(title(page)).toHaveValue("开个会");
});

test("plates on days: this weekend to start with, a tap, a swipe, two weeks, later days", async ({ browser }) => {
  const page = await phone(browser);
  await page.goto("/when/");
  const [weekend, next, two] = dayPicks(today);
  expect(await lit(page)).toEqual(weekend.days);
  const picks = page.locator(".pick");
  await expect(picks.first()).toHaveAttribute("aria-pressed", "true");
  await picks.nth(1).click();
  expect(await lit(page)).toEqual(next.days);
  await picks.nth(2).click();
  expect(await lit(page)).toEqual(two.days);

  // one off, and one on
  const tomorrow = addDays(today, 1);
  const cell = (day: string) => page.locator(`.cal-day[data-day="${day}"]`);
  await cell(tomorrow).click();
  expect(await lit(page)).toEqual(two.days.filter((d) => d !== tomorrow));
  await expect(picks.nth(2)).toHaveAttribute("aria-pressed", "false");
  // a swipe from a day that's off lays a plate on every day it passes, and nothing is tapped twice
  while ((await lit(page)).length > 0) await page.locator('.cal-day[aria-pressed="true"]').first().click();
  const [from, to] = [(await cell(addDays(today, 7)).boundingBox())!, (await cell(addDays(today, 9)).boundingBox())!];
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, { steps: 8 });
  await page.mouse.up();
  expect(await lit(page)).toEqual([7, 8, 9].map((n) => addDays(today, n)));
  // later days come in as they're asked for, up to eight weeks
  const later = page.getByRole("button", { name: "再往后" });
  while ((await later.count()) > 0) await later.click();
  await expect(cell(addDays(today, 56))).toHaveCount(1);
  await expect(cell(addDays(today, 57))).toHaveCount(0);

  // and that is what the gathering asks about
  await page.getByRole("button", { name: "发给朋友" }).click();
  await expect(sheet(page)).toBeVisible();
  expect((await stateOf(page.request, page.url().split("/").pop()!)).days).toEqual([7, 8, 9].map((n) => addDays(today, n)));
});

test("no words or no days: it says which is missing; whole days are under more options", async ({ browser }) => {
  const page = await phone(browser);
  await page.goto("/when/");
  // round to the covered dish, by the arrow keys
  await rest(page);
  await front(page).focus();
  for (let i = 0; i < 6; i++) {
    await page.keyboard.press("ArrowRight");
    await page.waitForTimeout(120);
  }
  await expect(front(page)).toHaveAccessibleName("自己写");
  await expect(front(page)).toBeFocused();
  await expect(title(page)).toHaveValue("");
  await page.getByRole("button", { name: "发给朋友" }).click();
  await expect(page.locator(".home-go .problem")).toHaveText("写一下约大家做什么");
  await title(page).fill("去 Tofino 露营");
  await expect(page.locator(".home-go .problem")).toHaveCount(0);
  while ((await page.locator('.cal-day[aria-pressed="true"]').count()) > 0) await page.locator('.cal-day[aria-pressed="true"]').first().click();
  await page.getByRole("button", { name: "发给朋友" }).click();
  await expect(page.locator(".home-go .problem")).toHaveText("至少选一天");
  await page.locator(".pick").nth(2).click();

  // a phone that has hosted nothing is asked nothing about old friends
  await page.getByRole("button", { name: "更多选项" }).click();
  await expect(sheet(page).locator("#crew-label")).toHaveCount(0);
  await sheet(page).getByRole("button", { name: /^哪天有空就行/ }).click();
  await sheet(page).getByRole("button", { name: "好了" }).click();
  await expect(page.locator(".home-more .chip").last()).toHaveText("哪天有空就行");
  await page.getByRole("button", { name: "发给朋友" }).click();
  await expect(sheet(page)).toBeVisible();
  expect((await stateOf(page.request, page.url().split("/").pop()!)).grain).toBe("day");
  // its grid has one row: the whole day
  await page.keyboard.press("Escape");
  await expect(page.locator(".grid-part").first()).toHaveText("整天");
});
