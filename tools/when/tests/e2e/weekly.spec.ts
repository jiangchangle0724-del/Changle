// 每周都这个时间: a call between places that is every week, by its host's switch. Everyone's ticket says
// which day of the week, by their own clock, and is for the next one; the calendars repeat it. The
// phones' clocks are moved on to see the weeks go by; the server's stays where it is, as it can.
// (People who meet every week are weekly-meet.spec.ts.)
import { expect, test, type Browser, type Page } from "@playwright/test";
import { addDays, dateLabel, instant, weekday, type Day } from "../../src/engine";
import { act, become, catchCopies, closePhones, copied, day, fits, on, open, phone, plan, sheet, stateOf, thumbs, WECHAT, type Plan } from "./helpers";

test.afterEach(async ({ browser }) => {
  await closePhones(browser);
});

const CHINA = { timezoneId: "Asia/Shanghai" };
const HERE = { timezoneId: "America/Vancouver" };
/** A Wednesday to a Monday, all of them ahead, with a Saturday in it. */
const days: Day[] = (() => {
  let from = day(1);
  while (weekday(from) !== 3) from = addDays(from, 1);
  return Array.from({ length: 6 }, (_, i) => addDays(from, i));
})();
const SAT = days[3];
/** Seven to eight in the evening on that Saturday, which is ten to eleven on Sunday morning in China. */
async function called(request: Parameters<typeof act>[0], places: string[] = ["vancouver", "china"]): Promise<Plan> {
  const p = await plan(request, "跟爸妈聊天", { days, places, people: { Steve: on(days, "eve:3"), 妈妈: on(days, "eve:3") }, host: "Steve" });
  await act(request, p, { do: "settle", slot: `${SAT}:eve`, from: 1140, to: 1200 });
  return p;
}
/** Their phone with the ticket open, at a moment. */
async function at(browser: Browser, p: Plan, who: string, now: number, options: object = HERE): Promise<Page> {
  const page = await phone(browser, options);
  await become(page, p, who);
  await page.clock.install({ time: now });
  await page.goto(p.url);
  await expect(page.locator(".ticket")).toBeVisible();
  return page;
}
const tag = (page: Page) => page.locator(".ticket-tag");
const num = (page: Page) => page.locator(".ticket-num");
const date = (day: Day) => String(Number(day.slice(8)));
const weekly = (page: Page) => page.getByRole("switch", { name: "每周都这个时间" });
/** (the phones here say they are iPhones: the file is their button, and Google the other way) */
const googled = async (page: Page) => new URL((await page.getByRole("link", { name: "用 Google 日历" }).getAttribute("href"))!).searchParams;

test("the host's switch: every ticket says which day of the week, and the calendars repeat it", async ({ browser, request }) => {
  const p = await called(request);
  const steve = await open(browser, p, "Steve", HERE);
  const mum = await open(browser, p, "妈妈", CHINA);
  await expect(tag(steve)).toHaveText("定了");
  expect((await googled(steve)).get("recur")).toBeNull();
  await expect(weekly(steve)).not.toBeChecked();
  await expect(weekly(mum)).toHaveCount(0);
  await expect(mum.locator(".set-hint")).toHaveCount(0);

  await weekly(steve).click();
  await expect(weekly(steve)).toBeChecked();
  await expect(tag(steve)).toHaveText("每周六·下一次");
  await expect(num(steve)).toHaveText(date(SAT));
  // the others see it as it happens, on their own day of the week
  await expect(tag(mum)).toHaveText("每周日·下一次");
  await expect(num(mum)).toHaveText(date(addDays(SAT, 1)));
  await expect(mum.locator(".places")).toHaveText("温哥华周六 19–20 点");
  await expect(mum.locator(".set-hint")).toHaveText("加一次，日历里每周都有");
  await thumbs(steve);
  await fits(steve);
  await fits(mum);

  // Google by whoever's clock it is; the file in UTC, which stands still as Vancouver's and China's do
  const stamp = (day: Day, time: string) => `${day.replace(/-/g, "")}T${time}`;
  const [here, there] = [await googled(steve), await googled(mum)];
  expect([here.get("ctz"), here.get("dates"), here.get("recur")]).toEqual(["America/Vancouver", `${stamp(SAT, "190000")}/${stamp(SAT, "200000")}`, "RRULE:FREQ=WEEKLY"]);
  expect([there.get("ctz"), there.get("dates")]).toEqual(["Asia/Shanghai", `${stamp(addDays(SAT, 1), "100000")}/${stamp(addDays(SAT, 1), "110000")}`]);
  const file = await (await request.get(`/when/api/e/${p.code}/calendar.ics`)).text();
  expect(file).toContain(`DTSTART:${stamp(addDays(SAT, 1), "020000")}Z\r\nDTEND:${stamp(addDays(SAT, 1), "030000")}Z\r\nRRULE:FREQ=WEEKLY\r\n`);

  // turned off, it is that once again, everywhere
  await weekly(steve).click();
  await expect(tag(steve)).toHaveText("定了");
  await expect(tag(mum)).toHaveText("定了");
  expect((await googled(mum)).get("recur")).toBeNull();
});

