// Looking round and filling a cart, after Steve's recording of Uber Eats (2027-01-01, T240 to T247): how many of a good on its
// picture, the way back at the top left, 再加点什么 in the cart, the search field's own words, 回到顶部, all of a long menu's
// parts at once, and in checkout what each way costs and what was saved. Made-up shops only.
import { expect, test, type Page } from "@playwright/test";
import { fits, phone, putAway, shopOf, start, step, still, word } from "./help.ts";

test.afterEach(putAway);

const RICE = "五常大米 10kg";
const move = (page: Page, by: number) => page.evaluate((top) => scrollBy({ top, behavior: "instant" }), by);
const where = (page: Page) => page.evaluate(() => Math.round(scrollY));

test("how many of a good, on its picture: open for less and more, a number once the page is scrolled on, and open again at a tap", async ({ browser, request }) => {
  const w = word();
  const goods = Array.from({ length: 12 }, (_, n) => `第 ${n + 1} 样 ${w}`);
  const { slug } = await shopOf(request, "salon", goods);
  const page = await phone(browser);
  await page.goto(`/tuan/s/${slug}`);
  const tile = page.locator(".good-cell", { hasText: goods[4] }).first();
  await tile.scrollIntoViewIfNeeded();
  await tile.getByRole("button", { name: `加一份 ${goods[4]}` }).click();
  const count = tile.locator(".pic-step");
  await expect(count).toHaveAttribute("data-open", "");
  await expect(count.locator(".pic-n")).toHaveText("1");
  await still(page);
  await fits(page, "a count open on a picture");
  // looked on, it's the number alone; a tap opens it again, and nothing has changed by that
  await page.waitForTimeout(800);
  await move(page, 120);
  const folded = tile.getByRole("button", { name: `1 · 改数量 ${goods[4]}` });
  await expect(folded).toBeVisible();
  await expect(tile.getByRole("button", { name: `增加 ${goods[4]}` })).toHaveCount(0);
  await still(page);
  await fits(page, "a count folded on a picture");
  await folded.click();
  await expect(count.locator(".pic-n")).toHaveText("1");
  await tile.getByRole("button", { name: `增加 ${goods[4]}` }).click();
  await expect(count.locator(".pic-n")).toHaveText("2");
  // there since the page opened, it's folded; opened from the keyboard, the keyboard goes on from its +
  await page.reload();
  const again = tile.getByRole("button", { name: `2 · 改数量 ${goods[4]}` });
  await expect(again).toBeVisible();
  await again.focus();
  await page.keyboard.press("Enter");
  await expect(tile.getByRole("button", { name: `增加 ${goods[4]}` })).toBeFocused();
  // (and with the keyboard on it, it stays open)
  await page.waitForTimeout(800);
  await move(page, 120);
  await expect(count).toHaveAttribute("data-open", "");
  await step(tile, `减少 ${goods[4]}`);
  await step(tile, `减少 ${goods[4]}`);
  await expect(tile.getByRole("button", { name: `加一份 ${goods[4]}` })).toBeVisible();
});

test("the way back is at the top left where somebody came from a page of ours, over the picture and in the slim bar; by a link it's our name", async ({ browser, request }) => {
  const w = word();
  const goods = Array.from({ length: 8 }, (_, n) => `第 ${n + 1} 样 ${w}`);
  const { slug } = await shopOf(request, "salon", goods, Object.fromEntries(goods.map((_, n) => [n, { detail: "说明很长。".repeat(60) }])));
  const page = await phone(browser, { viewport: { width: 390, height: 640 } });
  await page.goto(`/tuan/s/${slug}`);
  await expect(page.locator(".bar .bar-brand")).toBeVisible();
  await expect(page.locator(".bar-way")).toHaveCount(0);
  const tile = page.locator(".good-cell", { hasText: goods[6] }).first();
  await tile.scrollIntoViewIfNeeded();
  await still(page);
  const was = await where(page);
  await tile.locator("a.good").click();
  await expect(page.locator(".detail-name")).toHaveText(goods[6]);
  const back = page.locator(".bar").getByRole("link", { name: "返回" });
  await expect(back).toBeVisible();
  await expect(page.locator(".bar .bar-brand")).toBeHidden();
  await still(page);
  await fits(page, "a good's page with the way back");
  // past its name, the slim bar says what this is, and has the way back too
  await page.evaluate(() => scrollTo({ top: document.body.scrollHeight, behavior: "instant" }));
  await expect(page.locator(".mini")).toHaveClass(/mini-on/);
  await expect(page.locator(".mini-title")).toHaveText(goods[6]);
  await page.locator(".mini").getByRole("link", { name: "返回" }).click();
  await expect(page).toHaveURL(`/tuan/s/${slug}`);
  await expect(tile).toBeInViewport();
  await expect.poll(async () => Math.abs((await where(page)) - was), "where it was left").toBeLessThanOrEqual(2);

  // a computer's browser has an arrow of its own: our name stays
  const desk = await phone(browser, { viewport: { width: 1280, height: 800 }, hasTouch: false, isMobile: false });
  await desk.goto(`/tuan/s/${slug}`);
  await desk.locator(".good-cell", { hasText: goods[0] }).first().locator("a.good").click();
  await expect(desk.locator(".detail-name")).toHaveText(goods[0]);
  await expect(desk.locator(".bar .bar-brand")).toBeVisible();
  await expect(desk.locator(".bar .bar-way")).toBeHidden();
});

