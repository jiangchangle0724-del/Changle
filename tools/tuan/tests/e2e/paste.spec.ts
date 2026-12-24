// 把接龙搬过来 (T120, src/client/ui/PasteSheet.tsx): the list a merchant has in a group chat, pasted whole, is a shelf of
// goods with their prices, their options and their photos, to look over and put in the shop; and the same list pasted
// again next week changes only the prices that changed. What's read out of what: tests/paste.test.ts.
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { SESSION } from "../accounts.ts";
import { as, fits, phone, putAway, shopOnly, start } from "./help.ts";

test.afterEach(putAway);
const merchant = { session: SESSION.leader };
const headers = as(SESSION.leader);
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const field = (page: Page, name: string) => page.locator(`[name="${name}"]`);
/** Pictures that differ, as a phone's album has them: small squares, each of its own color. */
const pictures = (n: number) =>
  Array.from({ length: n }, (_, at) => {
    const side = 16;
    const dots = Buffer.alloc(side * side * 3, Buffer.from([40 + at * 70, 200 - at * 60, 120]));
    const head = Buffer.alloc(54);
    head.write("BM");
    head.writeUInt32LE(54 + dots.length, 2);
    head.writeUInt32LE(54, 10);
    head.writeUInt32LE(40, 14);
    head.writeInt32LE(side, 18);
    head.writeInt32LE(side, 22);
    head.writeUInt16LE(1, 26);
    head.writeUInt16LE(24, 28);
    return { name: `${at}.bmp`, mimeType: "image/bmp", buffer: Buffer.concat([head, dots]) };
  });
const LIST = `【周末小厨房】周六自取🥟
1️⃣ 手工猪肉白菜水饺（50个/袋）$22
2️⃣ 梅菜扣肉 $18/份
3️⃣ 红烧狮子头 4个 原价$20 特价$16
4️⃣ 巴斯克芝士蛋糕 6寸$36 8寸$48
满$60免费送货
接龙：
1. 小美 水饺x2 $44`;

test("a new shop's whole shelf from one paste: looked over, its photos picked at once, and kept as a draft", async ({ browser, request }) => {
  const { slug } = await shopOnly(request);
  const page = await phone(browser, { ...merchant, viewport: { width: 320, height: 640 } });
  await page.goto(`/tuan/my/new/${slug}`);
  await page.getByRole("button", { name: /群里有现成的接龙/ }).click();
  const sheet = page.getByRole("dialog");
  // nothing to go on with yet; words with no price are no goods
  await expect(button(page, "先把接龙贴进来")).toBeDisabled();
  await field(page, "paste").fill("大家好，这周的菜单晚点发");
  await expect(sheet.getByText("没认出商品", { exact: false })).toBeVisible();
  await field(page, "paste").fill(LIST);
  await expect(sheet.getByRole("status")).toHaveText("认出 4 样");
  await fits(page, "the list, pasted");
  await button(page, "看看这 4 样").click();

  // every good in a row: a name, a price, how it's sold; sizes under their one name; other people's orders are nowhere
  await expect(sheet.locator(".paste-row")).toHaveCount(4);
  await expect(field(page, "paste-name-0")).toHaveValue("手工猪肉白菜水饺");
  await expect(field(page, "paste-unit-0")).toHaveValue("bag");
  await expect(sheet.locator(".paste-row").nth(2)).toContainText("4 个 · 原价 $20");
  await expect(field(page, "paste-option-3-1")).toHaveValue("8寸");
  await expect(field(page, "paste-price-3-1")).toHaveValue("48");
  await expect(sheet).not.toContainText("小美");
  await sheet.getByText("没放进来的 2 行").click();
  await expect(sheet.getByText("满$60免费送货")).toBeVisible();
  await fits(page, "the goods read out of it");
  const found = await new AxeBuilder({ page }).include(".sheet").withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  expect(found.violations.map((one) => `${one.id}: ${one.nodes.map((node) => node.target).join(" ")}`)).toEqual([]);

  // photos: one each from the top; two change places with a tap on each
  await field(page, "paste-photos").setInputFiles(pictures(3));
  await expect(sheet.locator(".paste-pic img[src*='/img/']")).toHaveCount(3);
  const pic = (n: number) => sheet.locator(".paste-row").nth(n).locator(".paste-pic img").getAttribute("src");
  const [first, , third] = [await pic(0), await pic(1), await pic(2)];
  await button(page, "手工猪肉白菜水饺的照片").click();
  await expect(sheet.getByText("点另一样，两张照片就对调")).toBeVisible();
  await button(page, "照片换到红烧狮子头").click();
  await expect.poll(() => pic(0)).toBe(third);
  expect(await pic(2)).toBe(first);

  // one left out, one put right: a price that isn't one is said, and none goes in till it is
  await button(page, "不放梅菜扣肉").click();
  await field(page, "paste-price-0-0").fill("二十");
  await button(page, "加上这 3 样").click();
  await expect(sheet.getByRole("alert")).toHaveText("有一样的价钱不对");
  await expect(field(page, "paste-price-0-0")).toBeFocused();
  await field(page, "paste-price-0-0").fill("23.5");
  await button(page, "加上这 3 样").click();
  await expect(sheet).toHaveCount(0);
  await expect(page.getByText("加好了 3 样，再看一眼就能保存")).toBeVisible();
  await expect(page.locator(".mine li")).toHaveText([/手工猪肉白菜水饺\$23\.50/, /红烧狮子头\$16\.00/, /巴斯克芝士蛋糕 · 6寸\$36\.00/, /巴斯克芝士蛋糕 · 8寸\$48\.00/]);
});

