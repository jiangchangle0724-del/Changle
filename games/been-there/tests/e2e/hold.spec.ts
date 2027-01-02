// The throw button held down (ui/throwing.ts useHold): the dice are in the hand and rattle for as long as the finger stays,
// and lifting it throws them; slid off the button, they're put down again and nothing is thrown. A plain tap is a throw, as
// ever. Real fingers (touch events, held between start and end), on the flat board and the 3D one.
import { devices, expect, test, type Page } from "@playwright/test";
import { closeAll, newPhone, type Phone } from "./phones";

test.afterEach(closeAll);

const { defaultBrowserType: _i, ...iphone } = devices["iPhone 13"];
const ROLL = '.decide[data-kind="roll"]:not(.waiting) .btn.primary:not(.off)';
const throws = (page: Page) => page.evaluate(() => (JSON.parse(localStorage.getItem("bt.demo.room")!) as { feed: { e?: { t: string } }[] }).feed.filter((f) => f.e?.t === "roll").length);

async function start(p: Phone) {
  await p.page.goto("/trip/demo");
  await p.page.getByRole("button", { name: "开始", exact: true }).click();
  await expect(p.page.locator(".game")).toBeVisible({ timeout: 20_000 });
  await expect(p.page.locator(ROLL)).toBeVisible({ timeout: 20_000 });
  // (a question that has just come up takes no finger for a moment)
  await expect(p.page.locator(".playwin .settling")).toHaveCount(0);
}
/** A finger on the button, and where it is; `up` lifts it there, or somewhere else. */
async function finger(page: Page) {
  const b = (await page.locator(ROLL).boundingBox())!;
  const at = { x: b.x + b.width / 2, y: b.y + b.height / 2 };
  await page.mouse.move(at.x, at.y);
  await page.mouse.down();
  return {
    up: async (to = at) => {
      if (to !== at) await page.mouse.move(to.x, to.y, { steps: 4 });
      await page.mouse.up();
    },
  };
}

test("按住掷骰子：骰子在手里摇，不松手就不掷；滑开再松手，放下不掷；松在按钮上才掷出去。轻点一下照旧", async ({ browser }) => {
  test.setTimeout(90_000);
  const p = await newPhone(browser, "摇", { ...iphone, locale: "zh-CN" });
  await p.ctx.addInitScript(`window.__demoTest = { dice: [1, 3, 1, 2, 1, 2, 1, 2, 1, 1], dropEvery: 99 }; try { localStorage.setItem("bt.told", '{"throw":1,"buy":1,"end":1,"goal":1,"auction":1}'); } catch {}`);
  await start(p);
  const hand = p.page.locator(".throw-dice.held");
  // (said on a throw or two, until it's been done)
  await expect(p.page.locator(".shake-hint, .shake-ask")).toHaveCount(1);
  // Held: in the hand at once, and still there, nothing thrown, as long as you like.
  let f = await finger(p.page);
  await expect(hand).toBeVisible({ timeout: 1_000 });
  await p.page.waitForTimeout(1_400);
  await expect(hand).toBeVisible();
  // (what's said about it is out of the dice's way, and back when they're down)
  for (const x of [".roll-more", ".status"]) await expect(p.page.locator(x)).toHaveCSS("opacity", "0");
  expect(await throws(p.page)).toBe(0);
  // Slid off and lifted: put down.
  await f.up({ x: 60, y: 300 });
  await expect(p.page.locator(".throw-dice")).toHaveCount(0);
  await expect(p.page.locator(".roll-more")).toHaveCSS("opacity", "1");
  await p.page.waitForTimeout(400);
  expect(await throws(p.page)).toBe(0);
  await expect(p.page.locator(ROLL)).toBeVisible();
  // Held again, and let go where it is: thrown, once.
  f = await finger(p.page);
  await expect(hand).toBeVisible({ timeout: 1_000 });
  await p.page.waitForTimeout(700);
  await f.up();
  await expect.poll(() => throws(p.page), { timeout: 3_000 }).toBe(1);
  await p.page.waitForTimeout(500);
  expect(await throws(p.page)).toBe(1);
  await expect(hand).toHaveCount(0);
  expect(p.errors).toEqual([]);

  // A long press that a phone sends no click for (Android's, an iPhone's now and then): thrown when it's let go, all the same.
  const o = await newPhone(browser, "长按", { ...iphone, locale: "zh-CN" });
  await o.ctx.addInitScript(`window.__demoTest = { dice: [1, 3], dropEvery: 99 };`);
  await start(o);
  await o.page.locator(ROLL).evaluate(async (b) => {
    const r = b.getBoundingClientRect();
    const at = { clientX: r.left + r.width / 2, clientY: r.top + r.height / 2, pointerId: 5, pointerType: "touch", isPrimary: true, bubbles: true };
    b.dispatchEvent(new PointerEvent("pointerdown", at));
    await new Promise((f) => setTimeout(f, 600));
    b.dispatchEvent(new PointerEvent("pointerup", at));
  });
  await expect.poll(() => throws(o.page), { timeout: 3_000 }).toBe(1);
  await o.page.waitForTimeout(500);
  expect(await throws(o.page)).toBe(1);
  expect(o.errors).toEqual([]);

  // A tap, on another phone: thrown as ever.
  const q = await newPhone(browser, "点", { ...iphone, locale: "zh-CN" });
  await q.ctx.addInitScript(`window.__demoTest = { dice: [1, 3], dropEvery: 99 };`);
  await start(q);
  await q.page.locator(ROLL).tap();
  await expect.poll(() => throws(q.page), { timeout: 3_000 }).toBe(1);
  expect(q.errors).toEqual([]);
});

