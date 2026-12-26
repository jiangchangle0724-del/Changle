// 库存 and 到货告诉我 (T126): a good that's sold out isn't the end of it. Whoever wants it taps where the + was; the shop sees
// how many wait, writes what's there now on one sheet, and it can be had again. What's made every morning is there every
// morning. Made-up people only.
import { expect, test, type APIRequestContext, type Page } from "@playwright/test";
import type { StockPage } from "../../src/api.ts";
import { SESSION } from "../accounts.ts";
import { as, fits, offerOf, order, phone, putAway, shopOnly, still, storeOf } from "./help.ts";

test.afterEach(putAway);

const EGGS = "土鸡蛋 30 枚";
const stock = async (request: APIRequestContext, id: string) => ((await (await request.get(`/tuan/api/my/offers/${id}/stock`, { headers: as(SESSION.leader) })).json()) as StockPage).goods;
/** A shop whose eggs are all gone: ten there were, and ten ordered. */
async function soldOut(request: APIRequestContext): Promise<{ slug: string; id: string; eggs: string }> {
  const { slug } = await shopOnly(request);
  const id = await storeOf(request, slug);
  await order(request, id, { name: "王小美", phone: "604 555 0101" }, [[EGGS, 10_000]]);
  return { slug, id, eggs: (await offerOf(request, id)).items.find((item) => item.name === EGGS)!.id };
}
const wait = (request: APIRequestContext, id: string, item: string) => request.post(`/tuan/api/offers/${id}/goods/${item}/wait`, { headers: { "cf-connecting-ip": "198.51.100.94" }, data: { do: "on" } });
const ask = (page: Page) => page.getByRole("button", { name: "到货告诉我", exact: true });
const asked = (page: Page) => page.getByRole("button", { name: "记下了，到货告诉你" });

test("sold out: a tap where the + was and it's noted, kept, and the same on its list; taken back at another tap; back in stock, it's sold again", async ({ browser, request }) => {
  const { id, eggs } = await soldOut(request);
  const page = await phone(browser);
  await page.goto(`/tuan/t/${id}/${eggs}`);
  await expect(page.locator(".detail-price")).toContainText("卖完了");
  await fits(page, "a good that's sold out");
  await ask(page).click();
  await expect(asked(page)).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(".toast")).toContainText("记下了，也收藏好了。到货时「我的」里会写着。");
  await expect(page.getByRole("button", { name: `收藏这样商品：${EGGS}` })).toHaveAttribute("aria-pressed", "true");
  expect((await stock(request, id)).find((good) => good.id === eggs)).toMatchObject({ left: 0, waiting: 1 });
  await page.reload();
  await expect(asked(page)).toBeVisible();

  // its row on the list says so too, and its sheet
  await page.goto(`/tuan/t/${id}`);
  const row = page.locator(".item", { hasText: EGGS });
  const bell = row.getByRole("button", { name: `${EGGS} 到货告诉我` });
  await expect(bell).toHaveAttribute("aria-pressed", "true");
  await fits(page, "a list with something sold out");
  await bell.click();
  await expect(bell).toHaveAttribute("aria-pressed", "false");
  await expect(page.locator(".toast")).toContainText("好，不等了");
  await expect.poll(async () => (await stock(request, id)).find((good) => good.id === eggs)!.waiting).toBe(0);
  await row.locator(".item-open").click();
  await ask(page).click();
  await expect(asked(page)).toBeVisible();

  // ten more: it's sold again, and 我的 says it's back
  const { sold } = (await stock(request, id)).find((good) => good.id === eggs)!;
  const saved = await request.post(`/tuan/api/my/offers/${id}/stock`, { headers: as(SESSION.leader), data: { changes: [{ id: eggs, sold, left: 10_000 }] } });
  expect(saved.ok(), await saved.text()).toBe(true);
  await page.goto(`/tuan/t/${id}/${eggs}`);
  await expect(page.locator(".detail-add")).toBeVisible();
  await expect(ask(page)).toHaveCount(0);
  await page.goto("/tuan/me");
  await expect(page.locator("section[aria-labelledby='me-goods'] li", { hasText: EGGS })).toContainText("到货了");
});

