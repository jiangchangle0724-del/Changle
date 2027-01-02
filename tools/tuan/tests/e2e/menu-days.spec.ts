import AxeBuilder from "@axe-core/playwright";
import { expect, test, type APIRequestContext, type Page } from "@playwright/test";
import { weekdayOf } from "../../src/engine/slots.ts";
import { SESSION } from "../accounts.ts";
import { DAY, fits, offerOf, order, passExtra, phone, putAway, shopOf, still, typeWho, unfold } from "./help.ts";

test.afterEach(putAway);

// 哪几天有 (T155): a home kitchen's soup is made on Tuesdays and Thursdays, its rice at the weekend, its pork any day. Buyers
// see which, look at what a day has, and order for a day that has it all. And 每天最多做几份 (T156): there's only so much of it
// a day, and a day that's full leaves the next as it was. Made-up people only.

const [SOUP, RICE, PORK] = ["冬瓜排骨汤", "腊味糯米鸡", "梅菜扣肉"];
const HOURLY = { days: [0, 1, 2, 3, 4, 5, 6], from: 0, to: 1440, length: 60, cap: 0, lead: 0, ahead: 8 };
const kitchen = (request: APIRequestContext, slots: unknown = HOURLY) => shopOf(request, "kitchen", [SOUP, RICE, PORK], { 0: { days: [2, 4] }, 1: { days: [0, 6] } }, { slots });
const clean = async (page: Page, part: string) => {
  await still(page);
  expect((await new AxeBuilder({ page }).include(part).analyze()).violations.map((one) => `${one.id}: ${one.nodes.map((node) => node.target).join(" ")}`)).toEqual([]);
};
const tile = (page: Page, name: string) => page.locator(".good-cell", { has: page.locator(".good-name", { hasText: name }) });
const days = (page: Page) => page.getByRole("group", { name: "哪天要" });
/** What a day is called. (Past eleven at night today has no time left to book: the first day there is is tomorrow.) */
function called(day: string): string {
  const today = new Date(Date.now() - 7 * 3_600_000).toISOString().slice(0, 10);
  const [, month, date] = day.split("-").map(Number);
  return ["今天", "明天"][(Date.parse(day) - Date.parse(today)) / DAY] ?? `周${"日一二三四五六"[weekdayOf(day)]} ${month}/${date}`;
}
/** The first day that can be booked that's one of these weekdays, and what its button says. */
async function dayOn(request: APIRequestContext, id: string, weekdays: number[]): Promise<{ day: string; label: string }> {
  const { slots } = await offerOf(request, id);
  const { day } = slots!.find((one) => weekdays.includes(weekdayOf(one.day)))!;
  return { day, label: called(day) };
}
/** 保存 in the editor, and on the list's own page after it: gone on before then, a browser is still on its way there. */
async function saved(page: Page, id: string): Promise<void> {
  await page.getByRole("button", { name: "保存" }).click();
  await expect(page).toHaveURL(new RegExp(`/tuan/my/t/${id}$`));
}
/** The days checkout offers, as weekdays. */
const offered = async (page: Page) => (await page.locator(".slot-day span").allInnerTexts()).map((date) => {
  const [month, day] = date.match(/\d+/g)!.map(Number);
  // (by Vancouver's clock: there it's still December for the first hours of January elsewhere)
  const today = new Date(Date.now() - 7 * 3_600_000);
  const year = today.getUTCFullYear();
  return weekdayOf(`${month < 3 && today.getUTCMonth() > 9 ? year + 1 : year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`);
});

