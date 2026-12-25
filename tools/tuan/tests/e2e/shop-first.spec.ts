import { expect, test, type APIRequestContext, type APIResponse } from "@playwright/test";
import type { MyOfferDoc } from "../../src/api.ts";
import type { CustomPlan } from "../../src/engine/custom.ts";
import { SESSION } from "../accounts.ts";
import { offerDoc } from "../sample.ts";
import { as, DAY, fits, phone, putAway, shopOnly, still, storeOf, word } from "./help.ts";

test.afterEach(putAway);

// T140: a shop's page says what it sells on the first screen, however much else it has to say (a notice, its permit,
// 定制, when and where, a coupon).
const headers = as(SESSION.leader);
async function full(request: APIRequestContext): Promise<string> {
  const slug = `full-${word()}`;
  const ok = async (res: APIResponse) => {
    expect(res.ok(), await res.text()).toBe(true);
    return res;
  };
  await ok(await request.post("/tuan/api/admin/shops", { headers: as(SESSION.owner), data: { slug, name: "云朵烘焙（测试）", kind: "bakery", about: "一间小小的烘焙房。", contact: "微信 cloud-test", pay: "e-Transfer: pay@example.com", members: ["leader@example.com"] } }));
  await ok(await request.post(`/tuan/api/my/shops/${slug}`, { headers, data: { name: "云朵烘焙（测试）", kind: "bakery", tagline: "当天烤的面包和蛋糕", permits: ["health"], permit: "VCH 24680", vouch: true, notice: { text: "新品抹茶红豆麻薯包，每人限 4 个；节日蛋糕请提前三天预订。", until: null } } }));
  const cakes: CustomPlan = {
    on: true,
    kinds: [
      { id: "cake", name: "定制蛋糕", note: "", from: 6800, photos: [], asks: [] },
      { id: "cookie", name: "定制饼干", note: "", from: null, photos: [], asks: [] },
    ],
    lead: 3, ahead: 60, week: Array.from({ length: 7 }, () => true), shut: [], most: 0, deposit: 50, pickup: true, delivery: false, address: "", note: "",
  };
  await ok(await request.post(`/tuan/api/my/shops/${slug}/custom`, { headers, data: cakes }));
  const store = await storeOf(request, slug);
  const { offer } = (await (await request.get(`/tuan/api/my/offers/${store}/doc`, { headers })).json()) as MyOfferDoc;
  await ok(await request.post(`/tuan/api/my/offers/${store}/doc`, { headers, data: { ...offerDoc(Date.now() + DAY), title: offer.title, open: true, deals: [{ kind: "code", code: "CLOUD3", off: 300, percent: 0, min: 3000, uses: null, once: false, shown: true }] } }));
  return slug;
}

for (const [lang, width, most] of [["zh", 390, 640], ["en", 390, 660], ["zh", 320, 680]] as const)
  test(`the first of a shop's goods is on the first screen, whatever stands over it (${lang}, ${width} px)`, async ({ browser, request }) => {
    const slug = await full(request);
    const page = await phone(browser, { viewport: { width, height: 844 }, locale: lang === "zh" ? "zh-CN" : "en-CA" });
    await page.addInitScript((to) => localStorage.setItem("tuan.lang", to), lang);
    await page.goto(`/tuan/s/${slug}`);
    const good = page.locator(".good-cell").first();
    await expect(good).toBeVisible();
    await still(page);
    const top = (await good.boundingBox())!.y;
    expect(top).toBeLessThan(most);
    // everything it has to say is still over it: the notice, what vouches for it, 定制, the slip, the coupon
    for (const one of [".announce", ".shop-chips", ".shop-chip-made", ".slip", ".coupon"]) {
      const box = (await page.locator(one).first().boundingBox())!;
      expect(box.y + box.height, one).toBeLessThan(top);
    }
    await fits(page, "a shop with everything to say");
  });

test("定制 beside goods: a pill on the first screen and a door after the first of them, both to the page to ask on", async ({ browser, request }) => {
  const slug = await full(request);
  const page = await phone(browser, { viewport: { width: 390, height: 844 } });
  await page.goto(`/tuan/s/${slug}`);
  const pill = page.locator(".shop-chip-made");
  await expect(pill).toHaveText("定制 $68 起");
  await expect(page.locator(".shop-chips li").first().locator(".shop-chip-made")).toHaveCount(1);
  // (the door stands between its first shelf and its second)
  const [first, door, second] = await Promise.all([page.locator(".shelf").nth(0).boundingBox(), page.locator(".made-door").boundingBox(), page.locator(".shelf").nth(1).boundingBox()]);
  expect(first!.y + first!.height).toBeLessThanOrEqual(door!.y);
  expect(door!.y + door!.height).toBeLessThanOrEqual(second!.y);
  await pill.click();
  await expect(page).toHaveURL(`/tuan/s/${slug}/custom`);
  await page.goBack();
  await page.locator(".made-door").click();
  await expect(page).toHaveURL(`/tuan/s/${slug}/custom`);
});