test("按着的手指挪来挪去，骰子还在手里，松手照样掷；滑出去松手，iPhone 的开关自己补的那一下不算", async ({ browser, browserName }) => {
  test.setTimeout(90_000);
  const p = await newPhone(browser, "挪", { ...iphone, locale: "zh-CN" });
  await p.ctx.addInitScript(`window.__demoTest = { dice: [1, 3, 1, 2, 1, 2, 1, 2, 1, 1], dropEvery: 99 };`);
  await start(p);
  const hand = p.page.locator(".throw-dice.held");
  // Slid off and let go, and then a click all the same (the switch under the button goes over as a finger slides across it).
  const f = await finger(p.page);
  await expect(hand).toBeVisible({ timeout: 1_000 });
  await p.page.locator(`${ROLL} input`).evaluate((i: HTMLInputElement) => addEventListener("pointerup", () => setTimeout(() => i.click()), { once: true }));
  await f.up({ x: 60, y: 300 });
  await p.page.waitForTimeout(300);
  expect(await throws(p.page)).toBe(0);
  await expect(p.page.locator(".throw-dice")).toHaveCount(0);
  // A real finger, by the browser's own touches, which it may make a scroll of: it moves about, and still has the dice.
  // (only Chromium takes touches one by one)
  if (browserName !== "chromium") return;
  const cdp = await p.ctx.newCDPSession(p.page);
  const b = (await p.page.locator(ROLL).boundingBox())!;
  const at = (dx: number, dy: number) => [{ x: b.x + b.width / 2 + dx, y: b.y + b.height / 2 + dy }];
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: at(0, 0) });
  await expect(hand).toBeVisible({ timeout: 1_000 });
  for (const [dx, dy] of [[0, -14], [10, -30], [-14, -34], [8, -6], [0, 22], [-24, 6], [20, 0]]) {
    await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: at(dx!, dy!) });
    await p.page.waitForTimeout(80);
    await expect(hand).toBeVisible();
  }
  expect(await throws(p.page)).toBe(0);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await expect.poll(() => throws(p.page), { timeout: 3_000 }).toBe(1);
  expect(p.errors).toEqual([]);
});

