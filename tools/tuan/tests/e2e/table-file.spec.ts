// 价目表文件 (T190, src/client/ui/table-text.ts): a merchant's price list is an Excel or a Word file. They choose it, and its
// goods are there to look over as if the rows had been pasted; on the 开店 page too, before there's a shop. What a file
// holds is read in the page: nothing of it is sent. What's read out of what: tests/table-file.test.ts and paste.test.ts.
// The files (./files) were saved by LibreOffice, by Word's own way, and printed by a browser; every shop, good and price in
// them is made up.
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

test("a price list saved as a PDF: its columns are told apart again, and what's in them is as it was in the sheet", async ({ browser, request }) => {
  const { slug } = await shopOnly(request);
  const page = await phone(browser, { ...merchant, viewport: { width: 320, height: 640 } });
  await page.goto(`/tuan/my/new/${slug}`);
  await page.getByRole("button", { name: /群里有现成的接龙/ }).click();
  const sheet = page.getByRole("dialog");
  await field(page, "paste-file").setInputFiles(file("price-list.pdf"));
  await expect(sheet.getByRole("heading", { name: "认出 5 样" })).toBeVisible();
  for (const [at, [name, price]] of [["手工猪肉白菜水饺", "22"], ["五花肉", "8.99"], ["排骨", "9.99"], ["牛腩", "12.99"], ["牛腱", "13.99"]].entries()) {
    await expect(field(page, `paste-name-${at}`)).toHaveValue(name);
    await expect(field(page, `paste-price-${at}-0`)).toHaveValue(price);
  }
  await expect(field(page, "paste-unit-1")).toHaveValue("lb");
  await expect(sheet.locator(".paste-row").nth(0)).toContainText("50 个 · 限量 30");
  await expect(sheet.locator(".paste-row").nth(0)).toContainText("冷冻装");
  await expect(sheet.locator(".choice")).toHaveText(["团名：阿梅的家常菜 价目表"]);
  await button(page, "加上这 5 样").click();
  await expect(page.locator(".mine li")).toHaveCount(5);
});

/** The middle of a picture that's drawn, or its corner (`edge`), over red: [r, g, b]. */
const colorOf = (page: Page, selector: string, edge = false) =>
  page.locator(selector).evaluate(async (img: HTMLImageElement, corner) => {
    await img.decode();
    const pen = Object.assign(document.createElement("canvas"), { width: 20, height: 20 }).getContext("2d")!;
    pen.fillStyle = "red";
    pen.fillRect(0, 0, 20, 20);
    pen.drawImage(img, 0, 0, 20, 20);
    return [...pen.getImageData(corner ? 1 : 10, corner ? 1 : 10, 1, 1).data.slice(0, 3)];
  }, edge);
const near = (one: number[], other: number[]) => one.every((n, at) => Math.abs(n - other[at]) < 14);
const [DUMPLINGS, PORK, ZONGZI] = [[214, 64, 52], [52, 140, 84], [48, 96, 200]];

test("a price list with photos: each good comes with its own, sent as if it had been picked", async ({ browser, request }) => {
  const { slug } = await shopOnly(request);
  const page = await phone(browser, merchant);
  await page.goto(`/tuan/my/new/${slug}`);
  await page.getByRole("button", { name: /群里有现成的接龙/ }).click();
  const sheet = page.getByRole("dialog");
  await field(page, "paste-file").setInputFiles(file("price-list-photos.xlsx"));
  await expect(sheet.getByRole("heading", { name: "认出 4 样" })).toBeVisible();
  await expect(sheet.locator(".paste-pic img[src*='/img/']")).toHaveCount(3);
  for (const [at, color] of [DUMPLINGS, PORK, ZONGZI].entries()) {
    const got = await colorOf(page, `.paste-row:nth-child(${at + 1}) .paste-pic img`);
    expect(near(got, color), `the picture of row ${at + 1}: ${got.join()}`).toBe(true);
  }
  // (one's so small it would be blurry: that's said, and it's still there)
  await expect(sheet.getByRole("alert")).toHaveText("有 1 张图比较小，放大会糊。有大图的话，点一下换掉。");
  await fits(page, "goods with the photos of their file");
  // back to the text and on again: nothing is sent twice
  const sent: string[] = [];
  page.on("request", (one) => one.method() === "POST" && /photo/.test(one.url()) && sent.push(one.url()));
  await button(page, "改文字").click();
  await button(page, "看看这 4 样").click();
  await expect(sheet.locator(".paste-pic img[src*='/img/']")).toHaveCount(3);
  expect(sent).toEqual([]);
  await button(page, "加上这 4 样").click();
  await expect(page.locator(".mine li img")).toHaveCount(3);
});

