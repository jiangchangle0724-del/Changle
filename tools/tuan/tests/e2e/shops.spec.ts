// 首页只有商品，店在「商家」 (T129; Steve, 2026-12-24: "商家也许在下面开第四个分类。这样首页就只有各种商品"): the app's four
// places; 全部商品, home's list that goes on; the kinds that follow the reader down it; and 商家, its search by what a shop
// sells and what a shop offers, a tap each. Made-up shops only.
import { expect, test, type APIRequestContext, type Page } from "@playwright/test";
import type { Made, MyOfferDoc } from "../../src/api";
import { SESSION } from "../accounts.ts";
import { JPEG_BASE64 } from "../photo.ts";
import { offerDoc } from "../sample.ts";
import { as, DAY, fits, phone, putAway, start, still, storeOf, word } from "./help.ts";

test.afterEach(putAway);
const headers = as(SESSION.leader);

/** A shop of this kind whose own goods, each with a picture, are called these. */
async function shopOf(request: APIRequestContext, kind: string, names: string[]): Promise<{ slug: string; name: string; id: string }> {
  const slug = `shops-${word()}`;
  const name = `好好小店 ${slug.slice(6)}`;
  const made = await request.post("/tuan/api/admin/shops", { headers: as(SESSION.owner), data: { slug, name, kind, contact: "微信 shops-test", pay: "现金", members: ["leader@example.com"] } });
  expect(made.status(), await made.text()).toBe(200);
  const jpeg = { name: "a.jpg", mimeType: "image/jpeg", buffer: Buffer.from(JPEG_BASE64, "base64") };
  const photo = ((await (await request.post(`/tuan/api/my/shops/${slug}/photos`, { headers, multipart: { large: jpeg, small: jpeg } })).json()) as { id: string }).id;
  const { id } = (await (await request.post(`/tuan/api/my/shops/${slug}/store`, { headers, data: {} })).json()) as Made;
  const { offer } = (await (await request.get(`/tuan/api/my/offers/${id}/doc`, { headers })).json()) as MyOfferDoc;
  const saved = await request.post(`/tuan/api/my/offers/${id}/doc`, { headers, data: { ...offerDoc(Date.now() + DAY), title: offer.title, items: names.map((one) => ({ name: one, price: 1200, unit: "each", photo })), open: true } });
  expect(saved.ok(), await saved.text()).toBe(true);
  return { slug, name, id };
}
const goods = (page: Page) => page.locator(".home-all .good-cell:not(.good-ghost)");
const place = (page: Page, name: string | RegExp) => page.locator(".tabbar").getByRole("link", { name });
const settled = (page: Page) => expect(page.locator("html")).not.toHaveAttribute("data-flip");

