// 算账 (2026-12-23): from when a gathering has begun its ticket hands everyone who was there over to 两清,
// where one amount is typed; what it came to then prints out from under the ticket, on everyone's phone,
// each with their own part and a way in as themselves.
// 两清 is another Worker, which isn't here: its pages and its ledgers are stood in for (`split`). The two
// together are walked through by hand before a release (docs/briefs/when.md).
import { expect, test, type APIRequestContext, type Browser, type Page } from "@playwright/test";
import type { Entry, Ledger } from "../../../../site/src/split/core";
import { act, ahead, become, catchCopies, closePhones, copied, fits, KEY, newcomer, on, phone, plan, sheet, stateOf, thumbs, type Plan } from "./helpers";

test.afterEach(async ({ browser }) => {
  await closePhones(browser);
});
const days = ahead(3);
const SET = `${days[0]}:eve`;
const NAMES = ["小美", "老王", "Kevin", "佳佳"];
const LEDGER = { id: "ledger0000000000000000", key: "k".repeat(43) };
/** A moment on the day of it, or `more` days on. */
const time = (clock: string, more = 0) => new Date(Date.parse(`${days[0]}T${clock}:00-07:00`) + more * 86_400_000);

async function dinner(request: APIRequestContext, extra: Record<string, ReturnType<typeof on>> = {}): Promise<Plan> {
  const p = await plan(request, "周五火锅", { days, people: { ...Object.fromEntries(NAMES.map((name) => [name, on(days, "eve:0")])), ...extra }, host: "小美" });
  await act(request, p, { do: "settle", slot: SET });
  return p;
}
/** The ledger as 两清 has it: 小美 paid for everyone, and whoever has paid her back since. */
async function ledgerOf(request: APIRequestContext, p: Plan, paid: string[] = []): Promise<Ledger> {
  const people = (await stateOf(request, p.code)).people.filter((x) => NAMES.includes(x.name));
  const id = (name: string) => people.find((x) => x.name === name)!.id;
  const entries: Entry[] = [
    { kind: "expense", id: "e1", at: 1, payer: id("小美"), amount: 21240, split: { how: "equal", among: people.map((x) => x.id) }, rot: 0 } as Entry,
    ...paid.map((name, i) => ({ kind: "transfer", id: `t${i}`, at: 2 + i, from: id(name), to: id("小美"), amount: 5310 }) as Entry),
  ];
  return { id: LEDGER.id, name: "周五火锅", currency: "CAD", createdAt: 1, members: people.map(({ id, name }) => ({ id, name })), entries } as Ledger;
}
/** What 两清 does once something is recorded (site/src/split/tables.ts): the ticket hears of it. */
const tell = async (request: APIRequestContext, p: Plan, who = "小美", more: object = {}) => {
  const people = (await stateOf(request, p.code)).people.filter((x) => NAMES.includes(x.name)).map((x) => x.id);
  return request.post(`/when/api/e/${p.code}/ledger`, { headers: { [KEY]: p.keys[who] }, data: { ...LEDGER, people, ...more } });
};
/** This phone's 两清: its pages, and the ledger behind them; `now` is what it answers with. */
async function split(page: Page, now: { ledger: Ledger | null }) {
  await page.route(/\/split(\/[\w-]+)?$/, (route) => route.fulfill({ contentType: "text/html", body: "<h1>两清</h1>" }));
  await page.route(`**/split/api/ledgers/${LEDGER.id}`, (route) => {
    expect(route.request().headers()["x-split-key"]).toBe(LEDGER.key);
    return now.ledger ? route.fulfill({ json: { ledger: now.ledger } }) : route.fulfill({ status: 403, json: { error: "key" } });
  });
}
/** A phone with the ticket open at that time. */
async function at(browser: Browser, p: Plan, who: string | undefined, when: Date, now: { ledger: Ledger | null } = { ledger: null }, options = {}): Promise<Page> {
  const page = await phone(browser, options);
  await catchCopies(page);
  await become(page, p, who);
  await split(page, now);
  await page.clock.install({ time: when });
  await page.goto(p.url);
  await expect(page.locator(".ticket")).toBeVisible();
  return page;
}
const main = (page: Page) => page.locator(".set-acts .btn-ink");
const slip = (page: Page) => page.locator(".slip-paper");
const handed = (page: Page, what: "table" | "seat") => page.evaluate((as) => JSON.parse(sessionStorage.getItem(as) ?? "null") as Record<string, unknown> | null, `changle.split.${what}`);

