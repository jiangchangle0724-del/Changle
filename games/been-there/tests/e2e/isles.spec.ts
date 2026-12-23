// The board without 3D (a television's browser with little memory, an old phone, a phone that asks for less
// motion): the same toys and the same islands as the 3D one, as pictures. The board is there before they are,
// and stays playable without them; a toy keeps the face it has till the next one's picture is in; a city bought
// gets its plate, its landmark and its flag; a team that goes to another region flies there from island to
// island, once its token is down; and the credits name NASA for the satellite pictures shipped with the game.
import { devices, expect, test, type Page, type Route } from "@playwright/test";
import { PLACES } from "../../src/client/art/flat";
import { closeAll, createRoom, joinWithTeam, newPhone, quizOff, tap, track, type Phone } from "./phones";

test.afterEach(closeAll);

const { defaultBrowserType: _i, ...iphone } = devices["iPhone 13"];
/** The map's radius on the board, as drawn. */
const R = 320;

async function startWithComputers(p: Phone, code: string, computers = 1) {
  await joinWithTeam(p, code);
  for (let i = 0; i < computers; i++) await p.page.getByRole("button", { name: "加一个电脑队" }).click();
  await quizOff(p);
  await p.page.getByRole("button", { name: "开始", exact: true }).click();
  await expect(p.page.locator(".game")).toBeVisible();
}

/** The pictures the board shows now, by name ("click-idle"), and whether each is there to be seen. */
const shown = (page: Page) =>
  page.evaluate(async () => {
    const out: Record<string, boolean> = {};
    for (const el of document.querySelectorAll<SVGImageElement>(".stage .roundboard image")) {
      const url = el.href.baseVal;
      const img = new Image();
      img.src = url;
      out[url.replace(/.*\/flat\/|\.webp.*/g, "")] = await img.decode().then(
        () => img.naturalWidth > 0,
        () => false,
      );
    }
    return out;
  });

test("没有 3D 的棋盘：图片到之前先有棋盘、能点；到了中间是小岛、棋子是公仔；图片拿不到也照样能玩", async ({ browser, request }) => {
  test.setTimeout(90_000);
  const code = await createRoom(request, {});
  // This phone's pictures are held back until the test lets them through. (Asked for with a mark of their
  // contents after the name: `file` in src/client/base.ts.)
  const held: Route[] = [];
  let hold = true;
  const p = await newPhone(browser, "等", { ...iphone, locale: "zh-CN" });
  await p.ctx.route("**/trip/flat/*.webp*", (route) => (hold ? void held.push(route) : route.continue()));
  await startWithComputers(p, code);
  // The board is drawn at once: the sea in its middle, a base in each team's colour where its toy will stand.
  await expect(p.page.locator(".stage .roundboard")).toBeVisible();
  await expect.poll(() => held.some((r) => /isles\.webp/.test(r.request().url())), { message: "the islands are asked for once the board is up" }).toBe(true);
  await p.page.waitForTimeout(1000);
  await expect(p.page.locator(".stage .roundboard.map-on")).toHaveCount(0);
  await expect(p.page.locator(".stage .roundboard .token .fig-top")).toHaveCount(2);
  // A tap on a city still opens it while they're on their way.
  await p.page.locator(".stage g.sp.k-city").first().dispatchEvent("click");
  await expect(p.page.locator(".sheet-bg:not([hidden]) .citycard")).toBeVisible();
  await p.page.keyboard.press("Escape");
  // Let them through: the islands come up through the board's middle, the bank's chest and the toys on it.
  hold = false;
  for (const r of held.splice(0)) await r.continue();
  await expect(p.page.locator(".stage .roundboard.map-on")).toHaveCount(1, { timeout: 15_000 });
  await expect.poll(() => p.page.locator(".stage .islesmap").evaluate((el) => Number(getComputedStyle(el).opacity)), { timeout: 5_000 }).toBe(1);
  const now = await shown(p.page);
  expect(Object.keys(now).filter((k) => /-idle$/.test(k)).length, `a toy each (${JSON.stringify(now)})`).toBe(2);
  expect(now.bank).toBe(true);
  expect(Object.values(now)).not.toContain(false);

  // Another phone whose pictures never come: nothing breaks, and its turn can be played.
  const q = await newPhone(browser, "断", { ...iphone, locale: "zh-CN" });
  await q.ctx.route("**/trip/flat/*.webp*", (route) => route.abort());
  await startWithComputers(q, await createRoom(request, {}));
  await q.page.waitForTimeout(2500);
  await expect(q.page.locator(".stage .roundboard.map-on")).toHaveCount(0);
  let thrown = false;
  for (const end = Date.now() + 40_000; Date.now() < end && !thrown; ) {
    const did = await tap(q);
    thrown = did === "roll";
    if (!did) await q.page.waitForTimeout(150);
  }
  expect(thrown, "threw the dice").toBe(true);
  await expect(q.page.locator(".ride")).toBeVisible({ timeout: 15_000 });
  await expect(q.page.locator(".ride")).toHaveCount(0, { timeout: 30_000 });
  expect([...p.errors, ...q.errors]).toEqual([]);
});

