// 结算前再看看 (T249; Steve, 2027-01-02: 「结算前再推销一页 这个可以有」): the page between the cart and checkout, as Uber Eats has one.
// What goes with the cart, each a tap away, and the way on; once a cart, and never on the way back. Made-up shops only.
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type APIRequestContext, type Locator, type Page } from "@playwright/test";
import { as, DAY, fits, offerOf, ORDER_URL, phone, putAway, sheets, shopOf, still, typeWho, word } from "./help.ts";
import { SESSION } from "../accounts.ts";
import { offerDoc } from "../sample.ts";

test.afterEach(putAway);

const NET = { "cf-connecting-ip": "198.51.100.106" };
/** One place to pick up, and nothing brought round. */
const HERE = { points: [{ name: "本拿比 · Metrotown", address: "", hours: "周六 2–5pm" }], rules: [] };

const extra = (page: Page) => page.locator(".extra-goods");
const names = (page: Page) => extra(page).locator(".good-name");
const on = (page: Page) => page.locator(".dock .btn-primary");
const tile = (page: Page, name: string) => page.locator(".good-cell", { hasText: name }).first();
const put = (page: Page, name: string) => tile(page, name).getByRole("button", { name: `加一份 ${name}` }).click();
const checkout = (page: Page) => page.locator(".dock").getByRole("link", { name: "去结算" });
/** It's checkout that's on the screen, and not the page before it. */
const atCheckout = async (page: Page) => {
  await expect(page.locator("form.page")).toBeVisible();
  await expect(extra(page)).toHaveCount(0);
};

/** A group buy of the shop's own pictured goods: on its page, checkout is a step over the goods. */
async function groupOf(request: APIRequestContext, shop: { slug: string; id: string }, goods: string[]): Promise<string> {
  const { photo } = (await offerOf(request, shop.id)).items[0];
  const items = goods.map((name) => ({ section: "", name, price: 1200, unit: "each", photo }));
  const made = await request.post(`/tuan/api/my/shops/${shop.slug}/offers`, { headers: as(SESSION.leader), data: { ...offerDoc(Date.now() + DAY), ...HERE, items } });
  expect(made.status(), await made.text()).toBe(201);
  return ((await made.json()) as { id: string }).id;
}

test("去结算 on a shop's page: what goes with the cart first, then checkout; back from either is the shop, and it comes once a cart", async ({ browser, request }) => {
  const w = word();
  const [oil, cream, band, bare] = [`甲油 ${w}`, `护手霜 ${w}`, `发圈 ${w}`, `没有图 ${w}`];
  const { slug, name } = await shopOf(request, "salon", [oil, cream, band, bare], { 0: { section: "美甲" }, 1: { section: "美甲" }, 2: { section: "发饰", price: 500, multi: { n: 2, pct: 50 } }, 3: { section: "发饰", price: 400, photo: null } }, HERE);
  const page = await phone(browser);
  await page.goto(`/tuan/s/${slug}`);
  await put(page, oil);
  await checkout(page).click();
  await expect(page.getByRole("heading", { level: 1, name: "再加点什么？" })).toBeVisible();
  await expect(page).toHaveTitle(/^再加点什么？/);
  await expect(page.locator(".bar")).toContainText(name);
  // (another part's goods first; the one with no picture isn't there, nor the one that's in the cart)
  await expect(names(page)).toHaveText([band, cream]);
  await expect(tile(page, band)).toContainText("第二件半价");
  await expect(page.locator(".extra-head")).toContainText("同一家店，一趟就拿齐。");
  await expect(on(page)).toHaveText("不用了，去结算");
  await still(page);
  await fits(page, "the page before checkout");
  expect((await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze()).violations.map(({ id, nodes }) => `${id}: ${nodes[0].html.slice(0, 120)}`)).toEqual([]);
  // back from it is the shop; asked once, it isn't asked again
  await page.goBack();
  await expect(page).toHaveURL(`/tuan/s/${slug}`);
  await expect(page.locator(".shop-head h1")).toBeVisible();
  await checkout(page).click();
  await atCheckout(page);
  await expect(page).toHaveTitle(/^确认订单/);
  // (nor on a phone that loads checkout again)
  await page.reload();
  await atCheckout(page);
  await page.goBack();
  await expect(page.locator(".shop-head h1")).toBeVisible();
  // emptied, it's a new cart: there it is again. On from it, and back from checkout passes it by
  await tile(page, oil).getByRole("button", { name: `1 · 改数量 ${oil}` }).click();
  await tile(page, oil).getByRole("button", { name: `减少 ${oil}` }).click();
  await put(page, oil);
  await checkout(page).click();
  await expect(names(page)).toHaveText([band, cream]);
  await on(page).click();
  await atCheckout(page);
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
  await page.getByRole("button", { name: "返回" }).click();
  await expect(page).toHaveURL(`/tuan/s/${slug}`);
  await expect(page.locator(".shop-head h1")).toBeVisible();
});

