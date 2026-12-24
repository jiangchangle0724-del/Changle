// 每周都这个时间, for people who meet: badminton on Saturdays. The time and the people stay the same;
// what each of them has of its own is who can't make it (a tap on its little ticket), where it is, that
// it isn't on, and its bill. The phones' clocks are moved on to see the weeks go by; the server's stays
// where it is, as it can. (A call every week is weekly.spec.ts.)
import { expect, test, type APIRequestContext, type Browser, type Page } from "@playwright/test";
import type { Entry, Ledger } from "../../../../site/src/split/core";
import { addDays, dateLabel, instant, weekday, type Day } from "../../src/engine";
import { act, become, calendarFile, catchCopies, closePhones, closeSheet, copied, day, fits, KEY, manage, on, open, phone, plan, sheet, stateOf, thumbs, type Plan } from "./helpers";

test.afterEach(async ({ browser }) => {
  await closePhones(browser);
});

/** A Wednesday to a Monday, all of them ahead, with a Saturday in it. */
const days: Day[] = (() => {
  let from = day(1);
  while (weekday(from) !== 3) from = addDays(from, 1);
  return Array.from({ length: 6 }, (_, i) => addDays(from, i));
})();
const SAT = days[3];
const week = (n: number): Day => addDays(SAT, 7 * n);
const zh = (day: Day) => dateLabel(day, "zh");
/** What a little ticket has on it (the day of the week is only read out). */
const tile = (day: Day, said: string) => `${zh(day)} 周六 ${said}`;
const stamp = (day: Day, time: string) => `${day.replace(/-/g, "")}T${time}`;

/** Saturdays from seven to nine: three who come, one who tries to, and one who had no time that evening. */
async function badminton(request: APIRequestContext, { weekly = true, title = "羽毛球", spot = "Richmond Oval" as string | null } = {}): Promise<Plan> {
  const p = await plan(request, title, { days, people: { Steve: on(days, "eve:3"), 阿杰: on(days, "eve:3"), Kevin: on(days, "eve:3"), 玲玲: on(days, "eve?:3"), 老王: on(days, "noon:1") }, host: "Steve" });
  await act(request, p, { do: "settle", slot: `${SAT}:eve`, from: 1140, to: 1260 });
  if (spot) await act(request, p, { do: "edit", spot: { name: spot } });
  if (weekly) await act(request, p, { do: "weekly", on: true });
  return p;
}
/** Their phone with the ticket open, at a moment. */
async function at(browser: Browser, p: Plan, who: string | undefined, now: number, before?: (page: Page) => Promise<unknown>): Promise<Page> {
  const page = await phone(browser);
  await catchCopies(page);
  await become(page, p, who);
  await before?.(page);
  await page.clock.install({ time: now });
  await page.goto(p.url);
  await expect(page.locator(".ticket")).toBeVisible();
  return page;
}
const tag = (page: Page) => page.locator(".ticket-tag");
const num = (page: Page) => page.locator(".ticket-num");
const who = (page: Page) => page.locator(".ticket-who > span").last();
const weeks = (page: Page) => page.locator(".weeks-row .week");
const taken = (page: Page) => weeks(page).evaluateAll((all) => all.map((one) => one.getAttribute("data-me") ?? (one.hasAttribute("data-off") ? "off" : one.hasAttribute("data-last") ? "last" : "")));
const date = (day: Day) => String(Number(day.slice(8)));
const googled = async (page: Page) => new URL((await page.getByRole("link", { name: "用 Google 日历" }).getAttribute("href"))!).searchParams;
/** What the sheet with the words for the group has in it now. */
const words = (page: Page) => sheet(page).locator(".words-text");