test("a menu by the day: each good says when it's had, a day tapped shows what that day has, and checkout is for the days of what's picked", async ({ browser, request }) => {
  const { slug, id } = await kitchen(request);
  const { label } = await dayOn(request, id, [2, 4]);
  const page = await phone(browser);
  await page.goto(`/tuan/s/${slug}`);
  await expect(tile(page, SOUP)).toContainText("周二、周四有");
  await expect(tile(page, RICE)).toContainText("周六、周日有");
  await expect(tile(page, PORK)).not.toContainText("有");
  await clean(page, "#app");
  await fits(page, "a shop whose goods are had on some days");
  await days(page).getByRole("button", { name: label, exact: true }).click();
  await expect(tile(page, RICE)).toHaveCount(0);
  await expect(tile(page, SOUP)).toBeVisible();
  await expect(tile(page, PORK)).toBeVisible();

  // its page: when it's had, and the first time on one of those days; back, the day is still the one picked
  await tile(page, SOUP).locator("a.good").click();
  await expect(page.locator(".detail-price")).toContainText("周二、周四有");
  await expect(page.locator(".slip-date")).toHaveText(new RegExp(`^${Number((await dayOn(request, id, [2, 4])).day.split("-")[1])}月`));
  await fits(page, "a good that's had on some days");
  await page.goBack();
  await expect(days(page).getByRole("button", { name: label, exact: true })).toHaveAttribute("aria-pressed", "true");
  for (const name of [SOUP, PORK]) await tile(page, name).locator("button.add").click();
  await page.locator(".dock-cart").click();
  await expect(page.locator(".cart-line", { hasText: SOUP })).toContainText("周二、周四有");
  await page.getByRole("dialog").getByRole("link", { name: /^去结算/ }).click();

  // only its days, the one picked on the menu first
  await expect(page.locator(".slot-day").first()).toBeVisible();
  expect(new Set(await offered(page))).toEqual(new Set([2, 4]));
  await expect(page.locator('.slot-day[aria-pressed="true"]')).toContainText(label.split(" ")[0]);
  await expect(page.locator("section[aria-labelledby='slot-title']")).toContainText(`不是每天都有：${SOUP}（周二、周四）`);
  await fits(page, "checkout for some days");
  await page.locator("label.choice", { hasText: "温哥华西区" }).click();
  await page.locator(".slot:enabled").last().click();
  await typeWho(page, "测试", "604 555 0142");
  await page.locator(".dock button[type='submit']").click();
  await expect(page).toHaveURL(/\/tuan\/o\/[2-9A-HJKMNP-Z]{6}/);
});

test("never had on the same day: which day first, the rest wait in the cart, and are next", async ({ browser, request }) => {
  const { slug, id } = await kitchen(request);
  const page = await phone(browser);
  await page.goto(`/tuan/s/${slug}`);
  for (const name of [SOUP, RICE, PORK]) await tile(page, name).locator("button.add").click();
  await page.locator(".dock").getByRole("link", { name: "去结算" }).click();
  const when = page.locator("section[aria-labelledby='slot-title']");
  await expect(when).toContainText("没有哪天能同时有这几样");
  const parts = when.locator("button.choice");
  await expect(parts).toHaveCount(2);
  await clean(page, "#app");
  await fits(page, "goods for two orders");
  await parts.filter({ hasText: RICE }).click();
  await expect(when).toContainText(`${SOUP} 留在购物车里，下一单再订。`);
  expect(new Set(await offered(page))).toEqual(new Set([0, 6]));
  // (put back, it's as it was)
  await when.getByRole("button", { name: "放回这单" }).click();
  await expect(parts).toHaveCount(2);
  await parts.filter({ hasText: RICE }).click();
  await clean(page, "#app");
  await fits(page, "one of two orders");
  await page.locator("label.choice", { hasText: "温哥华西区" }).click();
  await page.locator(".slot:enabled").last().click();
  await typeWho(page, "测试", "604 555 0143");
  await page.locator(".dock button[type='submit']").click();
  await expect(page).toHaveURL(/\/tuan\/o\/[2-9A-HJKMNP-Z]{6}/);
  await expect(page.locator("#app")).toContainText(RICE);
  // the soup is still in the cart, a tap from its own order
  await page.locator(".dock-ink").getByRole("link", { name: "接着下单" }).click();
  await expect(page.locator(".slot-day").first()).toBeVisible();
  expect(new Set(await offered(page))).toEqual(new Set([2, 4]));
  await expect(page.locator("form")).not.toContainText(PORK);
});

