import { expect, test, type APIRequestContext, type Page } from "@playwright/test";
import type { BoardPage } from "../../src/api.ts";
import { weekdayOf } from "../../src/engine/slots.ts";
import { vancouverClock, vancouverDay } from "../../src/engine/time.ts";
import { SESSION } from "../accounts.ts";
import { as, fits, phone, putAway, word } from "./help.ts";

test.afterEach(putAway);

// 计费规则 (T89) and 分时段价格 (T90): a hall charges by the half hour with an hour the least, and less on weekday
// afternoons. Whoever books sees what each time comes to; whoever closes a table sees how the bill was worked out, and
// may write down what was really taken. Open around the clock here, so the tests don't mind the hour.

/** (bookings are counted by network, so many a day: these come from one of their own) */
const NET = { "cf-connecting-ip": "198.51.100.83" };
const HALL = {
  on: true,
  unit: "table",
  shared: 0,
  kinds: [{ id: "pool", name: "中式八球", note: "", count: 6, price: 1800, seats: 0, minutes: null }],
  week: Array.from({ length: 7 }, () => ({ from: 0, to: 1440 })),
  shut: [],
  step: 30,
  least: 60,
  most: 240,
  lead: 0,
  ahead: 14,
  hold: 15,
  gap: 0,
  ask: false,
  live: true,
  address: "",
  note: "",
};

async function hall(request: APIRequestContext, more: Record<string, unknown> = {}, demo = false): Promise<string> {
  const slug = `price-${word()}`;
  const made = await request.post("/tuan/api/admin/shops", { headers: as(SESSION.owner), data: { slug, demo, name: "八号台球（测试）", kind: "play", contact: "微信 hall-test", members: ["leader@example.com"] } });
  expect(made.status(), await made.text()).toBe(200);
  const saved = await request.post(`/tuan/api/my/shops/${slug}/booking`, { headers: as(SESSION.leader), data: { ...HALL, ...more } });
  expect(saved.status(), await saved.text()).toBe(200);
  return slug;
}
/** The day in the strip that's the next of a day of the week, never today. */
const dayAhead = (page: Page, weekday: number) => {
  const today = weekdayOf(vancouverDay(Date.now()));
  return page.locator(".slot-day").nth((weekday - today + 7) % 7 || 7);
};

