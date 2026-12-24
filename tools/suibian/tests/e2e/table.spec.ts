// Phones deciding where to eat, in a real browser against the real server running locally: a table is
// opened, friends sit down by its link, everyone says what they can't eat, picks in both rounds, and
// rates the meal. Everything is under /eat, as on changle.ca. (Rewritten for the 2026-12-21 design;
// what each test protects is the same as before.)
import { expect, test, type Browser, type BrowserContext, type BrowserContextOptions, type Page } from "@playwright/test";

/** What went wrong on any phone of the test: nothing should. */
const troubles: string[] = [];
/** Every phone of the test, put away after it. Left open, all fifty stayed at their tables until the last test, and GitHub's computer ran out of memory (2026-12-22). */
const phones: BrowserContext[] = [];
test.beforeEach(() => void (troubles.length = 0));
test.afterEach(async () => {
  const seen = [...troubles];
  await Promise.all(phones.splice(0).map((ctx) => ctx.close()));
  expect(seen).toEqual([]);
});

/** `shut`: a sign-in is asked for at the front page (the rooms server's word, stood in for here). */
async function phone(browser: Browser, name: string, options: BrowserContextOptions = {}, shut = false): Promise<Page> {
  const ctx = await browser.newContext({ ...test.info().project.use, ...options });
  phones.push(ctx);
  await ctx.route("https://rooms.changle.ca/api/doors", (route) => route.fulfill({ json: { eat: shut }, headers: { "access-control-allow-origin": "*" } }));
  const page = await ctx.newPage();
  page.on("pageerror", (e) => troubles.push(`${name}: ${e.message}`));
  // (something of the page's own that its policy turns away: site/scripts/headers.mjs)
  page.on("console", (m) => m.text().includes("Content Security Policy") && troubles.push(`${name}: ${m.text()}`));
  return page;
}

/** A page of the site's (or Google's), stood in for: it takes part in the pages' slide, as the site's do. */
const ELSEWHERE = "<!doctype html><meta name='viewport' content='width=device-width,initial-scale=1,viewport-fit=cover'><style>@view-transition{navigation:auto}</style><h1>elsewhere</h1>";

/** A phone signed in on the home page. */
async function signedIn(browser: Browser, name: string, options: BrowserContextOptions = {}): Promise<Page> {
  const page = await phone(browser, name, options);
  expect((await page.request.post("/eat/api/test/login", { data: { sub: `${name}-${Date.now()}`, name } })).ok()).toBeTruthy();
  await page.goto("/eat/");
  await expect(page.locator(".susan")).toBeVisible();
  return page;
}

/** One of the four capsules on the home page or in the lobby: opens its sheet, picks, and it's gone. */
async function wish(page: Page, say: "when" | "where" | "range" | "occasion", ...choices: (string | RegExp)[]) {
  await page.locator(`.wish[data-say=${say}]`).click();
  const sheet = page.locator(".sheet");
  for (const choice of choices) await (typeof choice === "string" && choice.startsWith("[") ? sheet.locator(choice) : sheet.getByRole("button", { name: choice })).click();
  await expect(sheet).toHaveCount(0);
}
const RICHMOND = "[data-hood=Richmond]";
/** A phone that says where it is: by Metrotown. */
const HERE: BrowserContextOptions = { geolocation: { latitude: 49.2266, longitude: -123.003 }, permissions: ["geolocation"] };

/** Say it in a line, and be at the places. */
async function say(page: Page, line: string) {
  await page.locator(".say input").fill(line);
  await page.locator(".say-go").click();
  await expect(page.locator(".phase-cards .filters")).toBeVisible();
}
/** The list has all its cards: they come a few a frame. */
const listed = async (page: Page) => {
  await expect(page.locator(".place").first()).toBeVisible();
  await expect(page.locator(".places[aria-busy=true]")).toHaveCount(0);
};
/** Scrolled to the end: the list goes on as far as a finger does. */
const toTheEnd = (page: Page) =>
  expect(async () => {
    await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
    await expect(page.locator(".more-near")).toHaveCount(0, { timeout: 200 });
    await expect(page.locator(".places[aria-busy=true]")).toHaveCount(0, { timeout: 200 });
  }).toPass({ timeout: 15_000 });
const placeNames = async (page: Page) => (await listed(page), page.locator(".place h3").allInnerTexts());

/** What the list couldn't do for a line. (On a holiday a line about the day's hours is there as well: on 2026-12-24 these tests took it for one.) */
const couldNot = (page: Page) => page.locator(".hours-note", { hasNotText: "改营业时间" });

/** 开一桌, in the middle of the table. */
async function open(page: Page): Promise<string> {
  await page.locator(".start").click();
  await expect(page).toHaveURL(/\/eat\/r\/\d{4}$/);
  return page.url();
}

/** The one question for whoever sits down: 都能吃, or what not (some of it a severe allergy). */
async function sit(page: Page, not: { allergen?: string; typed?: string[]; budget?: string } = {}) {
  if (!Object.keys(not).length) return page.locator(".diet-none").click();
  await page.locator(".diet-some").click();
  if (not.allergen) {
    // Two questions (Steve, 2026-12-03): what you don't eat, then which of them is a severe allergy.
    await page.locator(`[data-allergen=${not.allergen}]`).click();
    await expect(page.locator(`[data-allergen=${not.allergen}]`)).toHaveAttribute("aria-pressed", "true");
    await page.locator(`[data-severe=${not.allergen}]`).click();
    await expect(page.locator(`[data-severe=${not.allergen}]`)).toHaveAttribute("aria-pressed", "true");
  }
  for (const item of not.typed ?? []) {
    // A suggestion if there is one, otherwise typed in.
    const chip = page.locator(".chip.suggest", { hasText: item });
    if (await chip.count()) await chip.click();
    else {
      await page.locator(".add-row input").fill(item);
      await page.getByRole("button", { name: "加上" }).click();
    }
    await expect(page.locator(`[data-custom="${item}"]`)).toBeVisible();
  }
  if (not.budget) await page.locator(`[data-budget="${not.budget}"]`).click();
  await page.locator(".diet-done").click();
  await expect(page.locator(".sheet")).toHaveCount(0);
}
const start = (page: Page) => page.getByRole("button", { name: "开始！" }).click();
/** Round 1's and round 2's one button, whatever it says at the moment. */
const ready = (page: Page) => page.locator(".mood-done, .cards-done").click();

/** One person at a table of their own, at round 2. */
async function alone(browser: Browser, name: string, before: (page: Page) => Promise<void> = async () => {}, options: BrowserContextOptions = {}): Promise<Page> {
  const page = await signedIn(browser, name, options);
  await before(page);
  await open(page);
  await sit(page);
  await start(page);
  await ready(page);
  await expect(page.locator(".place").first()).toBeVisible();
  return page;
}

/** Two phones at one table, both past the question. */
async function two(browser: Browser, name: string): Promise<[Page, Page, string]> {
  const host = await signedIn(browser, name);
  const room = await open(host);
  await sit(host);
  const friend = await phone(browser, `${name}-friend`);
  await friend.goto(room);
  await sit(friend);
  await expect(host.locator(".member")).toHaveCount(2);
  return [host, friend, room];
}

test("the home page: a table and one button; a dish tapped, or the one the table stops at, is where round 1 starts", async ({ browser }) => {
  const page = await signedIn(browser, "home");
  // Nothing to fill in: what's chosen is said, and can be changed. (An area is all of it: no range to say.)
  await expect(page.locator(".wish")).toHaveCount(3);
  await expect(page.locator(".see-places")).toHaveCount(0);
  await expect(page.locator(".home .plate")).toHaveCount(8);
  await page.locator(".home .plate").nth(2).click();
  await expect(page.locator(".home .susan-plate.on")).toHaveCount(1);
  await expect(page.locator(".see-places")).toHaveText("直接看店");
  await page.locator(".home .plate").nth(2).click();
  await expect(page.locator(".home .susan-plate.on")).toHaveCount(0);
  // A finger throws it: it goes on turning by itself, and what stops under the chopsticks is the answer.
  const disc = page.locator(".home .susan-disc");
  const box = (await disc.boundingBox())!;
  const at = (deg: number) => [box.x + box.width / 2 + Math.cos((deg * Math.PI) / 180) * box.width * 0.42, box.y + box.height / 2 + Math.sin((deg * Math.PI) / 180) * box.height * 0.42] as const;
  await page.mouse.move(...at(20));
  await page.mouse.down();
  for (let deg = 20; deg <= 110; deg += 15) await page.mouse.move(...at(deg));
  await page.mouse.up();
  await expect(page.locator(".home .susan-plate.on")).toHaveCount(1, { timeout: 8000 });
  const name = (await page.locator(".home .susan-plate.on .plate").getAttribute("aria-label"))!;
  await expect(page.locator(".bubble")).toHaveText(`就吃${name}！`);
  await open(page);
  await sit(page);
  await start(page);
  await expect(page.locator(".mood.like, .mood.some").first()).toBeVisible();
});

test("without signing in: a few tables a phone, then it asks; friends never need to; picking alone is gone, its addresses go home", async ({ browser, request }) => {
  const net = { "cf-connecting-ip": `10.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}.7` };
  const page = await phone(browser, "guest", { extraHTTPHeaders: net });
  await page.goto("/eat/");
  for (let i = 0; i < 2; i++) {
    await open(page);
    await expect(page.locator(".diet-none")).toBeVisible();
    await page.goto("/eat/");
  }
  await page.locator(".start").click();
  const sheet = page.getByRole("dialog", { name: "登录" });
  await expect(sheet).toContainText("登录一下就能继续");
  await expect(sheet.getByRole("button", { name: "用 Google 登录" })).toBeVisible();
  await expect(sheet.getByRole("textbox", { name: "邮箱" })).toBeVisible();
  for (const path of ["/eat/solo", "/eat/rate"]) {
    const old = await request.get(path, { maxRedirects: 0 });
    expect(old.status()).toBe(302);
    expect(old.headers().location).toMatch(/\/eat\/$/);
  }
  // Its rating and its "就它了" are gone too (2026-11-18): only a table can be rated or remembered.
  expect((await request.post("/eat/api/test/login", { data: { sub: `solo-gone-${Date.now()}`, name: "阿杰" } })).ok()).toBeTruthy();
  expect((await request.post("/eat/api/places/demo-1/rate", { data: { overall: "up", liked: true, wait: 0 } })).ok()).toBeFalsy();
  expect((await request.post("/eat/api/me/last", { data: { place: "demo-1", name: "示例 · 金满楼点心" } })).status()).toBe(400);
  expect((await request.post("/eat/api/me/last", { data: { code: "1234", name: "示例 · 金满楼点心" } })).ok()).toBeTruthy();
});

