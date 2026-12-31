// The buyer's pages on a phone, against the real Worker: a merchant's group buy is there (made
// through the API, as the merchant's own pages will), a buyer picks counted goods and something
// sold by weight, checks out for pickup or delivery, has their order, changes it, cancels it; a
// second phone needs the phone number's last four digits; something sells out while it sits in a
// cart; and the pages keep to the site's rules for small screens. Each phone is its own browser
// context, so each has its own storage.
import { expect, test, type Page } from "@playwright/test";
import type { OfferPage } from "../../src/api";
import { makeCode } from "../../src/engine/ids.ts";
import { vancouverDay, vancouverTime } from "../../src/engine/time.ts";
import { SESSION } from "../accounts.ts";
import { JPEG_BASE64 } from "../photo.ts";
import { offerDoc } from "../sample.ts";
import { as, catchCopies, copied, DAY, fits, offerOf, order, ORDER_URL, phone, putAway, sheets, start, storeOf, typeWho, unfold, WECHAT, word } from "./help.ts";

test.afterEach(putAway);

const add = (page: Page, name: string) => page.getByRole("button", { name: `加一份 ${name}` }).click();
const more = (page: Page, name: string) => page.locator(".items").getByRole("button", { name: `增加 ${name}` }).click();
const less = (page: Page, name: string) => page.locator(".items").getByRole("button", { name: `减少 ${name}` }).click();
const row = (page: Page, name: string) => page.locator(".item", { hasText: name });
const dock = (page: Page) => page.locator(".dock");
const toCheckout = async (page: Page) => {
  await dock(page).getByRole("button", { name: "去结算" }).click();
  await expect(page.locator("form.page")).toBeVisible();
};
const choose = (page: Page, place: string) => page.locator(".choice", { hasText: place }).click();
const send = (page: Page) => page.locator('form.page button[type="submit"]').click();
const codeOf = async (page: Page) => (await page.locator(".ticket .code").innerText()).trim();

/** One bag of rice, picked up in west Vancouver; ends on the order's page. Returns the order's code. */
async function orderRice(page: Page, url: string, who = { name: "小林", phone: "604 555 0188" }): Promise<string> {
  await page.goto(url);
  await add(page, "五常大米 10kg");
  await toCheckout(page);
  await choose(page, "温哥华西区");
  await typeWho(page, who.name, who.phone);
  await send(page);
  await expect(page).toHaveURL(ORDER_URL);
  return codeOf(page);
}

test("立即购买: six taps from home search to a pickup order", async ({ browser, request }) => {
  const { url } = await start(request, { closesAt: Date.now() + 3_600_000 });
  const page = await phone(browser, { viewport: { width: 390, height: 844 } });
  const shot = async (name: string) => test.info().attach(name, { body: await page.screenshot({ scale: "css", animations: "disabled" }), contentType: "image/png" });
  await page.goto("/tuan/");
  const search = page.getByRole("searchbox");
  await search.click();
  await search.fill("黄小米");
  await page.locator(".good-cell", { hasText: "黄小米" }).locator(`a[href^="${url}/"]`).click();
  const buy = dock(page).getByRole("button", { name: "立即购买" });
  await expect(buy).toBeVisible();
  await fits(page, "buy now");
  await shot("good");
  await buy.click();
  await expect(page.locator(".sum-lines-pics > li")).toHaveText([/黄小米 2lb/]);
  await fits(page, "direct checkout");
  await choose(page, "大学区");
  await expect(page.locator('input[name="pickup"]')).toHaveCount(0);
  await expect(page.getByRole("button", { name: /大学区.*换一个/ })).toBeVisible();
  const name = page.locator('input[name="name"]');
  await expect(name).toBeFocused();
  await expect(name).toBeInViewport();
  await fits(page, "chosen pickup");
  await shot("checkout");
  await page.keyboard.insertText("小林");
  await page.locator('input[name="phone"]').click();
  await page.keyboard.insertText("6045550188");
  await send(page);
  await expect(page).toHaveURL(ORDER_URL);
  await expect(page.getByRole("heading", { name: "自提 · 大学区" })).toBeVisible();

  await page.goto(url);
  await add(page, "五常大米 10kg");
  await toCheckout(page);
  await choose(page, "本拿比");
  await expect(page.locator(".who-card")).toContainText("小林");
  await expect(dock(page).locator('button[type="submit"]')).toBeFocused();
  await fits(page, "returning buyer");
});

test("a single pickup point needs no tap, and buy now keeps the cart and takes the least weight", async ({ browser, request }) => {
  const { id, url } = await start(request, { points: offerDoc(Date.now() + DAY).points.slice(0, 1), rules: [] });
  const offer = await offerOf(request, id);
  const page = await phone(browser);
  await page.goto(url);
  await add(page, "五常大米 10kg");
  const lamb = offer.items.find((item) => item.name === "手切羊肉片")!;
  await page.goto(`${url}/${lamb.id}`);
  await expect(dock(page).locator(".btn-quiet")).toHaveText("立即购买");
  await fits(page, "buy now with a cart");
  await dock(page).getByRole("button", { name: "立即购买" }).click();
  await expect(page.locator(".sum-lines-pics > li")).toHaveText([/五常大米/, /手切羊肉片/]);
  await expect(page.locator(".sums-total")).toContainText("$54.99");
  await expect(page.locator(".choices strong")).toHaveText("温哥华西区");
  await expect(page.locator(".choices input, .choices button")).toHaveCount(0);
  await fits(page, "single pickup");
  await typeWho(page, "小林", "6045550188");
  await send(page);
  await expect(page.getByRole("heading", { name: "自提 · 温哥华西区" })).toBeVisible();
});

test("示例店: marked on home and linked from 开店, with a cart that checks out as a demo and a back office to look at", async ({ browser, request }) => {
  const { slug, url } = await start(request, { closesAt: Date.now() + 3_600_000 });
  const name = "稻香米铺";
  const saved = await request.post(`/tuan/api/my/shops/${slug}`, {
    headers: as(SESSION.owner),
    data: { name, demo: true, tagline: "每周一团，周五到货。" },
  });
  expect(saved.ok(), await saved.text()).toBe(true);
  const page = await phone(browser, { viewport: { width: 390, height: 844 } });
  const shot = async (name: string) => test.info().attach(name, { body: await page.screenshot({ scale: "css", animations: "disabled" }), contentType: "image/png" });
  await page.goto("/tuan/shops");
  const shop = page.locator(`a.store[href="/tuan/s/${slug}"]`);
  await expect(shop.getByText("示例店", { exact: true })).toBeVisible();
  await fits(page, "示例店 in 商家");
  await shop.scrollIntoViewIfNeeded();
  await shot("demo-shops");
  // …and on home, where its goods, its group buy and, searched for, the shop itself say so too
  await page.goto("/tuan/");
  await page.getByRole("searchbox").fill(name);
  await expect(page.locator(`a.kept-card[href="/tuan/s/${slug}"]`).getByText("示例店", { exact: true })).toBeVisible();
  await expect(page.locator("section[aria-labelledby='home-goods'] .good-cell").first()).toContainText("示例");
  const deal = page.locator(`a.deal-link[href="${url}"]`);
  await expect(deal.getByText("示例店", { exact: true })).toBeVisible();
  await deal.click();
  await expect(page.locator(".demo-banner")).toContainText("示例店 · 下单只是演示");
  await expect(page.locator(".demo-banner").getByRole("link", { name: "看商家后台" })).toHaveAttribute("href", `/tuan/my?look=${slug}`);
  await add(page, "五常大米 10kg");
  // (T72: an example shop takes orders, only as a demo, said again at checkout)
  await expect(dock(page).getByRole("button", { name: "去结算" })).toBeEnabled();
  await fits(page, "示例店 with a cart");
  await page.evaluate(() => scrollTo(0, 0));
  await shot("demo-offer");

  await page.getByRole("link", { name: "我也开店" }).click();
  await expect(page).toHaveURL(/\/tuan\/sell$/);
  await expect(page.getByRole("heading", { name: "看看示例店" })).toBeVisible();
  await expect(page.locator(`a[href="/tuan/s/${slug}"]`)).toContainText(name);
  await fits(page, "示例店 on 开店");
});

test("a buyer copies the e-Transfer email from the order's ways to pay", async ({ browser, request }) => {
  const { slug, url } = await start(request);
  const pays = { ways: ["cash", "etransfer", "card"], email: "transfer@example.com", cardFee: 300 };
  const saved = await request.post(`/tuan/api/my/shops/${slug}`, {
    headers: as(SESSION.leader),
    data: { name: "大米团", pay: "转账时请备注订单号。", pays, look: { email: "rice@example.com" } },
  });
  expect(saved.ok()).toBe(true);
  const page = await phone(browser);
  await catchCopies(page);
  await orderRice(page, url);
  await expect(page.getByText("刷卡另收 3%")).toBeVisible();
  await expect(page.getByText("转账时请备注订单号。")).toBeVisible();
  await expect(page.getByText(pays.email)).toBeVisible();
  await page.getByRole("button", { name: "复制收款邮箱" }).click();
  expect(await copied(page)).toBe(pays.email);
});

test("pick counted goods and something by weight, check out for pickup, and have the order", async ({ browser, request }) => {
  const { id, url } = await start(request);
  const page = await phone(browser);
  await catchCopies(page);
  const errors: string[] = [];
  page.on("console", (message) => message.type() === "error" && errors.push(message.text()));
  page.on("pageerror", (error) => errors.push(error.message));

  const first = await page.goto(url);
  expect(first?.status()).toBe(200);
  await expect(page).toHaveTitle("本周大米团 · 周五到货 · 大米团（测试） · 温村好物");
  await expect(page.locator(".hero h1")).toHaveText("本周大米团 · 周五到货");
  await expect(page.locator(".shop-name")).toHaveText("大米团（测试）");
  await expect(page.locator(".state")).toContainText("截单");
  await expect(page.locator(".offer-note")).toHaveText("周三晚上截单，周五送货或自提。");
  await expect(page.locator(".item")).toHaveCount(5);
  await expect(page.locator(".roster")).toHaveCount(0);
  await expect(dock(page)).toHaveCount(0);

  // counted goods: a tap adds one, then less and more
  await add(page, "五常大米 10kg");
  await more(page, "五常大米 10kg");
  await more(page, "五常大米 10kg");
  await less(page, "五常大米 10kg");
  await expect(row(page, "五常大米 10kg").locator(".step-n")).toHaveText("2");
  await add(page, "土鸡蛋 30 枚");
  await expect(dock(page).locator(".dock-count")).toHaveText("3 件");
  await expect(dock(page).locator(".dock-total")).toHaveText("$89.50");

  // by weight: a sheet, from the least (1 lb) by the half pound; what it comes to is an estimate
  await page.getByRole("button", { name: "选重量：手切羊肉片" }).click();
  const picker = page.getByRole("dialog", { name: "手切羊肉片" });
  await expect(picker.locator(".step-n")).toHaveText("1 lb");
  await picker.getByRole("button", { name: "减少 手切羊肉片" }).click();
  await expect(picker.locator(".step-n"), "no less than the least").toHaveText("1 lb");
  await picker.getByRole("button", { name: "增加 手切羊肉片" }).click();
  await expect(picker.locator(".step-n")).toHaveText("1.5 lb");
  await picker.getByRole("button", { name: "加入 · 预估 $25.49" }).click();
  await expect(page.locator(".sheet")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "选重量：手切羊肉片" })).toHaveText("1.5 lb");
  await expect(dock(page).locator(".dock-count")).toHaveText("4 件");
  await expect(dock(page).locator(".dock-total")).toHaveText("预估 $114.99");

  // the cart stays on this phone
  await page.reload();
  await expect(dock(page).locator(".dock-total")).toHaveText("预估 $114.99");

  // the cart: change an amount there; the phone's back button closes it and stays on the page
  await dock(page).locator(".dock-cart").click();
  const cart = page.getByRole("dialog", { name: "购物车" });
  await expect(cart.locator(".cart-line")).toHaveCount(3);
  await cart.getByRole("button", { name: "增加 土鸡蛋 30 枚" }).click();
  await expect(cart.locator(".cart-line", { hasText: "土鸡蛋" }).locator(".cart-amount")).toHaveText("$27.00");
  await page.goBack();
  await expect(page.locator(".sheet")).toHaveCount(0);
  await expect(page).toHaveURL(new RegExp(`${url}$`));
  await expect(dock(page).locator(".dock-total")).toHaveText("预估 $128.49");

  // from the cart to checkout; back from checkout shows the goods again, the cart shut
  await dock(page).locator(".dock-cart").click();
  await cart.getByRole("button", { name: "去结算 · 预估 $128.49" }).click();
  await expect(page.locator("form.page")).toBeVisible();
  await expect(page.locator(".sheet")).toHaveCount(0);
  await page.goBack();
  await expect(page.locator("form.page")).toHaveCount(0);
  await expect(page.locator(".item")).toHaveCount(5);
  await expect(page.locator(".sheet")).toHaveCount(0);
  await expect(page).toHaveURL(new RegExp(`${url}$`));

  // checkout: what's missing is said in words, and the first field to fix is ready to type in
  await toCheckout(page);
  await send(page);
  await expect(page.locator(".problem")).toHaveText(["请选一个自提点", "请填称呼", "请填能联系到你的电话，至少 10 位数字"]);
  await expect(page.locator('input[name="name"]')).toBeFocused();
  await choose(page, "大学区");
  await page.fill('input[name="name"]', "小林");
  await page.fill('input[name="phone"]', "12345");
  await send(page);
  await expect(page.locator(".problem")).toHaveText(["请填能联系到你的电话，至少 10 位数字"]);

  // back to the goods for one more thing: what was typed is still there on return
  await page.getByRole("button", { name: "返回" }).click();
  await add(page, "东北珍珠米 15lb");
  await less(page, "东北珍珠米 15lb");
  await toCheckout(page);
  await expect(page.locator('input[name="name"]')).toHaveValue("小林");
  await expect(page.locator(".choice", { hasText: "大学区" }).locator("input")).toBeChecked();

  await page.fill('input[name="phone"]', "604 555 0188");
  // (a WeChat ID and a note are folded until wanted)
  await page.getByRole("button", { name: "加微信号或给商家留言（选填）" }).click();
  await page.fill('input[name="wechat"]', "xiaolin_88");
  await page.fill('textarea[name="note"]', "鸡蛋请放上面");
  await expect(page.locator(".sums-total dd")).toHaveText("$128.49");
  await page.getByRole("button", { name: "提交订单 · 预估 $128.49" }).click();

  // the order's own page; "just placed" is said once
  await expect(page).toHaveURL(ORDER_URL);
  const code = await codeOf(page);
  await expect(page).toHaveTitle(`订单 ${code} · 温村好物`);
  await expect(page.locator(".placed")).toHaveText("下单成功");
  await expect(page.locator(".stage-title")).toHaveText("等商家确认");
  await expect(page.locator(".stage-line")).toHaveText("确认以后，这里会自己更新。");
  await expect(page.locator(".ticket-seq")).toHaveText("第 1 位");
  await expect(page.locator(".receipt-end")).toHaveText("预估 $128.49");
  await expect(page.locator(".live")).toHaveText("实时更新");
  await expect(page.locator(".sums-total")).toHaveText("合计（预估）$128.49");
  await expect(page.getByText("有按重量卖的商品：等商家称重后告诉你实际金额再付。")).toBeVisible();
  await expect(page.locator(".pay-how .lines")).toHaveText("e-Transfer: pay@example.com\n备注里写订单号");
  await expect(page.getByRole("heading", { name: "自提 · 大学区" })).toBeVisible();
  await expect(page.locator(".sum-lines li")).toHaveText([/五常大米 10kg\s*× 2 袋\s*\$76\.00/, /土鸡蛋 30 枚\s*× 2 盒\s*\$27\.00/, /手切羊肉片\s*× 1\.5 lb\s*\$25\.49/]);
  // nothing on the page can be selected: what's needed in the bank's app has a button each
  await page.getByRole("button", { name: "复制订单号" }).click();
  expect(await copied(page)).toBe(code);
  await page.getByRole("button", { name: "复制收款邮箱" }).click();
  expect(await copied(page)).toBe("pay@example.com");
  await page.getByRole("button", { name: "复制联系方式" }).click();
  expect(await copied(page)).toBe("微信 rice-test");
  await page.reload();
  await expect(page.locator(".ticket .code")).toHaveText(code);
  await expect(page.locator(".placed")).toHaveCount(0);

  // the merchant has exactly this order
  const mine = await sheets(request, id);
  expect(mine.orders).toHaveLength(1);
  expect(mine.orders[0]).toMatchObject({ code, seq: 1, name: "小林", phone: "6045550188", wechat: "xiaolin_88", how: "pickup", note: "鸡蛋请放上面", goods: 12849, fee: 0, status: "new" });
  expect(mine.orders[0].lines.map((line) => [line.name, line.qty])).toEqual([["五常大米 10kg", 2000], ["土鸡蛋 30 枚", 2000], ["手切羊肉片", 1500]]);

  // the group buy's page lists who's in, with an empty cart again; the cart's page has this phone's orders (T113), and its tab says so
  await page.getByRole("link", { name: "回到这个团" }).click();
  await expect(page.locator(".roster li")).toHaveText([/1\s*小林\s*5 件/]);
  await expect(dock(page)).toHaveCount(0);
  await page.goto("/tuan/");
  await expect(page.locator(".home-title").first()).toBeVisible();
  await expect(page.locator(".mine-ticket")).toHaveCount(0);
  await expect(page.locator(".tabbar .tabbar-dot")).toBeVisible();
  await page.locator(".tabbar").getByRole("link", { name: /^购物车\s*，1 个进行中$/ }).click();
  await expect(page.locator(".mine-ticket")).toHaveCount(1);
  await expect(page.locator(".mine-ticket")).toContainText(code);
  await expect(page.locator(".mine-ticket")).toContainText("大学区");
  await page.locator(".mine-ticket").click();
  await expect(page.locator(".ticket .code")).toHaveText(code);

  expect(errors, "nothing the page's own rules turn away, nothing broken").toEqual([]);
});

