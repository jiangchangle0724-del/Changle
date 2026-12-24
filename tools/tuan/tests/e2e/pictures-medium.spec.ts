import { expect, test, type APIRequestContext, type Page } from "@playwright/test";
import { SESSION } from "../accounts.ts";
import { JPEG_BASE64 } from "../photo.ts";
import { as, offerOf, phone, putAway, shopOnly, storeOf } from "./help.ts";

test.afterEach(putAway);

// T61: cards and tiles show a medium copy (≤800 px), asked for as they come near the screen; the good page keeps the
// large one; the owner fills in the pictures from before it; 03: searching, home's title steps aside. Made-up data only.

const tiny = Buffer.from(JPEG_BASE64, "base64");

/** A made-up picture big enough to be worth a medium copy, drawn by the browser (Node has no canvas). */
async function madeUp(page: Page, hue: number): Promise<Buffer> {
  const sent = await page.evaluate(async (hue) => {
    const canvas = document.createElement("canvas");
    canvas.width = 1000;
    canvas.height = 700;
    const pen = canvas.getContext("2d")!;
    for (let n = 0; n < 600; n++) {
      pen.fillStyle = `hsl(${(hue + n * 7) % 360} 70% ${30 + (n % 5) * 10}%)`;
      pen.fillRect((n * 97) % 1000, (n * 53) % 700, 40 + (n % 7) * 9, 30 + (n % 3) * 11);
    }
    const blob: Blob = await new Promise((done) => canvas.toBlob((made) => done(made!), "image/jpeg", 0.92));
    let text = "";
    for (const byte of new Uint8Array(await blob.arrayBuffer())) text += String.fromCharCode(byte);
    return btoa(text);
  }, hue);
  return Buffer.from(sent, "base64");
}

/** A picture kept for a shop, sent as an older page sends it (two copies) or as a page since T61 does (three). */
async function keep(request: APIRequestContext, slug: string, large: Buffer, medium?: Buffer): Promise<string> {
  const file = (name: string, buffer: Buffer) => ({ name, mimeType: "image/jpeg", buffer });
  const sent = await request.post(`/tuan/api/my/shops/${slug}/photos`, {
    headers: as(SESSION.leader),
    multipart: { large: file("large", large), small: file("small", tiny), ...(medium ? { medium: file("medium", medium) } : {}) },
  });
  expect(sent.ok(), await sent.text()).toBe(true);
  return ((await sent.json()) as { id: string }).id;
}