test("the door, shut: the front page goes to sign in and says where back to; a friend's link still comes straight in", async ({ browser }) => {
  const host = await signedIn(browser, "door");
  const room = await open(host);
  const page = await phone(browser, "stranger", {}, true);
  await page.route("**/signin?**", (route) => route.fulfill({ contentType: "text/html", body: ELSEWHERE }));
  await page.goto("/eat/");
  await expect(page).toHaveURL(/\/signin\?next=%2Feat%2F$/);
  // (the day 约时间 found comes back too)
  await page.goto("/eat/?from=when&date=2027-01-02&time=18:30&occasion=friends");
  await expect(page).toHaveURL(/\/signin\?next=/);
  expect(new URL(page.url()).searchParams.get("next")).toBe("/eat/?from=when&date=2027-01-02&time=18:30&occasion=friends");
  await page.goto(room);
  await expect(page.locator(".diet-none")).toBeVisible();
  // home from the table is the front page again
  await page.goto("/eat/");
  await expect(page).toHaveURL(/\/signin\?next=/);
  // someone signed in on this phone comes straight in
  await page.evaluate(() => localStorage.setItem("changle.session", "a-session-made-up-for-this-test"));
  await page.goto("/eat/");
  await expect(page.locator(".susan")).toBeVisible();
  await expect(page).toHaveURL(/\/eat\/$/);
});

test("signing in with Google goes over the site's own page, and back to this table", async ({ browser }) => {
  const page = await phone(browser, "google");
  let set = "";
  await page.route("**/eat/auth/google?**", (route) => ((set = route.request().url()), route.fulfill({ contentType: "text/html", body: ELSEWHERE })));
  await page.goto("/eat/");
  // (the guests' share for today used up: the button asks)
  await page.route("**/eat/api/rooms", (route) => route.fulfill({ status: 401, json: { error: "login" } }));
  await page.locator(".start").click();
  await page.getByRole("dialog", { name: "登录" }).getByRole("button", { name: "用 Google 登录" }).click();
  await expect(page.getByRole("heading", { name: "elsewhere" })).toBeVisible();
  const n = new URL(set).searchParams;
  expect([n.get("for"), /^[\w-]{32}$/.test(n.get("n") ?? "")]).toEqual(["site", true]);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem("changle.google") ?? "{}"))).toMatchObject({ n: n.get("n"), next: "/eat/" });
});

