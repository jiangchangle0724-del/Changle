// 价目表文件 (T190, src/client/ui/table-text.ts): a merchant's price list is an Excel or a Word file. They choose it, and its
// goods are there to look over as if the rows had been pasted; on the 开店 page too, before there's a shop. What a file
// holds is read in the page: nothing of it is sent. What's read out of what: tests/table-file.test.ts and paste.test.ts.
// The files (./files) were saved by LibreOffice and Word's own way; every shop, good and price in them is made up.
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { fileURLToPath } from "node:url";
import { SESSION } from "../accounts.ts";
import { fits, phone, putAway, shopOnly } from "./help.ts";

test.afterEach(putAway);
const merchant = { session: SESSION.leader };
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const field = (page: Page, name: string) => page.locator(`[name="${name}"]`);
const file = (name: string): string => fileURLToPath(new URL(`./files/${name}`, import.meta.url));
const violations = async (page: Page, part: string) => (await new AxeBuilder({ page }).include(part).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze()).violations.map((one) => `${one.id}: ${one.nodes.map((node) => node.target).join(" ")}`);

test("a price list in Excel: its two sheets are two parts of the shop, and what the goods cost the shop is nowhere", async ({ browser, request }) => {
  const { slug } = await shopOnly(request);
  const page = await phone(browser, { ...merchant, viewport: { width: 320, height: 640 } });
  const sent: string[] = [];
  page.on("request", (one) => one.method() !== "GET" && sent.push(`${one.method()} ${new URL(one.url()).pathname} ${one.postData() ?? ""}`));
  await page.goto(`/tuan/my/new/${slug}`);
  await page.getByRole("button", { name: /群里有现成的接龙/ }).click();
  const sheet = page.getByRole("dialog");
  await expect(sheet.getByText("文件只在这里读，不会传出去。", { exact: false })).toBeVisible();
  await fits(page, "the way to a file");
  expect(await violations(page, ".sheet")).toEqual([]);
  await field(page, "paste-file").setInputFiles(file("price-list.xlsx"));
  await expect(sheet.getByRole("heading", { name: "认出 5 样" })).toBeVisible();
  for (const [at, [name, price, unit]] of [["手工猪肉白菜水饺", "22", "bag"], ["五花肉", "8.99", "lb"], ["排骨", "9.99", "lb"], ["牛腩", "12.99", null], ["牛腱", "13.99", null]].entries()) {
    await expect(field(page, `paste-name-${at}`)).toHaveValue(name!);
    await expect(field(page, `paste-price-${at}-0`)).toHaveValue(price!);
    if (unit) await expect(field(page, `paste-unit-${at}`)).toHaveValue(unit);
  }
  await expect(sheet.locator(".paste-row").nth(0)).toContainText("50 个 · 限量 30 · 猪肉");
  await expect(sheet.locator(".paste-row").nth(3)).toContainText("切块 < 5cm & 冷冻");
  await expect(sheet.locator(".choice")).toHaveText(["团名：阿梅的家常菜 价目表"]);
  // (hidden in the file: the column 进价, the sheet 成本, the row 隐藏的)
  await expect(sheet).not.toContainText(/进价|11\.5|不该出现|隐藏的/);
  await fits(page, "the goods out of a file");
  await button(page, "加上这 5 样").click();
  await expect(page.locator(".mine li")).toHaveCount(5);
  expect(sent.filter((one) => /水饺|牛腩|进价/.test(one)), "nothing of the file is sent as it's read").toEqual([]);
});

