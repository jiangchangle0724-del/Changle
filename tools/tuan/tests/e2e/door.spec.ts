import { expect, test, type APIRequestContext } from "@playwright/test";
import type { BookingPage, OrderPage } from "../../src/api.ts";
import { SESSION } from "../accounts.ts";
import { as, catchCopies, copied, fits, offerOf, ORDER_URL, phone, putAway, start, typeWho, unfold, word } from "./help.ts";

test.afterEach(putAway);

// 门牌，点头以后才说 (T111): a home cook's or a home studio's own address is told on the ticket of whoever they said yes to,
// and nowhere else. Made-up people and places only.

/** (orders and bookings are counted by network, so many a day: these come from one of their own) */
const NET = { "cf-connecting-ip": "198.51.100.93" };
const DOOR = "123 Example St 5 号，Burnaby\n到了按 0505";

test("a home cook writes where exactly; a buyer reads that it comes, and has it on their ticket the moment the order's confirmed", async ({ browser, request }) => {
  const { id, url } = await start(request, { points: [{ name: "本拿比 · Metrotown", address: "天车站走路五分钟", hours: "周六 2–6pm" }], rules: [] });
  const merchant = await phone(browser, { session: SESSION.leader });
  await merchant.goto(`/tuan/my/t/${id}/edit`);
  await unfold(merchant, "取货和送货");
  const point = merchant.locator(".row-btn", { hasText: "本拿比 · Metrotown" });
  // (opened and closed with nothing touched, there's nothing to save)
  await point.click();
  await merchant.locator(".sheet").getByRole("button", { name: "确定" }).click();
  await expect(merchant.locator(".sheet")).toHaveCount(0);
  await expect(merchant.getByRole("button", { name: "保存" })).toHaveCount(0);
  // it stays behind a line that says what it's for
  await point.click();
  await expect(merchant.locator('textarea[name="door"]')).toHaveCount(0);
  await merchant.getByRole("button", { name: "在家做？门牌可以只告诉确认过的客人" }).click();
  await expect(merchant.locator('textarea[name="door"]')).toBeFocused();
  await merchant.locator('textarea[name="door"]').fill(DOOR);
  await expect(merchant.locator(".sheet")).toContainText("上面那行谁都看得到");
  await fits(merchant, "a pickup point with its own door");
  await merchant.locator(".sheet").getByRole("button", { name: "确定" }).click();
  await expect(point).toContainText("有具体门牌");
  await merchant.getByRole("button", { name: "保存" }).click();
  await expect(merchant).toHaveURL(new RegExp(`/tuan/my/t/${id}$`));

  // a buyer: that there's one, never what it is
  expect(JSON.stringify(await offerOf(request, id))).not.toMatch(/Example St|0505/);
  const buyer = await phone(browser, { extraHTTPHeaders: NET });
  await catchCopies(buyer);
  await buyer.goto(url);
  await buyer.locator(".item", { hasText: "五常大米" }).getByRole("button", { name: /加/ }).first().click();
  await buyer.getByRole("button", { name: /去结算/ }).click();
  await expect(buyer.locator(".checkout-part").first()).toContainText("具体地址会写在你的票上，店家确认后就能看到");
  await typeWho(buyer, "王小美", "6045550174");
  await buyer.getByRole("button", { name: /提交订单/ }).click();
  await expect(buyer).toHaveURL(ORDER_URL);
  const door = buyer.locator(".ticket-door");
  await expect(door).toHaveText("具体地址：店家确认后，会写在这里");
  await expect(buyer.getByRole("link", { name: "怎么去" })).toHaveCount(0);

  // the cook reads who'll be told, and says yes; the ticket has it by itself
  await merchant.goto(`/tuan/my/t/${id}`);
  const card = merchant.locator(".order", { hasText: "王小美" });
  await expect(card).toContainText("你确认后，他的票上才有门牌");
  await card.getByRole("button", { name: "确认", exact: true }).click();
  await expect(door).toContainText("123 Example St 5 号，Burnaby", { timeout: 30_000 });
  await expect(door).toContainText("具体地址，只有你看得到");
  await expect(door.getByRole("link", { name: "怎么去" })).toHaveAttribute("href", /google\.com\/maps\/search\/\?api=1&query=123%20Example%20St/);
  await door.getByRole("button", { name: "复制地址" }).click();
  expect(await copied(buyer)).toBe(DOOR);
  await fits(buyer, "a ticket that says where exactly");

  // picked up: it's gone again
  const code = new URL(buyer.url()).pathname.split("/").pop()!;
  const handed = await request.post(`/tuan/api/my/orders/${code}`, { headers: as(SESSION.leader), data: { do: "picked", on: true } });
  expect(((await handed.json()) as OrderPage).order.pickedAt).not.toBeNull();
  await buyer.reload();
  await expect(buyer.locator(".ticket")).toBeVisible();
  await expect(door).toHaveCount(0);
});