test("a table's link says so in a chat: its number, that it's an invitation, a picture; the home page's own is kept", async ({ request }) => {
  const table = await (await request.get("/eat/r/1234")).text();
  expect(table).toContain("<title>来选今天吃什么 · 第 1234 桌 · Where should we eat?</title>");
  expect(table).toMatch(/property="og:title" content="来选今天吃什么 · 第 1234 桌/);
  expect(table).toMatch(/property="og:url" content="https:\/\/changle\.ca\/eat\/r\/1234"/);
  expect(table).toMatch(/property="og:image" content="https:\/\/changle\.ca\/eat\/og\.jpg"/);
  const home = await (await request.get("/eat/")).text();
  expect(home).toContain("<title>随便 · Whatever's Fine</title>");
  for (const file of ["og.jpg", "icon.svg", "icon-180.png", "manifest.webmanifest"]) expect((await request.get(`/eat/${file}`)).ok()).toBeTruthy();
  // What changes its name with its content is kept for good.
  const app = home.match(/\/eat\/app\.[0-9a-f]{8}\.js/)![0];
  expect((await request.get(app)).headers()["cache-control"]).toContain("immutable");
});

test("a new version's file that isn't there yet is asked for again, and nobody keeps the 404", async ({ browser, request }) => {
  const none = await request.get("/eat/app.00000000.js");
  expect(none.status()).toBe(404);
  expect(none.headers()["cache-control"]).toBe("no-store");
  const page = await phone(browser, "early");
  const asked: string[] = [];
  await page.route(/\/eat\/app\.\w+\.(js|css)/, (route) => {
    const url = route.request().url();
    asked.push(url.replace(/^.*\/app\.\w+\./, ""));
    return /again=2/.test(url) ? route.continue() : route.fulfill({ status: 404, body: "" });
  });
  await page.goto("/eat/");
  await expect(page.locator(".susan .plate").first()).toBeVisible();
  expect(asked.sort()).toEqual(["css", "css?again=1", "css?again=2", "js", "js?again=1", "js?again=2"]);
  await expect(page.locator(".susan-disc")).toHaveCSS("will-change", "transform");
});

test("three phones pick a restaurant", async ({ browser }) => {
  const host = await signedIn(browser, "小明");
  await expect(host.getByText("你好，小明")).toBeVisible();
  await expect(host.locator(".demo")).toBeVisible();
  await wish(host, "where", RICHMOND);
  await expect(host.locator(".wish[data-say=where]")).toHaveText("列治文");
  // What the meal is for: just a meal unless the host says otherwise.
  await expect(host.locator(".wish[data-say=occasion]")).toHaveText("随便吃吃");
  await wish(host, "occasion", "[data-occasion=friends]");
  const room = await open(host);

  // The host's answer is saved to the account; friends give theirs at the table.
  await sit(host);
  const a = await phone(browser, "a");
  const b = await phone(browser, "b");
  for (const p of [a, b]) await p.goto(room);
  await sit(a, { allergen: "peanut" });
  await sit(b, { typed: ["香菜", "蘑菇"] });
  await expect(host.locator(".member")).toHaveCount(3);
  await expect(host.locator(".member .ready-badge")).toHaveCount(3);
  // What people can't eat isn't shown live (a new line would give away whose it is).
  await expect(host.locator(".tablelimits")).toHaveCount(0);
  await expect(a.getByText("等房主开始…")).toBeVisible();
  // Everyone sees what the table is for; only the host can change it.
  await expect(a.locator("span.wish[data-say=occasion]")).toHaveText("朋友聚会");
  await expect(host.locator("button.wish[data-say=occasion]")).toBeVisible();

  // Round 1 comes before any search: big groups by cuisine, each opened to pick inside (Steve, 2026-11-19).
  await start(host);
  await expect(host.locator(".path-switch [data-path=cuisine]")).toHaveAttribute("aria-pressed", "true");
  await expect(host.locator(".moods > *")).toHaveCount(11);
  for (const g of ["chinese", "japanese", "korean", "southeast", "any"]) await expect(host.locator(`[data-group=${g}]`)).toBeVisible();
  for (const c of ["indian", "italian", "french", "mexican"]) await expect(host.locator(`[data-cuisine=${c}]`)).toBeVisible();
  await host.getByRole("button", { name: "日料：细分" }).click();
  await host.locator(".sheet [data-cuisine=ramen] .pick.like").click(); // 想吃
  await expect(host.locator(".sheet [data-cuisine=ramen]")).toHaveClass(/like/);
  // The phone's back button closes the group and stays at the table; 日料 is partly picked now.
  await host.goBack();
  await expect(host.locator(".sheet")).toHaveCount(0);
  await expect(host).toHaveURL(/\/eat\/r\/\d{4}$/);
  await expect(host.locator("[data-group=japanese]")).toHaveClass(/some/);
  // By dish: noodles, and Japanese ramen inside, with its name for there.
  await a.locator("[data-path=dish]").click();
  await a.getByRole("button", { name: "面：细分" }).click();
  await expect(a.locator(".sheet [data-cuisine=ramen]")).toContainText("日式拉面");
  await a.locator(".sheet [data-cuisine=ramen] .pick.like").click();
  await a.locator(".sheet-foot .btn").click();
  await b.locator("[data-cuisine=italian] .pick.ban").click(); // 不想
  await ready(host);
  // Done first, you wait at the table: your dish on it, and who isn't done yet.
  await expect(host.locator(".hub-dishes .dish")).toHaveCount(1);
  await expect(host.getByRole("heading", { name: /^等/ })).toBeVisible();
  for (const p of [a, b]) await ready(p);

  // Round 2: what two people liked is the list, however well rated the rest; the others wait under it, folded up.
  for (const p of [host, a, b]) await expect(p.locator(".place").first()).toBeVisible();
  await expect(host.locator(".place h3")).toHaveText(["示例 · Ramen Hinoki"]);
  await expect(host.locator(".place:not(.compact)")).toHaveCount(1);
  await expect(host.locator(".place .rank").first()).toHaveText("1");
  // In an area a place says its street: how far it is from the middle of Richmond is nobody's question.
  await expect(host.locator(".place .intro").first()).toContainText("Demo St");
  await expect(host.locator(".place .facts").first()).not.toContainText("分钟");
  await host.locator(".others-show").click();
  await expect(host.getByRole("heading", { name: "别的店" })).toBeVisible();
  await toTheEnd(host);
  const others = Number((await host.locator(".others .list-count").textContent())!.match(/\d+/)![0]);
  await expect(host.locator(".others .place")).toHaveCount(others);
  await expect(host.locator(".others .place.compact")).toHaveCount(others);
  // b said no to Italian: Nonna's is still there, further down, saying why once it's opened.
  const nonna = host.locator(".place", { hasText: "Nonna's Pasta" });
  await expect(nonna).toHaveClass(/compact/);
  await nonna.getByRole("button", { name: "更多" }).click();
  await expect(nonna.locator(".note")).toHaveText("有人不想吃这类，排在后面。");
  // a's severe peanut allergy: Thai is at the bottom with a warning, not gone.
  await expect(host.locator(".place", { hasText: "Bangkok Basil" }).locator(".note.severe")).toContainText("有人对花生严重过敏");
  await expect(host.locator(".place").last().locator(".note.severe")).toContainText("有人对花生严重过敏");
  // Friends: a hot pot place for groups, with beer, says it suits (even at the bottom, for the allergy).
  await expect(host.locator(".place", { hasText: "小肥羊火锅" }).locator(".reason", { hasText: "适合朋友聚" })).toHaveCount(1);
  // The short intro says what a place mainly serves when its name does.
  await expect(host.locator(".place", { hasText: "台北牛肉面" }).locator(".intro")).toContainText("主打牛肉面");
  // Opened, a card has the rest: phone, map, ordering in.
  await expect(nonna.getByRole("link", { name: "打电话" })).toBeVisible();
  // Ordering in: the fold opens the delivery apps, without our address as the referrer.
  const delivery = nonna.locator(".delivery");
  await delivery.getByText("点外卖").click();
  await expect(delivery.locator("[data-app=ubereats]")).toHaveAttribute("href", /^https:\/\/www\.ubereats\.com\/search\?q=.+/);
  await expect(delivery.locator("[data-app=doordash]")).toHaveAttribute("href", /^https:\/\/www\.doordash\.com\/en-CA\/search\/store\/.+/);
  await expect(delivery.locator("[data-app=fantuan]")).toHaveText("饭团");
  for (const app of ["ubereats", "doordash", "fantuan", "skip"]) await expect(delivery.locator(`[data-app=${app}]`)).toHaveAttribute("rel", "noopener noreferrer");
  await expect(host.locator(".place", { hasText: "Ramen Hinoki" }).locator(".reason", { hasText: "2 人想吃这类" })).toBeVisible();
  for (const p of [host, a, b]) await p.locator(".place", { hasText: "Ramen Hinoki" }).locator(".approve").click();
  // b vetoes another card; the veto on the others can't be used then.
  await b.locator(".others-show").click();
  await b.locator(".place").filter({ hasNotText: "Ramen Hinoki" }).first().locator(".veto").click();
  await expect(b.locator(".place").filter({ hasNotText: "Ramen Hinoki" }).nth(1).locator(".veto")).toBeDisabled();
  // All three want the same place: whoever taps first takes the table there.
  await a.locator(".match-go").click();

  // Result.
  for (const p of [host, a, b]) {
    await expect(p.getByRole("heading", { name: "今天就吃这家！" })).toBeVisible();
    await expect(p.locator(".place.win h3")).toHaveText("示例 · Ramen Hinoki");
  }
  await expect(a.getByText("点菜时记得把过敏和忌口告诉店员。")).toBeVisible();
  await expect(host.locator(".tablelimits")).toHaveText("本桌 有人对花生严重过敏 · 有人不吃香菜 · 有人不吃蘑菇");

  // a rates it, one tap a question; the table's score shows up for the host.
  await a.getByRole("link", { name: "吃完来打个分" }).click();
  await expect(a.getByText("示例 · Ramen Hinoki")).toBeVisible();
  await a.getByRole("button", { name: "好吃", exact: true }).click();
  await a.getByRole("button", { name: "吃到了" }).click();
  await a.getByRole("button", { name: "15 分钟" }).click();
  await expect(a.getByRole("heading", { name: "谢谢！" })).toBeVisible();
  await expect(host.getByText("本桌满意度：1/1 人吃到了喜欢的")).toBeVisible();

  // Next visit, the host is asked how it was, and what they don't eat was remembered.
  await host.goto("/eat/");
  await expect(host.getByText("上次的「示例 · Ramen Hinoki」好吃吗？")).toBeVisible();
  const me = (await host.evaluate(() => fetch("/eat/api/me").then((r) => r.json()))) as { card: unknown };
  expect(me.card).toEqual({ allergies: {}, custom: [], halal: false, vegetarian: false, budget: 0 });
  // A friend who never signed in is asked too, on their own phone (and a's phone, which rated it, isn't).
  await b.goto("/eat/");
  await expect(b.getByText("上次的「示例 · Ramen Hinoki」好吃吗？")).toBeVisible();
  await a.goto("/eat/");
  await expect(a.locator(".susan")).toBeVisible();
  await expect(a.getByText("好吃吗？")).toHaveCount(0);
});

test("someone who comes in after the start answers the one question first, then joins the round", async ({ browser }) => {
  const host = await signedIn(browser, "阿明");
  const room = await open(host);
  await sit(host);
  // A signed-in host goes by their account's name instead of "朋友 1".
  await expect(host.locator(".member.mine")).toContainText("阿明");
  await start(host);
  await expect(host.locator(".moods")).toBeVisible();
  const late = await phone(browser, "late");
  await late.goto(room);
  await expect(late.getByText("这一桌已经开始了，说一声就能一起选")).toBeVisible();
  await late.locator(".name-input").fill("小美");
  await sit(late);
  await expect(late.locator(".moods")).toBeVisible();
  await expect(host.locator(".face")).toHaveCount(2);
});

test("the privacy and terms pages are public and linked from the home page", async ({ page, request }) => {
  // Google needs both pages to publish the sign-in screen; they work without JavaScript.
  for (const [path, zh, en] of [
    ["/eat/privacy", "隐私政策", "Privacy"],
    ["/eat/terms", "使用条款", "Terms"],
  ] as const) {
    const res = await request.get(path);
    expect(res.status()).toBe(200);
    const html = await res.text();
    expect(html).toContain(`<h1>${zh}</h1>`);
    expect(html).toContain(`<h1>${en}</h1>`);
  }
  await page.goto("/eat/");
  await page.getByRole("link", { name: "隐私政策" }).click();
  await expect(page).toHaveURL(/\/eat\/privacy$/);
  await expect(page.getByRole("heading", { name: "隐私政策" })).toBeVisible();
  await page.getByRole("link", { name: "使用条款 · Terms" }).click();
  await expect(page).toHaveURL(/\/eat\/terms$/);
  await page.getByRole("link", { name: /随便 · Whatever's Fine/ }).click();
  await expect(page).toHaveURL(/\/eat\/$/);
});

test("planning ahead, and what it's for: chosen on the home page, changed in the lobby, used by the list", async ({ browser }) => {
  const page = await signedIn(browser, "小周");
  await wish(page, "occasion", "[data-occasion=colleagues]");
  await wish(page, "when", /^明天午饭/);
  await wish(page, "where", RICHMOND);
  await open(page);
  await sit(page);
  await expect(page.locator(".wish[data-say=occasion]")).toHaveText("同事聚餐");
  await expect(page.locator(".wish[data-say=when]")).toHaveText("明天 12:00");
  await wish(page, "occasion", "[data-occasion=date]");
  await wish(page, "when", /^明天晚饭/);
  await expect(page.locator(".wish[data-say=occasion]")).toHaveText("约会");
  await expect(page.locator(".wish[data-say=when]")).toHaveText("明天 18:30");

  // One person: round 1 done, the list for tomorrow's dinner.
  await start(page);
  await ready(page);
  await expect(page.locator(".filters")).toContainText("明天 18:30");
  // Each full card says until when it's open then (demo hours: most close at 22:00).
  await expect(page.locator(".place").first()).toContainText("开到");
  // A date: places booked ahead with wine and cocktails say they suit it.
  await expect(page.locator(".reason", { hasText: "适合约会" }).first()).toBeVisible();
  await page.locator(".place").first().locator(".approve").click();
  await ready(page);
  await expect(page.getByRole("heading", { name: /^明天 18:30，就吃这家！$/ })).toBeVisible();
  await expect(page.getByRole("link", { name: "加到日历" })).toBeVisible();
});

test("约时间's link brings the day, the time and what it's for along (docs/briefs/when.md)", async ({ browser }) => {
  const page = await phone(browser, "from-when");
  // (Vancouver is UTC-7 all year; the browsers here may not have heard.)
  const day = new Date(Date.now() - 7 * 3600_000 + 2 * 24 * 3600_000).toISOString().slice(0, 10);
  await page.goto(`/eat/?date=${day}&time=19:00&occasion=birthday`);
  await expect(page.locator(".wish[data-say=when]")).toContainText("19:00");
  await expect(page.locator(".wish[data-say=occasion]")).toHaveText("生日聚餐");
});

test("a business dinner: a budget too low for it is pointed out; places plainly not for it go last saying why (Steve, 2026-11-11)", async ({ browser }) => {
  const page = await signedIn(browser, "小李");
  await wish(page, "occasion", "[data-occasion=business]");
  await wish(page, "when", /^明天晚饭/);
  await wish(page, "where", RICHMOND);
  await open(page);
  // $35 a person on my own card: most places for a business dinner cost more.
  await sit(page, { budget: "35" });
  const hint = page.locator(".budget-low");
  await expect(hint).toContainText("人均 $35 以内。商务宴请合适的店大多更贵，会被去掉。");
  await hint.getByRole("button", { name: "改预算" }).click();
  await page.locator("[data-budget='0']").click();
  await page.locator(".diet-done").click();
  await expect(hint).toHaveCount(0);

  await expect(page.locator(".sheet")).toHaveCount(0);
  await start(page);
  await ready(page);
  await expect(page.locator(".place").first()).toBeVisible();
  // The top says why it suits; the dessert café, the brunch place and the burger place are last, saying why.
  await expect(page.locator(".place").first().locator(".reason", { hasText: "适合商务宴请" })).toBeVisible();
  await toTheEnd(page);
  const last3 = await page.locator(".place h3").evaluateAll((hs) => hs.slice(-3).map((h) => h.textContent));
  expect(last3.sort()).toEqual(["示例 · Burger Lab", "示例 · Moonlight Dessert Café", "示例 · Sunrise Brunch Co."]);
  await expect(page.locator(".place", { hasText: "Moonlight Dessert Café" }).locator(".note")).toHaveText("不太适合商务宴请：这是甜品面包店，排在后面。");
});

test("a place that is two cuisines counts for whoever liked either, and its card says the one they liked first (Steve, 2026-11-13)", async ({ browser }) => {
  const page = await signedIn(browser, "bbq");
  await wish(page, "occasion", "[data-occasion=family]");
  await wish(page, "where", RICHMOND);
  await open(page);
  await sit(page);
  await start(page);
  // Northern Chinese only: 新疆烤串 grills skewers and is from Xinjiang, so it counts, saying so first.
  await page.getByRole("button", { name: "中餐：细分" }).click();
  await page.locator(".sheet [data-cuisine=northern] .pick.like").click();
  await page.locator(".sheet-foot .btn").click();
  await ready(page);
  await expect(page.locator(".place").first()).toBeVisible();
  const first2 = await page.locator(".place h3").evaluateAll((hs) => hs.slice(0, 2).map((h) => h.textContent));
  expect(first2.sort()).toEqual(["示例 · 兰州牛肉面", "示例 · 新疆烤串"]);
  await expect(page.locator(".place", { hasText: "新疆烤串" }).locator(".intro")).toContainText("东北 · 西北菜、中式烧烤 · 串串");
  // Alone at the table, nobody has to be told that someone wants this.
  await expect(page.locator(".reason", { hasText: "想吃这类" })).toHaveCount(0);
});

/** WeChat's own browser on an iPhone set to English (WeChat says so in its user agent too). */
const WECHAT = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 MicroMessenger/8.0.50(0x18003200) NetType/WIFI Language/en";

test("the phone's language, but Chinese in WeChat; a choice made there stays (Steve, 2026-11-14)", async ({ browser }) => {
  // A phone set to English: English in its own browser…
  const own = await phone(browser, "own", { locale: "en-US" });
  await own.goto("/eat/");
  await expect(own.locator("html")).toHaveAttribute("lang", "en");
  await expect(own.locator("h1")).toHaveText("Whatever's Fine");
  // …and Chinese in WeChat, where Google's sign-in isn't offered (it doesn't work there).
  const wechat = await phone(browser, "wechat", { locale: "en-US", userAgent: WECHAT });
  await wechat.goto("/eat/");
  await expect(wechat.locator("html")).toHaveAttribute("lang", "zh-CN");
  await expect(wechat.locator("h1")).toHaveText("随便");
  await wechat.getByRole("button", { name: "登录，记住我的忌口" }).click();
  await expect(wechat.getByRole("dialog", { name: "登录" }).getByRole("textbox", { name: "邮箱" })).toBeVisible();
  await expect(wechat.getByRole("button", { name: "用 Google 登录" })).toHaveCount(0);
  await wechat.getByRole("button", { name: "关掉" }).click();
  await expect(wechat.locator(".sheet")).toHaveCount(0);
  // The switch still works there, and what was chosen stays.
  await wechat.getByRole("button", { name: "English" }).click();
  await expect(wechat.locator("h1")).toHaveText("Whatever's Fine");
  await wechat.reload();
  await expect(wechat.locator("html")).toHaveAttribute("lang", "en");
});

test("all you can eat on round 1's menu: its places come first, the card says so (Steve, 2026-11-18)", async ({ browser }) => {
  const page = await signedIn(browser, "ayce");
  await wish(page, "where", RICHMOND);
  await open(page);
  await sit(page);
  await start(page);
  await page.locator("[data-path=dish]").click();
  await expect(page.locator("[data-cuisine=ayce]")).toContainText("自助 · 放题");
  await page.locator("[data-cuisine=ayce] .pick.like").click();
  await ready(page);
  await expect(page.locator(".place h3").first()).toHaveText("示例 · Gogi House Korean BBQ");
  await expect(page.locator(".place").first().locator(".intro")).toContainText("自助 · 放题、韩国烤肉");
});

test("demo restaurants come in the host's language, and the made-up list doesn't say it's from Google", async ({ browser }) => {
  const host = await signedIn(browser, "Sam", { locale: "en-US" });
  await wish(host, "where", RICHMOND);
  await open(host);
  await sit(host);
  await host.getByRole("button", { name: "Let's go!" }).click();
  await host.getByRole("button", { name: "Chinese: more" }).click();
  await host.locator(".sheet [data-cuisine=cantonese] .pick.like").click();
  await host.locator(".sheet").getByRole("button", { name: "Done", exact: true }).click();
  await ready(host);
  await expect(host.locator(".place h3").first()).toHaveText("Demo · Golden Bowl Dim Sum");
  // Cards start folded (Steve, 2026-12-02): "More" opens Google's words, hours, call and map.
  const golden = host.locator(".place", { hasText: "Golden Bowl Dim Sum" });
  await expect(golden.locator(".about")).toHaveCount(0);
  await golden.getByRole("button", { name: "More" }).click();
  await expect(golden.locator(".about")).toHaveText("Demo: dim sum from carts, full early at weekends");
  await expect(host.locator(".demo")).toBeVisible();
  await expect(host.locator(".google")).toHaveCount(0);
});

test("round 1: 想吃 answers for a whole group, its name opens it and the choices inside stay; both ways show the same picks (Steve, 2026-11-19; answers you can see, 2026-12-03)", async ({ browser }) => {
  const page = await signedIn(browser, "groups");
  await wish(page, "where", RICHMOND);
  await open(page);
  await sit(page);
  await start(page);
  await expect(page.locator(".mood-done")).toHaveText("都行");
  const chinese = page.locator("[data-group=chinese]");
  await chinese.locator(".pick.like").click();
  await expect(chinese).toHaveClass(/like/);
  await expect(chinese.locator(".pick.like")).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(".mood-done")).toHaveText("选好了");
  const inside = (c: string) => page.locator(`.sheet [data-cuisine=${c}]`);
  await page.getByRole("button", { name: "中餐：细分" }).click();
  for (const c of ["cantonese", "sichuan", "hotpot", "northern", "chinese"]) await expect(inside(c)).toHaveClass(/like/);
  await inside("hotpot").locator(".pick.ban").click(); // 想吃 → 不想
  await expect(inside("hotpot").locator(".pick.like")).toHaveAttribute("aria-pressed", "false");
  await page.locator(".sheet-foot .btn").click();
  await expect(page.locator(".sheet")).toHaveCount(0);
  await expect(chinese).toHaveClass(/some/);
  await expect(chinese.locator(".mood-name")).toHaveAttribute("aria-label", "中餐：细分（想吃 9 个，不想 1 个）");
  await chinese.locator(".mood-name").click(); // the name opens it, and the choice inside stays
  await expect(inside("hotpot")).toHaveClass(/ban/);
  await page.keyboard.press("Escape");
  await expect(page.locator(".sheet")).toHaveCount(0);
  // By dish, the same picks: hot pot is a group of one there.
  await page.locator(".path-switch [data-path=dish]").click();
  await expect(page.locator("[data-cuisine=hotpot]")).toHaveClass(/ban/);
  await expect(page.locator("[data-group=dimsum]")).toHaveClass(/like/); // all Chinese inside
  await expect(page.locator("[data-group=stirfry]")).toHaveClass(/some/); // Thai and Korean aren't
  await ready(page);
  await expect(page.locator(".place").first()).toBeVisible();
  await expect(page.locator(".others-show")).toBeVisible();
});

test("a sheet goes by its button, the phone's back button, a pull and Escape, and comes back from half a pull; the table's connection stays", async ({ browser }) => {
  const page = await signedIn(browser, "sheets");
  let sockets = 0;
  page.on("websocket", () => sockets++);
  await open(page);
  await sit(page);
  await start(page);
  await page.locator("[data-path=dish]").click();
  const name = page.getByRole("button", { name: "面：细分" });
  const sheet = page.locator(".sheet");
  await name.click();
  await sheet.locator("[data-cuisine=ramen] .pick.like").click();
  await page.locator(".sheet-foot .btn").click();
  await expect(sheet).toHaveCount(0);
  await expect(page.locator(".path-switch [data-path=dish]")).toHaveAttribute("aria-pressed", "true");
  await name.click();
  await expect.poll(() => page.evaluate(() => history.state?.suibianSheet)).toBe(true);
  await page.goBack();
  await expect(sheet).toHaveCount(0);
  await expect(page.locator("[data-group=noodles]")).toHaveClass(/some/);
  await expect(page).toHaveURL(/\/eat\/r\/\d{4}$/);
  // Pulled a little and let go, it settles back; pulled past half, it goes, and the focus is where it was.
  await name.click();
  await expect(sheet).toBeVisible();
  const pull = async (dy: number) => {
    await expect.poll(() => sheet.evaluate((el) => (el as HTMLElement).style.transform)).toBe("");
    const head = (await page.locator(".sheet-head").boundingBox())!;
    const [x, y] = [head.x + 60, head.y + 30];
    await page.mouse.move(x, y);
    await page.mouse.down();
    for (let i = 1; i <= 8; i++) await page.mouse.move(x, y + (dy * i) / 8);
    // Held still for a moment: no flick, only how far.
    await page.waitForTimeout(150);
    await page.mouse.up();
  };
  await pull(60);
  await expect.poll(() => sheet.evaluate((el) => (el as HTMLElement).style.transform)).toBe("");
  await pull((await sheet.boundingBox())!.height * 0.7);
  await expect(sheet).toHaveCount(0);
  await expect(name).toBeFocused();
  expect(sockets).toBe(1);
});

test("no countdown in either round; round 2 sorts nearest first on this phone; the result goes back to the cards (Steve, 2026-11-25)", async ({ browser }) => {
  const page = await signedIn(browser, "sortback", HERE);
  // From where the phone is, how far matters: the capsule says so.
  await wish(page, "where", "[data-hood=gps]");
  await expect(page.locator(".wish")).toHaveText(["现在", "我附近", "10 分钟", "随便吃吃"]);
  await wish(page, "range", "[data-mode=walk]", "20 分钟");
  await open(page);
  await sit(page);
  await start(page);
  await expect(page.locator(".moods")).toBeVisible();
  await expect(page.getByRole("timer")).toHaveCount(0);
  await ready(page);
  await expect(page.locator(".place").first()).toBeVisible();
  await expect(page.getByRole("timer")).toHaveCount(0);
  // Best match first, with rank numbers; nearest first, by distance and without them.
  const ids = async () => (await listed(page), page.locator(".place").evaluateAll((els) => els.map((e) => e.getAttribute("data-id"))));
  await expect(page.locator("[data-sort=best]")).toHaveText("最相关");
  const best = await ids();
  await page.locator("[data-sort]").click();
  await expect(page.locator("[data-sort=near]")).toHaveText("距离最近");
  const meters = await page.locator(".place").evaluateAll((els) => els.map((e) => Number(e.getAttribute("data-meters"))));
  expect(meters).toEqual([...meters].sort((a, b) => a - b));
  await expect(page.locator(".place .rank")).toHaveCount(0);
  await page.locator("[data-sort]").click();
  expect(await ids()).toEqual(best);
  // The host searches again with another range: the list comes back, the capsule says so.
  await expect(page.locator(".change-range")).toHaveText("20 分钟");
  await page.locator(".change-range").click();
  await expect(page.getByText("这一桌还能搜 3 次")).toBeVisible();
  await expect(page.locator(".research-go")).toBeDisabled();
  await page.locator(".sheet [data-mode=drive]").click();
  await page.locator(".research-go").click();
  await expect(page.locator(".change-range")).toHaveText("15 分钟");
  await expect(page.locator(".place").first()).toBeVisible();
  // Pick one, then go back from the result and pick again.
  await expect(page.locator(".sheet")).toHaveCount(0);
  const first = await page.locator(".place").first().getAttribute("data-id");
  await page.locator(".place").first().locator(".approve").click();
  await ready(page);
  await expect(page.getByRole("heading", { name: "今天就吃这家！" })).toBeVisible();
  await page.getByRole("button", { name: "回去重选" }).click();
  await expect(page.locator(".place .approve").first()).toBeVisible();
  await expect(page.locator(`.place[data-id="${first}"] .approve`)).toHaveAttribute("aria-pressed", "false");
  await page.locator(".place").nth(1).locator(".approve").click();
  await ready(page);
  await expect(page.getByRole("heading", { name: "今天就吃这家！" })).toBeVisible();
});

test("the top bar's back is the step before, for the whole table: round 2 → round 1 with the picks kept, round 1 → the lobby (Steve, 2026-11-26)", async ({ browser }) => {
  const [page, friend, room] = await two(browser, "stepback");
  // A friend changing what they don't eat when the host starts keeps the sheet until it's saved.
  await friend.locator(".wish[data-say=diet]").click();
  await expect(friend.locator(".sheet.diet")).toBeVisible();
  await friend.locator("[data-allergen=egg]").click();
  await start(page);
  await expect(page.locator(".moods")).toBeVisible();
  await expect(friend.locator(".sheet.diet")).toBeVisible();
  await expect(friend.locator("[data-allergen=egg]")).toHaveAttribute("aria-pressed", "true");
  await friend.locator(".diet-done").click();
  await expect(friend.locator(".sheet")).toHaveCount(0);
  await expect(friend.locator(".moods")).toBeVisible();
  // With a group open, back closes it first; the table stays in round 1.
  await page.getByRole("button", { name: "中餐：细分" }).click();
  await expect(page.locator(".sheet [data-cuisine=sichuan]")).toBeVisible();
  await page.goBack();
  await expect(page.locator(".sheet")).toHaveCount(0);
  await page.locator("[data-group=chinese] .pick.like").click();
  await ready(page);
  // Only the host takes the table back: a friend's tap says so and stays.
  await friend.getByRole("button", { name: "上一步", exact: true }).click();
  await expect(friend.getByText("要房主点上一步，大家一起回去")).toBeVisible();
  await ready(friend);
  await expect(page.locator(".place").first()).toBeVisible();
  // Round 2 → round 1, for both phones; the host's picks are still there, the address is the same.
  await page.getByRole("button", { name: "上一步", exact: true }).click();
  await expect(page.locator("[data-group=chinese]")).toHaveClass(/like/);
  await expect(page).toHaveURL(room);
  await expect(friend.locator(".moods")).toBeVisible();
  // Round 1 → the lobby; there, back leaves for the home page.
  await page.getByRole("button", { name: "上一步", exact: true }).click();
  await expect(page.getByRole("button", { name: "开始！" })).toBeVisible();
  await expect(friend.locator(".moods")).toHaveCount(0);
  await page.getByRole("link", { name: "回到随便" }).click();
  await expect(page).toHaveURL(/\/eat\/$/);
});

test("a table that eats twice: the second meal can be rated on the same phone", async ({ browser }) => {
  const page = await signedIn(browser, "twice");
  const room = await open(page);
  await sit(page);
  const eat = async (nth: number) => {
    await start(page);
    await ready(page);
    await page.locator(".place").nth(nth).locator(".approve").click();
    await ready(page);
    await expect(page.getByRole("heading", { name: "今天就吃这家！" })).toBeVisible();
    const name = await page.locator(".place.win h3").innerText();
    await page.getByRole("link", { name: "吃完来打个分" }).click();
    await page.getByRole("button", { name: "好吃", exact: true }).click();
    await page.getByRole("button", { name: "吃到了" }).click();
    await page.getByRole("button", { name: "15 分钟" }).click();
    await expect(page.getByRole("heading", { name: "谢谢！" })).toBeVisible();
    return name;
  };
  const first = await eat(0);
  await page.goto(room);
  await page.getByRole("button", { name: "重新来一轮" }).click();
  const second = await eat(1);
  expect(second).not.toEqual(first);
});

test("round 2: 换一批 brings the next places to the top, the votes kept; everyone ticking the same place is a match anyone can take (Steve, 2026-11-26)", async ({ browser }) => {
  const [page, friend] = await two(browser, "match");
  await start(page);
  await ready(page);
  await ready(friend);
  await expect(page.locator(".place").first()).toBeVisible();
  // The host ticks the first place, then asks for the next ones (only the host can).
  const card = (p: Page, name: string) => p.locator(".place").filter({ has: p.getByRole("heading", { name, exact: true }) });
  const first = await page.locator(".place h3").first().innerText();
  await page.locator(".place").first().locator(".approve").click();
  await expect(friend.locator(".place").first()).toBeVisible();
  await expect(friend.getByRole("button", { name: "这几家都不想去？换一批" })).toHaveCount(0);
  // (a jump down a long list: Safari's engine draws the cards on the way only then, and the button moves until it has)
  const next = page.getByRole("button", { name: "这几家都不想去？换一批" });
  await next.scrollIntoViewIfNeeded();
  await page.waitForTimeout(500);
  await next.click();
  await expect(page.locator(".place h3").first()).not.toHaveText(first);
  await expect(card(page, first).locator(".approve")).toHaveAttribute("aria-pressed", "true");
  // Both tick the new first place: a match on both phones, and the friend takes it.
  const top = await page.locator(".place h3").first().innerText();
  await expect(friend.locator(".place h3").first()).toHaveText(top);
  await page.locator(".place").first().locator(".approve").click();
  await friend.locator(".place").first().locator(".approve").click();
  await expect(page.locator(".match-line")).toHaveText(`大家都想去「${top}」！`);
  await expect(friend.locator(".match-line")).toHaveText(`大家都想去「${top}」！`);
  await expect(card(page, top)).toContainText("全员都想去");
  await friend.getByRole("button", { name: "就吃这家" }).click();
  await expect(page.getByRole("heading", { name: "今天就吃这家！" })).toBeVisible();
  await expect(page.locator(".place.win h3")).toHaveText(top);
});

test("an iPhone's first screen in round 2 has a whole place on it, its two answers too, with words as long as Google's (2026-12-21)", async ({ browser }) => {
  const page = await alone(browser, "阿真", async (p) => {
    await p.setViewportSize({ width: 390, height: 664 });
    // The demo's words are short. These are a real place's, near Metrotown.
    await p.routeWebSocket(/\/ws\?/, (ws) => {
      const server = ws.connectToServer();
      server.onMessage((m) => {
        const msg = JSON.parse(String(m));
        const c = msg.view?.cards?.find((x: { rank: number }) => x.rank === 1);
        if (c) {
          Object.assign(c.place, { name: "The Meat Up BBQ", cuisine: "hotpot", dishes: ["skewers"], price: 40, priceTo: 60, rating: 4.8, ratings: 6791, badges: undefined });
          Object.assign(c, { cuisines: ["hotpot", "chinese_bbq"], meters: 750, walkMin: 12, driveMin: 4, lastOrderAt: msg.view.now + 109 * 60_000, reasons: ["liked1", "topRated"], concerns: [], warnings: [] });
        }
        ws.send(JSON.stringify(msg));
      });
    });
    // (a real table has no line about demo data above the cards either)
    await p.addInitScript(() => addEventListener("DOMContentLoaded", () => document.head.insertAdjacentHTML("beforeend", "<style>.demo{display:none}</style>")));
    await p.reload();
    await expect(p.locator(".susan")).toBeVisible();
    await wish(p, "where", "[data-hood=gps]");
  }, HERE);
  const first = page.locator(".place").first();
  await expect(first.locator("h3")).toHaveText("The Meat Up BBQ");
  await expect(first.locator(".intro")).toHaveText("火锅、中式烧烤 · 串串 · 750 米 · 人均 $40–60 · 主打烤串");
  await expect(first.locator(".facts")).toContainText(/点到 \d{1,2}:\d\d/);
  // (The facts are one line too in an iPhone's own faces; GitHub's computers have wider ones, so only this is asked.)
  expect(await first.locator(".intro").evaluate((el) => Math.round(el.getBoundingClientRect().height / Number.parseFloat(getComputedStyle(el).lineHeight)))).toBe(1);
  await expect
    .poll(async () => {
      const yes = (await first.locator(".approve").boundingBox())!;
      return yes.y + yes.height / 2 < (await page.locator(".dock").boundingBox())!.y;
    })
    .toBe(true);
  // Opened, the line is there whole.
  await first.getByRole("button", { name: "更多" }).click();
  await expect.poll(() => first.locator(".intro").evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
});

test("round 2 shows how many want each place, and who's leading; 好了 can be taken back in both rounds (Steve, 2026-12-02)", async ({ browser }) => {
  const [page, b, room] = await two(browser, "heat");
  const c = await phone(browser, "heat-c");
  await c.goto(room);
  await sit(c);
  await expect(page.locator(".member")).toHaveCount(3);
  await start(page);
  // Round 1: done, then changed back.
  await ready(page);
  await page.getByRole("button", { name: "改一下" }).click();
  for (const p of [page, b, c]) await ready(p);
  await expect(page.locator(".place").first()).toBeVisible();
  const first = page.locator(".place").first();
  const name = await first.locator("h3").innerText();
  // One friend ticks the first place: the others see one person wants it.
  await b.locator(".place").first().locator(".approve").click();
  await expect(first.locator(".heat")).toHaveText("1 人想去");
  // A second friend too: two want it, and it leads.
  await c.locator(".place").first().locator(".approve").click();
  await expect(first.locator(".heat")).toHaveText("2 人想去");
  await expect(page.locator(".lead-chip")).toHaveText(`${name} 领先，2 人想去`);
  // The leading place opens on its own, to vote on there.
  await page.locator(".lead-chip").click();
  const sheet = page.locator(".place-sheet");
  await expect(sheet.getByRole("heading", { name })).toHaveCount(1);
  await expect(sheet.locator(".approve")).toBeVisible();
  await page.goBack();
  await expect(sheet).toHaveCount(0);
  // Round 2: done, the race to watch while waiting; then changed back.
  await ready(page);
  await expect(page.locator(".race-row").first()).toContainText(name);
  await page.getByRole("button", { name: "改一下" }).click();
  await expect(page.locator(".cards-done")).toBeVisible();
});

test("round 2's radar: the places around the start, a dot's place under it, its card to vote on (Steve, 2026-12-02)", async ({ browser }) => {
  const page = await alone(browser, "radar");
  const names = await placeNames(page);
  await page.locator("[data-view=radar]").click();
  await expect(page.locator(".radar svg[role=group]")).toBeVisible();
  await expect(page.locator(".blip.top")).toHaveCount(6);
  await expect(page.locator(".radar-picked")).toContainText(names[0]);
  // A tap picks the nearest dot (a tap at dot 3's middle, wherever the page has scrolled); so does a key on a focused one.
  const three = page.locator(".blip.top", { has: page.locator("text", { hasText: /^3$/ }) });
  await three.locator(".blip-dot").evaluate((dot) => {
    const r = dot.getBoundingClientRect();
    dot.closest("svg")!.dispatchEvent(new MouseEvent("click", { bubbles: true, clientX: r.x + r.width / 2, clientY: r.y + r.height / 2 }));
  }, undefined, { timeout: 10_000 });
  await expect(page.locator(".radar-picked")).toContainText(names[2]);
  await page.locator(".blip.top", { has: page.locator("text", { hasText: /^2$/ }) }).focus({ timeout: 10_000 });
  await page.keyboard.press("Enter");
  await expect(page.locator(".radar-picked")).toContainText(names[1]);
  // Its line opens the card, to vote on: the dot gets its check.
  await page.locator(".radar-picked").click();
  await expect(page.locator(".place-sheet .place")).toHaveCount(1);
  await page.locator(".place-sheet .approve").click();
  await expect(page.locator(".blip.selected .blip-mine")).toHaveCount(1);
  // Nothing is wider than the phone (the radar used to push the page out).
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
});

test("one by one: a card follows the finger, a flick or a pull past a third decides, less comes back; 撤销 takes the last one back, vote and all", async ({ browser }) => {
  const page = await alone(browser, "swipe");
  await listed(page);
  const ids = await page.locator(".place").evaluateAll((els) => els.map((e) => e.getAttribute("data-place")!));
  await page.locator("[data-view=swipe]").click();
  const deck = page.locator(".deck");
  const top = deck.locator(".deck-card.top");
  const now = () => top.getAttribute("data-card");
  // The next cards are there already, under the top one.
  await expect(deck.locator(".deck-card.under")).toHaveCount(2);
  await expect(top).toHaveAttribute("data-card", ids[0]);
  const drag = async (dx: number, dy: number, { hold = true, steps = 8 } = {}) => {
    await expect.poll(() => top.evaluate((el) => (el as HTMLElement).style.transform)).toBe("");
    const box = (await top.boundingBox())!;
    const [x, y] = [box.x + box.width / 2, box.y + 60];
    await page.mouse.move(x, y);
    await page.mouse.down();
    for (let i = 1; i <= steps; i++) await page.mouse.move(x + (dx * i) / steps, y + (dy * i) / steps);
    if (hold) await page.waitForTimeout(150);
    await page.mouse.up();
  };
  // A little way: it comes back. (While it's held, it's where the finger is.)
  await drag(50, 0);
  await expect.poll(() => top.evaluate((el) => (el as HTMLElement).style.transform)).toBe("");
  expect(await now()).toBe(ids[0]);
  // Past a third to the right: 想去. To the left: 跳过, which doesn't vote.
  await drag(200, 0);
  await expect(top).toHaveAttribute("data-card", ids[1]);
  await drag(-200, 0);
  await expect(top).toHaveAttribute("data-card", ids[2]);
  // 撤销 twice: back to the first, its vote gone.
  await deck.getByRole("button", { name: "撤销" }).click();
  await expect(top).toHaveAttribute("data-card", ids[1]);
  await deck.getByRole("button", { name: "撤销" }).click();
  await expect(top).toHaveAttribute("data-card", ids[0]);
  await expect(deck.getByRole("button", { name: "撤销" })).toBeDisabled();
  await expect(page.locator(".cards-done")).toHaveText("随便，帮我挑");
  // The buttons do the same, one after another without waiting for the cards to be gone.
  await deck.getByRole("button", { name: "想去", exact: true }).click();
  await deck.getByRole("button", { name: "跳过", exact: true }).click();
  await expect(top).toHaveAttribute("data-card", ids[2]);
  // Up is the one veto; a second one stays where it is.
  await drag(0, -190);
  await expect(top).toHaveAttribute("data-card", ids[3]);
  await expect(deck.getByRole("button", { name: "否决卡已用" })).toBeDisabled();
  await drag(0, -190);
  await expect.poll(() => top.evaluate((el) => (el as HTMLElement).style.transform)).toBe("");
  expect(await now()).toBe(ids[3]);
  for (const button of await deck.locator(".deck-button").all()) {
    const box = (await button.boundingBox())!;
    expect(box.width).toBeGreaterThanOrEqual(44);
    expect(box.height).toBeGreaterThanOrEqual(48);
  }
  // The list has the same votes, and leaves out nothing.
  await page.locator("[data-view=list]").click();
  await expect(page.locator(`[data-place="${ids[0]}"] .approve`)).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(`[data-place="${ids[1]}"] .approve`)).toHaveAttribute("aria-pressed", "false");
  await expect(page.locator(`[data-place="${ids[2]}"] .veto`)).toHaveAttribute("aria-pressed", "true");
  // With less motion a card never moves, and a swipe still answers.
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.locator("[data-view=swipe]").click();
  await drag(200, 0);
  await expect(top).toHaveAttribute("data-card", ids[1]);
  // To the end with the keyboard; the last words are said, and the focus is on them.
  const skip = deck.getByRole("button", { name: "跳过", exact: true });
  await skip.focus();
  for (let i = 0; i < 60 && (await skip.count()); i++) await page.keyboard.press("Enter");
  await expect(deck.getByRole("heading", { name: "刷完了" })).toBeFocused();
  await deck.getByRole("button", { name: "回到列表" }).click();
  await expect(page.locator(`[data-place="${ids[0]}"] .approve`)).toHaveAttribute("aria-pressed", "true");
});

test("a tie: the same table turns on both phones and stops at the same place, which is the result", async ({ browser }) => {
  const [page, friend] = await two(browser, "tie");
  await start(page);
  await ready(page);
  await ready(friend);
  await expect(page.locator(".place").first()).toBeVisible();
  await expect(friend.locator(".place").first()).toBeVisible();
  const names = (await page.locator(".place h3").allInnerTexts()).slice(0, 2);
  await page.locator(".place").nth(0).locator(".approve").click();
  await friend.locator(".place").nth(1).locator(".approve").click();
  await ready(page);
  await ready(friend);
  for (const p of [page, friend]) {
    await expect(p.locator(".spin-stage .susan-plate")).toHaveCount(6);
    await expect(p.locator(".spin-names li")).toHaveText(names);
  }
  for (const p of [page, friend]) await expect(p.getByRole("heading", { name: "今天就吃这家！" })).toBeVisible();
  const won = await page.locator(".place.win h3").innerText();
  expect(names).toContain(won);
  await expect(friend.locator(".place.win h3")).toHaveText(won);
});

test("the result's poster: made on the phone, to save or send, the words still there (Steve, 2026-12-02)", async ({ browser }) => {
  const page = await alone(browser, "poster");
  await page.locator(".place").first().locator(".approve").click();
  await ready(page);
  await expect(page.getByRole("heading", { name: "今天就吃这家！" })).toBeVisible();
  await expect(page.getByRole("link", { name: "导航" })).toHaveAttribute("href", /^https:\/\/www\.google\.com\/maps\/dir\/\?/);
  await page.getByRole("button", { name: "发到群里" }).click();
  const img = page.locator(".sheet.poster img.poster-img");
  await expect(img).toBeVisible();
  expect(await img.getAttribute("src")).toMatch(/^data:image\/png;base64,/);
  const size = await img.evaluate((el: HTMLImageElement) => [el.naturalWidth, el.naturalHeight]);
  expect(size).toEqual([1080, 1440]);
  await expect(page.getByRole("link", { name: "保存图片" })).toHaveAttribute("download", /^suibian-\d{4}\.png$/);
  await expect(page.getByRole("button", { name: "只发文字" })).toBeVisible();
  // The phone's back button closes it, and the page stays where it was.
  await page.goBack();
  await expect(page.locator(".sheet")).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "今天就吃这家！" })).toBeVisible();
  // Seen once, the dome doesn't come back when the page does.
  await page.reload();
  await expect(page.locator(".place.win")).toBeVisible();
  await expect(page.locator(".dome")).toHaveCount(0);
});

