// Everything there is to touch on the phones' pages is in sight and whole: a host's phone and a guest's beside a
// TV, and one phone by itself (/party/solo) with the stage around it, in every state from the songs to the
// results, on six screens (a small old phone to a big one, upright and on its side), in Chinese and in English.
// (12-31: paused in a lesson, one phone by itself had four buttons in a row, and the last was off the screen's
// side for a week; a small iPhone read what the camera says one word to a line.)
//   * nothing to touch is off the screen, sideways or (on a page that doesn't scroll) below
//   * nor smaller than 44 px, nor over more than two lines, nor with one character alone on the second
//   * no line of a song's or a move's name is cut (who sings it may be)
// Against the Worker running locally with ALLOW_TEST_SETTINGS (npm run build && npx wrangler dev --var
// ALLOW_TEST_SETTINGS:1). Six minutes.
// Usage: BASE=http://127.0.0.1:8787 node scripts/fit-check.cjs [folder for pictures of what's wrong]
// ENGINE=webkit: in Safari's engine (npx playwright install webkit)
const { chromium, webkit } = require("playwright");
const fs = require("fs");
const path = require("path");
const BASE = process.env.BASE || "http://127.0.0.1:8787";
const OUT = process.argv[2] || "";
const SIZES = [[320, 568], [375, 553], [390, 664], [430, 740], [667, 331], [844, 390]];
const src = fs.readFileSync(path.join(__dirname, "song-yt-check.cjs"), "utf8");
const from = src.indexOf("const FAKE_YT = `") + "const FAKE_YT = `".length;
const FAKE_YT = src.slice(from, src.indexOf("`;", from));
const SAFARI = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1";
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/** In the page: what doesn't fit. */
function misfits() {
  const out = new Set();
  const W = innerWidth, H = innerHeight;
  const shown = (e) => {
    const r = e.getBoundingClientRect();
    if (r.width < 1 || r.height < 1 || e.classList.contains("sr")) return false;
    for (let x = e; x; x = x.parentElement) {
      const s = getComputedStyle(x);
      if (s.display === "none" || s.visibility === "hidden" || Number(s.opacity) < 0.05 || x.inert) return false;
    }
    return true;
  };
  /** something between it and the page scrolls that way */
  const scrolls = (e, way) => {
    for (let x = e.parentElement; x && x !== document.body && x !== document.documentElement; x = x.parentElement) if (/auto|scroll/.test(getComputedStyle(x)[way])) return true;
    return false;
  };
  const called = (e) => `「${(e.textContent || e.getAttribute("aria-label") || e.className || e.tagName).trim().replace(/\s+/g, " ").slice(0, 40)}」`;
  /** how wide each of its lines is, from the top */
  const lines = (e) => {
    const t = document.createRange();
    t.selectNodeContents(e);
    const by = new Map();
    for (const x of t.getClientRects()) if (x.width > 1) by.set(Math.round(x.top / 6), (by.get(Math.round(x.top / 6)) ?? 0) + x.width);
    return [...by].sort((a, b) => a[0] - b[0]).map(([, w]) => w);
  };
  const root = document.scrollingElement;
  const pageScrolls = root.scrollHeight > H + 1 && ![document.documentElement, document.body].some((e) => getComputedStyle(e).overflowY === "hidden");
  if (root.scrollWidth > W + 1) out.add(`the page is ${root.scrollWidth - W} px too wide`);
  for (const e of document.querySelectorAll("button, a[href], input, select, summary, [role=button], [role=switch]")) {
    if (!shown(e)) continue;
    const r = e.getBoundingClientRect();
    if ((r.left < -1 || r.right > W + 1) && !scrolls(e, "overflowX")) out.add(`${called(e)} is off the side`);
    if ((r.top < -1 || r.bottom > H + 1) && !pageScrolls && !scrolls(e, "overflowY")) out.add(`${called(e)} is out of reach, above or below`);
    // (a bigger place to touch laid over it by ::before or ::after counts)
    const wider = ["::before", "::after"].some((p) => {
      const s = getComputedStyle(e, p);
      return s.content !== "none" && s.position === "absolute" && (parseFloat(s.top) < 0 || parseFloat(s.left) < 0 || parseFloat(s.height) >= 44);
    });
    if (!e.matches("input") && !wider && (r.width < 43.5 || r.height < 43.5)) out.add(`${called(e)} is only ${Math.round(r.width)} by ${Math.round(r.height)}`);
    if (e.childElementCount === 0 && e.textContent.trim()) {
      const w = lines(e);
      if (w.length > 2) out.add(`${called(e)} goes over ${w.length} lines`);
      if (w.length > 1 && w.at(-1) < 1.5 * parseFloat(getComputedStyle(e).fontSize)) out.add(`${called(e)} has a character alone on its last line`);
    }
  }
  for (const e of document.querySelectorAll(".brand")) if (shown(e) && lines(e).length > 1) out.add(`${called(e)} goes over two lines`);
  for (const e of document.querySelectorAll(".pick-name, .solo-go > b, .sheet h1, .sheet h2, .name, .next-name")) if (shown(e) && (e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 3)) out.add(`${called(e)} is cut`);
  return [...out];
}

