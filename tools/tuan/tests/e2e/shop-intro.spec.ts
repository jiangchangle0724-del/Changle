import { expect, test, type APIRequestContext, type Page } from "@playwright/test";
import { SESSION } from "../accounts.ts";
import { JPEG_BASE64 } from "../photo.ts";
import { as, fits, phone, putAway, shopOnly, storeOf } from "./help.ts";

test.afterEach(putAway);

const headers = as(SESSION.leader);
const ABOUT = "兰里的小农场，散养鸡、自己种的菜和蜂蜜。\nA small farm in Langley: free-range eggs, our own vegetables and honey.";
const HOURS = "周六 9am–12pm 农场门口\nSaturday 9am–12pm at the farm gate";

/** A shop with goods and all it tells of itself: about, three photos, hours, how to reach and pay it (shopOnly). */
async function farm(request: APIRequestContext, more: { parts?: string[]; about?: string; hours?: string; tagline?: string } = {}) {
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
    data: { changed: ["about", ...(more.tagline ? ["tagline"] : []), ...Object.keys(look).map((key) => `look.${key}`)], about: more.about ?? ABOUT, ...(more.tagline && { tagline: more.tagline }), look },
  });
  expect(saved.ok(), await saved.text()).toBe(true);
  return { slug, name, gallery };
}

const chips = (page: Page) => page.locator(".shop-head .shop-chips .shop-chip");

// Steve, 2026-12-20, on a farm's page: 相册、营业时间、关于我们、联系付款 sat below every good. Since T76 each is
// a chip under the shop's name, so the goods start on the first screen too.
test.describe("店铺介绍 on the first screen", () => {
  test("a chip for each part it tells of itself, in one line above the goods, which start on the first screen", async ({ browser, request }) => {
    const { slug } = await farm(request);
    const page = await phone(browser, { viewport: { width: 390, height: 844 } });
    await page.goto(`/tuan/s/${slug}`);
    await expect(chips(page)).toHaveText(["相册", "营业时间", "关于我们", "联系和付款"]);
    const line = (await page.locator(".shop-chips").boundingBox())!;
    expect(line.height).toBeLessThanOrEqual(60);
    const good = (await page.locator(".good-cell").first().boundingBox())!;
    expect(line.y + line.height).toBeLessThan(good.y);
    expect(good.y).toBeLessThan(844 - 100);
    // (the parts stay at the bottom too)
    await expect(page.locator(".shop-part .shop-part-title", { hasText: "关于我们" })).toHaveCount(1);
  });

  test("a chip opens the whole of it, the part tapped first; back closes it and puts focus back", async ({ browser, request }) => {
    const { slug, name } = await farm(request);
    const page = await phone(browser);
    await page.goto(`/tuan/s/${slug}`);
    const hours = chips(page).filter({ hasText: "营业时间" });
    await hours.click();
    const sheet = page.getByRole("dialog", { name: "店铺介绍" });
    await expect(sheet).toBeVisible();
    await expect(sheet.locator(".fact h3")).toHaveText(["营业时间", "关于我们", "相册", "联系和付款"]);
    await expect(sheet.locator(".shop-gallery .shop-pic")).toHaveCount(3);
    await expect(sheet.getByText("Saturday 9am–12pm at the farm gate")).toBeVisible();
    await expect(sheet.getByText("pay@example.com")).toBeVisible();
    await page.goBack();
    await expect(sheet).toBeHidden();
    await expect(page).toHaveURL(`/tuan/s/${slug}`);
    await expect(hours).toBeFocused();
    // a photo in it opens over it; back goes to the sheet again
    await chips(page).filter({ hasText: "相册" }).click();
    await expect(sheet.locator(".fact h3").first()).toHaveText("相册");
    await sheet.locator(".shop-pic").nth(2).click();
    const photo = page.getByRole("dialog", { name: `${name} 的照片 3` });
    await expect(photo).toBeVisible();
    await page.goBack();
    await expect(photo).toBeHidden();
    await expect(sheet).toBeVisible();
  });

  test("ways to reach and pay alone are one chip", async ({ browser, request }) => {
    const { slug } = await shopOnly(request);
    await storeOf(request, slug);
    const page = await phone(browser);
    await page.goto(`/tuan/s/${slug}`);
    await expect(page.locator(".shop-part-title", { hasText: "联系和付款" })).toHaveCount(1);
    await expect(chips(page)).toHaveText(["联系和付款"]);
  });

  test("no chips when the shop puts what it tells of itself before its goods", async ({ browser, request }) => {
    const { slug } = await farm(request, { parts: ["about", "gallery", "hours", "contact", "goods", "buys"] });
    const page = await phone(browser);
    await page.goto(`/tuan/s/${slug}`);
    await expect(page.locator(".shop-part-title").first()).toHaveText("关于我们");
    await expect(chips(page)).toHaveCount(0);
  });

  test("its line and 关于我们 in the same words are said once", async ({ browser, request }) => {
    const words = "兰里的小农场，散养鸡和蜂蜜";
    const { slug } = await farm(request, { about: words, tagline: words });
    const page = await phone(browser);
    await page.goto(`/tuan/s/${slug}`);
    await expect(page.locator(".shop-tagline")).toHaveText(words);
    await expect(chips(page)).toHaveText(["相册", "营业时间", "联系和付款"]);
    await expect(page.getByText("关于我们")).toHaveCount(0);
  });

  test("in English it reads the English lines; at 320 px long words and lines stay inside", async ({ browser, request }) => {
    const long = "Pickup".repeat(14);
    const { slug } = await farm(request, { about: `兰里的小农场。\n${long} ${long}`, hours: `周六 9am–12pm 农场门口，下雨改到谷仓里，带上自己的袋子\nSaturday 9am–12pm at the farm gate, in the barn when it rains, bring your own bags` });
    const page = await phone(browser, { viewport: { width: 320, height: 640 }, locale: "en-CA" });
    await page.addInitScript(() => localStorage.setItem("tuan.lang", "en"));
    await page.goto(`/tuan/s/${slug}`);
    await expect(chips(page)).toHaveText(["Photos", "Hours", "About us", "Contact and paying"]);
    await fits(page, "店铺介绍 at 320 px");
    await chips(page).filter({ hasText: "About us" }).click();
    const sheet = page.getByRole("dialog", { name: "About this shop" });
    await expect(sheet).toBeVisible();
    await expect(sheet.locator(".fact h3").first()).toHaveText("About us");
    await expect(sheet.getByText(/Saturday 9am–12pm at the farm gate/)).toBeVisible();
    await fits(page, "店铺介绍 sheet at 320 px");
  });
});
