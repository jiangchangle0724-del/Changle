import { expect, test, type APIRequestContext, type Page } from "@playwright/test";
import type { MyOfferDoc } from "../../src/api";
import { SESSION } from "../accounts";
import { as, catchCopies, copied, offerOf, order, sheets, start, still } from "./help";

const headers = as(SESSION.leader);
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const buy = (request: APIRequestContext, id: string, tail: string, more = {}) =>
  order(request, id, { name: "测试" + tail, phone: "604555" + tail }, [["东北珍珠米", 1000]], more);
async function weighedOrder(request: APIRequestContext) {
  const { id } = await start(request, { items: [{ name: "柠檬", unit: "g", price: 300 }, { name: "西瓜", unit: "kg", price: 1000 }] });
  await order(request, id, { name: "称重测试", phone: "6045550111" }, [["柠檬", 1000], ["西瓜", 1000]]);
  return id;
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(token => localStorage.setItem("changle.session", token), SESSION.leader);
});

test("O01 confirming a mixed selection keeps both orders payable", async ({ page, request }) => {
  const { id } = await start(request);
  await buy(request, id, "0111");
  const { order: second } = await buy(request, id, "0112");
  expect((await request.post(`/tuan/api/my/orders/${second.code}`, { headers, data: { do: "confirm" } })).ok()).toBe(true);
  await page.goto(`/tuan/my/t/${id}`);
  await button(page, "批量处理").click();
  await button(page, "选中符合条件的 2 单").click();
  const dock = page.locator(".bulk-dock");
  await dock.getByRole("button", { name: "确认" }).click();
  await expect(dock).toContainText("还是这 2 单");
  await dock.getByRole("button", { name: "已收款" }).click();
  await expect(page.locator(".toast")).toContainText("标为已收款");
  expect((await sheets(request, id)).summary.paid).toBe(2);
});

test("O01 a new amount before confirmation still requires review", async ({ page, request }) => {
  const { id } = await start(request);
  await buy(request, id, "0111");
  const { order: weighted } = await order(request, id, { name: "测试称重", phone: "6045550112" }, [["手切羊肉片", 1000]]);
  await page.goto(`/tuan/my/t/${id}`);
  await button(page, "批量处理").click();
  await button(page, "选中符合条件的 2 单").click();
  const result = await request.post(`/tuan/api/my/orders/${weighted.code}`, {
    headers, data: { do: "weigh", lines: [{ itemId: weighted.lines[0].itemId, actual: 2000 }] },
  });
  expect(result.ok()).toBe(true);
  const dock = page.locator(".bulk-dock");
  await dock.getByRole("button", { name: "确认" }).click();
  await expect(dock).toContainText("还是这 2 单");
  await dock.getByRole("button", { name: "已收款" }).click();
  await expect(page.locator(`#order-${weighted.code} [role=alert]`)).toContainText("$16.99 → $33.98");
  const { summary } = await sheets(request, id);
  expect(summary).toMatchObject({ paid: 1, paidTotal: 2250 });
});

test("O02 both sheets and copies separate ordered variants", async ({ page, request }) => {
  const { id } = await start(request, { items: [{ name: "饭团", variant: "海苔", unit: "each", price: 800 }] });
  const rice = (tail: string, more = {}) => order(request, id, { name: "饭团测试", phone: "604555" + tail }, [["饭团", 1000]], more);
  await rice("0111");
  const path = `/tuan/api/my/offers/${id}/doc`;
  const { offer, items, points, rules } = await (await request.get(path, { headers })).json() as MyOfferDoc;
  const saved = await request.post(path, { headers, data: { ...offer, items: [{ ...items[0], variant: "香菇" }], points, rules } });
  expect(saved.ok()).toBe(true);
  await rice("0112");
  await rice("0113", { pickupId: points[1].id });
  await catchCopies(page);
  await page.goto(`/tuan/my/t/${id}`);
  await page.getByRole("button", { name: "更多工具" }).click();
  await button(page, "备货单").click();
  await expect(page.locator(".sheet-table tbody tr")).toHaveCount(2);
  await button(page, "复制这张表").click();
  await expect.poll(() => copied(page)).toContain("饭团 · 海苔 × 1 个\n饭团 · 香菇 × 2 个");
  await button(page, "分拣单").click();
  await expect(page.locator(".panel .sum-lines").first().locator("li")).toHaveText(["饭团 · 海苔1 个", "饭团 · 香菇1 个"]);
  await button(page, "复制这张表").click();
  await expect.poll(() => copied(page)).toContain("饭团 · 海苔 × 1 个\n饭团 · 香菇 × 1 个");
});