test("the host's switch is there for people who meet too: the ticket, the calendars and the group have it every week", async ({ browser, request }) => {
  const p = await badminton(request, { weekly: false });
  const steve = await open(browser, p, "Steve");
  const jie = await open(browser, p, "阿杰");
  await expect(weeks(jie)).toHaveCount(0);
  await steve.getByRole("switch", { name: "每周都这个时间" }).click();
  for (const page of [steve, jie]) {
    await expect(tag(page)).toHaveText("每周六·下一次");
    await expect(weeks(page)).toHaveText([SAT, week(1), week(2), week(3)].map((day) => tile(day, "4 人")));
    await fits(page);
    await thumbs(page);
  }
  await expect(jie.getByRole("switch")).toHaveCount(0);
  await expect(jie.locator(".set-hint")).toHaveText("加一次，日历里每周都有");
  const google = await googled(jie);
  expect([google.get("recur"), google.get("location"), google.get("dates")]).toEqual(["RRULE:FREQ=WEEKLY", "Richmond Oval", `${stamp(SAT, "190000")}/${stamp(SAT, "210000")}`]);
  const file = await (await request.get(calendarFile(p.code))).text();
  expect(file).toContain(`LOCATION:Richmond Oval\r\nDTSTART:${stamp(addDays(SAT, 1), "020000")}Z\r\nDTEND:${stamp(addDays(SAT, 1), "040000")}Z\r\nRRULE:FREQ=WEEKLY\r\n`);
  // a link to it in a chat has no date, and says what there is to do there
  const page = await (await request.get(p.url)).text();
  expect(page).toContain('property="og:title" content="羽毛球 · 每周六 晚上 19:00–21:00"');
  // nobody's birthday is every week
  const party = await badminton(request, { weekly: false, title: "小美生日" });
  const host = await open(browser, party, "Steve");
  await expect(host.getByRole("link", { name: "加到日历" })).toBeVisible();
  await expect(host.getByRole("switch")).toHaveCount(0);
});

test("whoever can't make one of them taps it, and everyone's ticket hears of it", async ({ browser, request }) => {
  const p = await badminton(request);
  const steve = await open(browser, p, "Steve");
  const jie = await open(browser, p, "阿杰");
  await expect(jie.locator(".weeks-hint")).toHaveText("哪次来不了，点一下");
  await weeks(jie).nth(0).click();
  await expect(weeks(jie).nth(0)).toHaveAttribute("aria-pressed", "false");
  await weeks(jie).nth(2).click();
  await expect.poll(() => taken(jie)).toEqual(["no", "yes", "no", "yes"]);
  for (const page of [steve, jie]) await expect(who(page)).toHaveText("2 个人来，玲玲 尽量来阿杰来不了");
  // (they have said so: nobody asks them whether they come)
  await expect(jie.locator(".set-foot")).toHaveCount(0);
  await expect(weeks(steve)).toHaveText([tile(SAT, "3 人"), tile(week(1), "4 人"), tile(week(2), "3 人"), tile(week(3), "4 人")]);
  await expect(steve.locator(".week[data-me=yes]")).toHaveCount(4);
  await weeks(jie).nth(0).click();
  await expect(who(steve)).toHaveText("3 个人来，玲玲 尽量来");
  // someone who tries to come every week: a tap is that they can't, and another that they do
  const ling = await open(browser, p, "玲玲");
  expect(await taken(ling)).toEqual(["maybe", "maybe", "maybe", "maybe"]);
  await weeks(ling).nth(0).click();
  await expect(who(steve)).toHaveText("3 个人来玲玲来不了");
  await weeks(ling).nth(0).click();
  await expect(who(steve)).toHaveText("4 个人来");
  // it's there when the page is opened again
  await jie.reload();
  await expect.poll(() => taken(jie)).toEqual(["yes", "yes", "no", "yes"]);
  expect((await stateOf(request, p.code)).once).toEqual({ 0: { who: { [(await stateOf(request, p.code)).people[1].id]: true, [(await stateOf(request, p.code)).people[3].id]: true } }, 2: { who: { [(await stateOf(request, p.code)).people[1].id]: false } } });
});