test("the group is told every week, and so is each phone's list of gatherings", async ({ browser, request }) => {
  const p = await called(request);
  await act(request, p, { do: "weekly", on: true });
  const steve = await open(browser, p, "Steve", HERE);
  await catchCopies(steve);
  await steve.reload();
  await expect(steve).toHaveTitle("跟爸妈聊天 · 每周六 19–20 点（温哥华时间）");
  await steve.getByRole("button", { name: "发到群里" }).click();
  await sheet(steve).getByRole("button", { name: "复制，发到群里" }).click();
  await expect.poll(() => copied(steve)).toMatch(new RegExp(`每周六 19–20 点（温哥华时间）[^]*\\n中国：每周日 10–11 点\\n从 ${dateLabel(SAT, "zh")} 周六 开始\\nhttp`));
  // in a chat, before anybody opens it
  const page = await (await request.get(p.url)).text();
  expect(page).toContain('property="og:title" content="跟爸妈聊天 · 每周六 19–20 点（温哥华时间）"');
  // the picture has it too
  await sheet(steve).getByRole("button", { name: "存成图片" }).click();
  await expect(sheet(steve).locator(".share-img")).toHaveAttribute("alt", /，每周六 19–20 点，2 个人都能来/);
  await steve.goto("/when/");
  await expect(steve.locator(".mine a").first()).toHaveText("跟爸妈聊天每周六");
  const mum = await open(browser, p, "妈妈", CHINA);
  await mum.goto("/when/");
  await expect(mum.locator(".mine a").first()).toHaveText("跟爸妈聊天每周日");
});

test("once one is over the ticket turns to the next, on a page left open too", async ({ browser, request }) => {
  const p = await called(request);
  await act(request, p, { do: "weekly", on: true });
  const mum = await at(browser, p, "妈妈", instant(SAT, 19, 5), CHINA);
  await expect(tag(mum)).toHaveText("每周日·正在聊");
  await expect(mum.locator(".set-acts .btn-ink")).toHaveText("发到群里");
  await expect(num(mum)).toHaveText(date(addDays(SAT, 1)));
  // eleven at night in Vancouver: they have gone to bed
  await mum.clock.fastForward("03:56:00");
  await expect(tag(mum)).toHaveText("每周日·下一次");
  await expect(num(mum)).toHaveText(date(addDays(SAT, 8)));
  await expect(mum.locator(".set-acts .btn-ink")).toHaveText("加到日历");
  expect((await googled(mum)).get("dates")).toContain(`${addDays(SAT, 8).replace(/-/g, "")}T100000/`);
});

