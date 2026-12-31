// The board's 3D layer (ui/World3D.tsx, world3d/main.ts): real travelers stand on the board where the
// 2D tokens were, they walk the move, and the 2D tokens come back when the setting is turned off. (Off
// under a test robot unless a test turns it on; frame times aren't watched here, a page drawn in
// software being slow anyway.)
import { devices, expect, test } from "@playwright/test";
import { stride } from "../../src/client/stride";
import { closeAll, createRoom, joinWithTeam, newPhone, openMenu, tap, track, watch, type Phone } from "./phones";

test.afterEach(closeAll);

const ROLL = '.decide[data-kind="roll"]:not(.waiting) .btn.primary:not(.off)';
/** For a page's setup, where a test isn't about how finely the board is drawn: the 3D layer starts at
 * its lightest (one pixel to the screen's, no shadows: `QUALITY` in world3d/main.ts, kept for the visit
 * in `bt.w3d.q`). A test machine draws in software, a second a frame at its slowest, and what's
 * checked here is where things are and what they do. */
const LIGHT = 'sessionStorage.setItem("bt.w3d.q", "2");';

test("立体棋盘：公仔旅行者站上棋盘，2D 棋子让开；掷骰走过去；设置里关掉，2D 棋子回来", async ({
  browser,
}) => {
  test.setTimeout(180_000);
  const { defaultBrowserType: _ignored, ...iphone } = devices["iPhone 13"];
  const p = await newPhone(browser, "立体", { ...iphone, locale: "zh-CN" });
  await p.ctx
    .addInitScript(`window.__demoTest = { dice: [2, 1], speed: 0.5 }; window.__w3dDebug = true;
    try { localStorage.setItem("bt.w3d", "1"); localStorage.setItem("bt.w3d.keep", "1"); localStorage.setItem("bt.muted", "1"); ${LIGHT} } catch {}`);
  await p.page.goto("/trip/demo");
  const gl = await p.page.evaluate(() => {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  });
  test.skip(!gl, "this browser has no WebGL");
  await p.page.getByRole("button", { name: "开始", exact: true }).click();
  await expect(p.page.locator(".game")).toBeVisible({ timeout: 15_000 });

  // The travelers come up and the 2D tokens step aside (still in the page: the layer reads them).
  const wrap = p.page.locator(".boardwrap.w3d");
  await expect(wrap).toBeVisible({ timeout: 45_000 });
  await expect(p.page.locator(".boardwrap .world3d")).toBeVisible();
  const seats = await p.page.locator(".roundboard [data-seat]").count();
  expect(seats).toBeGreaterThan(1);
  await expect(
    p.page.locator(".roundboard [data-seat] .token").first(),
  ).toBeHidden();
  // Every team has its traveler, standing: the head well over the hips, over its own spot.
  await expect
    .poll(
      async () =>
        p.page.evaluate(
          () =>
            (
              (window as unknown as { __w3d?: { top: number[] | null }[] })
                .__w3d ?? []
            ).filter((t) => t.top && t.top[1] > t.top[4] + 15).length,
        ),
      { timeout: 20_000 },
    )
    .toBe(seats);

  // A move: the team's traveler walks it, and stands where its token now is.
  const spot = () =>
    p.page.evaluate(() => {
      const el = document.querySelector<SVGGElement>(
        '.roundboard [data-seat="0"]',
      );
      const t = (
        (window as unknown as { __w3d?: { seat: number; at: number[] }[] })
          .__w3d ?? []
      ).find((x) => x.seat === 0);
      return el && t
        ? {
            x: Number(el.dataset.x),
            y: Number(el.dataset.y),
            off: Math.hypot(
              Number(el.dataset.x) - t.at[0],
              Number(el.dataset.y) - t.at[2],
            ),
          }
        : null;
    });
  const before = await spot();
  expect(before).not.toBeNull();
  await p.page.locator(ROLL).click({ timeout: 30_000 });
  await expect
    .poll(
      async () => {
        const now = await spot();
        return (
          !!now &&
          Math.hypot(now.x - before!.x, now.y - before!.y) > 30 &&
          now.off < 12
        );
      },
      { timeout: 45_000 },
    )
    .toBe(true);
  await expect(wrap).toBeVisible();
  await expect(p.page.locator(".ride-token")).toBeHidden();
  // The teams' faces are their travelers' portraits, and the pictures are there.
  const portrait = p.page.locator(".face.portrait:visible").first();
  await expect(portrait).toBeVisible();
  const pic = await portrait.evaluate((el) => /url\("?([^")]+)"?\)/.exec((el as HTMLElement).style.getPropertyValue("--pic"))?.[1] ?? "");
  expect(pic).toMatch(/\/3d\/portrait-[a-z]+(-hero)?\.webp(\?v=\w+)?$/);
  expect(await p.page.evaluate(async (u) => (await fetch(u)).status, pic)).toBe(200);

  // With the travelers up, a phone looks at the table from lower down than at the 2D board (38 degrees
  // back, not 26): people stand on it, and the room shows beyond its far edge.
  const leanNow = () =>
    p.page.evaluate(() => Number(/rotateX\((-?[\d.]+)deg\)/.exec(document.querySelector<HTMLElement>(".board-view")!.style.transform)?.[1] ?? 0));
  await expect.poll(leanNow, { timeout: 15_000 }).toBeCloseTo(38, 0);

  // Off in the settings: the 2D tokens are back, pictures of the same toys, their portraits as they were.
  await openMenu(p);
  await p.page.getByText("立体棋盘和公仔旅行者").click();
  await p.page.keyboard.press("Escape");
  await expect(p.page.locator(".boardwrap.w3d")).toHaveCount(0, {
    timeout: 10_000,
  });
  await expect(p.page.locator(".boardwrap .world3d")).toHaveCount(0);
  await expect(
    p.page.locator(".roundboard [data-seat] .token").first(),
  ).toBeVisible();
  await expect(p.page.locator('.roundboard [data-seat="0"] .figure image')).toHaveAttribute("href", /\/flat\/click-[a-z]+\.webp/);
  await expect(p.page.locator(".roundboard.map-on")).toBeVisible({ timeout: 15_000 });
  await expect(p.page.locator(".face.portrait:visible").first()).toBeVisible();
  // (and the board is seen as the 2D board is)
  await expect.poll(leanNow, { timeout: 10_000 }).toBeCloseTo(26, 0);
  expect(p.errors).toEqual([]);
});

test("走棋的人是走过去的：掷骰那一刻不会先朝终点窜一下再被拉回来，一路沿着格子内侧那一圈往前走到落点，不后退", async ({ browser }) => {
  test.setTimeout(180_000);
  const { defaultBrowserType: _ignored, ...iphone } = devices["iPhone 13"];
  const p = await newPhone(browser, "走路", { ...iphone, locale: "zh-CN" });
  // (every frame the layer draws: when, and where seat 0's traveler stands on the board, the table
  // unturned. Kept from the page's own frames, so nothing is missed between two looks from here.)
  await p.ctx.addInitScript(`window.__demoTest = { dice: [6, 6] }; window.__w3dDebug = true; window.__walk = [];
    try { localStorage.setItem("bt.w3d", "1"); localStorage.setItem("bt.w3d.keep", "1"); localStorage.setItem("bt.muted", "1"); ${LIGHT} } catch {}
    (() => {
      let seen = -1;
      const look = () => {
        requestAnimationFrame(look);
        const n = window.__w3dDrawn, me = (window.__w3d || []).find((t) => t.seat === 0);
        if (!window.__walking || !me || !me.pos || n === seen) return;
        seen = n;
        window.__walk.push([performance.now(), me.pos[0], me.pos[1]]);
      };
      requestAnimationFrame(look);
    })();`);
  await p.page.goto("/trip/demo");
  const gl = await p.page.evaluate(() => {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  });
  test.skip(!gl, "this browser has no WebGL");
  await p.page.getByRole("button", { name: "开始", exact: true }).click();
  await expect(p.page.locator(".boardwrap.w3d")).toBeVisible({ timeout: 45_000 });
  await expect.poll(async () => p.page.evaluate(() => ((window as unknown as { __w3d?: { top: number[] | null }[] }).__w3d ?? []).filter((t) => t.top && t.top[1] > t.top[4] + 15).length), { timeout: 20_000 }).toBeGreaterThan(1);
  await p.page.waitForTimeout(1500);
  const roll = p.page.locator(ROLL).first();
  await expect(roll).toBeVisible({ timeout: 20_000 });
  await p.page.evaluate(() => {
    (window as unknown as { __walking: boolean }).__walking = true;
  });
  await roll.click();
  // twelve spaces at 0.15 s each, after the dice and the push: the walk is over well inside 6 s
  await p.page.waitForTimeout(6000);
  // (a test machine draws in software, WebKit's a few frames a second: every frame it did draw is
  // here, however few)
  const walk = await p.page.evaluate(() => (window as unknown as { __walk: [number, number, number][] }).__walk);
  expect(walk.length).toBeGreaterThan(5);
  // (how far round the ring from Departure, at the bottom, in spaces: nine degrees each. It begins a little
  // to a side of the middle, among the others there)
  const deg = (x: number, z: number) => (Math.atan2(x, -z) * 180) / Math.PI;
  const a0 = 180;
  const along = walk.map(([t, x, z]) => {
    let d = deg(x, z) - a0;
    while (d < -90) d += 360;
    return { t, at: d / 9, off: Math.hypot(x - walk[0]![1], z - walk[0]![2]), r: Math.hypot(x, z) };
  });
  const end = along[along.length - 1]!;
  expect(end.at).toBeGreaterThan(11.4);
  expect(end.at).toBeLessThan(12.6);
  // Before it sets off (the dice in the air, the camera coming in): it only steps over to the ride's
  // line on its own space. (It used to make for the space it would land on, straight across the board,
  // for a frame, and be pulled back.)
  // (its first step is measured from where it stands: with the others round it at Departure that can be most of
  // a space short of the middle, and a frame of the walk itself was taken for the wait: twice on GitHub's WebKit)
  const first = along.findIndex((s) => s.at > along[0]!.at + 0.75);
  expect(first).toBeGreaterThan(0);
  for (const s of along.slice(0, first)) expect(s.off, `before the walk: ${JSON.stringify(along.slice(0, first + 1))}`).toBeLessThan(60);
  // On the way it stays on the ring where travelers stand, and never goes back.
  for (let i = 1; i < along.length; i++) {
    expect(Math.abs(along[i]!.r - along[0]!.r)).toBeLessThan(6);
    expect(along[i]!.at).toBeGreaterThan(along[i - 1]!.at - 0.05);
  }
  // (How even its pace is, frame by frame, is `stride`'s own test: tests/ride.test.ts. Not measured
  // here: a test machine draws in software, WebKit's a frame every third of a second, and the clock a
  // frame is read at says little about the moment its place was worked out. Checked against the wall
  // clock, this failed once in WebKit on CI with nothing wrong.)
});

test("自己走完，电脑队也一口气走过六格：每帧都在圈上，按步幅向前，两队各落地一次", async ({ browser }) => {
  test.setTimeout(180_000);
  const { defaultBrowserType: _ignored, ...iphone } = devices["iPhone 13"];
  const p = await newPhone(browser, "步幅", { ...iphone, locale: "zh-CN" });
  await p.page.clock.install();
  await p.ctx.addInitScript(`window.__demoTest = { dice: [1, 3, 2, 4] }; window.__w3dDebug = true;
    localStorage.setItem("bt.w3d", "1"); localStorage.setItem("bt.w3d.keep", "1"); localStorage.setItem("bt.muted", "1"); ${LIGHT}`);
  await p.page.goto("/trip/demo");
  test.skip(!(await p.page.evaluate(() => !!document.createElement("canvas").getContext("webgl2"))), "this browser has no WebGL2");
  // Leave one computer team, so the next throw can't cut its walk short.
  const fewer = p.page.getByRole("button", { name: "少一个电脑队" });
  await fewer.click();
  await fewer.click();
  await p.page.getByRole("button", { name: "开始", exact: true }).click();
  await expect(p.page.locator(".boardwrap.w3d")).toBeVisible({ timeout: 60_000 });
  await expect(p.page.locator(ROLL)).toBeVisible();

  // A single frame per tick, even on a software renderer. Read the walk and the feet together,
  // and independently locate the token on the 2D board (linear round the ring while it hops).
  await p.page.clock.pauseAt(await p.page.evaluate(() => Date.now() + 2000));
  type Traveler = {
    seat: number;
    pos: [number, number];
    arrivals: number;
    walk: { k: number; steps: number; from: number; dir: number } | null;
  };
  const frame = async (seat: number, ms: number) => {
    await p.page.clock.fastForward(ms);
    return p.page.evaluate((seat) => {
      const ts = (window as unknown as { __w3d: Traveler[] }).__w3d;
      const { pos, walk, arrivals } = ts.find((t) => t.seat === seat)!;
      const el = document.querySelector<SVGGElement>(`.roundboard [data-seat="${seat}"]`)!;
      const x = Number(el.dataset.x), z = Number(el.dataset.y);
      return { pos, walk, arrivals, x, z, ring: Number(el.dataset.ring), off: Math.hypot(pos[0] - x, pos[1] - z) };
    }, seat);
  };
  // The phone's own ride to the tax space, then the computer's throw from Departure.
  expect(await tap(p)).toBe("roll");
  let rode = false;
  for (let i = 0; i < 16; i++) {
    if ((await frame(0, 200)).walk) rode = true;
  }
  expect(rode).toBe(true);
  expect(await frame(0, 100)).toMatchObject({ walk: null, arrivals: 1 });
  expect(await tap(p)).toBe("end");

  // Departure is at the bottom. The computer team stands alone, nine degrees per space (two spaces from
  // ours when it lands: nobody has to step aside).
  const along = (x: number, z: number) => (Math.atan2(-x, z) * 20) / Math.PI;
  const crossed = new Set<number>();
  let previous = 0;
  for (let i = 0; i < 40; i++) {
    const { pos, walk, arrivals, x, z, ring } = await frame(1, 100);
    const token = along(x, z), at = along(...pos);
    if (token > 0.01 && token < 5.99) expect(walk, `token at ${token}`).not.toBeNull();
    if (!walk) continue;
    expect(walk).toMatchObject({ from: 0, dir: 1, steps: 6 });
    expect(arrivals).toBe(0);
    expect(walk.k).toBeCloseTo(token, 1);
    expect(Math.abs(at - stride(walk.k, walk.steps))).toBeLessThan(1 / 3);
    expect(Math.abs(Math.hypot(...pos) - ring)).toBeLessThan(6);
    expect(at).toBeGreaterThanOrEqual(previous - 0.001);
    previous = at;
    crossed.add(Math.floor(walk.k));
  }
  expect([...crossed]).toEqual([0, 1, 2, 3, 4, 5]);
  for (const seat of [0, 1]) {
    const end = await frame(seat, 100);
    expect(end).toMatchObject({ walk: null, arrivals: 1 });
    expect(end.off).toBeLessThan(1);
    expect(along(...end.pos)).toBeCloseTo(seat ? 6 : 4, 1);
  }
  // Both landings were stamped with the real stamp, the computer team's too: the drawn one stays away.
  expect(await p.page.evaluate(() => (window as unknown as { __w3dStamp: { hits: number } }).__w3dStamp.hits)).toBe(2);
  await expect(p.page.locator(".other-stamp")).toHaveClass(/\breal\b/);
  expect(p.errors).toEqual([]);
});

