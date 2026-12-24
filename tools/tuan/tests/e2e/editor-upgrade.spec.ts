import { expect, test, type Page } from "@playwright/test";
import { SESSION } from "../accounts.ts";
import { JPEG_BASE64 } from "../photo.ts";
import { offerDoc } from "../sample.ts";
import { as, DAY, fits, offerOf, order, phone, putAway, shopOnly, start, storeOf, unfold, whole } from "./help.ts";

test.afterEach(putAway);
const field = (page: Page, name: string) => page.locator(`[name="${name}"]`);
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const merchant = { session: SESSION.leader };
const headers = as(SESSION.leader);

test("03 · the second stop can be fixed in place without changing the first or losing goods", async ({ browser, request }) => {
  const { slug, id } = await start(request, { points: [
    { name: "枫叶站", hours: "周六 10–11 点" }, { name: "纸船站" }, { name: "彩云站", hours: "午餐后，看群消息" },
  ] });
  const page = await phone(browser, merchant);
  await page.goto(`/tuan/my/new/${slug}?from=${id}`);
  await page.locator(".wiz-step").last().click();
  await expect(page.getByText("枫叶站 · 周六 10–11 点取")).toBeVisible();
  await expect(page.getByText("还没写几点取", { exact: false })).toBeVisible();
  await expect(button(page, "照常发布")).toBeEnabled();
  await page.getByText("另有 2 个地点").click();
  await expect(page.getByText(/彩云站 · .*看群消息/)).toBeVisible();
  await button(page, "补时间").click();
  await expect(field(page, "point-name")).toHaveValue("纸船站");
  await expect(field(page, "point-hours")).toBeFocused();
  await field(page, "point-hours").fill("隔天 13:15");
  await button(page, "确定").click();
  await expect(page.getByText("纸船站 · 隔天 13:15取")).toBeVisible();
  await expect(page.getByText(/还没写几点取/)).toHaveCount(0);
  await expect(page.locator(".mine").first()).toContainText("商品 5 样");
  await button(page, "开始接单").click();
  await expect(page).toHaveURL(/\/my\/t\//);
});

test("03 · booking, delivery and post need no pickup warning", async ({ browser, request }) => {
  for (const kind of ["slots", "area", "post"]) {
    const { slug, id } = await start(request, kind === "slots" ? { points: [{ name: "青云站" }] } :
      { points: [], rules: [{ kind, label: "松林区" }] });
    const page = await phone(browser, merchant);
    await page.goto(`/tuan/my/new/${slug}?from=${id}`);
    await page.locator(".wiz-step").nth(1).click();
    if (kind === "slots") await field(page, "slots-on").check();
    await page.locator(".wiz-step").last().click();
    await expect(button(page, "开始接单")).toBeEnabled();
    await expect(page.getByText(/还没写几点取/)).toHaveCount(0);
    if (kind === "slots") await expect(page.getByText(/顾客选时段/)).toBeVisible();
  }
});

test("08 · units precede price, examples use checkout rounding, options open with values and errors", async ({ browser, request }) => {
  const { slug } = await shopOnly(request);
  const page = await phone(browser, { ...merchant, viewport: { width: 320, height: 640 } });
  await page.goto(`/tuan/my/new/${slug}`);
  await button(page, "加商品").click();
  await field(page, "item-name").fill("星星饼");
  const price = field(page, "item-price");
  await expect(page.getByText("按什么卖？")).toBeVisible();
  await expect(field(page, "item-allergens")).toBeVisible();
  await expect(field(page, "item-variant")).toBeHidden();
  await button(page, "盒").click();
  await price.fill("12");
  await expect(page.getByText("2 盒共 $24")).toBeVisible();
  await button(page, "重量").click();
  await expect(price).toHaveValue("");
  await expect(page.getByText("每磅多少钱？")).toBeVisible();
  await price.fill("16");
  await expect(page.getByText("1.5 磅约 $24，称完再算")).toBeVisible();
  await price.fill("1.01");
  await expect(page.getByText(/1.5 磅约 \$1.52/)).toBeVisible();
  await page.locator('[name="weight-unit"][value="g"]').check();
  await expect(price).toHaveValue("");
  await expect(page.getByText(/每 100 克多少钱/)).toBeVisible();
  await price.fill("4.50");
  await expect(page.getByText(/200 克约 \$9/)).toBeVisible();
  await page.locator('[value="oz"]').check();
  await price.fill("3");
  await expect(page.getByText(/2 盎司约 \$6/)).toBeVisible();
  // a row with something wrong in it opens by itself when it's kept
  await unfold(page, "优惠");
  await field(page, "item-compare").fill("1");
  await page.locator(".fold > summary", { hasText: "优惠" }).click();
  await expect(field(page, "item-compare")).toBeHidden();
  await button(page, "确定").click();
  await expect(field(page, "item-compare")).toBeFocused();
  await field(page, "item-compare").fill("6");
  await button(page, "确定").click();
  await page.locator(".row-btn", { hasText: "星星饼" }).click();
  await expect(page.locator(".fold > summary", { hasText: "优惠" })).toContainText("原价 $6.00");
  await fits(page, "320px item sheet");
});

test("08 · an order locks all routes to a different unit", async ({ browser, request }) => {
  const { id } = await start(request);
  await order(request, id, { name: "小云", phone: "6045550145" }, [["手切羊肉片", 1500]]);
  const page = await phone(browser, merchant);
  await page.goto(`/tuan/my/t/${id}/edit`);
  await page.locator(".row-btn", { hasText: "手切羊肉片" }).click();
  await expect(field(page, "item-price")).toHaveValue("16.99");
  for (const name of ["盒", "重量", "其他"]) await expect(button(page, name)).toHaveCount(0);
  await expect(page.locator('[value="oz"]')).toHaveCount(0);
});

for (const en of [false, true]) test(`buyer 08 · explicit packs in API, tiles and options (${en ? "en" : "zh"})`, async ({ browser, request }) => {
  const pack = en ? "Box of 4" : "4 个装";
  const good = { name: "云朵 Cloud", unit: "box", price: 1200 };
  const items = [{ ...good, variant: "Mint", pack }, { ...good, variant: "Pear", pack: "6 pcs", price: 1500 },
    { ...good, variant: "Tea", price: 1800, detail: "8 pcs" }];
  const { slug, id } = await start(request, { items });
  expect((await offerOf(request, id)).items[0]).toMatchObject({ pack });
  const store = await storeOf(request, slug);
  const path = `/tuan/api/my/offers/${store}/doc`;
  const data = { ...offerDoc(Date.now() + DAY), items };
  const saved = await request.post(path, { headers, data });
  expect((await saved.json()).items[1]).toMatchObject({ pack: "6 pcs" });
  const page = await phone(browser, { locale: en ? "en-CA" : "zh-CN" });
  await page.goto(`/tuan/s/${slug}`);
  const tile = page.locator(".good-price", { hasText: pack });
  await expect(tile.first()).toContainText("12.00");
  await tile.first().click();
  const price = page.locator(".detail-price");
  await expect(price).toContainText(en ? "per box · Box of 4" : "/ 盒 · 4 个装");
  await page.getByText("Pear", { exact: true }).click();
  await expect(price).toContainText("15.00");
  await expect(price).toContainText("6 pcs");
  await page.getByText("Tea", { exact: true }).click();
  await expect(price).not.toContainText("·");
});

test("buyer 08 · the API enforces a single merchant line of up to 20 characters", async ({ request }) => {
  const { slug } = await shopOnly(request);
  for (const pack of ["盒".repeat(21), 4, "4\n6"]) {
    const data = { ...offerDoc(Date.now() + DAY), items: [{ name: "云朵", price: 1200, pack }] };
    expect((await request.post(`/tuan/api/my/shops/${slug}/offers`, { headers, data })).status()).toBe(400);
  }
});

test("12 · reuse a cover, review late suggestions, undo safely and ignore a removed picture", async ({ browser, request }) => {
  const shop = await shopOnly(request);
  const path = `/tuan/api/my/shops/${shop.slug}`;
  const jpeg = { name: "cloud.jpg", mimeType: "image/jpeg", buffer: Buffer.concat([Buffer.from(JPEG_BASE64, "base64"), Buffer.from(shop.slug)]) };
  const { id: cover } = await (await request.post(path + "/photos", { headers, multipart: { large: jpeg, small: jpeg } })).json();
  expect((await request.post(path, { headers, data: { name: shop.name, pay: "Cash", look: { cover } } })).ok()).toBe(true);
  const page = await phone(browser, merchant);
  await page.route("**/tuan/api/my", async route => {
    const response = await whole(route);
    await route.fulfill({ json: { ...await response.json(), ai: true } });
  });
  await page.goto(`/tuan/my/new/${shop.slug}`);
  await button(page, "加商品").click();
  await button(page, "用店铺封面").click();
  await expect(page.locator(".photo-preview")).toHaveAttribute("src", `/tuan/img/${cover}/s`);
  const write = button(page, "看图写介绍");
  const name = field(page, "item-name");
  const detail = field(page, "item-detail");
  const price = field(page, "item-price");
  const allergy = field(page, "item-allergens");
  await price.fill("13");
  await allergy.fill("蛋");
  const suggestion = { name: "云朵 Cloud", detail: "一片云", section: "点心", price: 1, allergens: "" };
  const ai = "**/ai/item";
  let release!: () => void;
  await page.route(ai, async route => {
    await new Promise<void>(resolve => { release = resolve; });
    await route.fulfill({ json: suggestion });
  });
  async function ask() {
    const pending = page.waitForRequest(ai);
    await write.click();
    expect((await pending).postDataJSON().photo).toBe(cover);
    await expect(write).toBeDisabled();
  }
  await name.fill("cloud@example.test");
  await write.click();
  await expect(page.getByText("请先从名称中去掉联系方式。")).toBeVisible();
  await name.fill("");
  await ask();
  await name.fill("手写");
  release();
  await expect(page.getByText("我写的", { exact: true })).toBeVisible();
  await expect(page.getByText("建议", { exact: true })).toBeVisible();
  await expect(detail).toHaveValue("");
  await button(page, "只填空白").click();
  await expect(name).toHaveValue("手写");
  await expect(detail).toHaveValue(suggestion.detail);
  await detail.fill("另写的");
  await button(page, "撤销填入").click();
  await expect(detail).toHaveValue("另写的");
  await expect(field(page, "item-section")).toHaveValue("");
  await page.getByRole("button", { name: "用这句" }).first().click();
  await expect(name).toHaveValue(suggestion.name);
  await button(page, "撤销填入").click();
  await expect(name).toHaveValue("手写");
  await ask();
  await button(page, "不要照片").click();
  const response = page.waitForResponse(ai);
  release();
  await response;
  await button(page, "用店铺封面").click();
  await expect(page.getByText("我写的")).toHaveCount(0);
  await expect(name).toHaveValue("手写");
  await expect(price).toHaveValue("13");
  await expect(allergy).toHaveValue("蛋");
  await page.unroute(ai);
  for (const status of [422, 429, 502]) {
    await page.route(ai, route => route.fulfill({ status, json: { error: status === 429 ? "busy" : "ai" } }), { times: 1 });
    await write.click();
    await expect(page.getByText("暂时写不了，可自己填")).toBeVisible();
    await expect(name).toHaveValue("手写");
  }
  expect((await (await request.get(path, { headers })).json()).shop.look.cover).toBe(cover);
});

test("buyer 08 · save, reopen and clear a pack without guessing from detail", async ({ browser, request }) => {
  const { id } = await start(request);
  const view = `/tuan/my/t/${id}/edit`;
  const page = await phone(browser, merchant);
  const line = "🥐".repeat(20);
  for (const value of [line, ""]) {
    await page.goto(view);
    await page.locator(".row-btn", { hasText: "五常大米" }).click();
    await unfold(page, "份量、分类、更多照片");
    const pack = field(page, "item-pack");
    await expect(pack).toHaveValue(value ? "" : line);
    await pack.fill(value ? line + "x" : "");
    await expect(pack).toHaveValue(value);
    await button(page, "确定").click();
    await button(page, "保存").click();
    await expect(page).toHaveURL(new RegExp(`/my/t/${id}$`));
    const [rice] = (await offerOf(request, id)).items;
    expect(rice.pack ?? "").toBe(value);
  }
});

test("03 · a blank single stop never inherits the order deadline", async ({ browser, request }) => {
  const { slug, id } = await start(request, { points: [{ name: "Leaf stop" }], rules: [] });
  const page = await phone(browser, { ...merchant, locale: "en-CA" });
  await page.goto(`/tuan/my/new/${slug}?from=${id}`);
  await page.locator(".wiz-step").last().click();
  await expect(page.getByText(/Order by /)).toBeVisible();
  const stop = page.locator(".pickup-review");
  await expect(stop).toContainText("Leaf stop");
  await expect(stop).toContainText("Pickup time missing");
  await expect(stop).not.toContainText(/\d\d:\d\d/);
  await button(page, "Publish anyway").click();
  await expect(page).toHaveURL(/\/my\/t\//);
});
