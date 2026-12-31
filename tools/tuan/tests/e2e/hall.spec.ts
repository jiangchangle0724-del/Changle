// 台球厅的页 (T94, /tuan/hall), to send to somebody who runs a hall, a KTV, a salon: the hall from above stays on screen
// while an evening goes by under it, then the example hall to play with, and the way in to apply. Made-up people only.
import { expect, test, type APIRequestContext, type Page } from "@playwright/test";
import { SESSION } from "../accounts.ts";
import { as, fits, phone, putAway, word } from "./help.ts";

test.afterEach(putAway);

const NET = { "cf-connecting-ip": "198.51.100.86" };
const PLAN = {
  on: true, unit: "table", shared: 0, kinds: [{ id: "pool", name: "中式八球", note: "", count: 6, price: 1800, seats: 6, minutes: null }],
  week: Array.from({ length: 7 }, () => ({ from: 0, to: 1440 })), shut: [], step: 30, least: 60, most: 240, lead: 0, ahead: 14, hold: 15, gap: 0, ask: false, live: true, address: "", note: "",
};
/** An example hall with codes on its tables. */
async function example(request: APIRequestContext): Promise<string> {
  const slug = `hall-${word()}`;
  const made = await request.post("/tuan/api/admin/shops", { headers: as(SESSION.owner), data: { slug, demo: true, name: "示例台球厅（测试）", kind: "play", contact: "微信 hall-test", members: ["leader@example.com"] } });
  expect(made.status(), await made.text()).toBe(200);
  for (const [path, data] of [["booking", PLAN], ["codes", { on: true, menu: [{ id: "coke", name: "可乐", price: 250 }] }]] as const) {
    const saved = await request.post(`/tuan/api/my/shops/${slug}/${path}`, { headers: as(SESSION.leader), data });
    expect(saved.status(), await saved.text()).toBe(200);
  }
  return slug;
}
/** As a thumb would bring it up: one part's words just under the hall (beside it, on a wide screen). */
const reach = (page: Page, step: number) =>
  page.evaluate((n) => {
    const box = document.querySelectorAll(".hall-step")[n].getBoundingClientRect();
    const under = innerWidth < 900 ? document.querySelector<HTMLElement>(".hall-stage")!.offsetHeight : innerHeight / 3;
    scrollTo({ top: box.top + scrollY - under + 4, behavior: "instant" });
  }, step);

test("an evening goes by under the hall: a table opened, a line, a number called, two Cokes, the bill, lights out; back up, it's early again", async ({ browser, request }) => {
  await example(request);
  const page = await phone(browser, { extraHTTPHeaders: NET });
  await page.goto("/tuan/hall");
  await expect(page).toHaveTitle("台球厅、KTV、美甲：在线预约和开台 · 温村好物");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("人来了没位置？让他先看好再来");
  await expect(page.getByRole("link", { name: "免费开一家" }).first()).toHaveAttribute("href", "/tuan/my/apply?book");
  // (the example hall's own pages come a moment later, a ball rolling in with them: measured once it's there)
  await expect(page.locator(".hall-look .token")).toBeVisible();
  await fits(page, "the halls' page");
  const clock = page.locator(".hall-time");
  const floor = page.locator(".hall-floor");
  const third = floor.locator(".hall-table").nth(2);
  await expect(clock).toHaveText("18:40");
  await expect(floor.locator(".hall-screen")).toHaveText("空 2");
  await reach(page, 1);
  await expect(clock).toHaveText("19:00");
  await expect(third).toHaveAttribute("data-is", "on");
  await reach(page, 2);
  await expect(clock).toHaveText("19:30");
  await expect(floor.locator(".hall-waits[data-at]")).toHaveText(["12", "13"]);
  await reach(page, 3);
  await expect(floor.locator(".hall-screen")).toHaveText("12");
  // (the hall never left)
  await expect(floor).toBeInViewport({ ratio: 0.9 });
  await reach(page, 4);
  await expect(floor.locator(".hall-cans")).toHaveAttribute("data-in", "");
  await reach(page, 5);
  await expect(third).toContainText("$50");
  await reach(page, 6);
  await expect(clock).toHaveText("23:45");
  await expect(floor).toHaveAttribute("data-shut", "");
  await reach(page, 0);
  await expect(clock).toHaveText("18:40");
  await expect(floor).not.toHaveAttribute("data-shut", "");
});