test("somebody new comes every week, or just this once", async ({ browser, request }) => {
  const p = await badminton(request);
  const steve = await open(browser, p, "Steve");
  const come = async (how: string, name: string) => {
    const page = await open(browser, p);
    // (nothing of those to come until they are one of them)
    await expect(weeks(page)).toHaveCount(0);
    await page.getByRole("button", { name: how }).click();
    await sheet(page).locator('input[type="text"]').fill(name);
    await sheet(page).getByRole("button", { name: "入座" }).click();
    await expect(page.locator(".set-foot")).toHaveCount(0);
    return page;
  };
  const once = await come("只来这次", "小北");
  await expect(who(steve)).toHaveText("4 个人来，玲玲 尽量来");
  await expect.poll(() => taken(once)).toEqual(["yes", "no", "no", "no"]);
  await expect(once.locator(".weeks-hint")).toHaveText("哪次来，点一下");
  // in their calendar it is this one alone
  await expect(once.locator(".set-hint")).toHaveCount(0);
  expect((await googled(once)).get("recur")).toBeNull();
  const href = (await once.getByRole("link", { name: "加到日历" }).getAttribute("href"))!;
  const file = await (await request.get(href)).text();
  expect(file).not.toContain("RRULE");
  expect(file).toContain(`UID:${p.code}-${SAT.replace(/-/g, "")}@`);

  const always = await come("每周都来", "小李");
  await expect(who(steve)).toHaveText("5 个人来，玲玲 尽量来");
  await expect.poll(() => taken(always)).toEqual(["yes", "yes", "yes", "yes"]);
  await expect(weeks(steve)).toHaveText([tile(SAT, "6 人"), ...[1, 2, 3].map((n) => tile(week(n), "5 人"))]);
  // and somebody who had no time that evening is asked the same
  const wang = await open(browser, p, "老王");
  await wang.getByRole("button", { name: "只来这次" }).click();
  await expect.poll(() => taken(wang)).toEqual(["yes", "no", "no", "no"]);
});

test("one of them isn't on: the ticket goes to the next, the group is told, and it can be put back", async ({ browser, request }) => {
  const p = await badminton(request);
  const steve = await phone(browser);
  await catchCopies(steve);
  await become(steve, p, "Steve");
  await steve.goto(p.url);
  const jie = await open(browser, p, "阿杰");
  await expect(jie.getByRole("button", { name: "这次不聚" })).toHaveCount(0);
  await steve.getByRole("button", { name: "这次不聚" }).click();
  await expect(steve.locator(".toast")).toContainText(`${zh(SAT)}停一次`);
  for (const page of [steve, jie]) {
    await expect(num(page)).toHaveText(date(week(1)));
    await expect.poll(() => taken(page)).toEqual(["off", "yes", "yes", "yes"]);
    await expect(weeks(page).first()).toContainText(tile(SAT, "停一次"));
  }
  await expect(weeks(steve).first()).toHaveAccessibleName(/^\S+ 周六 停一次 ?，点一下照常$/);
  await expect(jie.locator("button.week[data-off]")).toHaveCount(0);
  await steve.locator(".toast").getByRole("button", { name: "发到群里" }).click();
  await expect(words(steve)).toContainText(`${zh(week(1))} 周六 晚上 19:00–21:00`);
  await expect(words(steve)).toContainText(`${zh(SAT)}停一次。`);
  await closeSheet(steve);
  // the calendars begin with the one that is on
  const file = async () => (await request.get(calendarFile(p.code))).text();
  expect(await file()).toContain(`DTSTART:${stamp(addDays(week(1), 1), "020000")}Z`);
  // one more, and both of them on again
  await steve.getByRole("button", { name: "这次不聚" }).click();
  await expect.poll(() => taken(jie)).toEqual(["off", "off", "yes", "yes"]);
  await weeks(steve).nth(0).click();
  await expect(num(jie)).toHaveText(date(SAT));
  expect(await file()).toContain(`EXDATE:${stamp(addDays(week(1), 1), "020000")}Z`);
  await weeks(steve).nth(1).click();
  await expect.poll(() => taken(jie)).toEqual(["yes", "yes", "yes", "yes"]);
  await fits(steve);
});

test("where they are every week, and where this one is", async ({ browser, request }) => {
  const p = await badminton(request);
  const steve = await open(browser, p, "Steve");
  const jie = await open(browser, p, "阿杰");
  const write = async (place: string | null, how: string) => {
    await steve.getByRole("button", { name: "改地点" }).click();
    if (place) await sheet(steve).locator('input[type="text"]').fill(place);
    await sheet(steve).getByRole("button", { name: how }).click();
    await expect(sheet(steve)).toHaveCount(0);
  };
  await write("Clear One", "只有这次");
  await expect(jie.locator(".spot")).toHaveText("Clear One只有这次在这里");
  // the calendars, which have it every week, have where they always are
  expect((await googled(jie)).get("location")).toBe("Richmond Oval");
  await write(null, "还是老地方");
  await expect(jie.locator(".spot")).toHaveText("Richmond Oval");
  await write("Clear One", "每周都在这里");
  await expect(jie.locator(".spot")).toHaveText("Clear One");
  expect((await googled(jie)).get("location")).toBe("Clear One");
  // a week on it is there still, and what was for the first alone isn't
  await write("列治文体育馆", "只有这次");
  const later = await at(browser, p, "阿杰", instant(week(1), 9));
  await expect(later.locator(".spot")).toHaveText("Clear One");
});

