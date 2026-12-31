import AxeBuilder from "@axe-core/playwright";
import { expect, test, type APIRequestContext, type Page } from "@playwright/test";
import { SESSION } from "../accounts.ts";
import { as, catchCopies, copied, fits, order, ORDER_URL, phone, putAway, sheets, start, still, typeWho } from "./help.ts";

test.afterEach(putAway);

// 有一样没货了 (T198) and 万一没货 (T199). Made-up shops and people. The rules: tests/short.test.ts; the server: tests/order-short.test.ts.

const NET = { "cf-connecting-ip": "198.51.100.102" };
const clean = async (page: Page, part: string) => {
  await still(page);
  expect((await new AxeBuilder({ page }).include(part).analyze()).violations.map((one) => `${one.id}: ${one.nodes.map((node) => node.target).join(" ")}`)).toEqual([]);
};
const asBuyer = async (page: Page, code: string, tail: string) => {
  await page.goto(`/tuan/o/${code}`);
  await page.fill('input[name="tail"]', tail);
  await page.getByRole("button", { name: "打开" }).click();
};
const pay = async (request: APIRequestContext, id: string, code: string) => {
  const at = (await sheets(request, id)).orders.find((one) => one.code === code)!;
  const paid = await request.post(`/tuan/api/my/orders/${code}`, { headers: as(SESSION.leader), data: { do: "paid", on: true, code, expectedRev: at.rev, expectedDue: at.goods + at.fee - at.off } });
  expect(paid.ok(), await paid.text()).toBe(true);
};

test("something ran out: the shop takes it off and puts in another, and its buyer sees what, and may call it off", async ({ browser, request }) => {
  const { id } = await start(request);
  const { order: mine } = await order(request, id, { name: "王小美", phone: "604 555 0181" }, [["五常大米", 2000], ["土鸡蛋", 1000]]);
  const shop = await phone(browser, { session: SESSION.leader });
  await catchCopies(shop);
  await shop.goto(`/tuan/my/t/${id}?order=${mine.code}`);
  await shop.getByRole("button", { name: "缺货，改这一单" }).click();
  const sheet = shop.getByRole("dialog");
  await expect(sheet.getByRole("heading", { level: 2 })).toHaveText("哪样没货了？");
  await expect(sheet.getByRole("button", { name: "先点没货的" })).toBeDisabled();
  // (all of it gone is an order to cancel)
  await sheet.getByRole("button", { name: "五常大米 10kg 没货了" }).click();
  await sheet.getByRole("button", { name: "土鸡蛋 30 枚 没货了" }).click();
  await expect(sheet.getByRole("alert")).toHaveText("一样都不剩了，那就取消这一单。");
  await expect(sheet.getByRole("button", { name: "取消订单" })).toBeEnabled();
  await sheet.getByRole("button", { name: "五常大米 10kg 没货了" }).click();
  await expect(sheet.locator(".sums-total dd")).toContainText("$76.00");
  // something else in its place: not dearer, and not what it is already
  await sheet.getByRole("button", { name: "换成别的" }).click();
  await expect(sheet.getByRole("button", { name: "先选换成哪样" })).toBeDisabled();
  const instead = sheet.getByLabel("换成哪样");
  await expect(instead.locator("option", { hasText: "土鸡蛋" })).toHaveCount(0);
  await instead.selectOption({ label: await instead.locator("option", { hasText: "黄小米" }).innerText() });
  await expect(sheet.locator(".sums-total dd")).toContainText("$84.80");
  await sheet.getByLabel("跟顾客说一句（选填）").fill("今天的蛋卖完了，换了小米，不好意思！");
  await fits(shop, "what ran out");
  await clean(shop, ".sheet");
  await sheet.getByRole("button", { name: "改好并确认，告诉顾客" }).click();
  await expect(sheet).toHaveCount(0);
  // the card says what was changed, and that it's confirmed; what to send whoever can't be told by their phone
  const card = shop.locator(".order");
  await expect(card).toContainText("已确认");
  await expect(card).toContainText("改过：土鸡蛋 30 枚 没货 → 黄小米 2lb × 1 包");
  await shop.getByRole("button", { name: "复制给客人" }).click();
  await expect.poll(() => copied(shop)).toMatch(/^今天的蛋卖完了，换了小米，不好意思！\n大米团（测试）：不好意思，土鸡蛋 30 枚没货了，换成了黄小米 2lb 1 包。你这一单现在一共 \$84\.80，点开看：http.*\/tuan\/o\/[2-9A-Z]{6}（/);
  await shop.getByRole("button", { name: "订单动态" }).click();
  await expect(shop.getByRole("dialog")).toContainText("改了这一单：土鸡蛋 30 枚 1 → 0 + 黄小米 2lb 1");

  // its buyer: under where it is, before the ticket
  const buyer = await phone(browser);
  await asBuyer(buyer, mine.code, "0181");
  const changed = buyer.locator(".panel", { hasText: "有东西没货了，店家改了这一单" });
  await expect(changed.locator(".short-lines li")).toHaveText([/土鸡蛋 30 枚 没货了\s*换成了 黄小米 2lb × 1 包/]);
  await expect(changed).toContainText("今天的蛋卖完了，换了小米，不好意思！");
  await expect(changed).toContainText("现在一共 $84.80，原来 $89.50");
  await fits(buyer, "an order its shop changed");
  await clean(buyer, ".page");
  // the group buy closed: it's still theirs to call off, since it isn't what they ordered
  const closed = await request.post(`/tuan/api/my/offers/${id}`, { headers: as(SESSION.leader), data: { do: "close" } });
  expect(closed.ok(), await closed.text()).toBe(true);
  await buyer.reload();
  await changed.getByRole("button", { name: "不想要了，取消这一单" }).click();
  await buyer.getByRole("dialog").getByRole("button", { name: "取消订单" }).click();
  await expect(buyer.locator(".stage")).toHaveAttribute("data-state", "gone");
  await expect(changed).toHaveCount(0);
});

