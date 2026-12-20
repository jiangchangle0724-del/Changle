import { expect, test } from "@playwright/test";
import type { MyOfferDoc } from "../../src/api";
import { SESSION } from "../accounts.ts";
import { JPEG_BASE64 } from "../photo.ts";
import { offerDoc } from "../sample.ts";
import { as, DAY, phone, putAway, shopOnly, storeOf } from "./help.ts";

test.afterEach(putAway);

const headers = as(SESSION.leader);

// Steve, 2026-12-19: going back still flashed white. A page drawn again made its pictures afresh: lazy and left to
// decode on their own, they were blank cards for a few frames while the page slid back in (WebKit).
test.describe("going back draws its pictures with the page", () => {
  test("the shop's goods are there in every frame of the slide back, decoded with the page", async ({ browser, request }) => {
    const { slug } = await shopOnly(request);
    const id = await storeOf(request, slug);
    const jpeg = { name: "bun.jpg", mimeType: "image/jpeg", buffer: Buffer.from(JPEG_BASE64, "base64") };
    const photo = await request.post(`/tuan/api/my/shops/${slug}/photos`, { headers, multipart: { large: jpeg, small: jpeg } });
    expect(photo.ok(), await photo.text()).toBe(true);
    const picture = ((await photo.json()) as { id: string }).id;
    const doc = (await (await request.get(`/tuan/api/my/offers/${id}/doc`, { headers })).json()) as MyOfferDoc;
    const sample = offerDoc(Date.now() + DAY);
    const saved = await request.post(`/tuan/api/my/offers/${id}/doc`, {
      headers,
      data: { ...sample, title: doc.offer.title, items: sample.items.map((item, at) => (at ? item : { ...item, photo: picture })), open: true },
    });
    expect(saved.ok(), await saved.text()).toBe(true);

    const page = await phone(browser);
    await page.goto(`/tuan/s/${slug}`);
    const tile = page.locator(`a.good img[src*="${picture}"]`).first();
    await tile.scrollIntoViewIfNeeded();
    await expect.poll(() => tile.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0)).toBe(true);
    await expect(page.locator("html")).not.toHaveAttribute("data-flip");
    const good = page.locator("a.good").filter({ has: page.locator(`img[src*="${picture}"]`) }).first();
    const goodPage = (await good.getAttribute("href"))!;
    await good.click();
    await expect(page).toHaveURL(goodPage);
    await expect(page.locator(".page-good h1")).toBeVisible();
    await expect(page.locator("html")).not.toHaveAttribute("data-flip");

    // Every frame from here: is the shop's tile there, and if so, is its picture whole?
    await page.evaluate((id) => {
      const frames: { shown: boolean; whole: boolean }[] = [];
      Reflect.set(window, "tileFrames", frames);
      const tick = () => {
        const img = document.querySelector<HTMLImageElement>(`a.good img[src*="${id}"]`);
        frames.push({ shown: !!img, whole: !!img && img.complete && img.naturalWidth > 0 });
        if (frames.length < 90) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    }, picture);
    await page.evaluate(() => history.back());
    await expect(page).toHaveURL(`/tuan/s/${slug}`);
    await expect(tile).toBeVisible();
    await expect(page.locator("html")).not.toHaveAttribute("data-flip");
    await page.waitForTimeout(800);
    const frames = await page.evaluate(() => Reflect.get(window, "tileFrames") as { shown: boolean; whole: boolean }[]);
    expect(frames.some(frame => frame.shown)).toBe(true);
    expect(frames.filter(frame => frame.shown && !frame.whole)).toEqual([]);
    // (what it showed was kept with the step back, and what's in sight now paints with the page, lazy or not)
    expect(await page.evaluate(() => (history.state?.pics ?? []) as string[])).toContainEqual(expect.stringContaining(picture));
    expect(await tile.evaluate((img: HTMLImageElement) => [img.decoding, img.loading])).toEqual(["sync", "eager"]);
  });
});
