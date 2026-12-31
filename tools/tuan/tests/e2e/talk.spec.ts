import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { SESSION } from "../accounts.ts";
import { JPEG_BASE64 } from "../photo.ts";
import { fits, order, phone, putAway, start, still } from "./help.ts";

test.afterEach(putAway);

/** Nothing about it a screen reader or a weak eye trips over. */
const clean = async (page: Page, part: string) => {
  // (a sheet still rising in reads too pale)
  await still(page);
  expect((await new AxeBuilder({ page }).include(part).analyze()).violations.map((one) => `${one.id}: ${one.nodes.map((node) => node.target).join(" ")}`)).toEqual([]);
};

// 订单留言 (T144): a buyer and the shop write to each other on an order.
test("a buyer writes to the shop from their order, the shop answers over its list, and each sees it was read", async ({ browser, request }) => {
  const { id, slug } = await start(request);
  const mine = await order(request, id, { name: "王小美", phone: "604 555 0171" }, [["黄小米", 1000]]);
  const buyer = await phone(browser);
  await buyer.goto(`/tuan/o/${mine.order.code}`);
  await buyer.fill('input[name="tail"]', "0171");
  await buyer.getByRole("button", { name: "打开" }).click();
  // the way to write stands under the ticket; it opens on what's said most, and a field
  await buyer.getByRole("button", { name: "给店家留言" }).click();
  const sheet = buyer.getByRole("dialog");
  await expect(sheet.getByRole("heading", { level: 2 })).toContainText("给大米团（测试）留言");
  await expect(sheet.getByRole("button", { name: "我会晚一点到" })).toBeVisible();
  await expect(sheet.getByRole("button", { name: "发送" })).toBeDisabled();
  await fits(buyer, "a buyer's messages");
  await sheet.getByRole("button", { name: "我会晚一点到" }).click();
  await expect(sheet.locator(".talk-mine")).toHaveText([/我会晚一点到/]);
  await sheet.getByLabel("写一句").fill("大概五点半，\n可以吗？");
  await sheet.getByRole("button", { name: "发送" }).click();
  await expect(sheet.locator(".talk-mine")).toHaveCount(2);
  await expect(sheet.getByLabel("写一句")).toHaveValue("");
  await fits(buyer, "a buyer's messages, two of them");
  await clean(buyer, ".sheet");
  // the phone's back button puts it away; the last of it stands on the order's page
  await buyer.goBack();
  await expect(sheet).toHaveCount(0);
  await expect(buyer).toHaveURL(new RegExp(`/tuan/o/${mine.order.code}$`));
  const strip = buyer.locator(".talk-strip");
  await expect(strip).toContainText("大概五点半");
  await expect(strip).not.toHaveAttribute("data-fresh", "");
  await expect(buyer.getByRole("button", { name: "给店家留言" })).toHaveCount(0);

  // the shop: on 今天, over 订单, and first of what's to be done there
  const shop = await phone(browser, { session: SESSION.leader });
  await shop.goto(`/tuan/my?shop=${slug}`);
  const said = shop.getByRole("navigation", { name: "等你回的" }).getByRole("link", { name: "顾客留言 · 1 位等你回" });
  await said.click();
  await expect(shop).toHaveURL(/\/tuan\/my\/orders$/);
  const wrote = shop.locator('.wb-group[data-part="said"]');
  await expect(wrote.getByRole("heading", { level: 2 })).toHaveText(/顾客留言了\s*1/);
  await expect(wrote.locator(".talk-strip")).toContainText("大概五点半");
  await fits(shop, "orders with a message");
  await clean(shop, ".wb-body");
  await wrote.getByRole("button", { name: /^回一句/ }).click();
  const theirs = shop.getByRole("dialog");
  await expect(theirs.locator(".talk-note")).toHaveCount(2);
  await expect(theirs).toContainText("对方没开通知");
  await clean(shop, ".sheet");
  // (read is read, whether or not they answer: it goes to what the order needs next)
  await theirs.getByRole("button", { name: "好的，没问题" }).click();
  await expect(theirs.locator(".talk-mine")).toHaveText([/好的，没问题/]);
  await expect(theirs.getByRole("button", { name: "好的，没问题" })).toHaveCount(0);
  await theirs.getByRole("button", { name: "关闭" }).click();
  await expect(wrote).toHaveCount(0);
  await expect(shop.locator(".wb-order", { hasText: "王小美" })).toHaveCount(1);
  await shop.goto(`/tuan/my?shop=${slug}`);
  await expect(shop.locator(".wb-todo")).toBeVisible();
  await expect(said).toHaveCount(0);

  // the buyer: it's on 我的, first on the order's page, and in their own language
  await buyer.goto("/tuan/me");
  await expect(buyer.locator(".mine-ticket")).toContainText("店家给你留言了");
  await buyer.evaluate(() => localStorage.setItem("tuan.lang", "en"));
  await buyer.reload();
  await expect(buyer.locator(".mine-ticket")).toContainText("The shop wrote to you");
  await buyer.locator(".mine-ticket").click();
  await expect(strip).toHaveAttribute("data-fresh", "");
  await expect(strip).toContainText("Sure, no problem");
  await clean(buyer, "#app");
  const [first, ticket] = [await strip.boundingBox(), await buyer.locator(".ticket").first().boundingBox()];
  expect(first!.y).toBeLessThan(ticket!.y);
  await strip.click();
  await expect(sheet.locator(".talk-note")).toHaveCount(3);
  await expect(sheet.locator(".talk-note").first()).toContainText("I'll be a little late");
  // (what was typed stays as it was written)
  await expect(sheet.locator(".talk-note").nth(1)).toContainText("大概五点半");
  await sheet.getByRole("button", { name: "Close" }).click();
  await expect(strip).not.toHaveAttribute("data-fresh", "");
  await buyer.goto("/tuan/me");
  await expect(buyer.locator(".mine-ticket")).toBeVisible();
  await expect(buyer.locator(".mine-ticket")).not.toContainText("The shop wrote to you");

  // …and the shop sees they read it, from the order's own page, opened from a notice
  await shop.goto(`/tuan/my/t/${id}?order=${mine.order.code}&talk=1`);
  await expect(theirs.locator(".talk-mine")).toContainText("对方看过了");
  await expect(shop).toHaveURL(new RegExp(`/tuan/my/t/${id}\\?order=${mine.order.code}$`));
});