test("Shopify's own file: the column of costs is said to be left out; the same goods again have nothing to add", async ({ browser, request }) => {
  const { slug } = await shopOnly(request);
  const page = await phone(browser, { ...merchant, locale: "en-CA" });
  await page.goto(`/tuan/my/new/${slug}?lang=en`);
  await page.getByRole("button", { name: /Got a list already/ }).click();
  const sheet = page.getByRole("dialog");
  await field(page, "paste-file").setInputFiles(file("shopify.csv"));
  await expect(sheet.getByRole("heading", { name: "2 goods found" })).toBeVisible();
  await expect(sheet.getByText("Columns left out: Cost per item. Buyers won't see them.")).toBeVisible();
  await expect(field(page, "paste-option-0-1")).toHaveValue("500 ml");
  await expect(sheet.locator(".paste-row").nth(0)).toContainText("was $11");
  await expect(sheet.locator(".paste-row").nth(0)).toContainText("Made in small batches. Not too hot");
  await expect(sheet).not.toContainText(/https|chili-oil/);
  await button(page, "Add 2 goods").click();
  await expect(page.locator(".mine li")).toHaveCount(3);
});

test("a file that can't be read says what to do instead, and the box is still there to paste into", async ({ browser, request }) => {
  const { slug } = await shopOnly(request);
  const page = await phone(browser, { ...merchant, viewport: { width: 320, height: 640 } });
  await page.goto(`/tuan/my/new/${slug}`);
  await page.getByRole("button", { name: /群里有现成的接龙/ }).click();
  const sheet = page.getByRole("dialog");
  const choose = field(page, "paste-file");
  await choose.setInputFiles(file("old.xls"));
  await expect(sheet.getByRole("alert")).toContainText("另存为 .xlsx");
  await fits(page, "why a file can't be read");
  await choose.setInputFiles({ name: "menu.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.7\n") });
  await expect(sheet.getByRole("alert")).toContainText("PDF 读不了");
  // (words, and no goods among them: they're in the box to put right)
  await choose.setInputFiles({ name: "a.txt", mimeType: "text/plain", buffer: Buffer.from("水饺二十二块一袋\n扣肉十八") });
  await expect(sheet.getByRole("alert")).toHaveCount(0);
  await expect(field(page, "paste")).toHaveValue("水饺二十二块一袋\n扣肉十八");
  await expect(sheet.getByText("没认出商品", { exact: false })).toBeVisible();
  await field(page, "paste").fill("水饺 $22\n扣肉 $18");
  await expect(sheet.getByRole("status")).toHaveText("认出 2 样");
});

test("dropped on the box, on a computer", async ({ browser, request }) => {
  const { slug } = await shopOnly(request);
  const page = await phone(browser, { ...merchant, viewport: { width: 1200, height: 800 } });
  await page.goto(`/tuan/my/new/${slug}`);
  await page.getByRole("button", { name: /群里有现成的接龙/ }).click();
  const dropped = await page.evaluateHandle(() => {
    const data = new DataTransfer();
    data.items.add(new File(["品名,价格\n水饺,22\n扣肉,18\n"], "价目表.csv", { type: "text/csv" }));
    return data;
  });
  await field(page, "paste").dispatchEvent("dragover", { dataTransfer: dropped });
  await field(page, "paste").dispatchEvent("drop", { dataTransfer: dropped });
  await expect(page.getByRole("dialog").getByRole("heading", { name: "认出 2 样" })).toBeVisible();
});

test("before there's a shop: a Word menu on the 开店 page is a shop at once, and goes on to the one that's opened", async ({ browser }) => {
  const page = await phone(browser, { viewport: { width: 320, height: 640 } });
  await page.goto("/tuan/sell");
  await field(page, "try-file").setInputFiles(file("menu.docx"));
  const made = page.locator(".try-made");
  await expect(made.locator(".try-name")).toHaveText("阿婆私房菜");
  await expect(made.locator(".try-good strong")).toHaveText(["红烧肉", "糖醋排骨", "虾饺", "烧卖"]);
  await fits(page, "a shop out of a Word menu");
  expect(await violations(page, ".sell-try")).toEqual([]);
  await made.getByRole("link", { name: "就用这 4 样开店" }).click();
  await page.waitForURL(/\/tuan\/my/);
  expect(await page.evaluate(() => (JSON.parse(localStorage.getItem("tuan.list") ?? "{}") as { text?: string }).text)).toContain("红烧肉\t$18");
});