test("O03 # searches only the whole sequence number", async ({ page, request }) => {
  const { id } = await start(request);
  for (const tail of ["0101", "0102", "0103", "0104"]) await buy(request, id, tail);
  await page.goto(`/tuan/my/t/${id}`);
  const search = page.getByRole("searchbox");
  await search.fill("#101");
  await expect(page.locator(".order")).toHaveCount(0);
  await search.fill("#1");
  await expect(page.locator(".order")).toHaveCount(1);
  await expect(page.locator(".order")).toContainText("测试0101");
  await search.fill("#测试");
  await expect(page.locator(".order")).toHaveCount(0);
  await search.fill("0102");
  await expect(page.locator(".order")).toContainText("测试0102");
});

test("O04 undoing sent keeps tracking but removes the shipping note", async ({ page, request }) => {
  const { id } = await start(request, { rules: [{ kind: "post", label: "邮寄", fee: 1500 }] });
  const { rules } = await offerOf(request, id);
  await buy(request, id, "0111", { how: "delivery", ruleId: rules[0].id, address: "12 Fiction St, Test BC V8W 1A1" });
  await page.goto(`/tuan/my/t/${id}`);
  await button(page, "填快递单号").click();
  await page.locator("[name=track]").fill("TEST-POST");
  await button(page, "保存").click();
  const copy = button(page, "复制寄出通知");
  await expect(copy).toBeVisible();
  await page.getByRole("button", { name: "更多", exact: true }).click();
  await button(page, "撤销交付").click();
  await expect(button(page, "先寄出，稍后收款")).toBeVisible();
  await expect(copy).toHaveCount(0);
  await expect(page.locator(".order")).toContainText("TEST-POST");
});

test("O05 partial weight updates the estimated total before final weighing", async ({ page, request }) => {
  const id = await weighedOrder(request);
  await page.goto(`/tuan/my/t/${id}`);
  await button(page, "先称重").click();
  await page.getByPlaceholder("g", { exact: true }).fill("200");
  await button(page, "保存").click();
  await expect(page.locator(".order .order-due")).toHaveText("≈ $16.00");
  await page.getByRole("button", { name: "更多", exact: true }).click();
  await expect(page.locator(".order .sum-lines")).toContainText("$6.00");
  await expect(page.locator(".order .sums-total")).toContainText("应收（预估）$16.00");
  await button(page, "先称重").click();
  await page.getByPlaceholder("kg").fill("3");
  await button(page, "保存").click();
  await expect(page.locator(".order .sums-total")).toContainText("应收$36.00");
  await expect(page.locator(".order .order-due")).toHaveText("$36.00");
});

test("O06 cancelling the only order at a pickup point clears its filter", async ({ page, request }) => {
  const { id } = await start(request);
  const { points } = await offerOf(request, id);
  await buy(request, id, "0111");
  await buy(request, id, "0112", { pickupId: points[1].id });
  await page.goto(`/tuan/my/t/${id}`);
  await page.locator("select[name=place]").selectOption({ index: 2 });
  await expect(page.locator(".order")).toContainText("测试0112");
  await page.getByRole("button", { name: "更多", exact: true }).click();
  await button(page, "取消订单").click();
  await page.getByRole("dialog").getByRole("button", { name: "取消订单" }).click();
  await expect(page.locator("select[name=place]")).toHaveCount(0);
  await button(page, "全部 1").click();
  await expect(page.locator(".order")).toContainText("测试0111");
});