test("delivery: an area's least, its fee, free delivery, and the address", async ({ browser, request }) => {
  const { id, url } = await start(request);
  const page = await phone(browser);
  await page.goto(url);
  await add(page, "五常大米 10kg");
  await expect(dock(page).locator(".dock-total"), "nothing by weight: not an estimate").toHaveText("$38.00");
  await toCheckout(page);
  await page.getByRole("button", { name: "送货" }).click();
  await page.fill('input[name="name"]', "Leo");
  await page.fill('input[name="phone"]', "778-555-0199");

  // Vancouver delivers from $98 of goods: said at once, and the order doesn't go
  await choose(page, "温哥华（Downtown 除外）");
  await expect(page.locator('input[name="area"]')).toHaveCount(0);
  await expect(page.locator('input[name="name"]')).toBeFocused();
  await expect(page.locator(".problem")).toHaveText(["还差 $60.00 起送"]);
  await page.fill('textarea[name="address"]', "1234 W 41st Ave, Vancouver");
  await send(page);
  await expect(page.locator(".problem")).toHaveText(["还差 $60.00 起送"]);
  await expect(page.locator("form.page")).toBeVisible();

  // Richmond: $5, free from $68
  await page.getByRole("button", { name: /温哥华.*换一个/ }).click();
  await choose(page, "列治文");
  await expect(page.locator(".problem")).toHaveCount(0);
  await expect(page.getByText("再买 $30.00 免运费")).toBeVisible();
  await expect(page.locator(".sums div")).toHaveText(["商品$38.00", "运费$5.00", "合计$43.00"]);
  await page.fill('textarea[name="address"]', "  ");
  await send(page);
  await expect(page.locator(".problem")).toHaveText(["请填送货地址"]);
  await expect(page.locator('textarea[name="address"]')).toBeFocused();
  await page.fill('textarea[name="address"]', "8888 No. 3 Rd, Richmond");
  await page.getByRole("button", { name: "提交订单 · $43.00" }).click();

  await expect(page).toHaveURL(ORDER_URL);
  await expect(page.getByRole("heading", { name: "送货 · 列治文" })).toBeVisible();
  await expect(page.getByText("8888 No. 3 Rd, Richmond")).toBeVisible();
  await expect(page.locator(".sums-total")).toHaveText("合计$43.00");
  const mine = await sheets(request, id);
  expect(mine.orders[0]).toMatchObject({ how: "delivery", address: "8888 No. 3 Rd, Richmond", goods: 3800, fee: 500, final: 4300 });

  // enough for free delivery; and this phone remembers who and where for next time
  await page.goto(url);
  await add(page, "五常大米 10kg");
  await more(page, "五常大米 10kg");
  await toCheckout(page);
  await expect(page.getByRole("button", { name: "送货" })).toHaveAttribute("aria-pressed", "true");
  // (who: a card to check at a glance, opened to change)
  await expect(page.locator(".who-card strong")).toHaveText("Leo");
  await expect(page.locator(".who-card .hint").first()).toHaveText("778-555-0199");
  await page.getByRole("button", { name: "改称呼和电话" }).click();
  await expect(page.locator('input[name="name"]')).toHaveValue("Leo");
  await expect(page.locator('input[name="phone"]')).toHaveValue("778-555-0199");
  await expect(page.locator('textarea[name="address"]')).toHaveValue("8888 No. 3 Rd, Richmond");
  await choose(page, "列治文");
  await expect(page.locator(".sums div")).toHaveText(["商品$76.00", "运费免费", "合计$76.00"]);
});

test("change an order, open it from another phone with the last four digits, cancel it", async ({ browser, request }) => {
  const { id, url } = await start(request);
  const page = await phone(browser);
  const code = await orderRice(page, url);
  await expect(page.locator(".sums-total")).toHaveText("合计$38.00");

  // change it: the goods page again, holding what the order holds
  await page.getByRole("link", { name: "改订单" }).click();
  await expect(page.locator(".hero h1")).toHaveText(`改订单 ${code}`);
  await expect(row(page, "五常大米 10kg").locator(".step-n")).toHaveText("1");
  // (thinking better of it leads back to the order, nothing changed)
  await page.getByRole("link", { name: "不改了，回到订单" }).click();
  await expect(page.locator(".sums-total")).toHaveText("合计$38.00");
  await page.getByRole("link", { name: "改订单" }).click();
  await more(page, "五常大米 10kg");
  await add(page, "黄小米 2lb");
  await toCheckout(page);
  await expect(page.locator('input[name="phone"]')).toHaveValue("···· 0188");
  await expect(page.locator('input[name="phone"]')).not.toBeEditable();
  await expect(page.locator(".choice", { hasText: "温哥华西区" }).locator("input")).toBeChecked();
  await page.getByRole("button", { name: "保存修改 · $84.80" }).click();
  await expect(page).toHaveURL(ORDER_URL);
  await expect(page.locator(".ticket .code")).toHaveText(code);
  await expect(page.locator(".placed")).toHaveCount(0);
  await expect(page.locator(".sums-total")).toHaveText("合计$84.80");
  expect((await sheets(request, id)).orders.map((order) => [order.code, order.goods])).toEqual([[code, 8480]]);

  // another phone: the code alone opens nothing
  const other = await phone(browser);
  await other.goto(`/tuan/o/${code.toLowerCase()}`);
  await expect(other.locator("h1")).toHaveText(`打开订单 ${code}`);
  await expect(other.getByRole("button", { name: "打开" })).toBeDisabled();
  await other.fill('input[name="tail"]', "0000");
  await other.getByRole("button", { name: "打开" }).click();
  await expect(other.locator(".problem")).toHaveText("订单号或电话后四位不对。");
  await expect(other.locator(".sums-total")).toHaveCount(0);
  await other.fill('input[name="tail"]', "0188");
  await other.getByRole("button", { name: "打开" }).click();
  await expect(other.locator(".ticket .code")).toHaveText(code);
  await expect(other.locator(".sums-total")).toHaveText("合计$84.80");
  // …and by its code from 我的, typed loosely
  await other.goto("/tuan/me");
  // (the lookup is a link until it's wanted, and then the field is ready to type in)
  await other.getByRole("button", { name: "用订单号查单" }).click();
  await expect(other.locator('input[name="code"]')).toBeFocused();
  await other.fill('input[name="code"]', ` ${code.slice(0, 3).toLowerCase()} ${code.slice(3)} `);
  await other.getByRole("button", { name: "打开" }).click();
  await expect(other.locator(".ticket .code")).toHaveText(code);

  // cancel: asked first; "keep it" keeps it
  await page.getByRole("button", { name: "取消订单" }).click();
  const ask = page.getByRole("dialog", { name: "取消这一单？" });
  await ask.getByRole("button", { name: "先不取消" }).click();
  await expect(page.locator(".sheet")).toHaveCount(0);
  await expect(page.locator(".stage-title")).toHaveText("等商家确认");
  await page.getByRole("button", { name: "取消订单" }).click();
  await ask.getByRole("button", { name: "取消订单" }).click();
  await expect(page.locator(".stage-title")).toHaveText("订单已取消");
  await expect(page.locator(".live")).toHaveCount(0);
  await expect(page.locator(".toast")).toHaveText("取消了");
  await expect(page.getByRole("link", { name: "改订单" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "取消订单" })).toHaveCount(0);

  // it's off the list, and what it held is back on the shelf
  const offer = (await (await request.get(`/tuan/api/offers/${id}`)).json()) as OfferPage;
  expect(offer.roster).toEqual([]);
  expect(offer.items.find((item) => item.name === "五常大米 10kg")?.left).toBe(40_000);
  await page.getByRole("link", { name: "回到这个团" }).click();
  await expect(page.getByText("还没有人下单，你来第一单。")).toBeVisible();
});

test("something sells out while it's in the cart", async ({ browser, request }) => {
  const doc = offerDoc(Date.now() + DAY);
  const { id, url } = await start(request, { items: doc.items.map((item) => (item.name.startsWith("土鸡蛋") ? { ...item, stock: 1000 } : item)) });
  const page = await phone(browser);
  await page.goto(url);
  await expect(row(page, "土鸡蛋 30 枚").locator(".item-tag-warn")).toHaveText("还剩 1");
  await add(page, "土鸡蛋 30 枚");
  await expect(row(page, "土鸡蛋 30 枚").getByRole("button", { name: "增加 土鸡蛋 30 枚" }), "no more than is left").toBeDisabled();
  await add(page, "五常大米 10kg");
  await toCheckout(page);
  await choose(page, "本拿比");
  await page.fill('input[name="name"]', "陈太");
  await page.fill('input[name="phone"]', "236 555 0111");
  await page.getByRole("button", { name: "加微信号或给商家留言（选填）" }).click();
  await page.fill('textarea[name="note"]', "下午来取");

  // someone else takes the last box first
  const offer = (await (await request.get(`/tuan/api/offers/${id}`)).json()) as OfferPage;
  const eggs = offer.items.find((item) => item.name.startsWith("土鸡蛋"))!;
  const theirs = await request.post(`/tuan/api/offers/${id}/orders`, { data: { key: `${word()}${word()}${word()}`, name: "王阿姨", phone: "604-555-0134", how: "pickup", pickupId: offer.points[0].id, lines: [{ itemId: eggs.id, qty: 1000 }] } });
  expect(theirs.status(), await theirs.text()).toBe(201);

  // this buyer is shown the goods again, the cart put right, and told why
  await send(page);
  await expect(page.locator(".toast")).toHaveText("有东西不够了，已经按剩下的改好，请再看一眼。");
  await expect(page.locator("form.page")).toHaveCount(0);
  await expect(row(page, "土鸡蛋 30 枚").locator(".item-tag-warn")).toHaveText("卖完了");
  // (none to add: where the + was, 到货告诉我, T126)
  await expect(row(page, "土鸡蛋 30 枚").locator(".add:not(.add-wait), .stepper")).toHaveCount(0);
  await expect(row(page, "土鸡蛋 30 枚").locator(".add-wait")).toHaveAttribute("aria-pressed", "false");
  await expect(dock(page).locator(".dock-count")).toHaveText("1 件");
  await expect(dock(page).locator(".dock-total")).toHaveText("$38.00");

  // nothing typed was lost (who's ordering is a card now: this phone knows them); the rest of the order goes through
  await toCheckout(page);
  await expect(page.locator(".who-card strong")).toHaveText("陈太");
  await expect(page.locator(".who-card .hint").first()).toHaveText("236-555-0111");
  await expect(page.locator('textarea[name="note"]')).toHaveValue("下午来取");
  await expect(page.locator(".choice", { hasText: "本拿比" }).locator("input")).toBeChecked();
  await send(page);
  await expect(page).toHaveURL(ORDER_URL);
  await expect(page.locator(".sum-lines li")).toHaveCount(1);
  expect((await sheets(request, id)).orders.map((order) => [order.name, order.goods])).toEqual([["王阿姨", 1350], ["陈太", 3800]]);
});

test("in English, and the choice stays", async ({ browser, request }) => {
  const { url } = await start(request);
  const page = await phone(browser);
  await page.goto(url);
  await expect(page.locator("html")).toHaveAttribute("lang", "zh-CN");
  await page.getByRole("button", { name: "English" }).click();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.locator(".bar-brand")).toHaveText("Van Finds");
  // what the merchant wrote stays as written
  await expect(page.locator(".hero h1")).toHaveText("本周大米团 · 周五到货");
  await expect(page.locator(".state")).toContainText("Closes");
  await expect(page.locator(".slip")).toContainText("+2 more · delivery too");
  await page.getByRole("button", { name: "Add one 五常大米 10kg" }).click();
  await expect(dock(page).locator(".dock-count")).toHaveText("1 item");
  await page.getByRole("button", { name: "More 五常大米 10kg" }).click();
  await expect(dock(page).locator(".dock-count")).toHaveText("2 items");
  await page.reload();
  await expect(page.locator(".bar-brand")).toHaveText("Van Finds");
  await dock(page).getByRole("button", { name: "Check out" }).click();
  await page.locator('form.page button[type="submit"]').click();
  await expect(page.locator(".problem")).toHaveText(["Choose a pickup point", "Add a name", "Add a phone number we can reach, at least 10 digits"]);
  await choose(page, "温哥华西区");
  await page.fill('input[name="name"]', "Sam");
  await page.fill('input[name="phone"]', "6045550123");
  await page.getByRole("button", { name: "Place order · $76.00" }).click();
  await expect(page).toHaveURL(ORDER_URL);
  await expect(page.locator(".placed")).toHaveText("Order placed");
  await expect(page.locator(".stage-title")).toHaveText("Waiting for the shop");
  await expect(page.locator(".ticket-seq")).toHaveText("No. 1");
  await page.getByRole("button", { name: "中文" }).click();
  await expect(page.locator(".stage-title")).toHaveText("等商家确认");
});

