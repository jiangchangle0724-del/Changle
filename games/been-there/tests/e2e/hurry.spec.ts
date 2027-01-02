// The one-phone game's pace: while a computer plays, the round button in the middle of the bar is 快进 (the
// computers' turns go by in a moment from then on, this visit and the next); an auction somebody is out of
// (不要了) is settled by the computers at once; and a city just bought is looked at on its island, where its
// landmark comes up.
import { devices, expect, test, type Page } from "@playwright/test";
import { closeAll, newPhone, tap, type Phone } from "./phones";

test.afterEach(closeAll);

const { defaultBrowserType: _i, ...iphone } = devices["iPhone 13"];

/** The one-phone game with three computers, its dice known, our team first to throw. */
async function onePhone(browser: Parameters<typeof newPhone>[0], set: object, init = ""): Promise<Phone> {
  const p = await newPhone(browser, "快", { ...iphone, locale: "zh-CN" });
  await p.ctx.addInitScript(`window.__demoTest = ${JSON.stringify(set)}; try { localStorage.setItem("bt.muted", "1"); ${init} } catch {}`);
  await p.page.goto("/trip/demo");
  await p.page.getByRole("button", { name: "开始", exact: true }).click();
  await expect(p.page.locator(".game")).toBeVisible({ timeout: 20_000 });
  return p;
}
const ours = (page: Page) => page.locator('.decide[data-kind="roll"]:not(.waiting) .btn.primary:not(.off)');

/** Our turn, played as it comes, till a computer has the dice. */
async function passOn(p: Phone) {
  const fast = p.page.locator(".tab-play.fast");
  await expect.poll(async () => ((await fast.count()) ? true : void (await tap(p))), { timeout: 60_000, message: "a computer's turn comes" }).toBe(true);
  return fast;
}

test("一台手机：电脑队走的时候中间是快进；按一下，电脑队一眨眼走完，轮回自己；记住到下次；再按就关", async ({ browser }) => {
  test.setTimeout(150_000);
  const p = await onePhone(browser, { dice: [5, 6, 1, 2, 2, 1, 1, 2] });
  const fast = await passOn(p);
  await expect(fast).toHaveAttribute("aria-pressed", "false");
  const box = (await fast.boundingBox())!;
  expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44);
  await fast.click();
  // (what the computers land on may ask this phone something: answered as it comes)
  await expect.poll(async () => ((await ours(p.page).count()) ? true : void (await tap(p, { skip: ["roll"] }))), { timeout: 30_000, intervals: [150] }).toBe(true);
  const st = () => p.page.evaluate(() => JSON.parse(localStorage.getItem("bt.demo.room")!) as { hurry?: boolean; feed: { t: string; e?: { t: string; p: number; q?: number } }[]; game: { seats: string[] } });
  const room = await st();
  expect(room.hurry).toBe(true);
  const quick = room.feed.flatMap((f) => (f.t === "game" && f.e?.t === "roll" ? [f.e.q ?? 0] : []));
  expect(quick, `${quick}`).toContain(2);
  // It's still on after the page is opened again, and goes off when it's pressed again.
  await p.page.reload();
  await expect(p.page.locator(".game")).toBeVisible({ timeout: 20_000 });
  await expect.poll(async () => (await st()).hurry).toBe(true);
  // (it's up only for a moment now: the press is made the instant it is)
  await p.page.evaluate(() => {
    const off = new MutationObserver(() => {
      const b = document.querySelector<HTMLButtonElement>('.tab-play.fast[aria-pressed="true"]');
      if (!b) return;
      off.disconnect();
      b.click();
    });
    off.observe(document.body, { childList: true, subtree: true, attributes: true });
  });
  await expect.poll(async () => ((await st()).hurry ? void (await tap(p)) : false), { timeout: 60_000 }).toBe(false);
  expect(p.errors).toEqual([]);
});

test("拍卖：不要了，电脑队马上自己定下来，不用等倒数", async ({ browser }) => {
  test.setTimeout(90_000);
  const p = await onePhone(browser, { dice: [5, 6] });
  await ours(p.page).click();
  const buy = p.page.locator('.decide[data-kind="buy"]:not(.waiting)');
  await expect(buy).toBeVisible({ timeout: 30_000 });
  await buy.getByRole("button", { name: /不买/ }).click();
  const lot = p.page.locator(".decide.auction");
  await expect(lot).toBeVisible({ timeout: 10_000 });
  const out = lot.getByRole("button", { name: "不要了" });
  const box = (await out.boundingBox())!;
  expect(box.height).toBeGreaterThanOrEqual(44);
  await out.click();
  await expect(lot, "sold, or nobody's, well before the ten seconds are up").toHaveCount(0, { timeout: 7_000 });
  await expect(p.page.locator(".status .feed")).toContainText(/拍得伊斯坦布尔|没人出价/);
  expect(p.errors).toEqual([]);
});

test("立体棋盘：买下一座城，镜头飞到它的小岛上，地标长出来，再回来", async ({ browser, browserName }) => {
  test.skip(browserName === "webkit", "a picture every few seconds here: nothing of a two-second look is sure to be seen");
  test.setTimeout(180_000);
  const p = await onePhone(browser, { dice: [5, 6] }, 'window.__w3dDebug = true; localStorage.setItem("bt.w3d", "1"); localStorage.setItem("bt.w3d.keep", "1"); sessionStorage.setItem("bt.w3d.q", "2");');
  await expect(p.page.locator(".boardwrap.w3d.isles3d")).toBeVisible({ timeout: 90_000 });
  await ours(p.page).click();
  const buy = p.page.locator('.playwin[data-open="1"] .decide[data-kind="buy"]:not(.waiting) .btn.primary');
  await expect(buy).toBeVisible({ timeout: 60_000 });
  await p.page.waitForTimeout(600);
  // (the map's zoom, from the moment it's bought: it goes in on the island, and out again)
  await p.page.evaluate(() => {
    const w = window as unknown as { __zoom: { most: number; now: number } };
    w.__zoom = { most: 1, now: 1 };
    const look = () => {
      const t = [...document.querySelectorAll<HTMLElement>(".boardwrap *")].map((e) => /scale\(([\d.]+)\)$/.exec(e.style.transform)?.[1]).find(Boolean);
      w.__zoom.now = Number(t ?? 1);
      w.__zoom.most = Math.max(w.__zoom.most, w.__zoom.now);
      requestAnimationFrame(look);
    };
    look();
  });
  const zoom = () => p.page.evaluate(() => (window as unknown as { __zoom: { most: number; now: number } }).__zoom);
  const before = (await zoom()).now;
  await buy.click();
  await expect.poll(async () => (await zoom()).most, { timeout: 20_000 }).toBeGreaterThan(before * 1.8);
  await expect
    .poll(() => p.page.evaluate(() => (window as unknown as { __w3dIsles?: { cities: Record<string, { up: number; flag: number }> } }).__w3dIsles?.cities.istanbul), { timeout: 30_000 })
    .toMatchObject({ up: expect.any(Number) });
  await expect.poll(() => p.page.evaluate(() => (window as unknown as { __w3dIsles?: { cities: Record<string, { up: number }> } }).__w3dIsles?.cities.istanbul.up ?? 0), { timeout: 30_000 }).toBeGreaterThan(0.8);
  await expect.poll(async () => (await zoom()).now, { timeout: 30_000 }).toBeLessThan(before * 1.25);
  expect(p.errors).toEqual([]);
});
