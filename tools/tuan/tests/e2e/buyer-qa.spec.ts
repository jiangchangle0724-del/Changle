import { vancouverDay } from "../../src/engine/time.ts";
import { expect, test, type APIRequestContext, type Page } from "@playwright/test";
import { SESSION } from "../accounts.ts";
import { JPEG_BASE64 } from "../photo.ts";
import { as, DAY, fits, offerOf, order, shopOnly, start, word } from "./help.ts";

const rolls = [
  { name: "云朵卷", variant: "整盒", unit: "box", price: 1800 },
  { name: "云朵卷", variant: "单个", unit: "each", price: 600 },
];

async function shop(request: APIRequestContext, more: Record<string, unknown> = {}) {
  const { slug } = await shopOnly(request);
  const headers = as(SESSION.leader);
  const made = await request.post(`/tuan/api/my/shops/${slug}/store`, { headers, data: {} });
  expect(made.ok(), await made.text()).toBe(true);
  const { id } = await made.json();
  const path = `/tuan/api/my/offers/${id}/doc`;
  const { offer } = await (await request.get(path, { headers })).json();
  const opened = await request.post(path, {
    headers, data: {
      ...offer, open: true, items: rolls, points: [{ name: "松果巷", area: "burnaby" }], rules: [], ...more,
    },
  });
  expect(opened.ok(), await opened.text()).toBe(true);
  return `/tuan/s/${slug}`;
}

test("B06 · the lowest available variant supplies both price and unit", async ({ page, request }) => {
  const url = await shop(request, { items: [
    ...rolls,
    { name: "星星饼", variant: "小份", unit: "each", price: 1, stock: 0 },
    { name: "星星饼", variant: "家庭装", unit: "box", price: 850 },
  ] });
  await page.goto(url);
  const price = (name: string) => page.locator(".good-cell", { hasText: name }).locator(".good-price");
  await expect.soft(price("云朵卷")).toHaveText("$6.00 起 / 个");
  await expect(price("星星饼")).toHaveText("$8.50 / 盒");
});

test("B07 · saving the box does not save the single or claim a price drop", async ({ page, request }) => {
  const { id, url } = await start(request, { items: rolls });
  const { items } = await offerOf(request, id);
  await page.goto(`${url}/${items[0].id}`);
  const heart = page.locator(".detail-acts .keep[aria-pressed]");
  await heart.click();
  await expect(heart).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("radio", { name: "单个" }).click();
  await expect.soft(heart).toHaveAttribute("aria-pressed", "false");
  await expect(page.locator(".save-nudge")).toHaveCount(0);
  await page.getByRole("radio", { name: "整盒" }).click();
  await expect(heart).toHaveAttribute("aria-pressed", "true");
});

test("B08 · a pending or failed directory search is not an empty result, and retry keeps the query", async ({ page, request }) => {
  const name = "月牙面包" + word();
  // Keep the match beyond the group buy's twelve embedded names.
  const preview = Array.from({ length: 12 }, (_, i) => ({ name: "甜饼" + i, price: 300, unit: "each" }));
  await start(request, { items: [...preview, { name, price: 510, unit: "each" }] });
  await page.goto("/tuan/");
  let fail!: () => void;
  const pending = new Promise<void>(resolve => { fail = resolve; });
  await page.route("**/api/search?*", async route => {
    await pending;
    await route.abort();
  }, { times: 1 });
  const search = page.getByRole("searchbox");
  const sent = page.waitForRequest("**/api/search?*");
  await search.fill(name);
  await sent;
  try {
    await expect.soft(page.getByText("搜索中")).toBeVisible();
    await expect.soft(page.getByText(/没有找到/)).toHaveCount(0);
  } finally {
    fail();
  }
  await expect(page.getByText(/没搜成/)).toBeVisible();
  await expect(page.getByText(/没有找到/)).toHaveCount(0);
  await page.getByRole("button", { name: "再试一次" }).click();
  await expect(page.locator(".good-name", { hasText: name })).toBeVisible();
  await expect(page.getByText(/没搜成|搜索中/)).toHaveCount(0);
  await search.fill("星星果酱" + word());
  await expect(page.getByText(/没有找到/)).toBeVisible();
});