test("an answer comes by itself while the sheet's open, one that didn't go stays to be sent again, and a notice opens it", async ({ browser, request }) => {
  const { id } = await start(request);
  const mine = await order(request, id, { name: "李雷", phone: "604 555 0172" }, [["黄小米", 1000]]);
  const { code } = mine.order;
  const buyer = await phone(browser);
  await buyer.addInitScript((one) => localStorage.setItem("tuan.orders", JSON.stringify([one])), { code, tail: "0172", offerId: id, title: "", shop: "", at: Date.now() });
  await buyer.goto(`/tuan/o/${code}?talk=1`);
  const sheet = buyer.getByRole("dialog");
  await expect(sheet.locator(".talk-room")).toBeVisible();
  await expect(buyer).toHaveURL(new RegExp(`/tuan/o/${code}$`));
  // no signal: the words stay in the field, and it says so
  await buyer.route("**/api/orders/*/talk", (route) => (route.request().method() === "POST" ? route.abort() : route.continue()));
  await sheet.getByLabel("写一句").fill("在吗");
  await sheet.getByRole("button", { name: "发送" }).click();
  await expect(sheet.getByRole("alert")).toBeVisible();
  await expect(sheet.getByLabel("写一句")).toHaveValue("在吗");
  await expect(sheet.locator(".talk-note")).toHaveCount(0);
  await buyer.unroute("**/api/orders/*/talk");
  await sheet.getByRole("button", { name: "发送" }).click();
  await expect(sheet.locator(".talk-note")).toHaveCount(1);
  await expect(sheet.getByRole("alert")).toHaveCount(0);
  const answered = await request.post(`/tuan/api/my/orders/${code}/talk`, { headers: { authorization: `Bearer ${SESSION.leader}` }, data: { ready: "ready" } });
  expect(answered.ok(), await answered.text()).toBe(true);
  await expect(sheet.locator(".talk-note").nth(1)).toContainText("准备好了，可以来取", { timeout: 15_000 });
});