test("the time comes with the ticket open: 算账 is there, and takes everyone along", async ({ browser, request }) => {
  const p = await dinner(request, { 小北: on(days, "noon:1") });
  const host = await at(browser, p, "小美", time("17:58"));
  await expect(main(host)).toHaveText("加到日历");
  await expect(host.locator(".ticket-tag")).toHaveText("就是今天");
  await host.clock.fastForward("03:00");
  await expect(main(host)).toHaveText("算账");
  await expect(host.locator(".ticket-tag")).toHaveText("正在聚");
  await expect(host.locator(".set-hint")).toHaveText("4 个人的名字都带过去，打个金额就行");
  await main(host).click();
  await expect(host).toHaveURL(/\/split$/);
  const people = (await stateOf(request, p.code)).people;
  expect(await handed(host, "table")).toEqual({
    code: p.code,
    key: p.keys["小美"],
    name: "周五火锅",
    day: days[0],
    me: people[0].id,
    // whoever couldn't come isn't among them
    people: people.filter((x) => NAMES.includes(x.name)).map(({ id, name }) => ({ id, name })),
    lang: "zh",
    at: expect.any(Number),
  });
  // changed their mind: the ticket is as it was
  await host.goBack();
  await expect(main(host)).toHaveText("算账");
});

test("what it came to prints on every phone: each sees their own part, and goes in as themselves", async ({ browser, request }) => {
  const p = await dinner(request);
  const now = { ledger: await ledgerOf(request, p) };
  const [host, wang, late] = [await at(browser, p, "小美", time("21:30"), now), await at(browser, p, "老王", time("21:30"), now), await at(browser, p, undefined, time("21:30"), now)];
  await expect(slip(wang)).toHaveCount(0);
  expect((await tell(request, p)).status()).toBe(200);

  await expect(slip(host)).toContainText("一共$212.40");
  await expect(slip(host)).toContainText("小美付的，4 个人每人 $53.10");
  await expect(slip(host)).toContainText("你该收$159.30");
  await expect(main(host)).toHaveText("发到群里");
  await expect(slip(wang)).toContainText("你该给小美$53.10");
  await expect(slip(wang), "all of it is read out, and where a tap goes").toHaveAccessibleName(/^一共\s?\$212\.40\s?小美付的，4\s个人每人\s\$53\.10\s?你该给小美\s?\$53\.10\s?进账本$/);

  // whoever isn't in it hears that there is one, and nothing more: not the sums, and not the way in
  await expect(slip(late)).toHaveText("小美算了账4 个人你也在的话，找小美要账本的邀请");
  await expect(late.locator("button.slip-paper")).toHaveCount(0);
  await expect(late.getByText("算账", { exact: true })).toHaveCount(0);
  expect(await late.content()).not.toContain(LEDGER.key);
  expect(await (await request.get(`/when/api/e/${p.code}`)).text()).not.toContain(LEDGER.key);
  expect((await request.get(`/when/api/e/${p.code}/ledger`, { headers: { [KEY]: p.keys["老王"] } })).status()).toBe(200);
  // (a phone nobody here knows, by no cookie either)
  expect(await late.evaluate(async ([code, header]) => (await fetch(`/when/api/e/${code}/ledger`, { headers: { [header]: "x".repeat(43) } })).status, [p.code, KEY] as const)).toBe(403);

  // 老王 pays: straight to 结清, as 老王
  await expect(main(wang)).toHaveText("转给小美");
  await main(wang).click();
  await expect(wang).toHaveURL(`/split/${LEDGER.id}#k=${LEDGER.key}`);
  const me = (await stateOf(request, p.code)).people.find((x) => x.name === "老王")!.id;
  expect(await handed(wang, "seat")).toEqual({ ledger: LEDGER.id, me, view: "settle", lang: "zh", at: expect.any(Number) });
  // and has paid by the time they come back
  now.ledger = await ledgerOf(request, p, ["老王"]);
  await wang.goBack();
  await expect(slip(wang)).toContainText("你两清了");
  await expect(main(wang)).toHaveText("再记一笔");
  await expect(wang.locator(".slip-seal")).toHaveCount(0);
});