test("V06 · a failed issue thumbnail retries in place and still opens the large photo", async ({ page, request }) => {
  const { id } = await start(request);
  const { order: { code } } = await order(request, id, { name: "小枫", phone: "604 555 0132" }, [["黄小米", 1000]]);
  const picked = await request.post(`/tuan/api/my/orders/${code}`, { headers: as(SESSION.leader), data: { do: "picked", on: true } });
  expect(picked.ok()).toBe(true);
  await page.goto(`/tuan/o/${code}`);
  await page.fill('input[name="tail"]', "0132");
  await page.getByRole("button", { name: "打开" }).click();
  await page.getByRole("button", { name: "这一单有问题？" }).click();
  const sheet = page.getByRole("dialog");
  await sheet.getByRole("radio", { name: "少了东西" }).check();
  await sheet.locator('input[name="photo"]').setInputFiles({ name: "bag.jpg", mimeType: "image/jpeg", buffer: Buffer.from(JPEG_BASE64, "base64") });
  await expect(sheet.locator(".album-pic")).toHaveCount(1);
  await sheet.getByRole("button", { name: "告诉商家" }).click();
  const thumb = page.locator(".review-photo img");
  await expect(thumb).toHaveAttribute("src", /^data:/);
  await page.route("**/issue/photos/*/s", route => route.abort(), { times: 1 });
  await page.reload();
  const retry = page.getByRole("button", { name: /照片.*重试/ });
  await retry.click({ timeout: 5000 });
  await expect(sheet).toBeHidden();
  await expect.poll(() => thumb.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
  await page.route("**/issue/photos/*", route => route.fulfill({ status: 503 }), { times: 1 });
  await thumb.click();
  await sheet.getByRole("button", { name: /照片.*重试/ }).click();
  await expect(sheet.locator(".look-photo")).toHaveAttribute("src", /^data:/);

  // A merchant fetching the same private image uses the signed-in session, not the buyer's tail.
  await page.addInitScript(token => localStorage.setItem("changle.session", token), SESSION.leader);
  await page.route("**/issue/photos/*/s", route => route.abort(), { times: 1 });
  await page.goto(`/tuan/my/t/${id}?issue=${code}`);
  const issue = page.locator(`#order-${code} .issue`);
  await issue.getByRole("button", { name: /照片.*重试/ }).press("Enter", { timeout: 5000 });
  await expect(issue.locator(".review-photo img")).toHaveAttribute("src", /^data:/);
});

test("R03 · reduced motion changes the heart state without a beat", async ({ page, request }) => {
  const { id, url } = await start(request);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(`${url}/${(await offerOf(request, id)).items[0].id}`);
  const heart = page.locator(".detail-acts .keep[aria-pressed]");
  await heart.click();
  await expect(heart).toHaveAttribute("aria-pressed", "true");
  await expect(heart.locator("svg")).toHaveCSS("animation-name", "none");
});

test("R10 · playing the same film again after a failed start requests it again", async ({ page }) => {
  await page.goto("/tuan/sell");
  const film = (await page.locator(".sell-video").getAttribute("src"))!;
  const play = page.locator(".sell-play");
  await page.route(film, route => route.abort(), { times: 1 });
  await play.click();
  await expect.poll(() => page.locator("video").evaluate((video: HTMLVideoElement) => video.error?.code)).toBeTruthy();
  const retry = page.waitForResponse(film, { timeout: 5000 });
  await play.click();
  expect((await retry).ok()).toBe(true);
});

/** A day, an area or a way picked on home before: this phone remembers it. */
const remember = (page: Page, filter: Record<string, string>) => page.evaluate((kept) => localStorage.setItem("tuan.pickup", JSON.stringify(kept)), filter);

test("7 · no choices at a single pickup point, except a remembered area and Clear", async ({ page, request }) => {
  const url = await shop(request);
  await page.goto(url);
  await expect(page.locator(".good-cell")).toBeVisible();
  await expect(page.locator(".home-kinds")).toHaveCount(0);
  await remember(page, { area: "richmond" });
  await page.goto(url);
  const chip = page.locator(".home-kinds .tab");
  await expect(chip).toHaveCount(1);
  await expect(chip).toContainText("列治文");
  await expect(chip).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(".good-cell")).toHaveCount(0);
  await page.getByRole("button", { name: "清除", exact: true }).click();
  await expect(page.locator(".good-cell")).toBeVisible();
  await expect(page.locator(".home-kinds")).toHaveCount(0);
});