test("几队站在一起，别的队掷骰：骰子还在滚的时候谁都不动；它一走，留下的才补上，它沿着格子边上那一圈往前走，最后两格才让到自己的位置", async ({ browser }) => {
  test.setTimeout(180_000);
  const { defaultBrowserType: _ignored, ...iphone } = devices["iPhone 13"];
  const p = await newPhone(browser, "让", { ...iphone, locale: "zh-CN" });
  await p.page.clock.install();
  // (both throws 5 + 6: the second team joins ours in Istanbul, behind it)
  await p.ctx.addInitScript(`window.__demoTest = { dice: [5, 6, 5, 6] }; window.__w3dDebug = true;
    localStorage.setItem("bt.w3d", "1"); localStorage.setItem("bt.w3d.keep", "1"); localStorage.setItem("bt.muted", "1"); ${LIGHT}`);
  await p.page.goto("/trip/demo");
  test.skip(!(await p.page.evaluate(() => !!document.createElement("canvas").getContext("webgl2"))), "this browser has no WebGL2");
  await p.page.getByRole("button", { name: "开始", exact: true }).click();
  await expect(p.page.locator(".boardwrap.w3d")).toBeVisible({ timeout: 60_000 });
  await expect(p.page.locator(ROLL)).toBeVisible();
  await p.page.clock.pauseAt(await p.page.evaluate(() => Date.now() + 2000));
  type Toy = { seat: number; x: number; y: number; hx: number; hy: number; size: number; goes: boolean; walk: { k: number; steps: number } | null };
  const frame = async (ms: number) => {
    await p.page.clock.fastForward(ms);
    return p.page.evaluate(() =>
      (window as unknown as { __w3d: { seat: number; pos: [number, number]; size: number; walk: { k: number; steps: number } | null }[] }).__w3d.map((t): Toy => {
        const { hx, hy, walking } = document.querySelector<SVGGElement>(`.roundboard [data-seat="${t.seat}"]`)!.dataset;
        return { seat: t.seat, x: t.pos[0], y: t.pos[1], hx: Number(hx), hy: Number(hy), size: t.size, goes: walking !== undefined, walk: t.walk };
      }),
    );
  };
  // Our own throw and what it asks, to the end of our turn.
  expect(await tap(p)).toBe("roll");
  for (let i = 0, asked: string | null = null; i < 80 && asked !== "end"; i++) {
    await frame(150);
    asked = await tap(p);
  }
  // Then a computer's, from among the others on Departure.
  let stood = await frame(50);
  let now = stood;
  for (let i = 0; i < 80 && !now.some((t) => t.goes); i++) {
    stood = now;
    now = await frame(50);
  }
  const goer = now.find((t) => t.goes)!;
  expect(goer, "a computer team has thrown").toBeTruthy();
  const from = stood.find((t) => t.seat === goer.seat)!;
  const near = stood.filter((t) => t.seat !== goer.seat && Math.hypot(t.x - from.x, t.y - from.y) < 150);
  expect(near.length, "others stand with it").toBeGreaterThan(1);
  const gone = (t: Toy) => Math.hypot(t.x - stood.find((o) => o.seat === t.seat)!.x, t.y - stood.find((o) => o.seat === t.seat)!.y);
  // (round the ring from Departure, at the bottom: nine degrees a space)
  const along = (t: { x: number; y: number }) => (Math.atan2(-t.x, t.y) * 180) / Math.PI;
  let waited = 0;
  let last = along(from);
  let rings = 0;
  for (let i = 0; i < 160; i++) {
    const me = now.find((t) => t.seat === goer.seat)!;
    if (!me.walk && me.goes && gone(me) < 1) {
      waited++;
      for (const t of now) expect(gone(t), `${t.seat} waits for the dice`).toBeLessThan(1);
    } else if (me.walk) {
      expect(along(me), "it only goes on").toBeGreaterThan(last - 0.7);
      last = Math.max(last, along(me));
      const spaces = stride(me.walk.k, me.walk.steps);
      if (spaces > 2.1 && spaces < me.walk.steps - 2.1) {
        rings++;
        expect(Math.abs(Math.hypot(me.x, me.y) - 294), `on the ring beside the spaces, ${spaces.toFixed(1)} along`).toBeLessThan(6);
        expect(me.size).toBeCloseTo(1, 1);
      }
    } else if (waited && now.every((t) => Math.hypot(t.x - t.hx, t.y - t.hy) < 1)) break;
    now = await frame(50);
  }
  expect(waited, "the dice rolled first").toBeGreaterThan(5);
  expect(rings).toBeGreaterThan(5);
  // Everybody in place: those who stayed have closed up, and it stands in the row behind ours.
  for (const t of now) expect(Math.hypot(t.x - t.hx, t.y - t.hy), `${t.seat} in its place`).toBeLessThan(1);
  expect(Math.max(...near.map((o) => gone(now.find((t) => t.seat === o.seat)!)))).toBeGreaterThan(15);
  const end = now.find((t) => t.seat === goer.seat)!;
  expect(Math.hypot(end.x, end.y)).toBeLessThan(230);
  expect(p.errors).toEqual([]);
});

test("落地那一刻：旅行者到了先站稳，等章盖下来再转身朝桌子（半秒，不是一下子拧过来），不在原地接着跑；骰子的点数在章落下之前收起；一枚真的木柄章从空中落到棋子旁边，碰到棋盘的那一刻震动、溅墨点，抬走以后印子留在棋盘上", async ({ browser }) => {
  test.setTimeout(240_000);
  const { defaultBrowserType: _ignored, ...iphone } = devices["iPhone 13"];
  const p = await newPhone(browser, "落地", { ...iphone, locale: "zh-CN" });
  await p.page.clock.install();
  // (2 + 4: six spaces round from the Departure space. The phone's buzzes are noted with the page's clock.)
  await p.ctx.addInitScript(`window.__demoTest = { dice: [2, 4] }; window.__w3dDebug = true; window.__buzz = [];
    Object.defineProperty(Navigator.prototype, "vibrate", { configurable: true, value(pattern) { window.__buzz.push([Date.now(), JSON.stringify(pattern)]); return true; } });
    localStorage.setItem("bt.w3d", "1"); localStorage.setItem("bt.w3d.keep", "1"); localStorage.setItem("bt.muted", "1"); ${LIGHT}`);
  await p.page.goto("/trip/demo");
  test.skip(!(await p.page.evaluate(() => !!document.createElement("canvas").getContext("webgl2"))), "this browser has no WebGL2");
  await p.page.getByRole("button", { name: "开始", exact: true }).click();
  await expect(p.page.locator(".boardwrap.w3d")).toBeVisible({ timeout: 60_000 });
  await expect(p.page.locator(ROLL)).toBeVisible();
  // One frame a tick, whatever the machine (as in the walk's test above).
  await p.page.clock.pauseAt(await p.page.evaluate(() => Date.now() + 2000));
  type Stamp = { key: number | null; up: number | null; hits: number; at: [number, number]; inks: [number, number][] };
  type Row = { rel: number | null; head: number; base: string; arrivals: number; dice: string | null; buzz: [number, string][]; land: number; pos: [number, number]; stamp: Stamp; drops: number; drawn: boolean };
  const frame = async (ms: number): Promise<Row> => {
    await p.page.clock.fastForward(ms);
    return p.page.evaluate(() => {
      const w = window as unknown as { __w3d?: { seat: number; head: number; base: string; arrivals: number; pos: [number, number] }[]; __buzz: [number, string][]; __w3dStamp: Stamp; __w3dSparks: { stamp: number } };
      const me = (w.__w3d ?? []).find((t) => t.seat === 0);
      const ride = document.querySelector<HTMLElement>(".ride");
      const land = Number(ride?.dataset.land ?? 0);
      return {
        // (ms since this screen's landing: the moment the stamp starts down)
        rel: land ? Date.now() - land : null,
        land,
        head: me?.head ?? 0,
        base: me?.base ?? "",
        arrivals: me?.arrivals ?? 0,
        dice: document.querySelector<HTMLElement>(".ride-dice")?.style.opacity ?? null,
        buzz: w.__buzz,
        pos: me?.pos ?? [0, 0],
        stamp: w.__w3dStamp,
        drops: w.__w3dSparks.stamp,
        // (the drawn stamp and its ink, laid over the board without the 3D one)
        drawn: !!document.querySelector(".ride-ink.on"),
      };
    });
  };
  expect(await tap(p)).toBe("roll");
  const rows: Row[] = [];
  for (let i = 0; i < 400; i++) {
    const last = rows[rows.length - 1];
    if (last && last.rel! > 900) break;
    // (in strides while the dice fly and the walk begins, frame by frame from its last steps on)
    const row = await frame(last ? 16 : 48);
    if (row.rel !== null && row.rel >= -320) rows.push(row);
  }
  expect(rows.length).toBeGreaterThan(60);
  const turn = (a: number, b: number) => Math.atan2(Math.sin(b - a), Math.cos(b - a));

  // The dice's sum, floating over the board where the stamp may come down: up for the walk, gone as it lands.
  expect(rows[0].dice).toBe("1");
  const landing = rows.findIndex((r) => r.rel! >= 0);
  expect(Number(rows[landing - 1].dice)).toBeLessThan(0.2);
  for (const r of rows.slice(landing)) expect(r.dice).toBe("0");

  // The traveler comes to its space (once), and stands at once: it used to run on the spot for 0.4 s.
  const at = rows.findIndex((r) => r.arrivals === 1);
  expect(at).toBeGreaterThanOrEqual(landing);
  expect(rows[at].rel!).toBeLessThan(60);
  expect(rows[at - 1].base).not.toBe("idle");
  for (const r of rows.slice(at)) expect(r.base, `at ${r.rel} ms`).toBe("idle");
  expect(rows[rows.length - 1].arrivals).toBe(1);

  // It plants its weight while the stamp comes down (it touches the page 80 ms after the landing):
  // not turning yet. It used to be half way round by then.
  const since = (r: Row) => r.rel! - rows[at].rel!;
  for (const r of rows.slice(landing, at + 1)) expect(Math.abs(turn(rows[landing].head, r.head))).toBeLessThan(0.08);
  for (const r of rows.slice(at).filter((r) => since(r) <= 80)) expect(Math.abs(turn(rows[at].head, r.head)), `planted at ${since(r)} ms`).toBeLessThan(0.08);
  // Then it turns round to the table as a person does: never more than 0.16 of a radian in a frame
  // (ten radians a second; it spun at over thirty), always the same way, most of the way in 0.7 s.
  let total = 0;
  let way = 0;
  for (let i = at + 1; i < rows.length; i++) {
    const by = turn(rows[i - 1].head, rows[i].head);
    expect(Math.abs(by), `at ${rows[i].rel} ms`).toBeLessThan(0.16);
    if (Math.abs(by) > 0.03) {
      way ||= Math.sign(by);
      expect(Math.sign(by), `at ${rows[i].rel} ms`).toBe(way);
    }
    total += by;
    if (since(rows[i]) <= 200) expect(Math.abs(total), `at ${since(rows[i])} ms`).toBeLessThan(0.9);
  }
  const by700 = rows.findIndex((r, i) => i > at && since(r) >= 700);
  let done = 0;
  for (let i = at + 1; i <= by700; i++) done += turn(rows[i - 1].head, rows[i].head);
  expect(Math.abs(done), "it had its back to the table: round to face it").toBeGreaterThan(2.2);
  expect(Math.abs(total)).toBeLessThan(Math.PI + 0.3);

  // A real stamp drops out of the air beside it, touches the board when the drawn one did, 80 ms after
  // the landing (the thump and the buzz are for then), throwing up a ring of ink, and is gone; its ink
  // stays on the board, by the token.
  const down = rows.findIndex((r) => r.stamp.up === 0);
  expect(down).toBeGreaterThan(0);
  expect(rows[down].rel!).toBeGreaterThanOrEqual(80);
  expect(rows[down].rel!).toBeLessThan(80 + 40);
  const falling = rows.slice(0, down).filter((r) => r.stamp.up !== null);
  expect(falling.length).toBeGreaterThan(8);
  for (let i = 1; i < falling.length; i++) expect(falling[i].stamp.up!, `at ${falling[i].rel} ms`).toBeLessThan(falling[i - 1].stamp.up!);
  expect(rows[down - 1].drops).toBe(0);
  expect(rows[down].drops).toBe(1);
  const left = rows[rows.length - 1];
  expect(left.stamp).toMatchObject({ up: null, hits: 1 });
  expect(left.stamp.inks).toEqual([[left.stamp.key, 0.92]]);
  expect(Math.hypot(left.stamp.at[0] - left.pos[0], left.stamp.at[1] - left.pos[1])).toBeLessThan(150);
  expect(rows.some((r) => r.drawn), "the drawn one stays away").toBe(false);

  // The buzz for the landing: once, as the stamp touches the page, not as it starts down.
  const buzzes = rows[rows.length - 1].buzz.filter(([, pattern]) => pattern === "30").map(([when]) => when - rows[rows.length - 1].land);
  expect(buzzes.length).toBe(1);
  expect(buzzes[0]).toBeGreaterThanOrEqual(80);
  expect(buzzes[0]).toBeLessThan(80 + 40);
  expect(p.errors).toEqual([]);
});

