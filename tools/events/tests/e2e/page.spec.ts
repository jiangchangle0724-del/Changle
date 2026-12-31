// 玩什么 in a phone's browser, used as people do: through the day, to another day, by a kind; an event
// opened, closed by the back button, kept, shared; a sentence searched for; the die; a friend's link.
import { expect, type Page } from "@playwright/test";
import { address, hour, middle, phone, savedOn, settle, sheets, test, thrown } from "./help";

const quiet = (page: Page) => expect(thrown.get(page)).toEqual([]);
const E = { film: "《突然之间》电影放映", buffet: "平安夜自助餐" };

test("opens on now: the clock's hour, what's under way first, and the list from it", async ({ browser }) => {
  const page = await phone(browser);
  expect(await hour(page)).toMatch(/^现在 · 阴 \d–\d° 下午 2:10$/);
  expect((await middle(page)).name).toBe(E.film);
  await expect(page.locator(".list-h h2")).toHaveText("今天 12月22日 周二");
  await expect(page.locator(".part h3").first()).toContainText("现在就能去");
  await expect(page.locator("html")).toHaveAttribute("data-sky", "day");
  // nothing is wider than the phone
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  quiet(page);
});

test("everything fits, on a small phone and a short one, in either language", async ({ browser }) => {
  for (const [width, height, path] of [[320, 568, "/go/?lang=en"], [360, 560, "/go/?lang=en&day=2026-12-31"], [375, 553, "/go/?lang=zh"], [390, 664, "/go/?lang=zh&day=2026-12-31"], [430, 780, "/go/?lang=zh&day=weekend"]] as const) {
    const page = await phone(browser, path, { viewport: { width, height } });
    const where = `${width}×${height} ${path}`;
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), where).toBeLessThanOrEqual(0);
    const box = async (sel: string) => (await page.locator(sel).first().boundingBox())!;
    const last = await box(".top .lang");
    expect(last.x + last.width, where).toBeLessThanOrEqual(width);
    // the chosen day inside its bar, a date from the calendar too ("12/31 周四")
    const [bar, day] = [await box(".when"), await box(".when a[aria-current]")];
    expect(day.x + day.width, where).toBeLessThanOrEqual(bar.x + bar.width);
    // the whole ticket stands clear of the dock
    const dock = await box(".dock");
    const ticket = await page.locator(".left .tk").nth((await middle(page)).i).boundingBox();
    expect(ticket!.y + ticket!.height, where).toBeLessThanOrEqual(dock.y + 1);
    await page.context().close();
  }
});

test("another day, a kind, and back: the address says it, the counts are what's listed", async ({ browser }) => {
  const page = await phone(browser);
  await page.getByRole("link", { name: "明天", exact: true }).tap();
  await settle(page);
  expect(address(page)).toBe("/go/?lang=zh&day=2026-12-23");
  // a day opens on its best, not on its first
  expect(await middle(page)).toMatchObject({ name: "烛光合唱", h: 19 });
  expect(await hour(page)).toContain("12/23 周三");
  await expect(page.locator("html")).toHaveAttribute("data-sky", "night");
  const kind = page.locator('.want-a[data-k="festivals"]');
  await kind.tap();
  await settle(page);
  expect(address(page)).toContain("cat=festivals");
  await expect(kind).toHaveAttribute("aria-current", "true");
  const n = parseInt((await kind.locator("small").textContent())!, 10);
  await expect(page.locator(".list-h p")).toContainText(`${n} 个活动`);
  await kind.tap();
  await settle(page);
  expect(address(page)).not.toContain("cat=");
  await page.locator(".dock [data-go=home]").tap();
  await settle(page);
  expect(address(page)).toBe("/go/?lang=zh");
  expect(await hour(page)).toContain("现在");
  quiet(page);
});

