// 空投 · A drop, in a real browser: a plane comes over, parcels fall, and every phone catches what it can with real touches
// (ui/Drop.tsx; where they are: world3d/fall.ts). On the television everybody's columns grow; nobody throws meanwhile;
// then the money is the teams', and the game goes on where it was.
import { devices, expect, test, type Page } from "@playwright/test";
import { closeAll, createRoom, flip, newPhone, tap, withRules, type Phone } from "./phones";

test.afterEach(closeAll);

const { defaultBrowserType: _i, ...iphone } = devices["iPhone 13"];
const errorsOf = (phones: Phone[]) => phones.flatMap((p) => p.errors.map((e) => `${p.name}: ${e}`));
/** The big one (room/drop.ts BIG). */
const BIG = 24;

interface Saved {
  feed: { t: string; e?: { t: string; got?: number[]; best?: number[]; more?: number } }[];
  members: Record<string, { team: string }>;
  game: { s: { ps: { cash: number }[]; turn: number; turns: number }; seats: string[]; drop: { id: number } | null };
}
/** The one-phone room, as this phone keeps it. */
const room = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem("bt.demo.room")!) as unknown) as Promise<Saved>;
type Look = Window & { __w3dDebug?: boolean; __dropAt?: (i: number) => { x: number; y: number } | null };
const LOOKS = "window.__w3dDebug = true; window.__w3dDay = 0.1; try { localStorage.setItem('bt.muted', '1'); } catch {}";

async function onePhone(browser: Parameters<typeof newPhone>[0], test_: object, init = "", more: object = {}): Promise<Phone> {
  const p = await newPhone(browser, "接", { ...iphone, locale: "zh-CN", ...more });
  await p.ctx.addInitScript(`window.__demoTest = ${JSON.stringify({ dice: [1, 2], dropEvery: 1, ...test_ })}; ${LOOKS} ${init}`);
  await p.page.goto("/trip/demo");
  await p.page.getByRole("button", { name: "开始", exact: true }).click();
  await expect(p.page.locator(".game")).toBeVisible({ timeout: 20_000 });
  return p;
}
const toDrop = (p: Phone) => expect.poll(async () => ((await p.page.locator(".drop").count()) ? true : void (await tap(p))), { timeout: 60_000, intervals: [80] }).toBe(true);

/** Put a finger on what falls, the lowest in sight first (`big`: the big one before all), till `done`. What was touched, by number. */
async function grab(page: Page, done: () => Promise<boolean>, o: { big?: boolean; only?: number; every?: number } = {}): Promise<number[]> {
  const had: number[] = [];
  while (!(await done())) {
    const at = await page.evaluate(
      ({ big, had }) => {
        const all: { i: number; x: number; y: number }[] = [];
        for (let i = 0; i < 25; i++) {
          const p = (window as Look).__dropAt?.(i);
          if (p && p.y > innerHeight * 0.14 && p.y < innerHeight * 0.88 && (i === 24 ? big : !had.includes(i))) all.push({ i, ...p });
        }
        return all.sort((a, b) => Number(b.i === 24) - Number(a.i === 24) || b.y - a.y)[0] ?? null;
      },
      { big: !!o.big, had },
    );
    if (at) {
      await page.touchscreen.tap(at.x, at.y);
      if (at.i !== BIG) had.push(at.i);
      else if (!had.includes(BIG)) had.push(BIG);
    }
    if (o.only && had.length >= o.only) break;
    await page.waitForTimeout(o.every ?? 60);
  }
  return had;
}

