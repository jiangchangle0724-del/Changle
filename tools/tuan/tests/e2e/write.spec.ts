import { expect, test, type APIRequestContext } from "@playwright/test";
import type { DeskPage, Made } from "../../src/api.ts";
import { SESSION } from "../accounts.ts";
import { offerDoc } from "../sample.ts";
import { as, catchCopies, copied, DAY, phone, putAway, sheets, word } from "./help.ts";

test.afterEach(putAway);

// 记一单 (T146): an order a shop got somewhere else, written down by its own people. Made-up people only.

async function shopOf(request: APIRequestContext, demo = false): Promise<{ id: string; slug: string }> {
  const slug = `write-${word()}`;
  const made = await request.post("/tuan/api/admin/shops", { headers: as(SESSION.owner), data: { slug, demo, name: "记单小厨（测试）", contact: "微信 write-test", members: ["leader@example.com"] } });
  expect(made.status(), await made.text()).toBe(200);
  const offer = await request.post(`/tuan/api/my/shops/${slug}/offers`, { headers: as(SESSION.leader), data: offerDoc(Date.now() + DAY) });
  expect(offer.status(), await offer.text()).toBe(201);
  return { id: ((await offer.json()) as Made).id, slug };
}

test("an order made on WeChat is written down: what's in it, whose it is, paid; it's on the list, and they can be sent the way to it", async ({ browser, request }) => {
  const { id, slug } = await shopOf(request);
  const page = await phone(browser, { session: SESSION.leader });
  await catchCopies(page);
  await page.goto(`/tuan/my/orders?shop=${slug}`);
  await page.getByRole("button", { name: "记一单" }).click();
  const sheet = page.getByRole("dialog");
  // nothing yet: there's nothing to go on with
  await expect(sheet.getByRole("button", { name: "先选商品" })).toBeDisabled();
  await sheet.getByRole("button", { name: "增加 五常大米 10kg" }).click();
  await sheet.getByRole("button", { name: "增加 五常大米 10kg" }).click();
  await sheet.getByRole("button", { name: "增加 土鸡蛋 30 枚" }).click();
  await sheet.getByRole("button", { name: "下一步 · $89.50" }).click();

  // whose it is has to be said, and a number has ten digits
  await sheet.getByRole("button", { name: /^记下来/ }).click();
  await expect(sheet.getByText("写一下是谁的")).toBeVisible();
  await expect(sheet.locator('input[name="who"]')).toBeFocused();
  await sheet.locator('input[name="who"]').fill("楼下王太");
  await sheet.locator('input[name="number"]').fill("604 555");
  await sheet.getByRole("button", { name: /^记下来/ }).click();
  await expect(sheet.getByText("电话要有 10 位数字")).toBeVisible();
  await sheet.locator('input[name="number"]').fill("604 555 0166");
  await sheet.getByRole("button", { name: "本拿比", exact: true }).click();
  await sheet.getByRole("button", { name: "付过了" }).click();
  await sheet.locator('input[name="less"]').fill("1.5");
  await expect(sheet.locator(".sums")).toContainText("店家少收");
  await sheet.getByRole("button", { name: "记下来 · $88.00" }).click();

  await expect(sheet).toHaveCount(0);
  await expect(page.locator(".toast")).toContainText("楼下王太 的单记好了 · $88.00");
  const card = page.locator(".wb-order", { hasText: "楼下王太" });
  await expect(card).toContainText("已收款");
  await expect(card).toContainText("本拿比");
  await expect(card).toBeInViewport();
  const { orders } = await sheets(request, id);
  expect(orders).toHaveLength(1);
  expect(orders[0]).toMatchObject({ status: "confirmed", name: "楼下王太", phone: "6045550166" });
  await page.locator(".toast").getByRole("button", { name: "复制给客人" }).click();
  await expect(page.locator(".toast")).toContainText("复制好了");
  // (which four aren't said: it may well be pasted in a group chat)
  expect(await copied(page)).toMatch(new RegExp(`一共 \\$88\\.00。.*/tuan/o/${orders[0].code}（打开时填你电话的后四位）$`));

  // they open it by its link and the last four digits, as anyone's order is opened
  const buyer = await phone(browser);
  await buyer.goto(`/tuan/o/${orders[0].code}`);
  await buyer.locator('input[inputmode="numeric"]').first().fill("0166");
  await buyer.locator('button[type="submit"]').first().click();
  await expect(buyer.locator(".ticket .code")).toHaveText(orders[0].code);
  await expect(buyer.getByText("店家少收")).toBeVisible();
});