test("对决 for two: the best places face off; the same pick goes through, a split goes to whose turn it is; the final's winner is the result (Steve, 2026-12-02)", async ({ browser }) => {
  const [page, friend] = await two(browser, "duel");
  await start(page);
  await ready(page);
  await ready(friend);
  // Offered to both; the host starts it.
  await friend.locator(".duel-open").click();
  await expect(friend.locator(".sheet")).toContainText("等房主开打");
  await page.locator(".duel-open").click();
  await page.locator(".duel-go").click();
  for (const p of [page, friend]) {
    await expect(p.locator(".duel-stage")).toHaveText("八强 · 第 1/4 场");
    await expect(p.locator(".duel-card")).toHaveCount(2);
    await expect(p.locator(".sheet")).toHaveCount(0);
  }
  // The same pick goes through.
  const left = await page.locator(".duel-card.side-a .duel-name").innerText();
  await page.locator(".duel-card.side-a").click();
  await expect(page.locator(".duel-card.side-a")).toHaveAttribute("aria-pressed", "true");
  await friend.locator(".duel-card.side-a").click();
  await expect(page.locator(".duel-last")).toContainText(`都选了「${left}」，晋级`);
  await expect(page.locator(".duel-stage")).toHaveText("八强 · 第 2/4 场");
  // A split: whose turn it is decides.
  await page.locator(".duel-card.side-a").click();
  await friend.locator(".duel-card.side-b").click();
  await expect(page.locator(".duel-last")).toContainText("意见不一，这次听");
  await expect(page.locator(".duel-stage")).toHaveText("八强 · 第 3/4 场");
  await expect(page.locator(".duel-pair.leaving")).toHaveCount(0);
  // The host moves the rest along; the final's winner is the result.
  for (let n = 0; n < 5; n++) {
    await page.getByRole("button", { name: "不等了，下一步" }).click();
    if (n < 4) await expect(page.locator(".duel-dot.won")).toHaveCount(n + 3);
  }
  await expect(page.getByRole("heading", { name: "今天就吃这家！" })).toBeVisible();
  await expect(friend.getByRole("heading", { name: "今天就吃这家！" })).toBeVisible();
});