/** In the page, at the results: which songs is up to chance there, so every name there is goes into each piece in turn (as words.ts `cardName` gives it). */
function namesCut(names) {
  const out = [];
  for (const [which, most] of [[".solo-go.is-next > b", 24], [".again-row .pick-name", 16]]) {
    const e = document.querySelector(which);
    if (!e) continue;
    const was = e.textContent;
    for (const name of names) {
      const n = name.length > most ? name.replace(/\s*[（(][^（(]*$/, "") : name;
      e.textContent = n;
      if (e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 2) out.push(`「${n}」 would be cut in ${which}`);
    }
    e.textContent = was;
  }
  return out;
}

(async () => {
  const browser = process.env.ENGINE === "webkit" ? await webkit.launch() : await chromium.launch({ args: ["--autoplay-policy=no-user-gesture-required"] });
  const wrong = new Map(), errors = [];
  let looks = 0, names = [];
  for (const locale of ["zh-CN", "en-CA"]) {
    const zh = locale === "zh-CN";
    const open = async (url, viewport, best) => {
      const c = await browser.newContext({ viewport: viewport ?? { width: 390, height: 664 }, hasTouch: true, isMobile: !viewport, locale, ...(viewport ? {} : { userAgent: SAFARI }) });
      await c.addInitScript(FAKE_YT);
      if (best) await c.addInitScript((best) => localStorage.setItem("party:best", best), JSON.stringify(best));
      await c.route(/youtube\.com/, (r) => r.abort());
      const p = await c.newPage();
      p.on("pageerror", (e) => errors.push(String(e)));
      await p.goto(BASE + url);
      return p;
    };
    /** this state on every screen (`frames`: the pages to look at) */
    const look = async (p, state, ...frames) => {
      for (const [width, height] of SIZES) {
        await p.setViewportSize({ width, height });
        await wait(350);
        looks++;
        const bad = [];
        for (const f of frames.length ? frames : [p.mainFrame()]) bad.push(...(await f.evaluate(misfits)), ...(/results/.test(state) ? await f.evaluate(namesCut, names) : []));
        for (const b of bad) wrong.set(`${state}: ${b}`, [...(wrong.get(`${state}: ${b}`) ?? []), `${width}x${height}`]);
        if (bad.length && OUT) await p.screenshot({ path: `${OUT}/fit-${state.replace(/\W+/g, "-")}-${width}-${locale.slice(0, 2)}.png` });
      }
      await p.setViewportSize({ width: 390, height: 664 });
      await wait(150);
    };
    const inPhase = (p, phase) => p.waitForFunction((phase) => window.partyDebug.state()?.phase === phase, phase, { timeout: 90000 });

    // ---- beside a TV: the host's phone and a guest's
    const tv = await open("/party/screen?gl=none", { width: 1280, height: 720 });
    await tv.waitForFunction(() => /^#[A-Z0-9]{4}$/.test(location.hash), null, { timeout: 30000 });
    const code = (await tv.evaluate(() => location.hash)).slice(1);
    const join = async (name, n) => {
      const p = await open(`/party/join?code=${code}`);
      if (n === 1) await look(p, "a name");
      await p.fill("#name", name);
      await p.locator("form button[type=submit]").click();
      await tv.waitForFunction((n) => window.partyDebug.state()?.players.length === n, n, { timeout: 30000 });
      return p;
    };
    const host = await join(zh ? "可爱的小常乐" : "Christopher", 1);
    const guest = await join(zh ? "小雨" : "Al", 2);
    await wait(1500);
    names = await host.evaluate(() => [...new Set([...document.querySelectorAll(".pick[data-id] .pick-name")].map((e) => e.textContent))]);
    const act = (m) => host.evaluate((m) => window.partyDebug.act(m), m);
    const both = async (state) => (await look(host, `the host, ${state}`), await look(guest, `a guest, ${state}`));
    await both("the songs");
    for (const id of ["song-qi-cai-yang-guang", "flash-step"]) {
      await host.locator(`.pick[data-id="${id}"]`).first().click();
      await wait(900);
      await look(host, `the host, ${id} picked`);
      await host.goBack();
      await wait(700);
    }
    await act({ type: "START_LEARNING", routineId: "flash-step", mode: "learn" });
    await inPhase(tv, "learning");
    await wait(3500);
    await both("the warm-up");
    await act({ type: "LESSON", to: "next" });
    await wait(3500);
    await both("a move being taught");
    await act({ type: "PAUSE" });
    await wait(900);
    await both("a lesson paused");
    await act({ type: "START_DANCING" });
    await inPhase(tv, "dancing");
    await wait(9000);
    await both("dancing");
    await act({ type: "PAUSE" });
    await wait(900);
    await both("a dance paused");
    await act({ type: "BACK_TO_LOBBY" });
    await wait(1200);
    await act({ type: "START_LEARNING", routineId: "test-short", mode: "dance" });
    await act({ type: "START_DANCING" });
    await tv.waitForFunction(() => window.partyDebug.results(), null, { timeout: 90000 });
    await wait(2500);
    await both("the results");
    await act({ type: "END_ROOM" });
    await wait(1500);
    await both("the end");
    for (const p of [tv, host, guest]) await p.context().close();

    // ---- one phone by itself, and the stage around its page
    // (someone who's been before: the stars they've had are counted at the top)
    const solo = await open("/party/solo?gl=none", null, { "song-apt": 92, "song-ymca": 100, "song-gee": 100, "flash-step": 100 });
    await solo.waitForFunction(() => window.partyDebug?.state()?.players.length === 1, null, { timeout: 30000 });
    const phone = solo.frames().find((f) => /\/party\/join/.test(f.url()));
    await phone.locator(".solo-list").waitFor();
    await wait(1200);
    const alone = (state) => look(solo, `one phone, ${state}`, phone, solo.mainFrame());
    const tell = (m) => phone.evaluate((m) => window.partyDebug.act(m), m);
    const camera = (o) => phone.evaluate((o) => window.partyDebug.camera(o), o);
    await alone("the songs");
    await phone.locator('.pick[data-id="song-qi-cai-yang-guang"]').first().click();
    await wait(900);
    await alone("a song picked");
    await phone.locator('.sheet .btn[class*="lemon"], .sheet .btn').filter({ hasText: zh ? "直接跳" : /dance/i }).last().click();
    await phone.waitForFunction(() => window.partyDebug.solo()?.ready, null, { timeout: 8000 });
    await wait(1200);
    await alone("the camera asked for");
    await camera({});
    // (an iPhone wants the video tapped once first)
    await phone.waitForFunction(() => window.partyDebug.solo()?.ready?.step === "tap", null, { timeout: 15000 });
    await wait(1200);
    await alone("a tap on the video asked for");
    await solo.evaluate(() => (window.__fakeYt.unMute(), window.__fakeYt.playVideo()));
    await phone.waitForFunction(() => window.partyDebug.solo()?.ready?.step === "look", null, { timeout: 15000 });
    await wait(1200);
    await alone("the camera sees them");
    await camera({ up: true });
    await solo.waitForFunction(() => window.partyDebug.state().phase !== "lobby", null, { timeout: 12000 });
    await wait(2500);
    await camera({ still: true });
    await alone("a song");
    await tell({ type: "PAUSE" });
    await wait(900);
    await alone("a song paused");
    await tell({ type: "BACK_TO_LOBBY" });
    await wait(1200);
    await tell({ type: "START_LEARNING", routineId: "flash-step", mode: "learn" });
    await inPhase(solo, "learning");
    await wait(3500);
    await alone("the warm-up");
    await tell({ type: "LESSON", to: "next" });
    await wait(3500);
    await alone("a move being taught");
    await tell({ type: "PAUSE" });
    await wait(900);
    await alone("a lesson paused");
    await tell({ type: "BACK_TO_LOBBY" });
    await wait(1200);
    await camera({ lagMs: 20 });
    await tell({ type: "START_LEARNING", routineId: "test-short", mode: "dance" });
    await tell({ type: "START_DANCING" });
    await phone.locator(".solo-go.is-again").waitFor({ timeout: 60000 });
    await wait(1500);
    await alone("the results");
    await solo.context().close();
    console.log(`${locale}: ${looks} looks so far`);
  }
  for (const [what, where] of wrong) console.log(`${what}   [${where.join(" ")}]`);
  if (errors.length) console.log(errors);
  console.log(wrong.size || errors.length ? "FAILED" : "OK");
  await browser.close();
  process.exit(wrong.size || errors.length ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