test("one put in there goes along to checkout: how many of it, and what it all comes to on the way on; taken out, it doesn't", async ({ browser, request }) => {
  const w = word();
  const goods = [`甲油 ${w}`, ...["一", "二", "三", "四", "五", "六", "七"].map((n) => `小东西${n} ${w}`)];
  const { slug } = await shopOf(request, "salon", goods, Object.fromEntries(goods.slice(1).map((_, n) => [n + 1, { price: 500 }])), { ...HERE, rules: [{ label: "本拿比", fee: 500, hours: "周五 6–9pm" }] });
  const page = await phone(browser);
  await page.goto(`/tuan/s/${slug}`);
  await put(page, goods[0]);
  await checkout(page).click();
  // (six at most; brought round as well, no fee is the more for it)
  await expect(names(page)).toHaveText(goods.slice(1, 7));
  await expect(page.locator(".extra-head")).toContainText("同一家店，一起拿，不多收运费。");
  await put(page, goods[2]);
  await expect(on(page)).toHaveText("去结算 · $17.00");
  // the count stays open there, scrolled or not
  const two = tile(page, goods[2]);
  await page.waitForTimeout(800);
  await page.evaluate(() => scrollBy({ top: 120, behavior: "instant" }));
  await two.getByRole("button", { name: `增加 ${goods[2]}` }).click();
  await expect(two.locator(".pic-n")).toHaveText("2");
  await expect(on(page)).toHaveText("去结算 · $22.00");
  await fits(page, "one put in on the page before checkout");
  await put(page, goods[1]);
  await tile(page, goods[1]).getByRole("button", { name: `减少 ${goods[1]}` }).click();
  await expect(on(page)).toHaveText("去结算 · $22.00");
  await two.getByRole("button", { name: `减少 ${goods[2]}` }).click();
  await two.getByRole("button", { name: `减少 ${goods[2]}` }).click();
  await expect(on(page)).toHaveText("不用了，去结算");
  await put(page, goods[3]);
  await on(page).click();
  await atCheckout(page);
  await expect(page.locator("form.page")).toContainText(goods[3]);
  await expect(page.locator("form.page")).not.toContainText(goods[2]);
  await expect(page.locator('form.page button[type="submit"]')).toContainText("$17.00");
});

test("over a group buy's page: a good's details there close by themselves, by back or by their button; and back from it is the goods", async ({ browser, request }) => {
  const w = word();
  const goods = [`甲油 ${w}`, `护手霜 ${w}`, `发圈 ${w}`, `发夹 ${w}`];
  const id = await groupOf(request, await shopOf(request, "salon", ["样品"]), goods);
  const page = await phone(browser, { viewport: { width: 390, height: 620 } });
  await page.goto(`/tuan/t/${id}`);
  await page.locator(".item", { hasText: goods[0] }).getByRole("button", { name: /^加/ }).click();
  await page.locator(".dock").getByRole("button", { name: "去结算" }).click();
  await expect(names(page)).toHaveText(goods.slice(1));
  // (looked at from further down, it's there still when they close)
  await page.evaluate(() => scrollTo({ top: 90, behavior: "instant" }));
  const look = page.getByRole("dialog", { name: goods[3] });
  await extra(page).getByRole("button", { name: new RegExp(`^${goods[3]}`) }).click();
  await expect(look).toBeVisible();
  const was = await page.evaluate(() => Math.round(scrollY));
  expect(was).toBeGreaterThan(0);
  await page.goBack();
  await expect(look).toHaveCount(0);
  await expect(names(page)).toHaveText(goods.slice(1));
  await expect.poll(() => page.evaluate(() => Math.round(scrollY))).toBe(was);
  await extra(page).getByRole("button", { name: new RegExp(`^${goods[3]}`) }).click();
  await look.getByRole("button", { name: "加入 · $12.00" }).click();
  await look.getByRole("button", { name: "关闭" }).click();
  await expect(look).toHaveCount(0);
  await expect(names(page)).toHaveText(goods.slice(1));
  await expect(tile(page, goods[3]).locator(".pic-n")).toHaveText("1");
  await expect(on(page)).toHaveText("去结算 · $24.00");
  // back is the goods, with what was put in; and on from there is checkout
  await page.goBack();
  await expect(extra(page)).toHaveCount(0);
  await expect(page.locator(".item")).toHaveCount(4);
  await expect(page.locator(".dock")).toContainText("2 件");
  await page.locator(".dock").getByRole("button", { name: "去结算" }).click();
  await atCheckout(page);
  await page.goBack();
  await expect(page.locator(".item")).toHaveCount(4);
});

