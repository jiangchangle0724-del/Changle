// The game on a phone (issue #37; the table fills the screen since 12-21): the map's size (small shows the
// whole board, medium and large draw it bigger and drag), remembered on the phone; bigger tokens that stay whole when several teams share a
// city; every key screen at 390x844, 375x667 and 320x568 with no sideways scrolling and its buttons at
// least 44 px, inside the screen; and the keyboard never covering a trade's amounts.
import { devices, expect, test, type Page } from "@playwright/test";
import { closeAll, createRoom, explain, fits, joinWithTeam, newPhone, openMenu, quizOff, tap, track, watch, type Phone } from "./phones";

test.afterEach(closeAll);

const { defaultBrowserType: _i, ...iphone } = devices["iPhone 13"];

/** The board's box on the phone, the board as drawn in it (bigger on a bigger map: the map's zoom over
 * the board as it rests, leaning back), and the page's width. */
async function board(page: Page) {
  return page.evaluate(() => {
    const wrap = document.querySelector<HTMLElement>(".stage .boardwrap")!;
    const w = wrap.getBoundingClientRect();
    // (the ring of spaces as drawn: the drawing's own square reaches past it where the board leans. Its
    // outline, a dot at a time: a space's own box is a box round it as the table turns it, which
    // reaches up to 2.5 px past the ring when the table is turned by about 45 degrees.)
    const b = { left: Infinity, top: Infinity, right: -Infinity, bottom: -Infinity, width: 0 };
    for (const w of document.querySelectorAll<SVGPathElement>(".stage .roundboard .wedge")) {
      const len = w.getTotalLength();
      for (let i = 0; i < 24; i++) {
        const at = w.getPointAtLength((len * i) / 24);
        const dot = document.createElementNS("http://www.w3.org/2000/svg", "circle");
        dot.setAttribute("cx", String(at.x));
        dot.setAttribute("cy", String(at.y));
        dot.setAttribute("r", "0.01");
        w.parentNode!.appendChild(dot);
        const r = dot.getBoundingClientRect();
        dot.remove();
        const x = r.left + r.width / 2;
        const y = r.top + r.height / 2;
        b.left = Math.min(b.left, x);
        b.top = Math.min(b.top, y);
        b.right = Math.max(b.right, x);
        b.bottom = Math.max(b.bottom, y);
      }
    }
    b.width = b.right - b.left;
    const tf = getComputedStyle(document.querySelector(".stage .board-pan")!).transform;
    return {
      size: wrap.dataset.map,
      win: { left: w.left, top: w.top, right: w.right, bottom: w.bottom, width: w.width },
      board: { left: b.left, top: b.top, right: b.right, bottom: b.bottom, width: b.width },
      zoom: !tf || tf === "none" ? 1 : new DOMMatrix(tf).a,
      wider: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    };
  });
}

/** The board as it is once it holds still: on a slow machine something can still be moving when the
 * map has eased out (the table turning to face the team on turn, art/RoundBoard.tsx turnFrom). Once
 * (WebKit on GitHub, 11-13) the small board's edge was measured 2.5 px past its box: it stands 8 px
 * inside it at every angle of the table. */
async function steady(page: Page) {
  let last = await board(page);
  for (const end = Date.now() + 8_000; Date.now() < end; ) {
    await page.waitForTimeout(300);
    const now = await board(page);
    const moved = Math.max(...(["left", "top", "right", "bottom"] as const).map((k) => Math.abs(now.board[k] - last.board[k])));
    if (moved < 0.5) return now;
    last = now;
  }
  return last;
}

/** The middle size's zoom (ui/mapView.ts ZOOM.m): what a phone starts at. */
const ZOOM_M = 1.5;

/** Pick a size in the menu. */
async function pickSize(p: Phone, label: string) {
  await openMenu(p);
  await p.page.locator(".setting-row .seg").getByRole("button", { name: label, exact: true }).click();
  await expect(p.page.locator(".setting-row .seg").getByRole("button", { name: label, exact: true })).toHaveAttribute("aria-pressed", "true");
  await p.page.keyboard.press("Escape");
  await expect(p.page.locator(".sheet-bg:not([hidden])")).toHaveCount(0);
}

async function startWithComputer(p: Phone, code: string) {
  await joinWithTeam(p, code);
  await p.page.getByRole("button", { name: "加一个电脑队" }).click();
  await quizOff(p);
  await p.page.getByRole("button", { name: "开始", exact: true }).click();
  await expect(p.page.locator(".game")).toBeVisible();
}

/**
 * Play along (never bidding, never throwing) until this phone's own throw is up. The seats are drawn at
 * random, so the computer's team may go first: its move would carry the map along (the map follows the
 * team on turn) and our play window would open in the middle of the test. On our throw, nothing on the
 * board moves until the turn clock runs out, a minute later.
 */
