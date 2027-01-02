// A buyer's pages on a computer (T99): one header with the app's places; home in rows; a shop, a group buy and a good
// with what they are in sight at the left; checkout, 在线预约, 排队 and an order in two columns; a row that slides has
// arrows for a mouse. A window made narrow is a phone's page again, with what was in it.
import { expect, test, type Locator, type Page } from "@playwright/test";
import type { BookingPlan } from "../../src/engine/booking.ts";
import { SESSION } from "../accounts.ts";
import { as, fits, ORDER_URL, phone, putAway, start, still, storeOf, word } from "./help.ts";

test.afterEach(putAway);

const NET = { "cf-connecting-ip": "198.51.100.87" };
const WIDE = { viewport: { width: 1280, height: 800 }, hasTouch: false, isMobile: false, extraHTTPHeaders: NET };
const box = async (what: Locator) => (await what.boundingBox())!;
const places = (page: Page) => page.locator(".bar-places");
/** `left` stands beside `right`, wholly (once both have come to rest: a page still sliding in moves between the two readings). */
async function beside(left: Locator, right: Locator, where: string) {
  await still(left.page());
  const [a, b] = [await box(left), await box(right)];
  expect(a.x + a.width, where).toBeLessThanOrEqual(b.x + 1);
}

test("home and 商家 on a computer: the places in the header, the search beside the words and then in the header, rows as wide as the page", async ({ browser, request }) => {
  // (of two kinds, so there are kinds to pick from)
  const shops = await Promise.all([start(request), start(request), start(request, {}, { kind: "bakery" })]);
  // (and goods enough to scroll the kinds out of sight, whatever else is on it)
  await Promise.all(shops.map(({ slug }) => storeOf(request, slug, 12)));
  const page = await phone(browser, WIDE);
  await page.goto("/tuan/");
  await expect(page.locator("ul.deck > li").first()).toBeVisible();
  await expect(page.locator(".tabbar")).toBeHidden();
  await expect(places(page).getByRole("link")).toHaveText(["首页", "商家", /^购物车/, "我的"]);
  await expect(places(page).locator("[aria-current]")).toHaveText("首页");
  const search = page.getByRole("searchbox", { name: "搜店、商品或者团购" });
  await beside(page.locator(".home-hero h1"), search, "the words, then the search");
  await fits(page, "wide, home");
  const across = async (list: string, what: string) => {
    const [first, second, third] = [0, 1, 2].map((at) => page.locator(`${list} > li`).nth(at));
    await beside(first, second, what);
    await beside(second, third, what);
    expect(Math.abs((await box(first)).y - (await box(third)).y), what).toBeLessThan(2);
  };
  await across(".home-all ul.goods", "all goods");
  // down the page: the header stays, and the search is in it, clear of the places and the other language
  // (past the kinds, however tall what's over them is: other tests' goods stand in the first row too)
  await page.locator(".home-all").evaluate((el) => el.scrollIntoView());
  const bar = page.locator(".page-home > .bar");
  await expect.poll(async () => Math.round((await box(bar)).y)).toBe(0);
  const [head, field] = [await box(bar), await box(page.locator(".finder .search"))];
  expect(field.y).toBeGreaterThanOrEqual(0);
  expect(field.y + field.height).toBeLessThanOrEqual(head.y + head.height);
  await beside(places(page), page.locator(".finder .search"), "the places, then the search");
  await beside(page.locator(".finder .search"), page.locator(".bar-lang"), "the search, then the other language");
  // (the kinds, gone by: by name under the header)
  await expect(page.locator(".finder-kinds")).toBeVisible();
  await fits(page, "wide, down home");
  await search.fill("五常");
  await expect(page.locator("section[aria-labelledby='home-goods'] .good-mark").first()).toBeVisible();
  // the header's places lead on: the shops, their search on the line of their name
  await places(page).getByRole("link", { name: "商家" }).click();
  await expect(page).toHaveURL(/\/tuan\/shops$/);
  await expect(places(page).locator("[aria-current]")).toHaveText("商家");
  await beside(page.getByRole("heading", { level: 1, name: "商家" }), page.locator(".finder .search"), "商家, then its search");
  await beside(page.locator(".finder .search"), page.locator(".shops-mine"), "the search, then the merchants' way in");
  await across("ul.stores:not(.stores-row)", "shops");
  await fits(page, "wide, 商家");
  await places(page).getByRole("link", { name: "我的" }).click();
  await expect(page).toHaveURL(/\/tuan\/me$/);
  await expect(places(page).locator("[aria-current]")).toHaveText("我的");
  await fits(page, "wide, 我的");
  await places(page).getByRole("link", { name: /^购物车/ }).click();
  await expect(page.getByRole("heading", { level: 1, name: "购物车" })).toBeVisible();
  await fits(page, "wide, the carts");
});