test("a line can name a day weeks ahead, a price and what someone doesn't eat; a day too far and a place we don't know are said", async ({ browser }) => {
  const page = await signedIn(browser, "line-days", HERE);
  // (Vancouver is UTC-7 all year; the browsers here may not have heard.)
  const on = (days: number) => new Date(Date.now() - 7 * 3600_000 + days * 24 * 3600_000);
  const zh = (d: Date) => `${d.getUTCMonth() + 1}月${d.getUTCDate()}号`;
  const line = page.locator(".say input");
  const go = page.locator(".say-go");

  // Further ahead than a table can be planned for, and somewhere that isn't here: it says so, and stays.
  await line.fill(`${zh(on(40))}晚上吃火锅`);
  await go.click();
  await expect(page.locator(".say-note")).toContainText("最远能约到");
  await line.fill("周六去Whistler吃饭");
  await go.click();
  await expect(page.locator(".say-note")).toContainText("还不认识「Whistler」");
  // Not the very area the capsule is on: where then is asked. With another area on it, that one is the answer.
  await line.fill("别去 downtown，吃火锅");
  await go.click();
  await expect(page.locator(".say-note")).toHaveText("不去市中心，那去哪个区？写进这句话，或在上面选一个");
  await expect(page).toHaveURL(/\/eat\/$/);
  await wish(page, "where", RICHMOND);
  await say(page, "别去 downtown，吃火锅");
  await expect(page.locator(".change-range")).toHaveText("列治文");
  await page.locator(".topbar .back").click();

  // Nothing in particular is an answer too, here of all places; what we can't tell about a place is said, not pretended.
  await say(page, "随便，饿了");
  await expect(page.locator(".place").first()).toBeVisible();
  await expect(couldNot(page)).toHaveCount(0);
  await page.locator(".topbar .back").click();
  await say(page, "找个安静的地方聊天");
  await expect(couldNot(page)).toHaveText("「安静」我还挑不出来，先按评分和远近排");
  await page.locator(".topbar .back").click();

  // Ten days ahead, by its date: the hours are the usual ones, and it says so.
  await say(page, `${zh(on(10))}晚上七点 列治文 日料 不吃牛肉 人均30以内`);
  await expect(page.locator(".change-when")).toContainText("19:00");
  await expect(page.locator(".change-range")).toHaveText("列治文");
  await expect(page.locator(".change-diet")).toHaveText("不吃牛肉 · $30 以内");
  await expect(page.locator(".hours-note")).toBeVisible();
  for (const door of await page.locator(".place .door").allInnerTexts()) expect(door).toBe("那时没开");
  // The picker has that day, and the days people go out for by their names.
  await page.locator(".change-when").click();
  await expect(page.locator(".whenother select").first()).toHaveValue("10");
  await expect(page.locator(".whenother select").first().locator("option")).toHaveCount(28);
  await page.locator(".sheet-close").click();
  await expect(page.locator(".sheet")).toHaveCount(0);

  // Who doesn't eat beef isn't sent to the beef noodle shop: it's further down, saying why, in either language.
  await page.locator(".topbar .back").click();
  await say(page, `${zh(on(10))}中午 市中心 台湾菜 不吃牛肉`);
  const noodles = page.locator(".place", { hasText: "台北牛肉面" });
  await expect(noodles).toContainText("有人不吃牛肉，这家的招牌菜多半离不开它");
  await page.locator(".round.lang").click();
  await expect(noodles).toContainText("Someone doesn't eat beef, and most of what this place is known for has it");
  await expect(page.locator(".change-diet")).toHaveText("No beef");
  await page.locator(".round.lang").click();

  // Decided: until that evening the home page has it to look at, not to rate.
  await page.locator(".topbar .back").click();
  await say(page, `${zh(on(10))}晚上七点 列治文 日料`);
  await page.locator(".cards-done").click();
  await expect(page.locator(".place.win")).toBeVisible({ timeout: 15_000 });
  await page.goto("/eat/");
  await expect(page.locator(".nudge")).toContainText("19:00");
  await expect(page.locator(".nudge")).toContainText("看看");
  await expect(page.locator(".nudge")).toHaveAttribute("href", /\/eat\/r\/\d{4}$/);
  await page.context().close();
});