test("the cart says what goes with it, another part's goods first, and one tap puts one in", async ({ browser, request }) => {
  const w = word();
  const [oil, more, band] = [`甲油 ${w}`, `护手霜 ${w}`, `发圈 ${w}`];
  const { slug } = await shopOf(request, "salon", [oil, more, band], { 0: { section: "美甲" }, 1: { section: "美甲" }, 2: { section: "发饰", price: 500 } });
  const page = await phone(browser);
  await page.goto(`/tuan/s/${slug}`);
  await page.locator(".good-cell", { hasText: oil }).first().getByRole("button", { name: `加一份 ${oil}` }).click();
  await page.locator(".dock-cart").click();
  const cart = page.getByRole("dialog", { name: "购物车" });
  const also = cart.locator(".fill");
  await expect(also.locator(".fill-title")).toHaveText("再加点什么？");
  await expect(also.locator(".fill-name")).toHaveText([band, more]);
  await still(page);
  await fits(page, "the cart with what goes with it");
  await also.getByRole("button", { name: `加一份 ${band}` }).click();
  await expect(cart.locator(".cart-name")).toHaveText([oil, band]);
  await expect(also.locator(".fill-name")).toHaveText([more]);
  await also.getByRole("button", { name: `加一份 ${more}` }).click();
  await expect(also).toHaveCount(0);
  await expect(page.locator(".dock-count")).toHaveText("3 件");
});

test("home's empty search says what there is to look for, a word at a time, and the search key looks for the one it says", async ({ browser, request }) => {
  const w = word();
  await shopOf(request, "salon", [`手工皂 ${w}`, `香薰 ${w}`]);
  const page = await phone(browser);
  await page.goto("/tuan/");
  const find = page.getByRole("searchbox");
  const hint = page.locator(".search-hint");
  const own = (await hint.textContent())!;
  await expect(hint, "the field's own words, then a good's name").not.toHaveText(own, { timeout: 15_000 });
  await still(page);
  await fits(page, "home with a word in its search");
  // (it stays while the field is in use)
  await find.focus();
  const said = (await hint.textContent())!;
  await page.waitForTimeout(3500);
  await expect(hint).toHaveText(said);
  if (said === own) return;
  await page.keyboard.press("Enter");
  await expect(find).toHaveValue(said);
  await expect(hint).toHaveCount(0);
  await expect(page.locator("section[aria-labelledby='home-goods'] .good-name").first()).toBeVisible();

  const calm = await phone(browser, { reducedMotion: "reduce" });
  await calm.goto("/tuan/");
  await expect(calm.locator(".search-hint")).toHaveText(own);
  await calm.waitForTimeout(3500);
  await expect(calm.locator(".search-hint"), "where nothing may move, it's the field's own").toHaveText(own);
});