test("a merchant taps the days a good is made; days no time can be booked for are said, and buyers see the rest", async ({ browser, request }) => {
  const { slug, id } = await kitchen(request, { ...HOURLY, days: [1, 2, 3, 4, 5], ahead: 3 });
  const page = await phone(browser, { session: SESSION.leader });
  await page.goto(`/tuan/my/t/${id}/edit`);
  const row = page.locator(".row-btn", { hasText: PORK });
  await row.click();
  const sheet = page.getByRole("dialog");
  await unfold(page, "哪几天有");
  await expect(sheet.locator("details.fold", { hasText: "哪几天有" })).toContainText("每天都有");
  await sheet.getByRole("button", { name: "周五", exact: true }).click();
  await expect(sheet).toContainText("现在顾客最多只能约到 3 天内");
  await sheet.getByRole("button", { name: "周六", exact: true }).click();
  await expect(sheet).toContainText("你的预约时间没有周六，顾客约不到");
  await sheet.getByRole("button", { name: "周六", exact: true }).click();
  await clean(page, "[role='dialog']");
  await fits(page, "the days a good is made");
  await sheet.getByRole("button", { name: "确定" }).click();
  await expect(row).toContainText("周五有");
  await saved(page, id);
  expect((await offerOf(request, id)).items.map((item) => item.days)).toEqual([[2, 4], [0, 6], [5]]);
  await page.goto(`/tuan/s/${slug}`);
  await expect(tile(page, PORK)).toContainText("周五有");
});

test("where no times are booked, the days are said, and the two of them settle one", async ({ browser, request }) => {
  const { slug, id } = await kitchen(request, null);
  const page = await phone(browser);
  await page.goto(`/tuan/s/${slug}`);
  // (a week of days to look at)
  await expect(days(page).getByRole("button")).toHaveCount(8);
  for (const name of [SOUP, RICE]) await tile(page, name).locator("button.add").click();
  await page.goto(`/tuan/t/${id}?go=checkout`);
  await expect(page.locator("form")).toContainText(`不是每天都有：${SOUP}（周二、周四）、${RICE}（周六、周日）`);
  await expect(page.locator(".slot-day")).toHaveCount(0);
});

test("a shop writes how many it makes a day, once; buyers see which days are full, and checkout has only the others", async ({ browser, request }) => {
  const { slug, id } = await kitchen(request, { ...HOURLY, ahead: 5 });
  const shop = await phone(browser, { session: SESSION.leader });
  await shop.goto(`/tuan/my/t/${id}/edit`);
  await shop.locator(".row-btn", { hasText: PORK }).click();
  const sheet = shop.getByRole("dialog");
  await sheet.locator('input[name="item-stock"]').fill("3");
  await sheet.locator("label.choice", { hasText: "每天都有这么多" }).click();
  await expect(sheet.getByLabel("每天最多（个）")).toHaveValue("3");
  await clean(shop, "[role='dialog']");
  await fits(shop, "so many a day");
  await sheet.getByRole("button", { name: "确定" }).click();
  await expect(shop.locator(".row-btn", { hasText: PORK })).toContainText("每天 3 个");
  await saved(shop, id);
  expect((await offerOf(request, id)).items.find((item) => item.name === PORK)).toMatchObject({ left: null, daily: 3000 });
  // (on the stock sheet it's the same one number)
  await shop.goto(`/tuan/my/goods?shop=${slug}`);
  await shop.getByRole("button", { name: /^库存/ }).click();
  await expect(shop.getByLabel(`${PORK} 每天最多（个）`)).toHaveValue("3");
  await clean(shop, "[role='dialog']");
  await fits(shop, "so many a day, on the stock sheet");

  // the second day's are all ordered, and one of the third's
  const { slots, items } = await offerOf(request, id);
  const [, second, third, fourth] = slots!;
  const at = (day: typeof second) => day.slots.at(-1)!.at;
  await order(request, id, { name: "王小美", phone: "604 555 0101" }, [[PORK, 3000]], { slot: at(second) });
  await order(request, id, { name: "李阿姨", phone: "604 555 0102" }, [[PORK, 1000]], { slot: at(third) });
  const page = await phone(browser);
  await page.goto(`/tuan/t/${id}/${items.find((item) => item.name === PORK)!.id}`);
  await expect(page.locator(".detail-price")).toContainText("每天 3 个");
  await expect(page.locator(".detail-info")).toContainText(new RegExp(`${called(second.day)} ?订满了 · .* 只剩 2 个`));
  await fits(page, "a good with so many a day");
  await page.locator(".detail-add").click();
  await page.getByRole("button", { name: "多一点" }).or(page.locator(".detail-buy .step-more")).first().click();
  await page.locator(".detail-buy .step-more").click();
  // (three is all there is for a day)
  await expect(page.locator(".detail-buy .step-more")).toBeDisabled();
  await page.getByRole("button", { name: "去结算" }).click();
  await passExtra(page);
  const when = page.locator("section[aria-labelledby='slot-title']");
  await expect(when).toContainText(new RegExp(`${called(second.day)} ?订满了`));
  await expect(when).toContainText("只剩 2 个");
  await expect(page.locator(".slot-day")).toHaveCount(slots!.length - 2);

  // somebody else has the last of the day that's picked while this one types: it's said, and the days are as they are now
  await page.locator("label.choice", { hasText: "温哥华西区" }).click();
  await page.locator(".slot-day").nth(1).click();
  await page.locator(".slot:enabled").last().click();
  await typeWho(page, "测试", "604 555 0144");
  await order(request, id, { name: "陈先生", phone: "604 555 0103" }, [[PORK, 1000]], { slot: at(fourth) });
  await page.locator(".dock button[type='submit']").click();
  await expect(when).toContainText("有的东西这天刚被订完");
  await expect(page.locator(".slot-day")).toHaveCount(slots!.length - 3);
  await clean(page, "#app");
  await fits(page, "a day that just filled up");
});

