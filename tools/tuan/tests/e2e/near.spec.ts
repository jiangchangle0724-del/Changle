import AxeBuilder from "@axe-core/playwright";
import { expect, test, type APIRequestContext, type Page } from "@playwright/test";
import type { Made, MyOfferDoc } from "../../src/api.ts";
import { SESSION } from "../accounts.ts";
import { JPEG_BASE64 } from "../photo.ts";
import { as, DAY, fits, offerOf, ORDER_URL, phone, putAway, still, typeWho, word } from "./help.ts";

test.afterEach(putAway);

// 类似商品 · 为你推荐 (T175): six of other shops' goods under a good, four of them promoted and marked; what a merchant promotes
// there, and what came of it. What's like what: tests/near.test.ts. Made-up shops; only these sell dog food.

const NET = { "cf-connecting-ip": "198.51.100.101" };
/** A phone of somebody's, and not a script's: what it sees and opens is counted (src/client/track.ts). */
const SOMEBODY = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1";
const human = () => Object.defineProperty(navigator, "webdriver", { get: () => false });
const tell = (page: Page) => page.evaluate(() => window.dispatchEvent(new PageTransitionEvent("pagehide")));

/** A shop whose own goods these are, each with a picture, to order any day. */
async function selling(request: APIRequestContext, goods: string[], { demo = false } = {}): Promise<{ slug: string; name: string; id: string }> {
  const slug = `near-${word()}`;
  const name = `毛孩子的店 ${slug.slice(5)}`;
  const headers = as(SESSION.leader);
  const shop = await request.post("/tuan/api/admin/shops", { headers: as(SESSION.owner), data: { slug, name, kind: "handmade", contact: "微信 near-test", pay: "现金", members: ["leader@example.com"], ...(demo ? { demo } : {}) } });
  expect(shop.status(), await shop.text()).toBe(200);
  const file = { name: "a.jpg", mimeType: "image/jpeg", buffer: Buffer.from(JPEG_BASE64, "base64") };
  const { id: photo } = (await (await request.post(`/tuan/api/my/shops/${slug}/photos`, { headers, multipart: { large: file, small: file } })).json()) as Made;
  const { id } = (await (await request.post(`/tuan/api/my/shops/${slug}/store`, { headers, data: {} })).json()) as Made;
  const { offer } = (await (await request.get(`/tuan/api/my/offers/${id}/doc`, { headers })).json()) as MyOfferDoc;
  const items = goods.map((one, at) => ({ name: one, price: 1200 + at * 300, unit: "each", photo }));
  const saved = await request.post(`/tuan/api/my/offers/${id}/doc`, { headers, data: { title: offer.title, closesAt: Date.now() + DAY, items, points: [{ name: "本拿比", address: "天车站旁" }], open: true } });
  expect(saved.ok(), await saved.text()).toBe(true);
  return { slug, name, id };
}
async function promote(request: APIRequestContext, shop: { slug: string; id: string }, name: string): Promise<void> {
  const day = new Date(Date.now() - 7 * 3_600_000).toISOString().slice(0, 10);
  const item = (await offerOf(request, shop.id)).items.find((one) => one.name === name)!;
  const put = await request.post(`/tuan/api/my/shops/${shop.slug}/top?at=near`, { headers: as(SESSION.leader), data: { offerId: shop.id, itemId: item.id, days: [day] } });
  expect(put.ok(), await put.text()).toBe(true);
}
const goodUrl = async (request: APIRequestContext, shop: { id: string }, name: string) => `/tuan/t/${shop.id}/${(await offerOf(request, shop.id)).items.find((one) => one.name === name)!.id}`;
const clean = async (page: Page, where: string) => {
  await still(page);
  const found = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  expect(found.violations.map((one) => `${one.id}: ${one.nodes.map((node) => node.target).join(" ")}`), where).toEqual([]);
};
const row = (page: Page) => page.locator(".goods-near > li");
/** Down to the foot of the page, as a thumb goes: the row is fetched on the way. */
async function toTheFoot(page: Page): Promise<void> {
  await page.locator(".foot").scrollIntoViewIfNeeded();
  await expect(row(page).first()).toBeVisible();
  await page.locator(".goods-near").scrollIntoViewIfNeeded();
}