test("the example hall is a tap away, as a guest, at the desk, at a table and on the wall; in English too", async ({ browser, request }) => {
  await example(request);
  const page = await phone(browser, { extraHTTPHeaders: NET });
  await page.goto("/tuan/hall");
  const ways = page.locator(".hall-look");
  await expect(ways).toHaveCount(4);
  await expect(ways.nth(0)).toHaveAttribute("href", /^\/tuan\/s\/[a-z0-9-]+$/);
  await expect(ways.nth(1)).toHaveAttribute("href", /^\/tuan\/my\/s\/[a-z0-9-]+\/bookings\?look=[a-z0-9-]+$/);
  await expect(ways.nth(3)).toHaveAttribute("href", /^\/tuan\/s\/[a-z0-9-]+\/screen$/);
  await page.getByRole("button", { name: "English" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Full when they show up? Let them check first");
  await page.locator("#hall-see").scrollIntoViewIfNeeded();
  await fits(page, "the halls' page in English");
  // somebody plays at the table it opens, and its clock is running; at night and in the morning its made-up people may all be gone
  await page.getByRole("link", { name: "A table's own code" }).click();
  await expect(page).toHaveURL(/\/tuan\/s\/[a-z0-9-]+\/[a-z0-9]{4}-[a-z0-9]+-\d+$/);
  await expect(page.getByRole("timer").or(page.getByText("The clock isn't running yet"))).toBeVisible();
});

test("the shops' page leads here, and here leads back", async ({ browser }) => {
  const page = await phone(browser, { extraHTTPHeaders: NET });
  await page.goto("/tuan/sell");
  await page.getByRole("link", { name: "开台球厅、KTV、美甲店？" }).click();
  await expect(page).toHaveURL(/\/tuan\/hall$/);
  await page.getByRole("link", { name: "卖东西的店看这里" }).click();
  await expect(page).toHaveURL(/\/tuan\/sell$/);
});

test("a hall's first day (T106): asked for, set up while it waits, open; then somebody books, and the tables are a tab away", async ({ browser, request, browserName }) => {
  const session = browserName === "webkit" ? SESSION.hallAskWebkit : SESSION.hallAskChromium;
  const slug = `lao-chen-${word()}`;
  const page = await phone(browser, { session, extraHTTPHeaders: NET });
  await page.goto("/tuan/hall");
  await page.getByRole("link", { name: "免费开一家" }).first().click();
  // asked in a hall's words: its kinds first, a hall's name in the empty field, its permits, its own declaration
  await expect(page.getByRole("heading", { name: "你的店做什么？" })).toBeVisible();
  await expect(page.locator(".kind-tile").first()).toHaveText("玩乐场地");
  await expect(page.locator(".kind-tile").nth(1)).toHaveText("美容美发");
  await page.locator(".kind-tile").first().click();
  await expect(page.locator('[name="shopname"]')).toHaveAttribute("placeholder", "比如：老街台球");
  await expect(page.locator('[name="slug"]')).toHaveAttribute("placeholder", "old-street-pool");
  await page.fill('[name="shopname"]', "老陈台球");
  await page.fill('[name="slug"]', slug);
  await page.getByRole("button", { name: "下一步" }).click();
  await expect(page.getByRole("button", { name: "酒牌（BC 省）" })).toBeVisible();
  // (nothing to vouch for until there's a permit)
  await expect(page.locator('[name="vouch"]')).toHaveCount(0);
  await page.getByRole("button", { name: "市政府营业执照" }).click();
  await expect(page.locator('[name="vouch"]')).toHaveCount(1);
  await page.getByRole("button", { name: "市政府营业执照" }).click();
  await expect(page.locator('[name="vouch"]')).toHaveCount(0);
  const declare = page.locator("label.apply-declare");
  await expect(declare).toContainText("对店里的服务负责");
  await expect(declare).toContainText("不经营场地");
  await fits(page, "asking for a hall");
  await declare.click();
  await page.getByRole("button", { name: "提交申请" }).click();
  await expect(page.getByRole("heading", { name: "申请交上去了" })).toBeVisible();

  // while it waits: its bookings set up, and nobody told that they can book yet
  await page.getByRole("link", { name: "先把预约设好" }).click();
  await expect(page).toHaveURL(`/tuan/my/s/${slug}/booking`);
  await expect(page.locator(".kind-tile").first()).toHaveText("台球厅");
  await page.locator(".kind-tile").first().click();
  await expect(page.getByText("店铺还没开门，开门后客人就看得到。")).toBeVisible();
  // (open round the clock, so that the test doesn't mind the hour)
  await page.locator('select[name="每天一样-from"]').selectOption("0");
  await page.locator('select[name="每天一样-to"]').selectOption("1440");
  await page.getByRole("button", { name: "开始接预约" }).click();
  const ready = page.getByRole("dialog", { name: "预约设好了" });
  await expect(ready).toContainText("一开门，客人马上就能约。");
  await ready.getByRole("link", { name: "回到今天" }).click();
  await expect(page).toHaveURL(/\/tuan\/my$/);
  await expect(page.getByText("开店接预约")).toBeVisible();
  await expect(page.locator(".tabbar-tab")).toHaveText(["今天", "商品", "店铺"]);
  await page.getByRole("link", { name: "预约设好了，再看看" }).click();
  await expect(page.locator(".plan-ways .how-chip")).toHaveCount(1);

  // let in: its page takes bookings at once, and the next one is on 今天 whatever its day
  const { applications } = (await (await request.get("/tuan/api/my", { headers: as(SESSION.owner) })).json()) as { applications: { shop: { slug: string }; revision: string }[] };
  const mine = applications.find((one) => one.shop.slug === slug)!;
  const answered = await request.post(`/tuan/api/admin/applications/${slug}`, { headers: as(SESSION.owner), data: { do: "accept", revision: mine.revision } });
  expect(answered.status(), await answered.text()).toBe(200);
  const tomorrow = new Date(Date.now() + 86_400_000).toLocaleDateString("en-CA", { timeZone: "America/Vancouver" });
  const at = Date.parse(`${tomorrow}T19:00:00-07:00`);
  const booked = await request.post(`/tuan/api/shops/${slug}/bookings`, { headers: NET, data: { key: `${word()}${word()}${word()}`, kind: "kind1", at, minutes: 60, people: 2, name: "王小明", phone: "604-555-0186" } });
  expect(booked.status(), await booked.text()).toBe(201);
  await page.goto("/tuan/my");
  await expect(page.locator(".floor-one")).toContainText("明天19:00");
  await expect(page.locator(".floor-one")).toContainText("王小明");
  await expect(page.locator(".tabbar-tab")).toHaveText(["今天", "台面", "商品", "店铺"]);
  await fits(page, "a hall's 今天 with its first booking");
  await page.locator(".tabbar-tab", { hasText: "台面" }).click();
  await expect(page).toHaveURL(`/tuan/my/s/${slug}/bookings`);
  // nobody comes today any more: tomorrow's are a tap away
  await expect(page.locator(".ding-row .live")).toHaveText("新预约会自己出现");
  await page.getByRole("button", { name: "明天有 1 个预约" }).click();
  await expect(page.getByRole("button", { name: /王小明/ })).toBeVisible();
});
