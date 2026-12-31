import { expect, test, type APIRequestContext, type Page } from "@playwright/test";
import type { BoardPage, BookingPage } from "../../src/api.ts";
import { vancouverDay } from "../../src/engine/time.ts";
import { SESSION } from "../accounts.ts";
import { as, fits, phone, putAway, shopOnly, word } from "./help.ts";

test.afterEach(putAway);

// 在线预约 (T80; Steve, 2026-12-21: 朋友的台球厅，人来了没位置): a hall says what can be booked and when; people see
// how many tables are free and book one from their phones; the hall opens and closes its tables on the same board, so
// what the page says is free is free. Open around the clock here, so the tests don't mind the hour. Made-up people only.

/** (bookings are counted by network, so many a day: these come from one of their own) */
const NET = { "cf-connecting-ip": "198.51.100.76" };
const ROUND = {
  on: true,
  unit: "table",
  shared: 0,
  kinds: [
    { id: "pool", name: "中式八球", note: "", count: 3, price: 1800, seats: 6, minutes: null },
    { id: "snooker", name: "斯诺克", note: "请穿软底鞋", count: 1, price: 2500, seats: 4, minutes: null },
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
  address: "1234 Example Rd, Richmond",
  note: "可以自带球杆。",
};

async function hall(request: APIRequestContext, more: Record<string, unknown> = {}, demo = false): Promise<string> {
  const slug = `hall-${word()}`;
  const made = await request.post("/tuan/api/admin/shops", { headers: as(SESSION.owner), data: { slug, demo, name: "八号台球（测试）", kind: "play", contact: "微信 hall-test", members: ["leader@example.com"] } });
  expect(made.status(), await made.text()).toBe(200);
  const saved = await request.post(`/tuan/api/my/shops/${slug}/booking`, { headers: as(SESSION.leader), data: { ...ROUND, ...more } });
  expect(saved.status(), await saved.text()).toBe(200);
  return slug;
}
/** One the shop writes down itself, `minutes` from now (or ago). */
async function noted(request: APIRequestContext, slug: string, minutes: number, more: Record<string, unknown> = {}): Promise<string> {
  const sent = await request.post(`/tuan/api/my/shops/${slug}/bookings`, { headers: as(SESSION.leader), data: { key: `${word()}${word()}${word()}`, kind: "pool", place: 1, at: Date.now() + minutes * 60_000, minutes: 60, name: "王小明", phone: "604-555-0177", people: 3, ...more } });
  expect(sent.status(), await sent.text()).toBe(201);
  return ((await sent.json()) as { booking: { code: string } }).booking.code;
}
/** So many minutes ago was yesterday, and is on yesterday's board: there's nobody late today yet. */
const wasYesterday = (minutes: number) => vancouverDay(Date.now() - minutes * 60_000) !== vancouverDay(Date.now());
const boardOf = async (request: APIRequestContext, slug: string, query = "") => (await (await request.get(`/tuan/api/my/shops/${slug}/bookings${query}`, { headers: as(SESSION.leader) })).json()) as BoardPage;
const tile = (page: Page, n: number) => page.locator(".board-room").first().locator(".board-tile").nth(n - 1);

test("a hall sets up its bookings: what kind of place it is, then the numbers; its page takes them at once", async ({ browser, request }) => {
  const { slug } = await shopOnly(request);
  const page = await phone(browser, { session: SESSION.leader });
  await page.goto(`/tuan/my/s/${slug}/booking`);
  await expect(page.getByRole("heading", { name: "你的店是哪种？" })).toBeVisible();
  await page.getByRole("button", { name: "台球厅" }).click();
  await expect(page.getByRole("heading", { name: "在线预约设置" })).toBeVisible();
  // what's usual is filled in; how many and what it costs are the hall's to say
  const first = page.locator(".board-row").first();
  await expect(first).toContainText("中式八球");
  await expect(first).toContainText("6 张台");
  await expect(first).toContainText("没写价格");
  await first.click();
  const sheet = page.getByRole("dialog", { name: "中式八球" });
  await sheet.getByRole("button", { name: "多一个", exact: true }).click();
  await sheet.locator('input[name="kind-price"]').fill("18");
  await sheet.getByRole("button", { name: "好了" }).click();
  await expect(first).toContainText("7 张台");
  await expect(first).toContainText("$18 / 小时");
  await page.locator('select[name="每天一样-from"]').selectOption("0");
  await page.locator('select[name="每天一样-to"]').selectOption("1440");
  await page.locator('input[name="address"]').fill("1234 Example Rd, Richmond");
  await page.getByRole("button", { name: "开始接预约" }).click();
  // (open from now on, T106: what to do next, a sheet of it, gone with a tap)
  const opened = page.getByRole("dialog", { name: "开好了，客人现在就能约" });
  await expect(opened.locator(".setup-step")).toHaveCount(3);
  await expect(opened.getByRole("link", { name: "看客人看到的预约页" })).toHaveAttribute("href", `/tuan/s/${slug}/book`);
  await fits(page, "a hall's bookings, just opened");
  await opened.getByRole("button", { name: "关闭" }).click();
  await expect(page.locator(".dock")).toHaveCount(0);

  // kept: opened again, it's as it was left, and the hours as they were said
  await page.reload();
  await expect(page.locator(".board-row").first()).toContainText("7 张台");
  await expect(page.locator('select[name="每天一样-to"]')).toHaveValue("1440");
  // its page says how many are free this minute
  const buyer = await phone(browser, { extraHTTPHeaders: NET });
  await buyer.goto(`/tuan/s/${slug}`);
  await expect(buyer.locator(".book-now")).toHaveText("现在空 9 张台");
  await expect(buyer.locator(".book-has li").first()).toContainText("$18 / 小时");
  // …and the merchant's home has the way to its board
  await page.goto(`/tuan/my?shop=${slug}`);
  await page.locator(".floor-now").click();
  await expect(page).toHaveURL(`/tuan/my/s/${slug}/bookings`);
  await expect(page.locator(".board-free")).toHaveText("现在空 9 张台");
});

test("someone books a table for tomorrow, the hall moves it when they call, and it's called off again", async ({ browser, request }) => {
  const slug = await hall(request);
  const buyer = await phone(browser, { extraHTTPHeaders: NET });
  await buyer.goto(`/tuan/s/${slug}`);
  await buyer.getByRole("link", { name: "选时间预约" }).click();
  await expect(buyer).toHaveURL(`/tuan/s/${slug}/book`);
  await buyer.locator(".book-kind", { hasText: "斯诺克" }).click();
  await buyer.locator(".slot-day", { hasText: "明天" }).click();
  // (nothing picked yet: the button says what's missing, and asks for it when it's pressed)
  await buyer.locator('button[type="submit"]').click();
  await expect(buyer.getByRole("alert")).toHaveText("先选个时间");
  await buyer.getByRole("button", { name: "19:00 剩 1", exact: true }).click();
  await buyer.fill('input[name="name"]', "林小姐");
  await buyer.fill('input[name="phone"]', "604 555 0142");
  await expect(buyer.locator(".dock-when")).toHaveText("明天 19:00–21:00斯诺克");
  await buyer.getByRole("button", { name: "预约 · 约 $50.00" }).click();
  await expect(buyer).toHaveURL(/\/tuan\/b\/[2-9A-HJKMNP-Z]{6}$/);
  await expect(buyer.locator(".ticket-time")).toHaveText("19:00–21:00");
  await expect(buyer.locator(".ticket")).toContainText("1234 Example Rd, Richmond");
  const code = (await buyer.locator(".ticket-code").innerText()).trim();

  // the only snooker table's gone for that time, and says so to whoever looks next
  const other = await phone(browser, { extraHTTPHeaders: NET });
  await other.goto(`/tuan/s/${slug}/book`);
  await other.locator(".book-kind", { hasText: "斯诺克" }).click();
  await other.locator(".slot-day", { hasText: "明天" }).click();
  // (tapped, a full one is only to be waited for: tests/e2e/seats.spec.ts)
  await expect(other.getByRole("button", { name: "20:00 满", exact: true })).toHaveAttribute("data-full", "");
  await expect(other.getByRole("button", { name: "21:00 剩 1", exact: true })).toBeEnabled();

  // the hall: their code scanned opens the booking, whatever its day
  const page = await phone(browser, { session: SESSION.leader });
  await page.goto(`/tuan/my/s/${slug}/bookings?see=${code}`);
  const sheet = page.getByRole("dialog", { name: "林小姐" });
  await expect(sheet).toContainText("604-555-0142");
  await expect(sheet).toContainText("19:00–21:00");
  await sheet.getByRole("button", { name: "改时间" }).click();
  const move = page.getByRole("dialog", { name: "林小姐改到什么时候" });
  await move.getByRole("button", { name: /^21:00/ }).click();
  await move.getByRole("button", { name: "改成这个时间" }).click();
  await expect(page.locator(".toast")).toContainText("林小姐改到 明天 21:00 了");
  await expect(page.locator(".board-list li")).toContainText("21:00");

  // their ticket has the new time, and 我的 keeps it; they call it off, and the table's free again
  await buyer.reload();
  await expect(buyer.locator(".ticket-time")).toHaveText("21:00–23:00");
  await buyer.goto("/tuan/me");
  await expect(buyer.locator(".mine-ticket")).toContainText("21:00–23:00");
  await buyer.locator(".mine-ticket").click();
  await buyer.getByRole("button", { name: "取消预约" }).click();
  await buyer.getByRole("dialog", { name: "取消这个预约？" }).getByRole("button", { name: "取消预约" }).click();
  await expect(buyer.locator(".ticket-stamp")).toContainText("已取消");
  const day = await boardOf(request, slug, `?see=${code}`);
  expect(day.bookings.find((one) => one.code === code)?.status).toBe("cancelled");
  expect(day.days.find((one) => one.day === day.day)?.n).toBe(0);
});

test("a hall whose tables have numbers of their own: typed once, and the board and the wall say them", async ({ browser, request }) => {
  const slug = await hall(request);
  const page = await phone(browser, { session: SESSION.leader });
  await page.goto(`/tuan/my/s/${slug}/booking`);
  const pool = page.locator(".board-row").first();
  await pool.click();
  const sheet = page.getByRole("dialog", { name: "中式八球" });
  // as many tables as numbers; and one table more takes the next number
  await sheet.locator('input[name="kind-labels"]').fill("7-10");
  await expect(sheet).toContainText("就是 7 8 9 10");
  await expect(sheet).toContainText("4 张台");
  await sheet.getByRole("button", { name: "多一个", exact: true }).click();
  await expect(sheet.locator('input[name="kind-labels"]')).toHaveValue("7 8 9 10 11");
  await sheet.getByRole("button", { name: "好了" }).click();
  await expect(pool).toContainText("5 张台");
  await expect(pool).toContainText("7–11 号");
  await page.locator(".board-row").nth(1).click();
  await page.getByRole("dialog", { name: "斯诺克" }).locator('input[name="kind-labels"]').fill("VIP1");
  await page.getByRole("dialog").getByRole("button", { name: "好了" }).click();
  await page.getByRole("button", { name: "保存", exact: true }).click();
  await expect(page.locator(".dock")).toHaveCount(0);
  await page.reload();
  await expect(pool).toContainText("7–11 号");

  await page.goto(`/tuan/my/s/${slug}/bookings`);
  await expect(tile(page, 1).locator(".tile-n")).toHaveText("7");
  await tile(page, 1).click();
  await page.getByRole("dialog", { name: "中式八球 · 7 号台" }).getByRole("button", { name: "开台", exact: true }).click();
  await expect(page.locator(".toast")).toContainText("7 号台");
  await expect(page.locator(".board-room").nth(1).locator(".tile-n")).toHaveText("VIP1");
  await page.getByRole("button", { name: "时间表" }).click();
  await expect(page.locator(".time-place").nth(1)).toHaveText("7");
  await page.goto(`/tuan/s/${slug}/screen`);
  await expect(page.locator(".screen-tiles li strong")).toHaveText(["7", "8", "9", "10", "11", "VIP1"]);
});

test("whoever booked comes, whoever walks in gets a table, and a table's bill is its time", async ({ browser, request }) => {
  const slug = await hall(request);
  const booked = await noted(request, slug, 10);
  const page = await phone(browser, { session: SESSION.leader });
  await page.goto(`/tuan/my/s/${slug}/bookings`);
  await expect(page.locator(".board-free")).toHaveText("现在空 3 张台");
  await expect(tile(page, 1)).toHaveAttribute("data-state", "soon");
  // someone due: one tap when they come
  const due = page.locator(".board-minding li", { hasText: "王小明" });
  await expect(due).toContainText("还有 10 分");
  await due.getByRole("button", { name: "到了" }).click();
  await expect(tile(page, 1)).toHaveAttribute("data-state", "busy");
  await expect(page.locator(".toast")).toContainText("王小明到了，在 1 号台");
  await expect(due).toHaveCount(0);

  // someone walks in: opened with no set end, by a slip of the finger the first time
  await tile(page, 2).click();
  await page.getByRole("dialog", { name: "中式八球 · 2 号台" }).getByRole("button", { name: "开台", exact: true }).click();
  await expect(tile(page, 2)).toHaveAttribute("data-state", "busy");
  await page.locator(".toast").getByRole("button", { name: "撤销" }).click();
  await expect(tile(page, 2)).toHaveAttribute("data-state", "free");
  // …then for an hour, and half an hour more
  await tile(page, 2).click();
  await page.getByRole("dialog").getByRole("button", { name: /^1 小时/ }).click();
  await expect(tile(page, 2)).toHaveAttribute("data-state", "busy");
  await expect(page.locator(".board-free")).toHaveText("现在空 2 张台");
  await tile(page, 2).click();
  const running = page.getByRole("dialog", { name: "中式八球 · 2 号台" });
  await running.getByRole("button", { name: "+ 30 分钟" }).click();
  await expect.poll(async () => { const one = (await boardOf(request, slug)).bookings.find((each) => each.place === 2 && each.status === "here"); return one && Math.round((one.end - one.at) / 60_000); }).toBe(90);
  // 结台: what to charge, taken back, and closed for good
  await running.getByRole("button", { name: "结台" }).click();
  await expect(page.locator(".board-total")).toHaveText(/^\$0\.\d\d$/);
  await page.getByRole("dialog").getByRole("button", { name: "撤销" }).click();
  await expect(page.locator(".board-meter")).toBeVisible();
  await page.getByRole("dialog").getByRole("button", { name: "结台" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "好了" }).click();
  await expect(tile(page, 2)).toHaveAttribute("data-state", "free");

  // the hall's page says the same as its board
  const buyer = await phone(browser, { extraHTTPHeaders: NET });
  await buyer.goto(`/tuan/s/${slug}`);
  await expect(buyer.locator(".book-now")).toHaveText("现在空 3 张台");
  // the one who came can be put at another table
  await tile(page, 1).click();
  await page.getByRole("dialog").getByRole("button", { name: "换位置" }).click();
  await page.getByRole("dialog", { name: "王小明换到哪里" }).getByRole("button", { name: "3 号台" }).click();
  await expect(tile(page, 3)).toHaveAttribute("data-state", "busy");
  expect((await boardOf(request, slug)).bookings.find((one) => one.code === booked)?.place).toBe(3);
});

test("someone late, and a hall that says yes to each booking itself", async ({ browser, request }) => {
  test.skip(wasYesterday(20), "a day's first twenty minutes");
  const slug = await hall(request, { ask: true });
  await noted(request, slug, -5, { name: "陈太", place: 2 });
  await noted(request, slug, -20, { name: "Kevin", place: 3 });
  const made = await request.post(`/tuan/api/shops/${slug}/bookings`, { headers: NET, data: { key: `${word()}${word()}${word()}`, kind: "snooker", at: Math.ceil((Date.now() + 26 * 3_600_000) / 1_800_000) * 1_800_000, minutes: 60, name: "小林", phone: "604-555-0151" } });
  expect(made.status(), await made.text()).toBe(201);
  const { booking } = (await made.json()) as BookingPage;
  expect(booking.status).toBe("new");

  const page = await phone(browser, { session: SESSION.leader });
  await page.goto(`/tuan/my/s/${slug}/bookings`);
  await expect(tile(page, 2)).toHaveAttribute("data-state", "late");
  const row = (name: string) => page.locator(".board-minding li", { hasText: name });
  // late, but still kept for them; past that, 没来 is offered beside 到了
  await expect(row("陈太").getByRole("button", { name: "没来" })).toHaveCount(0);
  await row("Kevin").getByRole("button", { name: "没来" }).click();
  await expect(page.locator(".toast")).toContainText("Kevin没来，位置空出来了");
  await expect(tile(page, 3)).toHaveAttribute("data-state", "free");
  // one for another day waits for the hall's yes, on today's board too
  await row("小林").getByRole("button", { name: "接受" }).click();
  await expect(row("小林")).toHaveCount(0);
  const theirs = await request.get(`/tuan/api/bookings/${booking.code}`, { headers: { "x-tail": booking.tail, ...NET } });
  expect(theirs.ok(), await theirs.text()).toBe(true);
  expect(((await theirs.json()) as BookingPage).booking.status).toBe("confirmed");
});

test("an example hall's board can be played with: tables opened and closed, and nothing sent", async ({ browser, request }) => {
  const slug = await hall(request, {}, true);
  const page = await phone(browser);
  const sent: string[] = [];
  page.on("request", (one) => void (one.method() !== "GET" && one.url().includes("/tuan/api/my/") && sent.push(one.url())));
  await page.goto(`/tuan/my/s/${slug}/bookings?look=${slug}`);
  await expect(page.locator(".look-bar")).toContainText("这一页随便点");
  const free = page.locator('.board-tile[data-state="free"]');
  const busy = page.locator('.board-tile[data-state="busy"]');
  await expect(free.or(busy).first()).toBeVisible();
  if (!(await free.count())) {
    // (every table's taken just now: close one first)
    await busy.first().click();
    await page.getByRole("dialog").getByRole("button", { name: "结台" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "好了" }).click();
  }
  const before = await free.count();
  await free.first().click();
  await page.getByRole("dialog").getByRole("button", { name: "开台", exact: true }).click();
  await expect(free).toHaveCount(before - 1);
  // someone calls, and goes on the list
  await page.locator(".dock").getByRole("button", { name: "记一笔预约" }).click();
  const add = page.getByRole("dialog", { name: "记一笔预约" });
  await add.locator(".slot-day", { hasText: "明天" }).click();
  await add.locator(".book-slot:not([disabled])").first().click();
  await add.locator('input[name="name"]').fill("周老师");
  await add.getByRole("button", { name: "记下来" }).click();
  await expect(page.locator(".toast")).toContainText("记好了：周老师");
  await expect(page.locator(".board-list")).toContainText("周老师");
  expect(sent).toEqual([]);
  // its settings can be looked at, not saved
  await page.getByRole("link", { name: "设置" }).click();
  await expect(page.locator(".look-bar")).toContainText("只能看，不能改");
  await page.locator(".choice", { hasText: "接受在线预约" }).click();
  await page.getByRole("button", { name: "保存", exact: true }).click();
  await expect(page.getByRole("alert")).toHaveText("示例店的设置只能看，不能保存。");
});

test("writing a booking down on another day: the day tapped shows at once, its times can be taken once what's booked on it is known", async ({ browser, request }) => {
  const slug = await hall(request, {}, true);
  const page = await phone(browser);
  await page.goto(`/tuan/my/s/${slug}/bookings?look=${slug}`);
  let release!: () => void;
  const gate = new Promise<void>((done) => { release = done; });
  await page.route(/\/bookings\?day=/, async (route) => { await gate; await route.continue(); });
  await page.locator(".dock").getByRole("button", { name: "记一笔预约" }).click();
  const add = page.getByRole("dialog", { name: "记一笔预约" });
  const tomorrow = add.locator(".slot-day", { hasText: "明天" });
  try {
    await tomorrow.click();
    await expect(tomorrow).toHaveAttribute("aria-pressed", "true");
    await expect(add.locator(".board-view")).toHaveAttribute("inert", "");
    await expect(add.getByRole("button", { name: "记下来" })).toBeDisabled();
  } finally {
    release();
  }
  await expect(add.locator(".board-view")).not.toHaveAttribute("inert", "");
  await add.locator(".book-slot:not([disabled])").first().click();
  await add.locator('input[name="name"]').fill("周老师");
  await add.getByRole("button", { name: "记下来" }).click();
  await expect(page.locator(".toast")).toContainText("记好了：周老师");
});

test("every page of it fits the narrowest phone, in both languages", async ({ browser, request }) => {
  test.slow();
  const slug = await hall(request, {
    kinds: [
      { id: "pool", name: "中式八球（靠窗，安静，适合练球的）", note: "球杆和手套前台都有，免费借用，用完放回原处就好", count: 12, price: 188_888, seats: 60, minutes: null },
      { id: "snooker", name: "Professional Snooker 12ft", note: "", count: 1, price: null, seats: 1, minutes: 90 },
    ],
  });
  await noted(request, slug, -3, { name: "Christopher Montgomery-Williams", people: 12, note: "生日，十二个人，想要两张挨着的台子，会带蛋糕" });
  await noted(request, slug, 5, { name: "陈太", place: 2 });
  for (const lang of ["zh-CN", "en-CA"]) {
    const where = (what: string) => `${what} (${lang})`;
    const buyer = await phone(browser, { viewport: { width: 320, height: 640 }, locale: lang, extraHTTPHeaders: NET });
    await buyer.goto(`/tuan/s/${slug}`);
    await expect(buyer.locator(".book-card")).toBeVisible();
    await fits(buyer, where("the shop's page"));
    await buyer.goto(`/tuan/s/${slug}/book`);
    await buyer.locator(".slot-day").nth(1).click();
    await buyer.locator(".book-slot:not([data-full])").nth(5).click();
    await buyer.fill('input[name="name"]', "Alexandria Papadopoulos");
    await buyer.fill('input[name="phone"]', lang === "zh-CN" ? "604 555 0161" : "604 555 0162");
    await fits(buyer, where("booking"));
    await buyer.locator('button[type="submit"]').click();
    await expect(buyer.locator(".ticket")).toBeVisible();
    await fits(buyer, where("the booking's ticket"));

    const page = await phone(browser, { viewport: { width: 320, height: 640 }, locale: lang, session: SESSION.leader });
    await page.goto(`/tuan/my/s/${slug}/bookings`);
    await expect(page.locator(".board-tile").first()).toBeVisible();
    await fits(page, where("the board"));
    await page.locator('.board-tile[data-state="late"]').first().click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await fits(page, where("a booking on the board"));
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await page.locator('.board-tile[data-state="free"]').first().click();
    await expect(page.getByRole("dialog").locator(".board-lengths")).toBeVisible();
    await fits(page, where("a free table"));
    await page.keyboard.press("Escape");
    for (const [n, what] of [[1, "the day across"], [2, "the day's list"]] as const) {
      await page.locator(".seg-btn").nth(n).click();
      await fits(page, where(what));
    }
    await page.locator(".dock .btn").click();
    await expect(page.getByRole("dialog").locator("form")).toBeVisible();
    await fits(page, where("writing one down"));
    await page.goto(`/tuan/my/s/${slug}/booking`);
    await expect(page.locator(".plan-form")).toBeVisible();
    await page.locator('input[name="each"]').evaluate((box: HTMLInputElement) => box.click());
    await page.locator(".plan-form details summary").click();
    await fits(page, where("the settings"));
    await page.locator(".board-row").first().click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await fits(page, where("one kind"));
  }
});
