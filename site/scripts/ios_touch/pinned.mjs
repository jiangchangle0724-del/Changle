/**
 * What is pinned to the screen, in Safari with a real finger and the phone's own keyboard (../ios_touch.mjs): the bar at the
 * foot of the front page stood in the middle of the games on Steve's iPhone (2026-12-25), which went on thinking its keyboard
 * was up. No simulated one has ever got there by itself. So here it is the cure that is tried (src/lib/ownScroll.ts): a page
 * opened from the home screen scrolls in its box. Does a finger pull it as it pulls any page, does the bar stay at the foot in
 * every frame, does a sheet stand on the keyboard, is the page where it was on the way back. And a page in Safari itself,
 * typed on, with nothing wrong, is left alone. (Every page there is, with a screen that is stuck: tests/visual/pinned.spec.ts.)
 */
const FOOT = `(() => { const v = visualViewport, d = document.querySelector(".dock")?.getBoundingClientRect(), r = (n) => Math.round(n * 10) / 10; return { foot: d ? r(innerHeight - d.bottom) : null, window: r(v.pageTop), hang: r(v.offsetTop), seen: r(v.height), tall: innerHeight, page: r(scrollY), boxed: document.documentElement.classList.contains("is-boxed") }; })()`;
/** every frame from now on: how far the bar gets from where it stands, and the window from its top */
const WATCH = `(() => {
  const d = document.querySelector(".dock"), v = visualViewport, w = (window.pinnedWorst = { bar: 0, window: 0, frames: 0, moved: 0 });
  const rests = innerHeight - d.getBoundingClientRect().bottom, from = scrollY;
  const see = () => {
    if (window.pinnedWorst !== w || !d.isConnected) return;
    w.frames++;
    w.bar = Math.max(w.bar, Math.abs(innerHeight - d.getBoundingClientRect().bottom - rests));
    w.window = Math.max(w.window, Math.abs(v.pageTop), Math.abs(v.offsetTop));
    w.moved = Math.max(w.moved, Math.abs(scrollY - from));
    requestAnimationFrame(see);
  };
  see();
  return 1;
})()`;
const marked = (words, within = "body") => `(() => { document.querySelectorAll("[data-walk]").forEach((e) => e.removeAttribute("data-walk")); const e = [...document.querySelectorAll(${JSON.stringify(within)} + " button, " + ${JSON.stringify(within)} + " a")].find((x) => ${words}.test((x.getAttribute("aria-label") ?? "") + x.innerText) && x.getClientRects().length); e?.setAttribute("data-walk", ""); return !!e; })()`;

