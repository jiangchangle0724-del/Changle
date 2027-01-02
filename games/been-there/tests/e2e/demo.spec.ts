// The one-phone demo (/trip/demo): the whole room runs in the page, and one device plays every team
// of people. Rio's samba there: the ready card waits for Start for as long as it takes (a room of
// phones starts it by itself after a minute; here nobody else is kept waiting), then the countdown,
// the lesson, and the computer teams' scores.
import { devices, expect, test } from "@playwright/test";
import { TIMING } from "../../src/room/protocol";
import { closeAll, newPhone, tap } from "./phones";

test.afterEach(closeAll);

const ROLL = '.decide[data-kind="roll"]:not(.waiting) .btn.primary:not(.off)';
/** The demo's clocks, as a test sets them (`window.__demoTest`). */
const SPEED = 0.3;

test("一台手机：落到里约说跳，准备卡一直等开始键；按了倒数，老师教完，电脑队打分", async ({ browser }) => {
  test.setTimeout(150_000);
  const { defaultBrowserType: _ignored, ...iphone } = devices["iPhone 13"];
  const p = await newPhone(browser, "一台", { ...iphone, locale: "zh-CN" });
  // Our team is made first, so it throws first: 4 + 5 from Departure, Rio.
  await p.ctx.addInitScript(`window.__demoTest = { dice: [4, 5], speed: ${SPEED} };`);
  await p.page.goto("/trip/demo");
  await p.page.getByRole("button", { name: "开始", exact: true }).click();
  await expect(p.page.locator(".game")).toBeVisible({ timeout: 15_000 });
  await p.page.locator(ROLL).click({ timeout: 15_000 });
  const yes = p.page.locator('.decide[data-kind="dance"]:not(.waiting) .btn.primary:not(.off)');
  await expect(yes).toBeVisible({ timeout: 15_000 });
  await yes.click();

  const card = p.page.locator(".samba.samba-full.ready");
  await expect(card).toBeVisible({ timeout: 5_000 });
  await expect(card.locator(".samba-cue")).toHaveText("准备跳桑巴");
  await expect(card.locator(".haptic-btn")).toHaveText("开始");
  // Well past the minute after which a room of phones starts it by itself: still the card, and no
  // countdown to a start of its own on it.
  await p.page.waitForTimeout(TIMING.danceReady * SPEED + 3_000);
  await expect(p.page.locator(".samba")).toHaveAttribute("data-phase", "ready");
  await expect(card).not.toContainText("自动开始");

  await card.locator(".haptic-btn").click();
  await expect(p.page.locator(".samba"), "the countdown, then the lesson").toHaveAttribute("data-phase", "dance", { timeout: 8_000 });
  // One teacher on the one phone: the judges' small one isn't running under the full screen.
  await expect(p.page.locator(".samba")).toHaveCount(1);
  await expect(p.page.locator(".samba-small")).toHaveCount(0);
  // The lesson plays out, the computer teams score it, and the team is asked whether to buy Rio.
  await expect(p.page.locator('.decide[data-kind="buy"]:not(.waiting)')).toBeVisible({ timeout: (TIMING.dance + TIMING.vote) * SPEED + 15_000 });
  await expect(p.page.locator(".samba")).toHaveCount(0);
  expect(p.errors).toEqual([]);
});

test("说了跳又不想跳，一点就直接打分；电脑队跳的时候，不用等它跳完就能打", async ({ browser }) => {
  test.setTimeout(150_000);
  const { defaultBrowserType: _ignored, ...iphone } = devices["iPhone 13"];
  const p = await newPhone(browser, "一台", { ...iphone, locale: "zh-CN" });
  // Everybody's first throw goes to Rio, ours first.
  await p.ctx.addInitScript(`window.__demoTest = { dice: [4, 5, 4, 5, 4, 5, 4, 5], dropEvery: 99 };`);
  await p.page.goto("/trip/demo");
  await p.page.getByRole("button", { name: "开始", exact: true }).click();
  await expect(p.page.locator(".game")).toBeVisible({ timeout: 15_000 });
  await p.page.locator(ROLL).click({ timeout: 15_000 });
  await p.page.locator('.decide[data-kind="dance"]:not(.waiting) .btn.primary:not(.off)').click({ timeout: 15_000 });
  const card = p.page.locator(".samba.samba-full.ready");
  await expect(card).toBeVisible({ timeout: 5_000 });
  const skip = card.getByRole("button", { name: "不跳了，直接打分" });
  expect((await skip.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await skip.tap();
  // (no countdown, no lesson: the computers score it, and the question is whether to buy Rio)
  await expect(p.page.locator(".samba")).toHaveCount(0, { timeout: 3_000 });
  await expect(p.page.locator('.decide[data-kind="buy"]:not(.waiting)')).toBeVisible({ timeout: 8_000 });
  await p.page.locator('.decide[data-kind="buy"] .btn.primary').click();

  // A computer's dance, ten seconds of it: its judges' buttons are there from the start, and one tap is the end of it.
  const scores = p.page.locator('.decide[data-kind="scores"]:not(.waiting) .grid5 .btn');
  await expect
    .poll(async () => ((await scores.count()) ? true : void (await p.page.evaluate(() => document.querySelector<HTMLElement>('.decide[data-kind="end"]:not(.waiting) .btn.primary:not(.off)')?.click()))), { timeout: 60_000, intervals: [100] })
    .toBe(true);
  await expect(p.page.locator(".samba-small")).toHaveAttribute("data-phase", "dance");
  await expect(scores.nth(7)).toBeEnabled();
  await expect(p.page.locator('.decide[data-kind="scores"] .ask')).toContainText("打分");
  const at = Date.now();
  await scores.nth(7).tap();
  await expect(p.page.locator(".samba")).toHaveCount(0, { timeout: 5_000 });
  expect(Date.now() - at).toBeLessThan(5_000);
  expect(p.errors).toEqual([]);
});

test("买下一座城，火花和灰尘落定以后就从棋盘上拿走：只留牌子，玩多久也不越堆越多", async ({ browser }) => {
  test.setTimeout(90_000);
  const { defaultBrowserType: _ignored, ...iphone } = devices["iPhone 13"];
  const p = await newPhone(browser, "一台", { ...iphone, locale: "zh-CN" });
  await p.ctx.addInitScript(`window.__demoTest = { dice: [1, 2], dropEvery: 99 };`);
  await p.page.goto("/trip/demo");
  await p.page.getByRole("button", { name: "开始", exact: true }).click();
  await expect(p.page.locator(".game")).toBeVisible({ timeout: 15_000 });
  const mine = p.page.locator('.sp[data-at="3"]');
  const buy = p.page.locator('.decide[data-kind="buy"]:not(.waiting) .btn.primary:not(.off)');
  // (Cape Town asks its own question first)
  await expect.poll(async () => ((await buy.count()) ? true : void (await tap(p, { skip: ["buy"] }))), { timeout: 40_000, intervals: [100] }).toBe(true);
  await buy.click();
  await expect(mine.locator(".spark")).toHaveCount(8, { timeout: 5_000 });
  await expect(mine.locator(".owned.stamp-in")).toHaveCount(1);
  await expect(mine.locator(".spark, .stamp-ring, .om-shadow.fresh, .owned.stamp-in")).toHaveCount(0, { timeout: 12_000 });
  // (the chip lies where it came down, its own size)
  await expect(mine.locator(".owned")).toHaveCount(1);
  expect(["none", "matrix(1, 0, 0, 1, 0, 0)"]).toContain(await mine.locator(".owned").evaluate((e) => getComputedStyle(e).transform));
  expect(p.errors).toEqual([]);
});
