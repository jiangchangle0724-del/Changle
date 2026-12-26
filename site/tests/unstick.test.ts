/**
 * An iPhone's screen after its keyboard (src/lib/unstick.ts): when it is stuck, how far too high it draws what is pinned to
 * it, that the page is told so at once and nudged, and goes into its box (src/lib/ownScroll.ts) if that doesn't help; and
 * that a page opened from the home screen is in there from the start. On a page and a screen made up here: every page of the
 * site, in a browser, is tests/visual/pinned.spec.ts. Run with `npx tsx tests/unstick.test.ts`.
 */
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

let failed = 0;
function ok(cond: unknown, msg: string) {
  if (cond) console.log("ok  ", msg);
  else {
    failed++;
    console.log("FAIL", msg);
  }
}
const eq = (got: unknown, want: unknown, msg: string) => ok(JSON.stringify(got) === JSON.stringify(want), JSON.stringify(got) === JSON.stringify(want) ? msg : `${msg} → ${JSON.stringify(got)}, wanted ${JSON.stringify(want)}`);
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

// a phone 852 tall and a page of 3,000, as much of them as the modules look at
type Box = EventTarget & { scrollTop: number };
const field = { matches: () => true };
const body = Object.assign(new EventTarget(), {
  matches: () => false,
  style: { minHeight: "" },
  appendChild: () => {},
  scrollTop: 0,
  scrollHeight: 3000,
  clientHeight: 852,
  scrollTo(...a: [{ top?: number }] | [number, number]) {
    body.scrollTop = typeof a[0] === "object" ? (a[0].top ?? body.scrollTop) : a[1]!;
  },
  scrollBy(...a: [{ top?: number }] | [number, number]) {
    body.scrollTop += typeof a[0] === "object" ? (a[0].top ?? 0) : a[1]!;
  },
}) as Box & { matches: () => boolean; style: { minHeight: string } };
const said = new Map<string, string>();
const classes = new Set<string>();
const kept = new Map<string, string>();
const doc = Object.assign(new EventTarget(), {
  activeElement: body as { matches: () => boolean },
  body,
  adoptedStyleSheets: [] as unknown[],
  // (what is pinned to the top of the screen: as far above it as the screen hangs down)
  createElement: () => ({ className: "", style: { cssText: "" }, setAttribute: () => {}, getBoundingClientRect: () => ({ top: -view.offsetTop }) }),
  documentElement: {
    scrollHeight: 3000,
    classList: {
      contains: (c: string) => classes.has(c),
      add: (c: string) => void classes.add(c),
      remove: (c: string) => void classes.delete(c),
      toggle: (c: string, on: boolean) => void (on ? classes.add(c) : classes.delete(c)),
    },
    style: { setProperty: (k: string, v: string) => void said.set(k, v), removeProperty: (k: string) => void said.delete(k) },
  },
});
const view = Object.assign(new EventTarget(), { offsetTop: 0, height: 852, scale: 1, pageTop: 0 });
const scrolls: number[] = [];
/** where the window itself is, whatever it is asked (its `scrollY` is a way of asking, as in a browser) */
let windowAt = 0;
const history = { scrollRestoration: "auto" };
const navigation = Object.assign(new EventTarget(), { currentEntry: { key: "one" } });
const win = Object.assign(new EventTarget(), {
  innerHeight: 852,
  scrollX: 0,
  visualViewport: view,
  navigation,
  setTimeout: (f: () => void, ms: number) => setTimeout(f, ms),
  clearTimeout: (t: number) => clearTimeout(t),
  scrollTo: ({ top }: { top: number }) => {
    scrolls.push(top);
    windowAt = top;
  },
  scrollBy: () => {},
}) as EventTarget & { scrollY: number; scrollTo: (to: { top: number } | number, y?: number) => void; scrollBy: (x: number, y: number) => void };
Object.defineProperty(win, "scrollY", { configurable: true, get: () => windowAt, set: (y: number) => void (windowAt = y) });
Object.assign(globalThis, {
  window: win,
  document: doc,
  history,
  requestAnimationFrame: (f: () => void) => setTimeout(f, 16),
  sessionStorage: { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v) },
  CSSStyleSheet: class {
    replaceSync() {}
  },
});

const { offBy, startUnstick, stuck } = await import("../src/lib/unstick");
const { boxed, pageFits, pageY, scrollPage, scrollPageBy, windowY } = await import("../src/lib/ownScroll");