test("paid already: what's too much stands among what's to be done till the shop says it's been given back", async ({ browser, request }) => {
  const { id, slug } = await start(request);
  const { order: mine } = await order(request, id, { name: "王小美", phone: "604 555 0182" }, [["五常大米", 1000], ["土鸡蛋", 2000]]);
  await pay(request, id, mine.code);
  const buyer = await phone(browser);
  await asBuyer(buyer, mine.code, "0182");
  await expect(buyer.locator(".stage")).toBeVisible();
  const shop = await phone(browser, { session: SESSION.leader });
  await shop.goto(`/tuan/my/t/${id}?order=${mine.code}`);
  await shop.getByRole("button", { name: "缺货，改这一单" }).click();
  const sheet = shop.getByRole("dialog");
  // one of the two is left
  await sheet.getByRole("button", { name: "土鸡蛋 30 枚 没货了" }).click();
  await expect(sheet.locator(".step-n")).toHaveText("没有了");
  await sheet.getByRole("button", { name: "增加 土鸡蛋 30 枚" }).click();
  await expect(sheet.getByRole("button", { name: "增加 土鸡蛋 30 枚" })).toBeDisabled();
  await expect(sheet).toContainText("顾客已经付过 $65.00，要退 $13.50。");
  await sheet.getByRole("button", { name: /^改好/ }).click();
  await expect(sheet).toHaveCount(0);

  // on 订单, before what's to be paid or handed over
  await shop.goto(`/tuan/my/orders?shop=${slug}`);
  const owed = shop.locator('.wb-group[data-part="owes"]');
  await expect(owed.getByRole("heading", { level: 2 })).toHaveText(/有钱要退\s*1/);
  await expect(owed).toContainText("要退 $13.50");
  await fits(shop, "orders with money to give back");
  await clean(shop, ".wb-body");
  await owed.getByRole("link", { name: /^去退/ }).click();
  // (asked twice: its buyer is told at once)
  await shop.getByRole("button", { name: "退好了" }).click();
  await shop.getByRole("button", { name: "真的退了？" }).click();
  await expect(shop.locator(".wb-owes")).toHaveCount(0);
  await expect(shop.locator(".toast")).toContainText("记下了：退给 王小美 $13.50");
  await shop.goto(`/tuan/my/orders?shop=${slug}`);
  await expect(shop.locator(".wb-order", { hasText: "王小美" })).toHaveCount(1);
  await expect(owed).toHaveCount(0);

  // its buyer's page, open all along, says so by itself
  await buyer.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  const changed = buyer.locator(".panel", { hasText: "有东西没货了，店家改了这一单" });
  await expect(changed).toContainText("土鸡蛋 30 枚 只有 1 盒（你点了 2 盒）", { timeout: 25_000 });
  await expect(changed).toContainText("你多付的 $13.50，店家说已经退给你了。");
  // (paid for, it isn't theirs to call off)
  await expect(changed.getByRole("button")).toHaveCount(0);
});