test("a menu printed to a PDF: each photo goes to the good it stands beside, whatever way it's kept in there", async ({ browser, request }) => {
  const { slug } = await shopOnly(request);
  const page = await phone(browser, merchant);
  await page.goto(`/tuan/my/new/${slug}`);
  await page.getByRole("button", { name: /群里有现成的接龙/ }).click();
  const sheet = page.getByRole("dialog");
  await field(page, "paste-file").setInputFiles(file("menu-photos.pdf"));
  await expect(sheet.getByRole("heading", { name: "认出 3 样" })).toBeVisible();
  for (const [at, name] of ["手工水饺", "梅菜扣肉", "豆沙粽"].entries()) await expect(field(page, `paste-name-${at}`)).toHaveValue(name);
  await expect(sheet.locator(".paste-row").nth(1)).toContainText("小火三小时");
  await expect(sheet.locator(".paste-pic img[src*='/img/']")).toHaveCount(3);
  for (const [at, color] of [DUMPLINGS, PORK, ZONGZI].entries()) {
    const got = await colorOf(page, `.paste-row:nth-child(${at + 1}) .paste-pic img`);
    expect(near(got, color), `the picture of row ${at + 1}: ${got.join()}`).toBe(true);
  }
  // (the last had nothing around what's in it)
  expect(near(await colorOf(page, ".paste-row:nth-child(3) .paste-pic img", true), [255, 255, 255]), "white around it").toBe(true);
});

test("the photos of a file tried on the 开店 page wait on the phone with the list, till there's a shop to put them in", async ({ browser, request }) => {
  const { slug } = await shopOnly(request);
  const page = await phone(browser, merchant);
  await page.goto("/tuan/sell");
  await field(page, "try-file").setInputFiles(file("price-list-photos.xlsx"));
  const made = page.locator(".try-made");
  await expect(made.locator(".try-pic img")).toHaveCount(3);
  expect(near(await colorOf(page, ".try-good:nth-child(2) .try-pic img"), PORK)).toBe(true);
  await expect(made.getByText("价目表和里面的照片只记在这台手机上", { exact: false })).toBeVisible();
  await made.getByRole("link", { name: "就用这 4 样开店" }).click();
  await page.waitForURL(/\/tuan\/my/);
  // …the first empty editor opens with them
  await page.goto(`/tuan/my/new/${slug}`);
  const sheet = page.getByRole("dialog");
  await expect(sheet.getByRole("heading", { name: "认出 4 样" })).toBeVisible();
  await expect(sheet.locator(".paste-pic img[src*='/img/']")).toHaveCount(3);
  await button(page, "加上这 4 样").click();
  await expect(page.locator(".mine li img")).toHaveCount(3);
  // (and they're gone from the phone)
  await expect.poll(() => page.evaluate(() => new Promise((done) => {
    const asked = indexedDB.open("tuan.list", 1);
    asked.onsuccess = () => {
      const kept = asked.result.transaction("pictures").objectStore("pictures").count();
      kept.onsuccess = () => done(kept.result);
    };
  }))).toBe(0);
});

test("a picture that can be seen through isn't black where it was, on a phone that can't write WebP", async ({ browser, request }) => {
  const { slug } = await shopOnly(request);
  const page = await phone(browser, merchant);
  // (an iPhone hands back a PNG when it's asked for one, so the picture is sent as a JPEG)
  await page.addInitScript(() => {
    const own = HTMLCanvasElement.prototype.toBlob;
    HTMLCanvasElement.prototype.toBlob = function (done, type, quality) {
      own.call(this, done, type === "image/webp" ? "image/png" : type, quality);
    };
  });
  await page.goto(`/tuan/my/new/${slug}`);
  await page.getByRole("button", { name: /群里有现成的接龙/ }).click();
  await field(page, "paste").fill("水饺 $22\n扣肉 $18");
  await button(page, "看看这 2 样").click();
  // (a good cut out of its picture: a green middle, and nothing around it)
  const cut = await page.evaluate(() => {
    const canvas = Object.assign(document.createElement("canvas"), { width: 480, height: 480 });
    const pen = canvas.getContext("2d")!;
    pen.fillStyle = "rgb(52, 140, 84)";
    pen.fillRect(120, 120, 240, 240);
    return canvas.toDataURL("image/png").split(",")[1];
  });
  await field(page, "paste-photos").setInputFiles({ name: "cut.png", mimeType: "image/png", buffer: Buffer.from(cut, "base64") });
  const shown = ".paste-row:nth-child(1) .paste-pic img[src*='/img/']";
  await expect(page.locator(shown)).toHaveCount(1);
  expect(near(await colorOf(page, shown), PORK)).toBe(true);
  expect(near(await colorOf(page, shown, true), [255, 255, 255]), "the corner is white").toBe(true);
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
  // (pages that were scanned: pictures, with nothing written in them)
  await choose.setInputFiles(file("scan.pdf"));
  await expect(sheet.getByRole("alert")).toContainText("这份 PDF 是扫描的图片");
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