test("立体棋盘出来以后，看不见的 2D 棋子不再蹦：等掷骰的时候棋盘上没有一个动画在跑（以前轮到的那个一直蹦，浏览器每一帧都把整张棋盘重排重画）；不开 3D，它照样蹦", async ({
  browser,
}) => {
  test.setTimeout(180_000);
  const { defaultBrowserType: _ignored, ...iphone } = devices["iPhone 13"];
  const open = async (name: string, on: boolean) => {
    const p = await newPhone(browser, name, { ...iphone, locale: "zh-CN" });
    await p.ctx.addInitScript(`window.__demoTest = { dice: [2, 1], speed: 0.5 };
    try { localStorage.setItem("bt.w3d", "${on ? 1 : 0}"); localStorage.setItem("bt.w3d.keep", "1"); localStorage.setItem("bt.muted", "1"); ${LIGHT} } catch {}`);
    await p.page.goto("/trip/demo");
    return p;
  };
  /** The animations running on the board right now (by name), and what the token on turn's hop is set to. */
  const moving = (p: Phone) =>
    p.page.evaluate(() => {
      const board = document.querySelector(".roundboard");
      if (!board) return null;
      const names = document
        .getAnimations()
        .filter((a) => a.playState === "running" && board.contains((a.effect as KeyframeEffect | null)?.target ?? null))
        .map((a) => (a as CSSAnimation).animationName ?? "other");
      const hop = board.querySelector(".token.now > .hop");
      return { names, hop: hop ? getComputedStyle(hop).animationName : null };
    });

  const p = await open("立体", true);
  const gl = await p.page.evaluate(() => {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  });
  test.skip(!gl, "this browser has no WebGL");
  await p.page.getByRole("button", { name: "开始", exact: true }).click();
  await expect(p.page.locator(".boardwrap.w3d")).toBeVisible({ timeout: 45_000 });
  await expect(p.page.locator(ROLL)).toBeVisible({ timeout: 20_000 });
  // (what the start plays, a stamp, a ring, runs out; then nothing on the board moves by itself)
  await expect.poll(() => moving(p), { timeout: 30_000 }).toEqual({ names: [], hop: "none" });
  // A token that waits is told to nod now and then (data-idle): out of sight, that starts nothing either.
  const nods = await p.page.evaluate(() => {
    const idle = document.querySelector<SVGGElement>(".roundboard .token:not(.now) > .hop");
    if (!idle) return null;
    idle.dataset.idle = "bob";
    return getComputedStyle(idle).animationName;
  });
  expect(nods).toBe("none");
  expect(p.errors).toEqual([]);

  // Without the 3D picture the 2D token is what shows whose turn it is: it hops as before.
  const q = await open("平面", false);
  await q.page.getByRole("button", { name: "开始", exact: true }).click();
  await expect(q.page.locator(ROLL)).toBeVisible({ timeout: 20_000 });
  await expect(q.page.locator(".boardwrap.w3d")).toHaveCount(0);
  await expect.poll(async () => (await moving(q))?.hop, { timeout: 20_000 }).toBe("hop");
  expect((await moving(q))?.names).toContain("hop");
  expect(q.errors).toEqual([]);
});

test("立体棋盘上的房子：开罗三栋、开普敦两栋、墨西哥城一座酒店，都立在格子上，每处有主人颜色的图钉，中间的小岛上这三座城的地标也立着；再盖一栋马上升起来", async ({
  browser,
}) => {
  test.setTimeout(150_000);
  const { defaultBrowserType: _ignored, ...iphone } = devices["iPhone 13"];
  const p = await newPhone(browser, "房子", { ...iphone, locale: "zh-CN" });
  await p.ctx
    .addInitScript(`window.__demoTest = { dice: [4, 5], speed: 0.3 }; window.__w3dDebug = true;
    try { localStorage.setItem("bt.w3d", "1"); localStorage.setItem("bt.w3d.keep", "1"); localStorage.setItem("bt.muted", "1"); ${LIGHT} } catch {}`);
  await p.page.goto("/trip/demo");
  const gl = await p.page.evaluate(() => {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  });
  test.skip(!gl, "this browser has no WebGL");
  await p.page.getByRole("button", { name: "开始", exact: true }).click();
  await expect(p.page.locator(ROLL)).toBeVisible({ timeout: 15_000 });
  // (the travelers in first: reloaded while their pictures still load, WebKit says so in the console)
  await expect(p.page.locator(".boardwrap.w3d")).toBeVisible({ timeout: 45_000 });
  // (as tests/e2e/board.spec.ts: our team owns Cairo and Cape Town, a computer team Mexico City)
  await p.page.evaluate(() => {
    const st = JSON.parse(localStorage.getItem("bt.demo.room")!);
    const d = st.game.s.deeds;
    for (const [at, owner, houses] of [
      [1, 0, 3],
      [3, 0, 2],
      [8, 1, 5],
    ])
      Object.assign(d[at], { owner, houses, mort: false });
    localStorage.setItem("bt.demo.room", JSON.stringify(st));
  });
  await p.page.reload();
  await expect(p.page.locator(ROLL)).toBeVisible({ timeout: 15_000 });
  await expect(p.page.locator(".boardwrap.w3d")).toBeVisible({
    timeout: 45_000,
  });
  // On the islands in the middle, the landmarks of the three cities that are somebody's stand; the rest are for sale.
  const standing = () =>
    p.page.evaluate(() => {
      const isles = (window as unknown as { __w3dIsles?: { cities?: Record<string, { color: string | null; up: number }> } }).__w3dIsles;
      return Object.entries(isles?.cities ?? {}).filter(([, c]) => c.color && c.up === 1).map(([id]) => id).sort();
    });
  await expect.poll(standing, { timeout: 30_000 }).toEqual(["cairo", "capetown", "mexicocity"]);
  // The 2D buildings step aside; the town has the same ones standing.
  await expect(p.page.locator('.roundboard .bldg[data-at="1"]')).toBeHidden();
  const town = () =>
    p.page.evaluate(() =>
      Object.fromEntries(
        (
          (
            window as unknown as {
              __w3dTown?: { at: number; standing: number }[];
            }
          ).__w3dTown ?? []
        ).map((l) => [l.at, l.standing]),
      ),
    );
  await expect.poll(town, { timeout: 15_000 }).toEqual({ 1: 3, 3: 2, 8: 1 });
  // A pin stands at each of the three places, in its owner's colour (the 2D board's own mark's): ours
  // at Cairo and Cape Town, the computer team's at Mexico City.
  const marks = await p.page.evaluate(() => {
    const g = document.createElement("canvas").getContext("2d")!;
    return [1, 3, 8].map((at) => {
      g.fillStyle = document.querySelector(`.roundboard .sp[data-at="${at}"] .om circle`)?.getAttribute("fill") ?? "";
      return { at, color: String(g.fillStyle), standing: true, flat: false };
    });
  });
  expect(marks[0].color).toBe(marks[1].color);
  expect(marks[2].color).not.toBe(marks[0].color);
  const pins = () => p.page.evaluate(() => [...((window as unknown as { __w3dPins?: { at: number }[] }).__w3dPins ?? [])].sort((a, b) => a.at - b.at));
  await expect.poll(pins, { timeout: 15_000 }).toEqual(marks);
  // One more on Cape Town, from 我的: it stands up in 3D too.
  await p.page
    .locator("nav.tabs")
    .getByRole("button", { name: "我的" })
    .click();
  const card = p.page.locator(".p-mine .deed", { hasText: "开普敦" }).getByRole("button");
  if ((await card.getAttribute("aria-pressed")) !== "true") await card.click();
  await p.page.locator(".p-mine .deed-open").getByRole("button", { name: /^盖在这里/ }).click();
  await expect.poll(town, { timeout: 15_000 }).toEqual({ 1: 3, 3: 3, 8: 1 });
  expect(p.errors).toEqual([]);
});

test("两个手指：捏合放大缩小地图（停在最近的一档），转动转桌子，一起往上推棋盘斜得更多，记在这台手机上", async ({ browser, browserName }) => {
  test.skip(browserName !== "chromium", "several fingers at once: Chromium's touch events");
  test.setTimeout(120_000);
  const { defaultBrowserType: _ignored, ...iphone } = devices["iPhone 13"];
  const p = await newPhone(browser, "手指", { ...iphone, locale: "zh-CN" });
  await p.ctx.addInitScript(`window.__demoTest = { dice: [4, 5], speed: 0.5 };
    try { localStorage.setItem("bt.map", "m"); localStorage.setItem("bt.muted", "1"); } catch {}`);
  await p.page.goto("/trip/demo");
  await p.page.getByRole("button", { name: "开始", exact: true }).click();
  await expect(p.page.locator(ROLL)).toBeVisible({ timeout: 15_000 });
  const wrap = p.page.locator(".boardwrap");
  await expect(wrap).toHaveAttribute("data-map", "m");
  const box = (await wrap.boundingBox())!;
  const cx = box.x + box.width / 2;
  const cy = box.y + box.height * 0.45;
  const cdp = await p.ctx.newCDPSession(p.page);
  /** Two fingers from a to b (each [[x1, y1], [x2, y2]] round the board's middle), in steps. */
  const fingers = async (a: number[][], b: number[][], steps = 12) => {
    const at = (t: number) => a.map((q, i) => ({ x: cx + q[0] + (b[i][0] - q[0]) * t, y: cy + q[1] + (b[i][1] - q[1]) * t, id: i }));
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: at(0) });
    for (let k = 1; k <= steps; k++) {
      await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: at(k / steps) });
      await p.page.waitForTimeout(16);
    }
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await p.page.waitForTimeout(300);
  };
  // Pinched out: the largest size; pinched in: the whole board.
  await fingers([[-30, 0], [30, 0]], [[-75, 0], [75, 0]]);
  await expect(wrap).toHaveAttribute("data-map", "l");
  await fingers([[-90, 0], [90, 0]], [[-25, 0], [25, 0]]);
  await expect(wrap).toHaveAttribute("data-map", "s");
  expect(await p.page.evaluate(() => localStorage.getItem("bt.map"))).toBe("s");
  // Both up together: the board leans back further, remembered.
  const leanNow = () =>
    p.page.evaluate(() => Number(/rotateX\((-?[\d.]+)deg\)/.exec(document.querySelector<HTMLElement>(".board-view")!.style.transform)?.[1] ?? 0));
  const before = await leanNow();
  await fingers([[-40, 60], [40, 60]], [[-40, -40], [40, -40]]);
  await expect.poll(leanNow).toBeGreaterThan(before + 6);
  expect(Number(await p.page.evaluate(() => localStorage.getItem("bt.tilt")))).toBeGreaterThan(before + 6);
  // Twisted: the table turns.
  const turnNow = () =>
    p.page.evaluate(() => Number(/rotate\((-?[\d.]+)\)/.exec(document.querySelector(".roundboard g[transform^='rotate(']")?.getAttribute("transform") ?? "")?.[1] ?? 0));
  const was = await turnNow();
  await fingers([[-60, 0], [60, 0]], [[-52, -30], [52, 30]]);
  await expect.poll(async () => Math.abs((await turnNow()) - was)).toBeGreaterThan(5);
  // Both along together, the bigger map goes with them.
  await fingers([[-30, 0], [30, 0]], [[-45, 0], [45, 0]]);
  await expect(wrap).toHaveAttribute("data-map", "m");
  const panNow = () => p.page.evaluate(() => document.querySelector<HTMLElement>(".board-pan")!.style.transform);
  const panWas = await panNow();
  await fingers([[-40, 0], [40, 0]], [[-100, 0], [-20, 0]]);
  expect(await panNow()).not.toBe(panWas);
  await expect(wrap).toHaveAttribute("data-map", "m");
  expect(p.errors).toEqual([]);
});

