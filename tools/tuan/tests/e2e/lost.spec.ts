// 没网的时候 (T208): a page whose data can't come says that it's the network and not something else; asked again, or once
// the phone is back on a network, it comes whole: with everything it needs, not only what it asks for first.
import { expect, test } from "@playwright/test";
import type { BookingPage } from "../../src/api.ts";
import { SESSION } from "../accounts.ts";
import { as, order, phone, putAway, start, word } from "./help.ts";

test.afterEach(putAway);

const DOWN = "连不上，看看网络再试一次";

test("an order being changed, its page unable to come: asked again, it comes with what the order holds", async ({ browser, request }) => {
  const { id } = await start(request);
  const { order: placed } = await order(request, id, { name: "王小明", phone: "604-555-0123" }, [["五常", 2000]]);
  const page = await phone(browser);
  await page.addInitScript(([code, offerId]) => localStorage.getItem("tuan.orders") ?? localStorage.setItem("tuan.orders", JSON.stringify([{ code, tail: "0123", offerId, title: "", shop: "", at: Date.now() }])), [placed.code, id]);
  await page.goto(`/tuan/o/${placed.code}`);
  const change = page.getByRole("link", { name: "改订单" });
  await expect(change).toBeVisible();
  const goods = (url: URL) => url.pathname === `/tuan/api/offers/${id}`;
  await page.route(goods, (route) => route.abort());
  await change.click();
  await expect(page.locator(".empty h1")).toHaveText(DOWN);
  await page.unroute(goods);
  await page.getByRole("button", { name: "再试一次" }).click();
  await expect(page.locator(".item", { hasText: "五常大米" }).locator(".stepper")).toContainText("2");
  await expect(page.locator(".dock")).toBeVisible();
});

test("a booking being moved, itself unable to come: said so, and back on a network it comes by itself", async ({ browser, request }) => {
  const slug = `hall-${word()}`;
  const made = await request.post("/tuan/api/admin/shops", { headers: as(SESSION.owner), data: { slug, name: "九号台球（测试）", kind: "play", contact: "微信 hall-test", members: ["leader@example.com"] } });
  expect(made.status(), await made.text()).toBe(200);
  const plan = { on: true, unit: "table", shared: 0, kinds: [{ id: "pool", name: "中式八球", note: "", count: 3, price: 1800, seats: 6, minutes: null }], week: Array.from({ length: 7 }, () => ({ from: 0, to: 1440 })), shut: [], step: 30, least: 60, most: 240, lead: 0, ahead: 14, hold: 15, gap: 0, ask: false, live: true, address: "", note: "" };
  const saved = await request.post(`/tuan/api/my/shops/${slug}/booking`, { headers: as(SESSION.leader), data: plan });
  expect(saved.ok(), await saved.text()).toBe(true);
  const at = Math.ceil((Date.now() + 26 * 3_600_000) / 1_800_000) * 1_800_000;
  const sent = await request.post(`/tuan/api/shops/${slug}/bookings`, { headers: { "cf-connecting-ip": "198.51.100.104" }, data: { key: `${word()}${word()}${word()}`, kind: "pool", at, minutes: 60, name: "小林", phone: "604-555-0151" } });
  expect(sent.status(), await sent.text()).toBe(201);
  const { booking } = (await sent.json()) as BookingPage;

  const page = await phone(browser);
  await page.addInitScript(([code, when]) => localStorage.setItem("tuan.bookings", JSON.stringify([{ code, tail: "0151", card: { code, at: when } }])), [booking.code, at] as const);
  const its = (url: URL) => url.pathname === `/tuan/api/bookings/${booking.code}`;
  await page.route(its, (route) => route.abort());
  await page.goto(`/tuan/s/${slug}/book?change=${booking.code}`);
  await expect(page.locator(".empty h1")).toHaveText(DOWN);
  // asked again too soon: it says the same, the button free to be pressed again
  const again = page.getByRole("button", { name: "再试一次" });
  await again.click();
  await expect(again).not.toHaveAttribute("aria-busy", "true");
  await expect(page.locator(".empty h1")).toHaveText(DOWN);
  await page.unroute(its);
  await page.evaluate(() => dispatchEvent(new Event("online")));
  await expect(page.locator(".empty")).toHaveCount(0);
  await expect(page.locator(".book-kind, .book-times, .slot-days").first()).toBeVisible();
  await expect(page).toHaveTitle(/^改预约/);
});