// ---------- 1. how far off ----------
const end = () => 3000 - 852;
const at = (offsetTop: number, height: number, pageTop: number, scale = 1) => ({ offsetTop, height, pageTop, scale });
/** as Safari has it: what is pinned to the top is as far above the glass as the screen hangs down */
const off = (v: ReturnType<typeof at>, inner: number, typed: boolean) => offBy(v, inner, typed, end, () => -v.offsetTop);
eq([off(at(0, 852, 0), 852, false), off(at(0, 852, 900), 852, false)], [0, 0], "a screen as it should be: nothing is off, wherever the page is");
eq([off(at(215.67, 636.33, 297), 852, false), off(at(0, 636.33, 297), 852, false), off(at(90.4, 636.33, 200), 852, false)], [216, 0, 90], "still short as if the keyboard were up: scrolled down, what is pinned is that much too high (Steve's two buttons); scrolled up again, nothing is; on the way, as far as it has come");
eq([off(at(80, 852, 84), 852, false)], [80], "whole again but still pushed down: that much too high");
eq([off(at(252, 376, 252), 852, true), off(at(60, 400, 60, 1.8), 852, false)], [0, 0], "somebody typing, or the page zoomed by hand: that is how it should be");
eq([off(at(40, 852, end() + 40), 852, false), off(at(216, 636, end() + 200), 852, false)], [0, 216], "a page pulled past its end by a finger isn't off; a short screen there is");
eq(offBy(at(312, 471, 300), 852, false, end, () => 0), 0, "a screen that says it hangs down while what is pinned to its top is at its top: nothing is moved on its word alone");
eq([stuck(at(0, 852, 0), 852, false), stuck(at(0, 636, 0), 852, false), stuck(at(24, 852, 24), 852, false), stuck(at(252, 376, 0), 852, true)], [false, true, true, false], "stuck: short or pushed down with nobody typing");

const fire = (at: EventTarget, what: string, more: object = {}) => at.dispatchEvent(Object.assign(new Event(what), more));
const heard: string[] = [];
/** a field tapped, and its keyboard */
const tap = () => {
  doc.activeElement = field;
  fire(doc, "focusin");
};
const leave = () => {
  doc.activeElement = body;
  fire(doc, "focusout");
};
/** (as Safari has it: with the window at its top, the short screen is at its top too) */
const windowMoved = win.scrollTo;
win.scrollTo = (to) => {
  windowMoved(to);
  if (typeof to === "object") Object.assign(view, { offsetTop: Math.min(view.offsetTop, to.top), pageTop: to.top });
};

if (process.argv.includes("app")) {
  // ---------- 4. opened from the home screen ----------
  Object.defineProperty(globalThis, "navigator", { configurable: true, value: { standalone: true } });
  windowAt = 420;
  startUnstick((what) => heard.push(what));
  fire(win, "touchstart", { touches: [1] });
  await wait(300);
  eq(boxed(), false, "opened from the home screen, a finger already on the page: it is let finish");
  fire(win, "touchend", { touches: [] });
  await wait(400);
  eq([boxed(), pageY(), windowAt, scrolls], [true, 420, 0, [0]], "then it is in its box, where it was, with nothing wrong at all, and never nudged");
  Object.assign(view, at(0, 523, 0));
  tap();
  await wait(200);
  leave();
  await wait(1400);
  eq([heard.length, windowAt, scrolls.length], [1, 0, 1], "a screen that stays short does nothing to it; the site hears of it all the same");
  console.log(failed ? `\n${failed} failure(s)` : "\nall passed");
  process.exit(failed ? 1 : 0);
}

// ---------- 2. what a page is told, as it happens ----------
Object.defineProperty(globalThis, "navigator", { configurable: true, value: {} });
doc.activeElement = field;
startUnstick((what) => heard.push(what));
Object.assign(view, at(252, 384, 252));
windowAt = 252;
fire(view, "resize");
await wait(200);
eq([said.size, scrolls.length], [0, 0], "while somebody types: nothing said, nothing nudged");
// saved with the keyboard up: the field goes with its page and says nothing (no focusout), the screen stays short, and the page is scrolled
doc.activeElement = body;
Object.assign(view, at(215.67, 636.33, 297));
windowAt = 297;
fire(win, "scroll");
eq(said.get("--screen-off"), "216px", "the field taken away, the page scrolled down: how far off it is is said in the same moment");
Object.assign(view, at(100, 636.33, 181));
fire(win, "scroll");
eq(said.get("--screen-off"), "100px", "and again as it moves");
await wait(150);
ok(scrolls.length > 0 && scrolls.length % 2 === 0, `once it rests it is nudged, a pixel and back (${scrolls.slice(0, 2)})`);
Object.assign(view, at(0, 852, 181));
fire(view, "resize");
eq(said.size, 0, "whole again: nothing is off, and that is said at once too");
await wait(2300);
const healed = scrolls.length;
fire(win, "scroll");
await wait(300);
eq([scrolls.length, said.size, boxed(), heard.length], [healed, 0, false, 0], "a screen as it should be is never nudged, and its page scrolls as pages do");
// a finger on the glass is let finish
fire(win, "touchstart", { touches: [1] });
tap();
Object.assign(view, at(252, 384, 700));
windowAt = 700;
fire(view, "resize");
leave();
await wait(1300);
eq([scrolls.length, boxed()], [healed, false], "nothing is done from under a finger");
fire(win, "touchend", { touches: [] });
await wait(260);
ok(scrolls.length > healed, "it is nudged once the finger has gone");