async function untilOurThrow(p: Phone) {
  const roll = p.page.locator('.decide[data-kind="roll"]:not(.waiting)');
  for (const end = Date.now() + 60_000; Date.now() < end; ) {
    if (await roll.count()) return;
    if (!(await tap(p, { skip: ["roll"], bid: 0, declineBuys: true }))) await p.page.waitForTimeout(150);
  }
  await explain(p, "no throw of ours");
  throw new Error("our throw never came up");
}

test("地图大小：小、中、大，记在这台手机上；大地图用手指拖着看，拖动不会点开城市，点一下才会", async ({ browser, request }) => {
  test.setTimeout(150_000);
  const code = await createRoom(request, {});
  const p = await newPhone(browser, "看", { ...iphone, locale: "zh-CN" });
  await startWithComputer(p, code);
  await untilOurThrow(p);
  // A phone starts at medium: the board half as big again as its box, which holds it (the page never
  // gets wider).
  await expect(p.page.locator(".stage .boardwrap")).toHaveAttribute("data-map", "m");
  await expect.poll(async () => (await board(p.page)).zoom, { timeout: 5_000 }).toBeCloseTo(1.5, 1);
  expect((await board(p.page)).wider).toBeLessThanOrEqual(1);
  const button = p.page.locator(".stage .map-size");
  const bb = (await button.boundingBox())!;
  expect(Math.min(bb.width, bb.height), "the map's button is a 44 px target").toBeGreaterThanOrEqual(44);

  // Small: the whole board, inside its box.
  await pickSize(p, "小");
  await expect(p.page.locator(".stage .boardwrap")).toHaveAttribute("data-map", "s");
  // (once it has eased all the way out, the map has no transform at all)
  await expect.poll(() => p.page.locator(".stage .board-pan").evaluate((el: HTMLElement) => el.style.transform), { timeout: 5_000 }).toBe("");
  const small = await steady(p.page);
  expect(small.board.left).toBeGreaterThanOrEqual(small.win.left - 1);
  expect(small.board.right).toBeLessThanOrEqual(small.win.right + 1);
  expect(small.board.top).toBeGreaterThanOrEqual(small.win.top - 1);
  expect(small.board.bottom).toBeLessThanOrEqual(small.win.bottom + 1);

  // Large, remembered after the page loads again.
  await pickSize(p, "大");
  await expect.poll(async () => (await board(p.page)).zoom, { timeout: 5_000 }).toBeCloseTo(2.2, 1);
  await p.page.reload();
  await expect(p.page.locator(".game")).toBeVisible({ timeout: 20_000 });
  await expect(p.page.locator(".stage .boardwrap")).toHaveAttribute("data-map", "l");
  await expect.poll(async () => (await board(p.page)).zoom, { timeout: 5_000 }).toBeCloseTo(2.2, 1);
  // (out of the way: the play window, and the hint that shows the first time)
  if ((await p.page.locator('.playwin:not(.bare)[data-open="1"]').count()) > 0) await p.page.locator(".playwin-x").click();
  await expect(p.page.locator('.playwin:not(.bare)[data-open="1"]')).toHaveCount(0);
  await p.page.waitForTimeout(800);

  // A tap on a city in sight opens its sheet, as on the whole board. (The map eases over to the team on
  // turn and keeps watching its token for a few seconds: on a page that draws slowly, GitHub's WebKit
  // run, a city found while it's still moving is somewhere else by the time the tap lands, and the
  // tap opens the space that's there now. So the map is waited for, and a tap that missed is taken back
  // and made again on the city where it is then.)
  await expect(p.page.locator(".stage .board-pan.moving")).toHaveCount(0, { timeout: 10_000 });
  const cityInSight = () => p.page.evaluate(() => {
    const win = document.querySelector(".stage .boardwrap")!.getBoundingClientRect();
    for (const wedge of document.querySelectorAll(".stage g.sp.k-city .wedge")) {
      const r = wedge.getBoundingClientRect();
      for (let i = 1; i < 6; i++)
        for (let j = 1; j < 6; j++) {
          const x = r.left + (r.width * i) / 6;
          const y = r.top + (r.height * j) / 6;
          if (x < win.left + 16 || x > win.right - 16 || y < win.top + 16 || y > win.bottom - 16) continue;
          if (document.elementFromPoint(x, y)?.closest("g.sp") === wedge.closest("g.sp")) return { x, y };
        }
    }
    return null;
  });
  await expect(async () => {
    if (await p.page.locator(".sheet-bg:not([hidden])").count()) await p.page.keyboard.press("Escape");
    await expect(p.page.locator(".sheet-bg:not([hidden])")).toHaveCount(0, { timeout: 2_000 });
    const city = await cityInSight();
    expect(city, "a city in sight on the large map").not.toBeNull();
    await p.page.mouse.click(city!.x, city!.y);
    await expect(p.page.locator(".sheet-bg:not([hidden]) .citycard")).toBeVisible({ timeout: 3_000 });
  }).toPass({ timeout: 30_000 });
  await p.page.keyboard.press("Escape");
  await expect(p.page.locator(".sheet-bg:not([hidden])")).toHaveCount(0);

  // A drag moves the map under the finger, toward wherever there's more of it to see. (From a map at
  // rest: it eases over to the team on turn, and keeps watching its token for a few seconds; and it has yet to
  // set off when it's asked right after the city's sheet has gone, so it's looked at twice: WebKit on GitHub,
  // 12-26, 55 px of its own way down during the drag.)
  await expect(p.page.locator(".stage .board-pan.moving")).toHaveCount(0, { timeout: 10_000 });
  await p.page.waitForTimeout(400);
  const before = await steady(p.page);
  const dx = before.board.right - before.win.right > before.win.left - before.board.left ? -90 : 90;
  const dy = before.board.bottom - before.win.bottom > before.win.top - before.board.top ? -60 : 60;
  const cx = before.win.left + before.win.width / 2;
  const cy = before.win.top + (before.win.bottom - before.win.top) / 2;
  await p.page.mouse.move(cx, cy);
  await p.page.mouse.down();
  await p.page.mouse.move(cx + dx / 2, cy + dy / 2, { steps: 4 });
  await p.page.mouse.move(cx + dx, cy + dy, { steps: 4 });
  await p.page.waitForTimeout(150);
  await p.page.mouse.up();
  const after = await board(p.page);
  const moved = JSON.stringify({ dx, dy, before: before.board, after: after.board });
  expect(Math.abs(after.board.left - before.board.left - dx), `the map moves across with the finger (${moved})`).toBeLessThan(Math.abs(dx) * 0.35);
  expect(Math.abs(after.board.top - before.board.top - dy), `and up or down with it (${moved})`).toBeLessThan(Math.abs(dy) * 0.35);
  expect(after.wider).toBeLessThanOrEqual(1);
  // A drag is not a tap: no city opened.
  await expect(p.page.locator(".sheet-bg:not([hidden])")).toHaveCount(0);


  // The button on the board goes round the sizes: from large back to the whole board, and says so.
  await button.click();
  await expect(p.page.locator(".stage .boardwrap")).toHaveAttribute("data-map", "s");
  await expect(p.page.locator(".stage .map-hint")).toContainText("整张地图");
  await expect.poll(async () => (await board(p.page)).zoom, { timeout: 5_000 }).toBeCloseTo(1, 2);
  await button.click();
  await expect(p.page.locator(".stage .boardwrap")).toHaveAttribute("data-map", "m");
  await expect(p.page.locator(".stage .map-hint")).toContainText("拖动地图");
  expect(p.errors).toEqual([]);
});