test("a line asks for parking: the places that have it come first and say which kind, and the list says how many", async ({ browser }) => {
  const page = await signedIn(browser, "line-has", HERE);
  await say(page, "市中心 好停车的日料");
  await expect(page.locator(".has-note")).toHaveText("写明能停车的 1 家排在前面");
  const first = page.locator(".place").first();
  await expect(first.locator("h3")).toContainText("Sushi Kaze");
  await expect(first.locator(".facts .has")).toHaveText("免费停车场");
  await first.locator(".more").click();
  await expect(first.locator(".details .parking")).toHaveText("停车：免费停车场、路边收费停");
  // Asked without it, its details still say where to park; the facts don't.
  await page.locator(".topbar .back").click();
  await say(page, "市中心的日料");
  await expect(couldNot(page)).toHaveCount(0);
  const kaze = page.locator(".place", { hasText: "Sushi Kaze" });
  await expect(kaze.locator(".facts .has")).toHaveCount(0);
  await kaze.locator(".more").click();
  await expect(kaze.locator(".details .parking")).toContainText("免费停车场");
});

test("while it looks, the screen says what was understood, before the table has even answered; the list's capsules say the same", async ({ browser }) => {
  const page = await signedIn(browser, "line-sought", HERE);
  let answer = () => {};
  let held = Promise.resolve();
  const hold = () => (held = new Promise<void>((done) => (answer = done)));
  await page.route(/\/eat\/api\/rooms(\/\d{4}\/ask)?$/, async (route) => (await held, route.continue()));
  void hold();
  await page.locator(".say input").fill("周六晚上 市中心 好停车的日料 不吃牛肉");
  await page.locator(".say-go").click();
  const said = page.locator(".phase-finding .sought [data-part]");
  await expect(said).toHaveText(["日料", "市中心", /18:30$/, "能停车", "不吃牛肉"]);
  const [what, range, when, , diet] = await said.allInnerTexts();
  answer();
  for (const [part, text] of Object.entries({ what, range, when, diet })) await expect(page.locator(`.filters [data-part=${part}]`)).toHaveText(text.trim());
  // With no food in it, what the place has is what's looked for: said once.
  await page.locator(".topbar .back").click();
  void hold();
  await page.locator(".say input").fill("能带狗的");
  await page.locator(".say-go").click();
  await expect(said).toHaveText(["可以带狗的餐厅", "市中心", "现在"]);
  answer();
  await expect(page.locator(".filters")).toBeVisible();
});