test("in WeChat it starts in Chinese, whatever language the phone is in; a choice made there stays", async ({ browser, request }) => {
  const { url } = await start(request);
  // a phone set to English: English in its own browser…
  const browserPage = await phone(browser, { locale: "en-US" });
  await browserPage.goto(url);
  await expect(browserPage.locator("html")).toHaveAttribute("lang", "en");
  await expect(browserPage.locator(".state")).toContainText("Closes");
  // …and Chinese in WeChat, the merchant's pages too
  const wechat = await phone(browser, { locale: "en-US", userAgent: WECHAT });
  await wechat.goto(url);
  await expect(wechat.locator("html")).toHaveAttribute("lang", "zh-CN");
  await expect(wechat.locator(".state")).toContainText("截单");
  await expect(wechat).toHaveTitle(/温村好物$/);
  await wechat.goto("/tuan/my");
  await expect(wechat.locator(".panel-title")).toHaveText("商家请先登录");
  // the switch still works there, and what was chosen stays
  await wechat.goto(url);
  await wechat.getByRole("button", { name: "English" }).click();
  await expect(wechat.locator("html")).toHaveAttribute("lang", "en");
  await wechat.reload();
  await expect(wechat.locator("html")).toHaveAttribute("lang", "en");
  await expect(wechat.locator(".state")).toContainText("Closes");
});

test("a group buy that has closed, one that isn't public yet, and addresses that are nothing", async ({ browser, request }) => {
  const { id, url } = await start(request);
  const page = await phone(browser);
  const code = await orderRice(page, url);

  const closed = await request.post(`/tuan/api/my/offers/${id}`, { headers: as(SESSION.leader), data: { do: "close" } });
  expect(closed.status()).toBe(200);
  await page.goto(url);
  await expect(page.locator(".state")).toHaveText("已截单");
  await expect(page.getByText("这个团已经截单，不再接新订单。")).toBeVisible();
  await expect(page.locator(".item")).toHaveCount(5);
  await expect(page.locator(".item .add, .item .stepper")).toHaveCount(0);
  await expect(dock(page)).toHaveCount(0);
  // the order can still be read, not changed
  await page.goto(`/tuan/o/${code}`);
  await expect(page.locator(".ticket .code")).toHaveText(code);
  await expect(page.getByText("要改请联系商家。")).toBeVisible();
  await expect(page.getByRole("link", { name: "改订单" })).toHaveCount(0);
  // …and its link to change it leads back to the order
  await page.goto(`${url}?change=${code}`);
  await expect(page).toHaveURL(ORDER_URL);

  const draft = await start(request, { open: false });
  for (const [path, title] of [[draft.url, "找不到这个团"], ["/tuan/t/zzzz9999", "找不到这个团"], ["/tuan/nothing", "没有这一页"], ["/tuan/o/nope", "没有这一页"]] as const) {
    const res = await page.goto(path);
    expect([path, res?.status()]).toEqual([path, 404]);
    await expect(page.locator(".empty h1")).toHaveText(title);
  }

  // home is at /tuan/, the one page search engines may list, with the way in for merchants;
  // /tuan and the preview it used to be lead there
  for (const path of ["/tuan", "/tuan/preview"]) {
    const res = await page.goto(path);
    expect([path, res?.status()]).toEqual([path, 200]);
    await expect(page).toHaveURL(/\/tuan\/$/);
  }
  const res = await page.goto("/tuan/");
  expect(res?.headers()["x-robots-tag"]).toBeUndefined();
  await expect(page.locator(".hero h1")).toHaveText("大温小店的好东西");
  // …and so may 商家, which has the merchants' way in (T129)
  expect((await page.goto("/tuan/shops"))?.headers()["x-robots-tag"]).toBeUndefined();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("商家");
  await expect(page.getByRole("link", { name: "商家入口" }).first()).toHaveAttribute("href", "/tuan/my");
  // every other page stays out of search engines
  expect((await page.goto(url))?.headers()["x-robots-tag"]).toBe("noindex, nofollow");
});

test("商家: new shops wear a tag but have no separate row when every shop is new", async ({ browser, request }) => {
  const { slug } = await start(request);
  const page = await phone(browser);
  await page.goto("/tuan/shops");
  const tag = page.locator(`a.store[href$="/s/${slug}"] .store-new`);
  await expect(tag).toBeVisible();
  await expect(tag).toHaveText("新店");
  await expect(page.getByRole("heading", { name: "新开的店" })).toHaveCount(0);
  await fits(page, "商家 with a new shop");
});

test("home: the group buys open now, found by a word or a kind of shop, each card saying what it is and how it reaches you; a shop can keep off it", async ({ browser, request }) => {
  // (both engines use one database, where the other tests' group buys are open too: this run's have a word of their own, and close sooner)
  const w = word();
  const rice = await start(request, { title: `首页的团 ${w}`, closesAt: Date.now() + 5 * 3_600_000, points: offerDoc(0).points.map((point, at) => ({ ...point, area: at ? "" : "vancouver-west" })), items: [...offerDoc(0).items, { section: "米面", name: `首页专属挂面 ${w}`, price: 699, unit: "pack" }] });
  const farm = await start(request, { title: `菜园的团 ${w}`, closesAt: Date.now() + 3 * 3_600_000 });
  const farmName = `山边农场 ${w}`;
  const renamed = await request.post(`/tuan/api/my/shops/${farm.slug}`, { headers: as(SESSION.leader), data: { name: farmName, kind: "farm", about: "自家种的菜，周六自提。", contact: "微信 farm-test", pay: "现金", permit: "" } });
  expect(renamed.status(), await renamed.text()).toBe(200);
  await order(request, rice.id, { name: "小林", phone: "604-555-0188" }, [["五常大米", 1000]]);

  const page = await phone(browser);
  await page.goto("/tuan/");
  await expect(page.locator(".hero h1")).toHaveText("大温小店的好东西");
  const search = page.getByRole("searchbox", { name: "搜店、商品或者团购" });
  const cards = page.locator(".deck > li");
  const titles = page.locator(".deck .deal-title");
  // their word: the one closing sooner first
  await search.fill(w);
  await expect(titles).toHaveText([`菜园的团 ${w}`, `首页的团 ${w}`]);
  await expect(cards.nth(0).locator(".deal-shop")).toHaveText(farmName);
  const card = cards.nth(1);
  await expect(card.locator(".deal-shop")).toHaveText("大米团（测试）");
  // (its stub: when it closes, where it's picked up, how many are in; without an area, how many places)
  await expect(cards.nth(0).locator(".stub-fact").nth(1)).toHaveText("取货3 处可选");
  await expect(card.locator(".stub-fact")).toHaveText([/^截单(今天|明天) \d\d:\d\d$/, "取货温西 +2", "已跟团1 单"]);
  // (no picture: its first goods say what's in it)
  await expect(card.locator(".deal-goods")).toHaveText(/^五常大米 10kg、东北珍珠米 15lb、黄小米 2lb、土鸡蛋 30 枚、/);
  await expect(card.locator(".badge")).toHaveText([/^还剩 [45] 小时$/, "满 $68 免运费"]);

  // a kind of shop, and the choice taken back
  const farms = page.getByRole("button", { name: "农场", exact: true });
  await farms.click();
  await expect(farms).toHaveAttribute("aria-pressed", "true");
  await expect(titles).toHaveText([`菜园的团 ${w}`]);
  await farms.click();
  await expect(page.getByRole("button", { name: "全部" })).toHaveAttribute("aria-pressed", "true");
  await expect(titles).toHaveCount(2);
  // what it sells, and whose it is: the shop too
  await search.fill(`首页专属挂面 ${w}`);
  await expect(titles).toHaveText([`首页的团 ${w}`]);
  await search.fill(farmName);
  await expect(titles).toHaveText([`菜园的团 ${w}`]);
  // (called that: over the goods it has, a small card)
  await expect(page.locator(".kept-card .kept-name")).toHaveText([farmName]);
  await expect(page.locator(".kept-card .hint")).toHaveText("农场");
  // in 商家, the same word finds its own card. (Just opened: 新店 beside its name)
  await page.locator(".tabbar").getByRole("link", { name: "商家" }).click();
  await page.getByRole("searchbox", { name: "搜店名，或者想买的东西" }).fill(farmName);
  await expect(page.locator(".stores .store-name")).toHaveText([`${farmName} 新店`]);
  await expect(page.locator(".stores .store-when")).toHaveText("自家种的菜，周六自提。");
  await expect(page.locator(".stores .store-kind")).toHaveText("农场");
  await page.goBack();
  await expect(search).toHaveValue(farmName);
  await search.fill(`没有这个 ${w}`);
  await expect(titles).toHaveCount(0);
  await expect(page.locator(".found-none")).toContainText("没有找到。换个词试试。");
  // (one tap back to everything)
  await page.locator(".found-none").getByRole("button", { name: "看全部商品" }).click();
  await expect(search).toHaveValue("");
  await expect(page.locator(".home-all")).toBeVisible();
  // a card opens its group buy
  await search.fill(w);
  await cards.nth(1).getByRole("link").click();
  await expect(page).toHaveURL(new RegExp(`/tuan/t/${rice.id}$`));

  // the farm keeps off home: gone from it, its links working all the same
  const merchant = await phone(browser, { session: SESSION.leader });
  await merchant.goto(`/tuan/my/s/${farm.slug}`);
  const listed = merchant.getByRole("checkbox", { name: /^在温村好物公开展示/ });
  await expect(listed).toBeChecked();
  await merchant.locator("label.choice-tick", { hasText: "在温村好物公开展示" }).click();
  await expect(listed).not.toBeChecked();
  await merchant.getByRole("button", { name: "保存" }).click();
  await expect(merchant.getByText("存好了。")).toBeVisible();
  await merchant.reload();
  await expect(listed).not.toBeChecked();
  await page.goto("/tuan/");
  await search.fill(w);
  await expect(titles).toHaveText([`首页的团 ${w}`]);
  await page.goto(farm.url);
  await expect(page.locator(".hero h1")).toHaveText(`菜园的团 ${w}`);
});

test("home's search finds goods too, any taking orders at a shop shown there, a picture or not, a group buy's too; it stays in the address, and the phone keeps it", async ({ browser, request }) => {
  const w = word();
  await start(request, { title: `搜商品的团 ${w}`, items: [...offerDoc(0).items, { section: "米面", name: `搜得到的挂面 ${w}`, price: 699, unit: "pack" }] });
  // a shop's own goods, none with a picture (home's finds show only those with one)
  const shop = await start(request);
  const made = await request.post(`/tuan/api/my/shops/${shop.slug}/store`, { headers: as(SESSION.leader), data: {} });
  const store = ((await made.json()) as { id: string }).id;
  const doc = (await (await request.get(`/tuan/api/my/offers/${store}/doc`, { headers: as(SESSION.leader) })).json()) as { offer: { title: string } };
  const saved = await request.post(`/tuan/api/my/offers/${store}/doc`, { headers: as(SESSION.leader), data: { ...offerDoc(Date.now() + DAY), items: [{ section: "护肤", name: `手工唇膏 ${w}`, price: 800, unit: "each" }], title: doc.offer.title, open: true } });
  expect(saved.ok(), await saved.text()).toBe(true);
  const balm = ((await (await request.get(`/tuan/api/offers/${store}`)).json()) as OfferPage).items[0];

  const page = await phone(browser);
  await page.goto("/tuan/");
  const search = page.getByRole("searchbox", { name: "搜店、商品或者团购" });
  await search.fill(w);
  const found = page.locator("section[aria-labelledby='home-goods']");
  await expect(found.locator("h2")).toHaveText("找到的商品2");
  // each with its shop (a group buy's said so), what was typed marked
  await expect(found.locator(".good-cell", { hasText: "搜得到的挂面" }).locator(".good-shop")).toHaveText("大米团（测试） · 团购");
  const tile = found.locator(".good-cell", { hasText: "手工唇膏" });
  await expect(tile.locator(".good-shop")).toHaveText("大米团（测试）");
  await expect(tile.locator(".good-mark")).toHaveText(w);
  await expect(page).toHaveURL(new RegExp(`/tuan/\\?q=${w}$`));
  await fits(page, "home, searching");
  // a found good opens its page; back, the same search
  await tile.getByRole("link").click();
  await expect(page).toHaveURL(new RegExp(`/tuan/t/${store}/${balm.id}$`));
  await page.goBack();
  await expect(search).toHaveValue(w);
  await expect(found.locator(".good-cell")).toHaveCount(2);
  // the phone kept it: the box open and empty, it's there to tap again; and to clear
  await search.fill("");
  await search.focus();
  const again = page.locator(".recent-word", { hasText: w });
  await expect(again).toBeVisible();
  await again.click();
  await expect(search).toHaveValue(w);
  await search.fill("");
  await search.focus();
  await page.locator(".recent").getByRole("button", { name: "清除" }).click();
  await expect(page.locator(".recent")).toHaveCount(0);
});

test("by the case: buyers see what the case still wants, their cart counted; the merchant sees what's short", async ({ browser, request }) => {
  const { id, url } = await start(request, { items: offerDoc(0).items.map((item) => (item.unit === "lb" ? { ...item, case: 10_000 } : item)) });
  await order(request, id, { name: "小林", phone: "604-555-0188" }, [["手切羊肉片", 6000]]);
  const page = await phone(browser);
  await page.goto(url);
  const lamb = row(page, "手切羊肉片");
  await expect(lamb.locator(".case")).toHaveText("这一箱还差 4 lb");
  await expect(row(page, "五常大米 10kg").locator(".case")).toHaveCount(0);
  // two pounds in this cart count
  await page.getByRole("button", { name: "选重量：手切羊肉片" }).click();
  const picker = page.getByRole("dialog", { name: "手切羊肉片" });
  await picker.getByRole("button", { name: "增加 手切羊肉片" }).click();
  await picker.getByRole("button", { name: "增加 手切羊肉片" }).click();
  await expect(picker.locator(".step-n")).toHaveText("2 lb");
  await picker.getByRole("button", { name: /^加入/ }).click();
  await expect(lamb.locator(".case")).toHaveText("算上你的 · 这一箱还差 2 lb");
  // its details say how it goes
  await page.getByRole("button", { name: "详情：手切羊肉片" }).click();
  const look = page.getByRole("dialog", { name: "手切羊肉片" });
  await expect(look.locator(".case")).toHaveText("算上你的 · 这一箱还差 2 lb");
  await expect(look.getByText("商家按整箱进这样东西，一箱 10 lb。")).toBeVisible();
  await look.getByRole("button", { name: "关闭" }).click();
  await fits(page, "a group buy with a case to fill");

  // the merchant: one item short of a full case, and how short, on the list of what to get ready
  const merchant = await phone(browser, { session: SESSION.leader });
  await merchant.goto(`/tuan/my/t/${id}`);
  await merchant.getByRole("button", { name: "更多工具" }).click();
  await merchant.getByRole("button", { name: "1 样没凑满整箱，看备货单" }).click();
  await expect(merchant.locator(".case-line")).toHaveText("第 1 箱还差 4 lb");
});