// 哪天要 (T159): a menu in parts with goods that aren't had every day: the days are the first button of the row of its parts,
// which stays at the top, and behind it is what each day alone has.
test("a menu in parts, and days: one row for both, a day picked in its sheet, and the row stays in reach", async ({ browser, request }) => {
  const [SOUP, RICE] = ["冬瓜排骨汤", "腊味糯米鸡"];
  const slug = `parts-${word()}`;
  const ok = async (res: APIResponse) => {
    expect(res.ok(), await res.text()).toBe(true);
    return res;
  };
  await ok(await request.post("/tuan/api/admin/shops", { headers: as(SESSION.owner), data: { slug, name: "阿婆家（测试）", kind: "kitchen", about: "", contact: "微信 apo-test", pay: "现金", members: ["leader@example.com"] } }));
  const store = await storeOf(request, slug);
  const { offer } = (await (await request.get(`/tuan/api/my/offers/${store}/doc`, { headers })).json()) as MyOfferDoc;
  const doc = offerDoc(Date.now() + DAY);
  const [one] = doc.items;
  const items = [
    { ...one, name: SOUP, section: "汤", days: [2, 4] },
    { ...one, name: RICE, section: "点心", days: [0, 6] },
    ...["梅菜扣肉", "红烧狮子头", "手工水饺", "葱油饼", "卤牛肉"].map((name, at) => ({ ...one, name, section: at < 3 ? "招牌" : "小菜" })),
  ];
  await ok(await request.post(`/tuan/api/my/offers/${store}/doc`, { headers, data: { ...doc, items, slots: { days: [0, 1, 2, 3, 4, 5, 6], from: 0, to: 1440, length: 60, cap: 0, lead: 0, ahead: 8 }, title: offer.title, open: true } }));
  const page = await phone(browser, { viewport: { width: 390, height: 844 } });
  await page.goto(`/tuan/s/${slug}`);
  const row = page.getByRole("navigation", { name: "店里的商品" });
  const pick = row.getByRole("button", { name: "哪天要 任何一天" });
  await expect(pick).toBeVisible();
  await expect(page.getByRole("group", { name: "哪天要" })).toHaveCount(0);
  await expect(row.locator(".tab")).toHaveText(["汤", "点心", "招牌", "小菜"]);
  // (the lit part isn't under it, and the line is under the lit part)
  await still(page);
  const [box, lit, ink] = [(await pick.boundingBox())!, (await row.locator('.tab[aria-current="true"]').boundingBox())!, (await row.locator(".tab-ink").boundingBox())!];
  expect(lit.x).toBeGreaterThanOrEqual(box.x + box.width - 1);
  expect(Math.abs(ink.x - lit.x)).toBeLessThan(2);
  expect(box.height).toBeGreaterThanOrEqual(44);
  await fits(page, "a menu in parts, with days");

  await pick.click();
  const sheet = page.getByRole("dialog", { name: "哪天要" });
  await expect(sheet.locator(".row-btn", { hasText: SOUP }).first()).toContainText(/周二|周四|今天|明天/);
  await expect(sheet.locator(".row-btn", { hasText: RICE }).first()).toContainText(/周六|周日|今天|明天/);
  await expect(sheet).not.toContainText("梅菜扣肉");
  await fits(page, "the days, and what each alone has");
  await sheet.locator(".row-btn", { hasText: SOUP }).first().click();
  await expect(sheet).toHaveCount(0);
  await expect(row.locator('.day-pick[aria-pressed="true"]')).toBeVisible();
  await expect(row.locator(".tab")).toHaveText(["汤", "招牌", "小菜"]);
  await expect(page.locator(".good-cell", { hasText: RICE })).toHaveCount(0);
  // down the page the row is at the top, with the day in it
  await row.locator(".tab", { hasText: "小菜" }).click();
  await expect(row.locator(".tab", { hasText: "小菜" })).toHaveAttribute("aria-current", "true");
  await still(page);
  await expect(row.locator(".day-pick")).toBeInViewport();
  await row.locator(".day-pick").click();
  await sheet.getByRole("button", { name: "任何一天" }).click();
  await expect(row.locator(".tab")).toHaveText(["汤", "点心", "招牌", "小菜"]);
});

test("a long notice shows three lines, and the rest where it's tapped; a short one is just read", async ({ browser, request }) => {
  const { slug } = await shopOnly(request);
  await storeOf(request, slug);
  const hang = async (text: string) => {
    const saved = await request.post(`/tuan/api/my/shops/${slug}`, { headers: as(SESSION.leader), data: { changed: ["notice"], notice: { text, until: null } } });
    expect(saved.ok(), await saved.text()).toBe(true);
  };
  await hang("节日蛋糕请提前三天预订。");
  const page = await phone(browser);
  await page.goto(`/tuan/s/${slug}`);
  await expect(page.locator(".announce")).toHaveText("节日蛋糕请提前三天预订。");
  await expect(page.locator(".announce button")).toHaveCount(0);
  await hang("春节期间二月十六到二十日休息，二十一日恢复接单。年糕和八宝饭最后一批二月十三日截单，十四日在本拿比和列治文两个点取货，送货的朋友请把门禁号写在留言里。冷冻的拿到以后请马上放进冰箱，谢谢大家一年的照顾，祝新年快乐。");
  await page.reload();
  const more = page.getByRole("button", { name: "展开全部" });
  await expect(more).toHaveAttribute("aria-expanded", "false");
  const short = (await page.locator(".announce").boundingBox())!.height;
  // (anywhere on it)
  await page.locator(".announce").click({ position: { x: 60, y: 20 } });
  await expect(page.getByRole("button", { name: "收起" })).toHaveAttribute("aria-expanded", "true");
  await still(page);
  expect((await page.locator(".announce").boundingBox())!.height).toBeGreaterThan(short + 30);
  await fits(page, "a long notice, open");
  await page.getByRole("button", { name: "收起" }).click();
  await expect(more).toBeVisible();
});
