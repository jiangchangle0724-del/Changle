// The big screen: the 3D globe in the middle of the board loads, and flies the plane when a token
// reaches another region. Without WebGL the flat map stays, which is the designed fallback. Every
// throw lands as dice on the board, the live weather (here: rain everywhere) shows on arrival, and
// with travel news switched on, a piece of news comes up with its tag on the city's square.
import { expect, test } from "@playwright/test";
import { COORDS } from "../../src/client/art/coords";
import { closeAll, createRoom, flip, joinWithTeam, newPhone, playUntil, track, watch, withRules, type Phone } from "./phones";

test.afterEach(closeAll);

const RAIN = { at: Date.now(), cities: Object.fromEntries(Object.keys(COORDS).map((id) => [id, { t: 12, code: 63 }])) };

test("大屏等人的时候：只有一队就说还差一队，够了才请主人在手机上点开始；桌号的字母再宽也整个在屏幕里", async ({ browser, request, contextOptions }) => {
  const code = await createRoom(request, {});
  const ctx = await browser.newContext({ ...contextOptions, viewport: { width: 1280, height: 720 }, isMobile: false, hasTouch: false, deviceScaleFactor: 1 });
  track(ctx);
  const tv: Phone = { name: "大屏", ctx, page: await ctx.newPage(), errors: [], log: [], taps: 0 };
  watch(tv, tv.page);
  // (the widest code a changle.ca table can have)
  await tv.page.goto(`/trip/tv/${code}?table=WMWM`);
  const wait = tv.page.locator(".tv-wait");
  await expect(wait).toContainText("等第一个人扫码进来", { timeout: 20_000 });
  const ends = () =>
    tv.page.locator(".join-tv .code").evaluate((el) => {
      const r = document.createRange();
      r.selectNodeContents(el);
      return Math.round(innerWidth - r.getBoundingClientRect().right);
    });
  await expect.poll(ends, { message: "room left of the screen's edge" }).toBeGreaterThan(16);
  const p = await newPhone(browser, "东", contextOptions);
  await joinWithTeam(p, code);
  await expect(wait).toContainText("再来一队就能开始");
  await p.page.getByRole("button", { name: "加一个电脑队" }).click();
  await expect(wait).toContainText(/人齐了，东\s*在手机上点「开始」/);
  expect(tv.errors).toEqual([]);
  expect(p.errors).toEqual([]);
});

