// 改了还没保存 (T98, src/client/ui/Unsaved.tsx): what every settings page of the back office does with a change until
// it's saved: kept on the phone, put back when the page is opened again, dropped with 不要了, and asked about on the way
// to any other page.
import { expect, test, type APIRequestContext, type Page } from "@playwright/test";
import type { BookingPlan } from "../../src/engine/booking.ts";
import type { CustomPlan } from "../../src/engine/custom.ts";
import { SESSION } from "../accounts.ts";
import { as, fits, phone, putAway, start, word } from "./help.ts";

test.afterEach(putAway);

const HALL: BookingPlan = {
  on: true, unit: "table", shared: 0, kinds: [{ id: "pool", name: "中式八球", note: "", count: 4, price: 1800, seats: 6, minutes: null }],
  week: Array.from({ length: 7 }, () => ({ from: 0, to: 1440 })), shut: [], step: 30, least: 60, most: 240, lead: 0, ahead: 14, hold: 15, gap: 0, ask: false, live: true, line: false, address: "1234 Example Rd, Richmond", note: "",
};
const CAKES: CustomPlan = {
  on: true, kinds: [{ id: "cake", name: "定制蛋糕", note: "", from: null, photos: [], asks: [] }], lead: 3, ahead: 60, week: Array.from({ length: 7 }, () => true), shut: [], most: 0, deposit: 50, pickup: true, delivery: false, address: "123 Example St, Burnaby", note: "",
};
/** A shop that takes bookings, has codes on its tables, and makes things to order. */
async function shop(request: APIRequestContext): Promise<string> {
  const slug = `keep-${word()}`;
  const post = async (path: string, session: string, data: unknown) => {
    const res = await request.post(`/tuan/api${path}`, { headers: as(session), data: data as Record<string, unknown> });
    expect(res.status(), await res.text()).toBe(200);
  };
  await post("/admin/shops", SESSION.owner, { slug, name: "样样都有（测试）", kind: "play", contact: "微信 keep-test", pay: "e-Transfer: pay@example.com", tagline: "先看好再来", members: ["leader@example.com"] });
  await post(`/my/shops/${slug}/booking`, SESSION.leader, HALL);
  await post(`/my/shops/${slug}/codes`, SESSION.leader, { on: true, menu: [{ id: "coke", name: "可乐", price: 250 }] });
  await post(`/my/shops/${slug}/custom`, SESSION.leader, CAKES);
  return slug;
}
const bar = (page: Page) => page.locator(".dock");
const asked = (page: Page) => page.getByRole("dialog", { name: "改的还没保存" });
const stillHere = (page: Page) => page.getByText("上次改的还没保存，接着改就行。");

/** Each settings page: its address, a field of it to type in, where its way back leads, and what the shop has there. */
const PAGES = [
  { name: "装修店铺", path: "", field: '[name="tagline"]', open: "#lookWords > summary", back: /\/my\/shop$/, read: async (request: APIRequestContext, slug: string) => (await (await request.get(`/tuan/api/my/shops/${slug}`, { headers: as(SESSION.leader) })).json()).shop.tagline },
  { name: "在线预约设置", path: "/booking", field: '[name="address"]', back: /\/bookings$/, read: async (request: APIRequestContext, slug: string) => (await (await request.get(`/tuan/api/my/shops/${slug}/booking`, { headers: as(SESSION.leader) })).json()).plan.address },
  { name: "定制", path: "/custom", field: '[name="address"]', back: /\/customs$/, read: async (request: APIRequestContext, slug: string) => (await (await request.get(`/tuan/api/my/shops/${slug}/custom`, { headers: as(SESSION.leader) })).json()).plan.address },
] as const;
for (const { name, path, field, back, read, ...rest } of PAGES) {
  test(`${name}: a change stays on the phone until it's saved, can be dropped, and is asked about on the way out`, async ({ browser, request }) => {
    const slug = await shop(request);
    const page = await phone(browser, { session: SESSION.leader });
    const at = page.locator(field);
    const go = async () => {
      await page.goto(`/tuan/my/s/${slug}${path}`);
      if ("open" in rest) await page.locator(rest.open).click();
      await expect(at).toBeVisible();
    };
    await go();
    const [was, now] = [await at.inputValue(), "4321 Another Rd"];
    await expect(bar(page)).toHaveCount(0);
    // (typed and typed back: nothing to save)
    await at.fill(now);
    await expect(bar(page).getByRole("button")).toHaveText(["不要了", "保存"]);
    await fits(page, `${name}, with a change to save`);
    await at.fill(was);
    await expect(bar(page)).toHaveCount(0);
    await at.fill(now);
    await bar(page).getByRole("button", { name: "不要了" }).click();
    await expect(at).toHaveValue(was);
    await expect(bar(page)).toHaveCount(0);
    // closed before it was saved: it's here again
    await at.fill(now);
    await go();
    await expect(stillHere(page)).toBeVisible();
    await expect(at).toHaveValue(now);
    // the way back asks; staying changes nothing, going without it leaves the shop as it was
    await page.locator(".bar a").first().click();
    await expect(asked(page)).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(asked(page)).toHaveCount(0);
    await expect(at).toHaveValue(now);
    await page.locator(".bar a").first().click();
    await asked(page).getByRole("button", { name: "不保存，离开" }).click();
    await expect(page).toHaveURL(back);
    expect(await read(request, slug)).toBe(was);
    await go();
    await expect(at).toHaveValue(was);
    await expect(stillHere(page)).toHaveCount(0);
    // or it's saved on the way, and goes on
    await at.fill(now);
    await page.locator(".bar a").first().click();
    await asked(page).getByRole("button", { name: "保存", exact: true }).click();
    await expect(page).toHaveURL(back);
    expect(await read(request, slug)).toBe(now);
  });
}