test("a view with nothing in it: a blank ticket, the table at noon, by day; and what to do next", async ({ browser }) => {
  const page = await phone(browser, "/go/?lang=zh&day=2026-12-30&cat=career&area=richmond");
  await expect(page.locator(".left .blank")).toContainText("这样挑，一个都没有。");
  expect(await hour(page)).toContain("中午 12:00");
  await expect(page.locator("html")).toHaveAttribute("data-sky", "day");
  await page.getByText("放宽一点，看全部").tap();
  await settle(page);
  await expect(page.locator(".left .tk").first()).toBeVisible();
  quiet(page);
});

test("the calendar: New Year's Eve opens on the ball, not the clinic, with the hat on", async ({ browser }) => {
  const page = await phone(browser);
  await page.locator(".when-cal").tap();
  await settle(page);
  expect(await sheets(page)).toEqual(["s-days"]);
  await expect(page.locator('.dg[data-day="2026-12-24"]')).toContainText("平安夜");
  await page.locator('.dg[data-day="2026-12-31"]').tap();
  await settle(page);
  expect(await sheets(page)).toEqual([]);
  expect(address(page)).toBe("/go/?lang=zh&day=2026-12-31");
  expect(await middle(page)).toMatchObject({ name: "跨年化妆舞会", h: 20 });
  expect(await page.locator(".walker i").evaluate((e) => (e as HTMLElement).style.backgroundImage)).toContain("walk-party");
  quiet(page);
});

test("swiping the tickets turns the city; arrows turn it too", async ({ browser }) => {
  const page = await phone(browser);
  await page.locator(".left .deck ol").evaluate((ol) => ol.scrollTo({ left: (ol.children[3] as HTMLElement).offsetLeft + (ol.children[3] as HTMLElement).offsetWidth / 2 - ol.clientWidth / 2 }));
  await settle(page);
  const now = await middle(page);
  expect(now.i).toBe(3);
  expect(await hour(page)).toContain("12/22 周二");
  await page.locator(".stage").focus();
  await page.keyboard.press("ArrowRight");
  await settle(page);
  expect((await middle(page)).i).toBe(4);
  // what it has come to is said
  expect(await page.locator(".stage").getAttribute("aria-valuetext")).toContain((await middle(page)).name);
  quiet(page);
});

test("a finger turns the city, past the edge to the next day and back to the night before", async ({ browser, browserName }) => {
  test.skip(browserName !== "chromium", "only Chromium takes touches one by one");
  const page = await phone(browser);
  const touch = await page.context().newCDPSession(page);
  const y = (await page.locator(".stage").boundingBox())!.y + 250;
  const pull = async (dir: 1 | -1) => {
    const x = dir > 0 ? 330 : 60;
    await touch.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
    for (let i = 1; i <= 12; i++) {
      await touch.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: x - dir * i * 24, y }] });
      await page.waitForTimeout(16);
    }
    await touch.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await settle(page);
  };
  const end = (last: boolean) => page.locator(".left .deck ol").evaluate((ol, l) => (ol.scrollLeft = l ? 99_999 : 0), last);
  await end(true);
  await settle(page);
  await pull(1);
  expect(address(page)).toContain("day=2026-12-23");
  expect((await middle(page)).i).toBe(0);
  await pull(-1);
  expect(address(page)).toBe("/go/?lang=zh");
  const at = await middle(page);
  expect(at.i).toBe(at.n - 1);
  quiet(page);
});

test("an event: opened from its ticket, closed by the back button and by ×, the address right each time", async ({ browser }) => {
  const page = await phone(browser);
  const first = page.locator(".left .tk .tk-a").first();
  await first.tap();
  await settle(page);
  expect(await sheets(page)).toEqual(["s-one"]);
  expect(address(page)).toMatch(/^\/go\/e\/\w+\?lang=zh$/);
  await expect(page.locator("#s-one .one-name")).toHaveText(E.film);
  await expect(page).toHaveTitle(`${E.film} · 玩什么`);
  await page.goBack();
  await expect(page.locator("dialog[open]")).toHaveCount(0);
  expect(address(page)).toBe("/go/?lang=zh");
  await first.tap();
  await settle(page);
  await page.locator("#s-one .x").tap();
  await expect(page.locator("dialog[open]")).toHaveCount(0);
  await settle(page);
  expect(address(page)).toBe("/go/?lang=zh");
  await expect(page).toHaveTitle(/大温这两周去哪玩/);
  quiet(page);
});