test("按钮刚出来手指就按下去：它就在原地长出来，不从手指底下滑走；按住、松手，照样掷一次", async ({ browser }) => {
  test.setTimeout(90_000);
  const p = await newPhone(browser, "快", { ...iphone, locale: "zh-CN" });
  await p.ctx.addInitScript(`window.__demoTest = { dice: [1, 3, 1, 2, 1, 2, 1, 2, 1, 1], dropEvery: 99 };`);
  await p.page.goto("/trip/demo");
  await expect(p.page.locator(".lobby")).toBeVisible();
  // (in the page, in the very frame the button can be pressed: no finger of a test's is that quick)
  await p.page.evaluate((roll) => {
    const w = window as unknown as { __tops: number[] };
    w.__tops = [];
    const look = () => {
      const b = document.querySelector<HTMLElement>(`.playwin[data-open="1"] ${roll}`);
      if (!b || document.querySelector(".playwin .settling")) return requestAnimationFrame(look);
      const r = b.getBoundingClientRect();
      const at = { clientX: r.left + r.width / 2, clientY: r.top + r.height / 2, pointerId: 6, pointerType: "touch", isPrimary: true, bubbles: true };
      w.__tops.push(r.top + r.height / 2);
      b.dispatchEvent(new PointerEvent("pointerdown", at));
      setTimeout(() => {
        const q = b.getBoundingClientRect();
        w.__tops.push(q.top + q.height / 2);
        (document.elementFromPoint(at.clientX, at.clientY) ?? b).dispatchEvent(new PointerEvent("pointerup", at));
      }, 700);
    };
    requestAnimationFrame(look);
  }, ROLL);
  await p.page.getByRole("button", { name: "开始", exact: true }).click();
  await expect.poll(() => p.page.evaluate(() => (window as unknown as { __tops: number[] }).__tops.length), { timeout: 30_000 }).toBe(2);
  const [first, last] = await p.page.evaluate(() => (window as unknown as { __tops: number[] }).__tops);
  expect(Math.abs(first! - last!), "it stays where it came up").toBeLessThan(6);
  await expect.poll(() => throws(p.page), { timeout: 3_000 }).toBe(1);
  await p.page.waitForTimeout(500);
  expect(await throws(p.page)).toBe(1);
  expect(p.errors).toEqual([]);
});

test("立体棋盘：按住的时候骰子就在自己棋子旁边的空中摇，松手从手里掷出去", async ({ browser }) => {
  test.setTimeout(240_000);
  const p = await newPhone(browser, "立体", { ...iphone, locale: "zh-CN" });
  await p.ctx.addInitScript(`window.__demoTest = { dice: [1, 3], dropEvery: 99 }; window.__w3dDebug = true; window.__w3dDay = 0.1; try { localStorage.setItem("bt.w3d", "1"); localStorage.setItem("bt.w3d.keep", "1"); sessionStorage.setItem("bt.w3d.q", "2"); } catch {}`);
  await start(p);
  await expect(p.page.locator(".boardwrap.w3d")).toBeVisible({ timeout: 120_000 });
  await p.page.waitForTimeout(800);
  const toss = () => p.page.evaluate(() => (window as unknown as { __w3dToss: { hand: boolean } }).__w3dToss.hand);
  const dice = () => p.page.evaluate(() => (window as unknown as { __w3dDice: { y: number }[] }).__w3dDice);
  expect(await toss()).toBe(false);
  const f = await finger(p.page);
  await expect.poll(toss, { timeout: 5_000 }).toBe(true);
  // (up in the air, both of them, and not still)
  await expect.poll(async () => (await dice()).length, { timeout: 5_000 }).toBe(2);
  for (const d of await dice()) expect(d.y).toBeGreaterThan(90);
  const seen = new Set<number>();
  for (let i = 0; i < 8; i++) {
    seen.add((await dice())[0]!.y);
    await p.page.waitForTimeout(120);
  }
  expect(seen.size).toBeGreaterThan(2);
  expect(await throws(p.page)).toBe(0);
  await f.up();
  await expect.poll(() => throws(p.page), { timeout: 3_000 }).toBe(1);
  await expect.poll(toss, { timeout: 5_000 }).toBe(false);
  await expect.poll(async () => (await dice()).map((d) => Math.round(d.y)), { timeout: 20_000 }).toEqual([27, 27]);
  expect(p.errors).toEqual([]);
});