test("回到顶部 comes two screens down, on the way back up only, and goes to the top", async ({ browser, request }) => {
  const w = word();
  await shopOf(request, "salon", Array.from({ length: 16 }, (_, n) => `第 ${n + 1} 样 ${w}`));
  const page = await phone(browser, { viewport: { width: 390, height: 500 } });
  await page.goto("/tuan/?kind=salon");
  await expect(page.locator(".home-all .good-cell").nth(12)).toBeAttached();
  const up = page.getByRole("button", { name: "回到顶部" });
  await expect(up).toBeHidden();
  await move(page, 1400);
  await expect.poll(() => where(page)).toBeGreaterThan(1200);
  await page.waitForTimeout(200);
  await expect(up, "nothing of it on the way down").toBeHidden();
  await move(page, -120);
  await expect(up).toBeVisible();
  await still(page);
  await fits(page, "home with the way to the top");
  await up.click();
  await expect.poll(() => where(page)).toBe(0);
  await expect(up).toBeHidden();
});

test("a long menu's parts are all in a list at the end of their row; one chosen there comes up under it", async ({ browser, request }) => {
  const w = word();
  const parts = ["凉菜", "热菜", "海鲜", "汤", "主食", "甜品", "饮料", "酱料"];
  const { slug } = await shopOf(request, "salon", parts.map((part) => `${part}一号 ${w}`), Object.fromEntries(parts.map((section, n) => [n, { section }])));
  const page = await phone(browser);
  await page.goto("/tuan/shops");
  await page.goto(`/tuan/s/${slug}`);
  await expect(page.locator(".tabs-line .tab")).toHaveText(parts);
  await page.getByRole("button", { name: "全部分类" }).click();
  const list = page.getByRole("dialog", { name: "全部分类" });
  await expect(list.locator(".row-btn")).toHaveText(parts.map((part) => `${part}1`));
  await expect(list.locator('.row-btn[aria-current="true"]')).toHaveText("凉菜1");
  await still(page);
  await fits(page, "all of a menu's parts");
  await list.getByRole("button", { name: /^甜品/ }).click();
  await expect(list).toHaveCount(0);
  await expect(page.locator(".tabs-line .tab", { hasText: "甜品" })).toHaveAttribute("aria-current", "true");
  await expect(page.locator(".shelf-title", { hasText: "甜品" })).toBeInViewport();
  await still(page);
  await fits(page, "the row of parts with its list");
  // (the list's step of the history is given back: back is the page before)
  await page.goBack();
  await expect(page).toHaveURL("/tuan/shops");

  // a short one has them all in the row
  const { slug: short } = await shopOf(request, "salon", parts.slice(0, 4).map((part) => `${part}二号 ${w}`), Object.fromEntries(parts.slice(0, 4).map((section, n) => [n, { section }])));
  await page.goto(`/tuan/s/${short}`);
  await expect(page.locator(".tabs-line .tab")).toHaveText(parts.slice(0, 4));
  await expect(page.getByRole("button", { name: "全部分类" })).toHaveCount(0);
});

test("checkout says what each way costs where it's chosen, and beside the total what was saved", async ({ browser, request }) => {
  const { url } = await start(request, { deals: [{ kind: "spend", min: 3000, off: 500 }], rules: [{ label: "列治文", fee: 500, freeFrom: 6800, hours: "每天 6–9pm" }, { label: "本拿比", fee: 800, hours: "周五 6–9pm" }] });
  const page = await phone(browser);
  await page.goto(url);
  await page.getByRole("button", { name: `加一份 ${RICE}` }).click();
  await page.locator(".dock").getByRole("button", { name: "去结算" }).click();
  const ways = page.locator("form.page .seg").first();
  await expect(ways.locator(".seg-btn")).toHaveText(["自提免费", "送货+$5 起"]);
  await expect(page.locator(".sums-off")).toHaveText("省了 $5.00");
  await expect(page.locator(".sums-total")).toContainText("$33.00");
  await still(page);
  await fits(page, "checkout with what each way costs");
  await page.goBack();
  // (enough for one of the two to be free)
  await step(page, `增加 ${RICE}`);
  await page.locator(".dock").getByRole("button", { name: "去结算" }).click();
  await expect(ways.locator(".seg-btn")).toHaveText(["自提免费", "送货看地区"]);

  // nothing said where no way costs anything, and where nothing came off
  const plain = await start(request, { rules: [] });
  await page.goto(plain.url);
  await page.getByRole("button", { name: `加一份 ${RICE}` }).click();
  await page.locator(".dock").getByRole("button", { name: "去结算" }).click();
  await expect(page.locator(".sums-total")).toContainText("$38.00");
  await expect(page.locator(".sums-off")).toHaveCount(0);
  await expect(page.locator(".seg-btn small")).toHaveCount(0);
});