// ---------- 3. a screen that stays stuck: the page goes into its box ----------
eq(boxed(), false, "a keyboard on its way out is given its time");
Object.assign(view, at(329, 523, 700));
windowAt = 700;
fire(win, "scroll");
await wait(1500);
eq([[...classes], body.scrollTop, windowAt, pageY(), said.size], [["is-boxed", "is-under", "is-down"], 700, 0, 700, 0], "still short a second later: the page is where it was, in its box now, the window is at its top, and nothing is off");
eq(heard, ["the screen stayed as the keyboard left it: 852 tall, seen 329+523, pinned at -329"], "the site hears of it, once: the numbers, and nothing of what is on the page");
eq(kept.get("changle.stuck"), "1", "and this tab's next page will know");
const quiet = scrolls.length;
let scrolled = 0;
doc.addEventListener("scroll", () => scrolled++);
body.scrollTop = 900;
fire(body, "scroll");
await wait(400);
eq([scrolls.length, pageY(), scrolled], [quiet, 900, 1], "scrolled in there, nothing is nudged, and whoever listens to the page hears it");
scrollPage(40);
scrollPageBy(60);
(win.scrollTo as (x: number, y: number) => void)(0, win.scrollY + 100);
eq([body.scrollTop, win.scrollY, windowAt, windowY()], [200, 200, 0, 0], "sent somewhere, by whichever way, it goes in there, and the window stays");
const page = doc as unknown as { scrollingElement: unknown; documentElement: { scrollTop: number; scrollHeight: number } };
Object.assign(body, { scrollHeight: 2400 });
page.documentElement.scrollTop = 300;
eq([page.scrollingElement === body, page.documentElement.scrollHeight, body.scrollTop, pageFits()], [true, 2400, 300, false], "asked in any of the other ways, it is the box that answers");
Object.assign(body, { scrollHeight: 853 });
eq(pageFits(), true, "a page no taller than the screen is one, though the box always has a pixel more");
Object.assign(body, { scrollHeight: 3000 });
// a field in there, and its keyboard: the window it moved is put back at its top
tap();
windowAt = 142;
Object.assign(view, at(142, 470, 142));
fire(view, "scroll");
await wait(300);
eq(windowAt, 142, "while somebody types the window is where Safari wants it");
leave();
await wait(300);
eq(windowAt, 0, "and at its top again after that");
windowAt = 60;
Object.assign(view, at(60, 500, 60, 1.7));
fire(view, "scroll");
await wait(300);
eq([windowAt, classes.has("is-near")], [60, false], "two fingers may move it, to see more of a page they zoomed");
Object.assign(view, at(0, 852, 0));
windowAt = 0;
fire(view, "resize");
await wait(400);
eq([boxed(), heard.length], [true, 1], "the screen itself again: the page stays in there, for as long as it is open");
// the phone's back button
const goes = (key: string) => {
  const from = navigation.currentEntry;
  navigation.currentEntry = { key };
  fire(navigation, "currententrychange", { from });
};
body.scrollTop = 1234;
goes("two");
scrollPage(0);
await wait(100);
goes("one");
fire(win, "popstate");
scrollPage(0); // (the page that comes up again starts from its top)
await wait(400);
eq(body.scrollTop, 1234, "back on a page, it is where it was left");
history.scrollRestoration = "manual";
goes("two");
scrollPage(0);
goes("one");
fire(win, "popstate");
await wait(400);
eq(body.scrollTop, 0, "but for one that sees to that itself");
fire(win, "pagehide");
eq(kept.get("changle.box"), '["one",0]', "and for when it is opened again, it is written down");