test("轮到谁，镜头推过去：回合一换，地图慢慢推近轮到的那一队再回来；手机设了减少动态就不动", async ({ browser, request }) => {
  test.setTimeout(240_000);
  const code = await createRoom(request, {});
  const p = await newPhone(browser, "推", { ...iphone, locale: "zh-CN" });
  // (under a test robot the push is off, the other tests measuring a map at rest, unless one asks for it)
  await p.ctx.addInitScript(() => {
    (window as unknown as { __turnPush: boolean }).__turnPush = true;
  });
  await startWithComputer(p, code);
  await untilOurThrow(p);
  await expect(p.page.locator(".stage .boardwrap")).toHaveAttribute("data-map", "m");
  // The map's zoom, noted in the page frame by frame: what it is now, and the most it has been since
  // the turn last passed (the banner over the board going from ours to theirs or back). Our own move's
  // camera has the board while it plays (the map then has no zoom of its own).
  await p.page.evaluate(() => {
    const w = window as unknown as { __push: { now: number; most: number; mine: boolean; passed: number } };
    w.__push = { now: 1, most: 0, mine: !!document.querySelector(".banner.me"), passed: 0 };
    const look = () => {
      const tf = document.querySelector<HTMLElement>(".stage .board-pan")?.style.transform ?? "";
      const z = tf && tf !== "none" ? new DOMMatrixReadOnly(tf).a : 1;
      // (whose turn the banner says it is; while it says who's throwing, or anything else, as it was)
      const banner = document.querySelector(".banner");
      const mine = banner?.classList.contains("me") ? true : banner?.textContent?.startsWith("轮到") ? false : w.__push.mine;
      if (mine !== w.__push.mine) {
        w.__push.mine = mine;
        w.__push.passed += 1;
        w.__push.most = 0;
      }
      w.__push.now = z;
      if (!document.querySelector(".stage .ride")) w.__push.most = Math.max(w.__push.most, z);
      requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
  });
  const push = () => p.page.evaluate(() => (window as unknown as { __push: { now: number; most: number; mine: boolean; passed: number } }).__push);
  /** Our throw, and whatever it asks (nothing bought), until the turn has passed to the computer's team. */
  const passTurn = async () => {
    const from = (await push()).passed;
    for (const end = Date.now() + 60_000; Date.now() < end; ) {
      const now = await push();
      if (now.passed > from && !now.mine) return;
      if (!(await tap(p, { bid: 0, declineBuys: true }))) await p.page.waitForTimeout(150);
    }
    await explain(p, "the turn never passed");
    throw new Error("the turn never passed to the computer's team");
  };
  /** The computer's team plays until the turn is back with us (we answer nothing but its auctions, with no bid). */
  const turnBack = async () => {
    for (const end = Date.now() + 60_000; Date.now() < end; ) {
      if ((await push()).mine) return;
      if (!(await tap(p, { skip: ["roll"], bid: 0, declineBuys: true }))) await p.page.waitForTimeout(150);
    }
    await explain(p, "the turn never came back");
    throw new Error("the turn never came back to us");
  };
  // (a push from the turn coming to us at the start may still be on its way back)
  await expect.poll(async () => (await push()).now, { timeout: 15_000 }).toBeCloseTo(ZOOM_M, 2);

  // The turn passes to the computer's team: the map pushes in on it (past its own size by a good
  // part of the eighth it goes to on a phone that draws quickly; GitHub's browsers draw a frame or two
  // a second, and the view eases a little each frame).
  await passTurn();
  await expect.poll(async () => (await push()).most, { timeout: 8_000, message: "in on the computer's team" }).toBeGreaterThan(ZOOM_M * 1.02);
  expect((await push()).most).toBeLessThan(ZOOM_M * 1.125);
  // Back with us: in on our team, and then back out to the size picked, the map at rest.
  await turnBack();
  await expect.poll(async () => (await push()).most, { timeout: 8_000, message: "in on our team" }).toBeGreaterThan(ZOOM_M * 1.02);
  await expect.poll(async () => (await push()).now, { timeout: 20_000, message: "and back" }).toBeCloseTo(ZOOM_M, 2);
  await expect(p.page.locator(".stage .board-pan.moving")).toHaveCount(0, { timeout: 10_000 });
  expect((await board(p.page)).wider).toBeLessThanOrEqual(1);

  // With the phone's reduced motion nothing pushes: the map goes over to the team on turn at its own size.
  await p.page.emulateMedia({ reducedMotion: "reduce" });
  await passTurn();
  await p.page.waitForTimeout(2_500);
  expect((await push()).most, "no push with reduced motion").toBeLessThan(ZOOM_M * 1.005);
  expect(p.errors).toEqual([]);
});

test("我们的棋子还在走，回合就过去了：镜头等它走完，再推近轮到的那一队", async ({ browser, request }) => {
  test.setTimeout(120_000);
  // Our team throws first, 4 + 6: the passport corner asks nothing, so the turn can end while our token walks.
  const code = await createRoom(request, { test: { inOrder: true, dice: [4, 6, 1, 2] } });
  const p = await newPhone(browser, "等", { ...iphone, locale: "zh-CN" });
  await p.ctx.addInitScript(() => {
    (window as unknown as { __turnPush: boolean }).__turnPush = true;
  });
  await startWithComputer(p, code);
  await untilOurThrow(p);
  // (whether the turn went to the computer's team while our walk had the map, and the most the map has
  // been pushed in on that team since)
  await p.page.evaluate(() => {
    const w = window as unknown as { __after: { passed: boolean; most: number } };
    w.__after = { passed: false, most: 0 };
    const look = () => {
      const theirs = !document.querySelector(".banner.me");
      if (document.querySelector(".stage .ride")) w.__after.passed ||= theirs;
      else if (w.__after.passed && theirs) {
        const tf = document.querySelector<HTMLElement>(".stage .board-pan")?.style.transform ?? "";
        w.__after.most = Math.max(w.__after.most, tf && tf !== "none" ? new DOMMatrixReadOnly(tf).a : 1);
      }
      requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
  });
  const after = () => p.page.evaluate(() => (window as unknown as { __after: { passed: boolean; most: number } }).__after);
  // (our throw, then the end of our turn, tapped the moment it's there: behind the walk)
  await expect(async () => {
    await tap(p, { bid: 0, declineBuys: true });
    expect((await after()).passed, "the turn passed while our token was walking").toBe(true);
  }).toPass({ timeout: 30_000, intervals: [100] });
  await expect.poll(async () => (await after()).most, { timeout: 30_000, message: "in on the computer's team, once our token is down" }).toBeGreaterThan(ZOOM_M * 1.02);
  expect(p.errors).toEqual([]);
});

test("慢的屏幕（一秒十帧）：回合一换，大屏的桌子转到轮到的那一队就停住，不来回抖；手机的地图也跟着停下来", async ({ browser, request }) => {
  test.setTimeout(240_000);
  // Our team throws first, 1 + 2, and the computer's 2 + 3: the big screen's table turns a few spaces'
  // worth each time the turn passes (round, not dipping out as it does for a long way). A phone's own
  // table keeps its team where it is; its map goes over to the team on turn.
  const code = await createRoom(request, { test: { inOrder: true, dice: [1, 2, 2, 3] } });
  // Every frame of these pages comes a tenth of a second after the last, as on a screen that draws
  // slowly (a turn worked out a frame at a time went past its goal and back on such a screen, for good).
  const slowly = () => {
    const waiting = new Map<number, FrameRequestCallback>();
    let id = 0;
    window.requestAnimationFrame = (cb) => {
      waiting.set(++id, cb);
      return id;
    };
    window.cancelAnimationFrame = (n) => {
      waiting.delete(n);
    };
    setInterval(() => {
      const now = performance.now();
      const run = [...waiting.values()];
      waiting.clear();
      for (const cb of run) cb(now);
    }, 100);
  };
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, locale: "zh-CN" });
  track(ctx);
  await ctx.addInitScript(slowly);
  const tv: Phone = { name: "大屏", ctx, page: await ctx.newPage(), errors: [], log: [], taps: 0 };
  watch(tv, tv.page);
  await tv.page.goto(`/trip/tv/${code}`);
  await expect(tv.page.locator(".lobby-tv")).toBeVisible({ timeout: 20_000 });
  const p = await newPhone(browser, "慢", { ...iphone, locale: "zh-CN" });
  await p.ctx.addInitScript(slowly);
  await startWithComputer(p, code);
  await untilOurThrow(p);
  await expect(p.page.locator(".stage .boardwrap")).toHaveAttribute("data-map", "m");
  await expect(tv.page.locator(".screen svg.roundboard")).toBeVisible({ timeout: 20_000 });
  // How the big screen's table is turned, noted ten times a second (not by the page's frames): each time it changes.
  await tv.page.evaluate(() => {
    const w = window as unknown as { __turned: { t: number; at: string }[] };
    w.__turned = [];
    setInterval(() => {
      const at = document.querySelector(".screen svg.roundboard > g > g[transform^='rotate(']")?.getAttribute("transform") ?? "";
      const last = w.__turned[w.__turned.length - 1];
      if (!last || last.at !== at) w.__turned.push({ t: performance.now(), at });
    }, 100);
  });
  const turned = () =>
    tv.page.evaluate(() => {
      const w = window as unknown as { __turned: { t: number; at: string }[] };
      const last = w.__turned[w.__turned.length - 1];
      return { times: w.__turned.length, still: last ? performance.now() - last.t : 0 };
    });
  // Our throw, then the computer's team's whole turn, until our throw is up again: the table has turned
  // to their team and back to ours.
  // (tapped until the throw is taken, its question gone: one that has just come up takes no taps for a
  // moment; then the next one of ours is waited for)
  const roll = p.page.locator('.decide[data-kind="roll"]:not(.waiting)');
  for (const end = Date.now() + 60_000; await roll.count(); ) {
    expect(Date.now(), "our throw is taken").toBeLessThan(end);
    await tap(p, { bid: 0, declineBuys: true });
    await p.page.waitForTimeout(300);
  }
  await untilOurThrow(p);
  // (our throw is up as the turn comes to us, the table only then on its way round)
  await expect.poll(async () => (await turned()).times, { timeout: 20_000, message: "the table turned, a little at a time" }).toBeGreaterThan(2);
  // It comes to rest: not a change in three seconds (it used to tremble a quarter of a degree either
  // way, every frame), and the phone's map that follows the team on turn stands still as well.
  await expect.poll(async () => (await turned()).still, { timeout: 30_000, message: "the table at rest" }).toBeGreaterThan(3_000);
  await expect(p.page.locator(".stage .board-pan.moving"), "the map at rest").toHaveCount(0, { timeout: 15_000 });
  expect(p.errors).toEqual([]);
  expect(tv.errors).toEqual([]);
});

