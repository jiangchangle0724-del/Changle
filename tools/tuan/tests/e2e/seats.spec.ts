import { expect, test, type APIRequestContext, type Page } from "@playwright/test";
import type { BookingPage, BookPage } from "../../src/api.ts";
import { momentOf } from "../../src/engine/booking.ts";
import { dayAfter, vancouverDay } from "../../src/engine/time.ts";
import { SESSION } from "../accounts.ts";
import { as, fits, phone, putAway, word } from "./help.ts";

test.afterEach(putAway);

// 有位告诉我 (T128): a time that's full, tapped: what's free near it, and a bell. 我的 says how it stands, and once somebody
// calls off, it's a tap from being booked. Who's told, and when: tests/seats.test.ts. Made-up people only.

const NET = { "cf-connecting-ip": "198.51.100.95" };
const TOMORROW = () => dayAfter(vancouverDay(Date.now()), 1);
const at = (hour: number, day = TOMORROW()) => momentOf(day, hour * 60);

/** A hall with three pool tables and one for snooker, open around the clock so the tests don't mind the hour. */
async function hall(request: APIRequestContext, demo = false): Promise<string> {
  const slug = `seat-${word()}`;
  const made = await request.post("/tuan/api/admin/shops", { headers: as(SESSION.owner), data: { slug, demo, name: "八号台球（测试）", kind: "play", contact: "微信 hall-test", members: ["leader@example.com"] } });
  expect(made.status(), await made.text()).toBe(200);
  const plan = {
    on: true, unit: "table", shared: 0, week: Array.from({ length: 7 }, () => ({ from: 0, to: 1440 })), shut: [], step: 30, least: 60, most: 240, lead: 0, ahead: 14, hold: 15, gap: 0, ask: false, live: true, address: "", note: "",
    kinds: [
      { id: "pool", name: "中式八球", note: "", count: 3, price: 1800, seats: 6, minutes: null },
      { id: "snooker", name: "斯诺克", note: "", count: 1, price: 2500, seats: 4, minutes: null },
    ],
  };
  const saved = await request.post(`/tuan/api/my/shops/${slug}/booking`, { headers: as(SESSION.leader), data: plan });
  expect(saved.status(), await saved.text()).toBe(200);
  return slug;
}
let people = 100;
async function book(request: APIRequestContext, slug: string, hour: number, minutes = 120): Promise<{ code: string; tail: string }> {
  const sent = await request.post(`/tuan/api/shops/${slug}/bookings`, { headers: NET, data: { key: `${word()}${word()}${word()}`, kind: "snooker", at: at(hour), minutes, people: 2, name: "王小明", phone: `604555${String(++people).padStart(4, "0")}` } });
  expect(sent.status(), await sent.text()).toBe(201);
  return ((await sent.json()) as BookingPage).booking;
}
const drop = async (request: APIRequestContext, { code, tail }: { code: string; tail: string }) => expect((await request.post(`/tuan/api/bookings/${code}`, { headers: { ...NET, "x-tail": tail }, data: { do: "cancel" } })).ok()).toBe(true);
const slot = (page: Page, time: string) => page.locator(".book-times > .slot", { hasText: time });
const kept = (page: Page) => page.evaluate(() => (JSON.parse(localStorage.getItem("tuan.seats") ?? "[]") as unknown[]).length);

test("a full time says what's free near it, and waits; 我的 says when it's free, a tap from booked", async ({ browser, request }) => {
  const slug = await hall(request);
  const theirs = await book(request, slug, 19);
  const page = await phone(browser, { viewport: { width: 390, height: 844 }, extraHTTPHeaders: NET });
  await page.goto(`/tuan/s/${slug}/book?kind=snooker&at=${at(12)}`);
  await expect(slot(page, "12:00")).toHaveAttribute("aria-pressed", "true");
  const seven = slot(page, "19:00");
  await expect(seven).toContainText("满");
  await seven.click();
  // the card is right under its row, and nothing is picked any more
  const card = page.getByRole("group", { name: "19:00 满了" });
  await expect(card).toBeVisible();
  await expect(slot(page, "12:00")).toHaveAttribute("aria-pressed", "false");
  const [under, over, next] = await Promise.all([card.boundingBox(), seven.boundingBox(), slot(page, "20:00").boundingBox()]);
  expect(under!.y).toBeGreaterThan(over!.y + over!.height - 1);
  expect(next!.y).toBeGreaterThan(under!.y);
  // the nearest free, and the other tables at that time
  await expect(card.locator(".slot")).toHaveText(["17:00", "21:00", "中式八球"]);
  await fits(page, "a full time");

  await card.getByRole("button", { name: "有位告诉我" }).click();
  await expect(card.getByRole("button", { name: "记下了，有位告诉你" })).toHaveAttribute("aria-pressed", "true");
  await expect(seven).toHaveAccessibleName("19:00 记下了，有位告诉你");
  expect(await kept(page)).toBe(1);
  // the hall sees how many, not who
  const board = await phone(browser, { session: SESSION.leader });
  await board.goto(`/tuan/my/s/${slug}/bookings?day=${TOMORROW()}`);
  await expect(board.locator(".board-seats")).toHaveText(/1 人在等空位\s*19:00 斯诺克/);

  // 我的: still full; then somebody calls off
  await page.goto("/tuan/me");
  const mine = page.locator("section[aria-labelledby='my-seats']");
  await expect(mine.locator(".mine-ticket")).toContainText("还满着");
  await expect(mine.locator(".mine-ticket")).toContainText("19:00–21:00 · 斯诺克");
  await drop(request, theirs);
  await page.reload();
  await expect(mine.locator(".mine-ticket")).toContainText("有位了，去约");
  await mine.locator(".mine-ticket").click();
  await expect(seven).toHaveAttribute("aria-pressed", "true");
  await page.fill('input[name="name"]', "陈小姐");
  await page.fill('input[name="phone"]', "604 555 0166");
  await page.locator(".dock .btn-primary").click();
  await expect(page).toHaveURL(/\/tuan\/b\/[2-9A-HJKMNP-Z]{6}$/);
  // booked: nothing to wait for any more
  expect(await kept(page)).toBe(0);
  await board.reload();
  await expect(board.locator(".board-view")).toBeVisible();
  await expect(board.locator(".board-seats")).toHaveCount(0);
});

