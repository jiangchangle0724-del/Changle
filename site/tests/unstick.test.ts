/**
 * An iPhone's screen after its keyboard (src/lib/unstick.ts): when it is stuck, how far too high it draws what is pinned to
 * it, and that the page is told so at once and nudged till it gives in, on a page and a screen made up here. Run with
 * `npx tsx tests/unstick.test.ts`.
 */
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

// a phone 852 tall and a page of 3,000, as much of them as the module looks at
const field = { matches: () => true };
const body = { matches: () => false, style: { minHeight: "" }, append: () => {} };
const said = new Map<string, string>();
const doc = Object.assign(new EventTarget(), {
  activeElement: body as { matches: () => boolean },
  body,
  // (what is pinned to the top of the screen: as far above it as the screen hangs down)
  createElement: () => ({ className: "", style: { cssText: "" }, getBoundingClientRect: () => ({ top: -view.offsetTop }) }),
  documentElement: { scrollHeight: 3000, style: { setProperty: (k: string, v: string) => void said.set(k, v), removeProperty: (k: string) => void said.delete(k) } },
});
const view = Object.assign(new EventTarget(), { offsetTop: 0, height: 852, scale: 1, pageTop: 0 });
const scrolls: number[] = [];
const win = Object.assign(new EventTarget(), {
  innerHeight: 852,
  scrollX: 0,
  scrollY: 0,
  visualViewport: view,
  setTimeout: (f: () => void, ms: number) => setTimeout(f, ms),
  clearTimeout: (t: number) => clearTimeout(t),
  scrollTo: ({ top }: { top: number }) => {
    scrolls.push(top);
    win.scrollY = top;
  },
});
Object.assign(globalThis, { window: win, document: doc, requestAnimationFrame: (f: () => void) => setTimeout(f, 16) });

const { offBy, startUnstick, stuck } = await import("../src/lib/unstick");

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

// ---------- 2. what a page is told, as it happens ----------
const fire = (at: EventTarget, what: string, more: object = {}) => at.dispatchEvent(Object.assign(new Event(what), more));
doc.activeElement = field;
startUnstick();
Object.assign(view, at(252, 384, 252));
win.scrollY = 252;
fire(view, "resize");
await wait(200);
eq([said.size, scrolls.length], [0, 0], "while somebody types: nothing said, nothing nudged");
// saved with the keyboard up: the field goes with its page and says nothing (no focusout), the screen stays short, and the page is scrolled
doc.activeElement = body;
Object.assign(view, at(215.67, 636.33, 297));
win.scrollY = 297;
fire(win, "scroll");
eq(said.get("--screen-off"), "216px", "the field taken away, the page scrolled down: how far off it is is said in the same moment");
Object.assign(view, at(100, 636.33, 181));
fire(win, "scroll");
eq(said.get("--screen-off"), "100px", "and again as it moves");
await wait(150);
ok(scrolls.length > 0 && scrolls.length % 2 === 0, `once it rests it is nudged, a pixel and back (${scrolls.slice(0, 2)})`);
await wait(900);
const early = scrolls.length;
await wait(1600);
ok(scrolls.length > early, `one that doesn't give in while the keyboard is still going is nudged again later (${early / 2} times, then ${(scrolls.length - early) / 2} more)`);
const last = scrolls.length;
await wait(1200);
eq(scrolls.length, last, "and then left alone");
// a finger on the glass is let finish
fire(win, "touchstart", { touches: [1] });
doc.activeElement = field;
fire(doc, "focusin");
doc.activeElement = body;
fire(doc, "focusout");
await wait(500);
eq(scrolls.length, last, "nothing is nudged from under a finger");
fire(win, "touchend", { touches: [] });
await wait(260);
ok(scrolls.length > last, "it is once the finger has gone");
Object.assign(view, at(0, 852, 181));
fire(view, "resize");
eq(said.size, 0, "whole again: nothing is off, and that is said at once too");
await wait(2100);
const healed = scrolls.length;
fire(win, "scroll");
await wait(300);
eq([scrolls.length, said.size], [healed, 0], "a screen as it should be is never nudged");

console.log(failed ? `\n${failed} failure(s)` : "\nall passed");
process.exit(failed ? 1 : 0);