const picture = { name: "transfer.jpg", mimeType: "image/jpeg", buffer: Buffer.from(JPEG_BASE64, "base64") };
const drawn = (picture: ReturnType<Page["locator"]>) => picture.evaluate((img) => (img as HTMLImageElement).naturalWidth);

// 留言里的图 (T162): what a transfer came to, where the door is
test("a buyer who has paid sends the shop a screenshot of it, the shop sees it large and sends one back", async ({ browser, request }) => {
  const { id, slug } = await start(request);
  const mine = await order(request, id, { name: "孙悦", phone: "604 555 0175" }, [["黄小米", 1000]]);
  const { code } = mine.order;
  const buyer = await phone(browser);
  await buyer.addInitScript((one) => localStorage.setItem("tuan.orders", JSON.stringify([one])), { code, tail: "0175", offerId: id, title: "", shop: "", at: Date.now() });
  await buyer.goto(`/tuan/o/${code}`);
  await expect(buyer.getByText("发转账截图给店家")).toHaveCount(0);
  await buyer.getByRole("button", { name: "我付好了，告诉店家" }).click();
  await expect(buyer.locator(".i-paid")).toContainText("告诉店家你付了");
  await fits(buyer, "an order that says it's paid");
  await clean(buyer, "#app");
  // picked on the page, it's in the sheet as that opens, to be sent with a tap
  await buyer.getByLabel("发转账截图给店家").setInputFiles(picture);
  const sheet = buyer.getByRole("dialog");
  await expect(sheet.locator(".talk-pics img")).toHaveCount(1);
  await expect(sheet.getByRole("button", { name: "发送" })).toBeEnabled();
  // (what doesn't get through stays there)
  await buyer.route("**/api/orders/*/pictures", (route) => route.abort());
  await sheet.getByRole("button", { name: "发送" }).click();
  await expect(sheet.getByRole("alert")).toBeVisible();
  await expect(sheet.locator(".talk-pics img")).toHaveCount(1);
  await buyer.unroute("**/api/orders/*/pictures");
  await sheet.getByRole("button", { name: "发送" }).click();
  await expect(sheet.locator(".talk-pics")).toHaveCount(0);
  const sent = sheet.locator(".talk-mine .review-photo img");
  await expect(sent).toHaveCount(1);
  expect(await drawn(sent)).toBeGreaterThan(0);
  await fits(buyer, "a message that's a picture");
  await clean(buyer, ".sheet");
  await sheet.getByRole("button", { name: "关闭" }).click();
  await expect(buyer.locator(".talk-strip")).toContainText("[图片]");
  await expect(buyer.getByText("发转账截图给店家")).toHaveCount(0);

  // the shop: its list says it's a picture, over what they said
  const shop = await phone(browser, { session: SESSION.leader });
  await shop.goto(`/tuan/my/orders?shop=${slug}`);
  const wrote = shop.locator('.wb-group[data-part="said"]');
  await expect(wrote.locator(".talk-strip")).toContainText("[图片]");
  await expect(wrote).toContainText("说付过了");
  await wrote.getByRole("button", { name: /^回一句/ }).click();
  const room = shop.getByRole("dialog").filter({ has: shop.locator(".talk-room") });
  const theirs = room.locator(".talk-note .review-photo img");
  await expect(theirs).toHaveCount(1);
  await expect.poll(() => drawn(theirs)).toBeGreaterThan(0);
  // large, over the messages; the phone's back button puts it away and leaves them
  await room.locator(".talk-note .review-photo").click();
  const large = shop.getByRole("dialog", { name: "留言里的图" });
  await expect(large.locator(".look-photo")).toBeVisible();
  const [box, view] = [await large.boundingBox(), shop.viewportSize()!];
  expect(box!.width).toBeGreaterThan(view.width * 0.9);
  await clean(shop, ".look-frame");
  await shop.goBack();
  await expect(large).toHaveCount(0);
  await expect(room.locator(".talk-room")).toBeVisible();
  // it answers with two, and a word; three is the most
  await room.locator('input[name="talk-photo"]').setInputFiles([picture, picture, picture, picture]);
  await expect(room.locator(".talk-pics img")).toHaveCount(3);
  await expect(room.getByRole("alert")).toContainText("一次最多 3 张");
  await room.getByRole("button", { name: "去掉这张图（第 3 张）" }).click();
  await room.getByLabel("写一句").fill("收到了。从这个门进");
  await room.getByRole("button", { name: "发送" }).click();
  await expect(room.locator(".talk-mine")).toHaveCount(1);
  await expect(room.locator(".talk-mine .review-photo")).toHaveCount(2);
  await expect(room.locator(".talk-mine")).toContainText("收到了。从这个门进");
  await fits(shop, "messages with pictures");

  await buyer.reload();
  await expect(buyer.locator(".talk-strip")).toContainText("[图片] 收到了。从这个门进");
  await buyer.locator(".talk-strip").click();
  await expect(sheet.locator(".talk-note:not(.talk-mine) .review-photo img")).toHaveCount(2);
});

