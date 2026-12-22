// Our throw, on our phone (the beat sheet): the dice are in the air the moment the button is pressed,
// then the camera pushes in behind our token without turning, follows it round the ring by turning
// only, the departures board flips up each city it passes, the stamp comes down on the landing, and
// the camera pulls back as the decision comes up. A tap skips to the stamp, and a second past it.
// With the menu's setting off or reduced motion, the same beats play on the board as it rests (leaning
// back as a board on a table does, and no further).
import { expect, test, type APIRequestContext, type Browser, type Locator } from "@playwright/test";
import { closeAll, createRoom, explain, joinWithTeam, newPhone, quizOff, tap, type Phone } from "./phones";

test.afterEach(closeAll);

const ROLL = '.decide[data-kind="roll"]:not(.waiting) .btn.primary:not(.off)';

/** A game with one computer team where our team throws first, with these dice. (The seat order is
 * drawn: a room where the computer went first is left for a new one.) */
async function ourFirstThrow(browser: Browser, request: APIRequestContext, contextOptions: Parameters<Browser["newContext"]>[0], dice: number[]) {
  for (let attempt = 0; attempt < 10; attempt++) {
    const code = await createRoom(request, { test: { dice } });
    const p = await newPhone(browser, "走", contextOptions);
    await joinWithTeam(p, code);
    await p.page.getByRole("button", { name: "加一个电脑队" }).click();
    await quizOff(p);
    await p.page.getByRole("button", { name: "开始", exact: true }).click();
    await expect(p.page.locator(".game")).toBeVisible();
    const roll = p.page.locator(ROLL);
    if (await roll.waitFor({ timeout: 2_500 }).then(() => true, () => false)) return { p, roll };
    await p.ctx.close();
  }
  throw new Error("our team never went first");
}

async function untilOurRoll(p: Phone): Promise<Locator> {
  const roll = p.page.locator(ROLL);
  for (const end = Date.now() + 60_000; Date.now() < end; ) {
    if ((await roll.count()) && !(await p.page.locator(".ride").count())) return roll;
    if (!(await tap(p, { skip: ["roll"] }))) await p.page.waitForTimeout(150);
  }
  await explain(p, "no roll");
  throw new Error("our roll never came up");
}

/** From the press on the dice to the first frame with them in the air; in parts, when the page got
 * the tap (`queued`) and when the dice were in it (`script`, after that). */
type Feedback = { total: number; queued: number; script: number };

