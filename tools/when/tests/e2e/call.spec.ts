// A call between places, from the world clock: made here with its cities, filled in in China on the
// days and hours they have there, and set for everyone. The phones are in different time zones; what
// the server keeps is the same for all of them.
import { expect, test, type Page } from "@playwright/test";
import { addDays, awakeHours, dateLabel, instant, wallAt, weekday, weekdayLabel, type Day } from "../../src/engine";
import { act, become, catchCopies, closePhones, copied, day, done, fits, hero, on, open, phone, plan, said, savedAs, sheet, sit, slot, stateOf, thumbs } from "./helpers";

test.afterEach(async ({ browser }) => {
  await closePhones(browser);
});

const CHINA = { timezoneId: "Asia/Shanghai" };
const HERE = { timezoneId: "America/Vancouver" };
/** A Wednesday to a Monday, all of them ahead: a weekend in it, and no day on which clocks change matters to China. */
const days: Day[] = (() => {
  let from = day(1);
  while (weekday(from) !== 3) from = addDays(from, 1);
  return Array.from({ length: 6 }, (_, i) => addDays(from, i));
})();
const SAT = days[3];

/** A call with its cities, made the way the home page makes one; Steve is its host. */
const call = (request: Parameters<typeof act>[0], places: string[], people: Record<string, ReturnType<typeof on>> = {}) => plan(request, "视频聊天", { days, places, people, host: "Steve" });
const rows = (page: Page) => page.locator(".grid-fill .grid-part b").allInnerTexts();
/** The days with a plate on them, on the home page's calendar. */
const plates = (page: Page) => page.locator('.cal-day[aria-pressed="true"]').evaluateAll((els) => els.map((el) => (el as HTMLElement).dataset.day));
/** The days across the top, by their dates. */
const across = (page: Page) => page.locator(".grid-fill .grid-day").evaluateAll((els) => els.map((el) => (el as HTMLElement).dataset.head));

test("the world clock hands its cities and a day over; the host sends it, and the words say whose time it is", async ({ browser, request }) => {
  const page = await phone(browser, HERE);
  await catchCopies(page);
  const at = new Date(instant(days[0], 18)).toISOString().slice(0, 16).replace(/[-:]/g, "");
  await page.goto(`/when/?c=vancouver,china,toronto,atlantis&t=${at}Z`);
  await expect(page.locator('input[name="title"]')).toHaveValue("视频聊天");
  // people that far apart aren't off to eat or to play: there is nothing to choose but the days
  await expect(page.locator("h1")).toHaveText("哪天视频？");
  await expect(page.locator(".wheel-call .plate")).toBeVisible();
  await expect(page.locator(".wheel").getByRole("button")).toHaveCount(0);
  await expect(page.locator(".home-awake")).toHaveText(/^你这边 7–8 点、16–2[01] 点，大家都醒着$/);
  await expect(page.locator(".home-places")).toContainText("温哥华、中国、多伦多");
  // six days from that one: seven dates for whoever is in China
  await expect(page.locator('.pick[aria-pressed="true"]')).toHaveText(/^(这几天|.+起)$/);
  expect(await plates(page)).toEqual(days);
  await fits(page);
  await page.getByRole("button", { name: "发给朋友" }).click();
  await page.waitForURL(/\/when\/[a-z0-9]{8}$/);
  const code = new URL(page.url()).pathname.split("/").pop()!;
  await expect(sheet(page)).toContainText("都是自己那边的时间");
  const state = await stateOf(request, code);
  expect(state.places).toEqual(["vancouver", "china", "toronto"]);
  expect(state.hours).toEqual(awakeHours(["vancouver", "china", "toronto"], days));
});

test("a time found weeks from now: the calendar goes that far, and the button says from when", async ({ browser }) => {
  const first = day(20);
  const page = await phone(browser, HERE);
  await page.goto(`/when/?c=vancouver,china&t=${new Date(instant(first, 18)).toISOString().slice(0, 16).replace(/[-:]/g, "")}Z`);
  await expect(page.locator('.pick[aria-pressed="true"]')).toHaveText(`${dateLabel(first, "zh")}起`);
  expect(await plates(page)).toEqual(Array.from({ length: 6 }, (_, i) => addDays(first, i)));
  await fits(page);
  // soon, it needs no date
  await page.goto("/when/?c=vancouver,china");
  await expect(page.locator('.pick[aria-pressed="true"]')).toHaveText("这几天");
});

