import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { SESSION } from "../accounts.ts";
import { catchCopies, copied, fits, order, phone, putAway, shopOf, start, still } from "./help.ts";

test.afterEach(putAway);

// 成本和赚了多少 (T151). Made-up goods and people only.

const clean = async (page: Page, part: string) => {
  await still(page);
  expect((await new AxeBuilder({ page }).include(part).analyze()).violations.map((one) => `${one.id}: ${one.nodes.map((node) => node.target).join(" ")}`)).toEqual([]);
};

test("a group buy says what it earned once its costs are written, and so does the report", async ({ browser, request }) => {
  const { id, url, slug } = await start(request);
  await order(request, id, { name: "王小美", phone: "6045550191" }, [["五常大米", 2000], ["土鸡蛋", 1000]]);
  await order(request, id, { name: "李雷", phone: "6045550192" }, [["五常大米", 1000]]);
  const page = await phone(browser, { session: SESSION.leader });
  await catchCopies(page);
  await page.goto(`/tuan/my/t/${id}`);
  await page.getByRole("button", { name: "更多工具" }).click();
  await page.getByRole("button", { name: "备货单" }).click();
  await page.getByRole("button", { name: /^赚了多少/ }).click();
  const sheet = page.getByRole("dialog", { name: "每样的成本" });
  const [rice, eggs] = [sheet.getByLabel(/^五常大米 10kg的成本/), sheet.getByLabel(/^土鸡蛋.*的成本/)];
  await expect(sheet.getByRole("button", { name: "没有改动" })).toBeVisible();
  await rice.fill("25");
  // (what one of them leaves, and what they all do, as it's typed)
  const row = (name: string) => sheet.locator(".stock-row", { hasText: name });
  await expect(row("五常大米")).toContainText("赚 $13.00 / 袋 · 34%");
  await expect(sheet.locator(".cost-sum")).toContainText(/这一团赚 \$39\.00\s*还有 1 样没写/);
  await rice.press("Enter");
  await expect(rice).not.toBeFocused();
  await eggs.fill("一块");
  await sheet.getByRole("button", { name: "存好" }).click();
  await expect(sheet.locator(".problem")).toHaveText("写金额，比如 12.50");
  await eggs.fill("20");
  await expect(row("土鸡蛋")).toContainText("亏 $");
  await eggs.fill("9.5");
  await fits(page, "what goods cost");
  await clean(page, ".sheet");
  await sheet.getByRole("button", { name: "复制进货单" }).click();
  await expect.poll(() => copied(page)).toMatch(/^【.+】进货单\n五常大米 10kg 3 袋 × \$25\.00 \/ 袋 = \$75\.00\n土鸡蛋 30 枚 1 盒 × \$9\.50 \/ 盒 = \$9\.50\n合计 \$84\.50$/);
  await sheet.getByRole("button", { name: "存好" }).click();
  await expect(sheet).toHaveCount(0);
  const card = page.locator(".panel", { has: page.getByRole("heading", { name: "赚了多少" }) });
  await expect(card.locator(".earn-sum")).toContainText(/^\$\d+\.\d\d毛利 \d+%$/);
  const said = (await card.locator(".earn-sum strong").textContent())!;
  await fits(page, "what a group buy earned");
  await clean(page, "#app");
  await page.reload();
  await page.getByRole("button", { name: "更多工具" }).click();
  await page.getByRole("button", { name: "备货单" }).click();
  await expect(card.locator(".earn-sum strong")).toHaveText(said);

  // the report has the same, on its card, under its bars and by each good
  await page.goto(`/tuan/my/s/${slug}/report`);
  await expect(card.locator(".earn-sum strong")).toHaveText(said);
  await expect(card.getByRole("button")).toHaveCount(0);
  await expect(page.locator(".rep-caption")).toContainText(`2 单 · 赚 ${said}`);
  await expect(page.locator(".rep-goods li", { hasText: "五常大米" })).toContainText("赚 $39.00");
  await fits(page, "a report with what was earned");
  await clean(page, "#app");

  // a buyer's page has no word of it
  const buyer = await phone(browser);
  const pages: string[] = [];
  buyer.on("response", async (res) => res.url().includes("/tuan") && pages.push(await res.text().catch(() => "")));
  await buyer.goto(url);
  await expect(buyer.getByRole("heading", { level: 1 })).toBeVisible();
  expect(pages.join("\n")).not.toMatch(/"costs?":/);
});

test("on a shop's shelf a new cost asks from when it counts", async ({ browser, request }) => {
  const { slug } = await shopOf(request, "kitchen", ["红糖馒头", "葱油饼"]);
  const page = await phone(browser, { session: SESSION.leader });
  await page.goto(`/tuan/my/goods?shop=${slug}`);
  const open = () => page.getByRole("button", { name: /^每样的成本/ }).click();
  const sheet = page.getByRole("dialog", { name: "每样的成本" });
  const buns = sheet.getByLabel("红糖馒头的成本，加元");
  await open();
  await buns.fill("4");
  await expect(sheet.getByText("以前的单也按新的算")).toHaveCount(0);
  await expect(sheet.locator(".cost-sum")).toHaveCount(0);
  await sheet.getByRole("button", { name: "存好" }).click();
  await expect(page.locator(".toast")).toContainText("成本存好了");
  await open();
  // (what still has none comes first)
  await expect(sheet.locator(".stock-what strong")).toHaveText(["葱油饼", "红糖馒头"]);
  await expect(buns).toHaveValue("4");
  await buns.fill("5");
  await sheet.getByText("以前的单也按新的算").click();
  await expect(sheet.getByRole("checkbox")).toBeChecked();
  await clean(page, ".sheet");
  await sheet.getByRole("button", { name: "存好" }).click();
  await expect(sheet).toHaveCount(0);
  await open();
  await expect(buns).toHaveValue("5");
});
