// 隔夜 (T209): a page left open (a tablet on the counter, a tab on a phone) and looked at again the next day is that day's:
// the tables as they stand, a day that can be booked, no day picked that has filled up meanwhile. The night itself is
// stood in for: the phone's clock and the server's answers are a day further on. Made-up shops only.
import { expect, test, type APIRequestContext, type Page } from "@playwright/test";
import type { BoardPage, BookPage, CustomOffer } from "../../src/api.ts";
import { SESSION } from "../accounts.ts";
import { as, DAY, phone, putAway, whole, word } from "./help.ts";

test.afterEach(putAway);

const next = (day: string) => new Date(Date.parse(`${day}T12:00:00Z`) + DAY).toISOString().slice(0, 10);
/** The next morning: the phone taken up again, its clock a day further on. */
const morning = (page: Page) =>
  page.evaluate((night) => {
    const now = Date.now;
    Date.now = () => now() + night;
    document.dispatchEvent(new Event("visibilitychange"));
  }, DAY);

async function shop(request: APIRequestContext, kind: string, name: string): Promise<string> {
  const slug = `night-${word()}`;
  const made = await request.post("/tuan/api/admin/shops", { headers: as(SESSION.owner), data: { slug, name, kind, contact: "微信 night-test", members: ["leader@example.com"] } });
  expect(made.status(), await made.text()).toBe(200);
  return slug;
}
async function hall(request: APIRequestContext): Promise<string> {
  const slug = await shop(request, "play", "通宵台球（测试）");
  const plan = { on: true, unit: "table", shared: 0, kinds: [{ id: "pool", name: "中式八球", note: "", count: 3, price: 1800, seats: 6, minutes: null }], week: Array.from({ length: 7 }, () => ({ from: 0, to: 1440 })), shut: [], step: 30, least: 60, most: 240, lead: 0, ahead: 14, hold: 15, gap: 0, ask: false, live: true, address: "", note: "" };
  const saved = await request.post(`/tuan/api/my/shops/${slug}/booking`, { headers: as(SESSION.leader), data: plan });
  expect(saved.ok(), await saved.text()).toBe(true);
  return slug;
}

test("the board left open overnight: in the morning its tables, not yesterday's list", async ({ browser, request }) => {
  const slug = await hall(request);
  const page = await phone(browser, { session: SESSION.leader });
  let later = false;
  const its = (url: URL) => url.pathname === `/tuan/api/my/shops/${slug}/bookings`;
  await page.route(its, async (route) => {
    const got = (await (await whole(route)).json()) as BoardPage;
    await route.fulfill({ json: later ? { ...got, now: got.now + DAY, day: next(got.day), days: got.days.map((one) => ({ ...one, day: next(one.day) })) } : got });
  });
  await page.goto(`/tuan/my/s/${slug}/bookings`);
  await expect(page.locator(".board-tile")).toHaveCount(3);
  later = true;
  await Promise.all([page.waitForResponse((res) => its(new URL(res.url()))), morning(page)]);
  await page.waitForTimeout(400);
  await expect(page.getByRole("button", { name: "现在", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(".board-tile")).toHaveCount(3);
});

test("the page people book on, left open overnight: a day that can be booked is picked, with its times", async ({ browser, request }) => {
  const slug = await hall(request);
  const page = await phone(browser);
  let later = false;
  const its = (url: URL) => url.pathname === `/tuan/api/shops/${slug}/booking`;
  await page.route(its, async (route) => {
    const got = (await (await whole(route)).json()) as BookPage;
    await route.fulfill({ json: later ? { ...got, now: got.now + DAY } : got });
  });
  await page.goto(`/tuan/s/${slug}/book`);
  const picked = page.locator('.slot-day[aria-pressed="true"]');
  await expect(picked).toHaveCount(1);
  later = true;
  await Promise.all([page.waitForResponse((res) => its(new URL(res.url()))), morning(page)]);
  await page.waitForTimeout(400);
  await expect(picked).toHaveCount(1);
  await expect(page.locator(".book-times .slot").first()).toBeVisible();
});

test("a cake's day, picked and then taken by somebody else: read again, it isn't picked any more", async ({ browser, request }) => {
  const slug = await shop(request, "bakery", "通宵烘焙（测试）");
  const plan = { on: true, kinds: [{ id: "cake", name: "定制蛋糕", note: "", from: 6800, photos: [], asks: [] }], lead: 1, ahead: 30, week: Array.from({ length: 7 }, () => true), shut: [], most: 0, deposit: 0, pickup: true, delivery: false, address: "", note: "" };
  const saved = await request.post(`/tuan/api/my/shops/${slug}/custom`, { headers: as(SESSION.leader), data: plan });
  expect(saved.ok(), await saved.text()).toBe(true);
  const page = await phone(browser);
  let taken = false;
  const its = (url: URL) => url.pathname === `/tuan/api/shops/${slug}/custom`;
  await page.route(its, async (route) => {
    const got = (await (await whole(route)).json()) as CustomOffer;
    await route.fulfill({ json: taken ? { ...got, days: got.days.map((one) => ({ ...one, state: "full" })) } : got });
  });
  await page.goto(`/tuan/s/${slug}/custom`);
  await page.locator('.cal-day[data-state="open"]').first().click();
  const picked = page.locator('.cal-day[aria-pressed="true"]');
  await expect(picked).toHaveCount(1);
  await expect(page.locator(".dock-when span")).toHaveCount(1);
  taken = true;
  await Promise.all([page.waitForResponse((res) => its(new URL(res.url()))), morning(page)]);
  await expect(picked).toHaveCount(0);
  await expect(page.locator(".dock-when span")).toHaveCount(0);
});