test("on an iPhone still in Safari it's noted all the same, and how to have the phone ring is a tap away", async ({ browser, request }) => {
  const { id, eggs } = await soldOut(request);
  const page = await phone(browser, { userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 26_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.5 Mobile/15E148 Safari/604.1" });
  await page.goto(`/tuan/t/${id}/${eggs}`);
  await ask(page).click();
  await expect(asked(page)).toBeVisible();
  await page.getByRole("button", { name: "想让手机响一声？看看怎么弄" }).click();
  await expect(page.getByRole("dialog", { name: "放到手机桌面" })).toBeVisible();
});

test("the shop: who waits is on 今天, one tap from the sheet; what's there now is all it asks for, and buyers have it", async ({ browser, request }) => {
  const { slug, id, eggs } = await soldOut(request);
  for (let n = 0; n < 3; n++) expect((await wait(request, id, eggs)).status()).toBe(201);
  const page = await phone(browser, { session: SESSION.leader });
  await page.goto(`/tuan/my?shop=${slug}`);
  const wanted = page.locator("section", { has: page.getByRole("heading", { name: "有人等到货" }) });
  await expect(wanted.locator(".wb-row")).toContainText([`${EGGS}3 人等到货`]);
  await wanted.locator(".wb-row").click();
  const sheet = page.getByRole("dialog", { name: "库存" });
  const eggsRow = sheet.locator(".stock-row").first();
  await expect(eggsRow).toContainText(EGGS);
  await expect(eggsRow).toContainText("卖出 10 盒");
  await expect(eggsRow).toContainText("3 人等到货");
  const left = sheet.getByRole("textbox", { name: `${EGGS} 现在有多少（盒）` });
  await expect(left).toHaveValue("0");
  await still(page);
  await fits(page, "the stock sheet");
  // not a number of eggs: said, and not kept
  await left.fill("1.5");
  await expect(eggsRow.locator(".problem")).toHaveText("要写整数。");
  await left.fill("");
  await eggsRow.getByRole("button", { name: `增加 ${EGGS}` }).click();
  await expect(left).toHaveValue("1");
  await left.fill("6");
  await sheet.getByRole("button", { name: "保存（改了 1 样）" }).click();
  await expect(sheet).toHaveCount(0);
  await expect(page.locator(".toast")).toContainText("改好了 1 样。");
  await expect(wanted).toHaveCount(0);
  expect((await stock(request, id)).find((good) => good.id === eggs)).toMatchObject({ left: 6000, sold: 10_000, waiting: 0 });
  expect((await offerOf(request, id)).items.find((item) => item.id === eggs)!.left).toBe(6000);
});

test("made every morning: ticked on the sheet, it's in the editor too; buyers read when there's more; 先不卖 stops it", async ({ browser, request }) => {
  const { slug, id, eggs } = await soldOut(request);
  const page = await phone(browser, { session: SESSION.leader });
  await page.goto(`/tuan/my/goods?shop=${slug}`);
  await page.getByRole("button", { name: /^库存/ }).click();
  const sheet = page.getByRole("dialog", { name: "库存" });
  const row = sheet.locator(".stock-row", { hasText: EGGS });
  await expect(sheet.locator(".daily"), "not offered of what nobody touched").toHaveCount(0);
  const left = sheet.getByRole("textbox", { name: `${EGGS} 现在有多少（盒）` });
  await left.fill("20");
  await row.locator("label.choice", { hasText: "每天早上自动补货" }).click();
  await expect(row.locator('[name="item-daily-amount"]')).toHaveValue("20");
  await left.fill("0");
  await still(page);
  await fits(page, "the stock sheet, with something made every morning");
  await sheet.getByRole("button", { name: "保存（改了 1 样）" }).click();
  await expect(sheet).toHaveCount(0);
  expect((await stock(request, id)).find((good) => good.id === eggs)).toMatchObject({ left: 0, daily: 20_000 });

  const buyer = await phone(browser);
  await buyer.goto(`/tuan/t/${id}/${eggs}`);
  await expect(buyer.locator(".detail-price")).toContainText("今天的卖完了");
  await expect(buyer.locator(".detail-info")).toContainText("明天早上又有 20 盒。");
  await expect(ask(buyer)).toBeVisible();
  await fits(buyer, "sold out for today");

  await page.goto(`/tuan/my/t/${id}/edit`);
  const line = page.locator(".row-btn", { hasText: EGGS });
  await expect(line).toContainText("还有 0 盒");
  await expect(line).toContainText("每天 20 盒");
  await line.click();
  const editor = page.locator(".sheet");
  await expect(editor.locator('[name="item-daily"]')).toBeChecked();
  await editor.locator("label.choice", { hasText: "先不卖" }).click();
  await expect(editor.locator('[name="item-daily"]')).toHaveCount(0);
  await editor.locator("label.choice", { hasText: "先不卖" }).click();
  await expect(editor.locator('[name="item-daily"]'), "as it was").toBeChecked();
  await editor.locator("label.choice", { hasText: "先不卖" }).click();
  await editor.getByRole("button", { name: "确定" }).click();
  await page.locator(".dock").getByRole("button", { name: "保存" }).click();
  await expect(page).toHaveURL(/\/tuan\/my\/t\/[a-z0-9]{8}$/);
  expect((await stock(request, id)).find((good) => good.id === eggs)).toMatchObject({ left: 0, daily: null });
});

test("in English, and on a small phone", async ({ browser, request }) => {
  const { slug, id, eggs } = await soldOut(request);
  expect((await wait(request, id, eggs)).status()).toBe(201);
  const page = await phone(browser, { locale: "en-CA", viewport: { width: 320, height: 640 } });
  await page.goto(`/tuan/t/${id}/${eggs}`);
  await page.getByRole("button", { name: "Tell me when it's back", exact: true }).click();
  await expect(page.getByRole("button", { name: "Noted: we'll tell you" })).toBeVisible();
  await fits(page, "a sold-out good, asked about, in English at 320");
  const shop = await phone(browser, { session: SESSION.leader, locale: "en-CA", viewport: { width: 320, height: 640 } });
  await shop.goto(`/tuan/my?shop=${slug}`);
  const row = shop.locator("section", { has: shop.getByRole("heading", { name: "People are waiting for" }) }).locator(".wb-row");
  await expect(row).toContainText("2 waiting for it");
  await fits(shop, "Today, with people waiting, at 320");
  await row.click();
  const sheet = shop.getByRole("dialog", { name: "Stock" });
  await sheet.locator(".stock-row").first().locator("input").first().fill("12");
  await sheet.locator(".stock-row").first().locator("label.choice", { hasText: "Restock by itself every morning" }).click();
  await still(shop);
  await fits(shop, "the stock sheet in English at 320");
  await sheet.getByRole("button", { name: "Save (1 changed)" }).click();
  await expect(shop.locator(".toast")).toContainText("1 updated.");
});