test("in China it's their own days and hours; what they tap is kept as the same time for everyone", async ({ browser, request }) => {
  const p = await call(request, ["vancouver", "china"]);
  const mum = await open(browser, p, undefined, CHINA);
  await expect(mum.locator(".whose")).toHaveText("都是中国时间");
  expect((await rows(mum)).map((text) => text.replace(/\u200b/g, ""))).toEqual(["7–9", "9–14", "22–23"]);
  // the first of them has only its last hour, and the evenings here are the mornings of one day more
  expect(await across(mum)).toEqual([...days, addDays(days[5], 1)]);
  // nine to two on their Sunday is Saturday evening here
  await slot(mum, SAT, "eve").click();
  await expect(said(mum)).toContainText("周日 9–14 点");
  // only from ten
  await mum.getByRole("button", { name: "只有几点到几点？" }).click();
  await expect(sheet(mum).locator('input[type="time"]').first()).toHaveValue("09:00");
  await sheet(mum).locator('input[type="time"]').first().fill("10:00");
  await sheet(mum).locator('input[type="time"]').first().dispatchEvent("change");
  await expect(sheet(mum).locator(".time-now")).toHaveText("10:00–14:00");
  await sheet(mum).getByRole("button", { name: "好了" }).click();
  await thumbs(mum);
  await fits(mum);
  await sit(mum, "妈妈");
  await savedAs(request, p.code, "妈妈", { [`${SAT}:eve`]: 2 });
  expect((await stateOf(request, p.code)).people[0].times).toEqual({ [`${SAT}:eve`]: [1140, 1380] });

  // the same answer, looked at from here
  const steve = await open(browser, p, "host", HERE);
  await expect(steve.locator(".whose")).toHaveText("都是温哥华时间");
  expect((await rows(steve)).map((text) => text.replace(/\u200b/g, ""))).toEqual(["7–8", "16–18", "18–23"]);
  expect(await across(steve)).toEqual(days);
  await slot(steve, SAT, "eve").click();
  await sit(steve, "Steve");
  await expect(hero(steve)).toContainText("周六 19–23 点");
  await expect(hero(steve)).toContainText("中国 周日 10–14 点");
});

test("the weekend chip and a day's name go by the days they have there", async ({ browser, request }) => {
  const p = await call(request, ["vancouver", "china"]);
  const mum = await open(browser, p, undefined, CHINA);
  await mum.getByRole("button", { name: "周末都行" }).click();
  await sit(mum, "妈妈");
  await savedAs(request, p.code, "妈妈", on(days, "afternoon:2-3 eve:2-3 morning:3-4"));
});

test("reading it by another place's clock changes this page only", async ({ browser, request }) => {
  const p = await call(request, ["vancouver", "china", "toronto"], { Steve: on(days, "eve:3") });
  const page = await open(browser, p, undefined, CHINA);
  await page.locator(".whose").click();
  await expect(sheet(page).locator('[aria-pressed="true"]')).toContainText("你这里");
  await sheet(page).getByRole("button", { name: /^多伦多/ }).click();
  await expect(sheet(page)).toHaveCount(0);
  await expect(page.locator(".whose")).toHaveText("都是多伦多时间");
  const there = wallAt("America/Toronto", instant(days[0], 7));
  expect((await rows(page))[0].replace(/\u200b/g, "")).toBe(`${there.minutes / 60}–${there.minutes / 60 + 1}`);
  // opened again it is the phone's own
  await page.reload();
  await expect(page.locator(".whose")).toHaveText("都是中国时间");
});

test("set, everyone has a ticket in their own time, with the others' under it; the start is asked the same way", async ({ browser, request }) => {
  const p = await call(request, ["vancouver", "china", "toronto"], { Steve: on(days, "eve:3"), 妈妈: on(days, "eve:3 eve:4") });
  const steve = await open(browser, p, "Steve", HERE);
  await catchCopies(steve);
  await steve.reload();
  await done(steve).click();
  const ticket = steve.locator(".ticket-card");
  await expect(ticket).toContainText("周六");
  const mum = await open(browser, p, "妈妈", CHINA);
  await expect(mum.locator(".ticket-num")).toHaveText(String(Number(addDays(SAT, 1).slice(8))));
  await expect(mum.locator(".ticket-side")).toContainText("周日");
  await expect(mum.locator(".ticket-side")).toContainText("中国时间");
  await expect(mum.locator(".places")).toContainText("温哥华周六");
  // nobody goes out to eat; the world clock shows that moment everywhere
  await expect(mum.getByText("去哪吃")).toHaveCount(0);
  await expect(mum.getByRole("link", { name: "各地几点" })).toHaveAttribute("href", /^\/tools\/clock\?t=\d{8}T\d{4}Z&c=vancouver,china,toronto&s=1$/);
  await act(request, p, { do: "starts", times: [1080, 1140] });
  await expect(mum.locator(".starts-times button")).toHaveText(["9:00", "10:00"]);
  await act(request, p, { do: "start", at: 1140 });
  await expect(mum.locator(".ticket-side")).toContainText("10:00");
  await expect(mum.locator(".places")).toContainText("周六 19:00");
  // what the host tells the group has all of them
  await steve.getByRole("button", { name: "发到群里" }).click();
  await sheet(steve).getByRole("button", { name: "复制，发到群里" }).click();
  await expect.poll(() => copied(steve)).toMatch(new RegExp(`${weekdayLabel(SAT, "zh")} 19:00（温哥华时间）[^]*\\n中国：.*周日 10:00\\n多伦多：.*\\nhttp`));
  await thumbs(mum);
  await fits(mum);
  // and each phone's list of gatherings has it under its own day, however often the page looks again
  await mum.reload();
  await expect(mum.locator(".ticket-num")).toHaveText(String(Number(addDays(SAT, 1).slice(8))));
  await mum.goto("/when/");
  await expect(mum.locator(".mine a").first()).toHaveText(`视频聊天定了 ${dateLabel(addDays(SAT, 1), "zh")}`);
  await steve.goto("/when/");
  await expect(steve.locator(".mine a").first()).toHaveText(`视频聊天定了 ${dateLabel(SAT, "zh")}`);
});

