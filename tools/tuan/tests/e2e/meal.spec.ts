import { expect, test, type Page } from "@playwright/test";
import type { MyOfferDoc, OrderPage } from "../../src/api";
import { SESSION } from "../accounts.ts";
import { JPEG_BASE64 } from "../photo.ts";
import { as, fits, offerOf, phone, putAway, shopOnly, start, storeOf, unfold } from "./help.ts";

test.afterEach(putAway);

const field = (page: Page, name: string) => page.locator(`[name="${name}"]`);
const done = (page: Page) => page.locator(".sheet").getByRole("button", { name: "确定" });
const headers = as(SESSION.leader);
/** A save of the whole document, as the editor sends it, with these goods. */
const sent = (doc: MyOfferDoc, items: unknown[]) => ({ title: doc.offer.title, note: doc.offer.note, closesAt: doc.offer.closesAt, opensAt: doc.offer.opensAt, roster: doc.offer.roster, slots: doc.offer.slots, points: doc.points, rules: doc.rules, deals: doc.deals, items, revision: doc.revision });

// Steve, 2026-12-20: 商家也可以提供套餐.
test.describe("套餐", () => {
  test("a merchant makes one from two goods; buyers see the tag, what's in it and what it saves; the order and 备货单 keep it", async ({ browser, request }) => {
    const { id } = await start(request);
    const merchant = await phone(browser, { session: SESSION.leader });
    await merchant.goto(`/tuan/my/t/${id}/edit`);
    await merchant.getByRole("button", { name: "加商品", exact: true }).click();
    await field(merchant, "item-name").fill("早餐套餐");
    await merchant.locator(".sheet").getByRole("button", { name: "盒", exact: true }).click();
    await field(merchant, "item-price").fill("30");
    await unfold(merchant, "套餐");
    await field(merchant, "item-meal").check();
    // picked from the shop's goods: the words are copied in, the first line first
    await field(merchant, "meal-pick").selectOption("土鸡蛋 30 枚");
    await expect(field(merchant, "meal-name-0")).toHaveValue("土鸡蛋 30 枚");
    await field(merchant, "meal-qty-0").fill("2");
    await field(merchant, "meal-pick").selectOption("黄小米 2lb");
    await expect(field(merchant, "meal-name-1")).toHaveValue("黄小米 2lb");
    // 单买共 $35.80 (2 × $13.50 + $8.80): offered as the 划线价, filled only when asked
    await expect(field(merchant, "item-compare")).toHaveValue("");
    await merchant.getByRole("button", { name: "单买共 $35.80，填为划线价" }).click();
    await expect(field(merchant, "item-compare")).toHaveValue("35.80");
    // a line with no name isn't kept
    await merchant.getByRole("button", { name: "加一样" }).click();
    await done(merchant).click();
    await expect(merchant.locator(".sheet .problem")).toHaveText("套餐里至少写一样，每样都写上名字");
    await merchant.getByRole("button", { name: "去掉 套餐里的第 3 样" }).click();
    await done(merchant).click();
    await expect(merchant.locator(".sheet")).toHaveCount(0);
    await merchant.getByRole("button", { name: "保存" }).click();
    await expect(merchant).toHaveURL(new RegExp(`/tuan/my/t/${id}$`));

    const doc = (await (await request.get(`/tuan/api/my/offers/${id}/doc`, { headers })).json()) as MyOfferDoc;
    const set = doc.items.find((item) => item.name === "早餐套餐")!;
    expect(set.meal).toEqual([{ name: "土鸡蛋 30 枚", qty: 2 }, { name: "黄小米 2lb", qty: 1 }]);
    expect(set.compareAt).toBe(3580);

    // the buyer: its card says it's a 套餐 and what's in it; its page lists each with how many
    const buyer = await phone(browser, { viewport: { width: 320, height: 640 } });
    await buyer.goto(`/tuan/t/${id}`);
    const card = buyer.locator(".item", { hasText: "早餐套餐" });
    await expect(card.locator(".meal-note")).toHaveText("土鸡蛋 30 枚×2 · 黄小米 2lb×1");
    await fits(buyer, "a 套餐 in the group buy at 320 px");
    await buyer.goto(`/tuan/t/${id}/${set.id}`);
    await expect(buyer.getByRole("heading", { name: "套餐内容" })).toBeVisible();
    await expect(buyer.locator(".meal-list li")).toHaveText(["土鸡蛋 30 枚×2", "黄小米 2lb×1"]);

    // ordered, then changed by the merchant: the order keeps what it was ordered with
    // (from a network of its own: the whole run's orders from one network stop at the day's limit)
    const page = await offerOf(request, id);
    const ordered = await request.post(`/tuan/api/offers/${id}/orders`, {
      headers: { "cf-connecting-ip": "198.51.100.69" },
      data: { key: "mealorderkeyabcdefghij", name: "王阿姨", phone: "604-555-0134", how: "pickup", pickupId: page.points[0].id, lines: [{ itemId: set.id, qty: 3000 }] },
    });
    expect(ordered.status(), await ordered.text()).toBe(201);
    const placed = (await ordered.json()) as OrderPage;
    expect(placed.order.lines[0].meal).toEqual([{ name: "土鸡蛋 30 枚", qty: 2 }, { name: "黄小米 2lb", qty: 1 }]);
    const changed = await request.post(`/tuan/api/my/offers/${id}/doc`, { headers, data: sent(doc, doc.items.map((item) => (item.id === set.id ? { ...item, meal: [{ name: "土鸡蛋 30 枚", qty: 1 }] } : item))) });
    expect(changed.ok(), await changed.text()).toBe(true);
    await merchant.goto(`/tuan/my/t/${id}`);
    await merchant.getByRole("button", { name: "更多工具" }).click();
    await merchant.getByRole("button", { name: "备货单" }).click();
    await expect(merchant.locator(".sheet-table tbody tr", { hasText: "早餐套餐" }).locator(".meal-note")).toHaveText("土鸡蛋 30 枚×2 · 黄小米 2lb×1");
    await expect(merchant.locator(".meal-totals h3")).toHaveText("套餐拆开");
    await expect(merchant.locator(".meal-totals li")).toHaveText(["土鸡蛋 30 枚6", "黄小米 2lb3"]);
  });

  test("a weighed good can't be one, and a save that doesn't send them keeps a 套餐's lines", async ({ browser, request }) => {
    const { id } = await start(request);
    const doc = (await (await request.get(`/tuan/api/my/offers/${id}/doc`, { headers })).json()) as MyOfferDoc;
    const save = (items: unknown[]) => request.post(`/tuan/api/my/offers/${id}/doc`, { headers, data: sent(doc, items) });
    const meal = [{ name: "肉包", qty: 4 }];
    const weighedOne = { ...doc.items[0], unit: "lb", step: 500, least: 500, meal };
    expect((await save([weighedOne, ...doc.items.slice(1)])).status()).toBe(400);
    expect((await save([{ ...doc.items[1], meal: [{ name: "", qty: 1 }] }, ...doc.items.slice(2)])).status()).toBe(400);
    expect((await save(doc.items.map((item, at) => (at === 1 ? { ...item, meal } : item)))).ok()).toBe(true);
    const again = (await (await request.get(`/tuan/api/my/offers/${id}/doc`, { headers })).json()) as MyOfferDoc;
    // (an older page: no meal in what it sends)
    const older = again.items.map(({ meal: _meal, ...item }) => item);
    expect((await request.post(`/tuan/api/my/offers/${id}/doc`, { headers, data: sent(again, older) })).ok()).toBe(true);
    expect((await offerOf(request, id)).items[1].meal).toEqual(meal);
    // an empty list makes it a plain good again
    const last = (await (await request.get(`/tuan/api/my/offers/${id}/doc`, { headers })).json()) as MyOfferDoc;
    expect((await request.post(`/tuan/api/my/offers/${id}/doc`, { headers, data: sent(last, last.items.map((item) => ({ ...item, meal: [] }))) })).ok()).toBe(true);
    expect((await offerOf(request, id)).items[1].meal).toBeUndefined();
    const buyer = await phone(browser, { locale: "en-CA" });
    await buyer.goto(`/tuan/t/${id}`);
    await expect(buyer.locator(".meal-note")).toHaveCount(0);
  });

  test("one with no photo has one made of its goods' photos, at a tap (T182)", async ({ browser, request }) => {
    const { id, slug } = await start(request);
    // two of its goods have a photo each (one small picture, twice: a byte after its end makes it another)
    const photos: string[] = [];
    for (const more of [[], [0]]) {
      const buffer = Buffer.concat([Buffer.from(JPEG_BASE64, "base64"), Buffer.from(more)]);
      const file = { name: "a.jpg", mimeType: "image/jpeg", buffer };
      photos.push(((await (await request.post(`/tuan/api/my/shops/${slug}/photos`, { headers, multipart: { large: file, small: file } })).json()) as { id: string }).id);
    }
    expect(new Set(photos).size).toBe(2);
    const doc = (await (await request.get(`/tuan/api/my/offers/${id}/doc`, { headers })).json()) as MyOfferDoc;
    const pictured = doc.items.map((item) => ({ ...item, photo: item.name === "黄小米 2lb" ? photos[0] : item.name === "土鸡蛋 30 枚" ? photos[1] : null }));
    expect((await request.post(`/tuan/api/my/offers/${id}/doc`, { headers, data: sent(doc, pictured) })).ok()).toBe(true);
    const merchant = await phone(browser, { session: SESSION.leader, viewport: { width: 320, height: 700 } });
    await merchant.goto(`/tuan/my/t/${id}/edit`);
    await merchant.getByRole("button", { name: "加商品", exact: true }).click();
    await field(merchant, "item-name").fill("早餐套餐");
    await field(merchant, "item-price").fill("30");
    await unfold(merchant, "套餐");
    await field(merchant, "item-meal").check();
    const make = merchant.getByRole("button", { name: "用里面几样的照片拼一张" });
    await field(merchant, "meal-pick").selectOption("土鸡蛋 30 枚");
    // (one photo is that good's own: nothing to put together yet)
    await expect(make).toHaveCount(0);
    await field(merchant, "meal-pick").selectOption("黄小米 2lb");
    await make.click();
    await expect(merchant.locator(".meal-photo")).toContainText("拼好了，这就是套餐的照片");
    await expect(make).toHaveCount(0);
    await fits(merchant, "a 套餐's photo, made");
    await done(merchant).click();
    await merchant.getByRole("button", { name: "保存" }).click();
    await expect(merchant).toHaveURL(new RegExp(`/tuan/my/t/${id}$`));
    const { items } = (await (await request.get(`/tuan/api/my/offers/${id}/doc`, { headers })).json()) as MyOfferDoc;
    const made = items.find((item) => item.name === "早餐套餐")!.photo!;
    expect(photos).not.toContain(made);
    // a square picture of its own
    const size = await merchant.evaluate(async (src) => {
      const image = new Image();
      image.src = src;
      await image.decode();
      return [image.naturalWidth, image.naturalHeight];
    }, `/tuan/img/${made}`);
    expect(size).toEqual([1200, 1200]);
  });

  test("on a shop's own goods, its tile says 套餐 and what's in it, on one line at 320 px", async ({ browser, request }) => {
    const { slug } = await shopOnly(request);
    const id = await storeOf(request, slug);
    const doc = (await (await request.get(`/tuan/api/my/offers/${id}/doc`, { headers })).json()) as MyOfferDoc;
    const meal = [{ name: "手工猪肉白菜水饺（冷冻装）", qty: 2 }, { name: "冬瓜薏米排骨汤", qty: 1 }, { name: "腊味糯米鸡", qty: 4 }];
    const saved = await request.post(`/tuan/api/my/offers/${id}/doc`, { headers, data: sent(doc, doc.items.map((item, at) => (at === 0 ? { ...item, meal } : item))) });
    expect(saved.ok(), await saved.text()).toBe(true);
    const buyer = await phone(browser, { viewport: { width: 320, height: 640 } });
    await buyer.goto(`/tuan/s/${slug}`);
    const tile = buyer.locator(".good-cell", { hasText: doc.items[0].name });
    await expect(tile.locator(".meal-tag")).toHaveText("套餐");
    await expect(tile.locator(".good-meal")).toContainText("手工猪肉白菜水饺（冷冻装）×2 · 冬瓜薏米排骨汤×1");
    const box = (await tile.locator(".good-meal").boundingBox())!;
    expect(box.height).toBeLessThan(24);
    await fits(buyer, "a 套餐's tile at 320 px");
  });
});

