import AxeBuilder from "@axe-core/playwright";
import { expect, test, type APIRequestContext, type Page } from "@playwright/test";
import { SESSION } from "../accounts.ts";
import { as, catchCopies, copied, fits, order, phone, putAway, sheets, start, still } from "./help.ts";

test.afterEach(putAway);

// 有一样不够 (T200): there isn't enough of one good for every order that has it. Made-up shops and people. The rules: tests/enough.test.ts.

const clean = async (page: Page, part: string) => {
  await still(page);
  expect((await new AxeBuilder({ page }).include(part).analyze()).violations.map((one) => `${one.id}: ${one.nodes.map((node) => node.target).join(" ")}`)).toEqual([]);
};
/** Three orders of the same rice: two bags; two and some eggs; one, paid for and nothing else in it. */
async function three(request: APIRequestContext) {
  const at = await start(request);
  const codes = [
    (await order(request, at.id, { name: "王小美", phone: "604 555 0191" }, [["五常大米", 2000]])).order.code,
    (await order(request, at.id, { name: "李阿姨", phone: "604 555 0192" }, [["五常大米", 2000], ["土鸡蛋", 1000]])).order.code,
    (await order(request, at.id, { name: "周小满", phone: "604 555 0193" }, [["五常大米", 1000]])).order.code,
  ];
  const paid = await request.post(`/tuan/api/my/orders/${codes[2]}`, { headers: as(SESSION.leader), data: { do: "paid", on: true, code: codes[2], expectedRev: 0, expectedDue: 3800 } });
  expect(paid.ok(), await paid.text()).toBe(true);
  const now = async () => (await sheets(request, at.id)).orders.map(({ status, lines }) => [status, ...lines.map((line) => `${line.name} ${line.qty / 1000}`)]);
  return { ...at, codes, now };
}

test("before saying it's arrived: it goes to whoever ordered first, and the rest are changed together", async ({ browser, request }) => {
  const { id, slug, now } = await three(request);
  const shop = await phone(browser, { session: SESSION.leader });
  await catchCopies(shop);
  await shop.goto(`/tuan/my/t/${id}`);
  await shop.getByRole("button", { name: "更多工具" }).click();
  await shop.getByRole("button", { name: "货到了" }).click();
  await shop.getByRole("dialog").getByRole("button", { name: "有一样没到齐？先改那几单" }).click();
  const sheet = shop.getByRole("dialog");
  await expect(sheet.getByRole("heading", { level: 2 })).toHaveText("哪样不够？");
  await expect(sheet.getByLabel("哪一样").locator("option")).toHaveText(["选一样", "五常大米 10kg · 要 5 袋 · 3 单", "土鸡蛋 30 枚 · 要 1 盒 · 1 单"]);
  await sheet.getByLabel("哪一样").selectOption({ index: 1 });
  const have = sheet.getByLabel("现在有多少");
  await have.fill("many");
  await expect(sheet.getByText("写个数，比如 12。")).toBeVisible();
  await have.fill("5");
  await expect(sheet.getByRole("button", { name: "够分，一单都不用改。" })).toBeDisabled();
  await have.fill("3");
  const rows = sheet.locator(".ne-row");
  await expect(rows).toHaveText([/#2 李阿姨2 袋 → 1 袋−\$38\.00/, /#3 周小满1 袋 → 没有 · 只点了这一样，整单取消 · 付过款，要退 \$38\.00−\$38\.00/]);
  await expect(sheet.locator(".sums-total dd")).toHaveText("$76.00");
  await expect(sheet).toContainText("其中 $38.00 已经付过，要退。");
  // one of them can be left as it is
  // (by its key: the sheet is still growing round its rows, and a tap meant for one lands beside it)
  await sheet.getByRole("checkbox", { name: "改 李阿姨 这一单" }).press("Space");
  await expect(sheet.getByRole("button", { name: "改这 1 单，告诉顾客" })).toBeEnabled();
  await sheet.getByRole("checkbox", { name: "改 李阿姨 这一单" }).press("Space");
  await fits(shop, "orders there isn't enough for");
  await clean(shop, ".sheet");
  await sheet.getByRole("button", { name: "改这 2 单，告诉顾客" }).click();
  await expect(sheet.getByRole("heading", { level: 2 })).toHaveText("2 单改好了");
  await sheet.getByRole("button", { name: "复制，发到群里" }).click();
  await expect.poll(() => copied(shop)).toBe("大米团（测试）：不好意思，「五常大米 10kg」只有 3 袋，先下单的先有。第 2、3 位的单子已经改好，多付的会退给你。点开自己的订单就能看到。");
  expect(await now()).toEqual([["new", "五常大米 10kg 2"], ["confirmed", "五常大米 10kg 1", "土鸡蛋 30 枚 1"], ["cancelled", "五常大米 10kg 1"]]);
  // shut, it's back where it was: telling everybody
  await sheet.getByRole("button", { name: "关闭" }).click();
  await expect(sheet.getByRole("button", { name: "告诉买家" })).toBeVisible();
  await shop.goto(`/tuan/my/orders?shop=${slug}`);
  await expect(shop.locator('.wb-group[data-part="owes"]')).toContainText("周小满");
});

test("one that doesn't go through is what's left on the list; from an order to all that have the same good", async ({ browser, request }) => {
  const { id, codes, now } = await three(request);
  const shop = await phone(browser, { session: SESSION.leader });
  await shop.goto(`/tuan/my/t/${id}?order=${codes[1]}`);
  await shop.getByRole("button", { name: "缺货，改这一单" }).click();
  const sheet = shop.getByRole("dialog");
  await sheet.getByRole("button", { name: "五常大米 10kg 没货了" }).click();
  await sheet.getByRole("button", { name: "另外 2 单也要这一样，一起改" }).click();
  await expect(sheet.getByRole("heading", { level: 2 })).toHaveText("哪样不够？");
  await expect(sheet.getByLabel("哪一样").locator("option:checked")).toHaveText("五常大米 10kg · 要 5 袋 · 3 单");
  await sheet.getByLabel("现在有多少").fill("2");
  await sheet.getByRole("button", { name: "换成别的" }).click();
  await expect(sheet.getByRole("button", { name: "先选换成哪样" })).toBeDisabled();
  await sheet.getByLabel("换成哪样").selectOption({ label: await sheet.getByLabel("换成哪样").locator("option", { hasText: "黄小米" }).innerText() });
  await expect(sheet.locator(".ne-row")).toHaveText([/#2 李阿姨2 袋 → 没有 · 换成 黄小米 2lb × 2 包/, /#3 周小满1 袋 → 没有 · 换成 黄小米 2lb × 1 包 · 付过款，要退 \$29\.20/]);
  let lost = 0;
  await shop.route(`**/tuan/api/my/orders/${codes[2]}`, (route) => (lost++ ? route.continue() : route.abort()));
  await sheet.getByRole("button", { name: "改这 2 单，告诉顾客" }).click();
  await expect(sheet.getByRole("alert")).toContainText("有 1 单没改成。");
  await expect(sheet.locator(".ne-row")).toHaveCount(1);
  await sheet.getByRole("button", { name: "改这 1 单，告诉顾客" }).click();
  await expect(sheet.getByRole("heading", { level: 2 })).toHaveText("2 单改好了");
  await expect(sheet).toContainText("第 2、3 位");
  expect(await now()).toEqual([["new", "五常大米 10kg 2"], ["confirmed", "土鸡蛋 30 枚 1", "黄小米 2lb 2"], ["confirmed", "黄小米 2lb 1"]]);
});
