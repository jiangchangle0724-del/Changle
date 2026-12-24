// A round is played sideways, on a phone whose page never turns too (locked upright, or in WeChat): its picture lies
// on its side in the page (src/client/turned.ts), and is the same picture as on a phone held sideways.
import { expect, type Page } from "@playwright/test";
import { glassOf, newRoom, noErrors, phone, shot, test, until, view } from "./helpers";

const UPRIGHT = { width: 390, height: 844 };
const isTurned = (page: Page) => page.evaluate(() => document.documentElement.classList.contains("is-turned"));
/** Where things are in the picture (to the pixel), whichever way it lies. */
const boxes = (page: Page, what: string) =>
  page.evaluate((selector) => {
    const turned = document.documentElement.classList.contains("is-turned");
    return Object.fromEntries(
      [...document.querySelectorAll(selector)].flatMap((el, index) => {
        const box = el.getBoundingClientRect();
        if (!box.width || !box.height) return [];
        const { x, y, w, h } = turned ? { x: box.top, y: innerWidth - box.right, w: box.height, h: box.width } : { x: box.left, y: box.top, w: box.width, h: box.height };
        return [[`${index} ${el.className}`, [x, y, w, h].map(Math.round).join(" ")]];
      })
    );
  }, what);
/** (Playwright's WebKit doesn't call itself a touch screen: there's no telling it's a phone) */
const touchScreen = (page: Page) => page.evaluate(() => matchMedia("(pointer: coarse)").matches);
const mine = async (page: Page) => (await view(page))!.game!.avatars.find((avatar) => avatar.me)!;

test("a round on a phone locked upright lies on its side: the same picture as sideways, and the stick goes the thumb's way", async ({ browser, browserName }) => {
  const kev = await phone(browser, "Kev", "zh", { size: UPRIGHT });
  const mia = await phone(browser, "Mia", "zh");
  for (const page of [kev, mia]) await page.goto("/hide/practice?arena=plaza&flat=1");
  test.skip(!(await touchScreen(kev)), "this browser doesn't call itself a touch screen");
  for (const page of [kev, mia]) await until(page, (v) => v.phase === "playing" && !!v.game?.me);
  expect([await isTurned(kev), await isTurned(mia)]).toEqual([true, false]);
  await expect(kev.locator(".turn-hint")).toHaveText("手机横过来拿");
  await expect(mia.locator(".turn-hint")).toHaveCount(0);
  await shot(kev, "phone-turned");
  await expect(kev.locator(".turn-hint")).toHaveCount(0, { timeout: 8_000 });
  const frame = ".room-play, .play-hud, .hud-btn, .heads, .hud-clock, .stick, .stick__ring, .move-btn";
  expect(await boxes(kev, frame)).toEqual(await boxes(mia, frame));
  // the menu too, over it
  for (const page of [kev, mia]) {
    await page.getByRole("button", { name: "暂停" }).click();
    await expect(page.locator(".sheet.is-open")).toBeVisible();
    await expect.poll(() => page.locator(".sheet.is-open").evaluate((sheet) => sheet.getAnimations().length)).toBe(0);
  }
  // (as far as the line about how many pictures a second each draws: what it says is as high as its words)
  expect(await boxes(kev, ".sheet, .sheet-title, .menu-pause .btn")).toEqual(await boxes(mia, ".sheet, .sheet-title, .menu-pause .btn"));
  await shot(kev, "phone-turned-menu");
  // (the veil behind it lies the way the page does, all over it: Chrome blurs only half of what's behind an element that's turned)
  const veil = kev.locator(".sheet-scrim");
  expect(await veil.evaluate((el) => {
    const turn = new DOMMatrix(getComputedStyle(el.closest(".room-play")!).transform).multiply(new DOMMatrix(getComputedStyle(el).transform));
    return [turn.a, turn.b, turn.c, turn.d].map((n) => Math.round(n * 1000) / 1000 + 0);
  })).toEqual([1, 0, 0, 1]);
  expect(await veil.boundingBox()).toEqual({ x: 0, y: 0, ...UPRIGHT });
  await kev.getByRole("button", { name: "继续" }).click();
  await until(kev, (v) => v.game!.readyMs <= 0, 20_000);
  if (browserName === "chromium") {
    // the thumb goes down the page: along the picture, to its right
    const glass = await glassOf(kev);
    const way = (await mine(kev)).x > 50 ? -1 : 1;
    const thumb = await glass.down(130, 200);
    await glass.move(thumb, 130, 200 + way * 40);
    await expect(kev.locator(".stick")).toHaveClass(/is-held/);
    // (across the picture, whatever the crowd's jostling adds on the way: a push from the side is 3 or so, a run is 13)
    await expect.poll(async () => { const { vx, vy } = await mine(kev); return vx * way > 4 && Math.abs(vy) < Math.abs(vx) / 2; }).toBe(true);
    // (and the ring is under it)
    const ring = (await kev.locator(".stick__ring").boundingBox())!;
    expect(Math.hypot(ring.x + ring.width / 2 - 130, ring.y + ring.height / 2 - 200)).toBeLessThan(2);
    await glass.up(thumb);
  }
  noErrors(kev, mia);
});

test("a phone that turns its page by itself: its own way from then on, and the results the way it's held", async ({ browser, request }) => {
  const code = await newRoom(request, { test: { roundMs: 6_000, readyMs: 300 } });
  const [kev, locked] = [await phone(browser, "Kev", "zh", { size: UPRIGHT }), await phone(browser, "Lo", "zh", { size: UPRIGHT })];
  for (const page of [kev, locked]) {
    await page.goto(`/hide/r/${code}?flat=1`);
    await expect(page.locator(".lobby")).toBeVisible();
    expect(await isTurned(page)).toBe(false);
  }
  test.skip(!(await touchScreen(kev)), "this browser doesn't call itself a touch screen");
  await kev.getByRole("button", { name: "开始" }).click();
  for (const page of [kev, locked]) {
    await expect(page.locator(".controls")).toBeVisible();
    expect(await isTurned(page)).toBe(true);
  }
  await kev.setViewportSize({ width: 844, height: 390 });
  await expect.poll(() => isTurned(kev)).toBe(false);
  await expect(kev.locator(".controls")).toBeVisible();
  // back upright while it's on: the round is sideways all the same
  await kev.setViewportSize(UPRIGHT);
  await expect.poll(() => isTurned(kev)).toBe(true);
  for (const page of [kev, locked]) await until(page, (v) => v.phase === "over", 30_000);
  // (its results it reads as it's held; the locked one is still held sideways)
  await expect.poll(() => isTurned(kev)).toBe(false);
  expect(await isTurned(locked)).toBe(true);
  const stamp = locked.locator("dialog.stamp");
  await expect(stamp.or(locked.locator(".result"))).toBeVisible({ timeout: 20_000 });
  if (await stamp.isVisible()) {
    expect(await boxes(locked, "dialog.stamp")).toEqual({ "0 stamp": "0 0 844 390" });
    await shot(locked, "phone-turned-stamp");
    await locked.getByRole("button", { name: "继续" }).click();
  }
  await expect(locked.locator(".result")).toBeVisible();
  await shot(locked, "phone-turned-result");
  noErrors(kev, locked);
});
