import { expect, test, type APIRequestContext } from "@playwright/test";
import type { BoardMoved, BookingPage } from "../../src/api.ts";
import { SESSION } from "../accounts.ts";
import { as, fits, phone, putAway, word } from "./help.ts";

test.afterEach(putAway);

// 台面 (T86): the back office of a hall that takes bookings and lists no goods. Its home says how its tables stand,
// who comes next and what's left to set up; its sales report is what its tables came to. Open around the clock here,
// so the tests don't mind the hour. Made-up people only.

/** (bookings are counted by network, so many a day: these come from one of their own) */
const NET = { "cf-connecting-ip": "198.51.100.81" };
const HALL = {
  on: true,
  unit: "table",
  shared: 0,
  kinds: [
    { id: "pool", name: "中式八球", note: "", count: 2, price: 1800, seats: 6, minutes: null },
    // (a price for the whole of it: what it came to doesn't mind how fast the test is)
    { id: "party", name: "包场", note: "", count: 1, price: 20000, seats: 20, minutes: 180 },
  ],
  week: Array.from({ length: 7 }, () => ({ from: 0, to: 1440 })),
  shut: [],
  step: 30,
  least: 60,
  most: 240,
  lead: 0,
  ahead: 14,
  hold: 15,
  gap: 0,
  ask: false,
  live: true,
  line: true,
  address: "",
  note: "",
};
const key = () => `${word()}${word()}${word()}`;
async function hall(request: APIRequestContext, more: Record<string, unknown> = {}, demo = false): Promise<string> {
  const slug = `floor-${word()}`;
  const made = await request.post("/tuan/api/admin/shops", { headers: as(SESSION.owner), data: { slug, demo, name: "八号台球（测试）", kind: "play", contact: "微信 hall-test", members: ["leader@example.com"] } });
  expect(made.status(), await made.text()).toBe(200);
  const saved = await request.post(`/tuan/api/my/shops/${slug}/booking`, { headers: as(SESSION.leader), data: { ...HALL, ...more } });
  expect(saved.status(), await saved.text()).toBe(200);
  return slug;
}
/** 开台: one the desk opens now. */
async function open(request: APIRequestContext, slug: string, kind: string, place = 1): Promise<string> {
  const sent = await request.post(`/tuan/api/my/shops/${slug}/bookings`, { headers: as(SESSION.leader), data: { key: key(), kind, place, walkin: true, minutes: 60 } });
  expect(sent.status(), await sent.text()).toBe(201);
  return ((await sent.json()) as BoardMoved).booking.code;
}

test("a hall's home: how its tables stand, what's left to set up, and whoever books next, a tap away", async ({ browser, request }) => {
  const slug = await hall(request);
  const page = await phone(browser, { session: SESSION.leader });
  await page.goto(`/tuan/my?shop=${slug}`);
  const floor = page.locator(".floor");
  await expect(floor).toContainText("现在空 3 张台");
  // the first steps: its bookings are open; a sign for the door brings the first one
  await expect(page.locator(".setup")).toContainText("做好 1/3");
  await fits(page, "a new hall's home");
  await page.getByRole("link", { name: /门口贴一张码/ }).click();
  await expect(page.getByRole("dialog", { name: "门口的预约码" })).toBeVisible();

  await open(request, slug, "pool");
  const at = Math.ceil((Date.now() + 40 * 60_000) / 1_800_000) * 1_800_000;
  const sent = await request.post(`/tuan/api/shops/${slug}/bookings`, { headers: NET, data: { key: key(), kind: "pool", at, minutes: 60, people: 3, name: "王小明", phone: "604-555-0101" } });
  expect(sent.status(), await sent.text()).toBe(201);
  const { booking } = (await sent.json()) as BookingPage;
  await page.goto(`/tuan/my?shop=${slug}`);
  await expect(floor).toContainText("现在空 2 张台");
  await expect(floor.locator(".board-key")).toContainText("用着 1");
  await expect(page.locator(".setup")).toContainText("做好 2/3");
  await fits(page, "a hall's home with someone to come");
  // whoever comes next: their booking, open on the board. (Past midnight it's tomorrow's: not on today's list)
  const next = floor.locator(".floor-one");
  if (await next.count()) {
    await expect(next).toContainText("王小明");
    await expect(next).toContainText("中式八球 · 3 人");
    await next.click();
    await expect(page).toHaveURL(`/tuan/my/s/${slug}/bookings`);
    await expect(page.getByRole("dialog").getByText("王小明").first()).toBeVisible();
    expect(booking.what).toBe("中式八球");
  }

  // its orders are its board: asked for by its address, the orders page says so
  await page.goto(`/tuan/my/orders?shop=${slug}`);
  await expect(page.getByText("这家店只接预约")).toBeVisible();
  await page.getByRole("link", { name: "预约和开台" }).click();
  await expect(page).toHaveURL(`/tuan/my/s/${slug}/bookings`);
});

test("a hall's sales are its tables: today on its home, then by period, by kind, and as a spreadsheet", async ({ browser, request }) => {
  const slug = await hall(request);
  const page = await phone(browser, { session: SESSION.leader });
  // nothing yet: no figures on its home, and a report that says so
  await page.goto(`/tuan/my?shop=${slug}`);
  await expect(page.locator(".floor")).toBeVisible();
  await expect(page.locator(".wb-sales")).toHaveCount(0);
  const code = await open(request, slug, "party");
  const closed = await request.post(`/tuan/api/my/bookings/${code}`, { headers: as(SESSION.leader), data: { do: "done" } });
  expect(closed.status(), await closed.text()).toBe(200);

  await page.reload();
  const today = page.locator(".wb-sales");
  await expect(today).toContainText("今天台面约");
  await expect(today).toContainText("$200.00");
  await expect(today).toContainText("1 台次");
  await today.click();
  await expect(page).toHaveURL(`/tuan/my/s/${slug}/report`);
  await expect(page.locator(".rep-total")).toHaveText("$200.00");
  await expect(page.locator(".rep-goods li")).toHaveText(/包场.*\$200\.00.*1 台次/s);
  await fits(page, "a hall's report");
  await page.getByRole("button", { name: "按天" }).click();
  await expect(page.locator(".rep-caption")).toContainText("$200.00");
  const [file] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "导出每一段的销售" }).click()]);
  // (some browsers write a file's spaces as underscores)
  expect(file.suggestedFilename()).toMatch(/^八号台球（测试）[ _]台面[ _]\d{4}-\d{2}-\d{2}\.csv$/);
});

test("an example hall from inside: a day's bookings, seven days and a year made up, and nothing left to set up", async ({ browser, request }) => {
  const slug = await hall(request, {}, true);
  const page = await phone(browser);
  await page.goto(`/tuan/my?look=${slug}`);
  await expect(page.locator(".floor-now")).toBeVisible();
  await expect(page.locator(".wb-sales")).toContainText("台次");
  await expect(page.locator(".setup")).toHaveCount(0);
  await fits(page, "an example hall's home");
  await page.locator(".wb-sales").click();
  await expect(page.locator(".rep-hours li[data-peak]")).toHaveCount(3);
  // a total of six figures stays on one line of a small phone
  await page.getByRole("button", { name: "按月" }).click();
  await expect(page.locator(".rep-total")).toHaveAttribute("data-long");
  const lines = await page.locator(".rep-total").evaluate((el) => el.getBoundingClientRect().height / parseFloat(getComputedStyle(el).lineHeight));
  expect(Math.round(lines)).toBe(1);
  await fits(page, "an example hall's report");
});