test("from a shop to an order on a computer: what it is stays beside what there is; the button is under what it comes to; the ticket stays beside the rest", async ({ browser, request }) => {
  const { slug } = await start(request);
  await storeOf(request, slug, 8);
  const page = await phone(browser, WIDE);
  await page.goto(`/tuan/s/${slug}`);
  const head = page.locator(".shop-head");
  await expect(head.getByRole("heading", { level: 1 })).toBeVisible();
  await beside(head, page.locator(".good-cell").first(), "a shop, then its goods");
  await fits(page, "wide, a shop");
  await page.mouse.wheel(0, 900);
  await page.waitForFunction(() => scrollY > 300);
  await expect(head.getByRole("heading", { level: 1 })).toBeInViewport({ ratio: 1 });
  // into the cart; then a good's own page: its picture's side, and the button in sight without a bar over the page
  await page.locator(".good-buy button.add").first().click();
  await expect(page.locator(".dock")).toBeVisible();
  await page.locator(".good-cell a.good").first().click();
  await expect(page.locator(".page-good")).toBeVisible();
  await beside(page.locator(".detail-media"), page.locator(".detail-info"), "a good's picture, then its words");
  const buy = page.locator(".page-good .dock");
  await expect(buy).toBeInViewport({ ratio: 1 });
  await beside(page.locator(".detail-media"), buy, "a good's picture, then the way to have it");
  await fits(page, "wide, a good");
  // 店里还有: more than fits, so an arrow under the mouse takes it on and another back
  const row = page.locator(".detail-more .goods-row");
  await row.scrollIntoViewIfNeeded();
  // (the picture stays beside the words, and goes with them: it isn't over what comes after, T248)
  await page.evaluate(() => scrollTo({ top: document.body.scrollHeight, behavior: "instant" }));
  await expect.poll(async () => {
    const [picture, more] = [(await page.locator(".detail-media").boundingBox())!, (await page.locator(".detail-more").first().boundingBox())!];
    return picture.y + picture.height <= more.y;
  }, "the picture ends where the rows under it begin").toBe(true);
  await row.scrollIntoViewIfNeeded();
  await expect(page.locator(".row-arrow")).toHaveCount(0);
  await row.hover();
  const [back, on] = [page.locator(".row-arrow").first(), page.locator(".row-arrow").last()];
  await expect(on).toBeVisible();
  await expect(back).toBeHidden();
  await on.click();
  await expect.poll(() => row.evaluate((el) => el.scrollLeft)).toBeGreaterThan(200);
  await expect(back).toBeVisible();
  await back.click();
  await expect.poll(() => row.evaluate((el) => el.scrollLeft)).toBe(0);
  await page.mouse.move(5, 5);
  await expect(page.locator(".row-arrow")).toHaveCount(0);
  // checkout: what's asked at the left, what it comes to and the button at the right
  await buy.getByRole("button", { name: "去结算" }).click();
  const form = page.locator("form.page-form");
  await expect(form).toBeVisible();
  const sum = form.locator(".checkout-part").last();
  const send = form.locator('button[type="submit"]');
  await expect(sum.locator('button[type="submit"]')).toHaveCount(1);
  await beside(form.locator(".checkout-part").first(), sum, "what's asked, then what it comes to");
  await expect(send).toBeInViewport({ ratio: 1 });
  await fits(page, "wide, checkout");
  // (narrower, it's along the foot of the page again, and what's typed is still there)
  await page.fill('[name="name"]', "小林");
  await page.fill('[name="phone"]', "604 555 0187");
  await page.setViewportSize({ width: 390, height: 800 });
  await expect(sum.locator('button[type="submit"]')).toHaveCount(0);
  await still(page);
  expect(Math.round((await box(form.locator(".dock"))).y + (await box(form.locator(".dock"))).height)).toBe(800);
  await expect(page.locator('[name="name"]')).toHaveValue("小林");
  await page.setViewportSize(WIDE.viewport);
  await expect(sum.locator('button[type="submit"]')).toHaveCount(1);
  const point = form.locator("label.choice", { has: page.locator('[name="pickup"]') }).first();
  if (await point.isVisible()) await point.click();
  await send.click();
  await expect(page).toHaveURL(ORDER_URL);
  // the order: its ticket stays beside the rest of it
  const ticket = page.locator(".room-side");
  await beside(ticket, page.locator(".page-order > .room-main"), "the ticket, then the rest");
  await fits(page, "wide, an order");
});

