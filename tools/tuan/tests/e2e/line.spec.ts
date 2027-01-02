import { expect, test, type APIRequestContext, type Page } from "@playwright/test";
import type { BoardPage, LinePage } from "../../src/api.ts";
import { SESSION } from "../accounts.ts";
import { as, fits, phone, putAway, word } from "./help.ts";

test.afterEach(putAway);

// 排队等位 (T85; Steve, 2026-12-21: 朋友的台球厅，人来了没位置): with every table taken, whoever is there takes a
// number on their own phone and looks around; the desk closes a table, calls them in, and opens it under their
// name. Open around the clock here, so the tests don't mind the hour. Made-up people only.

/** (numbers are counted by network, so many a day: these come from one of their own) */
const NET = { "cf-connecting-ip": "198.51.100.79" };
const HALL = {
  on: true,
  unit: "table",
  shared: 0,
  kinds: [
    { id: "pool", name: "中式八球", note: "", count: 1, price: 1800, seats: 6, minutes: null },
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
  line: true,
  address: "1234 Example Rd, Richmond",
  note: "",
};
const NUMBER_URL = /\/tuan\/q\/[2-9A-HJKMNP-Z]{6}$/;
const key = () => `${word()}${word()}${word()}`;

/** A hall whose pool table is taken for the next hour. */
async function hall(request: APIRequestContext, more: Record<string, unknown> = {}, demo = false): Promise<string> {
  const slug = `line-${word()}`;
  const made = await request.post("/tuan/api/admin/shops", { headers: as(SESSION.owner), data: { slug, demo, name: "八号台球（测试）", kind: "play", contact: "微信 hall-test", members: ["leader@example.com"] } });
  expect(made.status(), await made.text()).toBe(200);
  const saved = await request.post(`/tuan/api/my/shops/${slug}/booking`, { headers: as(SESSION.leader), data: { ...HALL, ...more } });
  expect(saved.status(), await saved.text()).toBe(200);
  if (demo) return slug;
  const taken = await request.post(`/tuan/api/my/shops/${slug}/bookings`, { headers: as(SESSION.leader), data: { key: key(), kind: "pool", place: 1, walkin: true, minutes: 60 } });
  expect(taken.status(), await taken.text()).toBe(201);
  return slug;
}
/** Someone else takes a number. */
async function take(request: APIRequestContext, slug: string, name: string, tail: string, more: Record<string, unknown> = {}): Promise<LinePage["ticket"]> {
  const sent = await request.post(`/tuan/api/shops/${slug}/line`, { headers: NET, data: { key: key(), kind: "pool", people: 2, name, phone: `604555${tail}`, ...more } });
  expect(sent.status(), await sent.text()).toBe(201);
  return ((await sent.json()) as LinePage).ticket;
}
const lineOf = async (request: APIRequestContext, slug: string) => ((await (await request.get(`/tuan/api/my/shops/${slug}/bookings`, { headers: as(SESSION.leader) })).json()) as BoardPage).line.map((one) => `${one.no} ${one.status}`);
/** A page looked at again, as when a phone is taken out of a pocket: what it keeps an eye on is read at once. */
const lookAgain = (page: Page) => page.evaluate(() => void document.dispatchEvent(new Event("visibilitychange")));
const row = (page: Page, name: string) => page.locator(".board-line > ul > li", { hasText: name });

test("a full hall: a number taken at the door, called while they look around, and seated", async ({ browser, request }) => {
  const slug = await hall(request);
  const buyer = await phone(browser, { extraHTTPHeaders: NET });
  await buyer.goto(`/tuan/s/${slug}`);
  const wait = buyer.locator(".wait-here");
  await expect(wait).toContainText("中式八球要等位");
  await expect(wait).toContainText("没人在等");
  await expect(wait).toContainText("约 1 小时");
  await wait.getByRole("link", { name: "取号排队" }).click();
  await expect(buyer).toHaveURL(`/tuan/s/${slug}/line?kind=pool`);
  // the snooker table's free: no number for that
  await buyer.locator(".book-kind", { hasText: "斯诺克" }).click();
  await expect(buyer.locator(".book-none")).toContainText("斯诺克现在有空的，不用取号");
  await expect(buyer.locator('button[type="submit"]')).toHaveCount(0);
  await buyer.locator(".book-kind", { hasText: "中式八球" }).click();
  await buyer.locator('button[type="submit"]').click();
  await expect(buyer.locator(".problem").first()).toHaveText("请填称呼");
  await buyer.fill('input[name="name"]', "林小姐");
  await buyer.fill('input[name="phone"]', "604 555 0142");
  for (let n = 0; n < 3; n++) await buyer.getByRole("button", { name: "多一个人" }).click();
  await buyer.getByRole("button", { name: "取号", exact: true }).click();
  await expect(buyer).toHaveURL(NUMBER_URL);
  await expect(buyer.locator(".stage-title")).toHaveText("下一个就是你");
  await expect(buyer.locator(".line-no")).toHaveText("1");
  await expect(buyer.locator(".line-what")).toHaveText("中式八球 · 3 人");
  const theirs = buyer.url();
  // the code on the door scanned again: their number, not another
  await buyer.goto(`/tuan/s/${slug}/line`);
  await expect(buyer).toHaveURL(theirs);
  const after = await take(request, slug, "周老师", "0143");
  expect(after.no).toBe(2);

  // the desk: who waits, over the tables; the table closed, and the first of them called from its bill
  const page = await phone(browser, { session: SESSION.leader });
  await page.goto(`/tuan/my/s/${slug}/bookings`);
  await expect(row(page, "林小姐")).toContainText("3 人");
  await expect(page.locator(".board-line-head")).toContainText("2 组在等");
  const tile = page.locator(".board-room").first().locator(".board-tile").first();
  await tile.click();
  await page.getByRole("dialog").getByRole("button", { name: "结台" }).click();
  const next = page.getByRole("dialog").locator(".board-next");
  await expect(next).toContainText("有人在等：1 号，林小姐");

  // they've gone to look at other shops: home has their number, and says so there when it's called
  await buyer.getByRole("link", { name: "先去逛逛" }).click();
  await expect(buyer).toHaveURL(/\/tuan\/$/);
  await expect(buyer.locator(".mine-ticket", { hasText: "八号台球" })).toContainText("下一个就是你");
  await next.getByRole("button", { name: "叫号" }).click();
  await expect(page.locator(".toast")).toContainText("叫了 1 号，林小姐");
  await expect(row(page, "林小姐").getByRole("button", { name: "入座" })).toBeVisible();
  // (the free table is hers: the second in line isn't to be called yet)
  await expect(row(page, "周老师")).not.toHaveAttribute("data-ready", "");
  await lookAgain(buyer);
  const called = buyer.locator(".called");
  await expect(called).toContainText("到你了");
  await expect(buyer.locator(".mine-ticket", { hasText: "八号台球" })).toContainText("到你了");
  await called.getByRole("link").click();
  await expect(buyer).toHaveURL(theirs);
  await expect(called).toHaveCount(0);
  await expect(buyer.locator(".stage-title")).toHaveText("到你了");
  await expect(buyer.locator(".stage-line")).toContainText("去前台报 1 号，位置留到");

  // 入座: which table, and its clock starts under her name
  await row(page, "林小姐").getByRole("button", { name: "入座" }).click();
  await page.getByRole("dialog", { name: "1 号坐哪里" }).getByRole("button", { name: "1 号台" }).click();
  await expect(page.locator(".toast")).toContainText("1 号在 1 号台");
  await expect(tile).toHaveAttribute("data-state", "busy");
  await expect(row(page, "林小姐")).toHaveCount(0);
  await lookAgain(buyer);
  await expect(buyer.locator(".stage-title")).toHaveText("入座了，玩得开心");
  await buyer.goto("/tuan/me");
  await expect(buyer.locator(".mine-ticket", { hasText: "八号台球" })).toHaveCount(0);
  // a slip of the finger: the table's free again, and she's back at the front
  await tile.click();
  await expect(page.getByRole("dialog")).toContainText("林小姐");
  await page.keyboard.press("Escape");
  expect(await lineOf(request, slug)).toEqual(["1 seated", "2 waiting"]);
});

test("a long line: on the desk's phone the next few are over the tables, the rest a tap away", async ({ browser, request }) => {
  const slug = await hall(request);
  for (const n of [1, 2, 3, 4, 5, 6, 7]) await take(request, slug, `客人${n}`, `016${n}`);
  const page = await phone(browser, { session: SESSION.leader, viewport: { width: 390, height: 844 } });
  await page.goto(`/tuan/my/s/${slug}/bookings`);
  const rows = page.locator(".board-line > ul > li");
  await expect(rows).toHaveCount(3);
  await expect(rows.first()).toContainText("客人1");
  await fits(page, "a long line at the desk");
  await page.getByRole("button", { name: "后面还有 4 组" }).click();
  await expect(rows).toHaveCount(7);
  await page.getByRole("button", { name: "只看前几组" }).click();
  await expect(rows).toHaveCount(3);
  // one called stays up beside the next three
  await row(page, "客人1").getByRole("button", { name: "叫号" }).click();
  await expect(rows).toHaveCount(4);
  // on a computer the line stands beside the tables: all of it
  await page.setViewportSize({ width: 1280, height: 800 });
  await expect(rows).toHaveCount(7);
});

test("passed over and put back, given up, and written down at the desk", async ({ browser, request }) => {
  const slug = await hall(request);
  const buyer = await phone(browser, { extraHTTPHeaders: NET });
  await buyer.goto(`/tuan/s/${slug}/line`);
  await buyer.fill('input[name="name"]', "陈太");
  await buyer.fill('input[name="phone"]', "604 555 0144");
  await buyer.getByRole("button", { name: "取号", exact: true }).click();
  await expect(buyer).toHaveURL(NUMBER_URL);
  await take(request, slug, "Kevin", "0145");

  const page = await phone(browser, { session: SESSION.leader });
  await page.goto(`/tuan/my/s/${slug}/bookings`);
  await row(page, "陈太").getByRole("button", { name: "叫号" }).click();
  await expect(page.locator(".toast")).toContainText("叫了 1 号，陈太");
  await row(page, "陈太").getByRole("button", { name: "过号" }).click();
  await expect(page.locator(".toast")).toContainText("1 号过号了");
  await lookAgain(buyer);
  await expect(buyer.locator(".stage-title")).toHaveText("过号了");
  await expect(buyer.locator(".ticket-stamp")).toHaveText("过号");
  // she turns up after all: put back where she was, and her phone says so
  await page.locator(".board-line details summary").click();
  await page.locator(".waiter-gone").getByRole("button", { name: "排回来" }).click();
  await expect(row(page, "陈太")).toBeVisible();
  await lookAgain(buyer);
  await expect(buyer.locator(".stage-title")).toHaveText("下一个就是你");
  // …then gives up
  await buyer.getByRole("button", { name: "不等了" }).click();
  await buyer.getByRole("dialog", { name: "真的不等了？" }).getByRole("button", { name: "不等了" }).click();
  await expect(buyer.locator(".stage-title")).toHaveText("你不等了");
  await expect(buyer.getByRole("link", { name: "重新取号" })).toBeVisible();

  // someone with no phone in hand: a name is enough, and the kind there's a wait for is picked already
  await page.reload();
  await expect(row(page, "陈太")).toHaveCount(0);
  await page.getByRole("button", { name: "帮客人取号" }).click();
  const add = page.getByRole("dialog", { name: "帮客人取号" });
  await expect(add.getByRole("button", { name: "中式八球" })).toHaveAttribute("aria-pressed", "true");
  await add.locator('input[name="name"]').fill("赵先生");
  await add.getByRole("button", { name: "取号" }).click();
  await expect(page.locator(".toast")).toContainText("赵先生是 3 号");
  // how to reach whoever left a number
  await row(page, "Kevin").locator(".minding-what").click();
  const card = page.getByRole("dialog", { name: "2 号 · Kevin" });
  await expect(card.getByRole("link", { name: "打电话" })).toHaveAttribute("href", "tel:+16045550145");
  await expect(card.getByRole("link", { name: "发短信" })).toHaveAttribute("href", /^sms:\+16045550145\?&body=.*%2Ftuan%2Fq%2F/);
  expect(await lineOf(request, slug)).toEqual(["1 left", "2 waiting", "3 waiting"]);
});

test("at an example hall a visitor is called in seconds, and its board can be played with", async ({ browser, request }) => {
  const slug = await hall(request, {}, true);
  const buyer = await phone(browser, { extraHTTPHeaders: NET });
  await buyer.goto(`/tuan/s/${slug}/line?kind=snooker`);
  await buyer.getByRole("button", { name: "帮我填一个" }).click();
  await buyer.getByRole("button", { name: "取号", exact: true }).click();
  await expect(buyer.locator(".line-no")).toHaveText("13");
  await expect(buyer.locator(".stage-title")).toHaveText(/^(前面还有 [12] 组|下一个就是你)$/);
  await expect(buyer.locator(".stage-title")).toHaveText("到你了", { timeout: 30_000 });

  const page = await phone(browser);
  const sent: string[] = [];
  page.on("request", (one) => void (one.method() !== "GET" && one.url().includes("/tuan/api/my/") && sent.push(one.url())));
  await page.goto(`/tuan/my/s/${slug}/bookings?look=${slug}`);
  await row(page, "周老师").getByRole("button", { name: "叫号" }).click();
  await expect(row(page, "周老师").getByRole("button", { name: "入座" })).toBeVisible();
  await page.locator(".toast").getByRole("button", { name: "撤销" }).click();
  await expect(row(page, "周老师").getByRole("button", { name: "叫号" })).toBeVisible();
  expect(sent).toEqual([]);
});

test("on a tablet at the desk, whoever waits stands beside the tables, in sight however far down", async ({ browser, request }) => {
  const slug = await hall(request, { kinds: [{ id: "pool", name: "中式八球", note: "", count: 1, price: 1800, seats: 6, minutes: null }, { id: "nine", name: "美式九球", note: "", count: 40, price: 1800, seats: 6, minutes: null }] });
  await take(request, slug, "周老师", "0146");
  const page = await phone(browser, { viewport: { width: 1024, height: 768 }, session: SESSION.leader });
  await page.goto(`/tuan/my/s/${slug}/bookings`);
  await expect(row(page, "周老师")).toBeVisible();
  const box = async (what: string) => (await page.locator(what).first().boundingBox())!;
  const [tables, line] = [await box(".board-view"), await box(".board-line")];
  expect(tables.x + tables.width).toBeLessThan(line.x);
  await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
  await expect(row(page, "周老师").getByRole("button", { name: "叫号" })).toBeInViewport({ ratio: 1 });
  await expect(page.getByRole("button", { name: "记一笔预约" })).toBeInViewport({ ratio: 1 });
  await fits(page, "the board on a tablet");
  // held upright, it's as on a phone: the button along the foot
  await page.setViewportSize({ width: 768, height: 1024 });
  await expect(page.locator(".dock").getByRole("button", { name: "记一笔预约" })).toBeVisible();
  await fits(page, "the board on a tablet, upright");
});

test("every page of it fits the narrowest phone, in both languages", async ({ browser, request }) => {
  test.slow();
  const slug = await hall(request, {
    kinds: [
      { id: "pool", name: "中式八球（靠窗，安静，适合练球的）", note: "球杆和手套前台都有，免费借用，用完放回原处就好", count: 1, price: 188_888, seats: 60, minutes: null },
      { id: "snooker", name: "Professional Snooker 12ft", note: "", count: 1, price: null, seats: 1, minutes: 90 },
    ],
  });
  for (let n = 0; n < 9; n++) await take(request, slug, n ? `客人 ${n}` : "Christopher Montgomery-Williams", `017${n}`, { people: 12 });
  for (const [at, lang] of (["zh-CN", "en-CA"] as const).entries()) {
    const where = (what: string) => `${what} (${lang})`;
    const buyer = await phone(browser, { viewport: { width: 320, height: 640 }, locale: lang, extraHTTPHeaders: NET });
    await buyer.goto(`/tuan/s/${slug}`);
    await expect(buyer.locator(".wait-here")).toBeVisible();
    await fits(buyer, where("the shop's page"));
    await buyer.locator(".wait-here a").click();
    await expect(buyer.locator(".book-kind").first()).toBeVisible();
    await buyer.fill('input[name="name"]', "Alexandria Papadopoulos");
    await buyer.fill('input[name="phone"]', `604 555 018${at}`);
    await fits(buyer, where("taking a number"));
    await buyer.locator('button[type="submit"]').click();
    await expect(buyer.locator(".queue")).toBeVisible();
    await fits(buyer, where("the number"));
    await buyer.goto("/tuan/me");
    await expect(buyer.locator(".mine-ticket")).toBeVisible();
    await fits(buyer, where("我的"));

    const page = await phone(browser, { viewport: { width: 320, height: 640 }, locale: lang, session: SESSION.leader });
    await page.goto(`/tuan/my/s/${slug}/bookings`);
    // (whoever comes after the next three is a tap away)
    await expect(page.locator(".board-line > ul > li").first()).toBeVisible();
    if (await page.locator(".board-line-more").count()) await page.locator(".board-line-more").click();
    await row(page, "Alexandria").locator(".minding-acts .btn").click();
    await expect(row(page, "Alexandria").locator(".btn-primary")).toBeVisible();
    await fits(page, where("the board's line"));
    await lookAgain(buyer);
    await expect(buyer.locator(".called")).toBeVisible();
    await fits(buyer, where("called, over another page"));
    await buyer.locator(".called a").click();
    await expect(buyer.locator(".ticket[data-called]")).toBeVisible();
    await fits(buyer, where("the number, called"));
    await row(page, "Christopher").locator(".minding-what").click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await fits(page, where("one of them"));
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await page.locator(".board-line-head .link-btn").click();
    await expect(page.getByRole("dialog").locator("form")).toBeVisible();
    await fits(page, where("writing one down"));
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await row(page, "Alexandria").locator(".btn-quiet").click();
    await page.locator(".board-line details summary").click();
    await fits(page, where("one passed over"));
  }
});
