import AxeBuilder from "@axe-core/playwright";
import { expect, test, type APIRequestContext, type Page } from "@playwright/test";
import type { DeskPage, Made } from "../../src/api.ts";
import { SESSION } from "../accounts.ts";
import { offerDoc } from "../sample.ts";
import { as, catchCopies, copied, DAY, fits, phone, putAway, sheets, still, word } from "./help.ts";

test.afterEach(putAway);

// 贴名单 (T147): a group chat's 接龙 pasted whole, looked over, and written down as orders. Made-up people only.

async function shopOf(request: APIRequestContext, demo = false): Promise<{ id: string; slug: string }> {
  const slug = `chain-${word()}`;
  const made = await request.post("/tuan/api/admin/shops", { headers: as(SESSION.owner), data: { slug, demo, name: "接龙小厨（测试）", contact: "微信 chain-test", pay: "e-Transfer: pay@example.com", members: ["leader@example.com"] } });
  expect(made.status(), await made.text()).toBe(200);
  const offer = await request.post(`/tuan/api/my/shops/${slug}/offers`, { headers: as(SESSION.leader), data: offerDoc(Date.now() + DAY) });
  expect(offer.status(), await offer.text()).toBe(201);
  return { id: ((await offer.json()) as Made).id, slug };
}
const ROSTER = `#接龙
本周大米团 周五到货

1. 王小美 大米2 鸡蛋1
2. 李雷 米1袋
3. 小雨妈妈 鸡蛋两盒 604-555-0133 已付
4. 张姐 豆腐2 鸡蛋1，本拿比自提
5. 小雨妈妈 加一袋大米
6. 韩梅 取消`;
/** From the list of orders to the box a roster goes in. */
async function toBox(page: Page) {
  await page.getByRole("button", { name: "记一单" }).click();
  await page.getByRole("button", { name: "有接龙？整段贴进来" }).click();
  await expect(page.getByLabel("接龙", { exact: true })).toBeVisible();
}
const row = (page: Page, name: string, nth = 0) => page.locator(".chain-row", { hasText: name }).nth(nth);

test("a roster pasted whole: what isn't clear is asked, the rest is read, and they're all orders with one tap", async ({ browser, request }) => {
  const { id, slug } = await shopOf(request);
  const page = await phone(browser, { session: SESSION.leader });
  await catchCopies(page);
  await page.goto(`/tuan/my/orders?shop=${slug}`);
  await toBox(page);
  await fits(page, "the box for a roster");
  await page.getByLabel("接龙", { exact: true }).fill(ROSTER);
  await page.getByRole("button", { name: "看看谁要什么" }).click();
  const sheet = page.getByRole("dialog");
  await expect(row(page, "王小美")).toContainText("五常大米 10kg ×2、土鸡蛋 30 枚 ×1");
  await expect(row(page, "王小美")).toContainText("$89.50");
  await expect(row(page, "王小美").getByRole("checkbox")).toBeChecked();
  // whoever took it back is left out
  await expect(row(page, "韩梅").getByRole("checkbox")).not.toBeChecked();
  await fits(page, "a roster looked over");
  await still(page);
  expect((await new AxeBuilder({ page }).include(".sheet").analyze()).violations.map((one) => `${one.id}: ${one.nodes.map((node) => node.target).join(" ")}`)).toEqual([]);

  // 米 is three of the goods; 豆腐 is none of them; what the same person added further down is one order
  await expect(row(page, "李雷")).toContainText("「米」是哪一样？");
  await row(page, "李雷").getByRole("button", { name: /东北珍珠米/ }).click();
  await expect(row(page, "李雷")).toContainText("东北珍珠米 15lb ×1");
  await expect(row(page, "张姐")).toContainText("「豆腐2」不在这个单子里");
  await row(page, "张姐").getByRole("button", { name: "不管它" }).click();
  await row(page, "小雨妈妈", 1).getByRole("button", { name: "合成一单" }).click();
  await expect(page.locator(".chain-row", { hasText: "小雨妈妈" })).toHaveCount(1);
  await expect(row(page, "小雨妈妈")).toContainText("$65.00");
  await sheet.getByRole("button", { name: "记下这 4 单 · $190.50" }).click();

  await expect(sheet.getByText("4 单都记好了")).toBeVisible({ timeout: 15_000 });
  await expect(sheet.locator(".sum-lines")).toContainText("土鸡蛋 30 枚");
  await sheet.getByRole("button", { name: "复制每人多少钱，发回群里" }).click();
  await expect(sheet.getByRole("button", { name: "复制好了，去群里粘贴" })).toBeVisible();
  expect(await copied(page)).toBe(`【接龙小厨（测试）】本周大米团 · 周五到货，每人多少钱
1. 王小美 $89.50：五常大米 10kg ×2、土鸡蛋 30 枚 ×1
2. 李雷 $22.50：东北珍珠米 15lb ×1
3. 小雨妈妈 $65.00：五常大米 10kg ×1、土鸡蛋 30 枚 ×2
4. 张姐 $13.50：土鸡蛋 30 枚 ×1
付款：e-Transfer: pay@example.com`);
  await sheet.getByRole("button", { name: "好了", exact: true }).click();
  await expect(sheet).toHaveCount(0);
  await expect(page.locator(".wb-order", { hasText: "李雷" })).toContainText("$22.50");
  const { orders } = await sheets(request, id);
  expect(orders.map((order) => [order.seq, order.name, order.phone, order.pickupId !== null]).sort()).toEqual([[1, "王小美", "", true], [2, "李雷", "", true], [3, "小雨妈妈", "6045550133", true], [4, "张姐", "", true]]);
});

