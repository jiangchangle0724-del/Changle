import { expect, test, type Page } from "@playwright/test";
import { SESSION } from "../accounts.ts";
import { JPEG_BASE64 } from "../photo.ts";
import { offerDoc } from "../sample.ts";
import { as, DAY, shopOnly, still } from "./help.ts";

let slug: string, store: string, cover: string, good: string;
test.beforeAll(async ({ request }) => {
  const shop = await shopOnly(request);
  slug = shop.slug;
  const headers = as(SESSION.leader);
  const api = `/tuan/api/my/shops/${slug}`;
  async function upload(tag: number) {
    const jpeg = { name: "plate.jpg", mimeType: "image/jpeg", buffer: Buffer.concat([Buffer.from(JPEG_BASE64, "base64"), Buffer.from([tag])]) };
    const sent = await request.post(api + "/photos", { headers, multipart: { large: jpeg, small: jpeg } });
    expect(sent.ok(), await sent.text()).toBe(true);
    return (await sent.json()).id as string;
  }
  cover = await upload(1);
  good = await upload(2);
  const saved = await request.post(api, { headers, data: { name: shop.name, pay: "Cash", look: { cover, logo: cover } } });
  expect(saved.ok(), await saved.text()).toBe(true);
  const made = await request.post(api + "/store", { headers, data: {} });
  expect(made.ok(), await made.text()).toBe(true);
  store = (await made.json()).id;
  const path = `/tuan/api/my/offers/${store}/doc`;
  const doc = await (await request.get(path, { headers })).json();
  const sample = offerDoc(Date.now() + DAY);
  const opened = await request.post(path, {
    headers, data: { ...sample, title: doc.offer.title, open: true, items: [{ ...sample.items[0], photo: good }] },
  });
  expect(opened.ok(), await opened.text()).toBe(true);
});

const picture = (id: string) => "/tuan/img/" + id;
async function slow(page: Page, id: string, inspected?: Promise<void>) {
  await page.route("**" + picture(id), async route => {
    await new Promise(resolve => setTimeout(resolve, 600));
    await inspected;
    await route.continue();
  });
}

test("a shop's cover and logo from its card are visible on insertion in the shop, without another fade", async ({ page }) => {
  // (cards and the shop's cover show the medium copy, T61)
  await slow(page, cover + "/m");
  await page.goto("/tuan/shops");
  const card = page.locator(".store-cell", { has: page.locator(`a.store[href="/tuan/s/${slug}"]`) }).last();
  await card.scrollIntoViewIfNeeded();
  await expect(card.locator(".store-wide img")).toHaveAttribute("data-in");
  await expect(card.locator(".store-logo img")).toHaveAttribute("data-in");
  await still(page);
  await page.evaluate(() => {
    // Even when a new element doesn't report complete yet, catch the first style
    // before its load event can hide a blank frame from a polling assertion.
    Object.defineProperty(HTMLImageElement.prototype, "complete", { get: () => false });
    const observer = new MutationObserver(() => {
      const images = document.querySelectorAll(".shop-page .cover-img, .shop-head .shop-logo img");
      if (!images.length) return;
      observer.disconnect();
      Reflect.set(window, "firstPaint", Array.from(images, img => getComputedStyle(img).opacity));
    });
    observer.observe(document.body, { childList: true, subtree: true });
  });
  await card.click();
  await expect(page.locator(".shop-page h1")).toBeVisible();
  expect(await page.evaluate(() => Reflect.get(window, "firstPaint"))).toEqual(["1", "1"]);
});

async function tileOnShop(page: Page, inspected?: Promise<void>) {
  await slow(page, good, inspected);
  await page.goto(`/tuan/s/${slug}`);
  const tile = page.locator(`a.good[href^="/tuan/t/${store}/"]`).first();
  await tile.scrollIntoViewIfNeeded();
  await expect(tile.locator("img")).toHaveAttribute("data-in");
  await still(page);
  return tile;
}

for (const reducedMotion of ["no-preference", "reduce"] as const) {
  test(`a sharp tile fills the good frame until the large picture arrives (${reducedMotion})`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion });
    // Keep the response back for at least 600ms, even if a slow test runner
    // needs longer to inspect the frame across the browser boundary.
    let release!: () => void;
    const inspected = new Promise<void>(done => { release = done; });
    const tile = await tileOnShop(page, inspected);
    const frame = page.locator(".detail-media .look-frame").first();
    const large = frame.locator(`img[src="${picture(good)}"]`);
    const small = frame.locator(`img[src="${picture(good)}/s"]`);
    try {
      await tile.click();
      await expect(small).toHaveCSS("opacity", "1");
      await expect(small).toHaveCSS("filter", "none");
      await expect(small).toHaveCSS("object-fit", "contain");
      await expect.poll(() => small.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
      expect(await small.boundingBox()).toEqual(await large.boundingBox());
      expect(await large.getAttribute("data-in")).toBeNull();
    } finally {
      release();
    }
    await expect(large).toHaveAttribute("data-in");
    await expect(large).toHaveCSS("opacity", "1");
    if (reducedMotion === "reduce") await expect(large).toHaveCSS("transition-duration", "0s");
  });
}

test("pointer-down asks for the tile's large picture before the click or the offer response", async ({ page }) => {
  const tile = await tileOnShop(page);
  await page.route("**/tuan/api/offers/" + store, route => route.abort());
  const asked = page.waitForRequest("**" + picture(good), { timeout: 3000 });
  await tile.dispatchEvent("pointerdown", { button: 0 });
  await asked;
  await expect(page).toHaveURL(`/tuan/s/${slug}`);
});

test("the first visit still fades in a new cover", async ({ page }) => {
  await slow(page, cover + "/m");
  await page.addInitScript(() => {
    document.addEventListener("transitionstart", event => {
      if (event.target instanceof Element && event.target.matches(".cover-img") && event.propertyName === "opacity")
        event.target.setAttribute("data-faded", "");
    });
  });
  await page.goto(`/tuan/s/${slug}`, { waitUntil: "domcontentloaded" });
  const image = page.locator(".cover-img");
  await expect(image).toHaveCSS("opacity", "0");
  await expect(image).toHaveAttribute("data-in");
  await expect(image).toHaveAttribute("data-faded");
});

test("a merchant's pointer-down preloads no pictures", async ({ page }) => {
  await page.addInitScript(token => localStorage.setItem("changle.session", token), SESSION.leader);
  await page.goto("/tuan/my/shop");
  const link = page.locator(`a[href="/tuan/my/s/${slug}"]`).first();
  await expect(link).toBeVisible();
  // (the shop's own cover and logo, on this page)
  await page.waitForLoadState("networkidle");
  const asked: string[] = [];
  page.on("request", request => { if (request.url().includes("/tuan/img/")) asked.push(request.url()); });
  const read = page.waitForResponse("**/tuan/api/my/shops/" + slug);
  await link.dispatchEvent("pointerdown", { button: 0 });
  await (await read).finished();
  await still(page);
  expect(asked).toEqual([]);
});