test("the sheet closed by a slip is as it was when it's opened again", async ({ browser, request }) => {
  const { slug } = await shopOnly(request);
  const page = await phone(browser, merchant);
  await page.goto(`/tuan/my/new/${slug}`);
  await page.getByRole("button", { name: /群里有现成的接龙/ }).click();
  await field(page, "paste").fill(LIST);
  await button(page, "看看这 4 样").click();
  await field(page, "paste-price-1-0").fill("19");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.getByRole("button", { name: /群里有现成的接龙/ }).click();
  await expect(field(page, "paste-price-1-0")).toHaveValue("19");
  // …and the text it came from is there to change
  await button(page, "改文字").click();
  await expect(field(page, "paste")).toHaveValue(LIST);
});

test("the same list next week: what's there already changes its price and nothing else, and the rest is as new", async ({ browser, request }) => {
  const until = Date.now() + 86_400_000;
  const { id } = await start(request, { items: [
    { name: "手工水饺", detail: "皮薄馅大", price: 2200, compareAt: 2600, stock: 30_000 },
    { name: "梅菜扣肉", price: 1800, sale: { price: 1600, from: Date.now(), until } },
    { name: "巴斯克", variant: "6寸", price: 3600 },
  ] });
  const page = await phone(browser, merchant);
  await page.goto(`/tuan/my/t/${id}/edit`);
  await button(page, "贴一段接龙，一次加好几样").click();
  await field(page, "paste").fill("手工水饺 $24\n梅菜扣肉 $18\n巴斯克 6寸$38 8寸$50\n鸡汤 $14");
  await button(page, "看看这 4 样").click();
  const row = (n: number) => page.locator(".paste-row").nth(n);
  await expect(row(0)).toContainText("店里已经有了，价钱从 $22.00 改成 $24.00");
  // (the same price: nothing to do, unless it's asked for)
  await expect(row(1)).toHaveAttribute("data-off", "");
  await expect(row(1)).toContainText("店里已经有了");
  await button(page, "加上这 3 样").click();
  await expect(page.getByText("加了 1 样，改了 2 样的价钱，记得保存")).toBeVisible();
  await button(page, "保存").click();
  await expect.poll(async () => {
    const doc = (await (await request.get(`/tuan/api/my/offers/${id}/doc`, { headers })).json()) as { items: { name: string; variant: string; price: number; compareAt: number | null; detail: string; stock: number | null; sale: unknown }[] };
    return doc.items.map((one) => [one.name, one.variant, one.price, one.compareAt, one.detail, one.stock, !!one.sale]);
  }).toEqual([
    ["手工水饺", "", 2400, 2600, "皮薄馅大", 30_000, false],
    ["梅菜扣肉", "", 1800, null, "", null, true],
    ["巴斯克", "6寸", 3800, null, "", null, false],
    // (another size stands by the one that was there)
    ["巴斯克", "8寸", 5000, null, "", null, false],
    ["鸡汤", "", 1400, null, "", null, false],
  ]);
});