test("kept: into the wallet, still there next time, taken out", async ({ browser }) => {
  // as the page kept it in November
  const old = { id: "sp:buffet", d: "2026-12-24", e: "2026-12-24", w: "16:45", t: E.buffet, v: "Pinnacle Hotel · 北岸", u: "https://example.com/buffet" };
  const past = { ...old, id: "tm:old", d: "2026-12-01", e: "2026-12-01", t: "上个月的" };
  const page = await phone(browser, "/go/?lang=zh", { kept: { "changle.go.saved.v1": JSON.stringify([past, old]) } });
  await expect(page.locator(".dk .n")).toHaveText("1");
  await page.locator(".left .tk .save").first().tap();
  await expect(page.locator(".left .tk .save").first()).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(".dk .n")).toHaveText("2");
  expect((await savedOn(page)).map((s) => s.t).sort()).toEqual([E.film, E.buffet].sort());
  await page.locator("[data-go=mine]").tap();
  await settle(page);
  await expect(page.locator("#s-mine .stub-b b")).toHaveText([E.film, E.buffet]);
  await page.locator("#s-mine .rm").first().tap();
  await expect(page.locator("#s-mine .stub")).toHaveCount(1);
  await expect(page.locator(".dk .n")).toHaveText("1");
  quiet(page);
});

test("a sentence: understood, said back, a chip taken off, an event over the search and back", async ({ browser }) => {
  const page = await phone(browser);
  await page.locator("[data-go=search]").tap();
  await settle(page);
  const box = page.getByRole("searchbox");
  await box.fill("周六 带娃 免费的");
  await expect(page.locator(".said button")).toHaveText(["周六 12/26", "免费", "带娃"]);
  await expect(page.locator("#s-find .ev-name")).toHaveText(["儿童嘉年华"]);
  await page.locator(".said button").first().tap();
  expect(await page.locator("#s-find .ev").count()).toBeGreaterThan(1);
  await page.locator("#s-find .ev-a").first().tap();
  await settle(page);
  expect(await sheets(page)).toEqual(["s-find", "s-one"]);
  await page.goBack();
  await expect(page.locator("#s-one")).toHaveCount(0);
  expect(address(page)).toContain("q=");
  await box.fill("火星");
  await expect(page.locator(".tries h3")).toContainText("没有找到");
  quiet(page);
});

test("a shared link: the event over its day, its ticket in the middle once closed", async ({ browser }) => {
  const list = await phone(browser, "/go/?lang=zh&day=2026-12-24");
  const link = (await list.locator(".list .ev-a", { hasText: E.buffet }).getAttribute("href"))!;
  const page = await phone(browser, link);
  expect(await sheets(page)).toEqual(["s-one"]);
  await expect(page.locator("#s-one .one-name")).toHaveText(E.buffet);
  await page.locator("#s-one .x").tap();
  await expect(page.locator("dialog[open]")).toHaveCount(0);
  await settle(page);
  expect(address(page)).toBe("/go/?lang=zh&day=2026-12-24");
  expect((await middle(page)).name).toBe(E.buffet);
  expect(await hour(page)).toContain("4:45");
  quiet(page);
});

