import { expect, test, type APIRequestContext, type Page } from "@playwright/test";
import type { HomePage, Made, OfferPage, ShopPage, TopPage } from "../../src/api.ts";
import { SESSION } from "../accounts.ts";
import { JPEG_BASE64 } from "../photo.ts";
import { as, DAY, fits, ORDER_URL, phone, putAway, start, still, word } from "./help.ts";

test.afterEach(putAway);

// The front of 为你推荐 (热门 15, src/engine/top.ts): what merchants put there, and what came of it; the best sellers with
// their medals; the example shops' goods marked as what they are. The rules themselves: tests/top.test.ts. Made-up data only.

const NET = { "cf-connecting-ip": "198.51.100.115" };
/** A phone of somebody's, and not a script's: what it sees and opens is counted (src/client/track.ts, and the Worker turns test browsers away by name). */
const SOMEBODY = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1";
const human = () => Object.defineProperty(navigator, "webdriver", { get: () => false });
/** What it saw so far, sent now: as it is when a page is left (Playwright loses what a page sends on its way out). */
const tell = (page: Page) => page.evaluate(() => window.dispatchEvent(new PageTransitionEvent("pagehide")));
const tiny = Buffer.from(JPEG_BASE64, "base64");

/** A shop with a group buy open for days, its goods pictured; `own`: they're the shop's own goods, to order any day. */
async function pictured(request: APIRequestContext, goods: string[], more: Record<string, unknown> = {}, own = false): Promise<{ slug: string; id: string }> {
  const slug = `top-${word()}`;
  const shop = await request.post("/tuan/api/admin/shops", { headers: as(SESSION.owner), data: { slug, name: `云朵烘焙 ${slug.slice(4)}`, kind: "bakery", contact: "微信 top-test", pay: "e-Transfer: pay@example.com", members: ["leader@example.com"], ...more } });
  expect(shop.status(), await shop.text()).toBe(200);
  const file = (name: string) => ({ name, mimeType: "image/jpeg", buffer: tiny });
  const sent = await request.post(`/tuan/api/my/shops/${slug}/photos`, { headers: as(SESSION.leader), multipart: { large: file("large"), small: file("small") } });
  expect(sent.ok(), await sent.text()).toBe(true);
  const { id: photo } = (await sent.json()) as Made;
  const doc = { title: `周末烘焙 ${slug.slice(4)}`, closesAt: Date.now() + 5 * DAY, items: goods.map((name, at) => ({ name, price: 900 + at * 100, unit: "each", photo })), points: [{ name: "本拿比", address: "", hours: "" }], rules: [] };
  const offer = await request.post(`/tuan/api/my/shops/${slug}/${own ? "store" : "offers"}`, { headers: as(SESSION.leader), data: own ? {} : doc });
  expect(offer.ok(), await offer.text()).toBe(true);
  const { id } = (await offer.json()) as Made;
  if (own) expect((await request.post(`/tuan/api/my/offers/${id}/doc`, { headers: as(SESSION.leader), data: { ...doc, open: true } })).ok()).toBe(true);
  return { slug, id };
}
/** Home's data as this test would have it (it comes inside the page: this one is sent without, so it asks for it). */
async function homeWith(page: Page, change: (home: HomePage) => void): Promise<void> {
  await page.route(/\/tuan\/$/, async (route) => {
    const sent = await route.fetch();
    await route.fulfill({ response: sent, body: (await sent.text()).replace('id="boot"', 'id="no-boot"') });
  });
  await page.route("**/tuan/api/home", async (route) => {
    const home = (await (await route.fetch()).json()) as HomePage;
    change(home);
    await route.fulfill({ json: home });
  });
}
const tileOf = (page: Page, slug: string) => page.locator(`.goods-picks [data-top^="${slug} "]`);