test("a long note folds, every item opens its details, the top says how many have joined, and a new order's page shows at once", async ({ browser, request }) => {
  const note = Array.from({ length: 12 }, (_, at) => `第 ${at + 1} 条：周三晚上截单，周五送货或自提。`).join("\n");
  const { url } = await start(request, { note });
  const page = await phone(browser);
  await page.goto(url);
  // the note: its first lines, then all of it, then back
  const words = page.locator(".offer-note");
  await expect(words).toHaveClass(/offer-note-short/);
  const short = await words.evaluate((el) => el.clientHeight);
  await page.getByRole("button", { name: "展开全部" }).click();
  await expect(words).not.toHaveClass(/offer-note-short/);
  expect(await words.evaluate((el) => el.clientHeight)).toBeGreaterThan(short * 1.5);
  await expect(page.getByRole("button", { name: "收起" })).toHaveAttribute("aria-expanded", "true");
  await page.getByRole("button", { name: "收起" }).click();
  await expect(words).toHaveClass(/offer-note-short/);
  // no one yet: nothing said at the top
  await expect(page.locator(".joined")).toHaveCount(0);

  // an item without a picture: its words open its details, and it can go in the cart from there
  await page.getByRole("button", { name: "详情：东北珍珠米 15lb" }).click();
  const details = page.getByRole("dialog", { name: "东北珍珠米 15lb" });
  await expect(details.locator("img")).toHaveCount(0);
  await details.getByRole("button", { name: /^加入/ }).click();
  await expect(details.locator(".step-n")).toHaveText("1");
  await page.keyboard.press("Escape");
  await expect(page.locator(".sheet")).toHaveCount(0);
  // by weight: the details say what's chosen, and lead to the picker
  await page.getByRole("button", { name: "选重量：手切羊肉片" }).click();
  await page.getByRole("dialog").getByRole("button", { name: /^加入/ }).click();
  await page.getByRole("button", { name: "详情：手切羊肉片" }).click();
  await expect(page.getByRole("dialog").getByRole("button", { name: "已选 1 lb · 改重量" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator(".sheet")).toHaveCount(0);

  // the order's page: what came back with the order is shown at once, without asking for it again
  const asked: string[] = [];
  page.on("request", (sent) => sent.method() === "GET" && sent.url().includes("/tuan/api/orders/") && asked.push(sent.url()));
  await toCheckout(page);
  await choose(page, "温哥华西区");
  await page.fill('input[name="name"]', "小林");
  await page.fill('input[name="phone"]', "604 555 0188");
  await send(page);
  await expect(page).toHaveURL(ORDER_URL);
  await expect(page.locator(".hero .placed")).toBeVisible();
  await expect(page.locator(".loading")).toHaveCount(0);
  const code = await codeOf(page);
  expect(asked).toEqual([]);
  // opened again later, it asks
  await page.reload();
  await expect(page.locator(".ticket .code")).toHaveText(code);
  expect(asked.length).toBe(1);

  // the group buy now says how many have joined, and leads down to the list
  await page.goto(url);
  await page.getByRole("button", { name: /1 单跟团\s*，看名单/ }).click();
  await expect(page.locator("#roster")).toBeInViewport();
});

// (T139: whoever comes from a group chat sees what's sold before they scroll)
for (const [locale, width] of [["zh-CN", 390], ["en-CA", 390], ["zh-CN", 320]] as const)
  test(`what a group buy sells is in the first screen, with whose it is and how many are in on one line (${locale}, ${width})`, async ({ browser, request }) => {
    const { id, url } = await start(request);
    for (const [name, phone] of [["王阿姨", "604-555-0134"], ["Leo", "604-555-0135"]]) await order(request, id, { name, phone }, [["五常大米", 1000]]);
    const page = await phone(browser, { locale, viewport: { width, height: 700 } });
    await page.goto(url);
    const joined = page.locator(".hero .joined");
    await expect(joined).toHaveText(locale === "zh-CN" ? "王L2 单跟团，看名单" : "王L2 joined, see the list");
    const [shop, many] = await Promise.all([page.locator(".hero a.shop-name").boundingBox(), joined.boundingBox()]);
    expect(Math.abs(shop!.y + shop!.height / 2 - (many!.y + many!.height / 2))).toBeLessThan(2);
    await expect(page.locator(".item").first()).toBeInViewport({ ratio: 0.9 });
    await fits(page, "a group buy's first screen");
  });

test("a shop with no cover of its own wears its goods' pictures across the top, and so does its card in 商家; its color where there are none", async ({ browser, request }) => {
  const { id, slug } = await start(request);
  const page = await phone(browser);
  await page.goto(`/tuan/s/${slug}`);
  await expect(page.locator(".cover .store-blank")).toBeVisible();
  await expect(page.locator(".cover-shots")).toHaveCount(0);
  // a picture on one of its goods (sent as a merchant's phone sends it, then the group buy changed to name it)
  const jpeg = { name: "photo.jpg", mimeType: "image/jpeg", buffer: Buffer.from(JPEG_BASE64, "base64") };
  const sent = await request.post(`/tuan/api/my/shops/${slug}/photos`, { headers: as(SESSION.leader), multipart: { large: jpeg, small: jpeg } });
  expect([200, 201], await sent.text()).toContain(sent.status());
  const { id: photo } = (await sent.json()) as { id: string };
  const doc = await (await request.get(`/tuan/api/my/offers/${id}/doc`, { headers: as(SESSION.leader) })).json();
  const strip = <T extends { used?: unknown; sold?: unknown }>({ used: _used, sold: _sold, ...rest }: T) => rest;
  const changed = await request.post(`/tuan/api/my/offers/${id}/doc`, {
    headers: as(SESSION.leader),
    data: { title: doc.offer.title, note: doc.offer.note, closesAt: doc.offer.closesAt, roster: doc.offer.roster, items: doc.items.map((item: { name: string; used?: unknown; sold?: unknown }) => ({ ...strip(item), ...(item.name === "五常大米 10kg" ? { photo } : {}) })), points: doc.points.map(strip), rules: doc.rules.map(strip) },
  });
  expect(changed.status(), await changed.text()).toBe(200);
  await page.reload();
  await expect(page.locator(".cover-shots img:not(.picture-small)")).toHaveCount(1);
  await expect(page.locator(".cover-shots img:not(.picture-small)")).toHaveAttribute("src", new RegExp(photo));
  await expect(page.locator(".cover .store-blank")).toHaveCount(0);
  await fits(page, "a shop wearing its goods' pictures");
  // and its card in 商家, the same
  await page.goto("/tuan/shops");
  const card = page.locator(".store-cell", { has: page.locator(`a.store[href$="/s/${slug}"]`) });
  // (a card's pictures are asked for as it comes near the screen, T61)
  await card.scrollIntoViewIfNeeded();
  await expect(card.locator(".store-wide img")).toHaveCount(1);
  await expect(card.locator(".store-wide img")).toHaveAttribute("src", new RegExp(photo));
});

test("sheets: from the large picture to the weight picker one at a time, each closed by the back button, and one going never closes the next", async ({ browser, request }) => {
  const { id, url, slug } = await start(request);
  // a picture on the lamb, which is sold by weight (sent as a merchant's phone sends it, then the group buy changed to name it)
  const jpeg = { name: "photo.jpg", mimeType: "image/jpeg", buffer: Buffer.from(JPEG_BASE64, "base64") };
  const sent = await request.post(`/tuan/api/my/shops/${slug}/photos`, { headers: as(SESSION.leader), multipart: { large: jpeg, small: jpeg } });
  // (201 the first time; both browsers' runs share one database, so the second is told it's there: 200)
  expect([200, 201], await sent.text()).toContain(sent.status());
  const { id: photo } = (await sent.json()) as { id: string };
  const doc = await (await request.get(`/tuan/api/my/offers/${id}/doc`, { headers: as(SESSION.leader) })).json();
  const strip = <T extends { used?: unknown; sold?: unknown }>({ used: _used, sold: _sold, ...rest }: T) => rest;
  const changed = await request.post(`/tuan/api/my/offers/${id}/doc`, {
    headers: as(SESSION.leader),
    data: { title: doc.offer.title, note: doc.offer.note, closesAt: doc.offer.closesAt, roster: doc.offer.roster, items: doc.items.map((item: { name: string; used?: unknown; sold?: unknown }) => ({ ...strip(item), ...(item.name === "手切羊肉片" ? { photo } : {}) })), points: doc.points.map(strip), rules: doc.rules.map(strip) },
  });
  expect(changed.status(), await changed.text()).toBe(200);

  const page = await phone(browser);
  await page.goto(url);
  // the large picture hands over to the picker: the picker stays (the large one going must not take its step)
  await page.getByRole("button", { name: "看大图：手切羊肉片" }).click();
  await expect(page.getByRole("dialog", { name: "手切羊肉片" }).locator("img.look-photo")).toBeVisible();
  await page.getByRole("dialog").getByRole("button", { name: "选重量" }).click();
  const picker = page.getByRole("dialog", { name: "手切羊肉片" });
  await expect(picker.getByRole("button", { name: /^加入/ })).toBeVisible();
  await page.waitForTimeout(400);
  await expect(page.getByRole("dialog")).toHaveCount(1);
  await expect(picker.getByRole("button", { name: /^加入/ })).toBeVisible();
  // the back button closes it, and the page is where it was
  await page.goBack();
  await expect(page.locator(".sheet")).toHaveCount(0);
  await expect(page).toHaveURL(url);

  // closed by its button while the next one is opened at once: the next one stays, and the back button closes it
  await page.getByRole("button", { name: "看大图：手切羊肉片" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "关闭" }).click();
  await page.getByRole("button", { name: "选重量：手切羊肉片" }).click();
  await page.waitForTimeout(400);
  await expect(page.getByRole("dialog")).toHaveCount(1);
  await page.getByRole("dialog").getByRole("button", { name: /^加入/ }).click();
  await expect(page.locator(".sheet")).toHaveCount(0);
  await expect(dock(page).locator(".dock-count")).toHaveText("1 件");
  // nothing is left behind in the history: one more back leaves the page
  await page.getByRole("button", { name: "看大图：手切羊肉片" }).click();
  await page.goBack();
  await expect(page.locator(".sheet")).toHaveCount(0);
  await expect(page).toHaveURL(url);
});

test("on a small phone: nothing runs off the side, and everything to tap is big enough", async ({ browser, request }) => {
  const { url } = await start(request, { title: "本周大米团 · 周五到货 · 冷冻肉和米面粮油一起团", items: [...offerDoc(0).items, { section: "蛋肉", name: "手工挂面 Hand-pulled dried noodles 1kg 超长名字的商品", detail: "鸡蛋面，含麸质，名字和说明都很长的时候", price: 699, unit: "pack", stock: 3000, allergens: "小麦、蛋" }] });
  const page = await phone(browser, { viewport: { width: 320, height: 568 } });

  await page.goto("/tuan/");
  await fits(page, "home");
  await page.goto("/tuan/shops");
  await fits(page, "商家");
  await page.goto(url);
  await expect(page.locator(".item")).toHaveCount(6);
  await add(page, "五常大米 10kg");
  await add(page, "手工挂面 Hand-pulled dried noodles 1kg 超长名字的商品");
  await page.getByRole("button", { name: "选重量：手切羊肉片" }).click();
  await fits(page, "the weight picker");
  await page.getByRole("button", { name: /^加入/ }).click();
  await fits(page, "a group buy");
  await dock(page).locator(".dock-cart").click();
  await expect(page.locator(".cart-line")).toHaveCount(3);
  await fits(page, "the cart");
  await page.getByRole("button", { name: "关闭" }).click();
  await page.locator(".slip").click();
  await fits(page, "pickup and delivery");
  await page.getByRole("button", { name: "关闭" }).click();
  await toCheckout(page);
  await page.getByRole("button", { name: "送货" }).click();
  await fits(page, "checkout");
  await page.getByRole("button", { name: "自提" }).click();
  await choose(page, "温哥华西区");
  await page.fill('input[name="name"]', "一个名字特别特别长的买家");
  await page.fill('input[name="phone"]', "604 555 0188");
  await send(page);
  await expect(page).toHaveURL(ORDER_URL);
  await fits(page, "an order");
  await page.getByRole("button", { name: "取消订单" }).click();
  await fits(page, "the cancel sheet");
});

test("预约时间: the merchant lets buyers book a time; a buyer picks a day and a time at checkout, what's mailed books none, a full time can't be had, and the time is on the order, the merchant's card and 我的", async ({ browser, request }) => {
  // the merchant turns it on in the editor: not Sundays, 11:00 to 13:00, half an hour each, two orders a time
  const { id } = await start(request);
  const merchant = await phone(browser, { session: SESSION.leader });
  await merchant.goto(`/tuan/my/t/${id}/edit`);
  const panel = merchant.locator("details.fold", { hasText: "预约时间" });
  await expect(panel.locator("summary")).toContainText("没开，下单时不用选时间");
  await unfold(merchant, "预约时间");
  await expect(panel.locator(".week-day")).toHaveCount(0);
  await panel.getByText("让顾客预约取货或送达时间").click();
  await expect(panel.locator(".week-day")).toHaveText(["周一", "周二", "周三", "周四", "周五", "周六", "周日"]);
  await panel.getByRole("button", { name: "周日" }).click();
  await expect(panel.getByRole("button", { name: "周日" })).toHaveAttribute("aria-pressed", "false");
  await panel.locator('input[name="slots-from"]').fill("11:00");
  await panel.locator('input[name="slots-to"]').fill("13:00");
  await panel.locator('select[name="slots-length"]').selectOption("30");
  await panel.locator('select[name="slots-cap"]').selectOption("2");
  await expect(panel.locator("p.hint")).toContainText("每天 4 段");
  await fits(merchant, "the editor's 预约时间");
  await merchant.getByRole("button", { name: "保存" }).click();
  await expect(merchant).toHaveURL(new RegExp(`/tuan/my/t/${id}$`));
  const doc = (await (await request.get(`/tuan/api/my/offers/${id}/doc`, { headers: as(SESSION.leader) })).json()) as { offer: { slots: unknown } };
  expect(doc.offer.slots).toEqual({ days: [1, 2, 3, 4, 5, 6], from: 660, to: 780, length: 30, cap: 2, lead: 60, ahead: 7 });

  // a group buy whose times are any hour of today and tomorrow, one order each, and that can be mailed too
  const base = offerDoc(Date.now() + DAY);
  const { id: booked, url } = await start(request, { slots: { days: [0, 1, 2, 3, 4, 5, 6], from: 0, to: 1440, length: 60, cap: 1, lead: 0, ahead: 2 }, rules: [...base.rules, { kind: "post", label: "全加拿大", fee: 1500 }] });
  const page = await phone(browser);
  await page.goto(url);
  await add(page, "五常大米 10kg");
  await toCheckout(page);
  await choose(page, "温哥华西区");
  await typeWho(page, "小林", "604 555 0188");
  const picker = page.locator('section[aria-labelledby="slot-title"]');
  await expect(picker.getByRole("heading")).toHaveText("选取货时间");
  await expect(picker.locator(".slot-day").first()).toHaveAttribute("aria-pressed", "true");
  // none picked: said, and the order doesn't go
  await send(page);
  await expect(picker.locator(".problem")).toHaveText("选一个时间");
  await expect(page.locator("form.page")).toBeVisible();
  // mailed: no time to book; back to pickup, the time's asked again
  await page.getByRole("button", { name: "邮寄" }).click();
  await expect(picker).toHaveCount(0);
  await page.getByRole("button", { name: "自提" }).click();
  await choose(page, "温哥华西区");
  // tomorrow's last hour (one that won't pass while the test runs)
  await picker.locator(".slot-day").last().click();
  await expect(picker.locator(".slot-day").last()).toHaveAttribute("aria-pressed", "true");
  const last = picker.locator(".slot").last();
  await expect(last).toHaveText("23:00–00:00");
  const when = (await last.getAttribute("aria-label")) ?? "";
  expect(when).toMatch(/^\d{1,2}月\d{1,2}日 周[日一二三四五六] 23:00–00:00$/);
  await last.click();
  await expect(last).toHaveAttribute("aria-pressed", "true");
  await fits(page, "checkout with times to book");
  await send(page);
  await expect(page).toHaveURL(ORDER_URL);
  await expect(page.locator(".order-time")).toHaveText("23:00–00:00");
  await expect(page.locator(".ticket-day")).toContainText(when.split(" ")[0]);
  // (T110) its time for the phone's calendar; where to come is a word and no address, so there's no map to open
  const calendar = page.getByRole("link", { name: "加到日历" });
  expect(await (await request.get((await calendar.getAttribute("href"))!)).text()).toContain("SUMMARY:取货 · ");
  await expect(page.getByRole("link", { name: "怎么去" })).toHaveCount(0);
  const { orders } = await sheets(request, booked);
  expect(orders[0].slotEnd! - orders[0].slotAt!).toBe(3_600_000);

  // changing the order keeps its time, which stays its own to pick though it's full
  await page.getByRole("link", { name: "改订单" }).click();
  await more(page, "五常大米 10kg");
  await toCheckout(page);
  await expect(picker.locator(".slot-day").last()).toHaveAttribute("aria-pressed", "true");
  await expect(last).toHaveAttribute("aria-pressed", "true");
  await expect(last).toBeEnabled();
  await picker.locator(".slot").first().click();
  await last.click();
  await page.getByRole("button", { name: "保存修改 · $76.00" }).click();
  await expect(page).toHaveURL(ORDER_URL);
  await expect(page.locator(".order-time")).toHaveText("23:00–00:00");
  await expect(page.locator(".ticket-day")).toContainText(when.split(" ")[0]);
  expect((await sheets(request, booked)).orders.map((one) => [one.goods, one.slotAt])).toEqual([[7600, orders[0].slotAt]]);

  // 我的 says it while the order is under way
  await page.goto("/tuan/me");
  await expect(page.locator(".mine-ticket")).toContainText("23:00–00:00 · 温哥华西区");
  await expect(page.locator(".mine-ticket .ticket-day")).toContainText(when.split(" ")[0]);

  // the merchant's card has it, under where it goes
  await merchant.goto(`/tuan/my/t/${booked}`);
  // the list is by time (each time heads its orders, which don't say it again), and the next time with orders to hand over is a tap away
  await expect(merchant.locator(".order .order-slot")).toHaveCount(0);
  await expect(merchant.locator(".slot-head h2")).toHaveText(/^(今天|明天) 23:00–00:00$/);
  await expect(merchant.locator(".slot-next")).toHaveText(/^接下来 (今天|明天) 23:00–00:00 · 1 单要交$/);
  await fits(merchant, "the merchant's orders by booked time");
  await merchant.getByRole("button", { name: "按下单顺序" }).click();
  await expect(merchant.locator(".slot-head")).toHaveCount(0);
  await expect(merchant.locator(".order .order-slot")).toHaveText(when);
  await merchant.locator(".slot-next").click();
  await expect(merchant.getByRole("button", { name: "按预约时间" })).toHaveAttribute("aria-pressed", "true");
  await expect(merchant.locator(".slot-head")).toHaveCount(1);

  // another buyer: that time is taken up (one order a time), so it can't be picked
  const other = await phone(browser);
  await other.goto(url);
  await add(other, "五常大米 10kg");
  await toCheckout(other);
  const theirs = other.locator('section[aria-labelledby="slot-title"]');
  await theirs.locator(".slot-day").last().click();
  const full = theirs.locator(".slot").last();
  await expect(full).toBeDisabled();
  await expect(full).toHaveAttribute("aria-label", `${when} · 已满`);
  await expect(full.locator(".slot-full")).toHaveText("已满");
});

test("集点卡: the merchant gives a stamp card; the buyer sees it on the group buy, fills it as orders reach her, and its coupon goes on at checkout by itself", async ({ browser, request }) => {
  const { id, url, slug } = await start(request);
  // the merchant turns it on: every 2 orders, $5 off; the card as buyers will see it is under the fields
  const merchant = await phone(browser, { session: SESSION.leader });
  await merchant.goto(`/tuan/my/s/${slug}`);
  await merchant.locator("summary").getByText("集点卡和邀请有礼", { exact: true }).click();
  const panel = merchant.locator('section[aria-labelledby="stamps-title"]');
  await panel.getByText("开集点卡").click();
  await panel.locator('select[name="stamps-need"]').selectOption("2");
  await panel.locator('input[name="stamps-off"]').fill("5");
  await panel.locator('input[name="stamps-min"]').fill("5");
  await expect(panel.locator(".problem")).toHaveText("集点卡没设好：券要减一些钱；写了满多少，要比减的多。");
  await panel.locator('input[name="stamps-min"]').fill("");
  await expect(panel.locator(".stamp-card .stamp-dot")).toHaveCount(2);
  await expect(panel.locator(".stamp-card")).toContainText("每满 2 单送 $5 券");
  await fits(merchant, "the shop's 集点卡");
  await merchant.getByRole("button", { name: "保存" }).click();
  await expect(merchant.getByText("存好了。")).toBeVisible();

  // the buyer sees it on the group buy; two orders, handed over
  const page = await phone(browser);
  await page.goto(url);
  await expect(page.locator(".perk")).toHaveText("集点卡每满 2 单送 $5 券");
  const first = await orderRice(page, url);
  const second = await orderRice(page, url);
  for (const code of [first, second]) expect((await request.post(`/tuan/api/my/orders/${code}`, { headers: as(SESSION.leader), data: { do: "picked", on: true } })).ok()).toBe(true);

  // 我的: the card full, with a coupon to use
  await page.goto("/tuan/me");
  const card = page.locator(".stamp-card");
  await expect(card.locator(".stamp-dot-on")).toHaveCount(2);
  await expect(card.locator(".stamp-ready")).toContainText("有 1 张 $5.00 券，下单时自动用上");
  await fits(page, "我的 with a stamp card");
  await card.getByRole("link", { name: "去使用" }).click();
  await expect(page).toHaveURL(new RegExp(`/tuan/s/${slug}$`));

  // checkout: it goes on by itself, and the order has it
  await page.goto(url);
  await add(page, "五常大米 10kg");
  await toCheckout(page);
  await choose(page, "温哥华西区");
  await expect(page.locator(".save-code .item-tag-deal")).toHaveText("集点卡券 · 减 $5.00");
  await expect(page.getByText("已自动用上你的集点卡券")).toBeVisible();
  await page.getByRole("button", { name: "提交订单 · $33.00" }).click();
  await expect(page).toHaveURL(ORDER_URL);
  await expect(page.locator(".sums-saved")).toHaveText("集点卡券（减 $5.00）−$5.00");
  expect((await sheets(request, id)).orders.find((one) => one.code === (/\/o\/(\w+)$/.exec(page.url())?.[1] ?? ""))).toMatchObject({ dealCode: "集点卡", off: 500 });

  // used: the next checkout has none
  await page.goto(url);
  await add(page, "五常大米 10kg");
  await toCheckout(page);
  await choose(page, "温哥华西区");
  await expect(page.locator(".save-code .item-tag-deal")).toHaveCount(0);
});

test("已售 and 回头客: a good in enough orders says so on its row and its tile; a shop with enough buyers says how many came back", async ({ browser, request }) => {
  const { id, url, slug } = await start(request);
  // twelve buyers with rice; four of them again, with eggs
  for (let n = 0; n < 12; n++) await order(request, id, { name: `买家${n}`, phone: `604-555-03${String(n).padStart(2, "0")}` }, [["五常大米", 1000]]);
  for (let n = 0; n < 4; n++) await order(request, id, { name: `买家${n}`, phone: `604-555-03${String(n).padStart(2, "0")}` }, [["土鸡蛋", 1000]]);
  const page = await phone(browser);
  await page.goto(url);
  await expect(row(page, "五常大米 10kg").locator(".item-sold")).toHaveText("已售 12 单");
  // (too few to say)
  await expect(row(page, "土鸡蛋").locator(".item-sold")).toHaveCount(0);
  await fits(page, "a group buy with 已售");
  // the shop's own goods: a good of the same name says what it went to in every group buy
  await storeOf(request, slug);
  await page.goto(`/tuan/s/${slug}`);
  await expect(page.locator(".good-cell", { hasText: "五常大米 10kg" }).locator(".good-sold")).toHaveText("已售 12 单");
  await expect(page.locator(".shop-again")).toHaveText("回头客 33%");
  await fits(page, "a shop with 已售 and 回头客");
  // in English
  await page.evaluate(() => localStorage.setItem("tuan.lang", "en"));
  await page.reload();
  await expect(page.locator(".shop-again")).toHaveText("33% come back");
  await expect(page.locator(".good-cell", { hasText: "五常大米 10kg" }).locator(".good-sold")).toHaveText("12 orders");
});

test("商家发券: the merchant sends its buyers a coupon from home; the buyer finds it on 我的券 and it goes on at checkout by itself", async ({ browser, request }) => {
  const { url } = await start(request);
  const page = await phone(browser);
  await orderRice(page, url);

  // the merchant: who gets it (with how many), the coupon, its line, the ticket as buyers will see it; sent
  const merchant = await phone(browser, { session: SESSION.leader });
  await merchant.goto("/tuan/my/shop");
  await merchant.getByRole("button", { name: "给顾客发券" }).click();
  const sheet = merchant.locator(".sheet");
  await expect(sheet.locator(".choice", { hasText: "所有买过的顾客" })).toContainText("1 位");
  await sheet.locator('input[name="gift-off"]').fill("5");
  await sheet.locator('input[name="gift-note"]').fill("谢谢支持！");
  await expect(sheet.locator(".coupon-gift")).toContainText("$5");
  await expect(sheet.locator(".coupon-gift .coupon-note")).toHaveText("谢谢支持！");
  await fits(merchant, "the coupon sheet");
  await sheet.getByRole("button", { name: "发给 1 位顾客" }).click();
  await expect(sheet.locator(".gift-sent")).toHaveText("发好了：1 位顾客会在「我的券」里看到。");
  await expect(sheet.locator(".gift-batches li")).toHaveCount(1);
  await expect(sheet.locator(".gift-batches li")).toContainText("发了 1 张，用了 0 张");
  // (sent: the button rests, so a second tap doesn't send it again)
  await expect(sheet.getByRole("button", { name: "已发出" })).toBeDisabled();

  // the buyer: on 我的券, the way to the shop
  await page.goto("/tuan/me");
  const ticket = page.locator(".coupon-gift");
  await expect(ticket.locator(".coupon-off")).toHaveText("$5");
  await expect(ticket.locator(".coupon-where")).toContainText("大米团（测试） 送你的 · 有效期至");
  await expect(ticket.locator(".coupon-note")).toHaveText("谢谢支持！");
  await fits(page, "我的券 with a shop's coupon");

  // checkout: on by itself
  await page.goto(url);
  await add(page, "五常大米 10kg");
  await toCheckout(page);
  await choose(page, "温哥华西区");
  await expect(page.locator(".save-code .item-tag-deal")).toHaveText("店铺券 · 减 $5.00");
  await expect(page.getByText("已自动用上店家送的券")).toBeVisible();
  await page.getByRole("button", { name: "提交订单 · $33.00" }).click();
  await expect(page).toHaveURL(ORDER_URL);
  await expect(page.locator(".sums-saved")).toHaveText("店铺券（减 $5.00）−$5.00");
  // used: off 我的券
  await page.goto("/tuan/me");
  await expect(page.locator(".coupon-gift")).toHaveCount(0);
});

test("有用: the shop's reviews sort by the most helpful, and a 有用 taken back is taken back", async ({ browser, request }) => {
  const { id, slug } = await start(request);
  // four reviews (the page shows the latest three, the rest in the sheet)
  for (const [n, words] of [[1, "第一条"], [2, "第二条"], [3, "第三条"], [4, "第四条"]] as const) {
    const code = (await order(request, id, { name: `买家${n}`, phone: `604-555-04${n}0` }, [["五常大米", 1000]])).order.code;
    expect((await request.post(`/tuan/api/my/orders/${code}`, { headers: as(SESSION.leader), data: { do: "picked", on: true } })).ok()).toBe(true);
    expect((await request.post(`/tuan/api/orders/${code}/review`, { headers: { "x-tail": `04${n}0` }, data: { stars: 5, words } })).ok()).toBe(true);
  }
  const page = await phone(browser);
  await page.goto(`/tuan/s/${slug}`);
  await page.getByRole("button", { name: "看全部 4 条评价" }).click();
  const sheet = page.locator(".sheet");
  await expect(sheet.locator(".review-words")).toHaveText(["第四条", "第三条", "第二条"]);
  // the most helpful first: none yet, so the newest; all four
  await sheet.getByRole("button", { name: "最有用" }).click();
  await expect(sheet.locator(".review-words")).toHaveText(["第四条", "第三条", "第二条", "第一条"]);
  // this phone says the oldest helped it; another phone too
  const oldest = sheet.locator(".review", { hasText: "第一条" }).locator(".helpful");
  await oldest.click();
  await expect(oldest).toHaveText("有用 1");
  const ref = ((await (await request.get(`/tuan/api/shops/${slug}/reviews?sort=helpful`)).json()) as { reviews: { words: string; ref: string }[] }).reviews.find((one) => one.words === "第一条")!.ref;
  expect((await request.post(`/tuan/api/reviews/${ref}/helpful`, { data: { voter: "anotherphone00000", on: true } })).ok()).toBe(true);
  // sorted again: the oldest first now
  await sheet.getByRole("button", { name: "最新" }).click();
  await sheet.getByRole("button", { name: "最有用" }).click();
  await expect(sheet.locator(".review-words")).toHaveText(["第一条", "第四条", "第三条", "第二条"]);
  await expect(oldest).toHaveText("有用 2");
  await expect(oldest).toHaveAttribute("aria-pressed", "true");
  await fits(page, "the reviews, the most helpful first");
  // taken back
  await oldest.click();
  await expect(oldest).toHaveAttribute("aria-pressed", "false");
  await expect(oldest).toHaveText("有用 1");
});

test("拼单: an order's page sends its group buy to friends; a friend's page says whose link it is; their order shows on both, and the merchant sees who brought whom", async ({ browser, request }) => {
  const { id } = await start(request);
  const mine = await order(request, id, { name: "王小美", phone: "604 555 0161" }, [["五常大米", 1000]]);
  const buyer = await phone(browser);
  // (the phone's share sheet, caught)
  await buyer.addInitScript(() => {
    Object.defineProperty(navigator, "share", { configurable: true, value: async (data: ShareData) => void ((window as unknown as { shared: ShareData }).shared = data) });
  });
  await buyer.goto(`/tuan/o/${mine.order.code}`);
  await buyer.fill('input[name="tail"]', "0161");
  await buyer.getByRole("button", { name: "打开" }).click();
  const panel = buyer.locator(".invite");
  await expect(panel.getByRole("heading", { name: "邀请朋友参团" })).toBeVisible();
  await expect(panel.locator(".invite-line")).toHaveText("把这个团发给朋友，从你的链接下的单会显示在这里");
  await expect(panel.locator(".invite-face")).toHaveText(["我", "+"]);
  // (a picture to send, with the same link in its code, or the link by itself)
  await panel.getByRole("button", { name: "发给朋友" }).click();
  await expect(buyer.getByRole("img", { name: "本周大米团 · 周五到货的分享图" })).toBeVisible({ timeout: 15_000 });
  await buyer.getByRole("button", { name: "发链接" }).click();
  const shared = await buyer.evaluate(() => (window as unknown as { shared?: ShareData }).shared);
  const link = `${new URL(buyer.url()).origin}/tuan/t/${id}?from=${mine.order.ref}`;
  expect(shared?.url).toBe(link);
  // (these phones are iPhones, and an iPhone gets the link alone: with words beside it, Copy in its share sheet leaves the link behind)
  expect(shared?.text).toBeUndefined();
  await buyer.keyboard.press("Escape");
  await expect(buyer.locator(".sheet")).toHaveCount(0);
  await fits(buyer, "an order's page, inviting friends");

  // a friend opens it: whose link it is, then orders
  const friend = await phone(browser);
  await catchCopies(friend);
  await friend.goto(link);
  await expect(friend.locator(".invite-from")).toContainText("王*美 邀你一起拼");
  await expect(friend.locator(".invite-from")).toContainText("你下单后，会显示在 TA 的订单里");
  await fits(friend, "a group buy opened from a friend's link");
  await orderRice(friend, link, { name: "李雷", phone: "604 555 0162" });
  const theirs = friend.locator(".invite");
  await expect(theirs).toContainText("你是跟 王*美 一起拼的");
  // (no share sheet on this phone: its own link, copied)
  await theirs.getByRole("button", { name: "发给朋友" }).click();
  await friend.getByRole("dialog", { name: "分享给朋友" }).getByRole("button", { name: "复制链接" }).click();
  expect(await copied(friend)).toMatch(new RegExp(`/tuan/t/${id}\\?from=[0-9a-f]{12}$`));
  expect(await copied(friend)).not.toBe(link);

  // the friend shows on the order whose link it was
  await buyer.reload();
  await expect(panel.locator(".invite-line")).toHaveText("李* 跟你一起拼了");
  await expect(panel.locator(".invite-face")).toHaveText(["我", "李", "+"]);
  // a link opened on the phone that holds its order invites no one there
  await buyer.goto(link);
  await expect(buyer.locator(".hero h1")).toBeVisible();
  await expect(buyer.locator(".invite-from")).toHaveCount(0);

  // the merchant: who came from whose link, and how many each brought
  const merchant = await phone(browser, { session: SESSION.leader });
  await merchant.goto(`/tuan/my/t/${id}`);
  const card = (name: string) => merchant.locator(".order", { has: merchant.locator(".order-who strong", { hasText: name }) });
  await expect(card("李雷").locator(".order-who")).toContainText("王小美 邀请来的");
  await expect(card("王小美").locator(".order-who")).toContainText("邀来 1 位朋友");
});

test("邀请有礼: the merchant thanks buyers who bring new friends; the order's page says so, and once the friend's first order is in their hands the coupon is on 我的券", async ({ browser, request }) => {
  const { id, url, slug } = await start(request);
  // the merchant turns it on: $5 off from $30, good for 14 days; the ticket as it'll be got under the fields
  const merchant = await phone(browser, { session: SESSION.leader });
  await merchant.goto(`/tuan/my/s/${slug}`);
  await merchant.locator("summary").getByText("集点卡和邀请有礼", { exact: true }).click();
  const panel = merchant.locator('section[aria-labelledby="invite-title"]');
  await panel.getByText("顾客邀来新朋友，送他一张券").click();
  await panel.locator('input[name="invite-off"]').fill("5");
  await panel.locator('input[name="invite-min"]').fill("5");
  await expect(panel.locator(".problem")).toHaveText("邀请有礼没设好：券要减一些钱；写了满多少，要比减的多。");
  await panel.locator('input[name="invite-min"]').fill("30");
  await expect(panel.locator(".coupon-gift .coupon-note")).toHaveText("谢谢你邀请朋友来下单");
  await expect(panel.locator('select[name="invite-days"]')).toHaveValue("14");
  await fits(merchant, "the shop's 邀请有礼");
  await merchant.getByRole("button", { name: "保存" }).click();
  await expect(merchant.getByText("存好了。")).toBeVisible();

  // the buyer: on the group buy, and under 邀请朋友参团 on her order's page
  const page = await phone(browser);
  await page.goto(url);
  await expect(page.locator(".perk")).toHaveText("邀请有礼朋友首单拿到货，你得 $5 券 · 满 $30 可用");
  // (in English it's longer than a narrow phone is wide: alone in its row, it wraps)
  const narrow = await phone(browser, { viewport: { width: 320, height: 700 }, locale: "en-CA" });
  await narrow.goto(url);
  await expect(narrow.locator(".perk")).toContainText("Invite reward");
  const perk = (await narrow.locator(".perk").boundingBox())!;
  expect(perk.x + perk.width).toBeLessThanOrEqual(320);
  const code = await orderRice(page, url, { name: "王小美", phone: "604 555 0171" });
  const invite = page.locator(".invite");
  await expect(invite.locator(".invite-reward")).toHaveText("朋友首单拿到货，你得 $5 券 · 满 $30 可用");
  await fits(page, "an order's page with 邀请有礼");

  // a new friend orders from her link; nothing until it's handed over, then a coupon
  const ref = ((await (await request.get(`/tuan/api/orders/${code}`, { headers: { "x-tail": "0171" } })).json()) as { order: { ref: string } }).order.ref;
  const friend = (await order(request, id, { name: "李雷", phone: "604 555 0172" }, [["五常大米", 1000]], { from: ref })).order.code;
  expect((await request.post(`/tuan/api/my/orders/${friend}`, { headers: as(SESSION.leader), data: { do: "picked", on: true } })).ok()).toBe(true);
  await page.reload();
  await expect(invite).toContainText("朋友帮你赢了 1 张券，在「我的券」里");
  await page.goto("/tuan/me");
  const ticket = page.locator(".coupon-gift");
  await expect(ticket.locator(".coupon-off")).toHaveText("$5");
  await expect(ticket.locator(".coupon-note")).toHaveText("谢谢你邀请朋友来下单");

  // the merchant's coupon sheet counts it apart
  await merchant.goto("/tuan/my/shop");
  await merchant.getByRole("button", { name: "给顾客发券" }).click();
  await expect(merchant.locator(".sheet")).toContainText("邀请有礼：送出 1 张，用了 0 张");
});

test("评价提醒: opened from the reminder, an order in her hands goes straight to its review form, its stars ready, and the address loses the reminder's mark", async ({ browser, request }) => {
  const { id } = await start(request);
  const placed = await order(request, id, { name: "王小美", phone: "604 555 0181" }, [["五常大米", 1000]]);
  const code = placed.order.code;
  expect((await request.post(`/tuan/api/my/orders/${code}`, { headers: as(SESSION.leader), data: { do: "picked", on: true } })).ok()).toBe(true);
  const page = await phone(browser);
  // (this phone holds it: opened once with its last four)
  await page.goto(`/tuan/o/${code}`);
  await page.fill('input[name="tail"]', "0181");
  await page.getByRole("button", { name: "打开" }).click();
  await expect(page.locator(".ticket-stamp")).toBeVisible();
  await page.goto(`/tuan/o/${code}?review=1`);
  const form = page.locator("form.review-asked");
  await expect(form).toBeInViewport();
  await expect(form.getByRole("radio", { name: "1 星" })).toBeFocused();
  await expect(page).toHaveURL(new RegExp(`/tuan/o/${code}$`));
  await fits(page, "the review a reminder opened");
  // without the reminder's mark, the form is as it was
  await page.reload();
  await expect(page.locator("form.review-asked")).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "这一单怎么样？" })).toBeVisible();
});

