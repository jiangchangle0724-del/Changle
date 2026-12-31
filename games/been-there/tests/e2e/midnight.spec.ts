// A city's New Year on the board as the real one has it (ui/Midnight.tsx): which is next before a game, the
// last ten seconds counted, the year in balloons and fireworks over its island, and everything back as it
// was; the game goes on under it all the while. (No other test sees any of it, on December 31 either: a test
// robot's clock is half a year away unless it sets `window.__yearShift`.)
import { devices, expect, test, type Page } from "@playwright/test";
import { closeAll, createRoom, joinWithTeam, newPhone } from "./phones";

test.afterEach(closeAll);

const { defaultBrowserType: _ignored, ...iphone } = devices["iPhone 13"];
/** New York's midnight. */
const NY = Date.UTC(2027, 0, 1, 5);
const ROLL = '.decide[data-kind="roll"]:not(.waiting) .btn.primary:not(.off)';

/** How long until New York has it, by the page's clock (ms). */
const left = (page: Page) => page.evaluate((ny) => ny - Date.now() - (window as unknown as { __yearShift: number }).__yearShift, NY);
const called = (page: Page) => page.locator(".year-call");

/** The call is on the page, in sight and under `above`, and a finger goes through it. */
async function inSight(page: Page, above?: string) {
  const at = await page.evaluate((above) => {
    const box = document.querySelector(".year-call > b")!.getBoundingClientRect();
    const top = above ? document.querySelector(above)!.getBoundingClientRect().bottom : 0;
    const under = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
    return { left: box.left, right: innerWidth - box.right, top: box.top - top, bottom: innerHeight - box.bottom, through: !under?.closest(".year-call") };
  }, above ?? null);
  for (const side of [at.left, at.right, at.top, at.bottom]) expect(side, JSON.stringify(at)).toBeGreaterThanOrEqual(0);
  expect(at.through, "a finger goes through it").toBe(true);
}

test("跨年：开局前说下一个是哪座城市；最后十秒倒数，气球、烟花都在，掷骰照样能按；过后一切照旧", async ({ browser }) => {
  test.setTimeout(150_000);
  const p = await newPhone(browser, "跨年", { ...iphone, locale: "zh-CN" });
  // (the page's own clock, so that an hour goes by at once)
  await p.page.clock.install();
  await p.ctx.addInitScript(
    `window.__yearShift = ${NY} - 80 * 60000 - Date.now(); window.__demoTest = { dice: [2, 1], speed: 0.5 };
     try { localStorage.setItem("bt.muted", "1"); } catch {}`,
  );
  await p.page.goto("/trip/demo");
  await expect(p.page.locator(".year-next")).toHaveText(/^棋盘也跨年：纽约还有 1 小时 (20|19) 分$/, { timeout: 20_000 });
  await expect(called(p.page)).toHaveCount(0);
  await p.page.getByRole("button", { name: "开始", exact: true }).click();
  await expect(p.page.locator(ROLL)).toBeVisible({ timeout: 30_000 });
  await expect(called(p.page)).toHaveCount(0);

  // The last seconds, counted under the bar along the top.
  await p.page.clock.fastForward((await left(p.page)) - 8500);
  const call = called(p.page);
  await expect(call.locator("small")).toHaveText("纽约跨年倒数");
  await expect(call.locator(".yc-n")).toHaveText(/^\s*[1-9]\s*$/);
  await inSight(p.page, "header.top");

  // It strikes: the city, the wish, the year in balloons, and fireworks over the board in the dark.
  await expect(call).toHaveClass(/\bon\b/, { timeout: 12_000 });
  await expect(call.locator("> b")).toHaveText("纽约 2027 了！");
  await expect(call.locator(".yc-wish")).toHaveText("Happy New Year");
  const balloons = call.locator(".yc-year img");
  await expect(balloons).toHaveCount(4);
  await expect.poll(() => balloons.evaluateAll((all) => all.every((i) => (i as HTMLImageElement).naturalWidth > 0))).toBe(true);
  await expect(p.page.locator(".roundboard .year-fires .yf-burst")).not.toHaveCount(0);
  await expect(p.page.locator(".year-dark")).toHaveCount(2);
  await inSight(p.page, "header.top");
  // (the game waits for nobody: a throw in the middle of it)
  await p.page.locator(ROLL).click({ timeout: 5000 });
  await expect(p.page.locator(ROLL)).toHaveCount(0, { timeout: 10_000 });

  await expect(call).toHaveCount(0, { timeout: 15_000 });
  await expect(p.page.locator(".year-fires, .year-dark")).toHaveCount(0);
  expect(p.errors).toEqual([]);
});

