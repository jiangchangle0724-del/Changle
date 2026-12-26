import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { SESSION } from "../accounts.ts";
import { as, fits, order, phone, putAway, sheets, start, still } from "./help.ts";

test.afterEach(putAway);

// 我付好了 (T150): a buyer says they've paid, and the shop looks for it. Made-up people only.

const clean = async (page: Page, part: string) => {
  await still(page);
  expect((await new AxeBuilder({ page }).include(part).analyze()).violations.map((one) => `${one.id}: ${one.nodes.map((node) => node.target).join(" ")}`)).toEqual([]);
};

/** An order the shop has confirmed, open on its buyer's phone. */
async function confirmed(browser: Parameters<typeof phone>[0], request: Parameters<typeof sheets>[0], id: string, name: string, tail: string): Promise<{ code: string; page: Page }> {
  const { order: placed } = await order(request, id, { name, phone: `604555${tail}` }, [["五常大米", 1000]]);
  expect((await request.post(`/tuan/api/my/orders/${placed.code}`, { headers: as(SESSION.leader), data: { do: "confirm" } })).ok()).toBe(true);
  const page = await phone(browser);
  await page.goto(`/tuan/o/${placed.code}`);
  await page.fill('input[name="tail"]', tail);
  await page.getByRole("button", { name: "打开" }).click();
  await expect(page.locator(".pay-memo")).toBeVisible();
  return { code: placed.code, page };
}

test("a buyer says they've paid: the shop looks for it, says it isn't in, and marks it when it is", async ({ browser, request }) => {
  const { id, slug } = await start(request);
  const { code, page: buyer } = await confirmed(browser, request, id, "王小美", "0181");
  await order(request, id, { name: "李雷", phone: "6045550182" }, [["黄小米", 1000]]);
  await order(request, id, { name: "韩梅梅", phone: "6045550183" }, [["黄小米", 1000]]);

  // what's next is to pay: down to how, then a tap once it's sent
  const say = buyer.getByRole("button", { name: "我付好了，告诉店家" });
  await buyer.getByRole("button", { name: /^怎么付 \$/ }).click();
  await expect(say).toBeInViewport();
  await clean(buyer, "#app");
  await say.click();
  await expect(buyer.locator(".i-paid")).toContainText("告诉店家你付了");
  await expect(say).toHaveCount(0);
  await expect(buyer.getByRole("button", { name: /^怎么付 \$/ })).toHaveCount(0);
  await expect(buyer.locator(".stage")).toContainText("等店家收到钱");
  await fits(buyer, "an order they say they've paid");
  await clean(buyer, "#app");
  await buyer.reload();
  await expect(buyer.locator(".i-paid")).toBeVisible();

  // the shop: on 今天, then first of what's to be done, with the way to say it's in
  const shop = await phone(browser, { session: SESSION.leader });
  await shop.goto(`/tuan/my?shop=${slug}`);
  await shop.getByRole("navigation", { name: "等你回的" }).getByRole("link", { name: "说付过了 · 1 单要核对" }).click();
  const claims = shop.locator('.wb-group[data-part="claimed"]');
  await expect(claims.getByRole("heading", { level: 2 })).toHaveText(/说付过了，核对一下\s*1/);
  await expect(claims.getByRole("button", { name: /^收到 \$/ })).toBeVisible();
  await expect(claims.locator(".talk-strip")).toHaveCount(0);
  await fits(shop, "orders whose buyers say they've paid");
  await clean(shop, ".wb-body");

  // (nobody asks them again in the group)
  await shop.goto(`/tuan/my/orders?shop=${slug}&show=pay`);
  await shop.getByRole("button", { name: /^把没付的 2 单发到群里/ }).click();
  await expect(shop.locator(".owe-text")).toHaveValue(/还没付的 2 位[\s\S]*说付过的，我在核对：1\. 王/);
  await shop.keyboard.press("Escape");

  // it isn't in: asked where it went, they're told, and may say it again
  await claims.getByRole("button", { name: "没看到，问一下" }).click();
  await shop.getByRole("dialog").getByRole("button", { name: "还没看到你的钱，麻烦看看发到哪里了" }).click();
  await expect(shop.getByRole("dialog").locator(".talk-mine")).toHaveCount(1);
  await shop.getByRole("dialog").getByRole("button", { name: "关闭" }).click();
  await expect(claims).toHaveCount(0);
  await buyer.reload();
  await expect(buyer.locator(".talk-strip")).toContainText("还没看到你的钱");
  await say.click();
  await expect(buyer.locator(".i-paid")).toBeVisible();

  // it's in
  await shop.goto(`/tuan/my/orders?shop=${slug}`);
  await claims.getByRole("button", { name: /^收到 \$/ }).click();
  await expect(shop.locator(".toast")).toContainText("王小美");
  await expect(claims).toHaveCount(0);
  await buyer.reload();
  await expect(buyer.getByRole("button", { name: "收据", exact: true })).toBeVisible();
  await expect(buyer.locator(".i-paid")).toHaveCount(0);
  expect((await sheets(request, id)).orders.find((one) => one.code === code)!.paidAt).not.toBeNull();
});

test("收款对账 names those who say they've paid till what's pasted has theirs, and a shop paid in cash asks nobody", async ({ browser, request }) => {
  const { id, slug } = await start(request);
  const { code, page: buyer } = await confirmed(browser, request, id, "王小美", "0184");
  await buyer.getByRole("button", { name: "我付好了，告诉店家" }).click();
  await expect(buyer.locator(".i-paid")).toBeVisible();
  const { due } = (await (await request.get(`/tuan/api/my/shops/${slug}/payments`, { headers: as(SESSION.leader) })).json()).orders[0] as { due: number };

  const shop = await phone(browser, { session: SESSION.leader });
  await shop.goto(`/tuan/my/s/${slug}/pay`);
  const claim = shop.locator(".pay-claim");
  await expect(claim).toContainText(/第 1 单 王小美[\s\S]*说付过了/);
  await clean(shop, "#app");
  await shop.fill('textarea[name="paste"]', `INTERAC e-Transfer: You've received $12.34 from SOMEONE ELSE and it has been automatically deposited.`);
  await shop.getByRole("button", { name: "对一对" }).click();
  await expect(claim).toHaveCount(1);
  await shop.fill('textarea[name="paste"]', `INTERAC e-Transfer: You've received $${(due / 100).toFixed(2)} from XIAOMEI WANG and it has been automatically deposited.\nMessage:\n${code}`);
  await shop.getByRole("button", { name: "对一对" }).click();
  await expect(shop.locator(".pay-row-sure")).toHaveCount(1);
  await expect(claim).toHaveCount(0);

  // on its own page: the claim, and the button that settles it first in line
  await shop.goto(`/tuan/my/t/${id}?order=${code}`);
  await expect(shop.locator(".wb-claimed")).toContainText("说付过了");
  await expect(shop.locator(".btn-primary", { hasText: /^记为已收/ })).toBeVisible();
  await expect(shop.locator(".talk-strip")).toHaveCount(0);

  // cash changes hands at the door: there's nothing to say beforehand
  expect((await request.post(`/tuan/api/my/shops/${slug}`, { headers: as(SESSION.leader), data: { name: "大米团（测试）", pay: "", pays: { ways: ["cash"], email: "", cardFee: 0 } } })).ok()).toBe(true);
  const { page: other } = await confirmed(browser, request, id, "李雷", "0185");
  await expect(other.getByRole("button", { name: "我付好了，告诉店家" })).toHaveCount(0);
});
