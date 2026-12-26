import { expect, test, type APIRequestContext, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { SESSION } from "../accounts.ts";
import { as, fits, ORDER_URL, phone, putAway, sheets, start, unfold } from "./help.ts";

test.afterEach(putAway);

// 税和小费 (T73): a shop that charges GST and PST and takes tips. The buyer sees the taxes and picks a tip at checkout;
// the order says both, with the shop's numbers; the shop sees them; its settings and each good's taxes. Made-up data only.

// (orders here come from a network of their own: the day's cap per network is shared by the whole run)
const NET = { "cf-connecting-ip": "198.51.100.73" };

async function taxedShop(request: APIRequestContext, tax: Record<string, unknown> = { gst: true, gstNo: "123456789RT0001", pst: true, tips: true }) {
  const at = await start(request);
  const saved = await request.post(`/tuan/api/my/shops/${at.slug}`, { headers: as(SESSION.leader), data: { name: "小厨房", kind: "kitchen", pays: { ways: ["cash"], email: "", cardFee: 0, tax } } });
  expect(saved.ok(), await saved.text()).toBe(true);
  return at;
}

const add = (page: Page, name: string) => page.getByRole("button", { name: `加一份 ${name}` }).click();
const sums = (page: Page) => page.locator("form.page .sums");

test("checkout adds GST on the food and the tip picked; the order and the shop say both", async ({ browser, request }) => {
  const at = await taxedShop(request);
  const page = await phone(browser, { extraHTTPHeaders: NET });
  await page.goto(at.url);
  await add(page, "五常大米 10kg");
  await page.locator(".dock").getByRole("button", { name: "去结算" }).click();
  await expect(page.locator("form.page")).toBeVisible();
  // $38 of rice: GST $1.90 (food: no PST)
  await expect(sums(page).locator("div", { hasText: "GST 5%" })).toContainText("$1.90");
  await expect(sums(page)).not.toContainText("PST");
  const tips = page.locator(".tip-pick");
  await expect(tips.getByRole("button", { name: /15%/ })).toContainText("$5.70");
  await tips.getByRole("button", { name: /15%/ }).click();
  await expect(tips.getByRole("button", { name: /15%/ })).toHaveAttribute("aria-pressed", "true");
  await expect(sums(page).locator("div", { hasText: "小费" })).toContainText("$5.70");
  await expect(page.locator(".sums-total dd")).toHaveText("$45.60");
  // one's own amount instead
  await tips.getByRole("button", { name: "其他" }).click();
  await tips.locator('input[name="tip"]').fill("4");
  await expect(page.locator(".sums-total dd")).toHaveText("$43.90");
  await page.locator(".choice", { hasText: "温哥华西区" }).click();
  await page.fill('input[name="name"]', "小林");
  await page.fill('input[name="phone"]', "604 555 0173");
  await page.locator('form.page button[type="submit"]').click();

  await expect(page).toHaveURL(ORDER_URL);
  const code = (await page.locator(".ticket .code").innerText()).trim();
  await expect(page.locator(".sums").last()).toContainText("GST 5%");
  await expect(page.locator(".sums").last()).toContainText("$4.00");
  // every total on its page is what checkout said: with the taxes and the tip
  await expect(page.locator(".receipt-end")).toHaveText("$43.90");
  await expect(page.locator(".sums-total dd")).toHaveText("$43.90");
  await expect(page.getByText("GST 123456789RT0001")).toBeVisible();
  const mine = (await sheets(request, at.id)).orders.find((one) => one.code === code);
  expect(mine).toMatchObject({ gst: 190, pst: 0, tip: 400 });
  // and on its card among this phone's orders
  await page.goto("/tuan/me");
  await expect(page.locator("body")).toContainText("$43.90");

  // the shop's sales report has both, by quarter where it goes by month, and in its spreadsheet (T195)
  const shop = await phone(browser, { session: SESSION.leader, viewport: { width: 320, height: 640 } });
  await shop.goto(`/tuan/my/s/${at.slug}/report`);
  const panel = shop.getByRole("region", { name: "代收的税和小费" });
  await expect(panel.locator(".rep-taxes")).toHaveText("$1.90GST$4.00小费");
  await expect(panel).toContainText("报税按季度看");
  await expect(panel.locator(".rep-quarters")).toHaveCount(0);
  await shop.getByRole("button", { name: "按月" }).click();
  await expect(panel.locator(".rep-quarters li")).toHaveCount(1);
  await expect(panel.locator(".rep-quarters li")).toHaveText(/^\d{4} 年第 [1-4] 季度 · 到现在销售额 \$38\.00 · GST \$1\.90 · 小费 \$4\.00$/);
  await fits(shop, "the tax a shop collected");
  const [file] = await Promise.all([shop.waitForEvent("download"), shop.getByRole("button", { name: "导出表格" }).first().click()]);
  const rows = (await readFile(await file.path(), "utf8")).trim().split("\r\n");
  expect(rows[0]).toBe("\ufeff时间,单数,销售额,客单价,GST,PST,小费");
  expect(rows[12]).toMatch(/^\d{4}-\d\d,1,38\.00,38\.00,1\.90,0\.00,4\.00$/);
});

test("a shop that takes no tips shows no picker; in English the taxes read the same", async ({ browser, request }) => {
  const at = await taxedShop(request, { gst: true, pst: true });
  const page = await phone(browser, { locale: "en-CA", extraHTTPHeaders: NET });
  await page.addInitScript(() => localStorage.setItem("tuan.lang", "en"));
  await page.goto(at.url);
  await page.getByRole("button", { name: /^Add one / }).first().click();
  await page.locator(".dock").getByRole("button", { name: "Check out" }).click();
  await expect(page.locator("form.page")).toBeVisible();
  await expect(page.locator(".tip-pick")).toHaveCount(0);
  await expect(sums(page)).toContainText("GST 5%");
});

test("the shop turns taxes and tips on in its settings", async ({ browser, request }) => {
  const at = await start(request);
  const page = await phone(browser, { session: SESSION.leader });
  await page.goto(`/tuan/my/s/${at.slug}`);
  await page.locator("summary").getByText("收款和许可", { exact: true }).click();
  const taxes = page.getByRole("group", { name: "税和小费" });
  await taxes.locator("label.choice", { hasText: "收 GST（5%）" }).click();
  await page.locator('[name="gst-no"]').fill("123456789rt0001");
  await taxes.locator("label.choice", { hasText: "接受小费" }).click();
  await expect(taxes).toContainText("一年卖不到 3 万加元");
  await page.getByRole("button", { name: "保存" }).click();
  await expect.poll(async () => ((await (await request.get(`/tuan/api/shops/${at.slug}`)).json()) as { shop: { pays?: { tax?: unknown } } }).shop.pays?.tax)
    .toEqual({ gst: true, gstNo: "123456789RT0001", pst: false, pstNo: "", tips: true });
});

test("in the editor a good's taxes are ticked as the shop's way has it, and one can charge PST too; a 套餐 checks out without a second look", async ({ browser, request }) => {
  const at = await taxedShop(request);
  const merchant = await phone(browser, { session: SESSION.leader });
  await merchant.goto(`/tuan/my/t/${at.id}/edit`);
  await merchant.locator(".row-btn", { hasText: "五常大米 10kg" }).click();
  const taxes = merchant.getByRole("group", { name: "这件收的税" });
  // a kitchen's food: GST, no PST; its row says so before it's opened
  await expect(merchant.locator(".fold > summary", { hasText: "限购、整箱、税" })).toContainText("GST");
  await unfold(merchant, "限购、整箱、税");
  await expect(taxes.locator('[name="item-gst"]')).toBeChecked();
  await expect(taxes.locator('[name="item-pst"]')).not.toBeChecked();
  await taxes.locator("label.choice", { hasText: "PST" }).click();
  await merchant.locator(".sheet").getByRole("button", { name: "确定" }).click();
  await expect(merchant.locator(".sheet")).toHaveCount(0);
  await merchant.getByRole("button", { name: "保存" }).click();
  await expect(merchant).toHaveURL(new RegExp(`/tuan/my/t/${at.id}$`));
  const doc = (await (await request.get(`/tuan/api/my/offers/${at.id}/doc`, { headers: as(SESSION.leader) })).json()) as { items: { name: string; taxed?: number | null; id: string }[]; offer: Record<string, unknown>; points: unknown[]; rules: unknown[]; deals: unknown[]; revision: number };
  expect(doc.items.find((item) => item.name.startsWith("五常大米"))?.taxed).toBe(3);

  // a 套餐 (made by the API), ordered at checkout: straight through, no "价钱或取货有变"
  const items = doc.items.map((item, at) => (at === 1 ? { ...item, meal: [{ name: "五常大米 10kg", qty: 1 }] } : item));
  const saved = await request.post(`/tuan/api/my/offers/${at.id}/doc`, { headers: as(SESSION.leader), data: { ...doc.offer, points: doc.points, rules: doc.rules, deals: doc.deals, items, revision: doc.revision } });
  expect(saved.ok(), await saved.text()).toBe(true);
  const buyer = await phone(browser, { extraHTTPHeaders: NET });
  await buyer.goto(at.url);
  await buyer.locator(".item", { has: buyer.locator(".meal-note") }).getByRole("button", { name: /^加一/ }).first().click();
  await buyer.locator(".dock").getByRole("button", { name: "去结算" }).click();
  await buyer.locator(".choice", { hasText: "温哥华西区" }).click();
  await buyer.fill('input[name="name"]', "小周");
  await buyer.fill('input[name="phone"]', "604 555 0174");
  await buyer.locator('form.page button[type="submit"]').click();
  await expect(buyer).toHaveURL(ORDER_URL);
});
