// Every main screen, buyer's and merchant's, read by axe (the same checker and rules as the site's,
// site/tests/visual): nothing serious or critical (contrast, names, labels, roles), in either browser; and
// what a screen reader's own keys go by (T210): one main part with everything in it, headings in their
// order, and a button called by the words that are seen on it.
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import type { BoardMoved, CodesSetup } from "../../src/api.ts";
import { SESSION } from "../accounts.ts";
import { as, DAY, openDay, order, phone, putAway, start, still, storeOf, word } from "./help.ts";

test.afterEach(putAway);

/** What axe calls moderate, or doesn't ask by itself, and these pages keep to as well. */
const MORE = ["landmark-one-main", "region", "heading-order", "label-content-name-mismatch"];

/** What axe finds serious or critical on the page once nothing is moving (a card rising in is faint for a moment), one line each. */
async function serious(page: Page): Promise<string[]> {
  await still(page);
  // (a toast on its way out is fading by design; WebKit can be caught mid-fade, so it is left out)
  const found = await new AxeBuilder({ page }).exclude(".toast[data-leaving]").options({ runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"] }, rules: Object.fromEntries(MORE.map((rule) => [rule, { enabled: true }])) }).analyze();
  return found.violations.filter((one) => one.impact === "serious" || one.impact === "critical" || MORE.includes(one.id)).flatMap((one) => one.nodes.map((node) => `${one.id}: ${node.target.join(" ")} — ${node.html.slice(0, 80)}`));
}

test("a buyer's screens: home, a shop, a group buy, a good's details, kinds and own page, the cart, checkout and an order", async ({ browser, request }) => {
  test.slow(); // Run the complete series of axe scans even on slower CI machines.
  const at = await start(request);
  const id = await storeOf(request, at.slug);
  const buyer = await phone(browser);
  const scan = async (where: string) => expect(await serious(buyer), where).toEqual([]);

  // (with times to book somewhere, home has its days side by side; a shop of another kind, so there are kinds to pick from)
  await start(request, { slots: { days: [0, 1, 2, 3, 4, 5, 6], from: 660, to: 690, length: 30, cap: 9, lead: 0, ahead: 8 } }, { kind: "bakery" });
  await buyer.goto("/tuan/");
  // (the cards come once the page's data does, and rise in: the scan waits for both)
  await expect(buyer.locator("ul.deck > li").first()).toBeVisible();
  await expect(buyer.locator(".when-day").first()).toBeVisible();
  await scan("home");
  // searching: the goods found, what was typed marked
  const search = buyer.getByRole("searchbox", { name: "搜店、商品或者团购" });
  await search.fill("五常");
  await expect(buyer.locator("section[aria-labelledby='home-goods'] .good-mark").first()).toBeVisible();
  await scan("home, searching");
  await search.fill("");
  // (down its goods, the kinds by name under the search)
  await buyer.locator(".home-all").evaluate((el) => el.scrollIntoView());
  await expect(buyer.locator(".finder-kinds")).toBeVisible();
  await scan("home, down its goods");
  // 商家 (T129): the shops, and a search for one that isn't there
  await buyer.goto("/tuan/shops");
  await expect(buyer.locator(".store-cell").first()).toBeVisible();
  await scan("商家");
  await buyer.getByRole("searchbox").fill("没有这家店");
  await expect(buyer.locator(".found-none .btn")).toBeVisible();
  await scan("商家, nothing found");
  await buyer.goto(`/tuan/s/${at.slug}`);
  await expect(buyer.locator(".shop-head")).toBeVisible();
  await buyer.locator(".good-buy button.add").first().click();
  await expect(buyer.locator(".dock")).toBeVisible();
  await scan("a shop's page, with a cart");
  await buyer.getByRole("button", { name: "选重量：手切羊肉片" }).click();
  await expect(buyer.getByRole("dialog", { name: "手切羊肉片" })).toBeVisible();
  await scan("how much of one, asked over a shop's page");
  await buyer.goto(`/tuan/t/${at.id}`);
  await expect(buyer.locator(".items").first()).toBeVisible();
  await scan("a group buy");
  await buyer.locator(".item-open").first().click();
  await expect(buyer.locator(".sheet")).toBeVisible();
  await scan("a good's details");
  await buyer.keyboard.press("Escape");
  await buyer.locator(".item .add").first().click();
  await buyer.locator(".dock-cart").click();
  // (by its name: the details just closed may still be sinking away as a copy)
  await expect(buyer.getByRole("dialog", { name: "购物车" })).toBeVisible();
  await scan("the cart");
  await buyer.keyboard.press("Escape");
  await buyer.locator(".dock").getByRole("button", { name: "去结算" }).click();
  await expect(buyer.locator("form.page")).toBeVisible();
  await scan("checkout");
  await buyer.locator('form.page button[type="submit"]').click();
  await expect(buyer.locator(".problem").first()).toBeVisible();
  await scan("checkout, with what's missing said");
  // 定时开团: a group buy put up ahead, counting down to its time
  const soon = await start(request, { opensAt: Date.now() + 2 * 3_600_000 });
  await buyer.goto(soon.url);
  await expect(buyer.locator(".opening")).toBeVisible();
  await scan("a group buy about to open");

  // a good in a few kinds, one sold out
  const doc = (await (await request.get(`/tuan/api/my/offers/${id}/doc`, { headers: as(SESSION.leader) })).json()) as { offer: { title: string }; items: object[]; points: object[]; rules: object[] };
  const kinds = [{ name: "淡水珍珠项链", variant: "40cm", price: 5800, unit: "each" }, { name: "淡水珍珠项链", variant: "50cm", price: 6600, unit: "each", stock: 0 }];
  const saved = await request.post(`/tuan/api/my/offers/${id}/doc`, { headers: as(SESSION.leader), data: { title: doc.offer.title, note: "", closesAt: Date.now() + DAY, roster: "off", items: kinds, points: doc.points.map(({ used: _used, ...point }: { used?: boolean }) => point), rules: doc.rules.map(({ used: _used, ...rule }: { used?: boolean }) => rule), open: true } });
  expect(saved.ok(), await saved.text()).toBe(true);
  await buyer.goto(`/tuan/t/${id}`);
  await expect(buyer.locator(".opts")).toBeVisible();
  await scan("a good's kinds");

  // an order, opened with the phone's last four
  const placed = await order(request, at.id, { name: "王小美", phone: "604 555 0101" }, [["五常大米 10kg", 1000]]);
  await buyer.goto(`/tuan/o/${placed.order.code}`);
  await buyer.fill('input[name="tail"]', "0101");
  await scan("an order, asking for the phone's last four");
  await buyer.getByRole("button", { name: "打开" }).click();
  await expect(buyer.locator(".track")).toBeVisible();
  await scan("an order");
  // in their hands: the way to review it, then the review on the shop's page
  expect((await request.post(`/tuan/api/my/orders/${placed.order.code}`, { headers: as(SESSION.leader), data: { do: "picked", on: true } })).ok()).toBe(true);
  await buyer.reload();
  await buyer.getByRole("radio", { name: "4 星" }).check();
  await scan("an order's review, being written");
  await buyer.getByRole("button", { name: "发表评价" }).click();
  await expect(buyer.locator(".review")).toBeVisible();
  await scan("an order with its review");
  // 订单有问题: the sheet that says what went wrong, then the order with it
  await buyer.getByRole("button", { name: "这一单有问题？" }).click();
  await buyer.getByRole("radio", { name: "少了东西" }).check();
  await scan("an order's problem, being raised");
  await buyer.getByRole("button", { name: "告诉商家" }).click();
  await expect(buyer.getByRole("heading", { name: "你反馈的问题" })).toBeVisible();
  await scan("an order with its problem");
  await buyer.goto(`/tuan/s/${at.slug}`);
  await expect(buyer.locator("#reviews .review")).toHaveCount(1);
  await scan("a shop's page with a review");
  // the good's own page, with what its buyer said
  await buyer.goto(`/tuan/t/${at.id}/${placed.order.lines[0].itemId}`);
  await expect(buyer.locator("#good-reviews .review")).toHaveCount(1);
  await scan("a good's own page");
  // the app's other two places: 我的, the carts
  await buyer.goto("/tuan/me");
  await expect(buyer.locator(".mine-ticket, .me-past .me-order").first()).toBeVisible();
  // (its medals come a moment later, and rise in one after another)
  await expect(buyer.locator(".badge-cell").last()).toBeVisible();
  await scan("我的");
  await buyer.goto("/tuan/cart");
  await expect(buyer.locator(".me-cart, .me-none").first()).toBeVisible();
  await expect(buyer.locator(".deal-ghost")).toHaveCount(0);
  await scan("the carts");
  // 开店, for whoever might open a shop: its films picked, and its questions opened
  await buyer.goto("/tuan/sell");
  await expect(buyer.locator(".sell-video")).toBeVisible();
  await buyer.getByRole("button", { name: "卖出第一单", exact: true }).click();
  await buyer.locator(".sell-q summary").first().click();
  await scan("开店");
  // and the halls' page (T94)
  await buyer.goto("/tuan/hall");
  await expect(buyer.locator(".hall-step")).toHaveCount(7);
  await scan("台球厅的页");
});

test("a buyer's screens on a computer (T99): home, a shop, a good, a group buy and checkout", async ({ browser, request }) => {
  const at = await start(request);
  const id = await storeOf(request, at.slug, 8);
  const page = await phone(browser, { viewport: { width: 1280, height: 800 }, hasTouch: false, isMobile: false });
  const scan = async (where: string) => expect(await serious(page), where).toEqual([]);
  await page.goto("/tuan/");
  await expect(page.locator("ul.deck > li").first()).toBeVisible();
  await scan("home");
  await page.goto("/tuan/shops");
  await expect(page.locator(".store-cell").first()).toBeVisible();
  await scan("商家");
  await page.goto(`/tuan/s/${at.slug}`);
  await page.locator(".good-buy button.add").first().click();
  await expect(page.locator(".dock")).toBeVisible();
  await scan("a shop's page, with a cart");
  await page.locator(".good-cell a.good").first().click();
  await expect(page.locator(".page-good")).toBeVisible();
  await page.locator(".detail-more .goods-row").hover();
  await expect(page.locator(".row-arrow").last()).toBeVisible();
  await scan("a good's page, a row's arrows out");
  await page.goto(`/tuan/t/${id}?go=checkout`);
  await expect(page.locator("form.page-form")).toBeVisible();
  await page.locator('form.page-form button[type="submit"]').click();
  await expect(page.locator(".problem").first()).toBeVisible();
  await scan("checkout, with what's missing said");
  await page.goto(at.url);
  await expect(page.locator(".item").first()).toBeVisible();
  await scan("a group buy");
});

test("a merchant's shop skeleton has no serious accessibility findings", async ({ browser, request }) => {
  const { slug } = await start(request);
  const page = await phone(browser, { session: SESSION.leader });
  let release!: () => void;
  const hold = new Promise<void>((resolve) => { release = resolve; });
  await page.route(`**/api/my/shops/${slug}`, async (route) => {
    await hold;
    await route.continue();
  });
  try {
    await page.goto(`/tuan/my/s/${slug}`);
    const skeleton = page.locator('[aria-busy="true"]');
    await expect(skeleton).toBeVisible();
    await expect(skeleton).toHaveAccessibleName("正在打开");
    expect(await serious(page)).toEqual([]);
  } finally {
    release();
  }
  await page.locator("summary").getByText("店铺资料", { exact: true }).click();
  await expect(page.locator('[name="shopname"]')).toBeVisible();
  await page.context().close();
});

test("a merchant's screens: their home, a group buy's orders and sheets, the editor, dressing a shop", async ({ browser, request, browserName }) => {
  test.slow(); // Run the complete series of axe scans even on slower CI machines.
  const at = await start(request);
  await order(request, at.id, { name: "王小美", phone: "604 555 0101" }, [["五常大米 10kg", 1000]]);
  const page = await phone(browser, { session: SESSION.leader });
  const scan = async (where: string) => expect(await serious(page), where).toEqual([]);

  // (a review to answer: an order handed over, reviewed by its buyer)
  const reviewed = await order(request, at.id, { name: "李先生", phone: "604 555 0102" }, [["五常大米 10kg", 1000]]);
  expect((await request.post(`/tuan/api/my/orders/${reviewed.order.code}`, { headers: as(SESSION.leader), data: { do: "picked", on: true } })).ok()).toBe(true);
  expect((await request.post(`/tuan/api/orders/${reviewed.order.code}/review`, { headers: { "x-tail": "0102" }, data: { stars: 5, words: "很好" } })).ok()).toBe(true);
  await page.goto(`/tuan/my?shop=${at.slug}`);
  await expect(page.locator(".wb-todo")).toBeVisible();
  await scan("商家后台: today");
  await page.locator(".tabbar-tab", { hasText: "订单" }).click();
  await expect(page.locator(".wb-order").first()).toBeVisible();
  await still(page);
  await scan("商家后台: the orders");
  await page.locator(".tabbar-tab", { hasText: "商品" }).click();
  await expect(page.locator(".wb-ways")).toBeVisible();
  await still(page);
  await scan("商家后台: the goods");
  await page.locator(".wb-shop").click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await scan("商家后台: another shop");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.locator(".tabbar-tab", { hasText: "店铺" }).click();
  await expect(page.locator(".wb-card")).toBeVisible();
  await still(page);
  await scan("商家后台: the shop");
  await page.getByRole("button", { name: /^评价/ }).click();
  await expect(page.locator(".sheet .review")).toHaveCount(1);
  await scan("a shop's reviews to answer");
  await page.keyboard.press("Escape");
  // (订单有问题: that buyer says something was missing)
  expect((await request.post(`/tuan/api/orders/${reviewed.order.code}/issue`, { headers: { "x-tail": "0102" }, data: { kind: "missing", words: "少了一袋" } })).ok()).toBe(true);
  await page.goto(`/tuan/my/t/${at.id}`);
  await page.getByRole("button", { name: "更多工具" }).click();
  await expect(page.locator(".stats")).toBeVisible();
  await expect(page.locator(".issue")).toHaveCount(1);
  await scan("a group buy's orders");
  await page.locator(".issue").getByRole("button", { name: "回复", exact: true }).click();
  await expect(page.locator(".sheet")).toBeVisible();
  await scan("a problem's answer");
  await page.keyboard.press("Escape");
  await expect(page.locator(".sheet")).toHaveCount(0);
  // 订单动态: an order's timeline
  await page.locator(".order", { has: page.locator(".issue") }).getByRole("button", { name: "更多", exact: true }).click();
  await page.locator(".order", { has: page.locator(".issue") }).getByRole("button", { name: "订单动态" }).click();
  await expect(page.locator(".sheet .timeline-step").first()).toBeVisible();
  await scan("an order's timeline");
  await page.keyboard.press("Escape");
  await expect(page.locator(".sheet")).toHaveCount(0);
  await page.getByRole("button", { name: "备货单" }).click();
  await scan("its sheet of goods");
  await page.getByRole("button", { name: "分拣单" }).click();
  await scan("its sheet of places");
  await page.goto(`/tuan/my/new/${at.slug}`);
  await expect(page.locator('input[name="title"]')).toBeVisible();
  await scan("the editor");
  await page.getByRole("button", { name: "加商品" }).click();
  await expect(page.locator(".sheet")).toBeVisible();
  await scan("a good's sheet in the editor");
  await page.goto(`/tuan/my/s/${at.slug}`);
  await expect(page.locator(".panel").first()).toBeVisible();
  await scan("dressing a shop");
  for (const section of ["店铺资料", "收款和许可", "集点卡和邀请有礼", "每日小结"]) {
    await page.locator("summary").getByText(section, { exact: true }).click();
    await scan(section);
  }
  // 店铺公告: the notice being written, with how buyers will see it
  await page.locator("summary").getByText("公告", { exact: true }).click();
  await page.getByRole("checkbox", { name: /在店铺页顶上挂一条公告/ }).check();
  await page.locator('textarea[name="notice-text"]').fill("本周六休息");
  await expect(page.locator(".panel .announce")).toBeVisible();
  await scan("a shop's notice, being written");
  // 定时开团: a group buy put up ahead, as its merchant sees it, asked whether to open it now, and its time in the editor
  const soon = await start(request, { opensAt: Date.now() + 2 * 3_600_000 });
  await page.goto(`/tuan/my/t/${soon.id}`);
  await expect(page.getByRole("button", { name: "现在就开团" })).toBeVisible();
  await scan("a merchant's group buy about to open");
  await page.getByRole("button", { name: "现在就开团" }).click();
  await expect(page.locator(".sheet")).toBeVisible();
  await scan("asking whether to open it now");
  await page.goto(`/tuan/my/t/${soon.id}/edit`);
  await expect(page.locator('input[name="opens"]')).toBeVisible();
  await scan("the editor, with an opening time");
  // 收款对账: a notice pasted and matched
  await page.goto(`/tuan/my/s/${at.slug}/pay`);
  await scan("matching payments, empty");
  await page.locator('textarea[name="paste"]').fill(`INTERAC e-Transfer: You've received $38.00 from JANE DOE and it has been automatically deposited.\nMessage: nothing\nReference Number: C1AxPq7mNd2k`);
  await page.getByRole("button", { name: "对一对" }).click();
  await expect(page.locator(".pay-row")).toHaveCount(1);
  await scan("payments matched to orders");
  // 销售报表
  await page.goto(`/tuan/my/s/${at.slug}/report`);
  await expect(page.locator(".rep-bar")).toHaveCount(12);
  await scan("a shop's sales report");
  // 店员账号: the shop's helpers, under its details; and the shop as a helper sees it (each engine's helper is an account of its own)
  const helping = browserName === "webkit" ? { session: SESSION.helper2, email: "helper2@example.com" } : { session: SESSION.helper, email: "helper@example.com" };
  expect((await request.post(`/tuan/api/my/shops/${at.slug}/helpers`, { headers: as(SESSION.leader), data: { do: "add", email: helping.email } })).ok()).toBe(true);
  await page.goto(`/tuan/my/s/${at.slug}`);
  await page.locator("summary").getByText("店员", { exact: true }).click();
  await expect(page.locator(".helpers li")).toHaveCount(1);
  await page.locator(".helpers").scrollIntoViewIfNeeded();
  await scan("a shop's helpers");
  // (on a computer its own page stands beside its settings: T97)
  const small = page.viewportSize()!;
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto(`/tuan/my/s/${at.slug}`);
  await expect(page.frameLocator(".mirror iframe").locator(".shop-head h1")).toBeVisible();
  await scan("a shop's settings, its page beside them");
  await page.setViewportSize(small);
  const helper = await phone(browser, { session: helping.session });
  await helper.goto(`/tuan/my?shop=${at.slug}`);
  await expect(helper.locator(".chip", { hasText: "店员" })).toBeVisible();
  expect(await serious(helper), "a helper's home").toEqual([]);
  await helper.goto(`/tuan/my/t/${at.id}`);
  await expect(helper.locator(".order").first()).toBeVisible();
  expect(await serious(helper), "a group buy's orders, as a helper").toEqual([]);
  expect((await request.post(`/tuan/api/my/shops/${at.slug}/helpers`, { headers: as(SESSION.leader), data: { do: "remove", email: helping.email } })).ok()).toBe(true);

  // asking to open a shop: the way in, signing in first (signed out), then each step, signed in (nothing is sent)
  const visitor = await phone(browser, { session: SESSION.visitor });
  await visitor.goto("/tuan/my");
  await expect(visitor.locator(".apply-intro")).toBeVisible();
  expect(await serious(visitor), "the way in to asking for a shop").toEqual([]);
  const out = await phone(browser);
  await out.goto("/tuan/my");
  await expect(out.locator(".apply-ask")).toBeVisible();
  expect(await serious(out), "the merchant's home, signed out").toEqual([]);
  await out.goto("/tuan/my/apply");
  await expect(out.getByRole("heading", { name: "先登录" })).toBeVisible();
  expect(await serious(out), "asking for a shop, signed out: signing in first").toEqual([]);
  const look = async (where: string) => expect(await serious(visitor), where).toEqual([]);
  await visitor.goto("/tuan/my/apply");
  await expect(visitor.locator(".kind-tiles")).toBeVisible();
  await look("asking for a shop: what it sells");
  await visitor.getByRole("button", { name: "农场" }).click();
  await expect(visitor.locator('[name="shopname"]')).toBeVisible();
  await visitor.locator('[name="shopname"]').fill("山上农场");
  await look("asking for a shop: its name and link");
  await visitor.locator('[name="slug"]').fill("hill-farm-a11y");
  await visitor.locator(".wiz-more summary").click();
  await expect(visitor.locator('[name="email"]')).toBeVisible();
  await look("asking for a shop: reaching it and paying");
  await visitor.getByRole("button", { name: "跳过" }).click();
  await expect(visitor.locator('[name="note"]')).toBeVisible();
  await look("asking for a shop: the last step");
});

test("在线预约 (T80): a hall's page, booking a table and its ticket; the board, its sheets and its settings", async ({ browser, request }) => {
  test.slow();
  const slug = `hall-${word()}`;
  const made = await request.post("/tuan/api/admin/shops", { headers: as(SESSION.owner), data: { slug, name: "八号台球（测试）", kind: "play", contact: "微信 hall-test", members: ["leader@example.com"] } });
  expect(made.ok(), await made.text()).toBe(true);
  const plan = {
    on: true, unit: "table", shared: 0, kinds: [{ id: "pool", name: "中式八球", note: "", count: 4, price: 1800, seats: 6, minutes: null }, { id: "snooker", name: "斯诺克", note: "请穿软底鞋", count: 1, price: 2500, seats: 4, minutes: null }],
    week: Array.from({ length: 7 }, () => ({ from: 0, to: 1440 })), shut: [], step: 30, least: 60, most: 240, lead: 0, ahead: 14, hold: 15, gap: 0, ask: false, live: true, address: "1234 Example Rd, Richmond", note: "可以自带球杆。",
  };
  const saved = await request.post(`/tuan/api/my/shops/${slug}/booking`, { headers: as(SESSION.leader), data: plan });
  expect(saved.ok(), await saved.text()).toBe(true);
  const note = (minutes: number, more: Record<string, unknown>) => request.post(`/tuan/api/my/shops/${slug}/bookings`, { headers: as(SESSION.leader), data: { key: `${word()}${word()}${word()}`, kind: "pool", minutes: 60, at: Date.now() + minutes * 60_000, name: "王小明", phone: "604-555-0177", people: 3, ...more } });
  // one due, one late, one in use, one past its end
  expect((await note(10, { place: 1 })).ok()).toBe(true);
  expect((await note(-5, { place: 2, name: "陈太" })).ok()).toBe(true);
  expect((await note(0, { place: 3, walkin: true })).ok()).toBe(true);
  const over = (await (await note(-70, { kind: "snooker", place: 1, name: "阿杰" })).json()) as { booking: { code: string } };
  expect((await request.post(`/tuan/api/my/bookings/${over.booking.code}`, { headers: as(SESSION.leader), data: { do: "here" } })).ok()).toBe(true);

  const buyer = await phone(browser, { extraHTTPHeaders: { "cf-connecting-ip": "198.51.100.77" } });
  const read = async (page: Page, where: string) => expect(await serious(page), where).toEqual([]);
  await buyer.goto(`/tuan/s/${slug}`);
  await expect(buyer.locator(".book-card")).toBeVisible();
  await read(buyer, "a hall's page");
  await buyer.locator(".book-card .btn-primary").click();
  await buyer.locator(".slot-day").nth(1).click();
  await buyer.locator(".book-slot").nth(20).click();
  await read(buyer, "booking");
  await buyer.fill('input[name="name"]', "林小姐");
  await buyer.fill('input[name="phone"]', "604 555 0142");
  await buyer.locator('button[type="submit"]').click();
  await expect(buyer.locator(".ticket")).toBeVisible();
  await read(buyer, "a booking's ticket");

  const page = await phone(browser, { session: SESSION.leader });
  await page.goto(`/tuan/my/s/${slug}/bookings`);
  for (const state of ["soon", "late", "busy", "over", "free"]) await expect(page.locator(`.board-tile[data-state="${state}"]`).first()).toBeVisible();
  await read(page, "the board");
  for (const state of ["late", "busy", "over", "free"]) {
    await page.locator(`.board-tile[data-state="${state}"]`).first().click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await read(page, `the board, a ${state} table open`);
    await page.keyboard.press("Escape");
    await expect(page.locator(".scrim")).toHaveCount(0);
  }
  await page.locator(".seg-btn").nth(1).click();
  await expect(page.locator(".timeline")).toBeVisible();
  await read(page, "the day across");
  await page.locator(".seg-btn").nth(2).click();
  await expect(page.locator(".board-list li").first()).toBeVisible();
  await read(page, "the day's list");
  await page.goto(`/tuan/my/s/${slug}/booking`);
  await expect(page.locator(".plan-form")).toBeVisible();
  await page.locator(".plan-form details summary").click();
  await read(page, "its settings");
});

test("排队等位 (T85): a full hall's page, taking a number, waiting and called; the board's line and its sheets", async ({ browser, request }) => {
  test.slow();
  const slug = `line-${word()}`;
  const made = await request.post("/tuan/api/admin/shops", { headers: as(SESSION.owner), data: { slug, name: "八号台球（测试）", kind: "play", contact: "微信 hall-test", members: ["leader@example.com"] } });
  expect(made.ok(), await made.text()).toBe(true);
  const plan = {
    on: true, unit: "table", shared: 0, kinds: [{ id: "pool", name: "中式八球", note: "", count: 1, price: 1800, seats: 6, minutes: null }, { id: "snooker", name: "斯诺克", note: "请穿软底鞋", count: 1, price: 2500, seats: 4, minutes: null }],
    week: Array.from({ length: 7 }, () => ({ from: 0, to: 1440 })), shut: [], step: 30, least: 60, most: 240, lead: 0, ahead: 14, hold: 15, gap: 0, ask: false, live: true, line: true, address: "1234 Example Rd, Richmond", note: "",
  };
  const saved = await request.post(`/tuan/api/my/shops/${slug}/booking`, { headers: as(SESSION.leader), data: plan });
  expect(saved.ok(), await saved.text()).toBe(true);
  const key = () => `${word()}${word()}${word()}`;
  const net = { "cf-connecting-ip": "198.51.100.80" };
  expect((await request.post(`/tuan/api/my/shops/${slug}/bookings`, { headers: as(SESSION.leader), data: { key: key(), kind: "pool", place: 1, walkin: true, minutes: 60 } })).ok()).toBe(true);
  for (const [n, name] of ["周老师", "Kevin"].entries()) expect((await request.post(`/tuan/api/shops/${slug}/line`, { headers: net, data: { key: key(), kind: "pool", people: 2, name, phone: `604555019${n}` } })).ok()).toBe(true);

  const read = async (page: Page, where: string) => expect(await serious(page), where).toEqual([]);
  const buyer = await phone(browser, { extraHTTPHeaders: net });
  await buyer.goto(`/tuan/s/${slug}`);
  await expect(buyer.locator(".wait-here")).toBeVisible();
  await read(buyer, "a full hall's page");
  await buyer.locator(".wait-here a").click();
  await buyer.locator(".book-kind").nth(1).click();
  await read(buyer, "a table that's free");
  await buyer.locator(".book-kind").first().click();
  await buyer.fill('input[name="name"]', "林小姐");
  await buyer.fill('input[name="phone"]', "604 555 0142");
  await read(buyer, "taking a number");
  await buyer.locator('button[type="submit"]').click();
  await expect(buyer.locator(".queue")).toBeVisible();
  await read(buyer, "a number, waiting");
  await buyer.goto("/tuan/me");
  await expect(buyer.locator(".mine-ticket")).toBeVisible();

  const page = await phone(browser, { session: SESSION.leader });
  await page.goto(`/tuan/my/s/${slug}/bookings`);
  const row = page.locator(".board-line > ul > li", { hasText: "林小姐" });
  await row.locator(".minding-acts .btn").click();
  await expect(row.locator(".btn-primary")).toBeVisible();
  await read(page, "the board's line");
  await row.locator(".minding-what").click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await read(page, "one of them");
  await page.keyboard.press("Escape");
  await expect(page.locator(".scrim")).toHaveCount(0);
  await buyer.evaluate(() => void document.dispatchEvent(new Event("visibilitychange")));
  await expect(buyer.locator(".called")).toBeVisible();
  await read(buyer, "called, over another page");
  await buyer.locator(".called a").click();
  await expect(buyer.locator(".ticket[data-called]")).toBeVisible();
  await read(buyer, "a number, called");
  await row.locator(".btn-quiet").click();
  await page.locator(".board-line details summary").click();
  await read(page, "one passed over");
});

test("台面 (T86): the home of a hall that lists no goods, its report, and the screen on its wall", async ({ browser, request }) => {
  const slug = `floor-${word()}`;
  // (an example one: a day, a week and a year of bookings are there at once)
  const made = await request.post("/tuan/api/admin/shops", { headers: as(SESSION.owner), data: { slug, demo: true, name: "八号台球（测试）", kind: "play", contact: "微信 hall-test", members: ["leader@example.com"] } });
  expect(made.ok(), await made.text()).toBe(true);
  const plan = {
    on: true, unit: "table", shared: 0, kinds: [{ id: "pool", name: "中式八球", note: "", count: 4, price: 1800, seats: 6, minutes: null }, { id: "snooker", name: "斯诺克", note: "", count: 2, price: 2500, seats: 4, minutes: null }],
    week: Array.from({ length: 7 }, () => ({ from: 0, to: 1440 })), shut: [], step: 30, least: 60, most: 240, lead: 0, ahead: 14, hold: 15, gap: 0, ask: false, live: true, line: true, address: "", note: "",
  };
  const saved = await request.post(`/tuan/api/my/shops/${slug}/booking`, { headers: as(SESSION.leader), data: plan });
  expect(saved.ok(), await saved.text()).toBe(true);
  const read = async (page: Page, where: string) => expect(await serious(page), where).toEqual([]);
  const page = await phone(browser, { session: SESSION.leader });
  // (as its own people see it: with the first steps, too)
  await page.goto(`/tuan/my?shop=${slug}`);
  await expect(page.locator(".floor-now")).toBeVisible();
  await expect(page.locator(".setup")).toBeVisible();
  await read(page, "a hall's home");
  await page.locator(".wb-sales").click();
  await expect(page.locator(".rep-hours")).toBeVisible();
  await read(page, "a hall's report");
  await page.goto(`/tuan/my/orders?shop=${slug}`);
  await expect(page.getByText("这家店只接预约")).toBeVisible();
  await read(page, "its orders page, asked for by its address");
  // 店里的大屏 (T87): what it's for, then the screen itself with a number called, on a TV and on a phone
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto(`/tuan/my/s/${slug}/screen?intro`);
  await expect(page.getByRole("dialog")).toBeVisible();
  await read(page, "what the screen is for");
  await page.keyboard.press("Escape");
  await expect(page.locator(".scrim")).toHaveCount(0);
  await expect(page.locator(".screen-call")).toBeVisible();
  await read(page, "the screen on the wall");
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.locator('.screen[data-lies="phone"]')).toBeVisible();
  await read(page, "the screen on a phone");
});

test("桌码 (T91): a table's page, its bill opened and something asked for; the desk, a table's sheet and its bill; the settings", async ({ browser, request }) => {
  const slug = `table-${word()}`;
  const made = await request.post("/tuan/api/admin/shops", { headers: as(SESSION.owner), data: { slug, name: "八号台球（测试）", kind: "play", contact: "微信 hall-test", members: ["leader@example.com"] } });
  expect(made.ok(), await made.text()).toBe(true);
  const plan = {
    on: true, unit: "table", shared: 0, kinds: [{ id: "pool", name: "中式八球", note: "", count: 4, price: 1800, seats: 6, minutes: null }],
    week: Array.from({ length: 7 }, () => ({ from: 0, to: 1440 })), shut: [], step: 30, least: 60, most: 240, lead: 0, ahead: 14, hold: 15, gap: 0, ask: false, live: true, line: false, address: "", note: "",
  };
  expect((await request.post(`/tuan/api/my/shops/${slug}/booking`, { headers: as(SESSION.leader), data: plan })).ok()).toBe(true);
  const listed = await request.post(`/tuan/api/my/shops/${slug}/codes`, { headers: as(SESSION.leader), data: { on: true, menu: [{ id: "coke", name: "可乐", price: 250 }, { id: "nuts", name: "花生", price: 400 }, { id: "beer", name: "啤酒", price: 700, out: true }] } });
  const { mark } = ((await listed.json()) as CodesSetup).codes!;
  // (opened till ten minutes from now: its last minutes are lit)
  const opened = await request.post(`/tuan/api/my/shops/${slug}/bookings`, { headers: as(SESSION.leader), data: { key: `${word()}${word()}${word()}`, kind: "pool", place: 2, walkin: true, minutes: 60 } });
  const { code } = ((await opened.json()) as BoardMoved).booking;
  expect((await request.post(`/tuan/api/my/bookings/${code}`, { headers: as(SESSION.leader), data: { do: "until", end: Date.now() + 10 * 60_000 } })).ok()).toBe(true);
  const read = async (page: Page, where: string) => expect(await serious(page), where).toEqual([]);

  const guest = await phone(browser, { extraHTTPHeaders: { "cf-connecting-ip": "198.51.100.84" } });
  await guest.goto(`/tuan/s/${slug}/${mark}-pool-1`);
  await expect(guest.locator(".felt")).toBeVisible();
  await read(guest, "a table nobody has started");
  await guest.goto(`/tuan/s/${slug}/${mark}-pool-2`);
  await expect(guest.locator(".felt-line strong")).toBeVisible();
  await guest.locator(".felt-check summary").click();
  await guest.locator(".table-menu .add").first().click();
  await expect(guest.locator(".dock")).toBeVisible();
  await read(guest, "a table in use, something picked");
  await guest.locator(".dock .btn-primary").click();
  await expect(guest.locator(".table-wanted li")).toBeVisible();
  await guest.locator(".table-ask").first().click();
  await expect(guest.locator('.table-ask[aria-pressed="true"]')).toBeVisible();
  await read(guest, "asked for");

  const page = await phone(browser, { session: SESSION.leader });
  await page.goto(`/tuan/my/s/${slug}/bookings`);
  await expect(page.locator(".want-place").first()).toBeVisible();
  await read(page, "the desk, with a table that wants things");
  await page.locator(".minding-what").first().click();
  await page.getByRole("dialog").getByRole("button", { name: "送到了" }).click();
  await expect(page.locator(".bill-extras li")).toBeVisible();
  await page.locator(".bill-extras summary").click();
  await read(page, "its sheet, with what else is on the bill");
  await page.getByRole("dialog").getByRole("button", { name: "结台" }).click();
  await expect(page.locator(".bill-pieces")).toBeVisible();
  await read(page, "its bill");
  await page.goto(`/tuan/my/s/${slug}/codes`);
  await expect(page.locator(".poster-img")).toBeVisible();
  await read(page, "the codes' settings");
  await page.locator(".board-row").nth(1).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await read(page, "one thing on the list");
});

test("定制 (T83): a shop's page, asking for a cake and its ticket; the shop's list, one of them, naming its price, and its settings", async ({ browser, request }) => {
  test.slow();
  const slug = `cake-${word()}`;
  const made = await request.post("/tuan/api/admin/shops", { headers: as(SESSION.owner), data: { slug, name: "云朵烘焙（测试）", kind: "bakery", contact: "微信 cake-test", pay: "e-Transfer: pay@example.com", members: ["leader@example.com"] } });
  expect(made.ok(), await made.text()).toBe(true);
  const plan = {
    on: true, lead: 2, ahead: 60, week: Array.from({ length: 7 }, () => true), shut: [], most: 0, deposit: 50, pickup: true, delivery: true, address: "123 Example St, Burnaby", note: "取货前一天会联系你",
    kinds: [{ id: "cake", name: "定制蛋糕", note: "图案可以照着你的图来做", from: 6800, photos: [], asks: [{ id: "size", kind: "one", name: "尺寸", must: true, choices: [{ name: "6 寸", add: 0 }, { name: "8 寸", add: 2000 }] }, { id: "says", kind: "text", name: "蛋糕上写什么", must: false, choices: [] }] }, { id: "cookie", name: "定制饼干", note: "", from: null, photos: [], asks: [] }],
  };
  const saved = await request.post(`/tuan/api/my/shops/${slug}/custom`, { headers: as(SESSION.leader), data: plan });
  expect(saved.ok(), await saved.text()).toBe(true);
  const read = async (page: Page, where: string) => expect(await serious(page), where).toEqual([]);

  const buyer = await phone(browser, { extraHTTPHeaders: { "cf-connecting-ip": "198.51.100.78" } });
  await buyer.goto(`/tuan/s/${slug}`);
  await expect(buyer.locator(".made-panel")).toBeVisible();
  await read(buyer, "a shop that makes to order");
  await buyer.locator(".made-panel .btn-primary").click();
  await buyer.locator('button[type="submit"]').click();
  await expect(buyer.locator('[role="alert"]').first()).toBeVisible();
  await read(buyer, "asking, with things missing");
  await buyer.locator('textarea[name="words"]').fill("一只小兔子，粉色的");
  await buyer.locator(".made-pick").nth(1).click();
  await (await openDay(buyer, 2)).click();
  await buyer.fill('input[name="name"]', "林小姐");
  await buyer.fill('input[name="phone"]', "604 555 0143");
  await read(buyer, "asking");
  await buyer.locator('button[type="submit"]').click();
  await expect(buyer.locator(".ticket")).toBeVisible();
  await buyer.locator('textarea[name="talk"]').fill("耳朵想要长一点");
  await buyer.locator(".talk-send").click();
  await expect(buyer.locator(".talk-mine")).toBeVisible();
  await read(buyer, "its ticket");

  const page = await phone(browser, { session: SESSION.leader });
  await page.goto(`/tuan/my/s/${slug}/customs`);
  await expect(page.locator(".wb-order")).toBeVisible();
  await read(page, "what the shop's been asked for");
  await page.locator(".wb-order-act").click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.getByRole("dialog").locator('[aria-expanded="false"]').click();
  await read(page, "naming a price");
  await page.locator(".sheet-foot .btn-primary").click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await read(page, "one of them, priced");
  await buyer.reload();
  await expect(buyer.locator(".made-quote")).toBeVisible();
  await read(buyer, "the price to say yes to");
  await page.goto(`/tuan/my/s/${slug}/custom`);
  await page.locator(".board-row").first().click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await read(page, "what it asks about a cake");
  await page.keyboard.press("Escape");
  await expect(page.locator(".scrim")).toHaveCount(0);
  await read(page, "its settings");
});