test("没有 3D 的棋盘：换表情时新图没到就先留着原来的脸，公仔不会空一下；买下的城市在小岛上立起地标、插上这队颜色的旗", async ({ browser }) => {
  test.setTimeout(90_000);
  const p = await newPhone(browser, "买", { ...iphone, locale: "zh-CN" });
  // (5 + 6: Istanbul)
  await p.ctx.addInitScript(() => {
    (window as unknown as { __demoTest: unknown }).__demoTest = { dice: [5, 6], speed: 0.6 };
    localStorage.setItem("bt.told", '{"throw":9,"goal":9,"buy":9,"end":9}');
  });
  const held: Route[] = [];
  let hold = true;
  await p.ctx.route(/\/trip\/flat\/click-(?!idle)[a-z]+\.webp/, (route) => (hold ? void held.push(route) : route.continue()));
  await p.page.goto("/trip/demo");
  await p.page.getByRole("button", { name: "开始", exact: true }).click();
  await expect(p.page.locator(".stage .roundboard.map-on")).toHaveCount(1, { timeout: 15_000 });
  const mine = p.page.locator('.stage .roundboard [data-seat="0"] .figure image');
  const face = () => mine.getAttribute("href").then((h) => h!.replace(/.*\/flat\/|\.webp.*/g, ""));
  await expect.poll(face).toBe("click-idle");
  // Its move, happy: the happy face hasn't come, so the walking toy wears the one it has.
  await p.page.locator('.decide[data-kind="roll"]:not(.waiting) .btn.primary').first().click();
  const rides = p.page.locator(".ride-token .figure image");
  await expect(rides.first()).toBeAttached({ timeout: 15_000 });
  for (const h of await rides.evaluateAll((els) => els.map((e) => e.getAttribute("href")!))) expect(h).toContain("/flat/click-idle.webp");
  const buy = p.page.locator('.decide[data-kind="buy"] .btn.primary').first();
  await expect(buy).toBeVisible({ timeout: 20_000 });
  await expect(p.page.locator('.stage [data-sight="istanbul"]')).toHaveCount(0);
  hold = false;
  for (const r of held.splice(0)) await r.continue();
  await buy.click();
  // The plate in the team's colour, the landmark coming up on it, the flag the same.
  const sight = p.page.locator('.stage [data-sight="istanbul"]');
  await expect(sight.locator(".sight.fresh")).toHaveCount(1, { timeout: 10_000 });
  const flag = await sight.locator(".sight-flag path").nth(1).getAttribute("fill");
  await expect(p.page.locator(".stage .sights .plate")).toHaveCount(1);
  expect(await p.page.locator(".stage .sights .plate").getAttribute("fill")).toBe(flag);
  expect(await sight.locator("image").getAttribute("href")).toContain("/flat/istanbul.webp");
  // (and it's glad of it: that face is in now)
  await expect.poll(face, { timeout: 10_000 }).toBe("click-happy");
  expect(Object.values(await shown(p.page))).not.toContain(false);
  expect(p.errors).toEqual([]);
});