test("late at night: 凌晨一点 is that night's one o'clock, in the picker too", async ({ browser }) => {
  const page = await signedIn(browser, "line-late", HERE);
  // (run between midnight and two, one o'clock is about now, or tomorrow night: then it asks for three)
  const h = new Date(Date.now() - 7 * 3600_000).getUTCHours() < 2 ? 3 : 1;
  await say(page, `凌晨${h === 3 ? "三" : "一"}点还能吃的烧烤`);
  await expect(page.locator(".change-when")).toContainText(`凌晨${h}:00`);
  await page.locator(".change-when").click();
  await expect(page.locator(".whenother select").first()).toHaveValue("0");
  await expect(page.locator(".whenother select").nth(1).locator("option:checked")).toHaveText(new RegExp(`^(次日 |凌晨)${h}:00$`));
  // Another day keeps the time of day; from now, it starts at dinner.
  await page.locator(".whenother select").first().selectOption("3");
  await expect(page.locator(".whenother select").nth(1).locator("option:checked")).toHaveText(`次日 ${h}:00`);
  await page.locator(".sheet-close").click();
  await expect(page.locator(".sheet")).toHaveCount(0);
});

test("all of it (Steve, 2026-12-22): the list says how many there are; at its end 接着找 brings what Google had more of, and then it says that's all", async ({ browser }) => {
  const page = await signedIn(browser, "dig");
  await say(page, "周六晚上列治文吃饭");
  await listed(page);
  // (demo mode: a whole city has a dozen more to find)
  const tab = page.locator("[data-view=list] small");
  const n = Number(await tab.innerText());
  // They come as you scroll, not all at once.
  expect(await page.locator(".place").count()).toBeLessThan(n);
  await toTheEnd(page);
  await expect(page.locator(".place")).toHaveCount(n);
  await expect(page.locator(".list-count")).toHaveText(new RegExp(`^已找到 ${n} 家`));
  await page.locator(".place").last().locator(".approve").click();
  await page.getByRole("button", { name: "还有更多，接着找" }).click();
  // They go on where the button was, after the ones that were there; the vote stays.
  await expect(tab).toHaveText(String(n + 12));
  await expect.poll(() => page.locator(".place").count()).toBeGreaterThan(n);
  await expect(page.locator(".vote.approve[aria-pressed=true]")).toHaveCount(1);
  await toTheEnd(page);
  await expect(page.locator(".place")).toHaveCount(n + 12);
  await expect(page.locator(".list-count")).toHaveText(new RegExp(`^共 ${n + 12} 家.*能找到的都在这了`));
  await expect(page.locator(".dig")).toHaveCount(0);
  // How many rated each is on the small cards too: that's what puts one before another.
  await expect(page.locator(".place.compact .stars small").first()).toHaveText(/^\([\d,]+\)$/);

  // Over a budget they're off the list, which says how many and lets you change it right there.
  await page.getByRole("button", { name: /^改我的忌口/ }).click();
  await page.locator("[data-budget='20']").click();
  await page.locator(".diet-done").click();
  await expect(page.locator(".sheet")).toHaveCount(0);
  await toTheEnd(page);
  await expect(page.locator(".list-count")).toContainText(/另有 \d+ 家超出预算/);
  await page.locator(".list-count .change-budget").click();
  await page.locator("[data-budget='0']").click();
  await page.locator(".diet-done").click();
  await expect(tab).toHaveText(String(n + 12));
  await toTheEnd(page);
  await expect(page.locator(".list-count")).not.toContainText("预算");
});

test("a card says what people say (Steve, 2026-12-22): a line of it folded; open, who and when, and where else to look; and the list says how it's sorted", async ({ browser }) => {
  const page = await signedIn(browser, "voices");
  await say(page, "周六晚上列治文吃饭");
  await listed(page);
  const card = page.locator(".place", { hasText: "金满楼点心" }).first();
  await expect(card.locator(".voice")).toContainText("虾饺皮薄馅大");
  // How long it's been there, for the places we know it of (since.json).
  await expect(card.locator(".badges")).toContainText("1988 年开的老店");
  await card.getByRole("button", { name: "更多" }).click();
  await expect(card.locator(".voice")).toHaveCount(0);
  await expect(card.locator(".voices h4").first()).toHaveText("Google 点评 按相关度排");
  await expect(card.locator(".said")).toHaveCount(3);
  await expect(card.locator(".said").nth(1).locator("figcaption")).toHaveText(/Maya.*4.*7\s?个月前 · Google 翻译/);
  await expect(card.locator(".said").nth(2).locator("figcaption")).toContainText(/8\s?年前/);
  const site = (id: string) => card.locator(`[data-site=${id}]`);
  await expect(site("yelp")).toHaveAttribute("href", /^https:\/\/www\.yelp\.ca\/search\?find_desc=.+&find_loc=Richmond%2C%20BC$/);
  await expect(site("xhs")).toHaveAttribute("href", /^https:\/\/www\.xiaohongshu\.com\/search_result\?keyword=/);
  for (const id of ["xhs", "yelp", "tripadvisor"]) await expect(site(id)).toHaveAttribute("rel", "noopener noreferrer");
  // What puts one before another.
  await page.getByRole("button", { name: "怎么排的？" }).click();
  await expect(page.locator(".sheet .how-list li")).toHaveCount(6);
  await expect(page.locator(".sheet .how-list")).toContainText("去的人多不多");
  await expect(page.locator(".sheet .how-list")).toContainText("老店加分");
  await page.locator(".sheet-close").click();
  await expect(page.locator(".sheet")).toHaveCount(0);
});

test("one line goes straight to the places: 附近的川菜 is Sichuan, the closed one too, saying so, with a switch for the open ones (Steve, 2026-12-21)", async ({ browser, request }) => {
  // Without a Claude key the server says it's off, but the line is read on the phone.
  const off = await request.post("/eat/api/intent", { data: { text: "周六晚上火锅" } });
  expect(off.status()).toBe(503);
  expect(await off.json()).toEqual({ error: "off" });

  const page = await signedIn(browser, "line", HERE);
  let sent = 0;
  page.on("request", (r) => { if (r.url().endsWith("/eat/api/intent")) sent++; });
  await say(page, "附近的川菜");
  expect(sent).toBe(0);
  const table = page.url();
  expect(table).toMatch(/\/eat\/r\/\d{4}$/);
  // Only Sichuan, the open one first; the closed one says so, and when it opens.
  expect(await placeNames(page)).toEqual(["示例 · 蜀香川菜", "示例 · 巴蜀印象"]);
  const [open1, shut] = [page.locator(".place").nth(0), page.locator(".place").nth(1)];
  await expect(open1.locator(".door")).toHaveCount(0);
  await expect(shut.locator(".door")).toHaveText("已关门");
  await expect(shut.locator(".facts")).toContainText(/\d{1,2}:\d\d 开/);
  await expect(shut.locator(".facts")).not.toContainText("不用等");
  await expect(page.locator(".list-count")).toHaveText("共 2 家，1 家开着，能找到的都在这了");
  // The switch takes the closed ones away, and brings them back.
  const only = page.getByRole("button", { name: "只看开着的" });
  await only.click();
  await expect(only).toHaveAttribute("aria-pressed", "true");
  expect(await placeNames(page)).toEqual(["示例 · 蜀香川菜"]);
  await only.click();
  await expect(page.locator(".place")).toHaveCount(2);
  // Everything else around is there, folded up under them.
  await expect(page.locator(".others .place")).toHaveCount(0);
  await page.getByRole("button", { name: /^看别的店（\d+ 家）$/ }).click();
  await expect(page.locator(".others .place").first()).toBeVisible();

  // Back is the line, still there to change; the next one is asked at the same table.
  await page.getByRole("button", { name: "上一步", exact: true }).click();
  await expect(page).toHaveURL(/\/eat\/$/);
  await expect(page.locator(".say input")).toHaveValue("附近的川菜");
  await expect(page.locator(".susan-plate.on .plate")).toHaveAttribute("aria-label", "川菜");
  expect(await page.evaluate(() => scrollY)).toBe(0);
  await say(page, "周六晚上在richmond跟朋友吃自助烤肉");
  expect(page.url()).toBe(table);
  // In Richmond, on Saturday: all-you-can-eat Korean BBQ and nothing else.
  await expect(page.locator(".filters")).toContainText("自助烤肉");
  await expect(page.locator(".change-range")).toHaveText("列治文");
  await expect(page.locator(".change-when")).toHaveText(/^\S{2,4} 18:30$/); // 周六, or what that Saturday is known as
  expect(await placeNames(page)).toEqual(["示例 · Gogi House Korean BBQ"]);
  await expect(page.locator("[data-sort]")).toHaveCount(0);

  // A line is about itself: the next one is for now again, and what it finds is all closed.
  await page.getByRole("button", { name: "上一步", exact: true }).click();
  await say(page, "马来菜");
  await expect(page.locator(".change-when")).toHaveText("现在");
  await expect(page.locator(".outlook")).toContainText("马来菜这会儿都关门了");
  await expect(page.locator(".place .door")).toHaveText(["已关门", "已关门"]);
  // What else is open is one tap away, and so is another time: the same places, open then.
  await page.getByRole("button", { name: /^看别的开着的/ }).click();
  await expect(page.locator(".outlook")).toContainText("马来菜没有开着的");
  await expect(page.locator(".others .place").first()).toBeVisible();
  await page.getByRole("button", { name: /^看关着的/ }).click();
  await page.getByRole("button", { name: /^改成/ }).click();
  await expect(page.locator(".outlook")).toHaveCount(0);
  await expect(page.locator(".change-when")).toHaveText(/ (12:00|18:30)$/);
  await expect(page.locator(".place .door")).toHaveCount(0);
  expect((await placeNames(page)).sort()).toEqual(["示例 · Kopitiam Penang", "示例 · Laksa King"]);

  // A friend whose phone is in English reads what it is in English, not the line's own words.
  await expect(page.locator(".filters")).toContainText("马来菜");
  const friend = await phone(browser, "Sam", { locale: "en-US" });
  await friend.goto(page.url());
  await friend.locator(".diet-none").click();
  await expect(friend.locator(".filters")).toContainText("Malaysian");
  await expect(friend.locator(".filters")).not.toContainText("马来菜");
});