test("a merchant promotes a good under goods like it, a buyer finds it there, and it's counted for them", async ({ browser, request }) => {
  test.slow();
  const mine = await selling(request, ["牛肉狗粮", "鸡肉狗粮"]);
  const theirs = await selling(request, ["三文鱼狗粮 2lb"]);
  const boss = await phone(browser, { session: SESSION.leader, extraHTTPHeaders: NET });
  await boss.goto(`/tuan/my/goods?shop=${mine.slug}`);
  await boss.locator('[data-way="top"]').click();
  await expect(boss.getByRole("heading", { level: 1 })).toHaveText("推广商品");
  await boss.getByRole("button", { name: "放在类似商品下" }).click();
  await expect(boss).toHaveURL(`/tuan/my/s/${mine.slug}/top?at=near`);
  await expect(boss.getByText("越像的排得越前")).toBeVisible();
  await boss.locator(".up-good", { hasText: "牛肉狗粮" }).click();
  await boss.locator(".slot-day", { hasText: "今天" }).click();
  await fits(boss, "推广商品, under similar goods");
  await clean(boss, "推广商品, under similar goods");
  await boss.locator(".dock .btn").click();
  await expect(boss.locator(".toast")).toContainText("放好了，一共 1 天");
  const one = boss.locator(".up-one", { hasText: "牛肉狗粮" });
  await expect(one).toContainText("看到 0 次 · 点开 0 次 · 卖了 0 单");
  // (what's at the top of home is apart, and a page opened again stands where it was)
  await boss.getByRole("button", { name: "推上首页" }).click();
  await expect(boss.locator(".up-good").first()).toBeVisible();
  await expect(one).toHaveCount(0);
  await boss.getByRole("button", { name: "放在类似商品下" }).click();
  await boss.reload();
  await expect(one).toBeVisible();

  // under another shop's: first and marked; the one nobody promotes isn't; neither is its own shop's
  const buyer = await phone(browser, { extraHTTPHeaders: NET, userAgent: SOMEBODY, viewport: { width: 393, height: 800 } });
  await buyer.addInitScript(human);
  await buyer.goto(await goodUrl(request, theirs, "三文鱼狗粮 2lb"));
  await toTheFoot(buyer);
  await expect(buyer.getByRole("heading", { name: "类似商品 · 为你推荐" })).toBeVisible();
  const tile = row(buyer).filter({ hasText: mine.name }).filter({ hasText: "牛肉狗粮" });
  await expect(tile.locator(".good-aside")).toHaveText("推广");
  await expect(row(buyer).filter({ hasText: mine.name }).filter({ hasText: "鸡肉狗粮" }).locator(".good-aside")).toHaveCount(0);
  await expect(row(buyer).filter({ hasText: theirs.name })).toHaveCount(0);
  await tile.scrollIntoViewIfNeeded();
  await fits(buyer, "similar goods");
  await clean(buyer, "similar goods");
  await buyer.waitForTimeout(1300); // seen once it has been looked at for a second (ui/seen.ts)
  const were = await row(buyer).allTextContents();
  await tile.locator("a.good").click();
  await expect(buyer).toHaveURL(new RegExp(`/tuan/t/${mine.id}/`));
  await tell(buyer);

  // back, it's the same six in the same places
  await expect(buyer.locator(".detail-name")).toHaveText("牛肉狗粮");
  await buyer.goBack();
  await expect(buyer.locator(".detail-name")).toHaveText("三文鱼狗粮 2lb");
  await toTheFoot(buyer);
  expect(await row(buyer).allTextContents()).toEqual(were);
  await buyer.goForward();
  await expect(buyer.locator(".detail-name")).toHaveText("牛肉狗粮");

  // bought: it came of it
  await buyer.locator(".dock .btn").last().click();
  await buyer.locator("form.page").waitFor();
  await typeWho(buyer, "林小姐", "6045550143");
  await buyer.locator('form.page button[type="submit"]').click();
  await expect(buyer).toHaveURL(ORDER_URL);
  await expect(async () => {
    await boss.reload();
    await expect(one).toContainText("看到 1 次 · 点开 1 次 · 卖了 1 单", { timeout: 1500 });
  }).toPass({ timeout: 20_000 });
  await one.getByRole("button", { name: "拿下来" }).click();
  await one.getByRole("button", { name: "确定拿下来" }).click();
  await expect(one).toHaveCount(0);
});

test("four promoted and two not, two by two on a phone; three and six across on wider screens; in English too", async ({ browser, request }) => {
  const here = await selling(request, ["火鸡狗粮"]);
  for (const name of ["羊肉狗粮", "鸭肉狗粮", "鹿肉狗粮", "兔肉狗粮"]) await promote(request, await selling(request, [name]), name);
  await selling(request, ["野牛狗粮", "鹌鹑狗粮"]);
  const url = await goodUrl(request, here, "火鸡狗粮");
  for (const [width, across, locale] of [[320, 2, "en-CA"], [1000, 3, "zh-CN"], [1280, 6, "zh-CN"]] as const) {
    const page = await phone(browser, { extraHTTPHeaders: NET, viewport: { width, height: 800 }, locale });
    await page.goto(url);
    await toTheFoot(page);
    await expect(row(page)).toHaveCount(6);
    await expect(page.locator(".goods-near .good-aside")).toHaveText(Array.from({ length: 4 }, () => (locale === "en-CA" ? "Promoted" : "推广")));
    // (the four stand first)
    for (const at of [4, 5]) await expect(row(page).nth(at).locator(".good-aside")).toHaveCount(0);
    await expect(page.locator("#near-title")).toHaveText(locale === "en-CA" ? "Similar goods, picked for you" : "类似商品 · 为你推荐");
    await still(page);
    const tops = await row(page).evaluateAll((all) => all.map((one) => Math.round(one.getBoundingClientRect().top)));
    expect(tops.filter((top) => top === tops[0]), `${width}`).toHaveLength(across);
    await fits(page, `similar goods at ${width}`);
  }
});

test("under an example shop's good, the other examples', and what it's an example of", async ({ browser, request }) => {
  const [here, one, two] = [await selling(request, ["猫粮冻干"], { demo: true }), await selling(request, ["牛肉猫粮", "鸡肉猫粮", "鱼肉猫粮"], { demo: true }), await selling(request, ["宠物零食", "狗粮小包", "猫条"], { demo: true })];
  const page = await phone(browser, { extraHTTPHeaders: NET });
  await page.goto(await goodUrl(request, here, "猫粮冻干"));
  await toTheFoot(page);
  await expect(page.getByText("示例：前 4 个当作商家推广的，都标着「推广」；后 2 个没推广，挑最像的。")).toBeVisible();
  await expect(page.locator(".goods-near .good-aside")).toHaveCount(4);
  expect([one, two].every(({ slug }) => slug)).toBe(true);
  await clean(page, "an example's similar goods");
});