test("pasted again with one more in it, only the new one goes in; and one can be put right first", async ({ browser, request }) => {
  const { id, slug } = await shopOf(request);
  const page = await phone(browser, { session: SESSION.leader });
  await page.goto(`/tuan/my/t/${id}`);
  await page.locator(".act", { hasText: "记一单" }).click();
  await page.getByRole("button", { name: "有接龙？整段贴进来" }).click();
  await page.getByLabel("接龙", { exact: true }).fill("1. 王小美 大米2\n2. 李雷 鸡蛋1");
  await page.getByRole("button", { name: "看看谁要什么" }).click();
  await page.getByRole("button", { name: /^记下这 2 单/ }).click();
  const sheet = page.getByRole("dialog");
  await expect(sheet.getByText("2 单都记好了")).toBeVisible({ timeout: 15_000 });
  await sheet.getByRole("button", { name: "好了", exact: true }).click();
  await expect(page.locator("li.order")).toHaveCount(2);

  await page.getByRole("button", { name: "更多工具" }).click();
  await page.locator(".act", { hasText: "记一单" }).click();
  await page.getByRole("button", { name: "有接龙？整段贴进来" }).click();
  await page.getByLabel("接龙", { exact: true }).fill("1. 王小美 大米2\n2. 李雷 鸡蛋1\n3. 韩梅 鸡蛋1");
  await page.getByRole("button", { name: "看看谁要什么" }).click();
  await expect(row(page, "王小美")).toContainText("已经有这一单了，#1");
  await expect(row(page, "王小美").getByRole("checkbox")).not.toBeChecked();
  // 韩梅 wants two, and it's to be brought
  await row(page, "韩梅").locator(".chain-open").click();
  const fix = page.getByRole("dialog", { name: "改这一单" });
  await expect(fix.locator(".chain-raw")).toHaveText("3. 韩梅 鸡蛋1");
  await fix.getByRole("button", { name: "增加 土鸡蛋 30 枚" }).click();
  await fix.getByRole("button", { name: /^下一步/ }).click();
  await fix.getByRole("button", { name: /列治文/ }).click();
  await fix.getByRole("button", { name: /^改好了/ }).click();
  await expect(fix.getByText("写一下送到哪里")).toBeVisible();
  await fix.locator('textarea[name="address"]').fill("1234 No. 3 Rd, Richmond");
  await fix.getByRole("button", { name: "改好了 · $32.00" }).click();
  await expect(fix).toHaveCount(0);
  await expect(row(page, "韩梅")).toContainText("$32.00");
  await page.getByRole("button", { name: "记下这 1 单 · $32.00" }).click();
  await expect(sheet.getByText("1 单都记好了")).toBeVisible({ timeout: 15_000 });
  expect((await sheets(request, id)).orders).toHaveLength(3);
  const desk = (await (await request.get(`/tuan/api/my/shops/${slug}/orders`, { headers: as(SESSION.leader) })).json()) as DeskPage;
  expect(desk.orders.map((order) => [order.name, order.due]).sort()).toEqual([["李雷", 1350], ["王小美", 7600], ["韩梅", 3200]]);
});