for (const action of ["称重", "订单动态"]) {
  test(`V01 ${action} opens above pickup and Back restores pickup`, async ({ page, request }) => {
    const id = await weighedOrder(request);
    await page.goto(`/tuan/my/t/${id}`);
    await button(page, "查取货码").click();
    const pickup = page.getByRole("dialog", { name: "取货核销" });
    await pickup.locator("[name=pick]").fill("0111");
    if (action === "订单动态") await pickup.getByRole("button", { name: "更多", exact: true }).click();
    await pickup.getByRole("button", { name: action }).click();
    const child = page.getByRole("dialog", { name: action === "称重" ? /称重：/ : /单的动态/ });
    await expect(child).toBeVisible();
    await still(page);
    const field = child.getByPlaceholder("g", { exact: true });
    const target = action === "称重" ? field : child.locator("h2");
    expect(await target.evaluate(el => {
      const rect = el.getBoundingClientRect();
      return el.contains(document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2));
    })).toBe(true);
    if (action === "称重") {
      await field.click();
      await expect(field).toBeFocused();
      await page.keyboard.type("120");
      await expect(field).toHaveValue("120");
    }
    await page.goBack();
    await expect(child).toHaveCount(0);
    await expect(pickup.locator("[name=pick]")).toHaveValue("0111");
    await page.goBack();
    await expect(pickup).toHaveCount(0);
  });
}

test("V02 the two complete fractions fit their columns at 320 and 390", async ({ page, request }) => {
  const { id } = await start(request);
  await buy(request, id, "0111");
  const data = await sheets(request, id);
  const orders = Array.from({ length: 500 }, (_, i) => ({ ...data.orders[0], seq: i + 1, code: `QA${i}`, paidAt: data.now }));
  await page.route(`**/api/my/offers/${id}`, route => route.fulfill({ json: { ...data, orders } }));
  await page.goto(`/tuan/my/t/${id}`);
  await page.getByRole("button", { name: "更多工具" }).click();
  const counts = page.locator(".stats dd").last();
  await expect(counts).toHaveText("0/500");
  await expect(page.locator(".stats dd").nth(2)).toHaveText("500/500");
  for (const width of [320, 390]) {
    await page.setViewportSize({ width, height: 700 });
    await page.evaluate(() => document.fonts.ready);
    const fits = await page.locator(".stats dd").evaluateAll(nodes => nodes.slice(2).every(el => {
      const cell = el.parentElement!.getBoundingClientRect();
      const range = document.createRange();
      range.setStart(el, 0);
      range.setEndBefore(el.lastElementChild!);
      const text = range.getBoundingClientRect();
      return text.width > 0 && text.left >= cell.left && text.right <= cell.right;
    }));
    expect.soft(fits, String(width)).toBe(true);
  }
});

test("R04 grams use 0 through 99900 and at most one decimal", async ({ page, request }) => {
  const id = await weighedOrder(request);
  await page.goto(`/tuan/my/t/${id}`);
  await button(page, "先称重").click();
  const grams = page.getByPlaceholder("g", { exact: true });
  const save = button(page, "保存");
  await grams.fill("12.34");
  await expect(save).toBeDisabled();
  await expect(page.getByRole("dialog").locator(".problem")).toHaveText(/0.*99900.*一位小数/);
  for (const value of ["99900.1", "-1", "12345.67"]) {
    await grams.fill(value);
    await expect(save).toBeDisabled();
  }
  for (const value of ["0", "99900", "1000", "12.3"]) {
    await grams.fill(value);
    await expect(save).toBeEnabled();
  }
  await save.click();
  await expect(page.locator(".order")).toContainText("实称 12.3 g");
});

for (const tab of ["备货单", "分拣单"]) {
  test(`R05 a new order opens and scrolls into view from ${tab}`, async ({ page, request }) => {
    const { id } = await start(request);
    for (const tail of ["0111", "0112", "0113"]) await buy(request, id, tail);
    await page.goto(`/tuan/my/t/${id}`);
    await page.getByRole("button", { name: "更多工具" }).click();
    await button(page, tab).click();
    const { order: fresh } = await buy(request, id, "0114");
    await button(page, "刷新").click();
    await button(page, "去看看").click();
    await expect(button(page, "订单")).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator(`#order-${fresh.code}`)).toBeInViewport();
  });
}