test("the ticket of a call as its time comes and goes, by their own clock; nobody paid for it, so there is no bill", async ({ browser, request }) => {
  const p = await call(request, ["vancouver", "china"], { Steve: on(days, "eve:3"), 妈妈: on(days, "eve:3") });
  // seven in the evening here on Saturday is ten on Sunday morning there
  await act(request, p, { do: "settle", slot: `${SAT}:eve`, from: 1140, to: 1200 });
  for (const [now, tag, main] of [
    [instant(SAT, 8), "定了", "加到日历"], // Saturday there too, eleven at night
    [instant(SAT, 12), "就是今天", "加到日历"], // Sunday there, Saturday here
    [instant(SAT, 19, 5), "正在聚", "发到群里"],
    [instant(SAT, 23, 30), "聚过了", "再约一次"],
  ] as const) {
    const mum = await phone(browser, CHINA);
    await become(mum, p, "妈妈");
    await mum.clock.install({ time: now });
    await mum.goto(p.url);
    await expect(mum.locator(".ticket-tag")).toHaveText(tag);
    await expect(mum.locator(".set-acts .btn-ink")).toHaveText(main);
    await expect(mum.locator(".ticket-side")).toContainText("周日");
    await expect(mum.getByText("算账")).toHaveCount(0);
    await fits(mum);
    await mum.context().close();
  }
});

test("on a small phone it still says how many have answered, and until when", async ({ browser, request }) => {
  const p = await call(request, ["vancouver", "china"], { Steve: on(days, "eve:3") });
  await act(request, p, { do: "edit", deadline: instant(days[0], 12) });
  const mum = await open(browser, p, undefined, { ...CHINA, viewport: { width: 375, height: 553 } });
  await expect(mum.locator(".whose")).toHaveText("都是中国时间");
  await expect(mum.locator(".ask .meta")).toContainText("1 个人填好了");
  await expect(mum.locator(".ask .meta")).toContainText("前填好");
  await fits(mum);
});

test("an ordinary gathering stays in Vancouver's time, whoever opens it, and says so to a phone on another clock", async ({ browser, request }) => {
  const p = await call(request, ["vancouver"], { Steve: on(days, "eve:3"), 阿May: on(days, "eve:3") });
  await expect((await open(browser, p, undefined, HERE)).locator(".whose")).toHaveCount(0);
  const page = await open(browser, p, undefined, CHINA);
  await expect(page.locator(".whose")).toHaveText("都是温哥华时间");
  await expect(page.locator("button.whose")).toHaveCount(0);
  expect(await page.locator(".grid-fill .grid-part").allInnerTexts()).toEqual(["早上\n6–11", "中午\n11–14", "下午\n14–18", "晚上\n18–24"]);
  expect(await across(page)).toEqual(days);
  await slot(page, SAT, "eve").click();
  await expect(said(page)).toContainText("周六晚上");
  // over the table and on the ticket too
  const may = await open(browser, p, "阿May", CHINA);
  await expect(hero(may)).toContainText(`${dateLabel(SAT, "zh")} · 18–24 点 · 温哥华时间`);
  await expect(hero(await open(browser, p, "阿May", HERE))).not.toContainText("温哥华时间");
  await act(request, p, { do: "settle", slot: `${SAT}:eve`, from: 1170, to: 1290 });
  await expect(may.locator(".ticket-side")).toContainText("周六晚上");
  await expect(may.locator(".ticket-side")).toContainText("温哥华时间");
  await fits(may);
});
