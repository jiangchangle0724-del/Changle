import { expect, test, type APIRequestContext, type Page } from "@playwright/test";
import type { LinePage } from "../../src/api.ts";
import { SESSION } from "../accounts.ts";
import { as, fits, phone, putAway, word } from "./help.ts";

test.afterEach(putAway);

// 店里的大屏 (T87; Steve, 2026-12-21: 朋友的台球厅，人来了没位置): the screen on a hall's wall. Whoever comes in sees
// which tables are free and the code to scan; a number the desk calls comes up large and is read out loud. Nobody
// signs in for it, and it says no names. Open around the clock here, so the tests don't mind the hour. Made-up
// people only.

/** (numbers are counted by network, so many a day: these come from one of their own) */
const NET = { "cf-connecting-ip": "198.51.100.82" };
const HALL = {
  on: true,
  unit: "table",
  shared: 0,
  kinds: [
    { id: "pool", name: "中式八球", note: "", count: 2, price: 1800, seats: 6, minutes: null },
    { id: "snooker", name: "斯诺克", note: "", count: 1, price: 2500, seats: 4, minutes: null },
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
/** A hall whose snooker table is taken for the next hour. */
async function hall(request: APIRequestContext, more: Record<string, unknown> = {}): Promise<string> {
  const slug = `screen-${word()}`;
  const made = await request.post("/tuan/api/admin/shops", { headers: as(SESSION.owner), data: { slug, name: "八号台球（测试）", kind: "play", contact: "微信 hall-test", members: ["leader@example.com"] } });
  expect(made.status(), await made.text()).toBe(200);
  const saved = await request.post(`/tuan/api/my/shops/${slug}/booking`, { headers: as(SESSION.leader), data: { ...HALL, ...more } });
  expect(saved.status(), await saved.text()).toBe(200);
  const taken = await request.post(`/tuan/api/my/shops/${slug}/bookings`, { headers: as(SESSION.leader), data: { key: key(), kind: "snooker", place: 1, walkin: true, minutes: 60 } });
  expect(taken.status(), await taken.text()).toBe(201);
  return slug;
}
async function take(request: APIRequestContext, slug: string, name: string, tail: string): Promise<string> {
  const sent = await request.post(`/tuan/api/shops/${slug}/line`, { headers: NET, data: { key: key(), kind: "snooker", people: 2, name, phone: `604555${tail}` } });
  expect(sent.status(), await sent.text()).toBe(201);
  return ((await sent.json()) as LinePage).ticket.code;
}
const desk = async (request: APIRequestContext, code: string, move: string) => expect((await request.post(`/tuan/api/my/line/${code}`, { headers: as(SESSION.leader), data: { do: move } })).ok()).toBe(true);
/** Looked at again, as when the TV comes back on: it reads the line at once. */
const lookAgain = (page: Page) => page.evaluate(() => void document.dispatchEvent(new Event("visibilitychange")));

const TV = { width: 1280, height: 720 };

test("a TV on the wall: the free tables, and a number called comes up large and is read out in both languages", async ({ browser, request }) => {
  const slug = await hall(request);
  const page = await phone(browser, { viewport: TV });
  // (what it says out loud is written down here in place of a voice)
  await page.addInitScript(() => {
    const said: [string, string][] = [];
    class Line {
      lang = "";
      constructor(public text: string) {}
    }
    Object.assign(window, { said });
    // (a test asking the page anything counts as a touch, in Chromium: here only a click does)
    Object.defineProperty(navigator, "userActivation", { configurable: true, value: { hasBeenActive: false } });
    Object.defineProperty(window, "SpeechSynthesisUtterance", { configurable: true, value: Line });
    Object.defineProperty(window, "speechSynthesis", { configurable: true, value: { getVoices: () => [], speak: (line: Line) => line.text && said.push([line.lang, line.text]) } });
  });
  const said = () => page.evaluate(() => (window as unknown as { said: [string, string][] }).said);

  const [first, second] = [await take(request, slug, "周老师", "0191"), await take(request, slug, "林小姐", "0192")];
  // called before anybody turned the screen on: shown, not said
  await desk(request, first, "call");
  // (the address as it's typed on a TV; nobody signs in)
  await page.goto(`/tuan/s/${slug}/screen`);
  await expect(page).toHaveURL(`/tuan/my/s/${slug}/screen`);
  await expect(page.getByRole("heading", { name: "八号台球（测试）" })).toBeVisible();
  await expect(page.locator(".screen-free")).toContainText("现在空 2 张台");
  await expect(page.locator(".screen-tiles li")).toHaveText(["1空", "2空", "1用着"]);
  await expect(page.locator(".screen-no")).toHaveText("1");
  await expect(page.locator(".screen-waiting")).toContainText("2");
  await expect(page.locator(".screen-scan")).toContainText("扫码取号");
  await expect(page.locator(".screen-scan .qr svg")).toBeVisible();
  await fits(page, "the screen on a TV");
  await expect(page.locator(".screen-note")).toHaveText("点一下屏幕，叫号会念出来");
  await page.mouse.click(640, 400);
  await expect(page.locator(".screen-note")).toHaveCount(0);
  expect(await said()).toEqual([]);

  await desk(request, second, "call");
  await lookAgain(page);
  await expect(page.locator(".screen-no")).toHaveText("2");
  await expect(page.locator(".screen-call")).toContainText("请到前台");
  await expect(page.locator(".screen-others")).toContainText("1");
  await expect.poll(said).toEqual([["zh-CN", "请2号到前台"], ["en-CA", "Number 2, please come to the front desk"]]);
  // nobody's name, in the page or in what it was sent
  await expect(page.locator("body")).not.toContainText(/周老师|林小姐/);
  // (the numbers whole, or alone: a time in milliseconds may well have those four digits in it)
  expect(await (await request.get(`/tuan/api/shops/${slug}/screen`)).text()).not.toMatch(/周老师|林小姐|555[ -]?019[12]|"019[12]"/);

  // both sat down: the code has the side to itself
  await desk(request, first, "seat");
  await desk(request, second, "seat");
  await lookAgain(page);
  await expect(page.locator(".screen-call")).toHaveCount(0);
  await expect(page.locator(".screen-waiting")).toContainText("没人在等");
});

test("opened from the shop's settings: what it's for, the address for the TV; and it fits a tablet and a phone", async ({ browser, request }) => {
  const slug = await hall(request);
  const page = await phone(browser, { session: SESSION.leader, viewport: { width: 820, height: 1180 } });
  // (where a browser really fills the screen, its window can't be given another size: here it only says it has)
  await page.addInitScript(() => {
    Element.prototype.requestFullscreen = () => Promise.resolve();
  });
  await page.goto(`/tuan/my/s/${slug}/booking`);
  await page.getByRole("link", { name: "店里的大屏" }).click();
  const intro = page.getByRole("dialog", { name: "店里的大屏" });
  await expect(intro).toContainText(`/tuan/s/${slug}/screen`);
  await intro.getByRole("button", { name: "在这台上全屏显示" }).click();
  await expect(intro).toHaveCount(0);
  await expect(page.locator(".screen-tiles li")).toHaveCount(3);
  await fits(page, "the screen on a tablet standing up");
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.locator('.screen[data-lies="phone"]')).toBeVisible();
  await fits(page, "the screen on a phone");
  await page.getByRole("link", { name: "返回" }).click();
  await expect(page).toHaveURL(`/tuan/my/s/${slug}/booking`);
});

test("a big place, a shut one and one that takes no bookings: a line a kind, when it opens, and that there's nothing to show", async ({ browser, request }) => {
  const kinds = ["小包", "中包", "大包", "豪华包厢"].map((name, at) => ({ id: `room${at}`, name, note: "", count: 40, price: 3800 + at * 2000, seats: 8, minutes: null }));
  const big = await hall(request, { unit: "room", kinds: [...kinds, HALL.kinds[1]] });
  const page = await phone(browser, { viewport: TV });
  await page.goto(`/tuan/s/${big}/screen`);
  await expect(page.locator(".screen-free")).toContainText("现在空 160 间房");
  await expect(page.locator(".screen-tiles")).toHaveCount(0);
  await expect(page.locator(".screen-kind").first()).toContainText("40 / 40");
  await fits(page, "a big place's screen");

  const now = new Date(Date.now() - 7 * 3_600_000).getUTCHours();
  const shut = { from: ((now + 3) % 24) * 60, to: ((now + 3) % 24) * 60 + 60 };
  const saved = await request.post(`/tuan/api/my/shops/${big}/booking`, { headers: as(SESSION.leader), data: { ...HALL, week: HALL.week.map(() => shut) } });
  expect(saved.status(), await saved.text()).toBe(200);
  await lookAgain(page);
  await expect(page.locator(".screen-free")).toContainText("休息中");
  await expect(page.locator(".screen-scan")).toContainText("扫码预约");

  const off = await request.post(`/tuan/api/my/shops/${big}/booking`, { headers: as(SESSION.leader), data: { ...HALL, on: false } });
  expect(off.status(), await off.text()).toBe(200);
  await lookAgain(page);
  await expect(page.getByText("这家店没开在线预约")).toBeVisible();
});