test("商品问答: someone asks on a good's page and sees it waiting; the shop answers from its home, a buyer who got it from their order; then everyone sees both", async ({ browser, request }) => {
  const { id } = await start(request);
  const rice = (await offerOf(request, id)).items.find((item) => item.name.startsWith("五常大米"))!;
  const placed = await order(request, id, { name: "李雷", phone: "604 555 0171" }, [["五常大米", 1000]]);
  expect((await request.post(`/tuan/api/my/orders/${placed.order.code}`, { headers: as(SESSION.leader), data: { do: "picked", on: true } })).ok()).toBe(true);

  // someone asks on the good's page; it waits, seen on that phone only
  const asker = await phone(browser);
  await asker.goto(`/tuan/t/${id}/${rice.id}`);
  const panel = asker.locator("#good-questions");
  await expect(panel).toContainText("还没有人问过");
  await panel.getByRole("button", { name: "我要提问" }).click();
  const sheet = asker.locator(".sheet");
  await sheet.locator('textarea[name="question"]').fill("这个米煮粥好吃吗？");
  await fits(asker, "asking about a good");
  await sheet.getByRole("button", { name: "提问", exact: true }).click();
  await expect(panel.locator(".gift-sent")).toContainText("问题发出了");
  await expect(panel.locator(".question")).toContainText("这个米煮粥好吃吗？");
  await expect(panel.locator(".question")).toContainText("你问的，等商家或买过的人回答。");
  await asker.reload();
  await expect(asker.locator("#good-questions .question")).toContainText("你问的");
  const other = await phone(browser);
  await other.goto(`/tuan/t/${id}/${rice.id}`);
  await expect(other.locator("#good-questions")).toContainText("还没有人问过");

  // the shop answers from its home
  const merchant = await phone(browser, { session: SESSION.leader });
  await merchant.goto("/tuan/my");
  await merchant.getByRole("link", { name: "问答 · 1 个等你回答" }).click();
  await expect(merchant).toHaveURL("/tuan/my/shop");
  const desk = merchant.locator(".sheet");
  await expect(desk.locator(".question-words")).toHaveText("问这个米煮粥好吃吗？");
  await desk.locator('textarea[name="answer"]').fill("煮粥很香，米油多");
  await desk.getByRole("button", { name: "回答", exact: true }).click();
  await expect(desk.getByRole("button", { name: "改回答" })).toBeVisible();
  await fits(merchant, "the shop's questions");

  // the buyer who got it answers from their order's page
  const buyer = await phone(browser);
  await buyer.goto(`/tuan/o/${placed.order.code}`);
  await buyer.fill('input[name="tail"]', "0171");
  await buyer.getByRole("button", { name: "打开" }).click();
  await expect(buyer.getByRole("heading", { name: "买过的人来回答" })).toBeVisible();
  await buyer.locator('textarea[name="answer"]').fill("我煮过，很香");
  await buyer.getByRole("button", { name: "回答", exact: true }).click();
  await expect(buyer.getByText("谢谢你的回答！")).toBeVisible();
  await expect(buyer.getByRole("heading", { name: "买过的人来回答" })).toHaveCount(0);

  // everyone sees it, answered
  await other.reload();
  await expect(other.locator("#good-questions h2")).toHaveText("问大家（1）");
  const answers = other.locator("#good-questions .question .answer");
  await expect(answers).toHaveCount(2);
  await expect(answers.first()).toContainText("煮粥很香，米油多 · 商家");
  await expect(answers.nth(1)).toContainText("我煮过，很香 · 买过的 李*");
  await fits(other, "a good's questions, answered");
});