test("every day that can be booked is full: it can't be put in the cart, and says so", async ({ browser, request }) => {
  const { slug, id } = await shopOf(request, "kitchen", [SOUP, PORK], { 0: { daily: 1000 } }, { slots: { ...HOURLY, ahead: 2 } });
  const { slots, items } = await offerOf(request, id);
  for (const [n, day] of slots!.entries()) await order(request, id, { name: "王小美", phone: `604 555 010${n}` }, [[SOUP, 1000]], { slot: day.slots.at(-1)!.at });
  const page = await phone(browser);
  await page.goto(`/tuan/s/${slug}`);
  await expect(tile(page, SOUP)).toContainText("卖完了");
  await expect(tile(page, SOUP).locator("button.add")).toHaveCount(0);
  await expect(tile(page, PORK).locator("button.add")).toBeVisible();
  await page.goto(`/tuan/t/${id}/${items[0].id}`);
  await expect(page.locator(".detail-price")).toContainText("订满了");
  await expect(page.locator(".detail-info")).toContainText("能约的日子都订满了");
  await expect(page.locator(".detail-add")).toHaveCount(0);
  await clean(page, "#app");
  await fits(page, "a good that's full on every day");
});

test("a shop whose buyers pick only the day: set once, a day tapped is all there is to it, and a day with its orders is full", async ({ browser, request }) => {
  const { slug, id } = await kitchen(request, null);
  const shop = await phone(browser, { session: SESSION.leader });
  await shop.goto(`/tuan/my/t/${id}/edit`);
  await unfold(shop, "预约时间");
  await shop.locator("label.choice", { hasText: "让顾客预约取货或送达时间" }).click();
  await shop.locator('select[name="slots-length"]').selectOption({ label: "只选哪天" });
  await shop.locator('input[name="slots-from"]').fill("14:00");
  await shop.locator('input[name="slots-to"]').fill("18:00");
  await expect(shop.locator("details.fold", { hasText: "预约时间" })).toContainText("顾客只选哪天，14:00–18:00 之间来都行");
  await shop.getByLabel("每天最多").selectOption({ label: "1 单" });
  await clean(shop, "#app");
  await fits(shop, "a plan of days");
  await saved(shop, id);
  expect((await offerOf(request, id)).slots!.every(({ slots }) => slots.length === 1 && slots[0].end - slots[0].at === 4 * 3_600_000)).toBe(true);

  const page = await phone(browser);
  await page.goto(`/tuan/s/${slug}`);
  await expect(page.locator(".slip-when")).toHaveText(/^\d\d:\d\d–18:00 可取$/);
  await tile(page, PORK).locator("button.add").click();
  await page.locator(".dock").getByRole("link", { name: "去结算" }).click();
  await passExtra(page);
  const when = page.locator("section[aria-labelledby='slot-title']");
  await expect(when.getByRole("heading")).toContainText("选哪天取");
  await expect(page.locator(".slot-times")).toHaveCount(0);
  await page.locator("label.choice", { hasText: "温哥华西区" }).click();
  await typeWho(page, "测试", "604 555 0145");
  // (a day has to be picked)
  await page.locator(".dock button[type='submit']").click();
  await expect(when).toContainText("选一下哪天");
  const last = page.locator(".slot-day").last();
  const named = (await last.innerText()).split("\n")[0];
  await last.click();
  await expect(last).toHaveAttribute("aria-pressed", "true");
  await expect(when).toContainText("14:00–18:00 之间来都行");
  await expect(page.locator(".dock-when")).toContainText(`${named} 14:00–18:00`);
  await clean(page, "#app");
  await fits(page, "a day to pick");
  await page.locator(".dock button[type='submit']").click();
  await expect(page).toHaveURL(/\/tuan\/o\/[2-9A-HJKMNP-Z]{6}/);
  await expect(page.locator("#app")).toContainText("14:00–18:00");

  // one order a day: that day is taken
  const next = await phone(browser);
  await next.goto(`/tuan/s/${slug}`);
  await tile(next, PORK).locator("button.add").click();
  await next.locator(".dock").getByRole("link", { name: "去结算" }).click();
  await passExtra(next);
  await expect(next.locator(".slot-day").last()).toBeDisabled();
  await expect(next.locator(".slot-day").last()).toContainText("已满");
});