test("straight on to checkout: 立即购买, one thing alone to show, an order being changed, and the next shop's order after one is placed", async ({ browser, request }) => {
  const w = word();
  const goods = [`甲油 ${w}`, `护手霜 ${w}`, `发圈 ${w}`];
  const first = await shopOf(request, "salon", goods, {}, HERE);
  const second = await shopOf(request, "salon", goods.map((name) => `${name}二`), {}, HERE);
  const few = await shopOf(request, "salon", goods.slice(0, 2).map((name) => `${name}三`), {}, HERE);
  const page = await phone(browser, { extraHTTPHeaders: NET });
  // 立即购买 is that good and no other; 去结算 on the same page later is a cart's
  await page.goto(`/tuan/s/${first.slug}`);
  await tile(page, goods[0]).locator("a.good").click();
  await page.locator(".dock").getByRole("button", { name: "立即购买" }).click();
  await atCheckout(page);
  await page.goBack();
  await page.locator(".dock").getByRole("button", { name: "去结算" }).click();
  await expect(names(page)).toHaveText(goods.slice(1));
  // one thing isn't worth a page
  await page.goto(`/tuan/s/${few.slug}`);
  await put(page, `${goods[0]}三`);
  await checkout(page).click();
  await atCheckout(page);
  // one shop's order placed, and another's to go: nobody is asked between them
  await page.goto(`/tuan/s/${second.slug}`);
  await put(page, `${goods[0]}二`);
  await checkout(page).click();
  await expect(extra(page)).toBeVisible();
  await on(page).click();
  await typeWho(page, "林小姐", "604 555 0142");
  await page.locator('form.page button[type="submit"]').click();
  await expect(page).toHaveURL(ORDER_URL);
  await page.locator(".dock").getByRole("link", { name: "接着下单" }).click();
  await atCheckout(page);
  // an order that's changed is what it is
  await page.locator('form.page button[type="submit"]').click();
  await expect(page.locator(".placed")).toBeVisible();
  await page.getByRole("link", { name: "改订单" }).click();
  await page.locator(".item", { hasText: goods[1] }).getByRole("button", { name: /^加/ }).click();
  await page.locator(".dock").getByRole("button", { name: "去结算" }).click();
  await atCheckout(page);
});