test("a merchant puts a good at the front of 为你推荐, sees what came of it, and takes it down again", async ({ browser, request }) => {
  const { slug, id } = await pictured(request, ["牛奶吐司", "可颂"]);
  const mine = await phone(browser, { session: SESSION.leader });
  await mine.goto(`/tuan/my/goods?shop=${slug}`);
  await mine.locator('[data-way="top"]').click();
  await expect(mine).toHaveURL(`/tuan/my/s/${slug}/top`);
  await expect(mine.getByRole("heading", { level: 1 })).toHaveText("推广商品");
  // (what it's to cost later is said beside that it's free)
  await expect(mine.locator(".hero")).toContainText("现在免费。以后打算收 $4.99 一天，$28.99 一周，$99 一个月，开始前会先告诉你。");
  // (one button, and it says what's still to do)
  const go = mine.locator(".dock .btn");
  await expect(go).toHaveText("先选一样商品");
  await expect(go).toBeDisabled();
  await expect(mine.locator(".slot-day").first()).toBeDisabled();
  await mine.locator(".up-good", { hasText: "牛奶吐司" }).click();
  await expect(go).toHaveText("再选日子");
  await fits(mine, "推上首页");
  await mine.locator(".slot-day", { hasText: "今天" }).click();
  await mine.locator(".slot-day", { hasText: "明天" }).click();
  await expect(go).toHaveText("免费放 2 天");
  await go.click();
  await expect(mine.locator(".toast")).toContainText("放好了，一共 2 天");
  const one = mine.locator(".up-one", { hasText: "牛奶吐司" });
  await expect(one).toContainText("今天");
  await expect(one).toContainText("看到 0 次 · 点开 0 次 · 卖了 0 单");
  // (the same good can't have a day twice)
  await mine.locator(".up-good", { hasText: "牛奶吐司" }).click();
  await expect(mine.locator(".slot-day", { hasText: "今天" })).toContainText("已经在了");
  await expect(mine.locator(".slot-day", { hasText: "今天" })).toBeDisabled();

  // on home, marked as what it is; looked at, opened, and bought
  const buyer = await phone(browser, { extraHTTPHeaders: NET, userAgent: SOMEBODY });
  await buyer.addInitScript(human);
  await buyer.goto("/tuan/");
  const tile = tileOf(buyer, slug);
  await expect(tile).toContainText("推广");
  await expect(tile).toContainText("$9.00");
  await tile.scrollIntoViewIfNeeded();
  await still(buyer);
  await fits(buyer, "home with a promoted good");
  await buyer.waitForTimeout(1300); // seen once it has been looked at for a second (Top.tsx SEEN_MS)
  await tile.locator("a.good").click();
  await expect(buyer).toHaveURL(new RegExp(`/tuan/t/${id}/`));
  await tell(buyer);
  await buyer.locator(".dock .btn").last().click();
  await buyer.goto(`/tuan/t/${id}?go=checkout`);
  await expect(buyer.locator("form.page")).toBeVisible();
  await buyer.fill('input[name="name"]', "林小姐");
  await buyer.fill('input[name="phone"]', "604 555 0142");
  await buyer.locator('form.page button[type="submit"]').click();
  await expect(buyer).toHaveURL(ORDER_URL);
  await expect(async () => {
    await mine.reload();
    await expect(one).toContainText("看到 1 次 · 点开 1 次 · 卖了 1 单", { timeout: 1500 });
  }).toPass({ timeout: 20_000 });

  // 今天 says so (T183): how it's doing so far, how long it's there, and a tap from the page it's on
  await mine.goto(`/tuan/my?shop=${slug}`);
  const row = mine.locator('[aria-labelledby="wb-promo"]').getByRole("link", { name: /牛奶吐司/ });
  await expect(row).toContainText("今天到现在 · 首页第一排");
  await expect(row).toContainText("看到 1 · 点开 1 · 1 单");
  await expect(row).toContainText(/放到 \d+月\d+日/);
  await still(mine);
  await fits(mine, "今天, with what came of promoting");
  await row.click();
  await expect(mine).toHaveURL(`/tuan/my/s/${slug}/top`);

  // taken down: asked once, and gone from home
  await one.getByRole("button", { name: "拿下来" }).click();
  await one.getByRole("button", { name: "先留着" }).click();
  await one.getByRole("button", { name: "拿下来" }).click();
  await one.getByRole("button", { name: "确定拿下来" }).click();
  await expect(mine.locator(".toast")).toContainText("拿下来了");
  await expect(one).toHaveCount(0);
  await buyer.goto("/tuan/");
  await expect(buyer.locator(".home-block").first()).toBeVisible();
  await expect(tileOf(buyer, slug)).toHaveCount(0);

  // nothing of it there now: 今天 says there's room, until it's told not now
  await mine.goto(`/tuan/my?shop=${slug}`);
  const room = mine.locator(".panel", { hasText: "让更多人看到你的商品" });
  await expect(room).toContainText(/首页第一排今天还有 \d+ 个推广位/);
  await expect(room.getByRole("link", { name: "放一样" })).toHaveAttribute("href", `/tuan/my/s/${slug}/top`);
  await room.getByRole("button", { name: "先不用" }).click();
  await expect(room).toHaveCount(0);
  const asked = mine.waitForResponse(/\/promoted$/);
  await mine.reload();
  await asked;
  await still(mine);
  await expect(room).toHaveCount(0);
});