/** Every frame: how far the board leans, whether the page got wider; and the press's feedback. */
async function probe(p: Phone) {
  await p.page.evaluate(() => {
    const w = window as unknown as { lean: number; wider: number; feedback: Feedback[]; marks: Record<string, number>; landedAt: string; frames: number[] };
    w.lean = 0;
    w.wider = 0;
    w.feedback = [];
    w.marks = {};
    w.landedAt = "";
    // (when each frame was drawn: stampDown)
    w.frames = [];
    // (and the departures board as it was then, and where the stamp says the token has landed: the
    // move may be put away before the test reads them)
    const landed = () => {
      w.marks.land = Date.now();
      w.landedAt = document.querySelector(".stage .ride .ride-land b")?.textContent ?? "";
      w.marks.passed = document.querySelectorAll(".stage .ride .ride-board .row.pass").length;
      w.marks.lit = document.querySelectorAll(".stage .ride .ride-board .row.pass.on").length;
    };
    const lean = () => {
      const view = document.querySelector<HTMLElement>(".stage .board-view");
      const m = view?.style.transform.match(/rotateX\(([\d.]+)deg\)/);
      if (m) w.lean = Math.max(w.lean, Number(m[1]));
    };
    const look = () => {
      w.frames.push(Date.now());
      lean();
      w.wider = Math.max(w.wider, document.documentElement.scrollWidth - document.documentElement.clientWidth);
      if (document.querySelector(".stage .ride-land.on") && !w.marks.land) landed();
      requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
    // The stamp, the moment it comes down: a page too busy to draw (GitHub's WebKit run) may not draw
    // another frame before the test reads it, or before the move is put away. (And how far the board
    // leans, as the ride sets it: the look above runs before the ride does in a frame, so it only sees
    // it a frame later, and there may be no later frame in time.)
    new MutationObserver(() => {
      lean();
      if (!w.marks.land && document.querySelector(".stage .ride-land.on")) landed();
    }).observe(document.body, { subtree: true, childList: true, attributeFilter: ["class", "style"] });
    const moving = () => document.querySelector(".stage .throw-dice, .stage .ride");
    document.addEventListener(
      "click",
      (e) => {
        if (!(e.target as Element).closest?.(".haptic-btn")) return;
        const t0 = e.timeStamp;
        const got = performance.now();
        w.marks.press = Date.now();
        let dom = NaN;
        const mo = new MutationObserver(() => {
          if (!moving()) return;
          dom = performance.now();
          mo.disconnect();
        });
        mo.observe(document.body, { childList: true, subtree: true });
        const first = (now: number) => {
          if (moving()) w.feedback.push({ total: now - t0, queued: got - t0, script: dom - got });
          else requestAnimationFrame(first);
        };
        requestAnimationFrame(first);
      },
      { capture: true },
    );
  });
}

const read = <T>(p: Phone, key: string) => p.page.evaluate((k) => (window as unknown as Record<string, unknown>)[k], key) as Promise<T>;

/**
 * Waits until the stamp is down or the move has been put away, and says whether the stamp came down
 * (the probe notes it in the page the moment it does: a busy page can have the stamp down and the move
 * put away between two looks from here).
 *
 * It always comes down on a page that draws a frame while it's due: for these 8 spaces, from 2.5 s
 * after the throw until the move ends at 3.35 s (ridePlan.ts timesFor). GitHub's WebKit run draws
 * without a GPU on two shared cores, and during a ride a frame can take it a second: with no frame in
 * that 0.85 s the move is put away by the clock with no stamp ever drawn (ridePlan.ts useMovePlan, as
 * for a phone that slept through it), which is as it should be. Only that is let off, and never on
 * Chromium. (The throw is the server's, up to 0.2 s after the press: a frame is counted as one the
 * stamp was due in from 2.7 s after the press.)
 */
async function stampDown(p: Phone, browserName: string): Promise<boolean> {
  await p.page.waitForFunction(() => !!(window as unknown as { marks: Record<string, number> }).marks.land || !document.querySelector(".stage .ride"), null, { timeout: 12_000, polling: 100 });
  const { marks, frames } = await p.page.evaluate(() => {
    const w = window as unknown as { marks: Record<string, number>; frames: number[] };
    return { marks: w.marks, frames: w.frames };
  });
  if (marks.land) return true;
  const due = frames.filter((t) => t > marks.press + 2_700 && t < marks.press + 3_350).map((t) => t - marks.press);
  expect(browserName !== "chromium" && !due.length, `the stamp comes down (it didn't; frames drawn while it was due, ms after the press: ${due.join(", ") || "none"})`).toBe(true);
  console.log(`no frame was drawn while the stamp was due (${browserName}): the move was put away by the clock, with no stamp`);
  return false;
}

/** The board's frame as it rests between moves (leaning back), and how far it leans there. */
async function atRest(p: Phone) {
  const tf = await p.page.locator(".stage .board-view").evaluate((el: HTMLElement) => el.style.transform);
  return { tf, lean: Number(tf.match(/rotateX\(([\d.]+)deg\)/)?.[1] ?? 0) };
}

test("我们掷骰：骰子当场就转，镜头推进、跟走、出发牌逐格翻、盖章、拉回，决定在 5.7 秒内回来", async ({ browser, request, contextOptions, browserName }) => {
  test.setTimeout(150_000);
  // 3 + 5 from Departure: past Cairo, Cape Town and Buenos Aires to Mexico City.
  const { p, roll } = await ourFirstThrow(browser, request, contextOptions, [3, 5]);
  await probe(p);
  const rest = await atRest(p);
  const ride = p.page.locator(".stage .ride");
  await roll.click();
  await expect(ride, "the move starts").toBeVisible({ timeout: 4_000 });
  await expect(ride).toHaveClass(/mode-fp/);
  // The play window steps aside while it plays.
  await expect(p.page.locator(".playwin")).toHaveAttribute("data-open", "0");
  // The stamp comes down on Mexico City.
  const stamped = await stampDown(p, browserName);
  if (stamped) {
    expect(await read<string>(p, "landedAt")).toBe("墨西哥城");
    // The departures board flipped up the three cities on the way, each as the token got there (as it
    // was when the stamp came down: on a busy page the move can be put away before the test looks).
    const atLand = await read<Record<string, number>>(p, "marks");
    expect(atLand.passed, "a row for each city on the way").toBe(3);
    expect(atLand.lit, "each flipped up by the landing").toBe(3);
  }
  // The question comes back with the stamp: Mexico City asks which pair of faces to ban.
  await expect(p.page.locator(".playwin")).toHaveAttribute("data-open", "1", { timeout: 4_000 });
  await expect(p.page.locator('.decide[data-kind="ban"]')).toBeVisible();
  const marks = await read<Record<string, number>>(p, "marks");
  const decided = Date.now() - marks.press;
  expect(decided, "from the press to the question, at most 4 s more than the 1.7 s before").toBeLessThan(5_700);
  if (stamped) {
    expect(marks.land - marks.press, "the stamp lands on the beat (dice 0.6 s, push 0.3 s, 8 spaces at 0.2 s)").toBeGreaterThan(2_300);
    // (GitHub's WebKit run can draw it with the move's last frame, a frame there taking up to a second)
    expect(marks.land - marks.press).toBeLessThan(browserName === "chromium" ? 3_400 : 3_700);
  }
  // Then it's over: the board rests as it did (leaning back as a board on a table does), and the token
  // is back on it.
  await expect(ride).toHaveCount(0, { timeout: 6_000 });
  expect(rest.lean, "a phone's board leans back at rest").toBeGreaterThan(20);
  await expect.poll(() => p.page.locator(".stage .board-view").evaluate((el: HTMLElement) => el.style.transform)).toBe(rest.tf);
  await expect(p.page.locator(".stage .token.ridden")).toHaveCount(0);
  const feedback = await read<Feedback[]>(p, "feedback");
  expect(feedback.length).toBe(1);
  const [f] = feedback;
  console.log(`press to dice (${browserName}): ${Math.round(f.total)} ms; the page got the tap after ${Math.round(f.queued)} ms, the dice were in it ${Math.round(f.script)} ms later`);
  // The 0.1 s is held on Chromium, standing in for a mid-range Android (scripts/ride-perf.mjs slows it
  // down 4× too). GitHub's WebKit run draws without a GPU on two shared cores, nothing like an iPhone,
  // so there it's only held to a second. (A real iPhone's number: the playtest's speed test.)
  expect(f.total, "the dice are in the air within 0.1 s of the press").toBeLessThan(browserName === "chromium" ? 100 : 1_000);
  expect(await read<number>(p, "lean"), "the board leaned back").toBeGreaterThan(40);
  expect(await read<number>(p, "wider"), "the page never got wider").toBeLessThanOrEqual(1);
  expect(p.errors).toEqual([]);

  // The next throw: a tap on the board skips to the stamp, and a second tap past it.
  const again = await untilOurRoll(p);
  await again.click();
  await expect(ride).toBeVisible({ timeout: 4_000 });
  await p.page.waitForTimeout(1_000);
  const landed = await ride.locator(".ride-land.on").count();
  await p.page.locator(".stage .boardwrap").click({ position: { x: 195, y: 330 } });
  // (at once: with the next frame the page draws. GitHub's WebKit run can take a second over one, and
  // a short move may be put away by the clock before it: stampDown)
  const slow = browserName !== "chromium";
  if (!landed && slow) await expect.poll(async () => (await ride.count()) === 0 || (await ride.locator(".ride-land.on").count()) > 0, { timeout: 3_000, message: "skipped to the stamp" }).toBe(true);
  else if (!landed) await expect(ride.locator(".ride-land"), "skipped to the stamp").toHaveClass(/\bon\b/, { timeout: 400 });
  await p.page.locator(".stage .boardwrap").click({ position: { x: 195, y: 330 } });
  await expect(ride, "skipped past it").toHaveCount(0, { timeout: slow ? 3_500 : 1_500 });
  expect(p.errors).toEqual([]);
});

test("关掉第一视角，或手机设了减少动态：同样的节拍在静止的棋盘上走，不再多倾斜、不推镜头", async ({ browser, request, contextOptions, browserName }) => {
  test.setTimeout(150_000);
  const { p, roll } = await ourFirstThrow(browser, request, contextOptions, [3, 5]);
  await probe(p);
  const rest = await atRest(p);
  await p.page.locator(".menu-btn").click();
  await p.page.getByRole("switch", { name: /第一视角走棋/ }).uncheck();
  await p.page.keyboard.press("Escape");
  const ride = p.page.locator(".stage .ride");
  await roll.click();
  await expect(ride).toBeVisible({ timeout: 4_000 });
  await expect(ride).toHaveClass(/mode-flat/);
  // (the three cities on the way flipped up by the time the stamp comes down)
  if (await stampDown(p, browserName)) expect((await read<Record<string, number>>(p, "marks")).lit).toBe(3);
  await expect(ride).toHaveCount(0, { timeout: 6_000 });
  expect(await read<number>(p, "lean"), "the board never leaned back further than it rests").toBeLessThanOrEqual(rest.lean + 0.01);

  // Reduced motion (the phone's setting), with first-person on again: still as it rests, the dice don't
  // tumble. (The question that came back is put away to get at the bar.)
  if (await p.page.locator('.playwin:not(.bare)[data-open="1"]').count()) await p.page.locator(".playwin-x").click();
  await p.page.locator(".menu-btn").click();
  await p.page.getByRole("switch", { name: /第一视角走棋/ }).check();
  await p.page.keyboard.press("Escape");
  await p.page.emulateMedia({ reducedMotion: "reduce" });
  const again = await untilOurRoll(p);
  await again.click();
  await expect(ride).toBeVisible({ timeout: 4_000 });
  await expect(ride).toHaveClass(/mode-flat/);
  if (await ride.locator(".ride-dice").count()) await expect(ride.locator(".ride-dice")).toHaveClass(/still/);
  await expect(ride).toHaveCount(0, { timeout: 8_000 });
  expect(await read<number>(p, "lean")).toBeLessThanOrEqual(rest.lean + 0.01);
  expect(p.errors).toEqual([]);
});