test("大屏：3D 地球加载，骰子落在桌上，棋子飞去别的地区时飞机沿航线飞", async ({ browser, request, contextOptions }) => {
  test.setTimeout(270_000);
  const code = await createRoom(request, {});
  const ctx = await browser.newContext({ ...contextOptions, viewport: { width: 1600, height: 900 }, isMobile: false, hasTouch: false, deviceScaleFactor: 1 });
  track(ctx);
  await ctx.route("**/api/weather", (route) => route.fulfill({ json: RAIN }));
  const tv: Phone = { name: "大屏", ctx, page: await ctx.newPage(), errors: [], log: [], taps: 0 };
  watch(tv, tv.page);
  await tv.page.goto(`/trip/tv/${code}`);
  await expect(tv.page.locator(".lobby-tv")).toBeVisible({ timeout: 20_000 });
  const p = await newPhone(browser, "东", contextOptions);
  await joinWithTeam(p, code);
  for (let i = 0; i < 2; i++) await p.page.getByRole("button", { name: "加一个电脑队" }).click();
  await withRules(p, (sheet) => flip(sheet, /旅行快讯/, true));
  await p.page.getByRole("button", { name: "开始", exact: true }).click();
  await expect(tv.page.locator(".screen .boardwrap")).toBeVisible();
  // Note each throw's dice as they land (they're only up for a few seconds), drawn at a real size, and
  // the weather on each arrival card and in each touchdown. They come and go with the turns (a
  // touchdown gives way to any auction), so with computer teams playing fast one can be gone a moment
  // after it shows: read them as they happen, not afterwards.
  await tv.page.evaluate(() => {
    const w = window as unknown as { sawDice: number; wx: { arrival: string[]; touchdown: string[] }; news: string[] };
    w.sawDice = 0;
    w.wx = { arrival: [], touchdown: [] };
    w.news = [];
    const note = (list: string[], text: string | null | undefined) => {
      if (text && list[list.length - 1] !== text) list.push(text);
    };
    new MutationObserver(() => {
      // (a throw that moves a token lands its dice with the move, in the middle of the board)
      const face = document.querySelector(".tv-dice .face, .tv-board .ride-dice .face");
      if (face && face.getBoundingClientRect().width > 10) w.sawDice += 1;
      note(w.wx.arrival, document.querySelector(".arrival-wx")?.textContent);
      const td = document.querySelector(".touchdown.wx-rain");
      note(w.wx.touchdown, td?.querySelector(".td-weather.rain") ? td.querySelector(".td-meta")?.textContent : null);
      // The news card, and the tag on its city's square, together.
      const news = document.querySelector(".news.big h3")?.textContent;
      note(w.news, news && document.querySelector(".board-news") ? news : null);
    }).observe(document.body, { childList: true, subtree: true });
  });
  const webgl = await tv.page.evaluate(() => {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  });
  if (webgl) {
    await expect(tv.page.locator("canvas.globe.on")).toBeVisible({ timeout: 20_000 });
    // A plane takes off and lands. Landings are counted as they happen: a flight can start before the
    // last one has landed, so there may be no quiet moment to look for.
    await tv.page.evaluate(() => {
      const w = window as unknown as { landed: number };
      w.landed = 0;
      let flying = false;
      new MutationObserver(() => {
        const now = !!document.querySelector("canvas.globe[data-flying]");
        if (flying && !now) w.landed += 1;
        flying = now;
      }).observe(document.body, { attributes: true, subtree: true, attributeFilter: ["data-flying"] });
    });
    await playUntil([p], async () => (await tv.page.evaluate(() => (window as unknown as { landed: number }).landed)) > 0, 120_000);
  } else {
    await expect(tv.page.locator("canvas.globe.on")).toHaveCount(0);
    await playUntil([p], async () => (await tv.page.locator(".tv-dice").count()) > 0, 60_000);
  }
  expect(await tv.page.evaluate(() => (window as unknown as { sawDice: number }).sawDice)).toBeGreaterThan(0);
  // The weather where the team on turn arrives, on its arrival card and, on a first visit, in the touchdown.
  const wx = () => tv.page.evaluate(() => (window as unknown as { wx: { arrival: string[]; touchdown: string[] } }).wx);
  await playUntil([p], async () => (await wx()).arrival.length > 0, 60_000);
  expect((await wx()).arrival[0]).toContain("此刻 雨 12°C");
  if (await tv.page.evaluate(() => !matchMedia("(prefers-reduced-motion: reduce)").matches)) {
    await playUntil([p], async () => (await wx()).touchdown.length > 0, 90_000);
    expect((await wx()).touchdown[0]).toContain("雨 12°C");
  }
  // Travel news: with three teams, the first piece comes after three rounds (turn 9). (90 s for it
  // ran out once on GitHub's WebKit, 11-14: a slow machine plays slow rounds.)
  const news = () => tv.page.evaluate(() => (window as unknown as { news: string[] }).news);
  await playUntil([p], async () => (await news()).length > 0, 150_000);
  expect((await news())[0]).toMatch(/×2|½|×1\.5|\+\$20|−25%/);
  expect([...tv.errors, ...p.errors]).toEqual([]);
});

test("大屏右边那栏有记录：1366x768 和 1920x1080 上，排名下面显示最近发生的事，什么都不出屏幕", async ({ browser, request, contextOptions }) => {
  test.setTimeout(150_000);
  const code = await createRoom(request, {});
  const tvs: Phone[] = [];
  for (const [width, height] of [
    [1366, 768],
    [1920, 1080],
  ]) {
    const ctx = await browser.newContext({ ...contextOptions, viewport: { width, height }, isMobile: false, hasTouch: false, deviceScaleFactor: 1 });
    track(ctx);
    const tv: Phone = { name: `${width}x${height}`, ctx, page: await ctx.newPage(), errors: [], log: [], taps: 0 };
    watch(tv, tv.page);
    await tv.page.goto(`/trip/tv/${code}`);
    await expect(tv.page.locator(".lobby-tv")).toBeVisible({ timeout: 20_000 });
    tvs.push(tv);
  }
  const p = await newPhone(browser, "东", contextOptions);
  await joinWithTeam(p, code);
  for (let i = 0; i < 2; i++) await p.page.getByRole("button", { name: "加一个电脑队" }).click();
  await p.page.getByRole("button", { name: "开始", exact: true }).click();
  const log = (tv: Phone) =>
    tv.page.evaluate(() => {
      const feed = document.querySelector<HTMLElement>(".tv-table .feed");
      if (!feed) return { shown: false, lines: 0, inside: false, over: 0 };
      const f = feed.getBoundingClientRect();
      const lines = Array.from(feed.querySelectorAll("li")).filter((li) => {
        const r = li.getBoundingClientRect();
        return r.height > 0 && r.top < f.bottom - 4;
      }).length;
      const screen = document.querySelector(".screen")!;
      return {
        shown: getComputedStyle(feed).display !== "none",
        lines,
        inside: f.right <= innerWidth + 1 && f.bottom <= innerHeight + 1 && f.left >= 0,
        // (nothing runs off: the page itself never scrolls)
        over: Math.max(screen.scrollHeight - screen.clientHeight, document.documentElement.scrollHeight - innerHeight, document.documentElement.scrollWidth - innerWidth),
      };
    });
  await playUntil([p], async () => (await log(tvs[0])).lines >= 3 && (await log(tvs[1])).lines >= 3, 90_000);
  for (const tv of tvs) {
    const l = await log(tv);
    await tv.page.screenshot({ path: `test-results/tv-log-${tv.name}.png` });
    expect(l.shown, `${tv.name}: the log is shown`).toBe(true);
    expect(l.lines, `${tv.name}: lines of the log in sight`).toBeGreaterThanOrEqual(3);
    expect(l.inside, `${tv.name}: the log inside the screen`).toBe(true);
    expect(l.over, `${tv.name}: nothing runs off the screen`).toBeLessThanOrEqual(1);
    expect(tv.errors).toEqual([]);
  }
});