test("今天已经开始了：先写的是每天的时间，选了今天，两处都从现在写起", async ({ browser, request }) => {
  const { slug } = await kitchen(request, { days: [0, 1, 2, 3, 4, 5, 6], from: 0, to: 1425, length: 1425, cap: 0, lead: 0, ahead: 3 });
  const page = await phone(browser);
  await page.goto(`/tuan/s/${slug}`);
  await tile(page, PORK).locator("button.add").click();
  await page.locator(".dock").getByRole("link", { name: "去结算" }).click();
  await passExtra(page);
  const when = page.locator(".checkout-part", { has: page.locator(".slot-days") });
  await expect(when).toContainText("00:00–23:45 之间来都行");
  const today = page.locator(".slot-day", { hasText: "今天" });
  test.skip((await today.count()) === 0, "too late in the day for any of it to be left");
  await today.click();
  await expect(when).not.toContainText("00:00–23:45");
  const from = /(\d\d:\d\d)–23:45/.exec(await when.innerText())![1];
  await expect(page.locator(".dock-when")).toContainText(`今天 ${from}–23:45`);
});

test("the page before checkout (T249): what's had on some days only says which, and comes last; with a day picked over the goods, it's what that day has", async ({ browser, request }) => {
  const SIDE = "凉拌黄瓜";
  const { slug, id } = await shopOf(request, "kitchen", [SOUP, RICE, PORK, SIDE], { 0: { days: [2, 4] }, 1: { days: [0, 6] } }, { slots: HOURLY });
  const { label } = await dayOn(request, id, [2, 4]);
  const page = await phone(browser);
  await page.goto(`/tuan/s/${slug}`);
  const shown = page.locator(".extra-goods .good-name");
  const go = async () => {
    await tile(page, PORK).getByRole("button", { name: `加一份 ${PORK}` }).click();
    await page.locator(".dock").getByRole("link", { name: "去结算" }).click();
  };
  await go();
  await expect(shown).toHaveText([SIDE, SOUP, RICE]);
  await expect(page.locator(".extra-goods > li")).toContainText(["凉拌黄瓜", "周二、周四有", "周六、周日有"]);
  await expect(page.locator(".extra-goods > li").first()).not.toContainText("有");
  await fits(page, "the page before checkout, some of it had on some days");
  // the cart says it of the same goods
  await page.goBack();
  await page.locator(".dock-cart").click();
  await expect(page.locator(".fill-good")).toContainText(["凉拌黄瓜", "周二、周四有", "周六、周日有"]);
  await fits(page, "the cart, with what goes with it on some days");
  await page.goBack();
  // a day picked there, and the cart begun again: what's had at the weekend isn't for it
  await tile(page, PORK).getByRole("button", { name: `1 · 改数量 ${PORK}` }).or(tile(page, PORK).getByRole("button", { name: `减少 ${PORK}` })).first().click();
  const less = tile(page, PORK).getByRole("button", { name: `减少 ${PORK}` });
  if (await less.count()) await less.click();
  await expect(page.locator(".dock")).toHaveCount(0);
  await days(page).getByRole("button", { name: label, exact: true }).click();
  await go();
  await expect(shown).toHaveText([SIDE, SOUP]);
});