test("a good that has run out can't be put in, going back keeps what was picked, and by post or delivery an address is asked for", async ({ browser, request }) => {
  const { slug, id } = await shopOf(request);
  const page = await phone(browser, { session: SESSION.leader });
  await page.goto(`/tuan/my/t/${id}`);
  await page.locator(".act", { hasText: "记一单" }).click();
  const sheet = page.getByRole("dialog");
  // (ten boxes there are; the eleventh isn't there to be had)
  const row = sheet.locator(".write-row", { hasText: "土鸡蛋" });
  await expect(row).toContainText("剩 10 盒");
  await row.getByRole("button").click();
  for (let n = 1; n < 10; n++) await row.getByRole("button", { name: /^增加/ }).click();
  await expect(row.getByRole("button", { name: /^增加/ })).toBeDisabled();
  await sheet.getByRole("button", { name: /^下一步/ }).click();
  await sheet.getByRole("button", { name: /改商品/ }).click();
  await expect(row.locator(".step-n")).toHaveText("10");
  await sheet.getByRole("button", { name: /^下一步/ }).click();
  await sheet.locator('input[name="who"]').fill("李雷");
  await sheet.getByRole("button", { name: /列治文/ }).click();
  await sheet.getByRole("button", { name: /^记下来/ }).click();
  await expect(sheet.getByText("写一下送到哪里")).toBeVisible();
  await sheet.locator('textarea[name="address"]').fill("1234 No. 3 Rd, Richmond");
  await sheet.getByRole("button", { name: /^记下来/ }).click();
  await expect(page.locator(".toast")).toContainText("李雷 的单记好了");
  await expect(page.locator("li.order", { hasText: "李雷" })).toContainText("1234 No. 3 Rd");
  // (nobody ordered just now, so it doesn't ring)
  await expect(page.locator(".toast")).toContainText("李雷 的单记好了");
  // with no number nobody could open it to read a message, so none is offered; whoever comes for it is found by name
  const card = page.locator("li.order", { hasText: "李雷" });
  await card.getByRole("button", { name: /^更多/ }).first().click();
  await expect(card.getByRole("button", { name: /写一句/ })).toHaveCount(0);
  // …and they're sent a picture of it instead of the way to it (单子图, T149: receipt.spec.ts)
  await expect(page.locator(".toast").getByRole("button", { name: "发单子图" })).toBeVisible();
  // another one: what the first took is off the shelf
  if (!(await page.getByRole("button", { name: "记一单", exact: true }).isVisible())) await page.getByRole("button", { name: "更多工具" }).click();
  await page.getByRole("button", { name: "记一单", exact: true }).click();
  await expect(sheet.locator(".write-row", { hasText: "土鸡蛋" })).toContainText("卖完了");
  const desk = (await (await request.get(`/tuan/api/my/shops/${slug}/orders`, { headers: as(SESSION.leader) })).json()) as DeskPage;
  expect(desk.orders).toHaveLength(1);
  await sheet.getByRole("button", { name: "关闭" }).click();
  await page.getByRole("button", { name: "查取货码" }).click();
  await sheet.getByLabel("订单号、电话后四位或名字").fill("李");
  await expect(sheet.getByRole("heading", { level: 3 })).toHaveText(/^#1 · .+ · 李雷$/);
  // on the group buy's own page they're one of who's in, and their name isn't told
  const buyer = await phone(browser);
  await buyer.goto(`/tuan/t/${id}`);
  await expect(buyer.locator(".roster")).toContainText("一位买家");
  await expect(buyer.locator("body")).not.toContainText("李雷");
});

test("an example shop's can be tried: it's on this phone's list, and nothing is sent", async ({ browser, request }) => {
  const { slug, id } = await shopOf(request, true);
  const page = await phone(browser);
  const sent: string[] = [];
  page.on("request", (one) => void (one.method() !== "GET" && sent.push(one.url())));
  await page.goto(`/tuan/my/orders?look=${slug}`);
  await page.getByRole("button", { name: "记一单" }).click();
  const sheet = page.getByRole("dialog");
  await sheet.locator(".write-add").first().click();
  await sheet.getByRole("button", { name: /^下一步/ }).click();
  await sheet.locator('input[name="who"]').fill("韩梅");
  await sheet.getByRole("button", { name: /^记下来/ }).click();
  await expect(page.locator(".wb-order", { hasText: "韩梅" })).toBeVisible();
  expect(sent.filter((url) => url.includes("/write"))).toEqual([]);
  expect((await sheets(request, id)).orders).toHaveLength(0);
});