test("没有 3D 的棋盘：几队站在一起，一队走开，留下的一步挪到新位置，不会一闪就换了地方；电脑队等骰子的时候还站在原来的地方，它走了别人才补上", async ({ browser }) => {
  test.setTimeout(120_000);
  const p = await newPhone(browser, "挪", { ...iphone, locale: "zh-CN" });
  await p.ctx.addInitScript(() => {
    (window as unknown as { __demoTest: unknown }).__demoTest = { dice: [5, 6, 1, 3], speed: 0.6 };
  });
  await p.page.goto("/trip/demo");
  await p.page.getByRole("button", { name: "开始", exact: true }).click();
  await expect(p.page.locator(".stage .roundboard.map-on")).toHaveCount(1, { timeout: 15_000 });
  expect(await p.page.locator(".stage .roundboard [data-seat]").count(), "a few teams, all on Departure").toBeGreaterThan(2);
  // Every frame, where each toy is drawn on the board, and in what order. Each time places change (a throw):
  // how far from where it was drawn last each is drawn first (`jump`), how far those who stay have to go
  // (`far`), how far they've gone before the one that goes has taken a step (`early`), and whether the order
  // they're drawn in has changed by then. (Not the token a ride draws.)
  await p.page.evaluate(() => {
    type Seen = { seat: string; x: number; y: number; place: string; hx: number; hy: number; goes: boolean };
    type Throw = { jump: number; far: number; early: number; waited: number; order: boolean };
    const w = window as unknown as { __throws: Throw[]; __off: () => number };
    w.__throws = [];
    const read = (): Seen[] =>
      Array.from(document.querySelectorAll<SVGGElement>(".stage .roundboard [data-seat]")).flatMap((el) => {
        const toy = el.querySelector<SVGGElement>(".token");
        if (!toy || toy.classList.contains("ridden")) return [];
        const { seat, hx, hy, x, y, walking } = el.dataset as Record<string, string>;
        const goes = walking !== undefined;
        // (it steps over on its own upright drawing: turned back by the table's angle, on the board's own scale)
        const turn = (Number(/rotate\((-?[\d.]+)/.exec(el.parentElement!.getAttribute("transform") ?? "")?.[1] ?? 0) * Math.PI) / 180;
        const tall = Number(/scale\(1 ([\d.]+)\)/.exec(el.getAttribute("transform") ?? "")?.[1] ?? 1);
        const t = goes ? null : /translate\((-?[\d.]+) (-?[\d.]+)\) scale\([\d.]+\)/.exec(toy.getAttribute("transform") ?? "");
        const [dx, dy] = t ? [Number(t[1]), (Number(t[2]) - Number(toy.querySelector("ellipse")!.getAttribute("cy"))) * tall] : [0, 0];
        return [{ seat, x: Number(x) + dx * Math.cos(turn) + dy * Math.sin(turn), y: Number(y) - dx * Math.sin(turn) + dy * Math.cos(turn), place: `${hx} ${hy}`, hx: Number(hx), hy: Number(hy), goes }];
      });
    w.__off = () => Math.max(...read().map((o) => Math.hypot(o.x - o.hx, o.y - o.hy)));
    const between = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);
    let last = new Map<string, Seen>();
    let now: { stood: Map<string, Seen>; order: string; t: Throw } | null = null;
    const frame = () => {
      const seen = read();
      const order = (list: Iterable<Seen>, of: Seen[]) => [...list].filter((o) => of.some((q) => q.seat === o.seat)).map((o) => o.seat).join();
      if (seen.some((o) => last.has(o.seat) && last.get(o.seat)!.place !== o.place)) {
        now = { stood: last, order: order(last.values(), seen), t: { jump: 0, far: 0, early: 0, waited: 0, order: true } };
        w.__throws.push(now.t);
        for (const o of seen) {
          const was = last.get(o.seat);
          if (!was) continue;
          now.t.jump = Math.max(now.t.jump, between(o, was));
          if (!o.goes) now.t.far = Math.max(now.t.far, Math.hypot(o.hx - was.x, o.hy - was.y));
        }
      }
      const goer = seen.find((o) => o.goes);
      if (now && goer && now.stood.has(goer.seat) && between(goer, now.stood.get(goer.seat)!) < 1) {
        now.t.waited++;
        now.t.order &&= order(seen, seen) === now.order;
        for (const o of seen) if (now.stood.has(o.seat)) now.t.early = Math.max(now.t.early, between(o, now.stood.get(o.seat)!));
      }
      last = new Map(seen.map((o) => [o.seat, o]));
      requestAnimationFrame(frame);
    };
    frame();
  });
  const throws = () => p.page.evaluate(() => (window as unknown as { __throws: { jump: number; far: number; early: number; waited: number; order: boolean }[] }).__throws);
  await p.page.locator('.decide[data-kind="roll"]:not(.waiting) .btn.primary').first().click();
  await expect.poll(async () => (await throws()).length, { timeout: 15_000 }).toBeGreaterThan(0);
  const [mine] = await throws();
  expect(mine.far, "one that stays has another place, further off than its feet are wide").toBeGreaterThan(15);
  expect(mine.jump, `drawn first where it stood: ${JSON.stringify(mine)}`).toBeLessThan(3);
  // (and then in its place, squarely)
  await expect.poll(() => p.page.evaluate(() => (window as unknown as { __off: () => number }).__off()), { timeout: 10_000 }).toBeLessThan(0.1);
  // Our turn over (whatever it asks first), a computer team throws, from among the others on Departure.
  await expect(async () => {
    const next = p.page.locator(".decide:not(.waiting) .btn.primary:not([disabled]):not(.off)").first();
    if (await next.count()) await next.click({ timeout: 1000 });
    expect((await throws()).some((t) => t.waited > 0)).toBe(true);
  }).toPass({ timeout: 60_000, intervals: [300] });
  await expect.poll(() => p.page.evaluate(() => (window as unknown as { __off: () => number }).__off()), { timeout: 20_000 }).toBeLessThan(0.1);
  const theirs = (await throws()).find((t) => t.waited > 0)!;
  expect(theirs.far, `those who stay have somewhere to go: ${JSON.stringify(theirs)}`).toBeGreaterThan(15);
  expect(theirs.jump).toBeLessThan(3);
  // (they go as it goes: a step of it here is a step of theirs)
  expect(theirs.early, "nobody closes up before it has set off").toBeLessThan(5);
  expect(theirs.order, "and it's drawn where it was among them till then").toBe(true);
  expect(p.errors).toEqual([]);
});