test("a good with options, and one by the pound: a tap puts in what the tile names, and an option chosen in its details stands there from then on", async ({ browser, request }) => {
  const w = word();
  const [dumplings, milk, beef] = [`水饺 ${w}`, `豆浆 ${w}`, `牛肉 ${w}`];
  const { slug } = await shopOf(request, "kitchen", [dumplings, milk, milk, beef], { 1: { variant: "原味", price: 300 }, 2: { variant: "无糖", price: 350, photo: null }, 3: { unit: "lb", least: 1000, price: 1500 } }, HERE);
  const page = await phone(browser);
  await page.goto(`/tuan/s/${slug}`);
  await put(page, dumplings);
  await checkout(page).click();
  await expect(names(page)).toHaveText([`${milk} · 原味`, beef]);
  await put(page, beef);
  await expect(tile(page, beef).locator(".pic-n")).toHaveText("1 lb");
  await expect(on(page)).toHaveText("去结算 · 预估 $27.00");
  await fits(page, "a pound put in on the page before checkout");
  await extra(page).getByRole("button", { name: new RegExp(`^${milk}`) }).click();
  const look = page.getByRole("dialog", { name: milk });
  await look.getByText("无糖").click();
  await look.getByRole("button", { name: "加入 · $3.50" }).click();
  await look.getByRole("button", { name: "关闭" }).click();
  await expect(names(page)).toHaveText([`${milk} · 无糖`, beef]);
  await expect(tile(page, milk).locator(".pic-n")).toHaveText("1");
  // (it has no picture of its own: its good's stands for it)
  await expect.poll(() => tile(page, milk).locator(".good-pic img").last().evaluate((img) => (img as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
  await expect(on(page)).toHaveText("去结算 · 预估 $30.50");
});

test("a little short of what comes off next: it says so, and what reaches it comes first; far from it, what goes with the cart does", async ({ browser, request }) => {
  const w = word();
  const [oil, small, right, big] = [`甲油 ${w}`, `发圈 ${w}`, `发夹 ${w}`, `礼盒 ${w}`];
  const { slug } = await shopOf(request, "salon", [oil, small, right, big], { 0: { section: "美甲" }, 1: { section: "发饰", price: 500 }, 2: { section: "发饰", price: 900 }, 3: { section: "美甲", price: 2500 } }, { ...HERE, deals: [{ kind: "spend", min: 2000, off: 300 }, { kind: "spend", min: 6000, off: 1000 }] });
  const page = await phone(browser);
  await page.goto(`/tuan/s/${slug}`);
  await put(page, oil);
  await checkout(page).click();
  await expect(page.locator(".extra-head .save-nudge")).toHaveText("再买 $8.00 减 $3.00");
  await expect(names(page)).toHaveText([right, big, small]);
  await put(page, right);
  await expect(page.locator(".extra-head .save-nudge")).toContainText("已减 $3.00");
  // (they stay where they were)
  await expect(names(page)).toHaveText([right, big, small]);
  await expect(on(page)).toHaveText("去结算 · $18.00");
});

test("where an order asks for a sign-in first, it's after this; in English on a small phone, in large letters, and on a computer it fits", async ({ browser, request }) => {
  const w = word();
  const goods = [`Nail oil ${w}`, `Hand cream with shea butter and honey ${w}`, `Hair band ${w}`, `Hair clip ${w}`];
  const { slug } = await shopOf(request, "salon", goods, {}, HERE);
  const small = await phone(browser, { viewport: { width: 320, height: 568 }, locale: "en-CA", first: true });
  await small.goto(`/tuan/s/${slug}`);
  await tile(small, goods[0]).getByRole("button", { name: `Add one ${goods[0]}` }).click();
  await small.locator(".dock").getByRole("link", { name: "Check out" }).click();
  await expect(small.getByRole("heading", { level: 1, name: "Anything else?" })).toBeVisible();
  await expect(on(small)).toHaveText("No thanks, check out");
  await expect(small.locator(".extra-head")).toContainText("Same shop, all in one pickup.");
  await fits(small, "the page before checkout in English at 320");
  await small.evaluate(() => (document.documentElement.style.fontSize = "140%"));
  await fits(small, "the page before checkout in large letters");
  await small.evaluate(() => (document.documentElement.style.fontSize = ""));
  await on(small).click();
  await expect(extra(small)).toHaveCount(0);
  await expect(small.locator("form.page")).toHaveCount(0);
  await expect(small.locator(".page").getByRole("link", { name: /sign in/i }).first()).toBeVisible();
  await small.goBack();
  await expect(small).toHaveURL(`/tuan/s/${slug}`);

  const desk = await phone(browser, { viewport: { width: 1280, height: 800 }, hasTouch: false, isMobile: false });
  await desk.goto(`/tuan/s/${slug}`);
  await put(desk, goods[0]);
  await checkout(desk).click();
  await expect(names(desk)).toHaveText(goods.slice(1));
  await still(desk);
  await fits(desk, "the page before checkout on a computer");
  // three abreast, and the way on as wide as they are
  const [row, button] = await Promise.all([extra(desk).boundingBox(), on(desk).boundingBox()]);
  const tops = await extra(desk).locator("> li").evaluateAll((all) => new Set(all.map((one) => Math.round(one.getBoundingClientRect().top))).size);
  expect(tops).toBe(1);
  expect(Math.abs(row!.width - button!.width)).toBeLessThanOrEqual(1);
  expect(Math.abs(row!.x - button!.x)).toBeLessThanOrEqual(1);
});

test("two quick taps on the way on are one: the page before checkout isn't passed by unseen, nor an order placed unmeant", async ({ browser, request }) => {
  const w = word();
  const goods = [`甲油 ${w}`, `护手霜 ${w}`, `发圈 ${w}`];
  const { slug, id } = await shopOf(request, "salon", goods, {}, HERE);
  // (with reduced motion, as on a phone that has no turns between pages, nothing lies over the new screen's buttons)
  const page = await phone(browser, { hasTouch: true, reducedMotion: "reduce", extraHTTPHeaders: NET });
  const twice = async (at: Locator) => {
    const { x, y, width, height } = (await at.boundingBox())!;
    for (let n = 0; n < 2; n++) {
      await page.touchscreen.tap(x + width / 2, y + height / 2);
      await page.waitForTimeout(150);
    }
  };
  // (who it's for is known after the first order: nothing is left to fill in at the next one's checkout)
  await page.goto(`/tuan/s/${slug}`);
  await put(page, goods[0]);
  await checkout(page).click();
  await on(page).click();
  await typeWho(page, "林小姐", "604 555 0142");
  await page.locator('form.page button[type="submit"]').click();
  await expect(page).toHaveURL(ORDER_URL);

  await page.goto(`/tuan/s/${slug}`);
  await put(page, goods[1]);
  await still(page);
  await twice(checkout(page));
  await expect(names(page)).toHaveText([goods[0], goods[2]]);
  await page.waitForTimeout(700);
  await expect(names(page)).toHaveText([goods[0], goods[2]]);
  await twice(on(page));
  await atCheckout(page);
  await expect(page.locator("form.page")).toContainText("林小姐");
  await page.waitForTimeout(1200);
  await atCheckout(page);
  expect((await sheets(request, id)).orders).toHaveLength(1);
  // a tap meant for it is
  await page.locator('form.page button[type="submit"]').click();
  await expect(page).toHaveURL(ORDER_URL);
});