test("a hall says what weekday afternoons cost and how time is charged; whoever books sees what each time comes to", async ({ browser, request }) => {
  const slug = await hall(request);
  const page = await phone(browser, { session: SESSION.leader });
  await page.goto(`/tuan/my/s/${slug}/booking`);
  await page.locator(".board-row", { hasText: "中式八球" }).click();
  const sheet = page.getByRole("dialog", { name: "中式八球" });
  // one tap fills in the days and the hours: only the price is left to type
  await sheet.getByRole("button", { name: "平日白天" }).click();
  await expect(sheet.locator('select[name="rate-0-days"]')).toHaveValue("1,2,3,4,5");
  await expect(sheet.locator('select[name="rate-0-from"]')).toHaveValue("0");
  await expect(sheet.locator('select[name="rate-0-to"]')).toHaveValue("1080");
  const price = sheet.locator('input[name="rate-0-price"]');
  await expect(price).toHaveValue("18");
  // (left without one, it's asked for again)
  await price.fill("");
  await sheet.getByRole("button", { name: "好了" }).click();
  await expect(price).toBeFocused();
  await price.fill("12");
  // one put there by mistake goes, and takes nothing of the other along
  await sheet.getByRole("button", { name: "周末", exact: true }).click();
  await expect(sheet.locator(".rates li")).toHaveCount(2);
  await sheet.getByRole("button", { name: "去掉这个时段" }).nth(1).click();
  await expect(sheet.locator(".rates li")).toHaveCount(1);
  await expect(price).toHaveValue("12");
  await sheet.getByRole("button", { name: "好了" }).click();
  await expect(page.locator(".board-row").first()).toContainText("$12–$18 / 小时");
  await page.locator('select[name="bill-step"]').selectOption("30");
  await page.locator('select[name="bill-least"]').selectOption("60");
  await page.getByRole("button", { name: "保存", exact: true }).click();
  await expect(page.locator(".toast")).toBeVisible();
  await page.reload();
  await expect(page.locator(".board-row").first()).toContainText("$12–$18 / 小时");
  await expect(page.locator('select[name="bill-step"]')).toHaveValue("30");
  await expect(page.locator('select[name="bill-least"]')).toHaveValue("60");

  const buyer = await phone(browser, { extraHTTPHeaders: NET });
  await buyer.goto(`/tuan/s/${slug}`);
  await expect(buyer.locator(".book-has li").first()).toContainText("$12–$18 / 小时");
  await buyer.goto(`/tuan/s/${slug}/book`);
  // a Wednesday: two hours at two are $24, at five they're half and half, in the evening $36
  await dayAhead(buyer, 3).click();
  await expect(buyer.locator(".book-rates")).toHaveText("18:00 前 $12 / 小时 · 18:00 后 $18 / 小时");
  const slot = (time: string) => buyer.locator(".book-slot", { hasText: time });
  await expect(slot("14:00").locator(".book-cost")).toHaveText("$24");
  await expect(slot("14:00").locator(".book-cost")).toHaveAttribute("data-low", "");
  await expect(slot("17:00").locator(".book-cost")).toHaveText("$30");
  await expect(slot("19:00").locator(".book-cost")).toHaveText("$36");
  await expect(slot("19:00").locator(".book-cost")).not.toHaveAttribute("data-low", "");
  await expect(buyer.locator(".book-terms")).toContainText("到店付款，网站不收钱。");
  await expect(buyer.locator(".book-terms")).toContainText("计时：不满 30 分钟按 30 分钟算，最少算 1 小时。");
  // on a Saturday it's the same all day, and nothing is said under the times
  await dayAhead(buyer, 6).click();
  await expect(buyer.locator(".book-rates")).toHaveText("$18 / 小时");
  await expect(buyer.locator(".book-cost")).toHaveCount(0);
  await dayAhead(buyer, 3).click();
  await buyer.getByRole("button", { name: /^17:00 剩 \d \$30$/ }).click();
  await buyer.fill('input[name="name"]', "林小姐");
  await buyer.fill('input[name="phone"]', "604 555 0183");
  await buyer.getByRole("button", { name: "预约 · 约 $30.00" }).click();
  await expect(buyer.locator(".ticket")).toBeVisible();
  await expect(buyer.locator("body")).toContainText("约 $30.00");
});