test("closed by a slip, it's all still there; the signal drops halfway: what's in is in, a second tap goes on, and nobody is in twice", async ({ browser, request }) => {
  const { id, slug } = await shopOf(request);
  const page = await phone(browser, { session: SESSION.leader });
  await page.goto(`/tuan/my/orders?shop=${slug}`);
  await toBox(page);
  await page.getByLabel("接龙", { exact: true }).fill("1. 王小美 大米1\n2. 李雷 大米1\n3. 韩梅 大米1");
  await page.getByRole("button", { name: "看看谁要什么" }).click();
  await row(page, "韩梅").locator(".cust-pick").click();
  await page.getByRole("dialog").getByRole("button", { name: "关闭" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.getByRole("button", { name: "记一单" }).click();
  await page.getByRole("button", { name: "有接龙？整段贴进来" }).click();
  await expect(row(page, "韩梅").getByRole("checkbox")).not.toBeChecked();
  await row(page, "韩梅").locator(".cust-pick").click();
  // (the second one gets there, and its answer is lost on the way back)
  let nth = 0;
  await page.route("**/api/my/offers/*/write", async (route) => {
    if (route.request().method() !== "POST" || ++nth !== 2) return route.fallback();
    await route.fetch();
    await route.abort();
  });
  await page.getByRole("button", { name: /^记下这 3 单/ }).click();
  await expect(page.getByRole("alert").filter({ hasText: "网断了，记好了 1 单" })).toBeVisible({ timeout: 15_000 });
  await page.getByRole("button", { name: /^记下这 2 单/ }).click();
  await expect(page.getByRole("dialog").getByText("2 单都记好了")).toBeVisible({ timeout: 15_000 });
  await expect(page.getByRole("dialog").getByText("另外 1 单以前记过")).toBeVisible();
  expect((await sheets(request, id)).orders.map((order) => order.name).sort()).toEqual(["李雷", "王小美", "韩梅"]);
});

test("numbers people wrote themselves: a 2 twice and one with none are three people's orders, and what's in nobody's row is said (T216)", async ({ browser, request }) => {
  const { slug } = await shopOf(request);
  const page = await phone(browser, { session: SESSION.leader });
  await page.goto(`/tuan/my/orders?shop=${slug}`);
  await toBox(page);
  await page.getByLabel("接龙", { exact: true }).fill("1. 王小美 大米1\n2. 李雷 大米2\n2. 张姐 鸡蛋1 604-555-0134\n小陈 鸡蛋3\n\n合计：大米3 鸡蛋4\n付款：e-transfer");
  await page.getByRole("button", { name: "看看谁要什么" }).click();
  await expect(page.locator(".chain-row")).toHaveCount(4);
  for (const [name, goods] of [["王小美", "五常大米 10kg ×1"], ["李雷", "五常大米 10kg ×2"], ["张姐", "土鸡蛋 30 枚 ×1"], ["小陈", "土鸡蛋 30 枚 ×3"]]) await expect(row(page, name)).toContainText(goods);
  const rest = page.locator("details", { hasText: "没读进去的 1 行" });
  await expect(rest.getByText("合计：大米3 鸡蛋4")).toBeHidden();
  await rest.locator("summary").click();
  await expect(rest.getByText("合计：大米3 鸡蛋4")).toBeVisible();
  await fits(page, "a roster with a line that wasn't read");
  await still(page);
  expect((await new AxeBuilder({ page }).include(".sheet").analyze()).violations.map((one) => `${one.id}: ${one.nodes.map((node) => node.target).join(" ")}`)).toEqual([]);
  await expect(page.getByRole("button", { name: /^记下这 4 单/ })).toBeEnabled();
});

test("at an example shop it can all be tried, and nothing of it is sent", async ({ browser, request }) => {
  const { id, slug } = await shopOf(request, true);
  const page = await phone(browser);
  const sent: string[] = [];
  page.on("request", (one) => void (one.method() !== "GET" && sent.push(one.url())));
  await page.goto(`/tuan/my/orders?look=${slug}`);
  await toBox(page);
  await page.getByRole("button", { name: "看个例子" }).click();
  await page.getByRole("button", { name: "看看谁要什么" }).click();
  await page.getByRole("button", { name: /^记下这 4 单/ }).click();
  await expect(page.getByText("4 单都记好了")).toBeVisible();
  await page.getByRole("dialog").getByRole("button", { name: "好了", exact: true }).click();
  await expect(page.locator(".wb-order", { hasText: "王小美" })).toBeVisible();
  expect(sent.filter((url) => url.includes("/write"))).toEqual([]);
  expect((await sheets(request, id)).orders).toHaveLength(0);
});