test("一部手机：飞机来了，点掉下来的包裹，点到就进账；大箱子要点三下；全落地后钱到各队手上，接得最多的再加 $50，然后接着刚才那一步走", async ({ browser }) => {
  test.setTimeout(150_000);
  const p = await onePhone(browser, {});
  await toDrop(p);
  const before = await room(p.page);
  const mine = before.game.seats.indexOf(Object.values(before.members)[0].team);
  // The word for it, and everything that floats over the table out of the way.
  await expect(p.page.locator(".drop-call")).toContainText("空投来了");
  await expect(p.page.locator(".drop-call")).toContainText("点到就归你");
  await expect(p.page.locator(".game > .tabs")).toHaveCSS("opacity", "0");
  await expect(p.page.locator(".drop-bars li")).toHaveCount(4);
  // (before the first one is there, and where there's nothing, a finger has nothing)
  await p.page.touchscreen.tap(200, 500);
  await expect(p.page.locator(".drop.fall")).toBeVisible({ timeout: 6_000 });
  await expect(p.page.locator(".drop-purse b")).toHaveText("$0");
  // (nobody has caught one on this phone yet: one of them is ringed)
  await expect(p.page.locator(".drop-hint")).toHaveCSS("visibility", "visible");
  const first = await grab(p.page, async () => false, { only: 1 });
  expect(first).toHaveLength(1);
  await expect(p.page.locator(".drop-purse b")).toHaveText("$5");
  await expect(p.page.locator(".drop-hint")).toHaveCSS("visibility", "hidden");
  // The big one: two taps and it's still there, the third has it.
  await expect.poll(() => p.page.evaluate((i) => ((window as Look).__dropAt?.(i)?.y ?? 0) > 130, BIG), { timeout: 8_000, intervals: [40] }).toBe(true);
  for (let k = 1; k <= 3; k++) {
    const at = await p.page.evaluate((i) => (window as Look).__dropAt?.(i) ?? null, BIG);
    expect(at, `still there before tap ${k}`).not.toBeNull();
    await p.page.touchscreen.tap(at!.x, at!.y);
  }
  expect(await p.page.evaluate((i) => (window as Look).__dropAt?.(i) ?? null, BIG)).toBeNull();
  await grab(p.page, async () => (await p.page.locator(".drop.end, .drop.gone").count()) > 0);
  // How it came out: what this phone caught is what its team has, and the room has paid.
  const e = (await room(p.page)).feed.map((f) => f.e).filter((x) => x?.t === "drop").at(-1)!;
  expect(e.got![mine]).toBeGreaterThanOrEqual(45);
  expect(e.got![mine] % 5).toBe(0);
  await expect(p.page.locator(`.drop-bars [data-seat="${mine}"] b`)).toHaveText(`$${e.got![mine] + (e.best!.includes(mine) ? e.more! : 0)}`, { timeout: 3_000 });
  await expect(p.page.locator(".drop-bars .best")).toHaveCount(e.best!.length);
  await expect(p.page.locator(".drop-line")).toContainText("$50");
  const after = await room(p.page);
  after.game.s.ps.forEach((x, i) => expect(x.cash - before.game.s.ps[i].cash).toBe(e.got![i] + (e.best!.includes(i) ? e.more! : 0)));
  expect([after.game.s.turn, after.game.s.turns]).toEqual([before.game.s.turn, before.game.s.turns]);
  // …and the table is back, and the game goes on.
  await expect(p.page.locator(".drop")).toHaveCount(0, { timeout: 8_000 });
  await expect(p.page.locator(".game > .tabs")).toHaveCSS("opacity", "1");
  await expect.poll(async () => ((await room(p.page)).game.s.turns > after.game.s.turns ? true : void (await tap(p))), { timeout: 40_000 }).toBe(true);
  expect(p.errors).toEqual([]);
});