test("home has goods and no shops, 商家 has the shops; one turns into the other, drawn whole, and back", async ({ browser, request }) => {
  const { slug } = await start(request);
  await storeOf(request, slug);
  const page = await phone(browser, { viewport: { width: 390, height: 844 } });
  await page.goto("/tuan/");
  await expect(goods(page).first()).toBeVisible();
  await expect(page.locator(".store-cell, .home-cta")).toHaveCount(0);
  await fits(page, "home, its goods");
  await still(page);
  // (every frame from the tap on: is there a page that waits?)
  await page.evaluate(() => {
    const frames: boolean[] = [];
    Reflect.set(window, "waited", frames);
    const tick = () => {
      frames.push(!!document.querySelector(".ghosts, .deal-ghost, [data-waiting]"));
      if (frames.length < 60) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  await place(page, "商家").click();
  await expect(page).toHaveURL("/tuan/shops");
  await expect(page.locator("html")).toHaveAttribute("data-flip", "tab");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("商家");
  await expect(page.locator(`a.store[href="/tuan/s/${slug}"]`)).toBeVisible();
  await expect(place(page, "商家")).toHaveAttribute("aria-current", "page");
  await settled(page);
  await page.waitForTimeout(700);
  expect((await page.evaluate(() => Reflect.get(window, "waited") as boolean[])).filter(Boolean)).toHaveLength(0);
  await fits(page, "商家");
  await expect(page.getByRole("link", { name: "看看怎么开店" })).toHaveAttribute("href", "/tuan/sell");
  await place(page, "首页").click();
  await expect(page).toHaveURL("/tuan/");
  await expect(goods(page).first()).toBeVisible();
});

for (const width of [320, 390])
  test(`全部商品 goes on as it's scrolled at ${width}; back from a good far down it, it's as long as it was, and the page where it was`, async ({ browser, request }) => {
    const w = word();
    const { id } = await shopOf(request, "salon", Array.from({ length: 40 }, (_, n) => `甲油 ${w} ${n + 1} 号`));
    const page = await phone(browser, { viewport: { width, height: 800 } });
    const asked: string[] = [];
    page.on("request", (one) => { if (one.url().includes("/tuan/api/goods")) asked.push(new URL(one.url()).search); });
    await page.goto("/tuan/?kind=salon");
    await expect(page.locator(".home-kinds .cat[aria-pressed=true]")).toHaveAttribute("data-kind", "salon");
    await expect.poll(() => goods(page).count()).toBeGreaterThanOrEqual(24);
    const total = Number(await page.locator("#home-all .home-count").textContent());
    expect(total).toBeGreaterThanOrEqual(40);
    // down to its end: each page asked for once
    await expect(async () => {
      await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
      expect(await goods(page).count()).toBe(total);
    }).toPass({ timeout: 20_000 });
    await expect(page.locator(".all-end")).toBeVisible();
    await expect(page.locator(".all-end").getByRole("link")).toHaveAttribute("href", "/tuan/shops");
    expect(asked.length).toBe(new Set(asked).size);
    await fits(page, "the end of all goods");
    const tile = page.locator(".home-all .good-cell", { hasText: `甲油 ${w} 38 号` });
    await tile.scrollIntoViewIfNeeded();
    await still(page);
    const y = await page.evaluate(() => scrollY);
    expect(y).toBeGreaterThan(2000);
    asked.length = 0;
    await tile.getByRole("link").click();
    await expect(page).toHaveURL(new RegExp(`/tuan/t/${id}/`));
    await expect(page.locator(".page-good h1")).toBeVisible();
    await settled(page);
    await page.evaluate(() => addEventListener("popstate", () => requestAnimationFrame(() => requestAnimationFrame(() => Reflect.set(window, "came", [Math.round(scrollY), document.querySelectorAll(".home-all .good-cell:not(.good-ghost)").length])))));
    await page.goBack();
    await expect(page).toHaveURL("/tuan/?kind=salon");
    await expect(tile).toBeInViewport();
    await settled(page);
    expect(await goods(page).count()).toBe(total);
    expect(Math.abs((await page.evaluate(() => scrollY)) - y)).toBeLessThanOrEqual(2);
    // (what it has is good for a while: no later page is asked for again)
    await page.waitForTimeout(500);
    expect(asked.filter((one) => one.includes("from="))).toEqual([]);
  });

test("a page of goods that doesn't come says so, and comes when asked again", async ({ browser, request }) => {
  const w = word();
  await shopOf(request, "salon", Array.from({ length: 30 }, (_, n) => `护手霜 ${w} ${n + 1} 号`));
  const page = await phone(browser, { viewport: { width: 390, height: 800 } });
  await page.route("**/tuan/api/goods?*from=*", (route) => route.abort(), { times: 1 });
  await page.goto("/tuan/?kind=salon");
  await expect.poll(() => goods(page).count()).toBeGreaterThanOrEqual(24);
  const all = page.locator(".home-all");
  await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
  await expect(all.getByRole("alert")).toContainText("连不上");
  const had = await goods(page).count();
  await all.getByRole("button", { name: "再试一次" }).click();
  await expect.poll(() => goods(page).count()).toBeGreaterThan(had);
  await expect(all.getByRole("alert")).toHaveCount(0);
});

test("a jump from over the kinds to far past them, which never were on the screen, has them under the search too", async ({ browser, request }) => {
  const w = word();
  await shopOf(request, "farm", Array.from({ length: 30 }, (_, n) => `萝卜 ${w} ${n + 1} 号`));
  await shopOf(request, "handmade", [`手串 ${w}`]);
  const page = await phone(browser, { viewport: { width: 390, height: 260 } });
  await page.goto("/tuan/");
  await expect(goods(page).first()).toBeVisible();
  await still(page);
  expect((await page.locator(".home-kinds").first().boundingBox())!.y).toBeGreaterThan(260);
  await expect(page.locator(".finder-kinds")).toHaveCount(0);
  await page.locator(".home-all").evaluate((el) => el.scrollIntoView());
  await expect(page.locator(".finder-kinds")).toBeVisible();
  await page.evaluate(() => scrollTo(0, 0));
  await expect(page.locator(".finder-kinds")).toHaveCount(0);
});

test("the kinds follow down the list, by name; one picked there starts it over right under them, and stands in the address", async ({ browser, request }) => {
  const w = word();
  await shopOf(request, "farm", Array.from({ length: 30 }, (_, n) => `萝卜 ${w} ${n + 1} 号`));
  await shopOf(request, "handmade", [`手串 ${w}`]);
  const page = await phone(browser, { viewport: { width: 390, height: 800 } });
  await page.goto("/tuan/");
  await expect(goods(page).first()).toBeVisible();
  const names = page.locator(".finder-kinds");
  await expect(names).toHaveCount(0);
  await still(page);
  await page.locator(".home-all").evaluate((el) => scrollTo(0, el.getBoundingClientRect().top + scrollY + 900));
  await expect(names).toBeVisible();
  await fits(page, "home, down its goods");
  await names.getByRole("button", { name: "农场" }).click();
  await expect(names.getByRole("button", { name: "农场" })).toHaveAttribute("aria-pressed", "true");
  await expect(page).toHaveURL("/tuan/?kind=farm");
  await expect(goods(page).filter({ hasText: "萝卜" }).first()).toBeVisible();
  await expect(goods(page).filter({ hasText: "手串" })).toHaveCount(0);
  // (its title in sight, clear of the bar over it)
  const [title, bar] = [(await page.locator("#home-all").boundingBox())!, (await names.boundingBox())!];
  expect(title.y).toBeGreaterThanOrEqual(bar.y + bar.height - 1);
  expect(title.y).toBeLessThan(400);
  // opened again, or by its link, it's the same kind
  await page.goto("/tuan/?kind=farm");
  await expect(page.locator(".home-kinds .cat[aria-pressed=true]")).toHaveText("农场");
  await expect(goods(page).filter({ hasText: "萝卜" }).first()).toBeVisible();
  await page.locator(".home-kinds").first().getByRole("button", { name: "全部" }).click();
  await expect(page).toHaveURL("/tuan/");
});

test("商家 finds a shop by what it sells, with that on its card, and by what it offers; back from the shop it's as it was", async ({ browser, request }) => {
  const w = word();
  const { slug, name } = await shopOf(request, "bakery", ["老婆饼", "蛋挞", "菠萝包", `桂花糕 ${w}`]);
  const page = await phone(browser, { viewport: { width: 390, height: 844 } });
  await page.goto("/tuan/shops");
  await expect(page.locator(".store-cell").first()).toBeVisible();
  const search = page.getByRole("searchbox", { name: "搜店名，或者想买的东西" });
  const cards = page.locator(".stores:not(.stores-row) > li");
  await search.fill(`桂花糕 ${w}`);
  await expect(cards).toHaveCount(1);
  await expect(cards.locator(".store-name")).toContainText(name);
  // (one good with a picture was found: as a card with one good has it, across the card)
  await expect(page).toHaveURL(new RegExp("/tuan/shops\\?q="));
  await fits(page, "商家, searching");
  await cards.locator("a.store").click();
  await expect(page).toHaveURL(`/tuan/s/${slug}`);
  await settled(page);
  await page.goBack();
  await expect(search).toHaveValue(`桂花糕 ${w}`);
  await expect(cards).toHaveCount(1);
  // nothing by that name: said, and one tap back to all of them
  await search.fill(`没有这个 ${w}`);
  await expect(page.locator(".found-none")).toContainText("没有这样的店。");
  await page.getByRole("button", { name: "看全部的店" }).click();
  await expect(search).toHaveValue("");
  await expect(page).toHaveURL("/tuan/shops");
  // a kind, and what a shop offers
  await page.locator(".home-kinds").getByRole("button", { name: "烘焙甜点" }).click();
  await expect(page).toHaveURL("/tuan/shops?kind=bakery");
  const offers = page.getByRole("group", { name: "只看这样的店" });
  if (await offers.getByRole("button", { name: "送货" }).count()) {
    await offers.getByRole("button", { name: "送货" }).click();
    await expect(page).toHaveURL("/tuan/shops?kind=bakery&has=door");
    await expect(offers.getByRole("button", { name: "送货" })).toHaveAttribute("aria-pressed", "true");
  }
  await expect(cards.filter({ hasText: name })).toBeVisible();
  await page.reload();
  await expect(page.locator(".home-kinds .cat[aria-pressed=true]")).toHaveText("烘焙甜点");
});
