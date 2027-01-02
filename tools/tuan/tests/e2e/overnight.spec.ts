// 隔夜 (T209): a page left open (a tablet on the counter, a tab on a phone) and looked at again the next day is that day's:
// the tables as they stand, a day that can be booked, no day picked that has filled up meanwhile. The night itself is
// stood in for: the phone's clock and the server's answers are a day further on. Made-up shops only.
import { expect, test, type APIRequestContext, type Page } from "@playwright/test";
import type { BoardPage, BookPage, CustomOffer } from "../../src/api.ts";
import { vancouverDay } from "../../src/engine/time.ts";
import { SESSION } from "../accounts.ts";
import { as, DAY, phone, putAway, shopOf, whole, word } from "./help.ts";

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
    // (nine in the morning there, whenever this runs: at eleven at night a day's times are over)
    const nine = Date.parse(`${next(vancouverDay(got.now))}T09:00:00-07:00`);
    await route.fulfill({ json: later ? { ...got, now: nine } : got });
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

test("a phone whose own clock is wrong (set by hand to the hour here, its time zone left at home's) says the days as they are: a shop's, home's, a merchant's", async ({ browser, request }) => {
  const { slug } = await shopOf(request, "kitchen", ["冬瓜排骨汤", "腊味糯米鸡", "梅菜扣肉"], { 0: { days: [2, 4] }, 1: { days: [0, 6] } }, { slots: { days: [0, 1, 2, 3, 4, 5, 6], from: 0, to: 1440, length: 60, cap: 0, lead: 0, ahead: 8 } });
  const tables = await hall(request);
  const read = async (wrong: number) => {
    const said: string[][] = [];
    for (const [path, days, session] of [
      [`/tuan/s/${slug}`, '[role="group"][aria-label="哪天要"] button', undefined],
      ["/tuan/", ".when button", undefined],
      [`/tuan/my/s/${tables}/booking`, "option", SESSION.leader],
    ] as const) {
      const page = await phone(browser, { session });
      if (wrong)
        await page.addInitScript((by) => {
          const Right = Date;
          window.Date = class extends Right {
            constructor(...at: [number]) {
              super(...(at.length ? at : ([Right.now() + by] as [number])));
            }
            static now = () => Right.now() + by;
          } as DateConstructor;
        }, wrong);
      // (Cloudflare writes the time over every answer; the server here doesn't)
      await page.route("**/tuan/api/**", async (route) => {
        const got = await route.fetch();
        await route.fulfill({ response: got, headers: { ...got.headers(), date: new Date().toUTCString() } });
      });
      await page.goto(path);
      await expect(page.locator("h1").first()).toBeVisible();
      await expect(page.locator(days).first()).toBeAttached();
      await page.waitForTimeout(300);
      said.push(await page.locator(days).allTextContents());
    }
    return said;
  };
  const right = await read(0);
  expect(right[0].length).toBeGreaterThan(3);
  expect(right[1].length).toBeGreaterThan(3);
  expect(right[2].join()).toContain("今天");
  expect(await read(-16 * 3_600_000)).toEqual(right);
  expect(await read(9 * 3_600_000)).toEqual(right);
});