test("大屏上的「变回玩家」和「退出」：没人时直接走，有人在看先问一句，看不见的按钮按不到", async ({ browser, request, contextOptions }) => {
  const code = await createRoom(request, { table: "ABCD" });
  const ctx = await browser.newContext({ ...contextOptions, viewport: { width: 1280, height: 720 }, isMobile: false, hasTouch: false, deviceScaleFactor: 1 });
  track(ctx);
  const tv: Phone = { name: "大屏", ctx, page: await ctx.newPage(), errors: [], log: [], taps: 0 };
  watch(tv, tv.page);
  const page = tv.page;
  // (the site's own pages, as stand-ins; they fade into one another as ours do, or Chrome calls it an error)
  const site = "<!doctype html><title>site</title><style>@view-transition { navigation: auto; }</style><p>site</p>";
  await page.route((url) => url.pathname === "/" || url.pathname === "/t/ABCD", (route) => route.fulfill({ contentType: "text/html", body: site }));
  const way = (name: string) => page.locator(".tv-ways").getByRole("button", { name });
  const asked = page.locator("dialog.tv-ask");
  const wake = async () => {
    await page.mouse.move(300, 400);
    await page.mouse.move(330, 420);
  };
  await page.goto(`/trip/tv/${code}?table=ABCD`);
  await expect(page.locator(".lobby-tv")).toBeVisible({ timeout: 20_000 });
  await wake();
  for (const name of ["变回玩家", "退出"]) expect((await way(name).boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await way("变回玩家").click();
  await page.waitForURL(/\/t\/ABCD$/);
  expect(JSON.parse((await page.evaluate(() => sessionStorage.getItem("lazysusan.intent")))!)).toMatchObject({ code: "ABCD", create: false, play: true });

  await page.goto(`/trip/tv/${code}?table=ABCD`);
  const p = await newPhone(browser, "东", contextOptions);
  await joinWithTeam(p, code);
  await p.page.getByRole("button", { name: "加一个电脑队" }).click();
  await expect(page.locator(".tv-wait")).toContainText("人齐了", { timeout: 20_000 });
  await wake();
  await way("退出").click();
  await expect(asked).toContainText("大家在手机上接着玩");
  await page.keyboard.press("Enter");
  await expect(asked).toHaveCount(0);

  await p.page.getByRole("button", { name: "开始", exact: true }).click();
  await expect(page.locator(".screen .boardwrap")).toBeVisible();
  await expect(page.locator(".tv-ways.is-game")).toHaveCount(1);
  const at = (await way("退出").boundingBox())!;
  const [x, y] = [at.x + at.width / 2, at.y + at.height / 2];
  await page.mouse.move(x, y);
  await expect(page.locator(".tv-ways")).toHaveCSS("opacity", "0", { timeout: 20_000 });
  await page.mouse.down();
  await page.mouse.up();
  await expect(page.locator(".tv-ways")).toHaveCSS("opacity", "1");
  await expect(asked).toHaveCount(0);
  await page.waitForTimeout(600);
  await page.mouse.move(x + 4, y);
  await page.mouse.click(x, y);
  await asked.getByRole("button", { name: "退出" }).click();
  await page.waitForURL((url) => url.pathname === "/");
  expect(tv.errors).toEqual([]);
  expect(p.errors).toEqual([]);
});