test("paid for and then called off: what's to be given back is asked for first, and kept till it has been", async ({ browser, request }) => {
  const { id, slug } = await start(request);
  const { order: mine } = await order(request, id, { name: "王小美", phone: "604 555 0184" }, [["五常大米", 1000]]);
  await pay(request, id, mine.code);
  const shop = await phone(browser, { session: SESSION.leader });
  await shop.goto(`/tuan/my/t/${id}?order=${mine.code}`);
  await shop.getByRole("button", { name: "取消订单" }).click();
  const sheet = shop.getByRole("dialog");
  await expect(sheet).toContainText("顾客付过 $38.00，要退给他。");
  await sheet.getByRole("button", { name: "取消订单" }).click();
  await expect(shop.locator(".wb-owes")).toContainText("要退 $38.00");
  await shop.goto(`/tuan/my/orders?shop=${slug}`);
  const owed = shop.locator('.wb-group[data-part="owes"]');
  await expect(owed.locator(".wb-order-states")).toHaveText(/要退 \$38\.00\s*已取消/);
  const buyer = await phone(browser);
  await asBuyer(buyer, mine.code, "0184");
  await expect(buyer.locator(".stage")).toContainText("你付过的 $38.00，店家会退给你。");
  await owed.getByRole("link", { name: /^去退/ }).click();
  await shop.getByRole("button", { name: "退好了" }).click();
  await shop.getByRole("button", { name: "真的退了？" }).click();
  await expect(shop.locator(".wb-owes")).toHaveCount(0);
  await buyer.reload();
  await expect(buyer.locator(".stage")).toContainText("你付过的 $38.00，店家说已经退给你了。");
});

test("万一没货: asked at checkout with more than one good, and what they said is there when something does run out", async ({ browser, request }) => {
  const { id, url } = await start(request);
  const page = await phone(browser, { extraHTTPHeaders: NET });
  await page.goto(url);
  await page.getByRole("button", { name: "加一份 五常大米 10kg" }).click();
  await page.locator(".dock").getByRole("button", { name: "去结算" }).click();
  await expect(page.locator("form.page")).toBeVisible();
  // (one good: its shop asks anyway)
  await expect(page.getByLabel("万一有一样没货")).toHaveCount(0);
  await page.goBack();
  await page.getByRole("button", { name: "加一份 土鸡蛋 30 枚" }).click();
  await page.locator(".dock").getByRole("button", { name: "去结算" }).click();
  const said = page.getByLabel("万一有一样没货");
  await expect(said).toHaveValue("");
  await expect(said.locator("option")).toHaveText(["先问我", "去掉它", "换差不多的", "整单不要了"]);
  await said.selectOption("swap");
  await fits(page, "checkout with what to do if something runs out");
  await page.locator(".choice", { hasText: "温哥华西区" }).click();
  await typeWho(page, "小林", "604 555 0183");
  await page.locator('form.page button[type="submit"]').click();
  await expect(page).toHaveURL(ORDER_URL);
  const code = new URL(page.url()).pathname.slice(-6);
  // changing it keeps it
  await page.getByRole("link", { name: "改订单" }).click();
  await page.locator(".dock").getByRole("button", { name: "去结算" }).click();
  await expect(said).toHaveValue("swap");

  const shop = await phone(browser, { session: SESSION.leader });
  await shop.goto(`/tuan/my/t/${id}?order=${code}`);
  await expect(shop.locator(".order")).toContainText("万一没货：换差不多的");
  await shop.getByRole("button", { name: "缺货，改这一单" }).click();
  const sheet = shop.getByRole("dialog");
  await expect(sheet).toContainText("顾客下单时说：万一没货，换差不多的。");
  await sheet.getByRole("button", { name: "土鸡蛋 30 枚 没货了" }).click();
  await expect(sheet.getByRole("button", { name: "换成别的" })).toHaveAttribute("aria-pressed", "true");
});