test("a time freed while it's looked at is picked; taken again, it says so and still waits; a full day can be waited for", async ({ browser, request }) => {
  const slug = await hall(request);
  const theirs = await book(request, slug, 19);
  const page = await phone(browser, { viewport: { width: 320, height: 700 }, locale: "en-CA", extraHTTPHeaders: NET });
  const link = `/tuan/s/${slug}/book?kind=snooker&day=${TOMORROW()}&long=120&at=${at(19)}`;
  // (a notification's link, and somebody was faster)
  await page.goto(link);
  const card = page.getByRole("group", { name: "19:00 is full" });
  await expect(card).toBeVisible();
  await fits(page, "a full time, in English");
  await card.getByRole("button", { name: "Tell me if it opens up" }).click();
  await expect(card.getByRole("button", { name: "Noted: we'll tell you" })).toBeVisible();
  await page.reload();
  await expect(page.locator(".toast")).toContainText("19:00 was taken again");
  // a shorter stay fits before somebody who comes at eight
  await drop(request, theirs);
  const later = await book(request, slug, 20);
  await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  await expect(card.locator(".slot", { hasText: "1 hour only" })).toBeVisible();
  // …and then the whole of it is free
  await drop(request, later);
  await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  await expect(slot(page, "19:00")).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(".toast")).toContainText("19:00 just opened up");
  await expect(card).toHaveCount(0);

  // the day after, all of it taken
  const day = dayAfter(TOMORROW(), 1);
  for (let hour = 24; hour < 48; hour += 4) await book(request, slug, hour, 240);
  const { now } = (await (await request.get(`/tuan/api/shops/${slug}/booking`)).json()) as BookPage;
  expect(vancouverDay(now)).toBe(vancouverDay(Date.now()));
  await page.goto(`/tuan/s/${slug}/book?kind=snooker&day=${day}&long=240`);
  await expect(page.locator(".book-none")).toContainText("This day is full.");
  await page.getByRole("button", { name: "Tell me if a spot opens up" }).click();
  await expect(page.getByRole("button", { name: "Noted: we'll tell you" })).toBeVisible();
  await page.goto("/tuan/me");
  const mine = page.locator("section[aria-labelledby='my-seats']");
  await expect(mine.locator(".mine-ticket")).toHaveCount(2);
  await expect(mine).toContainText("Any time");
  await fits(page, "waiting for a spot, on Me");
  await mine.getByRole("button", { name: "Stop waiting" }).last().click();
  await expect(mine.locator(".mine-ticket")).toHaveCount(1);
  expect(await kept(page)).toBe(1);
});

test("an example hall only shows it: nothing is kept", async ({ browser, request }) => {
  const slug = await hall(request, true);
  const page = await phone(browser, { extraHTTPHeaders: NET });
  await page.goto(`/tuan/s/${slug}/book?kind=snooker`);
  // (its made-up evenings: the first of the days with a full time in it)
  const full = page.locator(".book-slot[data-full]").first();
  for (const day of await page.locator(".slot-day:not(:disabled)").all()) {
    if (await full.count()) break;
    await day.click();
  }
  await full.click();
  await page.locator(".book-full").getByRole("button", { name: "有位告诉我" }).click();
  await expect(page.locator(".toast")).toHaveText("示例店只是演示，不会真的通知你。");
  expect(await kept(page)).toBe(0);
});