test("订单从哪来: an order says how its buyer came in (a poster's code, a Xiaohongshu link, the tool's home, opened in WeChat), and the shop's report adds them up", async ({ browser, request }) => {
  const { id, slug } = await start(request);
  // scanned a poster
  await orderRice(await phone(browser), `/tuan/t/${id}?from=poster`);
  // followed a Xiaohongshu link outside the app
  await orderRice(await phone(browser), `/tuan/t/${id}?from=xhs`, { name: "小陈", phone: "604 555 0163" });
  // came in on the home page, went to the shop and its group buy from there
  const browsing = await phone(browser);
  await browsing.goto("/tuan/");
  await browsing.locator(".tabbar").getByRole("link", { name: "商家" }).click();
  await browsing.locator(`a.store[href$="/s/${slug}"]`).click();
  await browsing.locator(`a[href$="/t/${id}"]`).first().click();
  await expect(browsing).toHaveURL(new RegExp(`/tuan/t/${id}$`));
  await add(browsing, "五常大米 10kg");
  await toCheckout(browsing);
  await choose(browsing, "温哥华西区");
  await typeWho(browsing, "小周", "604 555 0177");
  await send(browsing);
  await expect(browsing).toHaveURL(ORDER_URL);
  // opened in WeChat (its browser says so)
  const weChat = await phone(browser, { userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 MicroMessenger/8.0.50(0x18003237) NetType/WIFI Language/zh_CN" });
  await orderRice(weChat, `/tuan/t/${id}`, { name: "王阿姨", phone: "604 555 0151" });

  const merchant = await phone(browser, { session: SESSION.leader });
  await merchant.goto(`/tuan/my/s/${slug}/report`);
  const sources = merchant.locator(".panel", { hasText: "订单从哪来" });
  await expect(sources.locator(".rep-good")).toHaveCount(4);
  for (const way of ["扫海报", "小红书里点开", "温村好物首页", "微信里点开"]) await expect(sources.locator("li", { hasText: way })).toContainText("1 单");
  await fits(merchant, "where a shop's orders came from");
});

test("grams priced per 100 g settle at the actual weight", async ({ browser, request }, info) => {
  const { id, url } = await start(request, { items: [{ name: "茉莉花茶", price: 450, unit: "g", step: 500, least: 1000 }] });
  const page = await phone(browser);
  await page.goto(url);
  const tea = row(page, "茉莉花茶");
  await expect(tea).toContainText("$4.50 / 100 g");
  await tea.getByRole("button", { name: "选重量：茉莉花茶" }).click();
  const picker = page.getByRole("dialog");
  await expect(picker.locator(".step-n")).toHaveText("100 g");
  for (let i = 0; i < 3; i++) await picker.getByRole("button", { name: "增加 茉莉花茶" }).click();
  await picker.getByRole("button", { name: "加入 · 预估 $11.25" }).click();
  await expect(tea).toContainText("250 g");
  await expect(picker).toHaveCount(0);
  await expect(dock(page)).toContainText("$11.25");
  await info.attach("grams-buyer", { body: await page.screenshot({ scale: "css", animations: "disabled" }), contentType: "image/png" });
  await toCheckout(page);
  await choose(page, "温哥华西区");
  await typeWho(page, "小林", "604 555 0188");
  await send(page);
  await expect(page).toHaveURL(ORDER_URL);
  const line = page.locator(".sum-lines li");
  await expect(line).toHaveText(/250 g\s*\$11\.25/);

  const merchant = await phone(browser, { session: SESSION.leader });
  await merchant.goto(`/tuan/my/t/${id}`);
  await merchant.getByRole("button", { name: "先称重", exact: true }).click();
  const scale = merchant.getByRole("dialog");
  await expect(scale).toContainText("填秤上的重量（g）");
  await scale.getByPlaceholder("g", { exact: true }).fill("263");
  await expect(scale.getByText("$11.84")).toBeVisible();
  await scale.getByRole("button", { name: "保存" }).click();
  await expect(scale).toHaveCount(0);
  await page.reload();
  await expect(line).toContainText("250 g · 实称 263 g");
  await expect(page.locator(".sums-total")).toHaveText("实际金额$11.84");
});

test("anonymous buyer events respect Global Privacy Control and link to privacy", async ({ browser, request, browserName }) => {
  // (Playwright's WebKit hands page.route a beacon without its body, so what was sent can't be read there)
  test.skip(browserName === "webkit", "a beacon's body isn't readable in Playwright's WebKit");
  const { url } = await start(request);
  for (const stop of [false, true]) {
    const page = await phone(browser);
    await page.addInitScript(value => {
      Object.defineProperty(navigator, "webdriver", { value: false });
      Object.defineProperty(navigator, "globalPrivacyControl", { value });
    }, stop);
    const kinds: string[] = [];
    await page.route("**/tuan/api/e", route => {
      const batch = route.request().postDataJSON();
      expect(batch.device).toMatch(/^d_[a-z]{16}$/);
      for (const event of batch.events) kinds.push(event.kind);
      return route.fulfill({ status: 204 });
    });
    await page.goto(url);
    await add(page, "五常大米 10kg");
    await toCheckout(page);
    await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent("pagehide")));
    if (!stop) await expect.poll(() => kinds).toEqual(["view", "add", "checkout"]);
    await page.getByRole("link", { name: "隐私说明" }).click();
    await expect(page).toHaveURL(/\/tuan\/privacy$/);
    await expect(page.getByText(/Global Privacy Control/)).toBeVisible();
    await fits(page, "privacy");
    if (stop) {
      expect(kinds).toEqual([]);
      expect(await page.evaluate(() => localStorage.getItem("tuan.device"))).toBeNull();
    }
  }
});