test("没有 3D 的棋盘：从上一座城市飞到这一座，这一队自己的公仔从小岛飞到小岛；棋子落地盖章以后才起飞", async ({ browser, request, contextOptions }) => {
  test.setTimeout(240_000);
  const code = await createRoom(request, {});
  // (a laptop playing along with computer teams)
  const p = await newPhone(browser, "飞", { ...contextOptions, viewport: { width: 1280, height: 860 }, isMobile: false, hasTouch: false, deviceScaleFactor: 1 });
  await startWithComputers(p, code, 3);
  // Note every flight on the laptop's map as it comes: hidden until its take-off, then flown.
  await p.page.evaluate(() => {
    const w = window as unknown as { flights: { from: string; to: string; hiddenFirst: boolean; added: number; flew?: number; afterLand?: number | null; moves: string[]; landed?: number; d: string }[] };
    w.flights = [];
    new MutationObserver(() => {
      for (const el of document.querySelectorAll<SVGGElement>(".stage .flight.fly")) {
        let f = w.flights.find((x) => (x as unknown as { el: Element }).el === el);
        if (!f) {
          f = { from: el.dataset.from!, to: el.dataset.to!, hiddenFirst: getComputedStyle(el).visibility === "hidden", added: performance.now(), moves: [], d: el.querySelector(".route")?.getAttribute("d") ?? "" };
          Object.defineProperty(f, "el", { value: el });
          // (the moves on the board as the flight comes, its own among them: our own ride, or another
          // team's stamp waiting beside its token. A move begun after it isn't its own.)
          Object.defineProperty(f, "marks", { value: Array.from(document.querySelectorAll(".stage .ride, .stage .other-stamp")) });
          w.flights.push(f);
        }
        if (el.classList.contains("flying") && f.flew === undefined) {
          f.flew = performance.now();
          // (how long after the landing those moves planned, the latest of them: its own)
          const marks = (f as unknown as { marks: HTMLElement[] }).marks;
          const lands = marks.filter((e) => e.isConnected).map((e) => Number(e.dataset.land)).filter((n) => n > 0);
          f.afterLand = lands.length ? Date.now() - Math.max(...lands) : null;
        }
        const tf = el.querySelector(".fly-token")?.getAttribute("transform");
        if (tf && f.moves[f.moves.length - 1] !== tf) f.moves.push(tf);
        if (el.classList.contains("landed") && f.landed === undefined) f.landed = performance.now();
      }
    }).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ["class", "transform"] });
  });
  type Seen = { from: string; to: string; hiddenFirst: boolean; added: number; flew?: number; afterLand?: number | null; moves: string[]; landed?: number; d: string };
  const flights = () => p.page.evaluate(() => (window as unknown as { flights: Seen[] }).flights.map((f) => ({ ...f })));
  const done = (f: Seen) => f.landed !== undefined && f.flew !== undefined;
  for (const end = Date.now() + 180_000; Date.now() < end; ) {
    const fs = await flights();
    if (fs.some((f) => done(f) && f.hiddenFirst)) break;
    if (!(await tap(p, { bid: 0 }))) await p.page.waitForTimeout(150);
  }
  const fs = await flights();
  const flown = fs.find((f) => done(f) && f.hiddenFirst);
  expect(flown, `a flight flown on the map (seen: ${JSON.stringify(fs.map((f) => [f.from, f.to, f.hiddenFirst, !!f.flew, !!f.landed]))})`).toBeTruthy();
  const f = flown!;
  // It waited for the token to walk round the ring and land, then took off, 250 ms after the landing
  // this page planned for the move (its stamp's `data-land`). By that clock, not by how long the flight
  // was drawn before it took off: a busy machine draws it late in the walk (on GitHub's WebKit, with
  // no GPU and the laptop's board leaning back, 95 ms before its take-off once). A timer is never
  // early, so this holds however busy; one that took off at once would be well before the landing.
  console.log(`the flight took off ${f.afterLand} ms after the landing, ${Math.round(f.flew! - f.added)} ms after it was drawn`);
  expect(f.afterLand, "the flight takes off after the token is down").toBeGreaterThan(200);
  // The token flew it: it moved, frame after frame, toward the city it lands on, and then stepped off
  // the map. (A busy machine may draw only a few of its frames: it's where they put it that counts.)
  expect(f.moves.length, "the token moves along the route").toBeGreaterThanOrEqual(2);
  const at = (tf: string) => tf.match(/translate\(([-\d.]+) ([-\d.]+)\)/)!.slice(1, 3).map(Number) as [number, number];
  const [tx, ty] = PLACES[f.to].map((v) => v * R);
  const away = (tf: string) => Math.hypot(at(tf)[0] - tx, at(tf)[1] - ty);
  expect(away(f.moves[f.moves.length - 1]), "the token ends at the city it flew to").toBeLessThan(away(f.moves[0]));
  expect(away(f.moves[f.moves.length - 1])).toBeLessThan(3);
  expect(f.landed! - f.flew!).toBeGreaterThan(2000);
  // The route: from the one city's plate to the other's, round the bank's island in the middle.
  const pts = f.d
    .slice(1)
    .split("L")
    .map((s) => s.trim().split(/\s+/).map(Number) as [number, number]);
  for (const [pt, id] of [[pts[0], f.from], [pts[pts.length - 1], f.to]] as const) expect(Math.hypot(pt[0] - PLACES[id][0] * R, pt[1] - PLACES[id][1] * R), `the route's end at ${id}`).toBeLessThan(0.2);
  expect(Math.min(...pts.map(([x, y]) => Math.hypot(x, y))), "clear of the bank's chest").toBeGreaterThan(0.1 * R);
  expect(p.errors).toEqual([]);
});

