import { expect, test, type APIRequestContext, type Page } from "@playwright/test";
import { SESSION } from "../accounts.ts";
import { JPEG_BASE64 } from "../photo.ts";
import { as, fits, phone, putAway, shopOnly, storeOf } from "./help.ts";

test.afterEach(putAway);

const headers = as(SESSION.leader);
const ABOUT = "兰里的小农场，散养鸡、自己种的菜和蜂蜜。\nA small farm in Langley: free-range eggs, our own vegetables and honey.";
const HOURS = "周六 9am–12pm 农场门口\nSaturday 9am–12pm at the farm gate";

/** A shop with goods and all it tells of itself: about, three photos, hours, how to reach and pay it (shopOnly). */
async function farm(request: APIRequestContext, more: { parts?: string[]; about?: string; hours?: string } = {}) {
  const { slug, name } = await shopOnly(request);
  await storeOf(request, slug);
  const gallery: string[] = [];
  for (const n of [1, 2, 3]) {
    // (each its own picture: a byte after the end of the JPEG, as cameras leave)
    const jpeg = { name: `farm-${n}.jpg`, mimeType: "image/jpeg", buffer: Buffer.concat([Buffer.from(JPEG_BASE64, "base64"), Buffer.from([n])]) };
    const photo = await request.post(`/tuan/api/my/shops/${slug}/photos`, { headers, multipart: { large: jpeg, small: jpeg } });
    expect(photo.ok(), await photo.text()).toBe(true);
    gallery.push(((await photo.json()) as { id: string }).id);
  }
  const look: Record<string, unknown> = { gallery, hours: more.hours ?? HOURS, ...(more.parts ? { parts: more.parts } : {}) };
  const saved = await request.post(`/tuan/api/my/shops/${slug}`, {
    headers,
    data: { changed: ["about", ...Object.keys(look).map((key) => `look.${key}`)], about: more.about ?? ABOUT, look },
  });
  expect(saved.ok(), await saved.text()).toBe(true);
  return { slug, name, gallery };
}

const row = (page: Page) => page.locator(".shop-head .shop-intro");