for (const [lang, width] of [["zh-CN", 320], ["zh-CN", 393], ["en-CA", 393], ["en-CA", 1280]] as const)
  test(`the best sellers lead with their medals, then the promoted, then the rest, in ${lang} at ${width}`, async ({ browser, request }) => {
    const zh = lang === "zh-CN";
    const { slug } = await pictured(request, ["牛奶吐司", "可颂四只装", "抹茶红豆麻薯包", "巴斯克芝士蛋糕"]);
    const farm = await pictured(request, ["菠菜"], { kind: "farm" });
    const page = await phone(browser, { viewport: { width, height: 800 }, locale: lang });
    const { name, goods } = (await (await request.get(`/tuan/api/my/shops/${slug}/top`, { headers: as(SESSION.leader) })).json()) as TopPage;
    const tile = (good: (typeof goods)[number]) => ({ ...good, store: false, shop: { slug, name, kind: "bakery" as const } });
    await homeWith(page, (home) => {
      // (what other tests left there stays out of the picture)
      home.shops = home.shops.filter((shop) => shop.slug === slug || shop.slug === farm.slug);
      home.offers = home.sales = [];
      home.all = { goods: [], total: 0, kinds: ["bakery", "farm"] };
      // (one of the best sellers is among the shops' goods as well: it's said once)
      home.goods = [goods[0], { ...goods[0], id: "zzzzzz", name: "蝴蝶酥" }].map((good) => ({ ...good, shop: { slug, name } }));
      home.top = { best: goods.slice(0, 3).map((good, at) => ({ ...tile(good), buyers: 12 - at * 3 })), picks: goods.slice(3).map(tile) };
    });
    await page.goto("/tuan/");
    const row = page.locator(".goods-picks > li");
    // (three, one, one, and the last that leads a merchant there)
    await expect(row).toHaveCount(6);
    await expect(page.locator(".home-block").first().getByRole("heading")).toHaveText(zh ? "为你推荐" : "For you");
    await expect(row.nth(0)).toContainText(zh ? "12 人买过" : "12 bought");
    await expect(row.nth(2)).toContainText(zh ? "6 人买过" : "6 bought");
    await expect(row.nth(1).locator(".medal-place")).toContainText(zh ? "卖得第 2 好" : "No. 2 best seller");
    await expect(row.nth(3).locator(".good-aside")).toHaveText(zh ? "推广" : "Promoted");
    await expect(row.nth(3).locator(".medal-place")).toHaveCount(0);
    await expect(row.nth(4)).toContainText("蝴蝶酥");
    await expect(row.nth(4).locator(".good-tag-said, .good-aside")).toHaveCount(0);
    await expect(row.nth(5).getByRole("link", { name: zh ? "放你的商品" : "Put yours here" })).toHaveAttribute("href", "/tuan/sell");
    await still(page);
    await fits(page, `home's first row at ${width}`);
    // (a kind picked under it leaves it as it is)
    await page.locator(".cat[data-kind]").first().click();
    await expect(row).toHaveCount(6);
  });