test("a table that ran over two prices is billed for each, by the half hour; what was really taken is written in its place", async ({ browser, request }) => {
  // (the price changes some twenty minutes from now, whatever the hour: today's alone, at midnight at the latest, so one that runs past midnight has no third)
  const clock = vancouverClock(Date.now());
  const [hour, minute] = clock.slice(11).split(":").map(Number);
  const turns = Math.min(1440, Math.ceil((hour * 60 + minute + 20) / 15) * 15);
  const today = new Date(`${clock.slice(0, 10)}T12:00:00Z`).getUTCDay();
  // (many tables: an example hall's are somebody's by the throw of a die, and once in a while all six were)
  const slug = await hall(request, { kinds: [{ ...HALL.kinds[0], count: 16, rates: [{ days: [today], from: 0, to: turns, price: 1200 }] }], billStep: 30, billLeast: 60 }, true);
  const page = await phone(browser);
  // (an example hall is played with on this phone; its clock, and the server's as it hears of it, go on by hand)
  let ahead = 0;
  await page.clock.install();
  await page.route(`**/tuan/api/my/shops/${slug}/bookings*`, async (route) => {
    const answer = await route.fetch();
    const data = (await answer.json()) as BoardPage;
    await route.fulfill({ response: answer, json: { ...data, now: data.now + ahead } });
  });
  await page.goto(`/tuan/my/s/${slug}/bookings?look=${slug}`);
  const tiles = page.locator(".board-tile");
  await expect(tiles.first()).toBeVisible();
  const sheet = page.getByRole("dialog");
  // (a free one with nobody due: one that's free now may be somebody's by the minute it's tapped)
  let mine = tiles.first();
  await expect(async () => {
    if (await sheet.count()) await page.keyboard.press("Escape");
    const free = await tiles.evaluateAll((all) => all.map((one) => (one.getAttribute("data-state") === "free" ? (one.textContent ?? "").length : Infinity)));
    mine = tiles.nth(free.indexOf(Math.min(...free)));
    await mine.click();
    await expect(sheet).toContainText("走的时候分时段算，现在是 $12 / 小时", { timeout: 1000 });
  }).toPass();
  await sheet.getByRole("button", { name: "开台", exact: true }).click();
  await expect(mine).toHaveAttribute("data-state", "busy");
  ahead = 80 * 60_000;
  await page.clock.fastForward(ahead);
  await expect(mine.locator(".tile-main")).toContainText("1:2");
  await mine.click();
  await expect(sheet).toContainText("按 1 小时 30 分钟算");
  await sheet.getByRole("button", { name: "结台" }).click();
  const pieces = sheet.locator(".bill-pieces li");
  await expect(pieces).toHaveCount(2);
  await expect(pieces.first()).toContainText("$12 / 小时");
  await expect(pieces.last()).toContainText("$18 / 小时");
  // both together: the hour and a half, each at its own price
  const minutes = (await pieces.allInnerTexts()).map((text) => Number(/(\d+) 小时(?! 起)/.exec(text)?.[1] ?? 0) * 60 + Number(/(\d+) 分钟/.exec(text)?.[1] ?? 0));
  expect(minutes[0] + minutes[1]).toBe(90);
  const worked = `$${(Math.round((minutes[0] * 1200 + minutes[1] * 1800) / 60) / 100).toFixed(2)}`;
  await expect(sheet.locator(".board-total")).toHaveText(worked);

  await sheet.getByRole("button", { name: "收的不是这个数？改一下" }).click();
  await sheet.locator('input[name="charged"]').fill("20");
  await sheet.getByRole("button", { name: "记下", exact: true }).click();
  await expect(page.locator(".toast")).toContainText("记下了：收了 $20.00");
  await expect(sheet.locator(".board-total")).toHaveText("$20.00");
  await expect(sheet).toContainText(`按时间算是 ${worked}`);
});

test("the settings, the times and the bill fit the narrowest phone, in both languages", async ({ browser, request }) => {
  const slug = await hall(request, {
    kinds: [{ ...HALL.kinds[0], price: 128_888, rates: [{ days: [1, 2, 3, 4, 5], from: 0, to: 1080, price: 118_888 }, { days: [5, 6], from: 1320, to: 2160, price: 198_888 }, { days: [0, 1, 2, 3, 4, 5, 6], from: 780, to: 1350, price: 158_888 }] }],
    billStep: 15,
    billLeast: 90,
  });
  for (const locale of ["zh-CN", "en-CA"]) {
    const narrow = { viewport: { width: 320, height: 640 }, locale };
    const page = await phone(browser, { ...narrow, session: SESSION.leader });
    await page.goto(`/tuan/my/s/${slug}/booking`);
    await expect(page.locator('select[name="bill-step"]')).toBeVisible();
    await fits(page, `the settings (${locale})`);
    await page.locator(".board-row").first().click();
    await expect(page.locator(".rates li")).toHaveCount(3);
    await fits(page, `a kind's prices (${locale})`);
    const buyer = await phone(browser, { ...narrow, extraHTTPHeaders: NET });
    await buyer.goto(`/tuan/s/${slug}/book`);
    await dayAhead(buyer, 5).click();
    await expect(buyer.locator(".book-cost").first()).toBeVisible();
    await fits(buyer, `the times and what they come to (${locale})`);
  }
});