test("几队停在同一座城：公仔个个够大、都在屏幕里，近的站在前面，后面的脸不被挡住，各带队的字母", async ({ browser, request }) => {
  test.setTimeout(240_000);
  // Every team's first throw is 3 + 5: all three land on Mexico City. Then nobody throws again.
  const code = await createRoom(request, { test: { dice: [3, 5, 3, 5, 3, 5] } });
  const phones: Phone[] = [];
  for (const name of ["甲", "乙", "丙"]) {
    const p = await newPhone(browser, name, { ...iphone, locale: "zh-CN" });
    await joinWithTeam(p, code);
    phones.push(p);
  }
  const [a] = phones;
  await quizOff(a);
  await a.page.getByRole("button", { name: "开始", exact: true }).click();
  for (const p of phones) await expect(p.page.locator(".game")).toBeVisible();
  const thrown = new Set<Phone>();
  const together = () =>
    a.page.evaluate(() => {
      const t = Array.from(document.querySelectorAll<SVGGElement>(".stage .roundboard [data-seat]"));
      const x = t.map((e) => Number(e.dataset.x));
      const y = t.map((e) => Number(e.dataset.y));
      return t.length === 3 && Math.max(...x) - Math.min(...x) < 200 && Math.max(...y) - Math.min(...y) < 200 && !document.querySelector(".ride");
    });
  for (const end = Date.now() + 180_000; Date.now() < end; ) {
    if (thrown.size === 3 && (await together())) break;
    let acted = false;
    for (const p of phones) {
      // each team throws once, and answers what its landing asks; nobody throws a second time
      const kind = await tap(p, thrown.has(p) ? { skip: ["roll"] } : {});
      if (kind === "roll") thrown.add(p);
      if (kind) acted = true;
    }
    if (!acted) await a.page.waitForTimeout(150);
  }
  if (!(await together())) for (const p of phones) await explain(p, "not all on Mexico City");
  expect(await together(), "all three tokens on Mexico City").toBe(true);
  // (the walk and the hop of the team on turn settle)
  await a.page.waitForTimeout(1500);

  const tokens = (page: Page) =>
    page.evaluate(() => {
      const win = document.querySelector(".stage .boardwrap")!.getBoundingClientRect();
      return Array.from(document.querySelectorAll(".stage .roundboard .token")).map((t) => {
        const r = t.querySelector(".hop > g")!.getBoundingClientRect();
        return {
          left: r.left,
          top: r.top,
          right: r.right,
          bottom: r.bottom,
          h: r.height,
          inside: r.left >= win.left - 1 && r.right <= win.right + 1 && r.top >= win.top - 1 && r.bottom <= win.bottom + 1,
          letter: !!t.querySelector(".tk-badge"),
        };
      });
    });
  // (a toy is half head, on a short body: how much of its face the one in front of it covers)
  const hidden = (back: { left: number; top: number; right: number; bottom: number }, front: typeof back) => {
    const chin = (back.top + back.bottom) / 2;
    const w = Math.max(0, Math.min(back.right, front.right) - Math.max(back.left, front.left));
    const h = Math.max(0, Math.min(chin, front.bottom) - Math.max(back.top, front.top));
    return (w * h) / ((back.right - back.left) * (chin - back.top));
  };
  // (how tall the one furthest back is drawn depends on which slot of the fan it stands in, and the
  // board leans back: the three come out between about 53 and 63 px at 中, 35 and 42 at 小)
  for (const [size, label, tall] of [
    ["m", "中", 48],
    ["s", "小", 31],
  ] as const) {
    if (size !== "m") await pickSize(a, label);
    await expect(a.page.locator(".stage .boardwrap")).toHaveAttribute("data-map", size);
    await a.page.waitForTimeout(1200);
    // (measured standing: the hop on the spot of the team on turn lifts it toward the board's far
    // side, which the lean draws a little smaller, and a token now and then bobs or looks round)
    const still = await a.page.addStyleTag({ content: ".roundboard .token .hop, .roundboard .token .react { animation: none !important; }" });
    await a.page.waitForTimeout(100);
    const list = await tokens(a.page);
    await still.evaluate((el) => (el as HTMLElement).remove());
    await a.page.screenshot({ path: `test-results/tokens-shared-${size}.png` });
    // (in the order they're drawn: a later one is over an earlier one)
    const pairs = list.flatMap((p, i) => list.slice(i + 1).map((q) => hidden(p, q).toFixed(2)));
    console.log(`tokens at ${size}: heights ${list.map((t) => t.h.toFixed(1)).join(", ")} px; faces covered ${pairs.join(", ")}`);
    expect(list.length).toBe(3);
    for (const t of list) {
      expect(t.inside, `${size}: every token in sight (${JSON.stringify(list)})`).toBe(true);
      expect(t.h, `${size}: every token big enough to make out`).toBeGreaterThanOrEqual(tall);
      expect(t.letter, `${size}: every token sharing the city wears its team's letter`).toBe(true);
    }
    for (let i = 0; i < list.length; i++)
      for (let j = i + 1; j < list.length; j++) {
        expect(list[j].bottom, `${size}: the nearer of ${i} and ${j} is in front`).toBeGreaterThan(list[i].bottom - 2);
        expect(hidden(list[i], list[j]), `${size}: ${j} doesn't cover the face of ${i}`).toBeLessThan(0.3);
      }
  }
  for (const p of phones) expect(p.errors).toEqual([]);
});