test("跨年，减弱动态效果：倒数和字都在，没有烟花，也不变暗", async ({ browser }) => {
  test.setTimeout(120_000);
  const p = await newPhone(browser, "跨年", { ...iphone, locale: "en-CA", reducedMotion: "reduce" });
  await p.page.clock.install();
  // (with dice of the test's own our team throws first)
  await p.ctx.addInitScript(`window.__yearShift = ${NY} - 30 * 60000 - Date.now(); window.__demoTest = { dice: [2, 1] }; try { localStorage.setItem("bt.muted", "1"); } catch {}`);
  await p.page.goto("/trip/demo");
  await expect(p.page.locator(".year-next")).toHaveText(/^New Year on the board: New York in (30|29) min$/, { timeout: 20_000 });
  await p.page.getByRole("button", { name: "Start", exact: true }).click();
  await expect(p.page.locator(ROLL)).toBeVisible({ timeout: 30_000 });
  await p.page.clock.fastForward((await left(p.page)) - 5000);
  await expect(called(p.page).locator("small")).toHaveText("New Year in New York");
  await expect(called(p.page).locator("> b")).toHaveText("It's 2027 in New York!", { timeout: 12_000 });
  await inSight(p.page, "header.top");
  await expect(p.page.locator(".year-fires, .year-dark")).toHaveCount(0);
  await expect(called(p.page)).toHaveCount(0, { timeout: 15_000 });
  expect(p.errors).toEqual([]);
});

test("跨年，大屏：秒数数在棋盘中间，敲响以后上面让给烟花，各队的牌子过后回来", async ({ browser, request, contextOptions }) => {
  test.setTimeout(150_000);
  const code = await createRoom(request, {});
  const tv = await newPhone(browser, "大屏", { ...contextOptions, viewport: { width: 1280, height: 720 }, isMobile: false, hasTouch: false, deviceScaleFactor: 1 });
  // (how long until it: kept for the page's next opening)
  await tv.ctx.addInitScript(`window.__yearShift = ${NY} - (Number(sessionStorage.getItem("left")) || 80 * 60000) - Date.now();`);
  await tv.page.goto(`/trip/tv/${code}`);
  await expect(tv.page.locator(".tv-join .year-next")).toHaveText(/^棋盘也跨年：纽约还有 1 小时 (20|19) 分$/, { timeout: 20_000 });
  const p = await newPhone(browser, "东", contextOptions);
  await joinWithTeam(p, code);
  await p.page.getByRole("button", { name: "加一个电脑队" }).click();
  await p.page.getByRole("button", { name: "开始", exact: true }).click();
  await expect(tv.page.locator(".screen .boardwrap")).toBeVisible({ timeout: 20_000 });
  await tv.page.evaluate(() => sessionStorage.setItem("left", "17000"));
  await tv.page.reload();

  const call = called(tv.page);
  await expect(call.locator("small")).toHaveText("纽约跨年倒数", { timeout: 20_000 });
  await expect(call.locator(".yc-n")).toHaveText(/^\s*([1-9]|10)\s*$/);
  // (in the middle of the board, unless something else of the game is there)
  if (await call.evaluate((el) => el.classList.contains("mid"))) {
    const off = await tv.page.evaluate(() => {
      const [a, b] = [".year-call", ".tv-board .board-over"].map((s) => document.querySelector(s)!.getBoundingClientRect());
      return Math.hypot(a.x + a.width / 2 - b.x - b.width / 2, a.y + a.height / 2 - b.y - b.height / 2);
    });
    expect(off, "from the board's middle").toBeLessThan(12);
  }
  await inSight(tv.page);

  await expect(call).toHaveClass(/\bon\b/, { timeout: 15_000 });
  await expect(call.locator("> b")).toHaveText("纽约 2027 了！");
  await expect(tv.page.locator(".tv-top")).toHaveCSS("opacity", "0", { timeout: 3000 });
  await expect(call.locator(".yc-year img")).toHaveCount(4);
  await inSight(tv.page);
  await expect(call).toHaveCount(0, { timeout: 15_000 });
  await expect(tv.page.locator(".tv-top")).toHaveCSS("opacity", "1", { timeout: 5000 });
  expect(tv.errors).toEqual([]);
  expect(p.errors).toEqual([]);
});

