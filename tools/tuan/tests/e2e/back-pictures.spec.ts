import { expect, test } from "@playwright/test";
import type { MyOfferDoc } from "../../src/api";
import { SESSION } from "../accounts.ts";
import { JPEG_BASE64 } from "../photo.ts";
import { offerDoc } from "../sample.ts";
import { as, DAY, phone, putAway, shopOnly, still, storeOf } from "./help.ts";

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
    // (what it showed was kept with the step back, and what's in sight now paints with the page, and not when the browser gets to it)
    expect(await page.evaluate(() => (history.state?.pics ?? []) as string[])).toContainEqual(expect.stringContaining(picture));
    const { decoding, loading } = await tile.evaluate(({ decoding, loading }: HTMLImageElement) => ({ decoding, loading }));
    expect(decoding).toBe("sync");
    expect(loading).not.toBe("lazy");
  });
});

// Steve, 2026-12-20 (a screen recording): swiping back on iPhone showed white for half a second. WebKit draws its
// picture of the step a swipe goes to only if that step's scroll restoration is "auto", or if both steps are
// scrolled to the same place; we kept every step "manual" (ViewGestureControllerIOS, canUseSnapshot). Every step is
// "auto" now for as long as it's looked at, however it's come to and however it's left (src/client/step.ts).
test.describe("a swipe has a picture of where it goes", () => {
  test("a step is auto whenever it can be left; the step arrived at places itself", async ({ browser, request }) => {
    const { slug } = await shopOnly(request);
    await storeOf(request, slug);
    const page = await phone(browser);
    const restores = () => page.evaluate(() => history.scrollRestoration);
    await page.goto("/tuan/shops");
    await expect(page.locator("html")).not.toHaveAttribute("data-flip");
    expect(await restores()).toBe("auto");
    // (what the browser finds as a popstate ends, before it would scroll: this one is heard after the app's own)
    await page.evaluate(() => addEventListener("popstate", () => { document.documentElement.dataset.restores = history.scrollRestoration; }));
    const card = page.locator(`a.store[href="/tuan/s/${slug}"]`).last();
    // (once the cards have come in: a tap on one still moving is tried again after scrolling it to an edge)
    await still(page);
    await card.evaluate(el => el.scrollIntoView({ block: "center" }));
    expect(await page.evaluate(() => scrollY)).toBeGreaterThan(0);
    await card.click();
    await expect(page).toHaveURL(`/tuan/s/${slug}`);
    await expect(page.locator("html")).not.toHaveAttribute("data-flip");
    expect(await restores()).toBe("auto");
    await page.evaluate(() => history.back());
    await expect(page).toHaveURL("/tuan/shops");
    await expect(page.locator("html")).not.toHaveAttribute("data-flip");
    // (it's the page, not the browser, that put it back where it was when the card was tapped)
    await expect(page.locator("html")).toHaveAttribute("data-restores", "manual");
    const y = await page.evaluate(() => history.state?.y as number);
    expect(y).toBeGreaterThan(0);
    await expect.poll(() => page.evaluate(() => scrollY)).toBe(y);
    // …and a swipe forward from here has its picture too, and one back to here after it
    await expect.poll(restores).toBe("auto");
    await page.evaluate(() => history.forward());
    await expect(page).toHaveURL(`/tuan/s/${slug}`);
    await expect.poll(restores).toBe("auto");
  });
});