test("a group buy on a computer, at the narrowest and the widest: its words in sight, its goods beside them", async ({ browser, request }) => {
  const { url } = await start(request);
  for (const width of [900, 1280, 1920]) {
    const page = await phone(browser, { ...WIDE, viewport: { width, height: 720 } });
    await page.goto(url);
    await expect(page.locator(".item").first()).toBeVisible();
    await beside(page.locator(".hero-offer"), page.locator(".item").first(), `${width}`);
    await fits(page, `a group buy at ${width}`);
    await page.context().close();
  }
});

test("在线预约 and 排队 on a computer: what's chosen at the left, what it comes to and the button at the right", async ({ browser, request }) => {
  const slug = `room-${word()}`;
  const plan: BookingPlan = {
    on: true, unit: "table", shared: 0, kinds: [{ id: "pool", name: "中式八球", note: "", count: 1, price: 1800, seats: 6, minutes: null }, { id: "snooker", name: "斯诺克", note: "", count: 1, price: 2500, seats: 4, minutes: null }],
    week: Array.from({ length: 7 }, () => ({ from: 0, to: 1440 })), shut: [], step: 30, least: 60, most: 240, lead: 0, ahead: 14, hold: 15, gap: 0, ask: false, live: true, line: true, address: "1234 Example Rd, Richmond", note: "可以自带球杆。",
  };
  expect((await request.post("/tuan/api/admin/shops", { headers: as(SESSION.owner), data: { slug, name: "宽屏台球（测试）", kind: "play", contact: "微信 room-test", members: ["leader@example.com"] } })).ok()).toBe(true);
  expect((await request.post(`/tuan/api/my/shops/${slug}/booking`, { headers: as(SESSION.leader), data: plan })).ok()).toBe(true);
  // (somebody plays at each table: there's a line to take a number in)
  for (const kind of ["pool", "snooker"]) expect((await request.post(`/tuan/api/my/shops/${slug}/bookings`, { headers: as(SESSION.leader), data: { key: `${word()}${word()}${word()}`, kind, place: 1, walkin: true } })).ok()).toBe(true);
  const page = await phone(browser, WIDE);
  for (const path of ["book", "line"]) {
    await page.goto(`/tuan/s/${slug}/${path}`);
    const form = page.locator("form.page-form");
    await expect(form).toBeVisible();
    const sum = form.locator(".checkout-part").last();
    await expect(sum.locator('button[type="submit"]')).toBeInViewport({ ratio: 1 });
    await beside(form.locator(".checkout-part").first(), sum, path);
    await fits(page, `wide, ${path}`);
  }
  await page.goto(`/tuan/s/${slug}`);
  await beside(page.locator(".shop-head"), page.locator(".room-main"), "a hall, then its tables");
  await fits(page, "wide, a hall");
});

for (const lang of ["zh-CN", "en-CA"]) {
  test(`the pages about the place fit a computer (${lang})`, async ({ browser }) => {
    for (const width of [900, 1280]) {
      const page = await phone(browser, { ...WIDE, viewport: { width, height: 800 }, locale: lang });
      for (const path of ["/sell", "/hall", "/privacy", "/s/nobody-here", "/"]) {
        await page.goto(`/tuan${path}`);
        await expect(page.locator("h1").first()).toBeAttached();
        await expect(places(page)).toBeVisible();
        await fits(page, `${width}, ${lang} ${path}`);
      }
      await page.context().close();
    }
  });
}