test("手机逐屏：大厅、自己的回合、别人的回合、抢答、拍卖、交易、设置、结局，在 390x844、375x667、320x568 上都不横向滚动，按钮至少 44px 而且在屏幕里", async ({ browser, request }) => {
  test.setTimeout(300_000);
  // (every landing on a city brings a question here, for the phones waiting: in a real game they come
  // about eight minutes apart, and a two-round game would see none)
  const code = await createRoom(request, { mode: 60, test: { speed: 0.35, testRounds: 2, triviaEvery: 0 } });
  const { defaultBrowserType: _s, ...se } = devices["iPhone SE"];
  const a = await newPhone(browser, "甲", { ...iphone, viewport: { width: 390, height: 844 }, locale: "zh-CN" });
  const b = await newPhone(browser, "乙", { ...iphone, viewport: { width: 375, height: 667 }, locale: "zh-CN" });
  const c = await newPhone(browser, "C", { ...se, viewport: { width: 320, height: 568 }, locale: "en-US" });
  await joinWithTeam(a, code);
  await joinWithTeam(b, code);
  await c.page.goto(`/trip/r/${code}`);
  await expect(c.page.locator(".teams li.mine")).toBeVisible();
  const phones = [a, b, c];
  for (const p of phones) await fits(p, "lobby");
  await a.page.getByRole("button", { name: "开始", exact: true }).click();
  for (const p of phones) await expect(p.page.locator(".game")).toBeVisible();
  const seen = new Map<Phone, Set<string>>(phones.map((p) => [p, new Set<string>()]));
  // (a question and an auction are checked when one comes: which phones a landing's question is for is
  // up to the dice, and the quiz's own tests, quiz.spec.ts, check it on each of these sizes)
  const want = ["turn", "others", "menu", "trade", "finale"];
  const state = (p: Phone) =>
    p.page.evaluate(() => {
      const q = (s: string) => document.querySelector(s);
      const pop = q(".quizpop:not(.settling)");
      return {
        over: !!q(".game.finale"),
        quiz: !!pop && pop.getAttribute("data-state") === "ask" && !pop.getAnimations().some((x) => x.playState === "running"),
        auction: !!q('.playwin[data-open="1"] .decide.auction'),
        roll: !!q('.playwin[data-open="1"] .decide[data-kind="roll"]:not(.waiting)') && !q(".settling") && !q(".ride"),
        quiet: !q(".banner.me") && !q('.playwin[data-open="1"]') && !q(".ride") && !q(".quizpop") && !q(".sheet-bg:not([hidden])") && !q(".roll-moment"),
      };
    });
  // The screens of another team's turn (the board, the menu, a trade) are checked together, in one quiet
  // moment, and the team on turn holds its throw until every other phone has had one, as friends wait
  // for each other (the turn clock still runs: in the end the computer throws for it). A two-round game
  // at this speed is otherwise over before a phone always gets a quiet moment.
  const quietLeft = (p: Phone) => ["others", "menu", "trade"].some((w) => !seen.get(p)!.has(w));
  for (const end = Date.now() + 240_000; Date.now() < end; ) {
    if (phones.every((p) => seen.get(p)!.has("finale"))) break;
    for (const p of phones) {
      const s = await state(p).catch(() => null);
      if (!s) continue;
      const done = seen.get(p)!;
      if (s.over) {
        if (!done.has("finale")) {
          await p.page.waitForTimeout(4500);
          await fits(p, "finale");
          done.add("finale");
        }
        continue;
      }
      if (s.quiz && !done.has("quiz")) {
        await fits(p, "quiz", ".quizpop");
        done.add("quiz");
      }
      // (once this phone's question is checked, it passes on the rest, which cover the top of the screen;
      // not before: a tap on 这题不答 waits out a new question's first moment and would put it away unseen)
      if (done.has("quiz") && (await p.page.locator(".quizpop .quizpop-skip").count()))
        await p.page.locator(".quizpop .quizpop-skip").click({ timeout: 800 }).catch(() => {});
      if (s.auction && !done.has("auction")) {
        await p.page.waitForTimeout(400);
        await fits(p, "auction", '.decide.auction .btn.primary');
        done.add("auction");
      }
      if (s.roll && !done.has("turn")) {
        await p.page.waitForTimeout(400);
        await fits(p, "your turn", '.decide[data-kind="roll"] .btn.primary');
        done.add("turn");
      }
      const open = p.page.locator(".sheet-bg:not([hidden])");
      if (s.quiet && !done.has("others")) {
        await fits(p, "another team's turn", "nav.tabs");
        done.add("others");
      }
      if (s.quiet && !done.has("menu") && (await p.page.locator(".menu-btn").click({ timeout: 5_000 }).then(() => true, () => false))) {
        await expect(open.locator(".settings")).toBeVisible();
        await p.page.waitForTimeout(300);
        await fits(p, "menu", ".sheet-bg:not([hidden]) .sheet .x");
        await p.page.keyboard.press("Escape");
        await expect(open).toHaveCount(0);
        done.add("menu");
      }
      if (s.quiet && !done.has("trade") && (await p.page.locator("nav.tabs .tab-trade").click({ timeout: 5_000 }).then(() => true, () => false))) {
        const sheet = open.locator(".sheet");
        await expect(sheet.locator(".composer")).toBeVisible();
        // (whom to trade with: with one other team there's nobody to pick)
        await sheet.locator(".partner").first().click();
        await expect(sheet.locator(".sides")).toBeVisible();
        await p.page.waitForTimeout(300);
        await fits(p, "trade", ".sheet-bg:not([hidden]) .sheet .x");
        await p.page.keyboard.press("Escape");
        await expect(open).toHaveCount(0);
        done.add("trade");
      }
      // (nor does a phone throw before its own turn's screen is checked: the throw can come up a moment
      // before it settles, and a two-round game has only two of them)
      const hold = !done.has("turn") || phones.some((o) => o !== p && quietLeft(o));
      await tap(p, { bid: 0.3, skip: hold ? ["roll"] : [] });
    }
    await a.page.waitForTimeout(100);
  }
  for (const p of phones) {
    const missing = want.filter((w) => !seen.get(p)!.has(w));
    if (missing.length) await explain(p, `screens not seen: ${missing.join(", ")}`);
    expect(missing, `${p.name}: every key screen checked`).toEqual([]);
    expect(p.errors, `${p.name}: page errors`).toEqual([]);
  }
});

