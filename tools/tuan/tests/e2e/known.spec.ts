// 顾客名单算上预约和定制 (T101; src/client/ui/CustomerNote.tsx, Board.tsx, CustomDesk.tsx, Customers.tsx): whoever booked a table is
// a customer too, what the shop writes about them from their booking is on the board's list, on 顾客名单 and on the next
// booking, and so for a cake made to order. Made-up people only.
import { expect, test, type APIRequestContext } from "@playwright/test";
import { SESSION } from "../accounts.ts";
import { as, fits, phone, putAway, word } from "./help.ts";

test.afterEach(putAway);

const NET = { "cf-connecting-ip": "198.51.100.89" };
const HALL = {
  on: true, unit: "table", shared: 0, kinds: [{ id: "pool", name: "中式八球", note: "", count: 6, price: 1800, seats: 6, minutes: null }],
  week: Array.from({ length: 7 }, () => ({ from: 0, to: 1440 })), shut: [], step: 30, least: 60, most: 240, lead: 0, ahead: 14, hold: 15, gap: 0, ask: false, live: true, line: false, address: "", note: "",
};
const CAKES = {
  on: true, kinds: [{ id: "cake", name: "定制蛋糕", note: "", from: 6800, photos: [], asks: [] }],
  week: Array.from({ length: 7 }, () => true), shut: [], lead: 1, ahead: 60, most: 0, deposit: 0, pickup: true, delivery: false, address: "", note: "",
};
const leader = as(SESSION.leader);
const key = () => `${word()}${word()}${word()}`;
const ok = async (sent: Promise<{ ok(): boolean; text(): Promise<string>; json(): Promise<unknown> }>) => {
  const got = await sent;
  expect(got.ok(), await got.text()).toBe(true);
  return (await got.json()) as Record<string, never>;
};
async function shop(request: APIRequestContext, kind: string, name: string): Promise<string> {
  const slug = `known-${word()}`;
  await ok(request.post("/tuan/api/admin/shops", { headers: as(SESSION.owner), data: { slug, name, kind, contact: "微信 known-test", members: ["leader@example.com"] } }));
  return slug;
}
async function book(request: APIRequestContext, slug: string, hours: number): Promise<number> {
  const at = Math.ceil((Date.now() + 5 * 60_000) / 1_800_000) * 1_800_000 + hours * 3_600_000;
  await ok(request.post(`/tuan/api/shops/${slug}/bookings`, { headers: NET, data: { key: key(), kind: "pool", at, minutes: 60, people: 2, name: "王小明", phone: "604-555-0191" } }));
  return at;
}

test("a booking's sheet takes a note; the board's rows, 顾客名单 and their next booking have it", async ({ browser, request }) => {
  const slug = await shop(request, "play", "八号台球（测试）");
  await ok(request.post(`/tuan/api/my/shops/${slug}/booking`, { headers: leader, data: HALL }));
  const dayOf = (at: number) => new Date(at).toLocaleDateString("en-CA", { timeZone: "America/Vancouver" });
  const first = await book(request, slug, 0);
  const desk = await phone(browser, { session: SESSION.leader });
  // (on its day's list, whatever the minute: over the board only once they're due, and tomorrow's in a day's last half hour)
  await desk.goto(`/tuan/my/s/${slug}/bookings?day=${dayOf(first)}`);
  await desk.getByText("名单", { exact: true }).click();
  await desk.locator(".board-row", { hasText: "王小明" }).click();
  const sheet = desk.getByRole("dialog");
  await expect(sheet.locator(".person")).toContainText("604-555-0191");
  await expect(sheet.locator(".known")).toHaveCount(0);
  await sheet.getByRole("button", { name: "写备注" }).click();
  await expect(sheet).toContainText("604-555-0191");
  await sheet.getByRole("button", { name: "+ 教练" }).click();
  await sheet.locator('[name="note"]').fill("喜欢靠窗那张，自己带球杆");
  await fits(desk, "a note being written from a booking");
  await sheet.getByRole("button", { name: "保存" }).click();
  // back on the booking, with what was written
  await expect(sheet.locator(".known")).toContainText("喜欢靠窗那张，自己带球杆");
  await expect(sheet.locator(".known .cust-tag")).toHaveText("教练");
  await fits(desk, "a booking with a note");
  await desk.keyboard.press("Escape");
  await expect(sheet).toHaveCount(0);
  await expect(desk.locator(".board-row", { hasText: "王小明" }).locator(".cust-tag")).toHaveText("教练");

  // 顾客名单: they're on it, and nobody can be picked (no goods, so no coupon to send)
  await desk.goto(`/tuan/my/shop?shop=${slug}`);
  await expect(desk.getByRole("link", { name: "顾客名单" })).toBeVisible();
  await expect(desk.getByRole("button", { name: "给顾客发券" })).toHaveCount(0);
  await desk.getByRole("link", { name: "顾客名单" }).click();
  const row = desk.locator(".customer");
  await expect(row).toHaveCount(1);
  await expect(row).toContainText("还没来过");
  await expect(row).toContainText("喜欢靠窗那张，自己带球杆");
  await expect(row.getByRole("checkbox")).toHaveCount(0);
  await fits(desk, "顾客名单 of a hall");
  await row.locator(".customer-who").click();
  await desk.locator('[name="note"]').fill("喜欢 3 号台");
  await desk.getByRole("dialog").getByRole("button", { name: "保存" }).click();
  await expect(row).toContainText("喜欢 3 号台");

  // the next time they book, it's there before they are
  const next = await book(request, slug, 24);
  await desk.goto(`/tuan/my/s/${slug}/bookings?day=${dayOf(next)}`);
  await desk.getByText("名单", { exact: true }).click();
  await desk.locator(".board-row", { hasText: "王小明" }).click();
  await expect(sheet.locator(".known")).toContainText("喜欢 3 号台");
});

test("something made to order: the note is on its page and on 顾客名单", async ({ browser, request }) => {
  const slug = await shop(request, "kitchen", "云朵蛋糕（测试）");
  await ok(request.post(`/tuan/api/my/shops/${slug}/custom`, { headers: leader, data: CAKES }));
  const day = new Date(Date.now() + 5 * 86_400_000).toLocaleDateString("en-CA", { timeZone: "America/Vancouver" });
  const { custom } = (await ok(request.post(`/tuan/api/shops/${slug}/customs`, { headers: NET, data: { key: key(), kind: "cake", answers: {}, words: "一只小兔子", day, how: "pickup", name: "王小美", phone: "604-555-0192" } }))) as unknown as { custom: { code: string } };
  const desk = await phone(browser, { session: SESSION.leader });
  await desk.goto(`/tuan/my/s/${slug}/customs/${custom.code}`);
  await desk.getByRole("button", { name: "写备注" }).click();
  const sheet = desk.getByRole("dialog");
  await sheet.locator('[name="tag"]').fill("熟客");
  await sheet.getByRole("button", { name: "加上" }).click();
  await sheet.locator('[name="note"]').fill("女儿属兔");
  await sheet.getByRole("button", { name: "保存" }).click();
  await expect(sheet).toHaveCount(0);
  await expect(desk.locator(".known")).toContainText("女儿属兔");
  await expect(desk.locator(".known .cust-tag")).toHaveText("熟客");
  await fits(desk, "a custom order with a note");
  await desk.goto(`/tuan/my/s/${slug}/customers`);
  await expect(desk.locator(".customer")).toContainText("女儿属兔");
  await expect(desk.locator(".customer")).toContainText("问过定制");
});