test("a shared link reads before its script, or without it: nothing over the event's sheet; closed by a link", async ({ browser }) => {
  const list = await phone(browser, "/go/?lang=zh&day=2026-12-24");
  const link = (await list.locator(".list .ev-a", { hasText: E.buffet }).getAttribute("href"))!;
  const c = await browser.newContext({ javaScriptEnabled: false, extraHTTPHeaders: { "x-now": "2026-12-22T14:10" } });
  const page = await c.newPage();
  await page.goto(link);
  // Playwright taps only what's on top at that point
  await page.locator("#s-one .fact").first().tap({ trial: true });
  await page.locator("#s-one .btn.wide").tap({ trial: true });
  await page.locator("#s-one .x").tap();
  await page.waitForURL("**/go/?lang=zh&day=2026-12-24");
  await expect(page.locator("dialog[open]")).toHaveCount(0);
  await page.locator(".when a").first().tap();
  await page.waitForURL("**/go/?lang=zh");
});

test("shared on: the ticket as a picture with a code, over the event's sheet", async ({ browser }) => {
  const page = await phone(browser);
  await page.locator(".left .tk .tk-a").first().tap();
  await settle(page);
  await page.locator("#s-one [data-do=share]").tap();
  const picture = page.locator("#s-share .post img");
  await expect(picture).toBeVisible({ timeout: 20_000 });
  expect(await picture.evaluate((i: HTMLImageElement) => [i.naturalWidth, i.naturalHeight])).toEqual([1080, 1440]);
  expect(await sheets(page)).toEqual(["s-one", "s-share"]);
  quiet(page);
});

test("a friend's list: all of it kept at once", async ({ browser }) => {
  const list = await phone(browser);
  const slugs = await list.locator(".left .tk").evaluateAll((a) => a.slice(0, 2).map((e) => (e as HTMLElement).dataset.s));
  const page = await phone(browser, `/go/s/${slugs.join(",")}?lang=zh`);
  expect(await sheets(page)).toEqual(["s-plan"]);
  await page.locator("[data-do=keep-all]").tap();
  await expect(page.locator(".dk .n")).toHaveText("2");
  expect(await savedOn(page)).toHaveLength(2);
  quiet(page);
});

test("the die lands on what suits, never the same twice in a row, and opens it", async ({ browser }) => {
  const page = await phone(browser);
  await page.locator("[data-go=roll]").tap();
  await settle(page);
  await page.locator("[data-mood=kids]").tap();
  const won = page.locator(".won .tk");
  await expect(won).toBeVisible({ timeout: 8000 });
  const a = await won.getAttribute("data-s");
  await page.locator("[data-roll]").tap();
  await expect(won).not.toHaveAttribute("data-s", a!, { timeout: 8000 });
  await won.locator(".tk-a").tap();
  await settle(page);
  expect(await sheets(page)).toEqual(["s-roll", "s-one"]);
  quiet(page);
});

test("nearest first, once it's told where you are", async ({ browser }) => {
  const page = await phone(browser, "/go/?lang=zh", { geolocation: { latitude: 49.1626, longitude: -123.1428 }, permissions: ["geolocation"] });
  await page.locator("[data-do=near]").tap();
  await expect(page.locator(".list .part h3").first()).toHaveText("从近到远");
  // from Richmond, the film downtown before the market across the inlet and the ice in Langley
  const names = await page.locator(".list .part .ev-name").allTextContents();
  expect(names.indexOf(E.film)).toBe(0);
  expect(names.indexOf("公众溜冰")).toBeGreaterThan(names.indexOf("胡桃夹子"));
  await expect(page.locator(".list .part .ev-where").first()).toContainText("公里");
  quiet(page);
});

test("the map: a toy where each thing is, its ticket along the foot; the back button closes it", async ({ browser }) => {
  const page = await phone(browser);
  await page.locator("[data-go=map]").tap();
  await expect(page.locator("#s-map .mp").first()).toBeVisible();
  expect(address(page)).toContain("view=map");
  expect(await page.locator("#s-map .tk").count()).toBeGreaterThan(5);
  await page.goBack();
  await expect(page.locator("#s-map")).toHaveCount(0);
  expect(address(page)).toBe("/go/?lang=zh");
  quiet(page);
});