test("键盘弹出来时，交易金额那一格在键盘上面，交易单不被挡住", async ({ browser, request }) => {
  test.setTimeout(120_000);
  const code = await createRoom(request, {});
  const p = await newPhone(browser, "打字", { ...iphone, viewport: { width: 375, height: 667 }, locale: "zh-CN" });
  // A keyboard that covers the bottom of the screen without making the page shorter, as on an iPhone:
  // the visible part (visualViewport) gets shorter, the page doesn't.
  await p.ctx.addInitScript(() => {
    const vv = new EventTarget();
    let kb = 0;
    Object.defineProperties(vv, {
      height: { get: () => innerHeight - kb },
      width: { get: () => innerWidth },
      offsetTop: { get: () => 0 },
      offsetLeft: { get: () => 0 },
      scale: { get: () => 1 },
    });
    Object.defineProperty(window, "visualViewport", { configurable: true, get: () => vv });
    (window as unknown as { keyboard: (px: number) => void }).keyboard = (px: number) => {
      kb = px;
      vv.dispatchEvent(new Event("resize"));
    };
  });
  await startWithComputer(p, code);
  await p.page.locator("nav.tabs .tab-trade").click();
  const sheet = p.page.locator(".sheet-bg:not([hidden]) .sheet");
  const cash = sheet.locator(".sides input[type=number]").first();
  await cash.click();
  await p.page.evaluate(() => (window as unknown as { keyboard: (px: number) => void }).keyboard(280));
  await expect(p.page.locator("html")).toHaveClass(/kb-open/);
  await p.page.waitForTimeout(300);
  const where = await p.page.evaluate(() => {
    const f = document.activeElement!.getBoundingClientRect();
    const s = document.querySelector(".sheet-bg:not([hidden]) .sheet")!.getBoundingClientRect();
    return { field: [f.top, f.bottom], sheet: [s.top, s.bottom], keyboard: innerHeight - 280 };
  });
  await p.page.screenshot({ path: "test-results/keyboard-trade-375x667.png" });
  expect(where.sheet[1], `the sheet sits on the keyboard (${JSON.stringify(where)})`).toBeLessThanOrEqual(where.keyboard + 1);
  expect(where.sheet[0]).toBeGreaterThanOrEqual(0);
  expect(where.field[1], "the amount is above the keyboard").toBeLessThanOrEqual(where.keyboard);
  expect(where.field[0], "and below the sheet's top").toBeGreaterThanOrEqual(where.sheet[0]);
  await cash.fill("120");
  await expect(cash).toHaveValue("120");
  // The keyboard goes with the field.
  await p.page.evaluate(() => {
    (document.activeElement as HTMLElement).blur();
    (window as unknown as { keyboard: (px: number) => void }).keyboard(0);
  });
  await expect(p.page.locator("html")).not.toHaveClass(/kb-open/);
  expect(p.errors).toEqual([]);
});