export default async (h) => {
  const press = async (words, within) => (h.check(await h.until(marked(words, within), 9000), `there is ${words}`) ? (await h.wait(300), await h.tap("[data-walk]")) : undefined);
  /** a quick pull, that goes on by itself when the finger lets go */
  const pull = async (dy, ms = 160) => h.drag("body", [[0, dy]], ms, [0, dy < 0 ? 0.18 : -0.18]);
  /** the page has gone with it: on a Mac that stalls a pull can be seconds on its way to the page */
  const went = () => h.until("pinnedWorst.moved > 100", 12000);
  const said = (x) => JSON.stringify(x);
  /**
   * something that has come to rest, with nothing over it: a slow Mac's sheet is still on its way after a second. (By its own name: an
   * iPhone's buttons have an input each that nobody sees, the switch that ticks in the hand, src/lib/tick.tsx.)
   */
  const atRest = (css) => h.until(`(() => { const e = document.querySelector(${JSON.stringify(css)}), r = e?.getBoundingClientRect(); if (!r?.width) return false; const was = window.restedAt; window.restedAt = r.top; return was === r.top && e.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)); })()`, 12000);

  // ---- Safari itself, nothing wrong: a friend's code half typed in 开局, the keyboard gone, and it scrolls as pages do
  await h.open("/", { players: 4 });
  await h.seen(".dock", 30000);
  await h.calm();
  const rests = (await h.js(FOOT)).foot;
  await h.tap(".dock-join");
  h.check(await atRest("#online-code"), "开局 is up");
  await h.tap("#online-code");
  await h.type("#online-code", "hua");
  await h.wait(900);
  await h.shot("safari-1-typing");
  h.say("typing:", said(await h.js(FOOT)));
  await h.tap(".sheet-close");
  await h.wait(3500);
  const after = await h.js(FOOT);
  h.check(!after.boxed && after.foot === rests, `in Safari, typed on and the keyboard gone, it is an ordinary page (${said(after)})`);
  await pull(-420);
  await h.wait(1500);
  const down = await h.js(FOOT);
  h.check(!down.boxed && down.page > 150 && down.foot === rests, `and the window scrolls, the bar at its foot (${said(down)})`);
  await h.shot("safari-2-pulled");

  // ---- opened from the home screen: in its box from the start
  await h.open("/", { players: 4, store: { "touch.app": "1" } });
  await h.seen(".dock", 30000);
  h.check(await h.until(`document.documentElement.classList.contains("is-boxed")`, 20000), "opened from the home screen, the page is in its box");
  await h.calm();
  const stands = (await h.js(FOOT)).foot;
  await h.js(WATCH);
  for (const dy of [-420, -420]) await pull(dy);
  await h.shot("app-1-on-the-move");
  await pull(300);
  await h.shot("app-2-back-up");
  await pull(-420);
  await h.shot("app-3-on-the-move");
  await h.wait(2500);
  const w = await h.js("pinnedWorst");
  const now = await h.js(FOOT);
  h.check(w.bar < 0.6 && !w.window && w.moved > 400, `pulled down and up, the bar never leaves the foot, nor the window its top (${said(w)}; ${said(now)})`);
  await h.shot("app-4-still");
  const left = now.page;

  // ---- 真心话大冒险 on one phone, and back by 大厅
  await h.js(`(() => { const t = [...document.querySelectorAll(".ui-tile")].find((x) => x.innerText.includes("真心话大冒险")); t.scrollIntoView({ block: "center" }); return 1; })()`);
  await h.wait(700);
  const from = (await h.js(FOOT)).page;
  await press(`/真心话大冒险/`, ".library");
  await h.seen(".sheet", 9000);
  await h.wait(1200);
  await h.shot("app-5-card");
  await h.tap(".sheet .way.is-one");
  h.check(await atRest(".start-go"), "everybody round this phone");
  await h.shot("app-5-start");
  await h.tap(".start-go");
  h.check(await h.seen(".ui-hall", 20000), "the game is up");
  await h.wait(2500);
  await h.shot("app-6-game");
  await h.tap(".ui-hall");
  await h.wait(900);
  if (await h.js(marked(`/^回大厅$/`, "dialog[open]"))) await h.tap("[data-walk]");
  h.check(await h.seen(".dock", 15000), "back on the front page");
  await h.wait(1500);
  const back = await h.js(FOOT);
  h.check(back.foot === stands && !back.window && !back.hang, `the bar at its foot (${said(back)}; the page was at ${from})`);
  await h.js(WATCH);
  await pull(-420);
  await went();
  await h.shot("app-7-back-and-pulled");
  await h.wait(1500);
  const again = await h.js("pinnedWorst");
  h.check(again.bar < 0.6 && !again.window && again.moved > 100, `and pulled there, it stays (${said(again)})`);

  // ---- 开局 again, with the keyboard up: the sheet stands on it, and goes with it
  await h.js(`(scrollTo(0, 240), 1)`);
  await h.wait(600);
  await h.tap(".dock-join");
  h.check(await atRest("#online-code"), "开局 is up again");
  await h.tap("#online-code");
  await h.wait(1800);
  await h.type("#online-code", "ming");
  await h.wait(600);
  await h.shot("app-8-typing");
  const typing = await h.js(`(() => { const v = visualViewport, r = document.querySelector(".sheet").getBoundingClientRect(); return { sheet: Math.round(r.bottom), keys: Math.round(v.offsetTop + v.height), tall: innerHeight, window: Math.round(v.pageTop) }; })()`);
  h.check(Math.abs(typing.sheet - typing.keys) < 3 && typing.keys < typing.tall - 100, `the sheet stands on the keyboard (${said(typing)})`);
  await h.tap(".sheet-close");
  await h.wait(3000);
  const gone = await h.js(FOOT);
  h.check(gone.foot === stands && !gone.window && !gone.hang && gone.seen === gone.tall, `the keyboard gone with it, all as it was (${said(gone)})`);
  await h.js(WATCH);
  await pull(-420);
  await went();
  await h.wait(1500);
  const last = await h.js("pinnedWorst");
  h.check(last.bar < 0.6 && !last.window && last.moved > 100, `pulled again, the bar stays (${said(last)})`);
  await h.shot("app-9-after-the-keyboard");

  // ---- a page with fields of its own on it, not in a sheet
  const field = `(() => { document.querySelectorAll("[data-walk]").forEach((e) => e.removeAttribute("data-walk")); const e = [...document.querySelectorAll("input:not([type=checkbox],[type=radio],[type=file],[type=range]), textarea")].reverse().find((x) => { const r = x.getBoundingClientRect(); return r.width > 30 && r.top > 0 && r.bottom < innerHeight && x.contains(document.elementFromPoint((r.left + r.right) / 2, (r.top + r.bottom) / 2)); }); e?.setAttribute("data-walk", ""); return !!e; })()`;
  // (the tools have keypads of their own)
  for (const path of ["/signin"]) {
    await h.open(path, { store: { "touch.app": "1" } });
    if (!h.check(await h.until(field, 20000), `${path}: it opens`)) continue;
    await h.until(`document.documentElement.classList.contains("is-boxed")`, 20000);
    await h.calm();
    await h.js(field);
    await h.tap("[data-walk]");
    await h.wait(1800);
    const f = await h.js(`(() => { const v = visualViewport, r = document.activeElement.getBoundingClientRect(); return { what: document.activeElement.tagName, top: Math.round(r.top), bottom: Math.round(r.bottom), from: Math.round(v.offsetTop), to: Math.round(v.offsetTop + v.height), tall: innerHeight, window: Math.round(v.pageTop) }; })()`);
    // (the box goes along when the keyboard pushes the window: its field is where it says on the glass, whatever the window's own offset)
    const over = (from) => f.top >= from - 1 && f.bottom <= from + f.to - f.from + 1;
    h.check(f.what !== "INPUT" || over(f.from) || over(0), `${path}: the field that was tapped can be seen over the keyboard (${said(f)})`);
    await h.shot(`field${path.replace(/\//g, "-")}`);
    await h.js(`(document.activeElement.blur(), 1)`);
    await h.wait(2500);
    const v = await h.js(FOOT);
    h.check(!v.window && !v.hang && v.seen === v.tall, `${path}: and after it, the window is at its top (${said(v)})`);
  }
  h.check(!(await h.errors()).length, `no errors (${said(await h.errors())})`);
};