test("weeks later: the next date, and nothing of the days it was once chosen from", async ({ browser, request }) => {
  const p = await called(request);
  await act(request, p, { do: "weekly", on: true });
  const steve = await at(browser, p, "Steve", instant(addDays(SAT, 21), 9));
  await expect(tag(steve)).toHaveText("每周六·就是今天");
  await expect(num(steve)).toHaveText(date(addDays(SAT, 21)));
  await expect(steve.locator(".ticket-who")).toContainText("2 个人都能来");
  await expect(steve.locator(".grid")).toHaveCount(0);
  await expect(steve.getByRole("button", { name: "改我的时间" })).toHaveCount(0);
  await expect(steve.getByRole("button", { name: "重新选时间" })).toHaveCount(0);
  await expect(steve.locator(".fine").last()).toHaveText("60 天没人打开，就自动删除");
  await expect(steve.getByRole("link", { name: "各地几点" })).toHaveAttribute("href", new RegExp(`t=${addDays(SAT, 22).replace(/-/g, "")}T0200Z`));
  await fits(steve);
  // its hours can still be changed, for all that are to come
  await steve.getByRole("button", { name: "改几点到几点" }).click();
  await expect(sheet(steve).locator(".set-time-day")).toHaveText("每周六 18–23 点");
  await sheet(steve).locator('input[type="time"]').last().fill("21:00");
  await sheet(steve).locator('input[type="time"]').last().dispatchEvent("change");
  await sheet(steve).getByRole("button", { name: "就定这个时间" }).click();
  await expect(steve.locator(".ticket-side")).toContainText("19–21 点");
  await expect(tag(steve)).toHaveText("每周六·就是今天");
  // who can: that one's day, as the ticket has it
  await steve.locator(".ticket-who").click();
  await expect(sheet(steve).locator(".sheet-head")).toContainText(`周六 19–21 点${dateLabel(addDays(SAT, 21), "zh")} · 温哥华时间`);
  await sheet(steve).locator(".sheet-head .icon-btn").click();
  // another day of the week is a call of its own, with the same people in the same places
  await steve.getByRole("link", { name: "重新约个时间" }).click();
  await expect(steve.locator('input[name="title"]')).toHaveValue("跟爸妈聊天");
  await expect(steve.locator(".home-places")).toContainText("温哥华、中国");
});

test("turned off after some weeks, the one that is next is the last", async ({ browser, request }) => {
  const p = await called(request);
  await act(request, p, { do: "weekly", on: true });
  const steve = await at(browser, p, "Steve", instant(addDays(SAT, 9), 9));
  await expect(num(steve)).toHaveText(date(addDays(SAT, 14)));
  // (the server's own clock hasn't moved: what it keeps is worked out from today)
  await steve.route(/\/host$/, async (route) => {
    const response = await route.fetch();
    const body = await response.json();
    await route.fulfill({ response, json: { ...body, state: { ...body.state, weeks: 2 } } });
  });
  await weekly(steve).click();
  await expect(tag(steve)).toHaveText("定了");
  await expect(num(steve)).toHaveText(date(addDays(SAT, 14)));
  await steve.clock.fastForward(6 * 86_400_000);
  await expect(tag(steve)).toHaveText("聚过了");
  await expect(num(steve)).toHaveText(date(addDays(SAT, 14)));
});

test("after a first call that went well: switched on, it's next week's ticket", async ({ browser, request }) => {
  const p = await called(request);
  const steve = await at(browser, p, "Steve", instant(addDays(SAT, 1), 10));
  await expect(tag(steve)).toHaveText("聚过了");
  await weekly(steve).click();
  await expect(tag(steve)).toHaveText("每周六·下一次");
  await expect(num(steve)).toHaveText(date(addDays(SAT, 7)));
  await expect(steve.locator(".set-acts .btn-ink")).toHaveText("加到日历");
  expect((await stateOf(request, p.code)).weekly).toBe(true);
  await fits(steve);
});

test("someone who couldn't at first can join in, or leave, weeks on", async ({ browser, request }) => {
  const p = await plan(request, "跟爸妈聊天", { days, places: ["vancouver", "china"], people: { Steve: on(days, "eve:3"), 妈妈: on(days, "eve:3"), 爸爸: on(days, "eve:4") }, host: "Steve" });
  await act(request, p, { do: "settle", slot: `${SAT}:eve`, from: 1140, to: 1200 });
  await act(request, p, { do: "weekly", on: true });
  const dad = await at(browser, p, "爸爸", instant(addDays(SAT, 9), 9), CHINA);
  await dad.getByRole("button", { name: "我又能来了" }).click();
  await expect(dad.locator(".ticket-who")).toContainText("3 个人都能来");
  await dad.locator(".ticket-who").click();
  await sheet(dad).locator(".slot-mine").getByRole("button", { name: "不来了" }).click();
  await sheet(dad).locator(".sheet-head .icon-btn").click();
  await expect(dad.locator(".ticket-who")).toContainText("2 个人来");
});