test("a phone that has opened 商家后台 for a shop isn't counted any more", async ({ browser, request }) => {
  const { url } = await start(request);
  const page = await phone(browser, { session: SESSION.owner });
  await page.addInitScript(() => Object.defineProperty(navigator, "webdriver", { value: false }));
  let sent = 0;
  await page.route("**/tuan/api/e", route => {
    sent++;
    return route.fulfill({ status: 204 });
  });
  // (before: a buyer like any other)
  await page.goto(url);
  await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent("pagehide")));
  await expect.poll(() => sent).toBeGreaterThan(0);
  await page.goto("/tuan/my");
  await expect.poll(() => page.evaluate(() => localStorage.getItem("tuan.staff"))).toBe("1");
  sent = 0;
  await page.goto(url);
  await add(page, "五常大米 10kg");
  await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent("pagehide")));
  await page.waitForTimeout(500);
  expect(sent).toBe(0);
});

test.describe("T40 · order again", () => {
  for (const replace of [false, true]) {
    test(replace ? "replace explicitly and undo" : "close unchanged, then add and undo", async ({ page, request }, info) => {
      const { slug } = await start(request);
      const id = await storeOf(request, slug);
      const headers = as(SESSION.leader);
      const url = `/tuan/api/my/offers/${id}/doc`;
      const { offer } = await offerOf(request, id);
      const items = ["面包 Bread", "果酱 Jam", "蜂蜜 Honey", "牛奶 Milk"].map((name, i) => ({
        name, price: 400 + i * 100, unit: "each", stock: i === 3 ? 1000 : 10000,
      }));
      const doc = offerDoc(Date.now() + DAY);
      const save = async () => {
        const saved = await request.post(url, { headers, data: { ...doc, title: offer.title, items, open: true } });
        expect(saved.ok(), await saved.text()).toBe(true);
      };
      await save();
      const { code } = (await order(request, id, { name: "小麦", phone: "604 555 0140" }, [["果酱", 1000], ["蜂蜜", 1000], ["牛奶", 1000]])).order;
      expect((await request.post(`/tuan/api/my/orders/${code}`, { headers, data: { do: "picked", on: true } })).ok()).toBe(true);
      const current = await offerOf(request, id);
      current.points.forEach(({ id }, i) => Object.assign(doc.points[i], { id }));
      const [bread, jam, honey, milk] = current.items;
      [bread, jam, honey, milk].forEach((item, i) => Object.assign(items[i], { id: item.id }));
      items[2].price = 750;
      await save();

      await page.goto(`/tuan/t/${id}`);
      await add(page, bread.name);
      const cart = () => page.evaluate((key) => JSON.parse(localStorage.getItem(key)!), `tuan.cart.${id}`);
      const before = { [bread.id]: 1000 };
      expect(await cart()).toEqual(before);
      await page.goto(`/tuan/o/${code}`);
      await page.fill('input[name="tail"]', "0140");
      await page.getByRole("button", { name: "打开" }).click();
      if (replace) await page.getByRole("button", { name: "English" }).click();
      const again = page.getByRole("button", { name: replace ? "Order again" : "再来一单" });
      await again.click();
      const sheet = page.getByRole("dialog");
      await expect(sheet.getByRole("listitem")).toHaveText([
        replace ? /Jam.*Can add/ : /果酱.*可以加/,
        replace ? /Honey.*Price changed.*\$6\.00.*\$7\.50/ : /蜂蜜.*变价了.*\$6\.00.*\$7\.50/,
        replace ? /Milk.*Not available/ : /牛奶.*没货了/,
      ]);
      await info.attach(replace ? "preview-en" : "preview-zh", { body: await sheet.screenshot({ animations: "disabled" }), contentType: "image/png" });
      if (!replace) {
        // While the store is being checked, closing still cancels the operation.
        const endpoint = `**/tuan/api/offers/${id}`;
        const pending = page.waitForRequest(endpoint);
        let release!: () => void;
        const gate = new Promise<void>((resolve) => { release = resolve; });
        await page.route(endpoint, async (route) => {
          await gate;
          await route.continue();
        }, { times: 1 });
        await sheet.getByRole("button", { name: "合并" }).click();
        await pending;
        await sheet.getByRole("button", { name: "关闭" }).click();
        const response = page.waitForResponse(endpoint);
        release();
        await response;
        await expect(sheet).toBeHidden();
        expect(await cart()).toEqual(before);
        await page.goBack();
        await again.click();
        await expect(sheet).toBeVisible();
        items[2].price = 800;
        await save();
        await sheet.getByRole("button", { name: "合并" }).click();
        await expect(sheet).toContainText("$8.00");
        expect(await cart()).toEqual(before);
      }
      await sheet.getByRole("button", { name: replace ? "Replace cart" : "合并" }).click();
      const undo = page.getByRole("button", { name: replace ? "Undo" : "撤销" });
      await expect(undo).toBeVisible();
      expect(await cart()).toEqual({ ...(replace ? {} : before), [jam.id]: 1000, [honey.id]: 1000 });
      await undo.click();
      await expect(undo).toBeHidden();
      expect(await cart()).toEqual(before);
    });
  }
});

/** Home's days to pick up, side by side (they're there while some shop lets a time be booked: this makes sure one does). */
async function days(page: Page) {
  const strip = page.locator(".when-days");
  await expect(strip).toBeVisible();
  return { day: strip.locator(".when-day:not(.when-any)"), any: strip.locator(".when-any") };
}

test.describe("T42 · this week's pickups", () => {
  test("area selection searches beyond the first forty results and clear restores them", async ({ browser, request }) => {
    const term = "青梅" + word();
    const item = (name: string) => ({ name, price: 750, unit: "pack" });
    const target = "手作" + term;
    await start(request, { items: [item(target)], points: [{ name: "栗子巷", area: "burnaby" }] });
    await start(request, { items: Array.from({ length: 41 }, (_, i) => item(term + i)), points: [{ name: "杏花巷", area: "richmond" }] });
    const page = await phone(browser);
    await page.goto("/tuan/?q=" + encodeURIComponent(term));
    const tiles = page.locator("#home-goods").locator("..").locator(".goods > .good-cell");
    await expect(tiles).toHaveCount(40);
    await expect(tiles.filter({ hasText: target })).toHaveCount(0);
    await page.getByRole("button", { name: "任何区域" }).click({ timeout: 5000 });
    await page.getByRole("dialog").getByRole("button", { name: "本拿比" }).click();
    await expect(tiles).toHaveCount(1);
    await expect(tiles).toContainText(target);
    await page.getByRole("button", { name: "清除", exact: true }).click();
    await expect(tiles).toHaveCount(40);
  });

  test("the days in Chinese, picked and let go, with no distant cutoff on a tile", async ({ browser, request }) => {
    const name = "杏仁酥" + word();
    await start(request, { items: [{ name, unit: "pack", price: 430 }], closesAt: Date.now() + 3 * DAY });
    await start(request, { slots: { days: [0, 1, 2, 3, 4, 5, 6], from: 660, to: 690, length: 30, cap: 9, lead: 0, ahead: 8 } });
    const page = await phone(browser);
    await page.goto("/tuan/?q=" + encodeURIComponent(name));
    const search = page.getByRole("searchbox");
    // (the days side by side, today first; the other tests' shops have times to book, so home shows them)
    const { day, any } = await days(page);
    await expect(day.first()).toHaveAccessibleName(/^今天 \d+ · \d+月\d+日$/);
    await expect(day.nth(1)).toHaveAccessibleName(/^明天 /);
    await expect(day).toHaveCount(8);
    expect((await any.boundingBox())!.y).toBeGreaterThan((await search.boundingBox())!.y);
    await day.first().click();
    await expect(day.first()).toHaveAttribute("aria-pressed", "true");
    const tile = page.locator(".goods > .good-cell", { hasText: name });
    await expect(tile).toBeVisible();
    await expect(tile).not.toContainText(/下单截止|截单|前下单|取货时间/);
    // tapped again, or 都行: any day
    await day.first().click();
    await expect(any).toHaveAttribute("aria-pressed", "true");
    await day.nth(1).click();
    await any.click();
    await expect(day.nth(1)).toHaveAttribute("aria-pressed", "false");
  });

  test("skip to see all, then find Saturday in Burnaby and book the advertised time", async ({ browser, request }) => {
    const now = Date.now();
    const weekday = new Date(vancouverDay(now)).getUTCDay();
    const saturday = vancouverDay(now + ((6 - weekday) || 7) * DAY);
    const at = vancouverTime(saturday, 11);
    const slots = { days: [6], from: 660, to: 690, length: 30, cap: 2, lead: 0, ahead: 8 };
    const name = `Plum buns ${word()}`;
    const group = {
      closesAt: now + 30 * 60_000,
      items: [{ name, price: 650, unit: "pack" }],
      points: [{ name: "Orchard", address: "Moon Lane", area: "burnaby" }],
      rules: [],
      slots,
    };
    const match = await start(request, group);
    const elsewhere = await start(request, { ...group, points: [{ name: "Garden", area: "richmond" }] });
    const sunday = await start(request, { ...group, slots: { ...slots, days: [0] } });
    const page = await phone(browser, { locale: "en-CA" });
    await page.goto("/tuan/");
    const card = ({ url }: typeof match) => page.locator(`a.deal-link[href="${url}"]`);
    for (const offer of [match, elsewhere, sunday]) await expect(card(offer)).toBeVisible();

    const filters = page.locator(".when-head");
    const choose = async (chip: string, option: string) => {
      await filters.getByRole("button", { name: chip, exact: true }).click();
      const sheet = page.getByRole("dialog");
      const row = sheet.getByRole("button", { name: option, exact: true });
      await expect(row).toBeVisible();
      expect((await row.boundingBox())!.height).toBeGreaterThanOrEqual(44);
      await row.click();
      await expect(sheet).toHaveCount(0);
    };
    const date = new Date(saturday + "T12:00:00Z").toLocaleDateString("en-US", { timeZone: "UTC", month: "short", day: "numeric" });
    const picked = page.locator(".when-days").getByRole("button", { name: `${weekday === 5 ? "Tomorrow" : "Sat"} ${Number(saturday.slice(8))} · ${date}`, exact: true });
    // (a dot under a day with a time free)
    await expect(picked).toHaveClass(/when-free/);
    await picked.click();
    await choose("Any area", "Burnaby");
    const filtered = (path: string) => page.waitForResponse(response => {
      const { pathname, searchParams } = new URL(response.url());
      return pathname === "/tuan/api/" + path && searchParams.get("area") === "burnaby" && searchParams.get("method") === "pickup" && searchParams.get("day") === saturday;
    });
    const home = filtered("home");
    await choose("Pickup or delivery", "Pickup");
    expect((await home).ok()).toBe(true);
    await page.reload();
    await expect(filters.locator('[aria-pressed="true"]')).toHaveCount(2);
    await expect(picked).toHaveAttribute("aria-pressed", "true");
    await filters.getByRole("button", { name: "Burnaby" }).click();
    await expect(page.getByRole("dialog").locator('[aria-pressed="true"] svg')).toBeVisible();
    await page.goBack();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(card(match)).toBeVisible();
    await expect(card(elsewhere)).toHaveCount(0);
    await expect(card(sunday)).toHaveCount(0);

    const search = filtered("search");
    await page.getByRole("searchbox").fill(name);
    expect((await search).ok()).toBe(true);
    const found = page.locator(".goods > li.good-cell", { hasText: name });
    await expect(found).toHaveCount(1);
    await expect(found.locator("ul")).toHaveCount(0);
    await expect(found).toContainText("Sat 11 am pickup");
    await expect(found).toContainText("Order by");
    await expect(found).not.toContainText("11:30");
    await found.locator(`a[href^="${match.url}/"]`).click();
    await expect(page.locator(".slip")).toContainText("Pickup from 11 am");
    await expect(page.locator(".slip")).toContainText("2 slots left");
    await dock(page).getByRole("button", { name: "Buy now" }).click();
    // On Saturday both today and next Saturday can be offered. (T157: with one time a day, its day is all there is to pick, and its hours are said)
    await expect(page.locator(".slot")).toHaveCount(0);
    await page.locator(".slot-day").last().click();
    await expect(page.locator(".slot-day").last()).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator(".checkout-part", { has: page.locator(".slot-days") }).getByRole("status")).toContainText("11 am to 11:30 am");
    await typeWho(page, "Sky", "6045550167");
    await send(page);
    await expect(page).toHaveURL(ORDER_URL);
    const { orders } = await sheets(request, match.id);
    expect(orders).toMatchObject([{ how: "pickup", slotAt: at, slotEnd: at + 30 * 60_000 }]);
  });
});