test("one nobody at the shop has read in ten minutes: how else to reach them", async ({ browser, request }) => {
  const { id, slug } = await start(request);
  const set = await request.post(`/tuan/api/my/shops/${slug}`, { headers: { authorization: `Bearer ${SESSION.leader}` }, data: { changed: ["look"], look: { phone: "604-555-0100" } } });
  expect(set.ok(), await set.text()).toBe(true);
  const mine = await order(request, id, { name: "韩梅", phone: "604 555 0174" }, [["黄小米", 1000]]);
  const { code } = mine.order;
  const wrote = await request.post(`/tuan/api/orders/${code}/talk`, { headers: { "x-tail": "0174" }, data: { ready: "late" } });
  expect(wrote.ok(), await wrote.text()).toBe(true);
  const buyer = await phone(browser);
  await buyer.addInitScript((one) => localStorage.setItem("tuan.orders", JSON.stringify([one])), { code, tail: "0174", offerId: id, title: "", shop: "", at: Date.now() });
  let ago = 60_000;
  await buyer.route("**/api/orders/*/talk", async (route) => {
    const answer = await route.fetch();
    const page = (await answer.json()) as { notes: { at: number }[] };
    for (const note of page.notes) note.at -= ago;
    await route.fulfill({ response: answer, json: page });
  });
  await buyer.goto(`/tuan/o/${code}?talk=1`);
  const sheet = buyer.getByRole("dialog");
  await expect(sheet.locator(".talk-note")).toHaveCount(1);
  await expect(sheet.getByText("店家还没看到")).toHaveCount(0);
  ago = 11 * 60_000;
  await expect(sheet.getByText("店家还没看到，急事直接联系")).toBeVisible({ timeout: 15_000 });
  await expect(sheet.getByRole("link", { name: "打电话" })).toHaveAttribute("href", /tel:.*6045550100|tel:604-555-0100/);
});

test("an example shop's sample orders can be answered to try it, and nothing is sent", async ({ browser, request }) => {
  const { id, slug } = await start(request, {}, { demo: true });
  const mine = await order(request, id, { name: "示例顾客", phone: "604 555 0173" }, [["黄小米", 1000]]);
  const wrote = await request.post(`/tuan/api/orders/${mine.order.code}/talk`, { headers: { "x-tail": "0173" }, data: { words: "我自己写的话" } });
  expect(wrote.ok(), await wrote.text()).toBe(true);
  const visitor = await phone(browser);
  await visitor.goto(`/tuan/my/t/${id}?look=${slug}`);
  const card = visitor.locator(".order", { hasText: "示**" });
  await card.getByRole("button", { name: /留言$/ }).first().click();
  const sheet = visitor.getByRole("dialog");
  await expect(sheet.locator(".talk-note").first()).toContainText("访客自己写的话，这里不显示");
  await expect(sheet).not.toContainText("我自己写的话");
  // (nothing of theirs is sent from here: no pictures)
  await expect(sheet.locator('input[name="talk-photo"]')).toHaveCount(0);
  await sheet.getByRole("button", { name: "准备好了，可以来取" }).click();
  await expect(sheet.locator(".talk-mine").last()).toContainText("准备好了，可以来取");
  const kept = await request.get(`/tuan/api/orders/${mine.order.code}/talk`, { headers: { "x-tail": "0173" } });
  expect(((await kept.json()) as { notes: unknown[] }).notes).toHaveLength(2);
});