test("late, with next to nothing left, it opens on tomorrow and says so; English; nothing slides with reduced motion", async ({ browser }) => {
  const page = await phone(browser, "/go/?lang=en", { at: "2026-12-22T22:40", locale: "en-CA", reducedMotion: "reduce" });
  await expect(page.locator(".when a[aria-current]")).toHaveText("Tomorrow");
  await expect(page.locator(".note.late")).toContainText("Tonight");
  await page.locator(".when a").first().tap();
  await settle(page);
  expect(address(page)).toBe("/go/?lang=en&day=2026-12-22");
  quiet(page);
});

test("the first visit: 团子 says the table turns, it turns a little, there and back", async ({ browser }) => {
  const page = await phone(browser, "/go/?lang=zh", { fresh: true });
  await expect(page.locator(".hint")).toBeVisible({ timeout: 20_000 });
  // what it says is never over the clock, on a short phone neither (it's in two lines beside it there)
  const clear = () =>
    page.evaluate(() => {
      const [said, clock] = [".hint", ".hour .t"].map((s) => document.querySelector(s)!.getBoundingClientRect());
      return said.left >= clock.right || said.top >= clock.bottom - 1;
    });
  await expect.poll(clear).toBe(true);
  await page.setViewportSize({ width: 375, height: 547 });
  await expect.poll(clear).toBe(true);
  await expect(page.locator(".hint")).toHaveCount(0, { timeout: 12_000 });
  await settle(page);
  expect(await hour(page)).toContain("现在");
  expect((await middle(page)).i).toBe(0);
  quiet(page);
});

test("the weekend as pictures to post: a cover, the picks, a code; unticking one draws them again", async ({ browser }) => {
  const c = await browser.newContext({ extraHTTPHeaders: { "x-now": "2026-12-22T14:10" } });
  const page = await c.newPage();
  await page.goto("/go/weekly?lang=zh");
  const pictures = page.locator(".imgs img");
  await expect(pictures.first()).toBeVisible({ timeout: 30_000 });
  const n = await pictures.count();
  expect(n).toBeGreaterThanOrEqual(3);
  expect(await pictures.first().evaluate((i: HTMLImageElement) => [i.naturalWidth, i.naturalHeight])).toEqual([1080, 1440]);
  const was = await pictures.first().getAttribute("src");
  await page.locator("input[name=pick]:checked").first().uncheck();
  await expect(pictures.first()).not.toHaveAttribute("src", was!, { timeout: 30_000 });
});

test("the door, shut: the front page goes to sign in and says where back to; a shared event comes straight in", async ({ browser }) => {
  const c = await browser.newContext({ extraHTTPHeaders: { "x-now": "2026-12-22T14:10" } });
  await c.route("https://rooms.changle.ca/api/doors", (r) => r.fulfill({ json: { go: true }, headers: { "access-control-allow-origin": "*" } }));
  await c.route("**/signin?**", (r) => r.fulfill({ contentType: "text/html", body: "<h1>elsewhere</h1>" }));
  const page = await c.newPage();
  await page.goto("/go/?lang=zh&day=weekend");
  await expect(page).toHaveURL(/\/signin\?next=%2Fgo%2F%3Flang%3Dzh%26day%3Dweekend$/);
  const signed = await c.newPage();
  await signed.goto("/go/offline");
  await signed.evaluate(() => localStorage.setItem("changle.session", "a-session-made-up-for-this-test"));
  await signed.goto("/go/?lang=zh");
  const one = (await signed.locator('.deck a[href^="/go/e/"]').first().getAttribute("href"))!;
  await signed.evaluate(() => localStorage.removeItem("changle.session"));
  await signed.goto(one);
  await expect(signed.locator("dialog[open] .one")).toBeVisible();
  await signed.waitForTimeout(800);
  expect(new URL(signed.url()).pathname).toBe(new URL(one, "http://x").pathname);
  await c.close();
});