test.describe("T39 · shop catalog", () => {
  test("scroll to item 49, filter it away and return with its subtotal", async ({ browser, request }) => {
    // Seed only the disposable local D1, without signing in or changing any test account.
    const { execFileSync } = await import("node:child_process");
    await request.get("/tuan/api/home");
    const slug = `cloud-${word()}`;
    const id = makeCode(Math.random, 8, true);
    execFileSync("npx", ["wrangler", "d1", "execute", "DB", "--local", "--persist-to", ".wrangler/e2e", "--command", `
      INSERT INTO shops (id, slug, name, status, created_at) VALUES ('${slug}', '${slug}', '云朵铺', 'live', 1);
      INSERT INTO offers (id, shop_id, title, status, kind, closes_at, created_at) VALUES ('${id}', '${slug}', '云朵', 'open', 'store', 4102444800000, 1);
      WITH RECURSIVE seq(n) AS (VALUES(1) UNION ALL SELECT n+1 FROM seq WHERE n<49)
      INSERT INTO items (id, offer_id, pos, name, price) SELECT '${id}' || n, '${id}', n, '云饼' || n, 125 FROM seq;
    `]);
    const page = await phone(browser);
    await page.goto(`/tuan/s/${slug}`);
    const tiles = page.locator(".good-cell");
    await expect(tiles).toHaveCount(48);
    await tiles.last().scrollIntoViewIfNeeded();
    await expect(tiles).toHaveCount(49);
    await add(page, "云饼49");
    const total = page.locator(".dock-cart");
    await expect(total).toHaveAttribute("aria-label", /\$1\.25/);
    await page.locator('input[name="find"]').fill("云饼22");
    await expect(tiles).toHaveText([/云饼22/]);
    await expect(total).toHaveAttribute("aria-label", /\$1\.25/);
    await tiles.locator("a").first().click();
    await expect(page).toHaveURL(/\/t\//);
    await page.goBack();
    await expect(total).toHaveAttribute("aria-label", /\$1\.25/);
  });
});

test.describe("T36 · confirm a changed quote", () => {
  test("reopening and editing keep the old pickup while the merchant sees both versions", async ({ browser, request }) => {
    const { id, url } = await start(request);
    const buyer = await phone(browser);
    const code = await orderRice(buyer, url, { name: "Test Pine", phone: "6045550144" });
    const endpoint = `/tuan/api/my/offers/${id}/doc`;
    const headers = as(SESSION.leader);
    const doc = await (await request.get(endpoint, { headers })).json();
    const strip = <T extends { used?: unknown; sold?: unknown }>({ used: _used, sold: _sold, ...rest }: T) => rest;
    const points = doc.points.map(strip);
    points[0] = { ...points[0], name: "Test East", address: "36 Example Lane" };
    const saved = await request.post(endpoint, {
      headers,
      data: { ...offerDoc(doc.offer.closesAt), open: true, items: doc.items.map(strip), points, rules: doc.rules.map(strip) },
    });
    expect(saved.ok(), await saved.text()).toBe(true);
    await buyer.reload();
    await expect(buyer.getByRole("heading", { name: "自提 · 温哥华西区" })).toBeVisible();
    await buyer.getByRole("link", { name: "改订单" }).click();
    await expect(buyer.locator(".hero h1")).toHaveText(`改订单 ${code}`);
    await toCheckout(buyer);
    const edit = buyer.waitForRequest(r => r.method() === "POST" && r.url().endsWith(`/orders/${code}`));
    await send(buyer);
    expect((await edit).postDataJSON().quote.point.name).toBe("温哥华西区");
    await expect(buyer).toHaveURL(ORDER_URL);
    const next = await order(request, id, { name: "Test Cedar", phone: "6045550145" }, [["五常大米", 1000]]);
    const merchant = await phone(browser, { session: SESSION.leader });
    await merchant.goto(`/tuan/my/t/${id}`);
    for (const [one, name, address] of [[code, "自提 · 温哥华西区", "下单后发具体门牌"], [next.order.code, "自提 · Test East", "36 Example Lane"]]) {
      const card = merchant.locator(`#order-${one}`);
      await expect(card).toContainText(name);
      await card.getByRole("button", { name: "更多", exact: true }).click();
      await expect(card).toContainText(address);
    }
    await merchant.getByRole("button", { name: "更多工具" }).click();
    await merchant.getByRole("button", { name: "分拣单" }).click();
    await merchant.getByRole("button", { name: "温哥华西区 1" }).click();
    await expect(merchant.locator(".who")).toContainText("Test Pine");
    await merchant.getByRole("button", { name: "Test East 1" }).click();
    await expect(merchant.locator(".who")).toContainText("Test Cedar");
  });

  for (const lang of ["zh", "en"]) {
    test(`a removed discount needs one new confirmation · ${lang}`, async ({ browser, request }, info) => {
      const { id, url } = await start(request, { deals: [{ kind: "spend", min: 3000, off: 500 }] });
      const page = await phone(browser, { viewport: { width: 390, height: 844 }, timezoneId: "Asia/Tokyo" });
      await page.goto(url);
      if (lang === "en") await page.getByRole("button", { name: "English" }).click();
      await page.getByRole("button", { name: lang === "en" ? "Add one 五常大米 10kg" : "加一份 五常大米 10kg" }).click();
      await dock(page).getByRole("button", { name: lang === "en" ? "Check out" : "去结算" }).click();
      await choose(page, "大学区");
      await typeWho(page, "Test Maple", "6045550136");
      await expect(page.locator(".sums-total")).toContainText("$33.00");

      const endpoint = `/tuan/api/my/offers/${id}/doc`;
      const headers = as(SESSION.leader);
      const doc = await (await request.get(endpoint, { headers })).json();
      const strip = <T extends { used?: unknown; sold?: unknown }>({ used: _used, sold: _sold, ...rest }: T) => rest;
      const saved = await request.post(endpoint, {
        headers,
        data: { ...offerDoc(doc.offer.closesAt), open: true, items: doc.items.map(strip), points: doc.points.map(strip), rules: doc.rules.map(strip), deals: [] },
      });
      expect(saved.ok(), await saved.text()).toBe(true);
      await send(page);
      const alert = page.getByRole("alert");
      await expect(alert).toContainText(lang === "en" ? "Something changed. Please look again" : "价钱或取货有变，请再看一眼");
      await expect(alert).toContainText("$33.00");
      await expect(alert).toContainText("$38.00");
      await expect(page.locator('input[name="name"]')).toHaveValue("Test Maple");
      expect((await sheets(request, id)).orders).toHaveLength(0);
      await fits(page, "changed quote");
      await alert.scrollIntoViewIfNeeded();
      const path = info.outputPath(`T36-${lang}.png`);
      await page.screenshot({ path, scale: "css", animations: "disabled" });
      await info.attach(`T36-${lang}`, { path, contentType: "image/png" });

      await send(page);
      await expect(page).toHaveURL(ORDER_URL);
      await expect(page.locator(".sums-total")).toContainText("$38.00");
      expect((await sheets(request, id)).orders).toHaveLength(1);
    });
  }
});

test.describe("T37 · one order per tap", () => {
  test("reopening checkout after losing the answer shows the original order", async ({ browser, request }) => {
    const { id, url } = await start(request);
    const page = await phone(browser);
    await page.goto(url);
    await add(page, "五常大米 10kg");
    await toCheckout(page);
    await choose(page, "温哥华西区");
    await typeWho(page, "测试小松", "6045550137");
    await page.route(`**/offers/${id}/orders`, async (route) => {
      const answer = await route.fetch();
      expect(answer.status()).toBe(201);
      await route.abort();
    }, { times: 1 });
    await send(page);
    await expect(page.getByRole("alert")).toContainText("连不上");
    const [first] = (await sheets(request, id)).orders;
    await page.goto(url);
    await toCheckout(page);
    await send(page);
    await expect(page).toHaveURL(ORDER_URL);
    expect(await codeOf(page)).toBe(first.code);
    expect((await sheets(request, id)).orders).toHaveLength(1);
    expect(await page.evaluate((id) => localStorage.getItem(`tuan.pending.${id}`), id)).toBeNull();
  });

  test("changes and expiry get fresh keys, and a conflict offers a lookup", async ({ browser, request }) => {
    const { id, url } = await start(request);
    const page = await phone(browser);
    await page.goto(url);
    await add(page, "五常大米 10kg");
    await toCheckout(page);
    await choose(page, "温哥华西区");
    await typeWho(page, "测试小麦", "6045550138");
    const keys: string[] = [];
    await page.route(`**/offers/${id}/orders`, async (route) => {
      keys.push(route.request().postDataJSON().key);
      if (keys.length < 3) return route.abort();
      await route.fulfill({ status: 409, json: { error: "inuse" } });
    });
    const alert = page.getByRole("alert");
    await send(page);
    await expect(alert).toContainText("连不上");
    await page.getByRole("button", { name: "加微信号或给商家留言（选填）" }).click();
    await page.fill('textarea[name="note"]', "测试留言");
    await send(page);
    await expect(alert).toContainText("连不上");
    const fields = await page.evaluate((id) => {
      const name = `tuan.pending.${id}`;
      const pending = JSON.parse(localStorage.getItem(name)!);
      pending.at -= 30 * 60_000;
      localStorage.setItem(name, JSON.stringify(pending));
      return Object.keys(pending).sort();
    }, id);
    expect(fields).toEqual(["at", "fingerprint", "key"]);
    await send(page);
    await expect(alert).toContainText("刚才那一单可能已经下好了");
    await expect(alert.getByRole("link")).toHaveAttribute("href", "/tuan/me#me-orders");
    expect(new Set(keys).size).toBe(3);
  });
});

test.describe("cart sheet gestures", () => {
  test.beforeEach(async ({ page, request }) => {
    const { url } = await start(request);
    await page.goto(url);
    // Tall enough that 60px alone doesn't dismiss the cart.
    for (const item of offerDoc(0).items.slice(0, 4)) await add(page, item.name);
  });

  async function slowRise(page: Page) {
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("Animation.enable");
    await cdp.send("Animation.setPlaybackRate", { playbackRate: 0.1 });
  }

  const position = (page: Page) => page.getByRole("dialog").evaluate(el => {
    const transform = getComputedStyle(el).transform;
    return transform === "none" ? 0 : new DOMMatrixReadOnly(transform).m42;
  });

  async function grab(page: Page) {
    const { x, y } = await page.locator(".sheet-top").evaluate(el => {
      const box = el.getBoundingClientRect();
      return { x: box.left + box.width / 2, y: box.top + box.height / 2 };
    });
    await page.mouse.move(x, y);
    await page.mouse.down();
    return { x, y };
  }

  test("caught while rising, it follows the pull", async ({ page, browserName }) => {
    test.skip(browserName !== "chromium", "CDP animation speed");
    await slowRise(page);
    await dock(page).locator(".dock-cart").click();
    // Stopped partway up, with room on screen for the pointer to move down: a slow machine may take any time to get there.
    await page.waitForFunction(() => {
      const [rising] = document.querySelector(".sheet")?.getAnimations() ?? [];
      if (!rising) return false;
      rising.pause();
      rising.currentTime = Number(rising.effect!.getComputedTiming().duration) / 2;
      return document.querySelector(".sheet-top")!.getBoundingClientRect().bottom < innerHeight - 120;
    });
    const before = await position(page);
    expect(before).toBeGreaterThan(0);
    const { x, y } = await grab(page);
    await page.mouse.move(x, y + 120, { steps: 4 });
    expect(await position(page)).toBeGreaterThanOrEqual(100);
    await expect(page.locator(".sheet")).toHaveCSS("animation-name", "none");
    await page.mouse.up();
  });

  test("pulled up, it gives a fifth and settles back", async ({ page }) => {
    await dock(page).locator(".dock-cart").click();
    await expect.poll(() => position(page)).toBe(0);
    const { x, y } = await grab(page);
    await page.mouse.move(x, y - 100);
    const up = await position(page);
    expect(up).toBeGreaterThan(-25);
    expect(up).toBeLessThan(-15);
    await page.mouse.up();
    await expect.poll(() => position(page), { timeout: 1000 }).toBe(0);
  });

  test("a 60px flick closes it, a slow pull and pause do not", async ({ page }) => {
    await dock(page).locator(".dock-cart").click();
    await expect.poll(() => position(page)).toBe(0);
    expect(await page.locator(".sheet").evaluate(el => el.clientHeight)).toBeGreaterThan(300);
    const { x, y } = await grab(page);
    for (let step = 1; step <= 6; step++) {
      await page.waitForTimeout(100);
      await page.mouse.move(x, y + step * 10);
    }
    expect(await page.locator(".scrim").evaluate(el => Number(getComputedStyle(el).opacity))).toBeLessThan(1);
    await page.waitForTimeout(150);
    await page.mouse.up();
    await expect.poll(() => position(page), { timeout: 1000 }).toBe(0);
    await expect(page.locator(".scrim")).toHaveCSS("opacity", "1");

    await grab(page);
    await page.mouse.move(x, y + 60, { steps: 2 });
    await page.mouse.up();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(page.locator(".scrim-leaving")).toHaveCount(0);
  });

  test("closed while rising, the copy sinks from the last visible position", async ({ page, browserName }) => {
    test.skip(browserName !== "chromium", "CDP animation speed");
    await slowRise(page);
    await dock(page).locator(".dock-cart").click();
    await page.keyboard.press("Escape");
    const frames = await page.evaluate(async () => {
      const positions: number[] = [];
      for (let el = document.querySelector(".scrim-leaving .sheet"); el; el = document.querySelector(".scrim-leaving .sheet")) {
        const transform = getComputedStyle(el).transform;
        positions.push(transform === "none" ? 0 : new DOMMatrixReadOnly(transform).m42);
        await new Promise(requestAnimationFrame);
      }
      return positions;
    });
    expect(frames.length).toBeGreaterThan(1);
    expect(frames[0]).toBeGreaterThan(100);
    for (let i = 1; i < frames.length; i++) expect(frames[i]).toBeGreaterThanOrEqual(frames[i - 1]);
  });
});

test("聪明搜索 waits for typing to stop, adds a matching good and never repeats a plain result", async ({ browser, request }) => {
  const tag = word();
  const { id } = await start(request, { items: [{ name: "韭菜水饺", detail: tag, price: 1280, unit: "bag" }] });
  const { goods } = await (await request.get("/tuan/api/search?q=" + tag)).json();
  expect(goods).toMatchObject([{ offerId: id, name: "韭菜水饺" }]);
  const page = await phone(browser, { viewport: { width: 390, height: 844 } });
  const asked: string[] = [];
  await page.route("**/tuan/api/search/also?*", route => {
    asked.push(new URL(route.request().url()).searchParams.get("q")!);
    return route.fulfill({ json: { terms: ["水饺", "韭菜"], goods } });
  });
  await page.goto("/tuan/");
  const search = page.getByRole("searchbox");
  const first = page.waitForResponse(r => r.url().endsWith("/search?q=dumpl"));
  await search.fill("dumpl");
  await first;
  await expect(page.locator(".found-none")).toBeVisible();
  await search.fill("dumplings");
  await expect(page.locator(".found-none")).toBeVisible();
  await expect(page.getByText("也帮你找了：水饺 · 韭菜")).toBeVisible();
  expect(asked).toEqual(["dumplings"]);
  await expect(page.locator(".good-cell")).toHaveText([/韭菜水饺/]);
  await expect(page.locator(".found-none")).toHaveCount(0);
  await fits(page, "smart search");
  await test.info().attach("smart-search", { body: await page.screenshot({ scale: "css", animations: "disabled" }), contentType: "image/png" });

  const repeated = page.waitForResponse(r => r.url().endsWith("/search/also?q=" + tag));
  await search.fill(tag);
  await repeated;
  await expect(page.locator("#home-goods")).toBeVisible();
  await expect(page.locator(".good-cell")).toHaveText([/韭菜水饺/]);
  await expect(page.locator("#home-also")).toHaveCount(0);
});

test.describe("T28 · buyer limits", () => {
  test("the store's daily limit in both languages", async ({ browser, request }) => {
    const { slug } = await start(request);
    const id = await storeOf(request, slug);
    const page = await phone(browser);
    await page.goto(`/tuan/t/${id}`);
    const tag = row(page, "黄小米").locator(".item-tag");
    await expect(tag.filter({ hasText: "每人每天最多 2" })).toBeVisible();
    await page.getByRole("button", { name: "English" }).click();
    await expect(tag.filter({ hasText: "2 per person a day" })).toBeVisible();
    await fits(page, "store limits");
  });
});