// ---------- the pages beside this site, each built by itself (src/lib/still.ts) ----------
// Every page of theirs has it, not only the first: 到此一游 is built twice, for a room and for one phone, and the second had
// been forgotten (2026-12-26). Whoever adds one: call keepStill() in the script it starts with, or say here why not.
const ROOT = fileURLToPath(new URL("../../", import.meta.url));
/** (两清's pages are this site's own) */
const NOT_THESE = ["tools/split"];
/** what a build is given that is nobody's page */
const NO_PAGE: Record<string, string> = {
  "games/been-there/src/client/world3d/main.ts": "the 3D table, which its page asks for later",
  "games/been-there/src/samples/styles.tsx": "pictures of its styles, for us",
  "games/hang-on/src/editor/main.ts": "where its towers are made, for us",
  "games/hang-on/src/dev/play.ts": "a tower tried out, for us",
  "games/hang-on/src/dev/music.ts": "its music by itself, for us",
  "games/party-server/src/client/stage/main.ts": "the 3D stage, which its pages ask for later",
  "games/party-server/src/client/camera.ts": "the camera, which its pages ask for later",
  "tools/events/src/client/weekly.ts": "stands beside plain.ts on the weekend's page",
  "tools/moneylens/web/check/main.ts": "Steve's own statements looked at, a file on his computer",
  "tools/when/src/client/early-only.ts": "opens the page again when a script of it is gone",
};
const beside = ["tools", "games"].flatMap((at) => readdirSync(ROOT + at).map((name) => `${at}/${name}`)).filter((at) => existsSync(`${ROOT}${at}/wrangler.jsonc`) && !NOT_THESE.includes(at));
ok(beside.length >= 8, `${beside.length} of them: ${beside.join(", ")}`);
for (const at of beside) {
  const inside = (dir: string) => (existsSync(`${ROOT}${at}/${dir}`) ? readdirSync(`${ROOT}${at}/${dir}`, { recursive: true, encoding: "utf8" }).map((f) => `${dir}/${f}`) : []).filter((f) => !/node_modules|(^|\/)dist\//.test(f));
  const text = (f: string) => readFileSync(`${ROOT}${at}/${f}`, "utf8");
  // (心里有数 has its pages in web/, and loads this later: its first download has a budget)
  const code = [...inside("src"), ...inside("web")].filter((f) => /\.tsx?$/.test(f) && !/\.test\.ts$/.test(f));
  /** the files of its own one file asks for, now or later */
  const asked = new Map(code.map((f) => [f, [...text(f).matchAll(/(?:from|import)\s*\(?\s*["'](\.[^"']+)["']/g)].map(([, to]) => new URL(to, `file:///${f}`).pathname.slice(1)).flatMap((to) => [to, `${to}.ts`, `${to}.tsx`, `${to}/index.ts`].filter((one) => code.includes(one)))]));
  // what its pages start with: named in its build, or in a page's own <script>; a file another one asks for is a part of it
  const builds = [...inside("scripts").filter((f) => /build[^/]*\.mjs$/.test(f)), "vite.config.ts"].filter((f) => existsSync(`${ROOT}${at}/${f}`)).map(text);
  const given = builds.flatMap((b) => [...b.matchAll(/\b(?:entryPoints:|const scripts =)\s*([{[][^}\]]*[}\]])/g)].flatMap(([, list]) => [...list.matchAll(/["']([^"']+\.tsx?)["']/g)].map(([, f]) => f)));
  const named = [...inside("src"), ...inside("pad"), ...inside("watch"), ...inside("editor"), ...readdirSync(ROOT + at)].filter((f) => f.endsWith(".html")).flatMap((f) => [...text(f).matchAll(/<script[^>]+src="\.?\/?(src\/[^"]+\.tsx?)"/g)].map(([, src]) => src));
  const parts = new Set([...asked.values()].flat());
  const starts = [...new Set([...given, ...named])].filter((f) => code.includes(f) && !parts.has(f) && !NO_PAGE[`${at}/${f}`]);
  ok(starts.length > 0, `${at}: its pages start with ${starts.join(", ")}`);
  for (const start of starts) {
    const all = new Set([start]);
    for (const f of all) for (const to of asked.get(f)!) all.add(to);
    ok([...all].some((f) => /^keepStill\(\);$|then\(\(still\) => still\.keepStill\(\)/m.test(text(f))), `${at}/${start}: whatever is pinned to an iPhone's screen stays where it is there too`);
  }
}
for (const f of Object.keys(NO_PAGE)) ok(existsSync(ROOT + f), `${f} is there still: ${NO_PAGE[f]}`);

console.log(failed ? `\n${failed} failure(s)` : "\nin Safari: all passed");
if (failed) process.exit(1);
// (one page is one page: the next is in a process of its own)
console.log(execFileSync(process.execPath, [...process.execArgv, fileURLToPath(import.meta.url), "app"], { encoding: "utf8" }));
process.exit(0);