test("7 · a remembered way shows alone under the title; nothing remembered, no choices at all", async ({ page, request }) => {
  const url = await shop(request, { rules: [{ label: "枫叶湾", fee: 300 }] });
  await page.goto(url);
  await expect(page.locator(".good-cell")).toBeVisible();
  await expect(page.locator(".home-kinds")).toHaveCount(0);
  await remember(page, { method: "delivery" });
  await page.goto(url);
  const chip = page.locator(".shop-part-title + .home-kinds .tab");
  await expect(chip).toHaveCount(1);
  await expect(chip).toContainText("送货");
});

test("7 · below search, the shop offers only its two areas and scheduled days", async ({ page, request }) => {
  const items = Array.from({ length: 12 }, (_, i) => ({ name: "月饼" + i, unit: "each", price: 600 }));
  const tomorrow = new Date(vancouverDay(Date.now() + DAY)).getUTCDay();
  const url = await shop(request, {
    items, points: [{ name: "松果巷", area: "burnaby" }, { name: "星光巷" }],
    slots: { days: [tomorrow, (tomorrow + 1) % 7], from: 660, to: 690, length: 30, lead: 0, cap: 2, ahead: 8 },
  });
  await page.goto(url);
  // (a big enough list has its search; the choices wait for one remembered from home)
  await expect(page.locator(".shop-part > .search")).toBeVisible();
  await expect(page.locator(".home-kinds")).toHaveCount(0);
  await remember(page, { area: "burnaby" });
  await page.goto(url);
  const line = page.locator(".shop-part > .search + .home-kinds");
  await expect(line.locator(".tab")).toHaveCount(2);
  await line.getByRole("button", { name: "本拿比" }).click();
  const sheet = page.getByRole("dialog");
  await expect(sheet.locator(".row-btn")).toHaveText(["任何区域", "本拿比", "其他"]);
  await sheet.getByRole("button", { name: "本拿比" }).click();
  await line.getByRole("button", { name: "任何一天" }).click();
  await expect(sheet.locator(".row-btn")).toHaveCount(3);
  await expect(sheet.getByRole("button", { name: "明天" })).toBeVisible();
});

test("7 · an open area sheet survives the goods section disappearing", async ({ page, request }) => {
  const url = await shop(request, { points: [{ name: "松果巷", area: "burnaby" }, { name: "星光巷", area: "richmond" }] });
  await page.goto(url);
  await remember(page, { area: "burnaby" });
  await page.goto(url);
  await page.locator(".shop-part").getByRole("button", { name: "本拿比" }).click();
  const sheet = page.getByRole("dialog");
  await expect(sheet).toBeVisible();
  // A filter change in another tab hides this shop's only shelf while the buyer is choosing.
  await page.evaluate(() => {
    const newValue = JSON.stringify({ area: "downtown" });
    localStorage.setItem("tuan.pickup", newValue);
    window.dispatchEvent(new StorageEvent("storage", { key: "tuan.pickup", newValue }));
  });
  await expect(page.locator(".good-cell")).toHaveCount(0);
  await expect(sheet).toBeVisible();
  await sheet.getByRole("button", { name: "列治文" }).click();
  await expect(sheet).toBeHidden();
  await expect(page.locator(".good-cell")).toBeVisible();
  await expect(page.locator(".shop-part .tab[aria-pressed=true]")).toContainText("列治文");
});

test("the demo stores scroll within their row, not the whole sell page", async ({ page, request }) => {
  const { slug } = await shopOnly(request);
  await page.route("**/tuan/api/home", async route => {
    const home = await (await route.fetch()).json();
    const sample = home.shops.find((one: { slug: string }) => one.slug === slug);
    home.shops = ["松果小店", "星光小店"].map((name, i) => ({ ...sample, demo: true, name, slug: slug + i }));
    await route.fulfill({ json: home });
  });
  await page.goto("/tuan/sell");
  const row = page.locator(".stores-row");
  await expect(row.locator(".sell-shop")).toHaveCount(2);
  expect(await row.evaluate(el => el.scrollWidth > el.clientWidth)).toBe(true);
  await fits(page, "two demo stores");
});