test("立体棋盘中间的小岛：平面地图让开；买下一座城，它的地标从岛上长出来、底座换成主人的颜色；走到哪座岛边上哪座岛亮；有队飞去别的地区，小飞机从一座岛飞到另一座；关掉 3D，平面地图回来", async ({ browser }) => {
  test.setTimeout(240_000);
  const { defaultBrowserType: _ignored, ...iphone } = devices["iPhone 13"];
  const p = await newPhone(browser, "小岛", { ...iphone, locale: "zh-CN" });
  await p.ctx.addInitScript(`window.__demoTest = { dice: [4, 5], speed: 0.3 }; window.__w3dDebug = true;
    try { localStorage.setItem("bt.w3d", "1"); localStorage.setItem("bt.w3d.keep", "1"); localStorage.setItem("bt.muted", "1"); ${LIGHT} } catch {}`);
  await p.page.goto("/trip/demo");
  const gl = await p.page.evaluate(() => {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  });
  test.skip(!gl, "this browser has no WebGL");
  await p.page.getByRole("button", { name: "开始", exact: true }).click();
  // There with the board; the flat map, its flights and its planes step aside. Every city is for sale.
  await expect(p.page.locator(".boardwrap.w3d.isles3d")).toBeVisible({ timeout: 60_000 });
  type Isles = { up: boolean; near: number; rings: number[]; flying: boolean; flights: number; cities: Record<string, { color: string | null; up: number; flag: number; isle: number }> };
  const isles = () => p.page.evaluate(() => (window as unknown as { __w3dIsles?: Isles }).__w3dIsles ?? null);
  await expect.poll(async () => Object.values((await isles())?.cities ?? {}).filter((c) => !c.color && !c.up).length, { timeout: 15_000 }).toBe(22);
  expect(await p.page.locator(".roundboard .routemap").evaluate((el) => getComputedStyle(el).visibility)).toBe("hidden");
  // Our first throw is 4 + 5, Rio. Bought, its landmark comes up on its region's island, in our colour,
  // and our flag after it; and that island has our ring in the water round it while we're there.
  for (const end = Date.now() + 60_000; Date.now() < end && !(await isles())?.cities.rio.color; ) if (!(await tap(p))) await p.page.waitForTimeout(100);
  await expect.poll(async () => { const c = (await isles())!.cities.rio; return [c.up, c.flag]; }, { timeout: 20_000 }).toEqual([1, 1]);
  const rio = (await isles())!.cities.rio;
  expect(rio.color).toBe(await p.page.evaluate(() => document.querySelector('.roundboard .sp[data-at="9"] .om circle')?.getAttribute("fill")));
  // Played on (buying nothing) till a team flies to another region: a little airliner flies from island
  // to island. (Noted in the page as it happens: a flight is a few seconds, and a slow machine's looks
  // are further apart. So are the islands the teams on turn are by.)
  await p.page.evaluate(() => {
    const w = window as unknown as { __w3dIsles?: Isles; __flew?: boolean; __near?: number[] };
    w.__near = [];
    const look = () => {
      const g = w.__w3dIsles;
      if (g?.flying) w.__flew = true;
      if (g?.near && g.rings[g.near] > 0.5 && !w.__near!.includes(g.near)) w.__near!.push(g.near);
      requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
  });
  const seen = () => p.page.evaluate(() => { const w = window as unknown as { __flew?: boolean; __near: number[] }; return { flew: !!w.__flew, near: w.__near.length }; });
  let last = await seen();
  for (const end = Date.now() + 150_000; Date.now() < end && !(last.flew && last.near > 1); last = await seen()) if (!(await tap(p, { declineBuys: true }))) await p.page.waitForTimeout(100);
  expect(last.flew, `a flight between the islands (${JSON.stringify(await isles()).slice(0, 300)})`).toBe(true);
  expect(last.near, "the island a team is by lights up, one and then another").toBeGreaterThan(1);
  await expect.poll(async () => (await isles())?.flying, { timeout: 15_000 }).toBe(false);
  // Off in the settings: the flat map is back.
  await openMenu(p);
  await p.page.getByText("立体棋盘和公仔旅行者").click();
  await p.page.keyboard.press("Escape");
  await expect(p.page.locator(".boardwrap.isles3d")).toHaveCount(0, { timeout: 10_000 });
  await expect(p.page.locator(".roundboard .routemap")).toBeVisible();
  expect(p.errors).toEqual([]);
});

test("每个旅行者做动作（挥手、欢呼、难过……）时脚都在身子下面：动作不会互相串（之前第二个以后的人一做动作腿就翻到头上）", async ({ browser }) => {
  test.setTimeout(180_000);
  const { defaultBrowserType: _ignored, ...iphone } = devices["iPhone 13"];
  const p = await newPhone(browser, "动作", { ...iphone, locale: "zh-CN" });
  await p.ctx.addInitScript(`window.__demoTest = { dice: [4, 5], speed: 0.3 }; window.__w3dDebug = true;
    try { localStorage.setItem("bt.w3d", "1"); localStorage.setItem("bt.w3d.keep", "1"); localStorage.setItem("bt.muted", "1"); ${LIGHT} } catch {}`);
  await p.page.goto("/trip/demo");
  const gl = await p.page.evaluate(() => {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  });
  test.skip(!gl, "this browser has no WebGL");
  await p.page.getByRole("button", { name: "开始", exact: true }).click();
  await expect(p.page.locator(".boardwrap.w3d")).toBeVisible({ timeout: 60_000 });
  type T = { seat: number; fold: number | null; made: number };
  const travelers = () => p.page.evaluate(() => ((window as unknown as { __w3d?: T[] }).__w3d ?? []).map((t) => ({ seat: t.seat, fold: t.fold, made: t.made })));
  // Played on (buying nothing) till every team's traveler has made a gesture or two (each waves as
  // its turn comes, and reacts to what happens).
  for (const end = Date.now() + 120_000; Date.now() < end; ) {
    const ts = await travelers();
    if (ts.length >= 4 && ts.every((t) => t.made >= 2)) break;
    if (!(await tap(p, { declineBuys: true }))) await p.page.waitForTimeout(100);
  }
  const ts = await travelers();
  expect(ts.length).toBeGreaterThanOrEqual(4);
  for (const t of ts) {
    expect(t.made, `seat ${t.seat} made gestures`).toBeGreaterThanOrEqual(1);
    // (standing, its feet are well under its hips, a jump's tuck or a crouch nearer; sent flying over the
    // middle, as a card may do, it lies nearly flat and they're level; folded over, they'd be well above)
    expect(t.fold, `seat ${t.seat}'s feet stayed under its hips`).toBeLessThan(3);
  }
  // And after all those moves, quick on one another, every token is where the board says it is: a walk
  // cut short by the next move doesn't leave it (or its traveler) part of the way.
  await expect
    .poll(
      () =>
        p.page.evaluate(() =>
          Array.from(document.querySelectorAll<SVGGElement>(".roundboard [data-seat]")).every((el) => {
            if (el.dataset.walking !== undefined) return true;
            const m = /translate\((-?[\d.]+) (-?[\d.]+)\)/.exec(el.getAttribute("transform") ?? "");
            return !!m && m[1] === el.dataset.x && m[2] === el.dataset.y && el.dataset.x === el.dataset.hx && el.dataset.y === el.dataset.hy;
          }),
        ),
      { timeout: 15_000 },
    )
    .toBe(true);
  expect(p.errors).toEqual([]);
});

test("慢的屏幕：先少画一点（像素少一点，再去掉影子），记在这次访问里；还慢才回到 2D 棋盘", async ({ browser }) => {
  test.setTimeout(120_000);
  const { defaultBrowserType: _ignored, ...iphone } = devices["iPhone 13"];
  const p = await newPhone(browser, "慢", { ...iphone, locale: "zh-CN" });
  // (no `bt.w3d.keep`: the frame times are watched)
  await p.ctx.addInitScript(`window.__demoTest = { dice: [4, 5], speed: 0.5 }; window.__w3dDebug = true;
    try { localStorage.setItem("bt.w3d", "1"); localStorage.setItem("bt.muted", "1"); } catch {}`);
  await p.page.goto("/trip/demo");
  const gl = await p.page.evaluate(() => {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  });
  test.skip(!gl, "this browser has no WebGL");
  await p.page.getByRole("button", { name: "开始", exact: true }).click();
  await expect(p.page.locator(".boardwrap.w3d")).toBeVisible({ timeout: 60_000 });
  // (a slow phone, the same on every test browser and however fast the machine draws in software:
  // the page's clock says a frame the layer drew took 450 ms, and one it didn't draw 16. Under half a
  // second, which the page takes for the browser holding its frames back, and doesn't count.)
  await p.page.evaluate(() => {
    const w = window as unknown as { __w3dDrawn?: number };
    let now = performance.now();
    let drawn = w.__w3dDrawn ?? 0;
    performance.now = () => now;
    const tick = () => {
      now += (w.__w3dDrawn ?? 0) !== drawn ? 450 : 16;
      drawn = w.__w3dDrawn ?? 0;
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  const state = () =>
    p.page.evaluate(() => ({
      quality: (window as unknown as { __w3dQuality?: number }).__w3dQuality ?? 0,
      kept: sessionStorage.getItem("bt.w3d.q"),
      slow: sessionStorage.getItem("bt.w3d.slow"),
      on: !!document.querySelector(".boardwrap.w3d"),
    }));
  // A step down first, then another, each remembered for the visit; still slow with nothing left to give
  // up, the 2D board for the visit.
  await expect.poll(async () => (await state()).kept, { timeout: 30_000 }).toBe("1");
  await expect.poll(async () => (await state()).kept, { timeout: 30_000 }).toBe("2");
  await expect.poll(async () => (await state()).slow, { timeout: 30_000 }).toBe("1");
  await expect(p.page.locator(".boardwrap.w3d")).toHaveCount(0);
  await expect(p.page.locator(".roundboard [data-seat] .token").first()).toBeVisible();
  expect(p.errors).toEqual([]);
});

test("浏览器自己把每一帧都拖慢（省电模式一秒 30 帧、窗口被挡住）：画不画都一样慢，不是 3D 画得慢，画质不降", async ({ browser }) => {
  test.setTimeout(180_000);
  const { defaultBrowserType: _ignored, ...iphone } = devices["iPhone 13"];
  const p = await newPhone(browser, "省电", { ...iphone, locale: "zh-CN" });
  // (no `bt.w3d.keep`: the frame times are watched. Every frame is a third of a second after the last
  // by the page's clock, drawn or not, from the page's first frame on: the layer never sees how long
  // the test machine itself takes to draw, which on a slow one is slower than not drawing, as it
  // should be found)
  await p.ctx.addInitScript(`window.__demoTest = { dice: [4, 5], speed: 0.5 }; window.__w3dDebug = true;
    (function () { let now = performance.now(); performance.now = () => now; const tick = () => { now += 330; requestAnimationFrame(tick); }; requestAnimationFrame(tick); })();
    try { localStorage.setItem("bt.w3d", "1"); localStorage.setItem("bt.muted", "1"); } catch {}`);
  await p.page.goto("/trip/demo");
  const gl = await p.page.evaluate(() => {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  });
  test.skip(!gl, "this browser has no WebGL");
  await p.page.getByRole("button", { name: "开始", exact: true }).click();
  await expect(p.page.locator(".boardwrap.w3d")).toBeVisible({ timeout: 60_000 });
  type Watch = { n: number; drawn: number; idle: number; ours: boolean };
  const watch = () => p.page.evaluate(() => (window as unknown as { __w3dWatch?: Watch }).__w3dWatch ?? null);
  // Three times over, the frames are found slow, as slow without the drawing, and nothing is given up.
  await expect.poll(async () => (await watch())?.n ?? 0, { timeout: 120_000, intervals: [500] }).toBeGreaterThanOrEqual(3);
  const seen = (await watch())!;
  expect(seen.drawn).toBeGreaterThan(48);
  expect(seen.idle).toBeGreaterThan(48);
  expect(seen.ours).toBe(false);
  expect(
    await p.page.evaluate(() => ({
      quality: (window as unknown as { __w3dQuality?: number }).__w3dQuality ?? 0,
      kept: sessionStorage.getItem("bt.w3d.q"),
      slow: sessionStorage.getItem("bt.w3d.slow"),
    })),
  ).toEqual({ quality: 0, kept: null, slow: null });
  await expect(p.page.locator(".boardwrap.w3d")).toBeVisible();
  expect(p.errors).toEqual([]);
});

test("站在一起的旅行者有时会转向对方说两句：一个托腮或点头，另一个点头或摇头，再转回来", async ({ browser }) => {
  test.setTimeout(120_000);
  const { defaultBrowserType: _ignored, ...iphone } = devices["iPhone 13"];
  const p = await newPhone(browser, "聊天", { ...iphone, locale: "zh-CN" });
  await p.ctx.addInitScript(`window.__demoTest = { dice: [4, 5], speed: 0.5 }; window.__w3dDebug = true;
    try { localStorage.setItem("bt.w3d", "1"); localStorage.setItem("bt.w3d.keep", "1"); localStorage.setItem("bt.muted", "1"); ${LIGHT} } catch {}`);
  await p.page.goto("/trip/demo");
  const gl = await p.page.evaluate(() => {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  });
  test.skip(!gl, "this browser has no WebGL");
  await p.page.getByRole("button", { name: "开始", exact: true }).click();
  await expect(p.page.locator(".boardwrap.w3d")).toBeVisible({ timeout: 60_000 });
  // Everyone starts on the same space; while our team thinks about its throw, the others stand about.
  type T = { seat: number; chat: number | null; at: number[]; head: number };
  const talk = () =>
    p.page.evaluate(() => {
      const ts = ((window as unknown as { __w3d?: T[] }).__w3d ?? []) as T[];
      const a = ts.find((t) => t.chat !== null);
      const b = a && ts.find((t) => t.seat === a.chat);
      if (!a || !b || b.chat !== a.seat) return null;
      // (each turned toward the other: its heading against the way to the other, in radians)
      const off = (x: T, y: T) => {
        const want = Math.atan2(y.at[0] - x.at[0], y.at[2] - x.at[2]);
        return Math.abs(((((x.head - want) % (2 * Math.PI)) + 3 * Math.PI) % (2 * Math.PI)) - Math.PI);
      };
      return Math.max(off(a, b), off(b, a));
    });
  await expect.poll(talk, { timeout: 60_000, intervals: [250] }).not.toBeNull();
  // (turned to each other: within a second or two on a phone; a test machine drawing in software takes
  // a second a frame at its slowest, and a talk lasts as many frames there as anywhere)
  await expect.poll(async () => (await talk()) ?? 9, { timeout: 30_000, intervals: [200] }).toBeLessThan(0.6);
  expect(p.errors).toEqual([]);
});

test("房间：立体棋盘放在木桌上，窗外的太阳照进来；这一局玩下去，从下午到黄昏，到夜里的灯下，再到第二天早上，远处的墙也跟着变", async ({ browser }) => {
  test.setTimeout(120_000);
  const { defaultBrowserType: _ignored, ...iphone } = devices["iPhone 13"];
  const p = await newPhone(browser, "房间", { ...iphone, locale: "zh-CN" });
  // (the room's day held at an early afternoon; the drawing read back at a grid of spots over its frame)
  await p.ctx.addInitScript(`window.__demoTest = { dice: [4, 5], speed: 0.5 }; window.__w3dDebug = true; window.__w3dDay = 0.1;
    window.__w3dLook = [0.04, 0.27, 0.5, 0.73, 0.96].flatMap((x) => [0.04, 0.27, 0.5, 0.73, 0.96].map((y) => [x, y]));
    try { localStorage.setItem("bt.w3d", "1"); localStorage.setItem("bt.w3d.keep", "1"); localStorage.setItem("bt.muted", "1"); ${LIGHT} } catch {}`);
  await p.page.goto("/trip/demo");
  const gl = await p.page.evaluate(() => {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  });
  test.skip(!gl, "this browser has no WebGL");
  await p.page.getByRole("button", { name: "开始", exact: true }).click();
  await expect(p.page.locator(".boardwrap.w3d")).toBeVisible({ timeout: 60_000 });
  type Now = { p: number; sun: number; lamp: number; key: number; wall: string; dark: number; leak: number };
  const room = () =>
    p.page.evaluate(() => {
      const w = window as unknown as { __w3dRoom?: Now; __w3dSeen?: number[][] };
      return { now: w.__w3dRoom ?? null, seen: w.__w3dSeen ?? null };
    });
  const at = (day: number) => p.page.evaluate((d) => ((window as unknown as { __w3dDay: number }).__w3dDay = d), day);
  const light = (px: number[]) => px[0] + px[1] + px[2];

  // The afternoon: the sun through the window, no lamp. The table is drawn round the board (wood:
  // more red than blue, nothing showing through it), and the board's own face is the drawing's too
  // (world3d/print.ts), so the page shows through nowhere on the table. (With the print turned off
  // the face is the page's, under the drawing: tests/e2e/print.spec.ts.)
  await expect.poll(async () => (await room()).now?.sun ?? 0, { timeout: 20_000 }).toBeGreaterThan(2);
  const day = await room();
  expect(day.now!.lamp).toBe(0);
  // (drawn at its least here, the picture has no grade laid over it: the test after this one)
  expect(day.now!.dark).toBe(0);
  expect(day.now!.leak).toBe(0);
  const wood = day.seen!.findIndex((px) => px[3] === 255 && px[0] - px[2] > 40);
  expect(wood, "the table shows somewhere round the board").toBeGreaterThanOrEqual(0);
  await expect(p.page.locator(".boardwrap.w3d.printed")).toBeVisible({ timeout: 20_000 });
  // (looked at again until it is so: the spots are read as a frame is drawn, and the page marks the
  // board printed a frame before the first one with the face on it is. Read at once, on a machine that
  // draws a frame every third of a second, this found the frame before, the page showing through.)
  await expect
    .poll(async () => (await room()).seen!.filter((px) => px[3] < 120).length, { timeout: 20_000, message: "the board's face is drawn: the page shows through none of the 25 spots" })
    .toBe(0);

  // Sunset: the sun low and weaker, the wall another colour.
  await at(0.47);
  await expect.poll(async () => (await room()).now?.p).toBe(0.47);
  const dusk = await room();
  expect(dusk.now!.sun).toBeGreaterThan(0);
  expect(dusk.now!.sun).toBeLessThan(day.now!.sun);
  expect(dusk.now!.wall).not.toBe(day.now!.wall);

  // The night: the lamp over the table and no sun; the table darker than by day, the far wall dark.
  await at(0.7);
  await expect.poll(async () => (await room()).now?.lamp).toBe(1);
  const night = await room();
  expect(night.now!.sun).toBe(0);
  expect(night.now!.key).toBeGreaterThan(0);
  expect(night.now!.wall).not.toBe(dusk.now!.wall);
  expect(light(night.seen![wood]), "the table at night").toBeLessThan(light(day.seen![wood]));

  // The morning after: the sun again.
  await at(0.96);
  await expect.poll(async () => (await room()).now?.sun ?? 0).toBeGreaterThan(2);

  // A move at night: what its low camera looks into far off is the room's wall as it is now, not the
  // night sky; and it goes as any other, the board still in its room.
  await at(0.7);
  await p.page.evaluate(() => {
    const w = window as unknown as { __skyWall?: string; __w3dSeen?: number[][]; __rideTop?: number[] };
    new MutationObserver(() => {
      const wall = document.querySelector<HTMLElement>(".ride-sky")?.style.getPropertyValue("--room-wall");
      if (wall) w.__skyWall = wall;
    }).observe(document.querySelector(".boardwrap")!, { childList: true, subtree: true, attributes: true, attributeFilter: ["style"] });
    // (and, the camera right down on the move: what's drawn along the top of the frame)
    const look = () => {
      const sky = document.querySelector<HTMLElement>(".ride-sky");
      if (sky && Number(sky.style.opacity) > 0.99 && w.__w3dSeen) w.__rideTop = [0, 5, 10, 15, 20].map((i) => w.__w3dSeen![i][3]);
      requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
  });
  await p.page.locator(ROLL).click({ timeout: 30_000 });
  await expect.poll(() => p.page.evaluate(() => (window as unknown as { __skyWall?: string }).__skyWall ?? null), { timeout: 30_000 }).toBe(night.now!.wall);
  // Past the table's far edge is the room (chairs, the floor, the wall): the drawing is solid right
  // across the top of the frame.
  await expect.poll(() => p.page.evaluate(() => (window as unknown as { __rideTop?: number[] }).__rideTop ?? null), { timeout: 30_000 }).toEqual([255, 255, 255, 255, 255]);
  await expect(p.page.locator(ROLL)).toHaveCount(0, { timeout: 20_000 });
  await expect.poll(async () => (await room()).now?.lamp, { timeout: 20_000 }).toBe(1);
  await expect(p.page.locator(".boardwrap.w3d")).toBeVisible();
  expect(p.errors).toEqual([]);
});

test("调色：画面四角暗一点，夜里更暗；太阳低的时候窗户那一侧漏进一点光，太阳高或者落了就没有；画得最省的那一档不加", async ({ browser }) => {
  test.setTimeout(120_000);
  const { defaultBrowserType: _ignored, ...iphone } = devices["iPhone 13"];
  const p = await newPhone(browser, "调色", { ...iphone, locale: "zh-CN" });
  // (a step above the least it draws: the grade is laid over the picture there; the hour held at an
  // early afternoon)
  await p.ctx.addInitScript(`window.__demoTest = { dice: [4, 5], speed: 0.5 }; window.__w3dDebug = true; window.__w3dDay = 0.1;
    try { localStorage.setItem("bt.w3d", "1"); localStorage.setItem("bt.w3d.keep", "1"); localStorage.setItem("bt.muted", "1"); sessionStorage.setItem("bt.w3d.q", "1"); } catch {}`);
  await p.page.goto("/trip/demo");
  const gl = await p.page.evaluate(() => {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  });
  test.skip(!gl, "this browser has no WebGL");
  await p.page.getByRole("button", { name: "开始", exact: true }).click();
  await expect(p.page.locator(".boardwrap.w3d")).toBeVisible({ timeout: 60_000 });
  type Now = { p: number; sun: number; dark: number; leak: number };
  const room = () => p.page.evaluate(() => (window as unknown as { __w3dRoom?: Now }).__w3dRoom ?? null);
  const at = async (day: number) => {
    await p.page.evaluate((d) => ((window as unknown as { __w3dDay: number }).__w3dDay = d), day);
    await expect.poll(async () => (await room())?.p, { timeout: 30_000 }).toBe(day);
    return (await room())!;
  };
  // The afternoon: the corners a little dark, no leak while the sun is high.
  await expect.poll(async () => (await room())?.sun ?? 0, { timeout: 30_000 }).toBeGreaterThan(2);
  const day = (await room())!;
  expect(day.dark).toBeGreaterThan(0.1);
  expect(day.dark).toBeLessThan(0.16);
  expect(day.leak).toBe(0);
  // Sunset: the low sun leaks in. Night: the corners at their darkest, no sun to leak.
  const dusk = await at(0.47);
  expect(dusk.leak).toBeGreaterThan(0.02);
  expect(dusk.dark).toBeGreaterThanOrEqual(day.dark);
  const night = await at(0.7);
  expect(night.dark).toBeGreaterThan(0.28);
  expect(night.leak).toBe(0);
  expect(await p.page.evaluate(() => (window as unknown as { __w3dQuality?: number }).__w3dQuality)).toBe(1);
  expect(p.errors).toEqual([]);
});

test("夜里棋盘亮灯：白天四十盏路灯都不亮；房间的灯亮起来，路灯一盏接一盏亮满一圈，灯下的棋盘比白天亮、也更暖；天亮了又都灭掉", async ({ browser }) => {
  test.setTimeout(120_000);
  const { defaultBrowserType: _ignored, ...iphone } = devices["iPhone 13"];
  const p = await newPhone(browser, "夜灯", { ...iphone, locale: "zh-CN" });
  // (the room's day held at an early afternoon, as the room's own test does)
  await p.ctx.addInitScript(`window.__demoTest = { dice: [4, 5], speed: 0.5 }; window.__w3dDebug = true; window.__w3dDay = 0.1;
    try { localStorage.setItem("bt.w3d", "1"); localStorage.setItem("bt.w3d.keep", "1"); localStorage.setItem("bt.muted", "1"); ${LIGHT} } catch {}`);
  await p.page.goto("/trip/demo");
  const gl = await p.page.evaluate(() => {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  });
  test.skip(!gl, "this browser has no WebGL");
  await p.page.getByRole("button", { name: "开始", exact: true }).click();
  await expect(p.page.locator(".boardwrap.w3d.printed")).toBeVisible({ timeout: 60_000 });
  type Now = { lamp: number; lamps: number; beside: number[][] };
  const room = () =>
    p.page.evaluate(() => {
      const w = window as unknown as { __w3dRoom?: Now; __w3dSeen?: number[][] };
      return { now: w.__w3dRoom ?? null, seen: w.__w3dSeen ?? null };
    });
  const at = (day: number) => p.page.evaluate((d) => ((window as unknown as { __w3dDay: number }).__w3dDay = d), day);
  const light = (px: number[]) => px[0] + px[1] + px[2];
  const warmth = (px: number[]) => px[0] - px[2];

  // By day: no lamp lit. The picture is read at a spot on the board beside one of them (world3d/night.ts:
  // its pool of light reaches there), whichever of three is inside this phone's view.
  await expect.poll(async () => (await room()).now?.beside?.length ?? 0, { timeout: 20_000 }).toBe(3);
  const day = await room();
  expect(day.now!.lamp).toBe(0);
  expect(day.now!.lamps).toBe(0);
  const inside = ([x, y]: number[]) => x > 0.06 && x < 0.94 && y > 0.06 && y < 0.94;
  // (the board's place on the screen settles for a moment after the game comes up, as the action
  // window rises: the lamp is chosen once it has)
  await expect(p.page.locator(".stage .board-pan.moving")).toHaveCount(0, { timeout: 15_000 });
  let was = "";
  await expect
    .poll(
      async () => {
        const at = JSON.stringify((await room()).now!.beside);
        const still = at === was;
        was = at;
        return still;
      },
      { timeout: 20_000, intervals: [400] },
    )
    .toBe(true);
  const which = (await room()).now!.beside.findIndex(inside);
  expect(which, "one of the three lamps is in the picture").toBeGreaterThanOrEqual(0);
  /** What is drawn beside that lamp now. Where that is on the screen is found again every time, and the
   * colour taken from a frame drawn with the look on that very spot: read at a place on the screen
   * fixed once, a picture that had moved a few pixels since (this failed so once on CI) gave the colour
   * of the space next to the lamp, out of its light. */
  const beside = async (): Promise<number[]> => {
    let got: number[] | null = null;
    await expect
      .poll(
        async () => {
          got = await p.page.evaluate((k) => {
            const w = window as unknown as { __w3dRoom?: Now; __w3dLook?: number[][]; __w3dSeen?: number[][] };
            const spot = w.__w3dRoom?.beside?.[k];
            if (!spot) return null;
            const look = w.__w3dLook?.[0];
            if (!look || Math.abs(look[0] - spot[0]) > 0.002 || Math.abs(look[1] - spot[1]) > 0.002) {
              // (not looking there, or it has moved: look there, and wait for a frame drawn since)
              w.__w3dLook = [spot];
              w.__w3dSeen = undefined;
              return null;
            }
            return w.__w3dSeen?.[0] ?? null;
          }, which);
          return got !== null;
        },
        { timeout: 20_000, intervals: [120] },
      )
      .toBe(true);
    return got!;
  };
  const before = await beside();
  expect(before[3], "the board is drawn there").toBe(255);

  // Night: all forty lit (the wave round the ring takes two seconds), and that spot brighter and warmer.
  await at(0.7);
  await expect.poll(async () => (await room()).now?.lamps ?? 0, { timeout: 20_000 }).toBe(40);
  expect((await room()).now!.lamp).toBe(1);
  const after = await beside();
  expect(light(after), `lit: ${after} against ${before} by day`).toBeGreaterThan(light(before) + 24);
  expect(warmth(after)).toBeGreaterThan(warmth(before) + 8);

  // Morning: they go out again.
  await at(0.97);
  await expect.poll(async () => (await room()).now?.lamps ?? 40, { timeout: 20_000 }).toBe(0);
  // (and back at the afternoon this started in, that spot is as it was: the morning's sun lies elsewhere)
  await at(0.1);
  await expect.poll(async () => Math.abs(light(await beside()) - light(before)), { timeout: 15_000 }).toBeLessThan(12);
});

test("钱在棋盘上过手：走到别队的城市付租金，金币从自己的旅行者一枚接一枚飞到对方的旅行者身上，落完就没了", async ({ browser }) => {
  test.setTimeout(150_000);
  const { defaultBrowserType: _ignored, ...iphone } = devices["iPhone 13"];
  const p = await newPhone(browser, "金币", { ...iphone, locale: "zh-CN" });
  // (3 + 5: from the Departure space to Mexico City; the most coins seen in the air is kept, frame by frame)
  await p.ctx.addInitScript(`window.__demoTest = { dice: [3, 5], speed: 0.5 }; window.__w3dDebug = true;
    (function look() { const c = window.__w3dCoins; if (c) window.__coinsMost = Math.max(window.__coinsMost || 0, c.flying); requestAnimationFrame(look); })();
    try { localStorage.setItem("bt.w3d", "1"); localStorage.setItem("bt.w3d.keep", "1"); localStorage.setItem("bt.muted", "1"); ${LIGHT} } catch {}`);
  await p.page.goto("/trip/demo");
  const gl = await p.page.evaluate(() => {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  });
  test.skip(!gl, "this browser has no WebGL");
  await p.page.getByRole("button", { name: "开始", exact: true }).click();
  await expect(p.page.locator(ROLL)).toBeVisible({ timeout: 15_000 });
  await expect(p.page.locator(".boardwrap.w3d")).toBeVisible({ timeout: 45_000 });
  // (a computer team owns Mexico City, two houses on it: landing there costs rent)
  await p.page.evaluate(() => {
    const st = JSON.parse(localStorage.getItem("bt.demo.room")!);
    Object.assign(st.game.s.deeds[8], { owner: 1, houses: 2, mort: false });
    localStorage.setItem("bt.demo.room", JSON.stringify(st));
  });
  await p.page.reload();
  await expect(p.page.locator(ROLL)).toBeVisible({ timeout: 15_000 });
  await expect(p.page.locator(".boardwrap.w3d")).toBeVisible({ timeout: 45_000 });
  type Coins = { flying: number; landed: number; sent: number; last: { from: number; to: number; n: number } | null };
  const now = () =>
    p.page.evaluate(() => {
      const x = window as unknown as { __w3dCoins?: Coins; __coinsMost?: number };
      return { c: x.__w3dCoins ?? null, most: x.__coinsMost ?? 0 };
    });
  // Before anything is paid: no coin in the air, none ever sent to the graphics card.
  await expect.poll(async () => (await now()).c?.flying ?? -1, { timeout: 20_000 }).toBe(0);
  expect((await now()).c).toMatchObject({ landed: 0, sent: 0, last: null });

  await p.page.locator(ROLL).click({ timeout: 30_000 });
  // (a first visit to Mexico City: its boarding pass asks for a pick before anything is paid)
  await p.page.locator('.decide[data-kind="ban"] .choices button').first().click({ timeout: 30_000 });
  // The rent: from our traveler (seat 0) to the owner's (seat 1), four coins or more, seen in the air.
  await expect.poll(async () => (await now()).c?.last ?? null, { timeout: 60_000 }).toMatchObject({ from: 0, to: 1 });
  const paid = (await now()).c!.last!;
  expect(paid.n).toBeGreaterThanOrEqual(4);
  expect(paid.n).toBeLessThanOrEqual(12);
  // They all land, and then there is none in the air again.
  await expect.poll(async () => (await now()).c?.landed ?? 0, { timeout: 20_000 }).toBe(paid.n);
  await expect.poll(async () => (await now()).c?.flying ?? -1, { timeout: 10_000 }).toBe(0);
  expect((await now()).most, "coins were seen in the air").toBeGreaterThan(0);
  const sent = (await now()).c!.sent;
  await p.page.waitForTimeout(600);
  expect((await now()).c!.sent, "nothing is sent once they have landed").toBe(sent);
});

test("骰子是真的：从自己这边扔上棋盘，停在掷骰那一队旁边，朝上的就是掷出来的点数；总数在骰子上方弹出来，画的那对骰子不再出现；走完以后骰子收走", async ({ browser }) => {
  test.setTimeout(150_000);
  const { defaultBrowserType: _ignored, ...iphone } = devices["iPhone 13"];
  const p = await newPhone(browser, "骰子", { ...iphone, locale: "zh-CN" });
  // (and each drawing program the layer has the browser make is counted: `__made`)
  await p.ctx.addInitScript(`window.__demoTest = { dice: [4, 5], speed: 0.5 }; window.__w3dDebug = true;
    try { localStorage.setItem("bt.w3d", "1"); localStorage.setItem("bt.w3d.keep", "1"); localStorage.setItem("bt.muted", "1"); ${LIGHT} } catch {}
    window.__made = 0;
    for (const C of [window.WebGL2RenderingContext, window.WebGLRenderingContext]) {
      if (!C) continue;
      const link = C.prototype.linkProgram;
      C.prototype.linkProgram = function (program) { window.__made++; return link.call(this, program); };
    }`);
  await p.page.goto("/trip/demo");
  const gl = await p.page.evaluate(() => {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  });
  test.skip(!gl, "this browser has no WebGL");
  await p.page.getByRole("button", { name: "开始", exact: true }).click();
  await expect(p.page.locator(".boardwrap.w3d")).toBeVisible({ timeout: 60_000 });
  await expect(p.page.locator(ROLL)).toBeVisible({ timeout: 30_000 });
  // No dice on the board before a throw.
  expect(await p.page.evaluate(() => ((window as unknown as { __w3dDice?: unknown[] }).__w3dDice ?? []).length)).toBe(0);
  // What the first throw shows (the dice, their sum's sign, the walls the ride looks at) has its
  // drawing programs made as the board comes up, none as it's thrown: the browser makes one the first
  // time it's drawn and the page waits for it, a tenth of a second and more for the three a throw used
  // to make. Counted from when the middle of the board is there too (the islands' file may come after
  // the board).
  await expect.poll(() => p.page.evaluate(() => !!(window as unknown as { __w3dIsles?: { up: boolean } }).__w3dIsles?.up), { timeout: 45_000 }).toBe(true);
  const made = () => p.page.evaluate(() => (window as unknown as { __made: number }).__made);
  const madeBefore = await made();
  expect(madeBefore, "the layer's programs are counted").toBeGreaterThan(10);
  // (noted in the page, frame by frame: the dice once they lie still, flat on the board, and the sum is
  // up, with where the thrower's token stood and what the page shows of its drawn dice then. Still:
  // where they were a frame ago. A die has turned flat a few ms before its last bounce is down, the sum
  // already up: a frame drawn just then, on a busy page, found it a little over the board.)
  await p.page.evaluate(() => {
    type Die = { x: number; y: number; z: number; up: number; flat: number };
    const w = window as unknown as { __w3dDice?: Die[]; __lain?: unknown };
    const me = document.querySelector<SVGGElement>('.roundboard [data-seat="0"]')!;
    const from = { x: Number(me.dataset.x), y: Number(me.dataset.y) };
    let last = "";
    const look = () => {
      const dice = w.__w3dDice ?? [];
      const sum = document.querySelector<HTMLElement>(".ride-dice .dice-sum");
      const pair = document.querySelector<HTMLElement>(".ride-dice .dice3d");
      const at = JSON.stringify(dice.map((d) => [d.x, d.y, d.z]));
      const still = at === last;
      last = at;
      if (!w.__lain && still && dice.length === 2 && dice.every((d) => d.flat > 0.999) && sum && getComputedStyle(sum).opacity === "1")
        w.__lain = {
          ups: dice.map((d) => d.up).sort(),
          high: dice.map((d) => d.y),
          band: dice.map((d) => Math.round(Math.hypot(d.x, d.z))),
          near: dice.map((d) => Math.round(Math.hypot(d.x - from.x, d.z - from.y))),
          apart: Math.round(Math.hypot(dice[0].x - dice[1].x, dice[0].z - dice[1].z)),
          sum: sum.textContent,
          pair: pair ? getComputedStyle(pair).opacity : null,
        };
      requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
  });
  await p.page.locator(ROLL).click({ timeout: 30_000 });
  type Lain = { ups: number[]; high: number[]; band: number[]; near: number[]; apart: number; sum: string; pair: string | null };
  await expect.poll(() => p.page.evaluate(() => (window as unknown as { __lain?: Lain }).__lain ?? null), { timeout: 45_000, intervals: [250] }).not.toBeNull();
  const lain = (await p.page.evaluate(() => (window as unknown as { __lain?: Lain }).__lain))!;
  // The roll, up; flat on the board; between the globe and the tokens; beside the thrower, side by side.
  expect(lain.ups).toEqual([4, 5]);
  for (const y of lain.high) expect(y).toBeCloseTo(27, 0);
  for (const r of lain.band) {
    expect(r).toBeGreaterThan(215);
    expect(r).toBeLessThan(247);
  }
  for (const d of lain.near) {
    expect(d).toBeGreaterThan(60);
    expect(d).toBeLessThan(300);
  }
  expect(lain.apart).toBeGreaterThan(54);
  // The sum is up over them, and the drawn pair stays away.
  expect(lain.sum).toBe("9");
  expect(lain.pair).toBe("0");
  // The move over, the dice are taken off the board.
  await expect.poll(() => p.page.evaluate(() => ((window as unknown as { __w3dDice?: unknown[] }).__w3dDice ?? []).length), { timeout: 45_000 }).toBe(0);
  await expect(p.page.locator(".boardwrap.w3d")).toBeVisible();
  expect(await made(), "no drawing program was made for the throw").toBe(madeBefore);
  expect(p.errors).toEqual([]);
});

test("每一次掷骰都是真骰子：服务器还没回答时骰子在手里晃；别的队掷骰（这台手机上没有走棋镜头），骰子也扔上棋盘、停在那一队旁边，总数的牌子立在骰子上方，画的骰子不出现", async ({ browser }) => {
  test.setTimeout(240_000);
  const { defaultBrowserType: _ignored, ...iphone } = devices["iPhone 13"];
  const p = await newPhone(browser, "别队", { ...iphone, locale: "zh-CN" });
  await p.ctx.addInitScript(`window.__demoTest = { dice: [4, 5], speed: 0.3 }; window.__w3dDebug = true;
    try { localStorage.setItem("bt.w3d", "1"); localStorage.setItem("bt.w3d.keep", "1"); localStorage.setItem("bt.muted", "1"); ${LIGHT} } catch {}`);
  await p.page.goto("/trip/demo");
  const gl = await p.page.evaluate(() => {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  });
  test.skip(!gl, "this browser has no WebGL");
  await p.page.getByRole("button", { name: "开始", exact: true }).click();
  await expect(p.page.locator(".boardwrap.w3d")).toBeVisible({ timeout: 60_000 });
  await expect(p.page.locator(ROLL)).toBeVisible({ timeout: 30_000 });
  type Die = { x: number; y: number; z: number; up: number; flat: number };
  type Toss = { sum: string | null; hand: boolean };
  const now = () =>
    p.page.evaluate(() => {
      const w = window as unknown as { __w3dDice?: Die[]; __w3dToss?: Toss };
      return { dice: w.__w3dDice ?? [], toss: w.__w3dToss ?? null };
    });
  // In the hand (a test machine answers a throw at once, so the hand is held open here): the two dice
  // are up in the air over the board, not lying on it, and no sum yet.
  await p.page.evaluate(() => ((window as unknown as { __w3dHand?: number }).__w3dHand = 0));
  await expect.poll(async () => (await now()).toss?.hand, { timeout: 30_000 }).toBe(true);
  const held = await now();
  expect(held.dice.length).toBe(2);
  for (const d of held.dice) expect(d.y).toBeGreaterThan(90);
  expect(held.toss?.sum).toBeNull();
  // (the hand opened with nothing thrown: they're taken away)
  await p.page.evaluate(() => ((window as unknown as { __w3dHand?: number }).__w3dHand = undefined));
  await expect.poll(async () => (await now()).dice.length, { timeout: 30_000 }).toBe(0);
  // Another team's throw: noted in the page as its dice lie on the board with their sign up, while no
  // move's camera is on this phone (a ride's own sum is the page's, and isn't looked for here).
  await p.page.evaluate(() => {
    const w = window as unknown as { __w3dDice?: Die[]; __w3dToss?: Toss; __tossed?: unknown };
    const look = () => {
      const dice = w.__w3dDice ?? [];
      const sum = w.__w3dToss?.sum ?? null;
      if (!w.__tossed && sum !== null && !document.querySelector(".ride") && dice.length && dice.every((d) => d.flat > 0.999)) {
        const mid = { x: dice.reduce((a, d) => a + d.x, 0) / dice.length, z: dice.reduce((a, d) => a + d.z, 0) / dice.length };
        const tokens = Array.from(document.querySelectorAll<SVGGElement>(".roundboard [data-seat]")).map((el) => ({ seat: Number(el.dataset.seat), d: Math.hypot(Number(el.dataset.x) - mid.x, Number(el.dataset.y) - mid.z) }));
        tokens.sort((a, b) => a.d - b.d);
        w.__tossed = {
          sum,
          ups: dice.map((d) => d.up),
          high: dice.map((d) => d.y),
          band: dice.map((d) => Math.round(Math.hypot(d.x, d.z))),
          nearest: tokens[0] ?? null,
          drawn: document.querySelectorAll(".roll-moment .dice3d, .throw-dice, .ride-dice").length,
        };
      }
      requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
  });
  type Tossed = { sum: string; ups: number[]; high: number[]; band: number[]; nearest: { seat: number; d: number } | null; drawn: number };
  const tossed = () => p.page.evaluate(() => (window as unknown as { __tossed?: Tossed }).__tossed ?? null);
  let got: Tossed | null = null;
  for (const end = Date.now() + 180_000; Date.now() < end && !got; ) {
    got = await tossed();
    if (!got && !(await tap(p, { declineBuys: true }))) await p.page.waitForTimeout(100);
  }
  expect(got, "a throw with no ride on this phone, thrown with real dice").not.toBeNull();
  // Flat on the board's inner band, the faces up adding up to what the sign says, beside a team that
  // isn't this phone's, and nothing drawn in their place.
  for (const y of got!.high) expect(y).toBeCloseTo(27, 0);
  for (const r of got!.band) {
    expect(r).toBeGreaterThan(215);
    expect(r).toBeLessThan(247);
  }
  expect(Number(got!.sum.split(" ")[0])).toBe(got!.ups.reduce((a, b) => a + b, 0));
  expect(got!.nearest).not.toBeNull();
  expect(got!.nearest!.d).toBeLessThan(300);
  expect(got!.drawn).toBe(0);
  // Then they're taken off the board, sign and all.
  await expect.poll(async () => (await now()).toss?.sum ?? null, { timeout: 45_000 }).toBeNull();
  expect(p.errors).toEqual([]);
});

test("桌上的两叠牌是真的：抽牌时最上面一张离开牌堆（背面朝上），翻到正面举在镜头前，自己的落向行动窗口、别队的放回牌堆；页面上的牌等它落下才出现，不再自己翻", async ({ browser }) => {
  test.setTimeout(240_000);
  const { defaultBrowserType: _ignored, ...iphone } = devices["iPhone 13"];
  const p = await newPhone(browser, "抽牌", { ...iphone, locale: "zh-CN" });
  // 3 + 4 from Departure: the journey cards' space.
  await p.ctx.addInitScript(`window.__demoTest = { dice: [3, 4], speed: 0.5 }; window.__w3dDebug = true;
    try { localStorage.setItem("bt.w3d", "1"); localStorage.setItem("bt.w3d.keep", "1"); localStorage.setItem("bt.muted", "1"); ${LIGHT} } catch {}`);
  await p.page.goto("/trip/demo");
  const gl = await p.page.evaluate(() => {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  });
  test.skip(!gl, "this browser has no WebGL");
  await p.page.getByRole("button", { name: "开始", exact: true }).click();
  await expect(p.page.locator(".boardwrap.w3d")).toBeVisible({ timeout: 60_000 });
  await expect(p.page.locator(ROLL)).toBeVisible({ timeout: 30_000 });
  type Card = { deck: string; phase: string; facing: number; wide: number; y: number };
  const card = () => p.page.evaluate(() => (window as unknown as { __w3dCard?: Card | null }).__w3dCard ?? null);
  // (a draw is over in two seconds and a test machine may draw one frame in that: held here at
  // moments of it, as the layer takes it, and read back)
  const hold = (deck: string, t: number, mine: boolean) =>
    p.page.evaluate((d) => ((window as unknown as { __w3dDraw?: unknown }).__w3dDraw = d), { key: deck === "postcard" ? 1 : 2, deck, t, label: "明信片", title: "锦鲤附体", text: "留着用：免付一次租金。", mine, who: { letter: "B", name: "电脑 · 稳健", color: "#8a4fc4" } });
  const at = async (deck: string, t: number, mine: boolean, phase: string | null) => {
    await hold(deck, t, mine);
    await expect.poll(async () => (await card())?.phase ?? null, { timeout: 30_000, message: `${deck} at ${t} ms` }).toBe(phase);
    return card();
  };
  expect(await card()).toBeNull();
  const box = (await p.page.locator(".boardwrap").first().boundingBox())!;
  for (const deck of ["postcard", "journey"]) {
    // Off its own pile, its back to the viewer, small on the table.
    const lift = (await at(deck, 20, true, "lift"))!;
    expect(lift.deck).toBe(deck);
    expect(lift.facing).toBeLessThan(-0.3);
    expect(lift.y).toBeLessThan(60);
    // (a quarter of the frame's width seen from 26 degrees; from 38, the piles being on the table's near
    // side, a hair more: 90 px of 358)
    expect(lift.wide).toBeLessThan(box.width * 0.3);
    // Held up: its face square to the viewer, most of the board's width, far above the board.
    const held = (await at(deck, 1000, true, "held"))!;
    expect(held.facing).toBeGreaterThan(0.9);
    expect(held.wide).toBeGreaterThan(box.width * 0.45);
    expect(held.wide).toBeLessThanOrEqual(box.width * 0.72);
    expect(held.y).toBeGreaterThan(300);
  }
  // This phone's own goes down and is gone; another team's is held longer, goes back, and is gone.
  await at("journey", 1600, true, "out");
  await at("journey", 1750, true, null);
  expect((await at("journey", 1750, false, "held"))!.wide).toBeLessThan(box.width * 0.62);
  const back = (await at("journey", 2280, false, "out"))!;
  expect(back.y).toBeLessThan(120);
  expect(back.facing).toBeLessThan(0);
  await at("journey", 2400, false, null);
  await p.page.evaluate(() => ((window as unknown as { __w3dDraw?: unknown }).__w3dDraw = undefined));

  // Played: our throw lands on the journey cards' space. The page's card is told to wait for the real
  // one (no pile, no turn of its own), and is there to read once it has landed.
  await p.page.locator(ROLL).click({ timeout: 30_000 });
  const mine = p.page.locator(".drawn-card.real");
  await expect(mine).toBeVisible({ timeout: 60_000 });
  // (a journey card, or the postcard a journey card can send for: "lost luggage" draws one, and the
  // window shows the turn's latest card)
  await expect(mine).toHaveClass(/deck-(journey|postcard)/);
  expect(await mine.locator(".card-deck").evaluate((el) => getComputedStyle(el).display)).toBe("none");
  await expect.poll(() => mine.locator(".card-turn").evaluate((el) => getComputedStyle(el).opacity), { timeout: 20_000 }).toBe("1");
  expect(await mine.locator(".card-turn").evaluate((el) => getComputedStyle(el).animationName)).toBe("card-land");
  await expect(mine.locator(".card-front h3")).not.toBeEmpty();
  expect(p.errors).toEqual([]);
});

test("买下一处，图钉落到棋盘上时溅起一把主人颜色的火花；凑成一整套，棋盘中间放五发烟花", async ({ browser }) => {
  test.setTimeout(240_000);
  const { defaultBrowserType: _ignored, ...iphone } = devices["iPhone 13"];
  const p = await newPhone(browser, "火花", { ...iphone, locale: "zh-CN" });
  await p.ctx.addInitScript(`window.__demoTest = { dice: [1, 2], speed: 0.3 }; window.__w3dDebug = true;
    try { localStorage.setItem("bt.w3d", "1"); localStorage.setItem("bt.w3d.keep", "1"); localStorage.setItem("bt.muted", "1"); ${LIGHT} } catch {}`);
  await p.page.goto("/trip/demo");
  const gl = await p.page.evaluate(() => {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  });
  test.skip(!gl, "this browser has no WebGL");
  await p.page.getByRole("button", { name: "开始", exact: true }).click();
  await expect(p.page.locator(".boardwrap.w3d")).toBeVisible({ timeout: 60_000 });
  await expect(p.page.locator(ROLL)).toBeVisible({ timeout: 30_000 });
  type Sparks = { pin: number; coin: number; shell: number; busy: boolean };
  const sparks = () => p.page.evaluate(() => (window as unknown as { __w3dSparks?: Sparks }).__w3dSparks ?? null);
  // Nothing alight on a board nobody has bought anything on.
  await expect.poll(sparks, { timeout: 30_000 }).toMatchObject({ pin: 0, coin: 0, shell: 0, busy: false });
  // Played on, buying what's offered: the first pin put in throws its sparks, once.
  for (const end = Date.now() + 120_000; Date.now() < end; ) {
    const pins = await p.page.evaluate(() => ((window as unknown as { __w3dPins?: unknown[] }).__w3dPins ?? []).length);
    if (pins) break;
    if (!(await tap(p))) await p.page.waitForTimeout(100);
  }
  await expect.poll(async () => (await sparks())?.pin, { timeout: 30_000 }).toBeGreaterThanOrEqual(1);
  const pins = await p.page.evaluate(() => ((window as unknown as { __w3dPins?: unknown[] }).__w3dPins ?? []).length);
  // (a payment's last coin glints where it lands: counted apart)
  expect((await sparks())!.pin).toBeLessThanOrEqual(pins);
  // A set made (a long game's work: told to the layer here as the page tells it): five shells go up
  // over the middle, one after another, and it all goes out.
  await p.page.evaluate(() => ((window as unknown as { __w3dCheer?: unknown }).__w3dCheer = { key: "set-1", colors: ["#ff8a6b", "#56b4e9"], at: Date.now() }));
  await expect.poll(async () => (await sparks())?.shell, { timeout: 45_000 }).toBe(5);
  await expect.poll(async () => (await sparks())?.busy, { timeout: 45_000 }).toBe(false);
  // (the same set isn't cheered twice)
  await p.page.waitForTimeout(1500);
  expect((await sparks())!.shell).toBe(5);
  expect(p.errors).toEqual([]);
});

test("大屏也在房间里：抽到的牌从桌上的牌堆上来，举给全屋看，再放回去，页面不再把牌盖在棋盘中间；走棋时镜头压低，越过桌面看过去", async ({ browser, request, contextOptions }) => {
  test.setTimeout(240_000);
  // Our team throws first: 1 + 1 onto the postcards' space (a card, and doubles: it throws again),
  // then 3 + 5, eight spaces on.
  const code = await createRoom(request, { test: { inOrder: true, dice: [1, 1, 3, 5] } });
  const ctx = await browser.newContext({ ...contextOptions, viewport: { width: 1280, height: 720 }, isMobile: false, hasTouch: false, deviceScaleFactor: 1 });
  track(ctx);
  await ctx.addInitScript(`window.__w3dDebug = true;
    try { localStorage.setItem("bt.w3d", "1"); localStorage.setItem("bt.w3d.keep", "1"); localStorage.setItem("bt.muted", "1"); ${LIGHT} } catch {}`);
  const tv: Phone = { name: "大屏", ctx, page: await ctx.newPage(), errors: [], log: [], taps: 0 };
  watch(tv, tv.page);
  await tv.page.goto(`/trip/tv/${code}`);
  await expect(tv.page.locator(".lobby-tv")).toBeVisible({ timeout: 20_000 });
  const gl = await tv.page.evaluate(() => {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  });
  test.skip(!gl, "this browser has no WebGL");
  const p = await newPhone(browser, "东", contextOptions);
  await joinWithTeam(p, code);
  await p.page.getByRole("button", { name: "加一个电脑队" }).click();
  await p.page.getByRole("button", { name: "开始", exact: true }).click();
  await expect(tv.page.locator(".screen .boardwrap.w3d")).toBeVisible({ timeout: 90_000 });
  // The same room as a phone's (its far wall has a colour of the hour), and the whole screen is it.
  const table = (await tv.page.locator(".screen canvas.world3d").boundingBox())!;
  expect([table.x, table.y, table.width, table.height].map(Math.round), "the table fills the TV").toEqual([0, 0, 1280, 720]);
  await expect.poll(() => tv.page.evaluate(() => (window as unknown as { __w3dRoom?: { wall: string } }).__w3dRoom?.wall ?? ""), { timeout: 20_000 }).toMatch(/^#[0-9a-f]{6}$/);
  // Noted in the big screen's page, frame by frame: the card off the real deck (what it's doing, how
  // wide it's held), whether the page ever laid its own card or its disc over the middle of the
  // board meanwhile (until this phone answers something: a card that sends us to a city nobody has can
  // start an auction, and that does belong there), and how far back the board leaned on a move (as the
  // move's camera sets it).
  await tv.page.evaluate(() => {
    type Card = { deck: string; phase: string; wide: number };
    const w = window as unknown as { __w3dCard?: Card | null; __tvSaw: { phases: string[]; deck: string; wide: number; page: boolean; disc: boolean; lean: number; rest: number; now: string | null; asked?: boolean } };
    const leanOf = () => Number(document.querySelector<HTMLElement>(".screen .board-view")?.style.transform.match(/rotateX\(([\d.]+)deg\)/)?.[1] ?? 0);
    w.__tvSaw = { phases: [], deck: "", wide: 0, page: false, disc: false, lean: 0, rest: leanOf(), now: null };
    const look = () => {
      const c = w.__w3dCard ?? null;
      w.__tvSaw.now = c?.phase ?? null;
      if (c) {
        if (w.__tvSaw.phases[w.__tvSaw.phases.length - 1] !== c.phase) w.__tvSaw.phases.push(c.phase);
        w.__tvSaw.deck = c.deck;
        if (c.phase === "held") w.__tvSaw.wide = Math.max(w.__tvSaw.wide, c.wide);
        if (document.querySelector(".screen .drawn-card")) w.__tvSaw.page = true;
        if (!w.__tvSaw.asked && document.querySelector(".screen .center-disc")) w.__tvSaw.disc = true;
      }
      requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
    new MutationObserver(() => {
      if (document.querySelector(".screen .ride")) w.__tvSaw.lean = Math.max(w.__tvSaw.lean, leanOf());
    }).observe(document.querySelector(".screen .boardwrap")!, { subtree: true, attributes: true, attributeFilter: ["style"] });
  });
  type Saw = { phases: string[]; deck: string; wide: number; page: boolean; disc: boolean; lean: number; rest: number; now: string | null };
  const saw = () => tv.page.evaluate(() => (window as unknown as { __tvSaw: Saw }).__tvSaw);
  expect((await saw()).rest, "the big screen's board leans back at rest").toBeGreaterThan(20);

  // Our throw: the postcard comes off its pile and is held up over the table (three fifths of what the
  // teams and the side leave free of the screen).
  await p.page.locator(ROLL).click({ timeout: 30_000 });
  await expect.poll(async () => (await saw()).now, { timeout: 30_000, message: "the card is held up" }).toBe("held");
  const box = (await tv.page.locator(".screen .board-pan").boundingBox())!;
  const held = await saw();
  expect(held.deck).toBe("postcard");
  expect(held.wide, "held wide enough for a room to read").toBeGreaterThan(box.width * 0.5);
  expect(held.wide).toBeLessThan(box.width * 0.7);
  // Then it goes back onto its pile: when its time is up, or sooner with the next throw. (What comes
  // next depends on the card drawn: it may ask us something, send us on, or leave us to throw again,
  // those were doubles. This phone answers whatever it's asked.)
  await tv.page.evaluate(() => ((window as unknown as { __tvSaw: { asked?: boolean } }).__tvSaw.asked = true));
  for (const end = Date.now() + 30_000; Date.now() < end; ) {
    if ((await saw()).now === null) break;
    if (!(await tap(p, { bid: 0, declineBuys: true }))) await p.page.waitForTimeout(200);
  }
  const after = await saw();
  // (its half second on the way back is too short to count on seeing here, where a frame can take a second)
  expect(after.now, "the card is back on its pile").toBeNull();
  expect(after.page, "the page's own card never came up").toBe(false);
  expect(after.disc, "nor its disc over the middle of the board").toBe(false);
  // A move's camera comes down low over the table's edge (the drawn board's only pushes in, as it
  // leans): the next throw is 3 + 5, ours or the computer team's.
  for (const end = Date.now() + 60_000; Date.now() < end; ) {
    if ((await saw()).lean > held.rest + 8) break;
    if (!(await tap(p, { bid: 0, declineBuys: true }))) await p.page.waitForTimeout(200);
  }
  expect((await saw()).lean, "the move's camera comes down").toBeGreaterThan(held.rest + 8);
  expect(tv.errors).toEqual([]);
  expect(p.errors).toEqual([]);
});

test("大屏上付钱：立体棋盘上金币从付钱的旅行者飞到收钱的，页面不再同时飞钞票，两头的金额照样冒出来，桌子转向下一队时跟着自己的队走；没开立体棋盘的大屏还是飞钞票", async ({ browser, request, contextOptions }) => {
  test.setTimeout(270_000);
  // Both teams' first throw is 3 + 5: the first buys Mexico City, the second lands there and pays its rent.
  // (After those the dice are anyone's guess.)
  const code = await createRoom(request, { test: { inOrder: true, dice: [3, 5, 3, 5] } });
  // Two big screens in the same room: one with the 3D board, one with the drawn board. Each notes the
  // most banknotes it ever showed at once, every amount that floated off, and how well one that began
  // beside a team went along as the table turned that team away (`along`: 1, still beside it; 0, left behind).
  // And the first rent to cross the 3D board as coins, from one team's traveler to the other's: how many
  // (`n`), and how many have landed in all once its own have (`by`: every payment's up to it). On a slow
  // machine the next payment's coins are off before these are in, so the air is never clear in between.
  const screen = async (name: string, w3d: boolean): Promise<Phone> => {
    const ctx = await browser.newContext({ ...contextOptions, viewport: { width: 960, height: 540 }, isMobile: false, hasTouch: false, deviceScaleFactor: 1 });
    track(ctx);
    await ctx.addInitScript(`window.__w3dDebug = true; window.__money = { notes: 0, amounts: [], along: 0, rent: null };
      const began = new Map();
      let last = null, sum = 0;
      setInterval(() => {
        const m = window.__money;
        const c = window.__w3dCoins;
        if (c && c.last && c.last !== last) {
          last = c.last;
          sum += last.n;
          if (!m.rent && last.from >= 0 && last.to >= 0) m.rent = { n: last.n, by: sum };
        }
        m.notes = Math.max(m.notes, document.querySelectorAll(".money-fx .note").length);
        for (const e of document.querySelectorAll(".money-fx .money-amount")) {
          if (!m.amounts.includes(e.textContent)) m.amounts.push(e.textContent);
          const token = document.querySelector('.tv-board .roundboard [data-seat="' + e.dataset.seat + '"]');
          if (!token) continue;
          const r = token.getBoundingClientRect();
          const at = [r.left + r.width / 2, r.top + r.height / 2];
          if (!began.has(e)) began.set(e, at);
          const gone = Math.hypot(at[0] - began.get(e)[0], at[1] - began.get(e)[1]);
          if (gone < 60) continue;
          const moved = (e.style.translate || "0px 0px").split(" ").map(parseFloat);
          const off = Math.hypot(+e.dataset.x + moved[0] - at[0], +e.dataset.y + (moved[1] || 0) - at[1]);
          m.along = Math.max(m.along, 1 - off / gone);
        }
      }, 40);
      try { localStorage.setItem("bt.w3d", "${w3d ? 1 : 0}"); localStorage.setItem("bt.w3d.keep", "1"); localStorage.setItem("bt.muted", "1"); ${LIGHT} } catch {}`);
    const tv: Phone = { name, ctx, page: await ctx.newPage(), errors: [], log: [], taps: 0 };
    watch(tv, tv.page);
    await tv.page.goto(`/trip/tv/${code}`);
    await expect(tv.page.locator(".lobby-tv")).toBeVisible({ timeout: 20_000 });
    return tv;
  };
  const real = await screen("立体大屏", true);
  const gl = await real.page.evaluate(() => {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  });
  test.skip(!gl, "this browser has no WebGL");
  const drawn = await screen("平面大屏", false);
  const a = await newPhone(browser, "甲", contextOptions);
  await joinWithTeam(a, code);
  const b = await newPhone(browser, "乙", contextOptions);
  await joinWithTeam(b, code);
  await a.page.getByRole("button", { name: "开始", exact: true }).click();
  await expect(real.page.locator(".screen .boardwrap.w3d")).toBeVisible({ timeout: 60_000 });
  await expect(drawn.page.locator(".screen .boardwrap")).toBeVisible();
  type Coins = { flying: number; landed: number };
  type Money = { notes: number; amounts: string[]; along: number; rent: { n: number; by: number } | null };
  const seen = (tv: Phone) =>
    tv.page.evaluate(() => {
      const w = window as unknown as { __w3dCoins?: Coins; __money: Money };
      return { coins: w.__w3dCoins ?? null, money: w.__money };
    });
  // Play on (each team answers what its screen asks) until a rent has crossed the 3D board as coins, from
  // one team's traveler to the other's, and both screens have floated the same rent off its payer and onto
  // its owner. The second throw brings one; but a payment over 4 s old by the time a busy screen gets to it
  // isn't played (ui/Moments.tsx MoneyFx), and on a slow machine it may be a later one.
  const rents = (m: Money) => m.amounts.filter((x) => x.startsWith("+$") && m.amounts.includes(x.replace("+", "−")));
  let last = "";
  const paid = async () => {
    const r = await seen(real);
    const d = await seen(drawn);
    last = JSON.stringify({ r, d });
    const { rent } = r.money;
    return !!rent && r.coins!.landed >= rent.by && d.money.notes > 0 && rents(r.money).some((x) => rents(d.money).includes(x));
  };
  let both = false;
  for (const end = Date.now() + 200_000; Date.now() < end; ) {
    if ((both = await paid())) break;
    let acted = false;
    for (const p of [a, b]) if (await tap(p)) acted = true;
    if (!acted) await a.page.waitForTimeout(150);
  }
  expect(both, `a rent was paid on both screens (${last})`).toBe(true);
  // (played on, till the table has turned with an amount still up)
  for (const end = Date.now() + 60_000; Date.now() < end && (await seen(drawn)).money.along < 0.6; ) {
    let acted = false;
    for (const p of [a, b]) if (await tap(p)) acted = true;
    if (!acted) await a.page.waitForTimeout(150);
  }
  expect((await seen(drawn)).money.along, "an amount goes along with its team").toBeGreaterThan(0.6);
  const r = await seen(real);
  const d = await seen(drawn);
  // The 3D screen: coins (four at least, all landed), never a banknote, and the amounts at both ends.
  expect(r.money.rent!.n).toBeGreaterThanOrEqual(4);
  expect(r.coins!.landed).toBeGreaterThanOrEqual(r.money.rent!.by);
  expect(r.money.notes, "no banknotes over the coins").toBe(0);
  expect(r.money.amounts.some((t) => t.startsWith("−$"))).toBe(true);
  expect(r.money.amounts.some((t) => t.startsWith("+$"))).toBe(true);
  // The drawn screen, as ever: banknotes from token to token.
  expect(d.coins).toBeNull();
  expect(d.money.notes).toBeGreaterThan(0);
  expect(real.errors).toEqual([]);
  expect(drawn.errors).toEqual([]);
});

test("开场不卡：浏览器能在一边建画图程序的时候，立体棋盘先把要用的都要来，等全建好才画第一帧，建好之前一个都不用；第一次掷骰也不再建", async ({ browser }) => {
  test.setTimeout(240_000);
  const { defaultBrowserType: _ignored, ...iphone } = devices["iPhone 13"];
  const p = await newPhone(browser, "开场", { ...iphone, locale: "zh-CN" });
  // A test's browser builds a drawing program as it's first used, the page waiting. Here it's made to
  // say what most browsers say: that it builds them off to one side (KHR_parallel_shader_compile), and,
  // asked, whether one is built yet: 300 ms after it was asked for. A program used sooner than that is
  // one the page would have stood still for: noted (`early`), with how many were made (`made`). At its
  // finest, shadows and all (not LIGHT): the shadows' programs are the ones three makes last.
  await p.ctx.addInitScript(`window.__demoTest = { dice: [4, 5], speed: 0.5 }; window.__w3dDebug = true;
    try { localStorage.setItem("bt.w3d", "1"); localStorage.setItem("bt.w3d.keep", "1"); localStorage.setItem("bt.muted", "1"); } catch {}
    window.__aside = { made: 0, early: 0 };
    for (const C of [window.WebGL2RenderingContext, window.WebGLRenderingContext]) {
      if (!C) continue;
      const P = C.prototype;
      const DONE = 0x91b1;
      const at = new WeakMap();
      const soon = (program) => program && performance.now() - (at.get(program) ?? -1e9) < 300;
      const ext = P.getExtension;
      P.getExtension = function (name) { return name === "KHR_parallel_shader_compile" ? { COMPLETION_STATUS_KHR: DONE } : ext.call(this, name); };
      const link = P.linkProgram;
      P.linkProgram = function (program) { at.set(program, performance.now()); window.__aside.made++; return link.call(this, program); };
      const param = P.getProgramParameter;
      P.getProgramParameter = function (program, name) { if (name === DONE) return !soon(program); if (soon(program)) window.__aside.early++; return param.call(this, program, name); };
      for (const k of ["useProgram", "getProgramInfoLog", "getUniformLocation", "getActiveUniform", "getAttribLocation"]) {
        const f = P[k];
        P[k] = function (program, ...rest) { if (soon(program)) window.__aside.early++; return f.call(this, program, ...rest); };
      }
    }`);
  await p.page.goto("/trip/demo");
  const gl = await p.page.evaluate(() => {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  });
  test.skip(!gl, "this browser has no WebGL");
  await p.page.getByRole("button", { name: "开始", exact: true }).click();
  await expect(p.page.locator(".boardwrap.w3d")).toBeVisible({ timeout: 120_000 });
  type Start = { aside: boolean; stage: string; env: number; asking: number; built: number; first: number; shown: number; programs: number; pictures: number; late: number };
  const start = await p.page.evaluate(() => (window as unknown as { __w3dStart: Start }).__w3dStart);
  const aside = () => p.page.evaluate(() => (window as unknown as { __aside: { made: number; early: number } }).__aside);
  const up = await aside();
  // It came up in stages: the room's reflections' programs waited for, then everything else's (none
  // given up on), and it showed once the graphics card had done with its first frame.
  expect(start.aside, "the layer took the browser at its word").toBe(true);
  expect(start.stage).toBe("live");
  expect(start.env, "it waited for the reflections' programs").toBeGreaterThanOrEqual(250);
  expect(start.built, "and for the rest").toBeGreaterThanOrEqual(250);
  expect(start.late, "the programs weren't given up on (a test machine's first frame, drawn in software, may be: 2)").not.toBe(1);
  expect(up.made, "the layer's programs are counted").toBeGreaterThan(20);
  expect(up.early, `no program was used before it was built (${JSON.stringify({ ...start, ...up })})`).toBe(0);
  // (and its pictures went to the graphics card meanwhile, not all with the first frame)
  expect(start.pictures, "the scene's pictures were sent while it waited").toBeGreaterThan(10);
  console.log("coming up took " + JSON.stringify(start));
  // The first throw makes none (they were all asked for as the board came up, the shadows' too), so
  // uses none early either. Counted from when the middle of the board is up, as in the dice's test.
  await expect(p.page.locator(ROLL)).toBeVisible({ timeout: 30_000 });
  await expect.poll(() => p.page.evaluate(() => !!(window as unknown as { __w3dIsles?: { up: boolean } }).__w3dIsles?.up), { timeout: 45_000 }).toBe(true);
  const before = await aside();
  await p.page.locator(ROLL).click();
  await expect.poll(() => p.page.evaluate(() => ((window as unknown as { __w3dDice?: unknown[] }).__w3dDice ?? []).length), { timeout: 30_000, message: "the dice are thrown" }).toBe(2);
  await expect(p.page.locator(".stage .ride")).toHaveCount(0, { timeout: 60_000 });
  const after = await aside();
  expect(after.made, "no drawing program was made for the throw, nor for its shadows").toBe(before.made);
  expect(after.early).toBe(0);
  // Nor does a card held up: its shadow's program, cut out by the card's own picture, was the one the
  // layer still made in the middle of play.
  await p.page.evaluate(() => {
    (window as unknown as { __w3dDraw: unknown }).__w3dDraw = { key: 1, deck: "journey", t: 1000, label: "旅途卡", title: "免签卡", text: "留着用：出入境审查时交回这张卡。", mine: true };
  });
  await expect.poll(() => p.page.evaluate(() => (window as unknown as { __w3dCard?: { phase: string } | null }).__w3dCard?.phase ?? ""), { timeout: 30_000, message: "a card is held up" }).toBe("held");
  // (and a frame or two of it drawn, its shadow with it)
  const drawn = await p.page.evaluate(() => (window as unknown as { __w3dDrawn?: number }).__w3dDrawn ?? 0);
  await expect.poll(() => p.page.evaluate(() => (window as unknown as { __w3dDrawn?: number }).__w3dDrawn ?? 0), { timeout: 30_000 }).toBeGreaterThan(drawn + 1);
  const held = await aside();
  expect(held.made, "no drawing program was made for the card").toBe(before.made);
  expect(held.early).toBe(0);
  expect(p.errors).toEqual([]);
});

test("开场镜头：新的一局，立体棋盘出来时镜头先绕到桌子侧面压低（看得到房间），再升回棋盘平时的样子；同一局刷新不再放", async ({ browser }) => {
  test.setTimeout(150_000);
  const { defaultBrowserType: _ignored, ...iphone } = devices["iPhone 13"];
  const p = await newPhone(browser, "开场", { ...iphone, locale: "zh-CN" });
  // (the opening shot is off under a test robot unless a test asks for it; how far round the table the
  // camera is, noted frame by frame)
  await p.ctx.addInitScript(`window.__demoTest = { dice: [4, 5], speed: 0.5 }; window.__w3dDebug = true; window.__w3dOpening = true;
    window.__round = [];
    (function look() { const o = window.__w3dRoom && window.__w3dRoom.orbit; if (typeof o === "number" && window.__round[window.__round.length - 1] !== o) window.__round.push(o); requestAnimationFrame(look); })();
    try { localStorage.setItem("bt.w3d", "1"); localStorage.setItem("bt.w3d.keep", "1"); localStorage.setItem("bt.muted", "1"); ${LIGHT} } catch {}`);
  await p.page.goto("/trip/demo");
  const gl = await p.page.evaluate(() => {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  });
  test.skip(!gl, "this browser has no WebGL");
  await p.page.getByRole("button", { name: "开始", exact: true }).click();
  await expect(p.page.locator(".boardwrap.w3d")).toBeVisible({ timeout: 60_000 });
  const round = () => p.page.evaluate(() => (window as unknown as { __round: number[] }).__round);
  const view = () => p.page.evaluate(() => document.querySelector<HTMLElement>(".board-view")?.style.transform ?? "");
  // The camera goes well round the table, and comes back to where the board rests.
  await expect.poll(async () => Math.min(0, ...(await round())), { timeout: 30_000 }).toBeLessThan(-40);
  await expect.poll(async () => (await round()).slice(-1)[0], { timeout: 30_000 }).toBe(0);
  const rested = await view();
  expect(rested).not.toBe("");
  // (and by then the islands in its middle have come up out of the sea, one after another)
  const risen = () => p.page.evaluate(() => (window as unknown as { __w3dIsles?: { risen: number[] } }).__w3dIsles?.risen ?? []);
  await expect.poll(risen, { timeout: 30_000 }).toEqual(Array(9).fill(1));
  // The same game again (the page reloaded): no opening shot, and the board rests as it did.
  await p.page.reload();
  await expect(p.page.locator(".boardwrap.w3d")).toBeVisible({ timeout: 60_000 });
  await p.page.waitForTimeout(3000);
  expect((await round()).every((o) => o === 0)).toBe(true);
  // (the camera's last hundredth of a degree may still be settling when the first look is taken)
  const numbers = (s: string) => [...s.matchAll(/-?\d+(?:\.\d+)?/g)].map((m) => Number(m[0]));
  const [then, now] = [numbers(rested), numbers(await view())];
  expect(now).toHaveLength(then.length);
  now.forEach((n, k) => expect(Math.abs(n - then[k]!), `${rested} / now ${now.join(" ")}`).toBeLessThan(0.06));
  expect(p.errors).toEqual([]);
});