test("the host says it for whoever only said so in the chat, and adds somebody", async ({ browser, request }) => {
  const p = await badminton(request);
  const steve = await open(browser, p, "Steve");
  await steve.locator(".ticket-who").click();
  await expect(sheet(steve).locator(".sheet-head")).toContainText(zh(SAT));
  await expect(sheet(steve).locator(".slot-group h3")).toHaveText([/^这次来 ?3$/, /^尽量来 ?1$/, /^来不了 ?1$/]);
  await thumbs(steve);
  await sheet(steve).getByRole("button", { name: "Kevin" }).click();
  await expect(sheet(steve)).toContainText("每周都来");
  await sheet(steve).getByRole("button", { name: "这次来不了" }).click();
  await expect(who(steve)).toHaveText("2 个人来，玲玲 尽量来Kevin 来不了");
  const kevin = await open(browser, p, "Kevin");
  await expect.poll(() => taken(kevin)).toEqual(["no", "yes", "yes", "yes"]);
  // a guest sees who comes, and changes nobody but themselves
  const jie = await open(browser, p, "阿杰");
  await jie.locator(".ticket-who").click();
  await expect(sheet(jie).locator(".name-btn")).toHaveCount(0);
  await sheet(jie).locator(".slot-mine").getByRole("button", { name: "不来了" }).click();
  await expect(who(steve)).toHaveText("1 个人来，玲玲 尽量来Kevin 来不了");
  // somebody with no phone to say so
  await manage(steve, /加一个人/);
  await sheet(steve).locator('input[type="text"]').fill("妈妈");
  await sheet(steve).getByRole("button", { name: "加上" }).click();
  await expect(who(steve)).toHaveText("2 个人来，玲玲 尽量来Kevin 来不了");
  await expect(weeks(steve).nth(1)).toHaveText(tile(week(1), "4 人"));
  // (who is asked and by when is behind them)
  await steve.getByRole("button", { name: "管理" }).click();
  await expect(sheet(steve).getByText("截止时间")).toHaveCount(0);
});

const LEDGER = { id: "ledger0000000000000000", key: "k".repeat(43) };
/** 两清 as this phone sees it: its pages, and the ledger of the first of them, which Steve paid; `paid` have paid him back. */
async function books(request: APIRequestContext, p: Plan) {
  const people = (await stateOf(request, p.code)).people.slice(0, 4);
  const now: { paid: string[] } = { paid: [] };
  const ledger = (): Ledger =>
    ({
      id: LEDGER.id,
      name: `羽毛球 ${zh(SAT)}`,
      currency: "CAD",
      createdAt: 1,
      members: people.map(({ id, name }) => ({ id, name })),
      entries: [
        { kind: "expense", id: "e1", at: 1, payer: people[0].id, amount: 6000, split: { how: "equal", among: people.map((x) => x.id) }, rot: 0 } as Entry,
        ...now.paid.map((name, i) => ({ kind: "transfer", id: `t${i}`, at: 2 + i, from: people.find((x) => x.name === name)!.id, to: people[0].id, amount: 1500 }) as Entry),
      ],
    }) as Ledger;
  return {
    now,
    people,
    split: async (page: Page) => {
      await page.route(/\/split(\/[\w-]+)?$/, (route) => route.fulfill({ contentType: "text/html", body: "<h1>两清</h1>" }));
      await page.route(`**/split/api/ledgers/${LEDGER.id}`, (route) => route.fulfill({ json: { ledger: ledger() } }));
    },
    tell: () => request.post(`/when/api/e/${p.code}/ledger`, { headers: { [KEY]: p.keys.Steve }, data: { ...LEDGER, people: people.map((x) => x.id) } }),
  };
}
const slip = (page: Page) => page.locator(".slip-paper");
const handed = (page: Page) => page.evaluate(() => JSON.parse(sessionStorage.getItem("changle.split.table") ?? "null") as { name: string; day: string; people: { name: string }[] } | null);

