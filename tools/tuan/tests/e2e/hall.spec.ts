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
  await expect(page.getByRole("link", { name: "免费开一家" }).first()).toHaveAttribute("href", "/tuan/my/apply");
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