// Steve, 2026-12-20, on a farm's page: 相册、营业时间、关于我们、联系付款 sat below every good.
test.describe("店铺介绍 on the first screen", () => {
  test("the row says the hours, the start of about and shows two photos, above the goods and on the first screen", async ({ browser, request }) => {
    const { slug } = await farm(request);
    const page = await phone(browser, { viewport: { width: 390, height: 844 } });
    await page.goto(`/tuan/s/${slug}`);
    const intro = row(page);
    await expect(intro).toBeVisible();
    await expect(intro.locator(".shop-intro-line")).toHaveText("周六 9am–12pm 农场门口");
    await expect(intro.locator(".shop-intro-about")).toHaveText("兰里的小农场，散养鸡、自己种的菜和蜂蜜。");
    await expect(intro.locator(".shop-intro-pic")).toHaveCount(2);
    await expect(intro.locator(".shop-intro-more")).toHaveText("+1");
    await expect(page.getByRole("button", { name: "店铺介绍：关于我们、3 张照片、营业时间、联系和付款" })).toBeVisible();
    const box = (await intro.boundingBox())!;
    expect(box.y + box.height).toBeLessThanOrEqual(844);
    const goods = (await page.locator(".shop-part").first().boundingBox())!;
    expect(box.y).toBeLessThan(goods.y);
    // (the parts stay at the bottom too)
    await expect(page.locator(".shop-part .shop-part-title", { hasText: "关于我们" })).toHaveCount(1);
  });

  test("the row opens the whole of it, in the shop's order; back closes it and puts focus back", async ({ browser, request }) => {
    const { slug } = await farm(request);
    const page = await phone(browser);
    await page.goto(`/tuan/s/${slug}`);
    const open = page.locator(".shop-intro-open");
    await open.click();
    const sheet = page.getByRole("dialog", { name: "店铺介绍" });
    await expect(sheet).toBeVisible();
    await expect(sheet.locator(".fact h3")).toHaveText(["关于我们", "相册", "营业时间", "联系和付款"]);
    await expect(sheet.locator(".shop-gallery .shop-pic")).toHaveCount(3);
    await expect(sheet.getByText("Saturday 9am–12pm at the farm gate")).toBeVisible();
    await expect(sheet.getByText("pay@example.com")).toBeVisible();
    await page.goBack();
    await expect(sheet).toBeHidden();
    await expect(page).toHaveURL(`/tuan/s/${slug}`);
    await expect(open).toBeFocused();
    // a photo in it opens over it; back goes to the sheet again
    await open.click();
    await sheet.locator(".shop-pic").nth(2).click();
    await expect(page.getByRole("dialog", { name: /的照片 3$/ })).toBeVisible();
    await page.goBack();
    await expect(page.getByRole("dialog", { name: /的照片 3$/ })).toBeHidden();
    await expect(sheet).toBeVisible();
  });

  test("a photo in the row opens itself at once, not the sheet", async ({ browser, request }) => {
    const { slug, name } = await farm(request);
    const page = await phone(browser);
    await page.goto(`/tuan/s/${slug}`);
    await row(page).locator(".shop-intro-pic").nth(1).click();
    await expect(page.getByRole("dialog", { name: `${name} 的照片 2` })).toBeVisible();
    await expect(page.getByRole("dialog", { name: "店铺介绍" })).toHaveCount(0);
  });

  test("no row for ways to reach and pay alone: they don't push the goods down", async ({ browser, request }) => {
    const { slug } = await shopOnly(request);
    await storeOf(request, slug);
    const page = await phone(browser);
    await page.goto(`/tuan/s/${slug}`);
    await expect(page.locator(".shop-part-title", { hasText: "联系和付款" })).toHaveCount(1);
    await expect(row(page)).toHaveCount(0);
  });

  test("no row when the shop puts what it tells of itself before its goods", async ({ browser, request }) => {
    const { slug } = await farm(request, { parts: ["about", "gallery", "hours", "contact", "goods", "buys"] });
    const page = await phone(browser);
    await page.goto(`/tuan/s/${slug}`);
    await expect(page.locator(".shop-part-title").first()).toHaveText("关于我们");
    await expect(row(page)).toHaveCount(0);
  });

  test("in English it reads the English lines; at 320 px long words and lines stay inside", async ({ browser, request }) => {
    const long = "Pickup".repeat(14);
    const { slug } = await farm(request, { about: `兰里的小农场。\n${long} ${long}`, hours: `周六 9am–12pm 农场门口，下雨改到谷仓里，带上自己的袋子\nSaturday 9am–12pm at the farm gate, in the barn when it rains, bring your own bags` });
    const page = await phone(browser, { viewport: { width: 320, height: 640 }, locale: "en-CA" });
    await page.addInitScript(() => localStorage.setItem("tuan.lang", "en"));
    // (pictures that take a while: the row keeps its size while they come)
    await page.route("**/tuan/img/**", async (route) => {
      await new Promise((done) => setTimeout(done, 800));
      await route.continue();
    });
    await page.goto(`/tuan/s/${slug}`);
    const intro = row(page);
    await expect(intro.locator(".shop-intro-line")).toHaveText(/^Saturday 9am–12pm at the farm gate/);
    await expect(page.getByRole("button", { name: "About this shop: About us, 3 photos, Hours, Contact and paying" })).toBeVisible();
    const before = (await intro.boundingBox())!;
    await expect(intro.locator(".shop-intro-pic img").first()).toHaveJSProperty("complete", true, { timeout: 10_000 });
    const after = (await intro.boundingBox())!;
    expect(after.height).toBe(before.height);
    await fits(page, "店铺介绍 at 320 px");
    await page.locator(".shop-intro-open").click();
    await expect(page.getByRole("dialog", { name: "About this shop" })).toBeVisible();
    await fits(page, "店铺介绍 sheet at 320 px");
  });
});