test("the day after, the last one's bill is still to do: it takes along who was there then", async ({ browser, request }) => {
  const p = await badminton(request);
  const { split } = await books(request, p);
  await request.post(`/when/api/e/${p.code}/come`, { headers: { [KEY]: p.keys.Kevin }, data: { n: 0, comes: false } });
  // while it is on, it's the main thing to do, for this one
  const on = await at(browser, p, "阿杰", instant(SAT, 20), split);
  await expect(tag(on)).toHaveText("每周六·正在聚");
  await expect(on.locator(".set-acts .btn-ink")).toHaveText("算账");
  await expect(weeks(on).first()).toHaveText(tile(week(1), "4 人"));
  const jie = await at(browser, p, "阿杰", instant(addDays(SAT, 1), 10), split);
  await expect(tag(jie)).toHaveText("每周六·下一次");
  await expect.poll(() => taken(jie)).toEqual(["last", "yes", "yes", "yes"]);
  await expect(weeks(jie).first()).toHaveText(tile(SAT, "算账"));
  await fits(jie);
  await thumbs(jie);
  await weeks(jie).first().click();
  await expect(jie).toHaveURL(/\/split$/);
  expect(await handed(jie)).toMatchObject({ name: `羽毛球 ${zh(SAT)}`, day: SAT, people: [{ name: "Steve" }, { name: "阿杰" }, { name: "玲玲" }] });
  // whoever wasn't there has nothing to do with it; nor has anybody, a week on
  const kevin = await at(browser, p, "Kevin", instant(addDays(SAT, 1), 10), split);
  await expect.poll(() => taken(kevin)).toEqual(["yes", "yes", "yes", "yes"]);
  const later = await at(browser, p, "阿杰", instant(week(1), 19, 5), split);
  await expect(later.locator(".week[data-last]")).toHaveCount(0);
});

test("the last one's bill lies under the next one's ticket until everyone has paid, and the group can be told of both", async ({ browser, request }) => {
  const p = await badminton(request);
  const { split, tell, now } = await books(request, p);
  expect((await tell()).status()).toBe(200);
  const sunday = instant(addDays(SAT, 1), 10);
  const jie = await at(browser, p, "阿杰", sunday, split);
  await jie.clock.runFor(4000);
  await expect(slip(jie)).toContainText(`上次 ${zh(SAT)}`);
  await expect(slip(jie)).toContainText("你该给 Steve$15.00");
  await expect.poll(() => taken(jie)).toEqual(["yes", "yes", "yes", "yes"]);
  // to look at, for the ones it is for; and the words for the group have either
  const steve = await at(browser, p, "Steve", sunday, split);
  await steve.clock.runFor(4000);
  await expect(slip(steve)).toContainText("你该收$45.00");
  await steve.getByRole("button", { name: "发到群里" }).click();
  const which = (name: string) => sheet(steve).locator(".seg").getByRole("button", { name });
  await which("上次的账").click();
  await expect(words(steve)).toContainText("$60.00");
  await which("下一次").click();
  await expect(words(steve)).toContainText(`${zh(week(1))} 周六`);
  await sheet(steve).getByRole("button", { name: "复制，发到群里" }).click();
  await expect.poll(() => copied(steve)).toContain(`${zh(week(1))} 周六`);
  // someone who wasn't in it hears nothing of it
  const wang = await at(browser, p, "老王", sunday, split);
  await expect(slip(wang)).toHaveCount(0);
  // all paid while it lies there: stamped. The next time the page is opened it has gone
  now.paid = ["阿杰", "Kevin", "玲玲"];
  await jie.clock.runFor(31_000);
  await expect(jie.locator(".slip-seal")).toBeVisible();
  const again = await at(browser, p, "Kevin", sunday, split);
  await expect(weeks(again)).toHaveCount(4);
  await expect(slip(again)).toHaveCount(0);
  await expect(again.locator(".week[data-last]"), "nor is there anything left to work out").toHaveCount(0);
});