test("两部手机加大屏：各接各的，对方的柱子跟着长；大屏上看得到每队；落地前谁也掷不了骰子", async ({ browser, request }) => {
  test.setTimeout(180_000);
  const code = await createRoom(request, { test: { inOrder: true, dice: [1, 2, 1, 2], dropEvery: 1 } });
  const phones: Phone[] = [];
  for (const name of ["甲", "乙"]) {
    const p = await newPhone(browser, name, { ...iphone, locale: "zh-CN" });
    await p.ctx.addInitScript(LOOKS);
    await p.page.goto(`/trip/r/${code}`);
    await expect(p.page.locator(".teams li.mine")).toBeVisible({ timeout: 20_000 });
    phones.push(p);
  }
  const tv = await newPhone(browser, "大屏", { viewport: { width: 1280, height: 720 }, locale: "zh-CN" });
  await tv.page.goto(`/trip/tv/${code}`);
  const [one, two] = phones;
  await one.page.getByRole("button", { name: "开始", exact: true }).click();
  await expect(two.page.locator(".game")).toBeVisible({ timeout: 20_000 });
  await expect.poll(async () => ((await one.page.locator(".drop").count()) ? true : void (await Promise.all(phones.map((p) => tap(p))))), { timeout: 60_000, intervals: [80] }).toBe(true);
  for (const p of [two, tv]) await expect(p.page.locator(".drop")).toBeVisible({ timeout: 5_000 });
  await expect(tv.page.locator(".drop")).toContainText("看手机");
  for (const p of phones) await expect(p.page.locator(".drop.fall")).toBeVisible({ timeout: 8_000 });
  // (nobody is asked anything)
  for (const p of phones) await expect(p.page.locator('.playwin[data-open="1"]')).toHaveCount(0);
  const over = (p: Phone) => async () => (await p.page.locator(".drop.end, .drop.gone").count()) > 0;
  const got = grab(one.page, over(one), { every: 120 });
  await grab(two.page, async () => false, { only: 2 });
  // The first phone's column grows on the other phone and on the television.
  const seat = await one.page.locator(".drop-bars .mine").getAttribute("data-seat");
  for (const p of [two, tv]) await expect(p.page.locator(`.drop-bars [data-seat="${seat}"] b`)).toHaveText(/\$(1[5-9]|[2-9]\d|1\d\d)$/, { timeout: 8_000 });
  await got;
  const sum = (p: Phone, s: string) => p.page.locator(`.drop-bars [data-seat="${s}"] b`).textContent();
  // All three screens tell the same.
  await expect(tv.page.locator(".drop .crown").first()).toBeVisible({ timeout: 8_000 });
  await expect.poll(async () => new Set(await Promise.all([one, two, tv].map((p) => sum(p, seat!)))).size, { timeout: 3_000 }).toBe(1);
  const other = await two.page.locator(".drop-bars .mine").getAttribute("data-seat");
  await expect.poll(() => sum(one, other!)).toMatch(/^\$(10|60)$/);
  for (const p of [one, two, tv]) await expect(p.page.locator(".drop")).toHaveCount(0, { timeout: 10_000 });
  // (and it's the same team's turn to throw)
  await expect.poll(async () => (await Promise.all(phones.map((p) => p.page.locator('.playwin[data-open="1"] .decide[data-kind="roll"]:not(.waiting)').count()))).reduce((a, b) => a + b, 0), { timeout: 10_000 }).toBe(1);
  expect(errorsOf([...phones, tv])).toEqual([]);
});

test("红包雨，还有怕晃的手机：不往下掉，在原地出现，一样点得到；更多规则里关掉就没有空投", async ({ browser }) => {
  test.setTimeout(150_000);
  const p = await onePhone(browser, { dropLook: "red" }, "", { reducedMotion: "reduce" });
  await toDrop(p);
  await expect(p.page.locator(".drop-call")).toContainText("红包雨");
  await expect(p.page.locator(".drop.fall")).toBeVisible({ timeout: 6_000 });
  // One of them, twice: where it was.
  const spots = () => p.page.evaluate(() => Array.from({ length: 25 }, (_, i) => (window as Look).__dropAt?.(i) ?? null));
  await expect.poll(async () => (await spots()).filter(Boolean).length, { timeout: 6_000 }).toBeGreaterThan(2);
  const a = await spots();
  await p.page.waitForTimeout(250);
  const b = await spots();
  const both = a.flatMap((x, i) => (x && b[i] ? [[x, b[i]!]] : []));
  expect(both.length).toBeGreaterThan(1);
  for (const [x, y] of both) expect([x.x, x.y]).toEqual([y.x, y.y]);
  const had = await grab(p.page, async () => false, { only: 3 });
  expect(had).toHaveLength(3);
  await expect(p.page.locator(".drop-purse b")).toHaveText("$15");
  await expect(p.page.locator(".drop")).toHaveCount(0, { timeout: 20_000 });
  expect(p.errors).toEqual([]);

  const q = await newPhone(browser, "关", { ...iphone, locale: "zh-CN" });
  await q.ctx.addInitScript(`window.__demoTest = { dice: [1, 2], dropEvery: 1, speed: 0.3 }; ${LOOKS}`);
  await q.page.goto("/trip/demo");
  await withRules(q, (sheet) => flip(sheet, /空投/, false));
  await q.page.getByRole("button", { name: "开始", exact: true }).click();
  await expect.poll(async () => ((await q.page.evaluate(() => (JSON.parse(localStorage.getItem("bt.demo.room") ?? "{}") as { game?: { s: { turns: number } } }).game?.s.turns ?? 0)) > 5 ? true : void (await tap(q))), { timeout: 60_000, intervals: [60] }).toBe(true);
  expect((await room(q.page)).feed.some((f) => f.e?.t === "drop")).toBe(false);
  await expect(q.page.locator(".drop")).toHaveCount(0);
  expect(q.errors).toEqual([]);
});