test("素材来源：卫星地图写明是 NASA 的图片，带链接，中英文都有；图片和游戏一起提供", async ({ browser, request }) => {
  for (const [locale, title, words] of [
    ["zh-CN", "卫星地图", /NASA 的「蓝色弹珠」/],
    ["en-US", "Satellite map", /NASA's Blue Marble/],
  ] as const) {
    const ctx = await browser.newContext({ ...iphone, locale });
    track(ctx);
    const page = await ctx.newPage();
    await page.goto("/trip/");
    await page.locator("details summary", { hasText: locale === "zh-CN" ? "素材来源" : "Credits" }).click();
    const part = page.locator(".credits-satellite");
    await expect(part.locator("h3")).toHaveText(title);
    await expect(part).toContainText(words);
    const links = await part.locator("a").evaluateAll((as) => as.map((a) => (a as HTMLAnchorElement).href));
    expect(links).toEqual([
      "https://science.nasa.gov/earth/earth-observatory/blue-marble-next-generation/",
      "https://science.nasa.gov/earth/earth-observatory/earth-at-night/maps/",
      "https://www.nasa.gov/nasa-brand-center/images-and-media/",
    ]);
  }
  // Served beside the game, as WebP; and named in the licences beside it.
  for (const f of ["day-1024.webp", "night-1024.webp", "day-512.webp", "night-512.webp", "globe-day-4096.webp", "globe-night-4096.webp", "globe-day-2048.webp", "globe-night-2048.webp"]) {
    const res = await request.get(`/trip/map/${f}`);
    expect(res.status(), f).toBe(200);
    expect(res.headers()["content-type"], f).toMatch(/image\/webp/);
  }
  expect(await (await request.get("/trip/licences.txt")).text()).toMatch(/Satellite map[\s\S]*Blue Marble[\s\S]*Black Marble/);
});