test("the last one pays: every ticket is stamped 两清, and the next time is what's left", async ({ browser, request }) => {
  const p = await dinner(request);
  const now = { ledger: await ledgerOf(request, p, ["老王", "Kevin"]) };
  await tell(request, p);
  const host = await at(browser, p, "小美", time("10:00", 1), now);
  await expect(host.locator(".ticket-tag")).toHaveText("聚过了");
  await expect(slip(host)).toContainText("你该收$53.10");
  // the words for the group say how many are left
  await main(host).click();
  await expect(sheet(host).locator(".words-text")).toContainText("一共 $212.40，小美付的，4 个人每人 $53.10");
  await expect(sheet(host).locator(".words-text")).toContainText("还有 1 个人没转。");
  await expect(sheet(host).getByText("存成图片")).toHaveCount(0);
  await host.keyboard.press("Escape");
  await expect(sheet(host)).toHaveCount(0);
  now.ledger = await ledgerOf(request, p, ["老王", "Kevin", "佳佳"]);
  await host.clock.fastForward("00:31");
  await expect(host.locator(".slip-seal")).toHaveText("两清");
  await expect(slip(host)).toContainText("大家都两清了");
  await expect(main(host)).toHaveText("再约一次");
  await expect(host.locator(".set-rest").getByRole("button", { name: "进账本" })).toBeVisible();
});

test("then karaoke: whoever pays next adds it from their ticket, and what it comes to now shows itself", async ({ browser, request }) => {
  const p = await dinner(request);
  await tell(request, p);
  const now = { ledger: await ledgerOf(request, p) };
  /** How often the amount has shown itself. */
  const shows = (page: Page) => page.evaluate(() => Number(sessionStorage.getItem("shows")));
  const [host, wang] = [await at(browser, p, "小美", time("21:30"), now), await at(browser, p, "老王", time("21:30"), now)];
  for (const page of [host, wang]) {
    await page.addInitScript(() => {
      const { animate } = Element.prototype;
      Element.prototype.animate = function (...how) {
        if (this.matches(".slip-total")) sessionStorage.setItem("shows", String(Number(sessionStorage.getItem("shows")) + 1));
        return animate.apply(this, how);
      };
    });
    await page.reload();
    await expect(slip(page)).toContainText("一共$212.40");
  }
  await wang.getByRole("button", { name: "再记一笔" }).click();
  await expect(wang).toHaveURL(`/split/${LEDGER.id}#k=${LEDGER.key}`);
  const id = (name: string) => now.ledger.members.find((x) => x.name === name)!.id;
  // 记一笔 at once in 两清, as 老王, on the day it was
  expect(await handed(wang, "seat")).toEqual({ ledger: LEDGER.id, me: id("老王"), view: "add", day: days[0], lang: "zh", at: expect.any(Number) });
  now.ledger = { ...now.ledger, entries: [...now.ledger.entries, { kind: "expense", id: "e2", at: 2, payer: id("老王"), amount: 18000, split: { how: "equal", among: now.ledger.members.map((x) => x.id) }, rot: 0 } as Entry] };
  await wang.goBack();
  await expect(slip(wang)).toContainText("一共$392.40");
  await expect(slip(wang)).toContainText("2 笔，小美、老王付的");
  await expect(slip(wang)).toContainText("你该收$81.90");
  await expect(main(wang)).toHaveText("发到群里");
  await expect.poll(() => shows(wang)).toBe(1);
  // and with the ticket lying open somewhere else, where it was $212.40 a moment ago
  await host.clock.fastForward("00:31");
  await expect(slip(host)).toContainText("一共$392.40");
  await expect.poll(() => shows(host)).toBe(1);
});

test("someone was added in 两清: the group gets the ledger's own invitation, which lets them in too", async ({ browser, request }) => {
  const p = await dinner(request);
  const ledger = await ledgerOf(request, p);
  const now = { ledger };
  await tell(request, p);
  const host = await at(browser, p, "小美", time("21:30"), now);
  // (until the bill has been read, that button goes into the ledger)
  await expect(main(host)).toHaveText("发到群里");
  await main(host).click();
  await expect(sheet(host).locator(".words-text")).toContainText(`/when/${p.code}?from=friend`);
  await host.keyboard.press("Escape");
  await expect(sheet(host)).toHaveCount(0);
  now.ledger = { ...ledger, members: [...ledger.members, { id: "added-there", name: "Leo" }] } as Ledger;
  await host.clock.fastForward("00:31");
  await host.waitForTimeout(300);
  await main(host).click();
  await expect(sheet(host).locator(".words-text")).toContainText(`/split/${LEDGER.id}?from=friend#k=${LEDGER.key}`);
  await sheet(host).getByRole("button", { name: "复制链接" }).click();
  expect(await copied(host)).toBe(`http://127.0.0.1:8790/split/${LEDGER.id}?from=friend#k=${LEDGER.key}`);
});