test("跨年，立体棋盘：天黑、灯灭、纽约的地标立起来，火箭升空；过后天亮、灯亮、镜头回到原来的位置", async ({ browser, browserName }) => {
  // (it's over in seventeen seconds: WebKit draws the table here a frame every two or three. That it draws it,
  // these sparks and this lamp too, is for world3d.spec.ts.)
  test.skip(browserName === "webkit", "too few frames to see it in");
  test.setTimeout(240_000);
  const p = await newPhone(browser, "跨年", { ...iphone, locale: "zh-CN" });
  await p.page.clock.install();
  await p.ctx.addInitScript(
    `window.__yearShift = ${NY} - 30 * 60000 - Date.now(); window.__w3dDebug = true;
     try { localStorage.setItem("bt.w3d", "1"); localStorage.setItem("bt.w3d.keep", "1"); localStorage.setItem("bt.muted", "1"); sessionStorage.setItem("bt.w3d.q", "2"); } catch {}`,
  );
  await p.page.goto("/trip/demo");
  const gl = await p.page.evaluate(() => {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  });
  test.skip(!gl, "this browser has no WebGL");
  await p.page.getByRole("button", { name: "开始", exact: true }).click();
  await expect(p.page.locator(".boardwrap.w3d")).toBeVisible({ timeout: 60_000 });
  const seen = () =>
    p.page.evaluate(() => {
      const w = window as unknown as { __w3dRoom?: { p: number; key: number }; __w3dSparks?: { rocket: number; busy: boolean }; __w3dIsles?: { cities: Record<string, { up: number }> } };
      return {
        day: w.__w3dRoom?.p ?? -1,
        key: w.__w3dRoom?.key ?? -1,
        rockets: w.__w3dSparks?.rocket ?? -1,
        busy: w.__w3dSparks?.busy,
        up: w.__w3dIsles?.cities.newyork?.up ?? -1,
        lean: Number(/rotateX\((-?[\d.]+)deg\)/.exec(document.querySelector<HTMLElement>(".board-view")!.style.transform)?.[1] ?? 0),
      };
    });
  await expect.poll(async () => (await seen()).up, { timeout: 60_000 }).toBeGreaterThanOrEqual(0);
  await expect.poll(async () => (await seen()).lean, { timeout: 30_000 }).toBeCloseTo(38, 0);
  const before = await seen();
  expect(before.rockets).toBe(0);
  expect(before.key).toBeGreaterThan(0.5);

  // (the most of each there was, whichever frames this machine had time for)
  const most = { up: 0, key: before.key, lean: 0, rockets: 0, dark: false };
  await p.page.clock.fastForward((await left(p.page)) - 9500);
  await expect(called(p.page)).toHaveCount(1, { timeout: 20_000 });
  while (await called(p.page).count()) {
    const now = await seen();
    most.up = Math.max(most.up, now.up);
    most.key = Math.min(most.key, now.key);
    most.lean = Math.max(most.lean, now.lean);
    most.rockets = Math.max(most.rockets, now.rockets);
    most.dark ||= now.day >= 0.55 && now.day <= 0.82;
    await p.page.waitForTimeout(120);
  }
  expect(most.rockets, "rockets").toBeGreaterThan(2);
  expect(most.up, "the landmark").toBeGreaterThan(0.8);
  expect(most.key, "the lamp is out").toBeLessThan(before.key * 0.4);
  expect(most.dark, "night").toBe(true);
  expect(most.lean, "the camera's down at the table").toBeGreaterThan(44);
  await expect.poll(async () => (await seen()).lean, { timeout: 60_000 }).toBeCloseTo(38, 0);
  await expect.poll(async () => (await seen()).key, { timeout: 60_000 }).toBeGreaterThan(before.key * 0.8);
  await expect.poll(async () => (await seen()).busy, { timeout: 60_000 }).toBe(false);
  expect(p.errors).toEqual([]);
});