test("whoever can't make one of the calls taps it, on the day it is there", async ({ browser, request }) => {
  const p = await called(request);
  await act(request, p, { do: "weekly", on: true });
  const mum = await open(browser, p, "妈妈", CHINA);
  const steve = await open(browser, p, "Steve", HERE);
  const dates = (from: Day, weekday: string) => [0, 1, 2, 3].map((n) => `${dateLabel(addDays(from, 7 * n), "zh")} ${weekday} 2 人`);
  await expect(mum.locator(".week")).toHaveText(dates(addDays(SAT, 1), "周日"));
  await expect(steve.locator(".week")).toHaveText(dates(SAT, "周六"));
  await mum.locator(".week").first().click();
  await expect(steve.locator(".ticket-who")).toContainText("妈妈来不了");
  // and the host leaves one out: it says so by either clock
  await steve.getByRole("button", { name: "这次不聊" }).click();
  await expect(num(mum)).toHaveText(date(addDays(SAT, 8)));
  await expect(mum.locator(".week").first()).toHaveText(`${dateLabel(addDays(SAT, 1), "zh")} 周日 停一次`);
  await expect(steve.locator(".toast")).toContainText(`${dateLabel(SAT, "zh")}停一次`);
});

test("a phone that hasn't looked since the first call: its list hears that it is every week", async ({ browser, request }) => {
  const p = await called(request);
  const mum = await open(browser, p, "妈妈", CHINA);
  await mum.clock.install({ time: instant(addDays(SAT, 2), 9) });
  await mum.goto("/when/");
  await expect(mum.locator(".mine a").first()).toHaveText("跟爸妈聊天聚过了");
  await act(request, p, { do: "weekly", on: true });
  await mum.reload();
  await expect(mum.locator(".mine a").first()).toHaveText("跟爸妈聊天每周日");
});

test("a guest far down the page hears of it", async ({ browser, request }) => {
  const p = await called(request);
  const mum = await open(browser, p, "妈妈", CHINA);
  await mum.locator(".fine").last().scrollIntoViewIfNeeded();
  await act(request, p, { do: "weekly", on: true });
  await expect(mum.locator(".toast")).toContainText("以后每周日都是这个时间");
  await mum.locator(".toast").getByRole("button", { name: "看看" }).click();
  await expect.poll(() => mum.evaluate(() => scrollY)).toBeLessThan(5);
});

test("an iPhone opens the file, and inside WeChat the way out is said beside the switch", async ({ browser, request }) => {
  const p = await called(request);
  await act(request, p, { do: "weekly", on: true });
  const iphone = await open(browser, p, "Steve", HERE);
  await expect(iphone.getByRole("link", { name: "加到日历" })).toHaveAttribute("href", `/when/api/e/${p.code}/calendar.ics`);
  await expect(weekly(iphone)).toContainText("加一次，日历里每周都有");
  const wechat = await open(browser, p, "Steve", { ...HERE, userAgent: WECHAT });
  await wechat.getByRole("button", { name: "加到日历" }).click();
  await expect(wechat.locator(".set-stuck")).toBeVisible();
  await expect(weekly(wechat)).toBeVisible();
  await fits(wechat);
});

for (const [lang, viewport] of [["zh", { width: 320, height: 568 }], ["en", { width: 320, height: 568 }], ["en", { width: 375, height: 553 }], ["zh", { width: 390, height: 664 }]] as const)
  test(`${lang} on ${viewport.width} × ${viewport.height}: it fits, and what there is to do is on the first screen`, async ({ browser, request }) => {
    const p = await called(request, ["vancouver", "toronto"]);
    await act(request, p, { do: "settle", slot: `${SAT}:eve`, from: 1170, to: 1215 });
    await act(request, p, { do: "weekly", on: true });
    const page = await phone(browser, { ...HERE, viewport, locale: lang === "zh" ? "zh-CN" : "en-CA" });
    await become(page, p, "Steve");
    await page.addInitScript((lang) => localStorage.setItem("when.lang", lang), lang);
    await page.goto(p.url);
    await expect(tag(page)).toHaveText(lang === "zh" ? "每周六·下一次" : "Every Saturday·next one");
    // the tag is one line, inside the ticket
    const box = (await tag(page).boundingBox())!;
    expect(box.height).toBeLessThan(32);
    expect(box.x).toBeGreaterThan(24);
    expect((await page.locator(".set-acts .btn").first().boundingBox())!.y).toBeLessThan(viewport.height - 40);
    await fits(page);
    await thumbs(page);
  });