test("桌码: the list as it was changed is back, and what's wrong keeps the page when it's saved on the way", async ({ browser, request }) => {
  const slug = await shop(request);
  const page = await phone(browser, { session: SESSION.leader });
  await page.goto(`/tuan/my/s/${slug}/codes`);
  await page.locator(".choice", { hasText: "扫码能用" }).click();
  await expect(bar(page).getByRole("button")).toHaveText(["不要了", "保存"]);
  await page.reload();
  await expect(stillHere(page)).toBeVisible();
  await expect(page.locator('[name="on"]')).not.toBeChecked();
  // (no network: it says so and stays)
  await page.route("**/codes", (route) => (route.request().method() === "POST" ? route.abort() : route.continue()));
  await page.locator(".bar a").first().click();
  await asked(page).getByRole("button", { name: "保存", exact: true }).click();
  await expect(page.getByRole("alert")).toBeVisible();
  await expect(page).toHaveURL(/\/codes$/);
  await expect(bar(page)).toBeVisible();
});

test("装修店铺: changes left over stay where nobody else has changed the same thing since", async ({ browser, request }) => {
  const slug = await shop(request);
  const [page, other] = [await phone(browser, { session: SESSION.leader }), await phone(browser, { session: SESSION.leader })];
  const open = async (one: Page) => {
    await one.goto(`/tuan/my/s/${slug}`);
    await one.locator("#lookWords > summary").click();
  };
  await open(page);
  await page.locator('[name="tagline"]').fill("这句没保存");
  await page.locator('[name="about"]').fill("介绍也没保存");
  await open(other);
  await other.locator('[name="tagline"]').fill("别人改的一句");
  await other.getByRole("button", { name: "保存", exact: true }).click();
  await expect(other.locator(".toast")).toContainText("存好了");
  await open(page);
  await expect(page.locator('[name="tagline"]')).toHaveValue("别人改的一句");
  await expect(page.locator('[name="about"]')).toHaveValue("介绍也没保存");
  await page.getByRole("button", { name: "保存", exact: true }).click();
  await expect(bar(page)).toHaveCount(0);
  const { shop: saved } = await (await request.get(`/tuan/api/my/shops/${slug}`, { headers: as(SESSION.leader) })).json();
  expect([saved.tagline, saved.about]).toEqual(["别人改的一句", "介绍也没保存"]);
  // (a plan is one thing: changed by somebody else since, it's theirs)
  await page.goto(`/tuan/my/s/${slug}/booking`);
  await page.locator('[name="address"]').fill("没保存的地址");
  expect((await request.post(`/tuan/api/my/shops/${slug}/booking`, { headers: as(SESSION.leader), data: { ...HALL, address: "别人改的地址" } })).ok()).toBe(true);
  await page.reload();
  await expect(page.locator('[name="address"]')).toHaveValue("别人改的地址");
  await expect(bar(page)).toHaveCount(0);
});

test("on a computer a tap on one of the places at the side asks too, from a group buy's page and from a shop's settings", async ({ browser, request }) => {
  const { id, slug } = await start(request);
  const page = await phone(browser, { session: SESSION.leader, viewport: { width: 1280, height: 800 }, hasTouch: false });
  const orders = page.locator(".my-rail").getByRole("link", { name: /^订单/ });
  for (const [path, field] of [[`/tuan/my/t/${id}/edit`, '[name="title"]'], [`/tuan/my/s/${slug}`, '[name="shopname"]']]) {
    await page.goto(path);
    if (field.includes("shopname")) await page.locator("#lookWords > summary").click();
    await page.locator(field).fill("改了一半");
    await orders.click();
    await expect(asked(page)).toBeVisible();
    await expect(page).toHaveURL(path);
    await asked(page).getByRole("button", { name: "不保存，离开" }).click();
    await expect(page).toHaveURL(/\/tuan\/my\/orders/);
    // (and the page after that is reached as ever)
    await page.locator(".tabbar").getByRole("link", { name: /^店铺/ }).click();
    await expect(page).toHaveURL(/\/tuan\/my\/shop/);
  }
});
