import { expect, test, type APIRequestContext } from "@playwright/test";
import type { BookingPage } from "../../src/api.ts";
import { vancouverDay } from "../../src/engine/time.ts";
import { SESSION } from "../accounts.ts";
import { as, fits, phone, putAway, word } from "./help.ts";

test.afterEach(putAway);

// Who's been before (T92): the desk sees how often someone came, and that they once booked and didn't; and a shop may
// want to be asked about those before it's theirs. Open around the clock here, so the tests don't mind the hour.
// Made-up people only.

/** (bookings are counted by network, so many a day: these come from one of their own) */
const NET = { "cf-connecting-ip": "198.51.100.85" };
const HALL = {
  on: true,
  unit: "table",
  shared: 0,
  kinds: [{ id: "pool", name: "中式八球", note: "", count: 6, price: 1800, seats: 6, minutes: null }],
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
  address: "",
  note: "",
};
const key = () => `${word()}${word()}${word()}`;
async function hall(request: APIRequestContext): Promise<string> {
  const slug = `past-${word()}`;
  const made = await request.post("/tuan/api/admin/shops", { headers: as(SESSION.owner), data: { slug, name: "八号台球（测试）", kind: "play", contact: "微信 hall-test", members: ["leader@example.com"] } });
  expect(made.status(), await made.text()).toBe(200);
  const saved = await request.post(`/tuan/api/my/shops/${slug}/booking`, { headers: as(SESSION.leader), data: HALL });
  expect(saved.status(), await saved.text()).toBe(200);
  return slug;
}
/** Booked on the site, so many half hours from now. */
async function book(request: APIRequestContext, slug: string, name: string, number: string, later: number): Promise<BookingPage["booking"]> {
  const at = (Math.ceil((Date.now() + 5 * 60_000) / 1_800_000) + later) * 1_800_000;
  const sent = await request.post(`/tuan/api/shops/${slug}/bookings`, { headers: NET, data: { key: key(), kind: "pool", at, minutes: 60, people: 2, name, phone: number } });
  expect(sent.status(), await sent.text()).toBe(201);
  return ((await sent.json()) as BookingPage).booking;
}
const act = async (request: APIRequestContext, code: string, move: string) => expect((await request.post(`/tuan/api/my/bookings/${code}`, { headers: as(SESSION.leader), data: { do: move } })).ok()).toBe(true);

test("the desk is told who's been before and who once didn't come; asked to be asked about those, it is", async ({ browser, request }) => {
  const slug = await hall(request);
  const page = await phone(browser, { session: SESSION.leader });
  await page.goto(`/tuan/my/s/${slug}/booking`);
  const asks = page.getByLabel("有人在网上约");
  await expect(asks).toHaveValue("0");
  await expect(page.getByText("不用等你点")).toBeVisible();
  await asks.selectOption({ label: "放过鸽子的，先问我" });
  await expect(page.getByText("下次要你点「接受」才算约好")).toBeVisible();
  await fits(page, "the settings, asked about some");
  await page.getByRole("button", { name: "保存" }).click();
  await expect(page.locator(".toast")).toBeVisible();

  // one comes twice; the other books and doesn't come
  for (const later of [0, 2]) {
    const { code } = await book(request, slug, "林小姐", "604 555 0141", later);
    await act(request, code, "here");
    await act(request, code, "done");
  }
  const missed = await book(request, slug, "周先生", "604 555 0142", 0);
  await act(request, missed.code, "noshow");
  const hers = await book(request, slug, "林小姐", "604 555 0141", 1);
  expect(hers.status).toBe("confirmed");
  expect((await book(request, slug, "周先生", "604 555 0142", 1)).status).toBe("new");

  await page.goto(`/tuan/my/s/${slug}/bookings`);
  const minding = page.getByRole("region", { name: "要留意" });
  const his = minding.locator("li", { hasText: "周先生" });
  await expect(his).toContainText("放过 1 次鸽子");
  await expect(his.getByRole("button", { name: "接受" })).toBeVisible();
  await fits(page, "the desk, asked about someone who didn't come");
  await his.locator(".minding-what").click();
  const sheet = page.getByRole("dialog", { name: "周先生" });
  await expect(sheet.locator(".who-past")).toHaveText("放过 1 次鸽子");
  await fits(page, "their booking");
  await page.keyboard.press("Escape");
  await expect(sheet).toHaveCount(0);
  await page.getByRole("button", { name: "名单" }).click();
  // (a list is a day's: late in the evening hers is tomorrow's)
  if (vancouverDay(hers.at) !== vancouverDay(Date.now())) await page.locator(".slot-day", { hasText: "明天" }).click();
  // (hers to come; the two she's been to are folded under what's over)
  await page.locator(".board-row", { hasText: "林小姐" }).first().click();
  await expect(page.getByRole("dialog", { name: "林小姐" }).locator(".who-past")).toContainText("来过 2 次 · 上次");
});