test.describe("pictures: a medium copy for cards", () => {
  test("a cold home asks for no large copy, and for a card's medium copy only once it comes near the screen", async ({ browser, request }) => {
    // (a few shops with covers, so some cards are well below the first screen)
    const draw = await phone(browser);
    await draw.goto("/tuan/privacy");
    const shops: { slug: string; cover: string }[] = [];
    for (const hue of [20, 80, 140, 200]) {
      const { slug } = await shopOnly(request);
      const cover = await keep(request, slug, await madeUp(draw, hue), tiny);
      const saved = await request.post(`/tuan/api/my/shops/${slug}`, { headers: as(SESSION.leader), data: { changed: ["look.cover"], look: { cover } } });
      expect(saved.ok(), await saved.text()).toBe(true);
      await storeOf(request, slug);
      shops.push({ slug, cover });
    }

    const page = await phone(browser, { viewport: { width: 390, height: 844 } });
    const asked: string[] = [];
    page.on("request", (sent) => {
      const found = new URL(sent.url()).pathname.match(/^\/tuan\/img\/([0-9a-f]{32})(\/[sm])?$/);
      if (found) asked.push(found[1] + (found[2] ?? ""));
    });
    await page.goto("/tuan/");
    await expect(page.locator("#home-shops")).toBeAttached();
    await page.waitForLoadState("networkidle");
    // no large copy anywhere on home
    expect(asked.filter((one) => !one.includes("/"))).toEqual([]);
    // a card well below the screen has asked for nothing yet
    const far = await page.evaluate(() =>
      [...document.querySelectorAll<HTMLImageElement>(".store-wide img, .deal-cover img")].filter((img) => img.getBoundingClientRect().top > innerHeight + 150).map((img) => img.getAttribute("src")),
    );
    expect(far.length).toBeGreaterThan(0);
    expect(far.filter(Boolean)).toEqual([]);
    // come near: its medium copy
    for (const { slug, cover } of shops) {
      const card = page.locator(".store-cell", { has: page.locator(`a.store[href="/tuan/s/${slug}"]`) }).last();
      await card.scrollIntoViewIfNeeded();
      await expect(card.locator(".store-wide img")).toHaveAttribute("src", `/tuan/img/${cover}/m`);
      await expect.poll(() => asked.includes(`${cover}/m`)).toBe(true);
      expect(asked).not.toContain(cover);
    }
  });

  test("a shop's page asks for its cover's medium copy first; a good's page for the large copy", async ({ browser, request }) => {
    const { slug } = await shopOnly(request);
    const draw = await phone(browser);
    await draw.goto("/tuan/privacy");
    const cover = await keep(request, slug, await madeUp(draw, 200), tiny);
    expect((await request.post(`/tuan/api/my/shops/${slug}`, { headers: as(SESSION.leader), data: { changed: ["look.cover"], look: { cover } } })).ok()).toBe(true);
    const id = await storeOf(request, slug);
    const html = await (await request.get(`/tuan/s/${slug}`)).text();
    expect(html).toContain(`<link rel="preload" as="image" href="/tuan/img/${cover}/m" fetchpriority="high" />`);
    const page = await phone(browser);
    await page.goto(`/tuan/s/${slug}`);
    await expect(page.locator(".cover-img")).toHaveAttribute("src", `/tuan/img/${cover}/m`);
    await expect(page.locator(".cover-img")).toHaveAttribute("fetchpriority", "high");

    // the good page: the large copy, which a card never asks for
    const photo = await keep(request, slug, await madeUp(draw, 300));
    const doc = (await (await request.get(`/tuan/api/my/offers/${id}/doc`, { headers: as(SESSION.leader) })).json()) as { offer: { title: string; note: string; closesAt: number; opensAt: number | null; roster: string; slots: unknown }; items: { id: string; photo: string | null }[]; points: unknown[]; rules: unknown[]; deals: unknown[]; revision: number };
    const items = doc.items.map((item, at) => (at === 0 ? { ...item, photo } : item));
    const saved = await request.post(`/tuan/api/my/offers/${id}/doc`, { headers: as(SESSION.leader), data: { ...doc.offer, points: doc.points, rules: doc.rules, deals: doc.deals, items, revision: doc.revision } });
    expect(saved.ok(), await saved.text()).toBe(true);
    const asked: string[] = [];
    page.on("request", (sent) => asked.push(new URL(sent.url()).pathname));
    await page.goto(`/tuan/t/${id}/${doc.items[0].id}`);
    await expect(page.locator(".detail-photo").first()).toHaveAttribute("src", `/tuan/img/${photo}`);
    await expect.poll(() => asked.includes(`/tuan/img/${photo}`)).toBe(true);
    expect((await offerOf(request, id)).items[0].photo).toBe(photo);
  });

  test("the owner fills in the medium copies of pictures from before, and sees how far it's got", async ({ browser, request }) => {
    const { slug } = await shopOnly(request);
    const owner = await phone(browser, { session: SESSION.owner });
    await owner.goto("/tuan/privacy");
    const old = [await keep(request, slug, await madeUp(owner, 40)), await keep(request, slug, await madeUp(owner, 160))];
    const missing = async () => ((await (await request.get("/tuan/api/owner/photos/medium", { headers: as(SESSION.owner) })).json()) as { ids: string[]; left: number });
    expect((await missing()).ids).toEqual(expect.arrayContaining(old));
    await owner.goto("/tuan/my/owner");
    const row = owner.locator(".medium-fill");
    await expect(row).toContainText("中等尺寸图片 · 还差");
    await row.getByRole("button", { name: "补上" }).click();
    await expect(row.getByRole("status")).toHaveText(/^\d+\/\d+$/);
    // (the newest first: these two go before any older ones)
    await expect.poll(async () => (await missing()).ids.filter((id) => old.includes(id)), { timeout: 30_000 }).toEqual([]);
    for (const id of old) {
      const medium = await request.get(`/tuan/img/${id}/m`);
      expect(medium.headers()["cache-control"]).toBe("public, max-age=31536000, immutable");
      expect((await medium.body()).length).toBeLessThanOrEqual(140_000);
    }
  });

  test("03: something typed in home's search, the title and its words step aside; cleared, they come back (both languages)", async ({ browser, request }) => {
    const { slug } = await shopOnly(request);
    await storeOf(request, slug);
    for (const en of [false, true]) {
      const page = await phone(browser, en ? { locale: "en-CA" } : {});
      if (en) await page.addInitScript(() => localStorage.setItem("tuan.lang", "en"));
      await page.goto("/tuan/");
      const title = page.locator(".home-hero h1");
      await expect(title).toBeVisible();
      // (its one line under the name, T113, stays through it all)
      await expect(page.locator(".home-wish")).toHaveText(en ? "Free, and here to help you build your dream." : "希望这个免费的小平台，能帮你筑梦。");
      await expect(page.locator(".home-hero p:not(.home-wish)")).toBeVisible();
      const box = page.locator('input[name="q"]');
      await box.fill(en ? "rice" : "大米");
      await expect(page.locator(".home-hero p:not(.home-wish)")).toHaveCount(0);
      // (the title is still there for a screen reader)
      await expect(title).toHaveClass(/hidden-words/);
      await expect(page.locator(".home-wish")).toBeVisible();
      await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
      await expect(box).toBeFocused();
      await box.fill("");
      await expect(page.locator(".home-hero p:not(.home-wish)")).toBeVisible();
      await expect(title).not.toHaveClass(/hidden-words/);
      await page.close();
    }
  });
});