test("someone further down the page is told, and taken up to it", async ({ browser, request }) => {
  const p = await dinner(request);
  const wang = await at(browser, p, "老王", time("21:30"), { ledger: await ledgerOf(request, p) });
  await wang.evaluate(() => scrollTo(0, 700));
  await tell(request, p);
  await expect(wang.locator(".toast")).toContainText("小美算好账了");
  await wang.locator(".toast").getByRole("button", { name: "看看" }).click();
  await expect.poll(() => wang.evaluate(() => scrollY)).toBe(0);
  await expect(slip(wang)).toBeInViewport();
});

test("a ledger this page can't read, from a newer 两清: the way in is there all the same", async ({ browser, request }) => {
  const p = await dinner(request);
  const ledger = await ledgerOf(request, p);
  await tell(request, p);
  const wang = await at(browser, p, "老王", time("21:30"), { ledger: { ...ledger, entries: [{ kind: "expense", id: "e1", at: 1, payer: ledger.members[0].id, amount: 100, split: { how: "by the weather" }, rot: 0 }] } as unknown as Ledger });
  await expect(main(wang)).toHaveText("进账本");
  await main(wang).click();
  await expect(wang).toHaveURL(new RegExp(`/split/${LEDGER.id}`));
});

test("someone the ticket doesn't count paid: they say who they are, and go on", async ({ browser, request }) => {
  const p = await dinner(request);
  const late = await at(browser, p, undefined, time("21:30"));
  // coming is still the first thing to say
  await expect(late.locator(".set-foot .btn-ink")).toHaveText("我也来");
  await late.locator(".set-acts").getByRole("button", { name: "算账" }).click();
  await sheet(late).locator("input").fill("Leo");
  await sheet(late).getByRole("button", { name: "入座" }).click();
  await expect(late).toHaveURL(/\/split$/);
  const table = (await handed(late, "table"))!;
  const leo = (await stateOf(request, p.code)).people.find((x) => x.name === "Leo")!;
  expect(leo.answers).toEqual({ [SET]: 2 });
  expect([table.me, (table.people as { name: string }[]).map((x) => x.name)]).toEqual([leo.id, [...NAMES, "Leo"]]);
});

test("a ledger that can't be opened any more: another takes its place", async ({ browser, request }) => {
  const p = await dinner(request);
  await tell(request, p);
  const wang = await at(browser, p, "老王", time("21:30"), { ledger: null });
  await expect(main(wang)).toHaveText("重新算账");
  await expect(wang.locator(".set-acts")).toContainText("这个账本打不开了");
  await expect(slip(wang)).toHaveCount(0);
  await main(wang).click();
  await expect(wang).toHaveURL(/\/split$/);
  expect((await handed(wang, "table"))!.instead).toBe(true);
  const other = { id: "ledger1111111111111111", key: "m".repeat(43) };
  expect((await tell(request, p, "老王", other)).status()).toBe(409);
  expect((await tell(request, p, "老王", { ...other, instead: true })).status()).toBe(200);
});

test("with no signal it says so, and stays", async ({ browser, request }) => {
  const p = await dinner(request);
  const host = await at(browser, p, "小美", time("21:30"));
  await expect(main(host)).toHaveText("算账");
  await host.context().setOffline(true);
  await main(host).click();
  await expect(host.locator(".toast")).toContainText("没有信号，连上网再算");
  await expect(host).toHaveURL(p.url);
});

test("back after a week, its browser having cleared all it kept: what they owe is there, and the way to pay", async ({ browser, request }) => {
  const p = await dinner(request);
  await tell(request, p);
  // (no scripts of the helpers' own on this one, as in remembered.spec.ts: they would put back what it is about)
  const wang = await newcomer(browser);
  await split(wang, { ledger: await ledgerOf(request, p) });
  await wang.clock.install({ time: time("10:00", 9) });
  await wang.goto("/when/");
  await wang.evaluate(([code, key]) => localStorage.setItem(`when.k.${code}`, key), [p.code, p.keys["老王"]] as const);
  await wang.goto(p.url);
  await expect(slip(wang)).toContainText("你该给小美$53.10");
  await wang.evaluate(() => (localStorage.clear(), sessionStorage.clear()));
  // the page knows who has it from its first frame, and asks what opens the ledger before it has its key back
  await wang.route(/\/when\/api\/e\/[a-z0-9]+$/, () => undefined);
  await wang.goto(p.url);
  await expect(slip(wang)).toContainText("你该给小美$53.10");
  await wang.getByRole("button", { name: "转给小美" }).click();
  await expect(wang).toHaveURL(new RegExp(`/split/${LEDGER.id}#k=${LEDGER.key}$`));
});