test("the front page has it by its day of the week, and says when a bill is in", async ({ browser, request }) => {
  const p = await badminton(request);
  const { split, tell } = await books(request, p);
  const jie = await open(browser, p, "阿杰");
  await split(jie);
  await jie.goto("/when/");
  await expect(jie.locator(".mine a").first()).toHaveText("羽毛球每周六");
  await tell();
  await jie.clock.install({ time: instant(addDays(SAT, 1), 10) });
  await jie.reload();
  await expect(jie.locator(".mine a").first()).toHaveText("羽毛球账单出来了");
  await jie.locator(".mine a").first().click();
  await jie.clock.runFor(4000);
  await expect(slip(jie)).toBeVisible();
  await jie.goto("/when/");
  await expect(jie.locator(".mine a").first()).toHaveText("羽毛球每周六");
});

test("past the first of them, nothing is left of the days it was chosen from", async ({ browser, request }) => {
  const p = await badminton(request);
  // (Sunday and Monday were among them, and are still ahead)
  const steve = await at(browser, p, "Steve", instant(addDays(SAT, 1), 1));
  await expect(num(steve)).toHaveText(date(week(1)));
  await expect(steve.locator(".grid")).toHaveCount(0);
  await expect(steve.getByRole("button", { name: "改我的时间" })).toHaveCount(0);
  await expect(steve.getByRole("link", { name: "重新约个时间" })).toBeVisible();
  await expect(steve.getByRole("button", { name: "管理" })).toBeVisible();
});

for (const [lang, viewport] of [["zh", { width: 320, height: 568 }], ["en", { width: 320, height: 568 }], ["en", { width: 375, height: 553 }], ["zh", { width: 390, height: 664 }]] as const)
  for (const as of ["Steve", "阿杰", undefined])
    test(`${lang} on ${viewport.width} × ${viewport.height}, ${as === "Steve" ? "the host" : as ? "a guest" : "somebody new"}: it fits, and what there is to do is on the first screen`, async ({ browser, request }) => {
      const p = await badminton(request);
      const page = await phone(browser, { viewport, locale: lang === "zh" ? "zh-CN" : "en-CA" });
      await become(page, p, as);
      await page.addInitScript((lang) => localStorage.setItem("when.lang", lang), lang);
      await page.goto(p.url);
      await expect(tag(page)).toHaveText(lang === "zh" ? "每周六·下一次" : "Every Saturday·next one");
      const first = page.locator(as ? ".set-acts .btn" : ".set-foot .btn").first();
      expect((await first.boundingBox())!.y).toBeLessThan(viewport.height - 40);
      if (as) {
        // four in one row, each as large as a finger
        const boxes = await weeks(page).evaluateAll((all) => all.map((one) => one.getBoundingClientRect().toJSON() as DOMRect));
        expect(new Set(boxes.map(({ top }) => Math.round(top))).size).toBe(1);
        for (const { width, height } of boxes) expect(Math.min(width, height)).toBeGreaterThanOrEqual(48);
      }
      await fits(page);
      await thumbs(page);
    });

test("text at 150%: the little tickets go two and two, and the two ways in still stand side by side", async ({ browser, request }) => {
  const p = await badminton(request);
  for (const [who, lang, width] of [["阿杰", "zh", 390], ["Steve", "en", 320], [undefined, "en", 320], [undefined, "zh", 390]] as const) {
    const page = await phone(browser, { viewport: { width, height: 664 }, locale: lang === "zh" ? "zh-CN" : "en-CA" });
    await become(page, p, who);
    await page.addInitScript((lang) => localStorage.setItem("when.lang", lang), lang);
    await page.goto(p.url);
    await expect(page.locator(".ticket")).toBeVisible();
    await page.evaluate(() => (document.documentElement.style.fontSize = "150%"));
    await fits(page);
    if (who) {
      const rows = await weeks(page).evaluateAll((all) => all.map((one) => Math.round(one.getBoundingClientRect().top)));
      expect([...new Set(rows)].map((top) => rows.filter((row) => row === top).length)).toEqual([2, 2]);
      expect(await weeks(page).evaluateAll((all) => all.filter((one) => [...one.querySelectorAll("b, small")].some((part) => part.getBoundingClientRect().left < one.getBoundingClientRect().left || part.getBoundingClientRect().right > one.getBoundingClientRect().right)).length), "nothing sticks out of one").toBe(0);
    } else expect(new Set(await page.locator(".set-foot .btn").evaluateAll((all) => all.map((one) => one.getBoundingClientRect().top))).size).toBe(1);
    await page.context().close();
  }
});