test("立体棋盘：飞机和包裹画在棋盘上面，不再用图片；手指点哪里就接到哪里，接到的从画面上消失", async ({ browser }) => {
  test.setTimeout(240_000);
  const p = await onePhone(browser, {}, `localStorage.setItem("bt.w3d", "1"); localStorage.setItem("bt.w3d.keep", "1"); sessionStorage.setItem("bt.w3d.q", "2");`);
  test.skip(!(await p.page.evaluate(() => !!document.createElement("canvas").getContext("webgl2"))), "this browser has no WebGL2");
  await expect(p.page.locator(".boardwrap.w3d")).toBeVisible({ timeout: 90_000 });
  // (A test machine draws this a frame or two a second, and the fall lasts nine: a parcel looked up from here and then touched
  // has fallen on by the time the touch gets there. So the finger is in the page, and comes down where one is in that moment.)
  await p.page.evaluate(() => {
    const w = window as Look & { __had?: number[] };
    w.__had = [];
    const id = setInterval(() => {
      if (w.__had!.length >= 3 || document.querySelector(".drop.end, .drop.gone")) return clearInterval(id);
      for (let i = 0; i < 24; i++) {
        const at = w.__dropAt?.(i);
        if (!at || at.y < innerHeight * 0.14 || at.y > innerHeight * 0.88) continue;
        document.elementFromPoint(at.x, at.y)!.dispatchEvent(new PointerEvent("pointerdown", { clientX: at.x, clientY: at.y, pointerId: 7, pointerType: "touch", isPrimary: true, bubbles: true }));
        return void w.__had!.push(w.__dropAt?.(i) ? -1 : i);
      }
    }, 100);
  });
  await toDrop(p);
  const start = await room(p.page);
  const mine = start.game.seats.indexOf(Object.values(start.members)[0].team);
  type Rain = { look: string; up: number[]; big: boolean; plane: boolean } | null;
  const rain = () => p.page.evaluate(() => (window as unknown as { __w3dRain?: unknown }).__w3dRain ?? null) as Promise<Rain>;
  await expect.poll(async () => (await rain())?.look, { timeout: 15_000 }).toBe("air");
  await expect.poll(async () => (await rain())?.up.reduce((a, b) => a + b, 0) ?? 0, { timeout: 15_000 }).toBeGreaterThan(1);
  await expect(p.page.locator(".drop-pics")).toHaveCount(0);
  await expect(p.page.locator(".drop")).toHaveCount(0, { timeout: 40_000 });
  const had = await p.page.evaluate(() => (window as unknown as { __had: number[] }).__had);
  expect(had.length).toBeGreaterThan(0);
  expect(had, "a finger down on one has it").not.toContain(-1);
  const e = (await room(p.page)).feed.map((f) => f.e).filter((x) => x?.t === "drop").at(-1)!;
  expect(e.got![mine]).toBe(had.length * 5);
  await expect.poll(rain, { timeout: 15_000 }).toBeNull();
  expect(p.errors).toEqual([]);
});