test("hardly any signal: a look that comes to nothing is followed by another soon, not half a minute on", async ({ browser, request }) => {
  const p = await dinner(request);
  const wang = await at(browser, p, "老王", time("21:30"), { ledger: await ledgerOf(request, p) });
  let looks = 0;
  await wang.route(`**/split/api/ledgers/${LEDGER.id}`, (route) => (++looks < 3 ? route.abort() : route.fallback()));
  await tell(request, p);
  await expect.poll(() => looks).toBe(1);
  await expect(slip(wang)).toHaveCount(0);
  await wang.clock.fastForward("00:02");
  await expect.poll(() => looks).toBe(2);
  await wang.clock.fastForward("00:05");
  await expect(slip(wang)).toContainText("你该给小美$53.10");
});

test("two weeks on, the next time comes first; the front page says that a bill is in", async ({ browser, request }) => {
  const p = await dinner(request);
  const now = { ledger: await ledgerOf(request, p) };
  const long = await at(browser, p, "小美", time("10:00", 16));
  await expect(main(long)).toHaveText("再约一次");
  await expect(long.locator(".set-rest")).toHaveText("算账");
  const kevin = await at(browser, p, "Kevin", time("21:30"), now);
  await expect(main(kevin)).toHaveText("算账");
  await kevin.goto("/when/");
  await expect(kevin.locator(".mine li")).toHaveText(["周五火锅定了 " + `${Number(days[0].slice(5, 7))}月${Number(days[0].slice(8))}日`]);
  await tell(request, p);
  await kevin.reload();
  await expect(kevin.locator(".mine li")).toHaveText(["周五火锅账单出来了"]);
  await expect(kevin.locator(".mine a[data-news]")).toHaveCount(1);
  await kevin.locator(".mine a").click();
  await expect(slip(kevin)).toContainText("你该给小美$53.10");
  await kevin.goto("/when/");
  await expect(kevin.locator(".mine a")).toHaveCount(1);
  await expect(kevin.locator(".mine a[data-news]"), "seen now").toHaveCount(0);
});

// an iPhone in Safari with both of its bars showing; a small one
for (const viewport of [{ width: 390, height: 664 }, { width: 375, height: 553 }])
  test(`the slip and what there is to do are on the first screen at ${viewport.width} × ${viewport.height}`, async ({ browser, request }) => {
    const p = await dinner(request);
    const now = { ledger: await ledgerOf(request, p) };
    const seen = async (page: Page) => expect.poll(() => main(page).evaluate((el) => Math.round(el.getBoundingClientRect().bottom))).toBeLessThanOrEqual(viewport.height);
    await seen(await at(browser, p, "小美", time("21:30"), now, { viewport }));
    await tell(request, p);
    for (const who of ["小美", "老王"]) {
      const page = await at(browser, p, who, time("10:00", 1), now, { viewport, reducedMotion: "reduce" });
      await expect(slip(page)).toContainText("$212.40");
      await seen(page);
    }
  });

for (const locale of ["zh-CN", "en-CA"])
  test(`on a narrow phone everything fits (${locale})`, async ({ browser, request }) => {
    const p = await dinner(request);
    const now = { ledger: await ledgerOf(request, p, ["Kevin"]) };
    const narrow = { viewport: { width: 320, height: 568 }, locale, reducedMotion: "reduce" as const };
    const before = await at(browser, p, "小美", time("21:30"), now, narrow);
    await expect(main(before)).toHaveText(locale === "zh-CN" ? "算账" : "Split the bill");
    await fits(before);
    await thumbs(before);
    await tell(request, p);
    for (const who of ["小美", "老王", "Kevin"]) {
      const page = await at(browser, p, who, time("10:00", 1), now, narrow);
      await expect(slip(page)).toContainText("$212.40");
      await fits(page);
      await thumbs(page);
      // nothing on the slip is cut off
      expect(await page.evaluate(() => [...document.querySelectorAll<HTMLElement>(".slip-line, .slip-line b, .set-rest .btn")].filter((el) => el.scrollWidth > el.clientWidth + 1).map((el) => el.textContent))).toEqual([]);
    }
  });