test("an example shop's goods say they are, and count for nobody", async ({ browser, request }) => {
  const { slug } = await pictured(request, ["牛奶吐司", "可颂"], { demo: true }, true);
  const page = await phone(browser, { userAgent: SOMEBODY });
  const sent: string[] = [];
  await page.addInitScript(human);
  page.on("request", (one) => void (one.url().endsWith("/tuan/api/e") && sent.push(one.postData() ?? "")));
  const { shop, store } = (await (await request.get(`/tuan/api/shops/${slug}`)).json()) as ShopPage;
  await homeWith(page, (home) => {
    home.top = { best: [], picks: [] };
    home.shops = home.shops.filter((one) => one.slug === slug);
    home.sales = [];
    home.all = { goods: [], total: 0, kinds: ["bakery", "farm"] };
    home.goods = store!.goods.map((good) => ({ ...good, offerId: store!.id, shop: { slug, name: shop.name } }));
  });
  await page.goto("/tuan/");
  const tiles = page.locator(".goods-picks > li");
  await expect(tiles).toHaveCount(3);
  // (beside its shop's name: on the picture, what's off it lay over it)
  await expect(tiles.first().locator(".good-shop .good-aside")).toHaveText("示例");
  await expect(page.locator(".goods-picks")).not.toContainText("推广");
  await expect(page.locator(".medal-place")).toHaveCount(0);
  await fits(page, "home with the examples in its first row");
  await tiles.first().scrollIntoViewIfNeeded();
  await page.waitForTimeout(1300);
  await tiles.first().locator("a.good").click();
  await expect(page).toHaveURL(/\/tuan\/t\//);
  await tell(page);
  await expect.poll(() => sent.length).toBeGreaterThan(0);
  expect(sent.join("")).not.toContain("topsee");
  expect(sent.join("")).not.toContain("topopen");
});

test("a shop that can't is told why, and a shop with no pictures what to do first", async ({ browser, request }) => {
  const { slug } = await pictured(request, ["牛奶吐司"]);
  expect((await request.post(`/tuan/api/my/shops/${slug}`, { headers: as(SESSION.leader), data: { changed: ["listed"], listed: false } })).ok()).toBe(true);
  const page = await phone(browser, { session: SESSION.leader });
  await page.goto(`/tuan/my/s/${slug}/top`);
  await expect(page.getByText("你的店现在没有公开展示，先打开它。")).toBeVisible();
  await expect(page.locator(".dock")).toHaveCount(0);
  // (tests/sample.ts: goods in words alone)
  const words = await start(request);
  await page.goto(`/tuan/my/s/${words.slug}/top`);
  await expect(page.locator(".panel")).toContainText("先加一张照片");
  await expect(page.locator(".panel").getByRole("link", { name: "去加照片" })).toHaveAttribute("href", `/tuan/my/goods?shop=${words.slug}&open=pictures`);
  await fits(page, "推上首页, nothing to put there");
});

test("looking round an example shop, promoting a good can be tried, and nothing is sent", async ({ browser, request }) => {
  const { slug } = await pictured(request, ["牛奶吐司", "可颂", "曲奇"], { demo: true }, true);
  const page = await phone(browser, { extraHTTPHeaders: NET });
  const sent: string[] = [];
  page.on("request", (one) => one.method() === "POST" && /\/tuan\/api\/my\//.test(one.url()) && sent.push(one.url()));
  await page.goto(`/tuan/my/goods?look=${slug}`);
  await page.locator('[data-way="top"]').click();
  await expect(page).toHaveURL(`/tuan/my/s/${slug}/top`);
  await expect(page.getByText("示例店：随便点，只在你这里变")).toBeVisible();
  await expect(page.locator(".up-one")).toHaveCount(2);
  await expect(page.locator(".up-one").first()).toContainText("看到 214 次 · 点开 31 次 · 卖了 5 单");
  await page.getByRole("button", { name: "放在类似商品下" }).click();
  await expect(page.locator(".hero")).toContainText("现在免费。以后打算收 $1.99 一天，$11.99 一周，$39 一个月，开始前会先告诉你。");
  await expect(page.locator(".up-one").first()).toContainText("看到 96 次 · 点开 18 次 · 卖了 3 单");
  await page.locator(".up-good", { hasText: "曲奇" }).click();
  await page.locator(".slot-day", { hasText: "今天" }).click();
  await fits(page, "推广商品 at an example shop");
  await page.locator(".dock .btn").click();
  await expect(page.locator(".toast")).toContainText("放好了，一共 1 天");
  const one = page.locator(".up-one", { hasText: "曲奇" });
  await expect(one).toContainText("今天");
  await one.getByRole("button", { name: "拿下来" }).click();
  await one.getByRole("button", { name: "确定拿下来" }).click();
  await expect(one).toHaveCount(0);
  // 今天 has yesterday's numbers of them, made up and saying so; one that has ended goes up again from there, chosen already
  await page.goto("/tuan/my");
  const news = page.locator('[aria-labelledby="wb-promo"]');
  await expect(news).toContainText("示例店的，数字是编的，给你看看样子。");
  await expect(news.getByRole("link", { name: /牛奶吐司/ })).toContainText("看到 214 · 点开 31 · 5 单");
  await news.getByRole("link", { name: /可颂/ }).click();
  await expect(page).toHaveURL(new RegExp(`/tuan/my/s/${slug}/top\\?at=near&good=`));
  await expect(page.locator(".up-good", { hasText: "可颂" })).toHaveAttribute("aria-pressed", "true");
  expect(sent).toEqual([]);
});

test("the site's owner sees what shops promote, in either place, and takes one down (T179)", async ({ browser, request }) => {
  const { slug, id } = await pictured(request, ["牛奶吐司", "可颂"]);
  const { offer, items } = (await (await request.get(`/tuan/api/offers/${id}`)).json()) as OfferPage;
  expect(offer.id).toBe(id);
  const [toast, croissant] = items;
  const [today, tomorrow] = [0, 1].map((n) => new Date(Date.now() - 7 * 3_600_000 + n * DAY).toISOString().slice(0, 10));
  for (const [at, item, days] of [["home", toast, [tomorrow]], ["near", croissant, [today, tomorrow]]] as const)
    expect((await request.post(`/tuan/api/my/shops/${slug}/top?at=${at}`, { headers: as(SESSION.leader), data: { offerId: id, itemId: item.id, days } })).ok()).toBe(true);
  const page = await phone(browser, { session: SESSION.owner, viewport: { width: 320, height: 700 } });
  await page.goto("/tuan/my/owner");
  const panel = page.locator('section[aria-labelledby="ads-title"]');
  await expect(panel).toContainText("现在都免费");
  // (other tests' may stand here too: all of them)
  const more = panel.getByRole("button", { name: /^看全部/ });
  if (await more.count()) await more.click();
  const mine = (name: string) => panel.locator(".up-one", { hasText: slug.slice(4) }).filter({ hasText: name });
  await expect(mine("可颂")).toContainText("类似商品下 · 还有 2 天");
  await expect(mine("牛奶吐司")).toContainText(/首页 · \d+月\d+日起 1 天/);
  await expect(mine("可颂")).toContainText("看到 0 次 · 点开 0 次 · 卖了 0 单");
  await fits(page, "站长, what's promoted");
  await mine("可颂").getByRole("button", { name: "拿下来" }).click();
  await mine("可颂").getByRole("button", { name: "先留着" }).click();
  await mine("可颂").getByRole("button", { name: "拿下来" }).click();
  await mine("可颂").getByRole("button", { name: "确定拿下来" }).click();
  await expect(mine("可颂")).toHaveCount(0);
  await expect(mine("牛奶吐司")).toHaveCount(1);
  const theirs = (await (await request.get(`/tuan/api/my/shops/${slug}/top?at=near`, { headers: as(SESSION.leader) })).json()) as TopPage;
  expect(theirs.up).toEqual([]);
});
