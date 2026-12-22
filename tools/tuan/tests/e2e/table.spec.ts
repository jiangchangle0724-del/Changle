import { readFileSync } from "node:fs";
import { expect, test, type APIRequestContext, type Page } from "@playwright/test";
import type { CodesSetup } from "../../src/api.ts";
import { SESSION } from "../accounts.ts";
import { as, fits, phone, putAway, word } from "./help.ts";

test.afterEach(putAway);

// 桌码 (T91): a code on every table of a hall. Whoever plays there scans it, sees the clock and what it comes to, and
// asks for a drink or for the bill; the desk brings it with one tap, and it's on the bill. The shop writes the list and
// prints the codes. Open around the clock here, so the tests don't mind the hour. Made-up people only.

/** (what tables ask for is counted by network: these come from one of their own) */
const NET = { "cf-connecting-ip": "198.51.100.84" };
const HALL = {
  on: true,
  unit: "table",
  shared: 0,
  kinds: [
    { id: "pool", name: "中式八球", note: "", count: 4, price: 1800, seats: 6, minutes: null },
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
  billStep: 30,
  billLeast: 60,
  address: "",
  note: "",
};
const MENU = [
  { id: "coke", name: "可乐", price: 250 },
  { id: "nuts", name: "花生", price: 400 },
  { id: "beer", name: "啤酒", price: 700, out: true },
];
const key = () => `${word()}${word()}${word()}`;
/** A hall, and the few characters that are in its tables' addresses ("" while it has no codes). */
async function hall(request: APIRequestContext, { demo = false, codes = true } = {}): Promise<{ slug: string; mark: string }> {
  const slug = `table-${word()}`;
  const made = await request.post("/tuan/api/admin/shops", { headers: as(SESSION.owner), data: { slug, demo, name: "八号台球（测试）", kind: "play", contact: "微信 hall-test", members: ["leader@example.com"] } });
  expect(made.status(), await made.text()).toBe(200);
  const saved = await request.post(`/tuan/api/my/shops/${slug}/booking`, { headers: as(SESSION.leader), data: HALL });
  expect(saved.status(), await saved.text()).toBe(200);
  if (!codes) return { slug, mark: "" };
  const listed = await request.post(`/tuan/api/my/shops/${slug}/codes`, { headers: as(SESSION.leader), data: { on: true, menu: MENU } });
  expect(listed.status(), await listed.text()).toBe(200);
  return { slug, mark: ((await listed.json()) as CodesSetup).codes!.mark };
}
/** Looked at again, as when the phone comes out of a pocket: it reads how things stand at once. */
const lookAgain = (page: Page) => page.evaluate(() => void document.dispatchEvent(new Event("visibilitychange")));

test("scanned at a table: the clock and what it comes to, a drink the desk brings with one tap, and the bill with it on", async ({ browser, request }) => {
  const { slug, mark } = await hall(request);
  const guest = await phone(browser, { extraHTTPHeaders: NET });
  await guest.goto(`/tuan/s/${slug}/${mark}-pool-2`);
  await expect(guest.getByRole("heading", { level: 1 })).toHaveText("2 号台");
  await expect(guest.locator(".felt")).toContainText("还没开始计时");
  await expect(guest.getByRole("button", { name: "想加时" })).toHaveCount(0);
  await expect(guest.locator(".table-menu li", { hasText: "啤酒" })).toContainText("没有了");
  await fits(guest, "a table nobody has started");

  // the desk starts its clock: 1 hour
  const opened = await request.post(`/tuan/api/my/shops/${slug}/bookings`, { headers: as(SESSION.leader), data: { key: key(), kind: "pool", place: 2, walkin: true, minutes: 60 } });
  expect(opened.status(), await opened.text()).toBe(201);
  await lookAgain(guest);
  await expect(guest.getByRole("timer")).toBeVisible();
  await expect(guest.locator(".felt")).toContainText("到现在 $");

  // two cokes: one tap each, sent with one more
  await guest.getByRole("button", { name: "要一份 可乐" }).click();
  await guest.getByRole("button", { name: "多一份 可乐" }).click();
  await fits(guest, "two of something, not sent yet");
  await guest.getByRole("button", { name: "送到 2 号台 · $5.00" }).click();
  await expect(guest.locator(".table-wanted li")).toContainText("可乐 ×2");
  await expect(guest.locator(".table-wanted .chip")).toHaveText("马上来");
  await expect(guest.locator(".dock")).toHaveCount(0);

  const desk = await phone(browser, { session: SESSION.leader });
  await desk.goto(`/tuan/my/s/${slug}/bookings`);
  const wants = desk.getByRole("region", { name: "桌上叫的" });
  await expect(wants.locator("li")).toHaveCount(1);
  await expect(wants).toContainText("2 号台");
  await fits(desk, "the desk, with a table that wants something");
  await wants.getByRole("button", { name: "送到了" }).click();
  await expect(desk.locator(".toast")).toContainText("可乐 ×2，记在 2 号台的账上了");
  await expect(wants).toHaveCount(0);

  await lookAgain(guest);
  await expect(guest.locator(".table-wanted .chip")).toHaveText("送到了");
  await guest.locator(".felt-check summary").click();
  await expect(guest.locator(".felt-check li").last()).toContainText("可乐 ×2");
  await expect(guest.locator(".felt-check li").last()).toContainText("$5.00");
  await fits(guest, "what the bill is so far");

  // the bill: asked for here, settled there
  await guest.getByRole("button", { name: "结账" }).click();
  await expect(guest.getByRole("button", { name: "结账" })).toHaveAttribute("aria-pressed", "true");
  await lookAgain(desk);
  await expect(wants).toContainText("想结账");
  await wants.getByRole("button", { name: "去结账" }).click();
  const sheet = desk.getByRole("dialog", { name: "中式八球 · 2 号台" });
  await sheet.getByRole("button", { name: "结台" }).click();
  await expect(sheet.locator(".bill-pieces")).toContainText("可乐 ×2");
  await expect(sheet.locator(".board-total")).toBeVisible();
  await fits(desk, "the bill, with what they drank on it");
  await expect(wants).toHaveCount(0);
  await lookAgain(guest);
  await expect(guest.locator(".felt")).toContainText("结好了");
  await expect(guest.getByRole("link", { name: "下次先约好位置" })).toHaveAttribute("href", `/tuan/s/${slug}/book`);
});

test("there's none left, and a table nobody has started: both from the table's own sheet", async ({ browser, request }) => {
  const { slug, mark } = await hall(request);
  const asked = await request.post(`/tuan/api/shops/${slug}/table/${mark}-pool-1`, { headers: NET, data: { key: key(), what: "order", lines: [{ id: "nuts", n: 1 }] } });
  expect(asked.status(), await asked.text()).toBe(201);
  expect((await request.post(`/tuan/api/shops/${slug}/table/${mark}-pool-1`, { headers: NET, data: { key: key(), what: "help" } })).status()).toBe(201);
  const desk = await phone(browser, { session: SESSION.leader });
  await desk.goto(`/tuan/my/s/${slug}/bookings`);
  const wants = desk.getByRole("region", { name: "桌上叫的" });
  await expect(wants.locator("li")).toHaveCount(2);
  await wants.locator(".minding-what").first().click();
  const sheet = desk.getByRole("dialog", { name: "中式八球 · 1 号台" });
  await fits(desk, "a free table's sheet, with what's wanted there");
  await sheet.getByRole("button", { name: "没有了" }).click();
  await expect(sheet.locator(".sheet-wants li")).toHaveCount(1);
  const guest = await phone(browser, { extraHTTPHeaders: NET });
  await guest.goto(`/tuan/s/${slug}/${mark}-pool-1`);
  await expect(guest.locator(".table-wanted .chip")).toHaveText("没有了");
  // (someone is on the way: it says so already)
  await expect(guest.getByRole("button", { name: "叫人过来" })).toHaveAttribute("aria-pressed", "true");
});

test("the shop writes what may be asked for and prints the codes; new ones end the old", async ({ browser, request }) => {
  const { slug } = await hall(request, { codes: false });
  const page = await phone(browser, { session: SESSION.leader });
  await page.goto(`/tuan/my/s/${slug}/booking`);
  await page.getByRole("link", { name: "桌上的码" }).click();
  await expect(page).toHaveURL(`/tuan/my/s/${slug}/codes`);
  await page.getByRole("button", { name: "加一样" }).click();
  const sheet = page.getByRole("dialog");
  await sheet.getByLabel("叫什么").fill("可乐");
  await sheet.getByLabel("多少钱").fill("2.5");
  await sheet.getByRole("button", { name: "再加一样" }).click();
  await expect(sheet.getByLabel("叫什么")).toHaveValue("");
  await sheet.getByLabel("叫什么").fill("花生");
  await sheet.getByLabel("多少钱").fill("4");
  await sheet.getByRole("button", { name: "好了" }).click();
  await expect(page.locator(".board-row")).toHaveCount(2);
  await expect(page.locator(".board-row").first()).toContainText("$2.50");
  await page.getByRole("button", { name: "做好我的桌码" }).click();

  // five tables: one page, as a picture and as a PDF
  await expect(page.locator(".poster-img")).toBeVisible();
  await fits(page, "the codes' settings");
  const saving = page.waitForEvent("download");
  await page.getByRole("button", { name: "存成 PDF 去打印" }).click();
  const file = await saving;
  expect(file.suggestedFilename()).toMatch(/^八号台球（测试）[ _]桌上的码\.pdf$/);
  const pdf = readFileSync(await file.path());
  expect(pdf.subarray(0, 5).toString("latin1")).toBe("%PDF-");
  expect(pdf.includes("/Type /Pages /Count 1 ")).toBe(true);

  // what one opens; and the old ones after new ones are made
  const first = (await page.getByRole("link", { name: "看客人扫了看到什么" }).getAttribute("href"))!;
  expect(first).toMatch(new RegExp(`^/tuan/s/${slug}/[2-9a-hjkmnp-z]{4}-pool-1$`));
  await page.getByRole("button", { name: "换一套新的码" }).click();
  const sure = page.getByRole("dialog", { name: "换一套新的码？" });
  await sure.getByRole("button", { name: "换一套新的" }).click();
  await expect(sure).toHaveCount(0);
  await expect(page.getByRole("link", { name: "看客人扫了看到什么" })).not.toHaveAttribute("href", first);
  await expect(page.locator(".board-row")).toHaveCount(2);
  const guest = await phone(browser, { extraHTTPHeaders: NET });
  await guest.goto(first);
  await expect(guest.getByText("这个码不能用了")).toBeVisible();
  await page.getByRole("link", { name: "看客人扫了看到什么" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("1 号台");
});

test("at an example hall what's asked for comes by itself, on this phone only; and the shop's side is a tap away", async ({ browser, request }) => {
  const { slug, mark } = await hall(request, { demo: true });
  const guest = await phone(browser, { extraHTTPHeaders: NET });
  await guest.goto(`/tuan/s/${slug}/${mark}-pool-1`);
  await guest.getByRole("button", { name: "要一份 花生" }).click();
  await guest.getByRole("button", { name: "送到 1 号台 · $4.00" }).click();
  await expect(guest.locator(".table-wanted .chip")).toHaveText("马上来");
  await expect(guest.locator(".table-wanted .chip")).toHaveText("送到了", { timeout: 15_000 });
  await guest.reload();
  await expect(guest.locator(".felt")).toBeVisible();
  await expect(guest.locator(".table-wanted")).toHaveCount(0);
  await guest.getByRole("link", { name: "看店里那边" }).click();
  await expect(guest.locator(".board-tile").first()).toBeVisible();
});