async function studio(request: APIRequestContext, more: Record<string, unknown> = {}): Promise<string> {
  const slug = `nails-${word()}`;
  const made = await request.post("/tuan/api/admin/shops", { headers: as(SESSION.owner), data: { slug, name: "Little Rain Nails", kind: "salon", contact: "WeChat rain-test", members: ["leader@example.com"] } });
  expect(made.status(), await made.text()).toBe(200);
  const plan = {
    on: true, unit: "seat", shared: 0, kinds: [{ id: "nails", name: "Plain nails", note: "", count: 1, price: 6000, seats: 1, minutes: 60 }],
    week: Array.from({ length: 7 }, () => ({ from: 0, to: 1440 })), shut: [], step: 30, least: 60, most: 60, lead: 0, ahead: 14, hold: 15, gap: 0, ask: true, live: false,
    address: "Near Lansdowne, Richmond", note: "",
  };
  const saved = await request.post(`/tuan/api/my/shops/${slug}/booking`, { headers: as(SESSION.leader), data: { ...plan, ...more } });
  expect(saved.status(), await saved.text()).toBe(200);
  return slug;
}

test("a home studio, in English on a small phone: its address goes to whoever's booking it accepts", async ({ browser, request }) => {
  const slug = await studio(request);
  const owner = await phone(browser, { viewport: { width: 320, height: 640 }, session: SESSION.leader, locale: "en-CA" });
  await owner.goto(`/tuan/my/s/${slug}/booking`);
  await owner.getByRole("button", { name: "At home? Keep the exact address for confirmed customers" }).click();
  await owner.locator('textarea[name="door"]').fill("8 Example Rd, Richmond, back door");
  await fits(owner, "预约's settings with a door of its own");
  await owner.getByRole("button", { name: "Save", exact: true }).click();
  await expect(owner.getByRole("button", { name: "Save", exact: true })).toHaveCount(0);

  const guest = await phone(browser, { viewport: { width: 320, height: 640 }, locale: "en-CA", extraHTTPHeaders: NET });
  await guest.goto(`/tuan/s/${slug}/book`);
  await expect(guest.locator(".book-terms")).toContainText("Near Lansdowne, Richmond");
  await expect(guest.locator(".book-terms")).toContainText("The exact address comes on your ticket, once the shop confirms");
  expect(await (await request.get(`/tuan/s/${slug}/book`)).text()).not.toContain("Example Rd");
  const at = Math.ceil((Date.now() + 3_600_000) / 1_800_000) * 1_800_000;
  const made = await request.post(`/tuan/api/shops/${slug}/bookings`, { headers: NET, data: { key: `${word()}${word()}${word()}`, kind: "nails", at, minutes: 60, people: 1, name: "Mia", phone: "6045550175" } });
  const { booking, door: told } = (await made.json()) as BookingPage;
  expect([booking.status, told]).toEqual(["new", ""]);
  await guest.goto(`/tuan/b/${booking.code}`);
  await guest.locator('input[name="tail"]').fill("0175");
  await guest.locator('input[name="tail"]').press("Enter");
  const door = guest.locator(".ticket-door");
  await expect(door).toHaveText("Exact address: it shows here once the shop confirms");
  const said = await request.post(`/tuan/api/my/bookings/${booking.code}`, { headers: as(SESSION.leader), data: { do: "confirm" } });
  expect(said.status()).toBe(200);
  await guest.reload();
  await expect(door).toContainText("8 Example Rd, Richmond, back door");
  await expect(door.getByRole("link", { name: "Directions" })).toHaveAttribute("href", /query=8%20Example%20Rd/);
  await fits(guest, "a booking's ticket that says where exactly");
});
