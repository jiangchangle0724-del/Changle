/**
 * What is done by touch, with a real finger, in Safari on a simulated iPhone: the months run along, a sheet pulled down,
 * a line swiped and held, the calendar turned, and the page that scrolls by under all of it. A desk's browser pretending to
 * be a phone has no such finger: what Safari keeps for itself (a scroll, a long press, a zoom) shows only here.
 * The demo, so everything is invented (SEC-12). Run as keys.mjs is, with `touch`.
 */
const index = (css, attr) => `[...document.querySelectorAll(${JSON.stringify(css)})].findIndex((e) => e.getAttribute(${JSON.stringify(attr)}) === "true")`;
const TOP = `(scrollTo({ top: 0, behavior: "instant" }), 1)`;
const middle = (css) => `(document.querySelector(${JSON.stringify(css)}).scrollIntoView({ block: "center", behavior: "instant" }), 1)`;
/** A tab at the foot of the page, by its place: 首页, 流水, 导入, 预算, 更多. */
const TAB = { home: ".nav-home", ledger: ".nav-ledger", more: ".nav-more" };

export default async (h) => {
  const near = (a, b, by) => Math.abs(a - b) <= by;
  /** one screen has gone and the next one stands: nothing moves over the page any more */
  const still = async () => { await h.wait(400); await h.until(`!document.getAnimations().some((a) => a.effect?.pseudoElement?.startsWith("::view-transition"))`, 8000); await h.wait(500); };
  const quiet = async () => h.check(near(await h.js("visualViewport.scale"), 1, 0.01) && (await h.js("String(getSelection())")) === "", "nothing was zoomed, and no words were picked up");
  await h.open("/demo", { lang: "zh", store: { "moneylens.lang": "zh" } });
  await h.seen(".months-row button", 60000);
  await h.wait(5000);
  await h.calm(20000);

  // ---- the home: the months, run along and passed over
  const month = () => h.js(index(".months-row button", "aria-pressed"));
  const last = ".months-row button:last-child", first = await month();
  await h.js(middle(".months"));
  await h.wait(700);
  const stood = await h.js("Math.round(scrollY)");
  await h.drag(last, [[-190, 6]], 900);
  const ran = await month(), stayed = await h.js("Math.round(scrollY)");
  h.check(ran < first && ran >= 0 && near(stayed, stood, 30), `the months run along under a finger, and the page stays (${first} to ${ran}; ${stood} to ${stayed})`);
  await h.drag(last, [[0, -260]], 450);
  await h.wait(900);
  const went = await h.js("Math.round(scrollY)");
  h.check(went - stayed > 120 && (await month()) === ran, `a finger that goes up from them scrolls the page (by ${went - stayed}), and no month is chosen`);
  await h.js(TOP);
  await h.wait(700);
  await h.drag(".bloom-stage canvas", [[0, -240]], 450);
  await h.wait(900);
  h.check((await h.js("scrollY")) > 120, "and so does one that goes up over the flower");
  const cards = `Math.round(document.querySelector(".wallet-cards").scrollLeft)`;
  await h.js(middle(".wallet-cards"));
  await h.wait(700);
  await h.drag(".wallet-cards", [[-170, 0]], 300);
  await h.wait(900);
  const by = await h.js(cards);
  h.check(by > 60, `the cards go by sideways (${by})`);
  await h.js(TOP);
  await h.wait(500);

  // ---- a sheet: pulled a little it comes back, pulled down it goes, the keyboard with it
  await h.tap(".ask-entry.is-small", 1);
  h.check(await h.seen("dialog[open] .ask-form", 15000), "问一问 is up");
  await h.wait(1200);
  const place = `(() => { const d = document.querySelector("dialog[open]"); return d ? Math.round(d.getBoundingClientRect().top) : null; })()`;
  const stands = await h.js(place);
  await h.drag("dialog[open] .hero-head h2, dialog[open] .hero-head h1", [[0, 70]], 900);
  await h.wait(900);
  const back = await h.js(place);
  h.check(back !== null && near(back, stands, 2), `pulled a little, it comes back (${stands}, ${back})`);
  await h.shot("sheet");
  await h.drag("dialog[open] .hero-head h2, dialog[open] .hero-head h1", [[0, 420]], 500);
  h.check(await h.until(`!document.querySelector("dialog[open]")`, 4000), "pulled down, it goes");
  h.check(await h.until("visualViewport.height > innerHeight - 40", 4000), "and the keyboard with it");

  // ---- 流水: a line swiped each way, held, and passed over
  await h.tap(TAB.ledger);
  await h.seen(".line-track .line-head", 20000);
  await still();
  // (in the middle of the glass, clear of the bar at its foot)
  const line = ".line-track .line-head", here = async () => { await h.js(middle(line)); await h.wait(500); }, open = (side) => h.js(`!!document.querySelector(".line-rail.${side}[aria-hidden=false], .line-rail.${side}:not([aria-hidden=true])")`);
  await here();
  await h.drag(line, [[-150, 4]], 350);
  await h.wait(700);
  h.check(await open("left"), "a line swiped to the left shows what is on its right");
  await h.shot("line-left");
  await h.tap("h3.day-head");
  await h.wait(500);
  h.check(!(await open("left")), "a press anywhere else closes it");
  await h.drag(line, [[150, 4]], 350);
  await h.wait(700);
  h.check(await open("right"), "to the right, what is on its left");
  await h.shot("line-right");
  await h.tap("h3.day-head");
  await h.wait(500);
  await h.hold(line, 900);
  await h.wait(900);
  h.check(await h.js(`!!document.querySelector("dialog.line-menu[open]")`), "held, it says what can be done, and that stays once the finger is up");
  await h.shot("line-held");
  await quiet();
  await h.drag("dialog.line-menu strong", [[0, 300]], 400);
  h.check(await h.until(`!document.querySelector("dialog[open]")`, 4000), "that is pulled down and goes too");
  await h.wait(700);
  const stop = await h.js("Math.round(scrollY)");
  await h.drag(line, [[0, -280]], 450);
  await h.wait(900);
  h.check((await h.js("Math.round(scrollY)")) - stop > 120 && !(await open("left")) && !(await open("right")), "a finger that goes up over the lines scrolls them by");

  // ---- a tab pressed while the screen before it is still on its way in (slowed down here, to have the time): the press counts
  const slowly = (on) => h.js(`(document.documentElement.style.setProperty("--dur-push", ${JSON.stringify(on ? "6s" : "")}), 1)`);
  const shown = (place, ms) => h.until(`document.querySelector(".page").dataset.at === ${JSON.stringify(place)}`, ms);
  await slowly(true);
  await h.tap(TAB.more);
  await shown("more", 4000);
  await h.wait(700);
  const under = await h.js(`(() => { const r = document.querySelector(".nav-home").getBoundingClientRect(); return document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)?.tagName; })()`);
  await h.tap(TAB.home);
  h.check(await shown("home", 2500), `a tab pressed while the last one is still coming in counts (under the finger: ${under})`);
  await slowly(false);
  await h.seen(".months-row button", 20000);
  await still();

  // ---- the calendar: across is the next month or the one before
  await h.js(`([...document.querySelectorAll("main button, main a")].find((b) => b.textContent.includes("日历"))?.setAttribute("data-play", "calendar"), 1)`);
  await h.tap("[data-play=calendar]");
  h.check(await h.seen(".coming-sheet", 20000), "the calendar is up");
  await still();
  const days = () => h.js(`[document.querySelectorAll(".coming-day").length, document.querySelector(".coming-day")?.getAttribute("aria-label")].join(" ")`);
  const this_ = await days();
  await h.drag(".coming-grid", [[-170, 5]], 300);
  await h.wait(900);
  const next = await days();
  h.check(next !== this_, `across the days to the left is the next month (${this_}, ${next})`);
  await h.drag(".coming-grid", [[170, 5]], 300);
  await h.wait(900);
  h.check((await days()) === this_, "and to the right, back");
  await h.shot("calendar");
  await quiet();
  h.check(!(await h.errors()).length, `no errors (${JSON.stringify(await h.errors())})`);

  // ---- a day is handed to the phone's calendar, which puts its own sheet up for it (ui/Statements.tsx), and a file is chosen with
  // the phone's own list, which comes only for a press of its own (ui/press.ts). Both are the phone's, not the page's: what shows
  // that they are up are the pictures. (On a phone just started each takes some seconds the first time)
  await h.tap(".nav-import");
  h.check(await h.seen("label[for=statement-file]", 20000) && (await h.seen(".statement-sitting button", 20000)), "导入账单 is up");
  await still();
  await h.tap(".statement-sitting button");
  h.check(await h.until("/日历会提醒你|calendar will remind you/.test(document.querySelector('.statement-sitting').textContent)", 5000), "the day is handed over");
  await h.wait(9000);
  await h.shot("calendar-sheet");
  await h.glass({ do: "pull", x: 200, y: 110, tx: 200, ty: 820, s: 0.05, speed: 1800, end: 0 });
  await h.wait(2500);
  await h.js(`(document.querySelector("label[for=statement-file]").addEventListener("click", (e) => { window.chose = e.isTrusted; }), window.chose = null, 1)`);
  await h.tap("label[for=statement-file]");
  await h.wait(9000);
  await h.shot("files");
  h.check((await h.js("window.chose").catch(() => "unknown")) !== false, "the press on 选择文件 was Safari's own");
  // (put away again: the next play would press on it)
  await h.glass({ do: "pull", x: 200, y: 110, tx: 200, ty: 820, s: 0.05, speed: 1800, end: 0 });
  await h.wait(2500);
};