test("the first place's two answers show without scrolling, on the smallest iPhone too, in both languages", async ({ browser }) => {
  for (const viewport of [{ width: 375, height: 553 }, { width: 390, height: 664 }]) for (const [locale, line] of [["zh-CN", "列治文的火锅"], ["en-US", "hot pot in richmond"]]) {
    const page = await signedIn(browser, `small-${viewport.width}-${locale}`, { viewport, locale });
    await say(page, line);
    // (the line that says these are made-up places is only on a test server)
    await page.addStyleTag({ content: ".demo { display: none !important; }" });
    // (all of the button with an iPhone's own letters; GitHub's computers have wider ones, so its middle is what's asked)
    const box = async (s: string) => (await page.locator(s).first().boundingBox())!;
    await expect
      .poll(async () => {
        const [yes, dock] = [await box(".place .approve"), await box(".dock")];
        return Math.round(yes.y + yes.height / 2 - dock.y);
      }, { message: `${viewport.width}x${viewport.height} ${locale}: how far under the button` })
      .toBeLessThan(0);
    await page.context().close();
  }
});

test("one by one on a small iPhone: the card says what it is and when it's open, all of it above its edge (2026-12-23)", async ({ browser }) => {
  for (const viewport of [{ width: 375, height: 553 }, { width: 390, height: 664 }]) {
    const page = await signedIn(browser, `deck-${viewport.width}`, { viewport });
    await say(page, "列治文的火锅");
    await page.addStyleTag({ content: ".demo { display: none !important; }" });
    await page.locator("[data-view=swipe]").click();
    const card = page.locator(".deck-card.top");
    await expect(card.locator("h3")).toBeVisible();
    const box = async (s: string) => (await card.locator(s).first().boundingBox())!;
    await expect
      .poll(async () => {
        const [facts, all] = [await box(".facts"), await box(".place")];
        return Math.round(facts.y + facts.height - (all.y + all.height));
      }, { message: `${viewport.width}x${viewport.height}: how far under the card's edge` })
      .toBeLessThan(0);
    await page.context().close();
  }
});

test("a dish picked at home and nobody to wait for: straight to its restaurants; one that's closed can still be the one, and the result says when it opens", async ({ browser }) => {
  const page = await signedIn(browser, "direct", HERE);
  await wish(page, "where", "[data-hood=gps]");
  await say(page, "川菜");
  await page.getByRole("button", { name: "上一步", exact: true }).click();
  // (川菜 is on the table and picked now.)
  await page.getByRole("button", { name: "直接看店" }).click();
  await expect(page.locator(".place h3")).toHaveText(["示例 · 蜀香川菜", "示例 · 巴蜀印象"]);
  await page.locator(".place").nth(1).locator(".approve").click();
  await ready(page);
  await expect(page.getByRole("heading", { name: "想吃这家，等它开门" })).toBeVisible();
  await expect(page.locator(".won-shut")).toHaveText(/^现在关门了，.*\d{1,2}:\d\d 开。$/);
  await expect(page.locator(".place.win .door")).toHaveText("已关门");
  await expect(page.getByRole("link", { name: "加到日历" })).toBeVisible();
});

test("a line read by the AI, and by the phone when that can't answer", async ({ browser }) => {
  const page = await signedIn(browser, "say");
  await page.route("**/eat/api/me", async (route) => {
    const res = await route.fetch();
    await route.fulfill({ response: res, json: { ...(await res.json()), ai: true } });
  });
  // With a key (stood in for here: none in tests), the line comes back as choices; the food in its own words is read here.
  let asked = "";
  await page.route("**/eat/api/intent", async (route) => {
    asked = (route.request().postDataJSON() as { text: string }).text;
    await route.fulfill({ json: { intent: { occasion: "friends", day: 1, minutes: 19 * 60, hood: "Richmond", likes: ["hotpot"] } } });
  });
  await page.goto("/eat/");
  await expect(page.locator(".account")).toContainText("你好");
  await say(page, "明天晚上七点和朋友去列治文吃火锅");
  expect(asked).toBe("明天晚上七点和朋友去列治文吃火锅");
  await expect(page.locator(".change-wish")).toHaveText("火锅");
  await expect(page.locator(".change-range")).toHaveText("列治文");
  await expect(page.locator(".change-when")).toHaveText("明天 19:00");
  await page.unroute("**/eat/api/intent");
  for (const status of [503, 0, 200]) {
    await page.getByRole("button", { name: "上一步", exact: true }).click();
    await page.route("**/eat/api/intent", async (route) => {
      if (status === 0) await route.abort();
      else await route.fulfill({ status, json: status === 200 ? { intent: "not an intent" } : { error: "quota" } });
    });
    await say(page, "明天中午和同事吃火锅");
    await expect(page.locator(".change-when")).toHaveText("明天 12:00");
    await expect(page.locator(".change-wish")).toHaveText("火锅");
    await page.unroute("**/eat/api/intent");
  }
  // Nothing in it to go by: it says so, and stays.
  await page.getByRole("button", { name: "上一步", exact: true }).click();
  await page.locator(".say input").fill("嗯");
  await page.getByRole("button", { name: "找店" }).click();
  await expect(page.locator(".say-note")).toHaveText("没听出想吃什么、在哪吃或什么时候，换个说法试试");
  await expect(page).toHaveURL(/\/eat\/$/);
});

test("a meal for a ticket in 约时间: the table goes on it, friends come in from it by the name they have there, and the result leads back", async ({ browser }) => {
  // (约时间 is another Worker: here its server is stood in for. What a phone keeps of a ticket: tools/when/src/ticket.ts.)
  const ticket = "abcdefgh";
  const key = "k".repeat(43);
  const withTicket = async (name: string, mine = "") => {
    const page = await phone(browser, name);
    await page.addInitScript(([code, key, name]) => {
      localStorage.setItem("when.recent", JSON.stringify([{ code, title: "周五火锅" }]));
      localStorage.setItem("when.name", name);
      if (key) localStorage.setItem(`when.k.${code}`, key);
    }, [ticket, mine, name] as const);
    return page;
  };
  const host = await withTicket("小美", key);
  const told: { key?: string; body: unknown }[] = [];
  let heard = false;
  await host.route(`**/when/api/e/${ticket}/host`, (route) => {
    told.push({ key: route.request().headers()["x-when-key"], body: route.request().postDataJSON() });
    return heard ? route.fulfill({ json: {} }) : route.abort();
  });
  const day = new Date(Date.now() + 41 * 3600_000 - 7 * 3600_000).toISOString().slice(0, 10);
  const link = `/eat/?from=when&date=${day}&time=18%3A30&occasion=friends&ticket=${ticket}`;
  const forTheMeal = async () => {
    await expect(host.locator(".tagline")).toContainText("给「周五火锅」选餐厅。");
    await expect(host.locator(".wish[data-say=when]")).toContainText("18:30");
    await expect(host.locator(".wish[data-say=occasion]")).toContainText("朋友聚会");
  };
  await host.goto(link);
  await forTheMeal();
  // Opening a table may ask to sign in first (few a day are free): whoever comes back from there comes back to this meal.
  await host.route("**/eat/auth/google?*", (route) => route.fulfill({ contentType: "text/html", body: ELSEWHERE }));
  await host.getByRole("button", { name: "登录，记住我的忌口" }).click();
  await host.getByRole("button", { name: "用 Google 登录" }).click();
  await expect(host.getByRole("heading", { name: "elsewhere" })).toBeVisible();
  const { next } = await host.evaluate(() => JSON.parse(localStorage.getItem("changle.google")!) as { next: string });
  expect(next).toBe(link);
  expect((await host.request.post("/eat/api/test/login", { data: { sub: `ticket-${Date.now()}`, name: "小美" } })).ok()).toBeTruthy();
  await host.goto(next);
  await forTheMeal();
  await host.locator(".start").click();
  await expect(host).toHaveURL(new RegExp(`/eat/r/\\d{4}\\?ticket=${ticket}$`));
  const table = new URL(host.url()).pathname.slice(-4);
  const info = async () => (await (await host.request.get(`/eat/api/rooms/${table}`)).json()) as { born: number; phase: string; winner?: string };
  const { born } = await info();
  expect(born).toBeGreaterThan(Date.now() - 60_000);
  await expect.poll(() => told.length).toBe(1);
  expect(told[0]).toEqual({ key, body: { do: "edit", spot: { table, born } } });
  // The ticket didn't hear it: nothing is claimed.
  await host.locator(".diet-none").click();
  await expect(host.locator(".ask h2")).toHaveText("叫朋友来坐");
  await expect(host.locator(".ask p")).toHaveText("让他们扫桌上的码，或者把链接发到群里");
  heard = true;
  await host.reload();
  await expect(host.locator(".ask p")).toHaveText("「周五火锅」的票上能点进来了，也可以扫桌上的码");
  expect(told).toHaveLength(2);

  // A friend taps the ticket: at the table under the name they have there, with one question left.
  const friend = await withTicket("老王");
  let asked = false;
  await friend.route(`**/when/api/e/${ticket}/host`, (route) => ((asked = true), route.abort()));
  await friend.goto(`/eat/r/${table}?from=when&ticket=${ticket}`);
  await expect(friend.locator(".diet-none")).toBeVisible();
  await expect(friend.locator(".name-input")).toHaveCount(0);
  await friend.locator(".diet-none").click();
  await expect(host.locator(".member", { hasText: "老王" })).toHaveCount(1);
  await start(host);
  for (const page of [host, friend]) await ready(page);
  await host.locator(".place").first().locator(".approve").click();
  for (const page of [host, friend]) await ready(page);
  for (const page of [host, friend]) {
    await expect(page.locator(".nudge")).toHaveText("「周五火锅」的票上已经写好了看票 ›", { timeout: 30_000 });
    await expect(page.locator(".nudge")).toHaveAttribute("href", `/when/${ticket}`);
  }
  // What the ticket is told when it asks; and it isn't written to again (its host may have changed the place there).
  const chose = await info();
  expect(chose).toMatchObject({ phase: "result", born, winner: (await host.locator(".place.win h3").innerText()).replace(/\s+/g, " ") });
  await host.reload();
  await expect(host.locator(".nudge")).toBeVisible();
  expect(told).toHaveLength(2);
  // The home page has the same meal still, whichever way back to it; for another day it's the ordinary one again.
  await host.goto("/eat/");
  await forTheMeal();
  await host.locator(".wish[data-say=when]").click();
  await host.locator(".sheet").getByRole("button", { name: /^现在/ }).click();
  await expect(host.locator(".tagline")).not.toContainText("周五火锅");
  expect(asked, "only its host's phone writes on a ticket").toBe(false);
});
