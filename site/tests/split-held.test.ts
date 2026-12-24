/**
 * A press that lasts still counts (src/split/held.ts): on a page made of nothing but what it asks a page for, so a
 * phone that drops a long press, one that is late with its own tap and one that isn't can each be played.
 * Run with `npx tsx tests/split-held.test.ts`.
 */
import { heldCounts } from "../src/split/held";

let failed = 0;
function ok(cond: unknown, msg: string) {
  if (cond) console.log("ok  ", msg);
  else {
    failed++;
    console.log("FAIL", msg);
  }
}
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Something on the page: what it is, what it is in. A tap on it (given or the browser's) is heard by all it is in. */
class Thing {
  isConnected = true;
  taps = 0;
  constructor(
    public kind: string,
    public inside?: Thing,
  ) {}
  closest(sel: string): Thing | null {
    const kinds = sel.startsWith("a[href]") ? ["a", "button"] : sel.startsWith("label") ? ["label", "summary"] : ["input", "textarea"];
    return kinds.includes(this.kind) ? this : (this.inside?.closest(sel) ?? null);
  }
  contains(o: Thing | null | undefined): boolean {
    return !!o && (o === this || this.contains(o.inside));
  }
  click() {
    this.hear();
  }
  hear() {
    this.taps++;
    this.inside?.hear();
  }
}
function aPage() {
  const win = new EventTarget() as EventTarget & Record<string, unknown>;
  const at = { over: null as Thing | null };
  Object.assign(win, { setTimeout: (f: () => void, ms: number) => setTimeout(f, ms), clearTimeout, document: { elementFromPoint: () => at.over } });
  const off = heldCounts(win as unknown as Window);
  const say = (type: string, more: object) => {
    const e = new Event(type, { cancelable: true });
    for (const [k, v] of Object.entries(more)) Object.defineProperty(e, k, { value: v });
    win.dispatchEvent(e);
    return e;
  };
  const finger = (x = 50, y = 50, identifier = 1) => ({ identifier, clientX: x, clientY: y });
  return {
    off,
    at,
    down: (target: Thing, ms = 0, fingers = [finger()]) => ((at.over = target), say("touchstart", { target, touches: fingers, timeStamp: ms })),
    move: (ms: number, x: number, y: number) => say("touchmove", { touches: [finger(x, y)], timeStamp: ms }),
    up: (ms: number, more: object = {}) => say("touchend", { touches: [], changedTouches: [finger()], timeStamp: ms, ...more }),
    lost: (ms: number) => say("touchcancel", { touches: [], timeStamp: ms }),
    menu: () => say("contextmenu", {}),
    drag: () => say("dragstart", {}),
    /** the browser's own tap: whatever it lands on hears it, unless it was stopped on the way */
    tap: (target: Thing) => {
      const e = say("click", { target, isTrusted: true });
      if (!e.defaultPrevented) target.hear();
      return e;
    },
  };
}
const SOON = 160;

{
  const p = aPage();
  const card = new Thing("a");
  const words = new Thing("span", card);
  p.down(words);
  p.up(2400);
  ok(card.taps === 0, "lifted: the browser has its turn first");
  await wait(SOON);
  ok(card.taps === 1, "a card held for two seconds and more, and the browser says nothing: it is tapped");
  await wait(SOON);
  ok(card.taps === 1, "once");
}
{
  const p = aPage();
  const save = new Thing("button");
  p.down(save);
  p.up(90);
  await wait(SOON);
  ok(save.taps === 0, "a quick tap is the browser's to tell");
  p.tap(save);
  ok(save.taps === 1, "and it does");
}
{
  const p = aPage();
  const save = new Thing("button");
  p.down(save);
  p.up(700);
  p.tap(save);
  await wait(SOON);
  ok(save.taps === 1, "a phone that takes a held press for a tap by itself: that one, and no second");
}
{
  const p = aPage();
  const save = new Thing("button");
  const icon = new Thing("svg", save);
  p.down(icon);
  p.up(700);
  await wait(SOON);
  p.tap(icon);
  ok(save.taps === 1, "one that is late with it: the same press, counted once");
  p.down(save, 5000);
  p.up(5080);
  p.tap(save);
  ok(save.taps === 2, "the next tap is a tap again");
}
{
  const p = aPage();
  const row = new Thing("button");
  p.down(row);
  p.move(300, 55, 52);
  p.up(800);
  await wait(SOON);
  ok(row.taps === 1, "a hand that shakes a little has still tapped");
  p.down(row, 2000);
  p.move(2300, 50, 75);
  p.up(2900);
  await wait(SOON);
  ok(row.taps === 1, "one that went somewhere (a scroll, a row slid aside) hasn't");
  p.down(row, 4000);
  p.lost(4400);
  p.up(4900);
  await wait(SOON);
  ok(row.taps === 1, "nor has one the browser took for its own");
  p.down(row, 6000, [
    { identifier: 1, clientX: 50, clientY: 50 },
    { identifier: 2, clientX: 90, clientY: 90 },
  ]);
  p.up(6900);
  await wait(SOON);
  ok(row.taps === 1, "nor have two fingers");
}
{
  const p = aPage();
  const row = new Thing("button");
  const sheet = new Thing("dialog");
  p.down(row);
  p.at.over = sheet;
  p.up(900);
  await wait(SOON);
  ok(row.taps === 0, "a sheet came up under the finger: nothing below it is tapped");
  p.down(row, 2000);
  p.up(2900, { defaultPrevented: true });
  await wait(SOON);
  ok(row.taps === 0, "someone else has dealt with the finger: nor then");
  p.down(row, 4000);
  p.up(4900);
  row.isConnected = false;
  await wait(SOON);
  ok(row.taps === 0, "gone from the page meanwhile: nor then");
}
{
  const p = aPage();
  const field = new Thing("input", new Thing("label"));
  p.down(field);
  ok(!p.menu().defaultPrevented, "a text field held: the phone's own menu (粘贴) comes");
  p.up(900);
  await wait(SOON);
  ok(field.taps === 0 && field.inside!.taps === 0, "and nothing is tapped");
  const card = new Thing("a");
  p.down(card, 2000);
  ok(p.menu().defaultPrevented && p.drag().defaultPrevented, "a link held: the browser's menu for it stays away, it isn't dragged off, and the finger stays the page's");
  p.up(2900);
  await wait(SOON);
  ok(card.taps === 1, "and lifted, it is a tap");
  ok(!p.menu().defaultPrevented && !p.drag().defaultPrevented, "no finger down (a mouse): the browser's menu, and a link dragged, as anywhere");
}
{
  const p = aPage();
  const key = new Thing("button");
  const tick = new Thing("label", key);
  p.down(new Thing("input-switch", tick));
  p.up(800);
  await wait(SOON);
  ok(key.taps === 1 && tick.taps === 0, "the switch that ticks inside a button: the button is tapped, once");
  const line = new Thing("label");
  p.down(new Thing("span", line), 2000);
  p.up(2800);
  await wait(SOON);
  ok(line.taps === 1, "a label by itself is tapped too");
}
{
  const p = aPage();
  const [one, two] = [new Thing("button"), new Thing("button")];
  p.down(one);
  p.up(800);
  p.down(two, 850);
  ok(one.taps === 1, "another finger down before the browser's turn is over: the first press isn't lost");
  p.up(900);
  await wait(SOON);
  ok(two.taps === 0, "and the second is the browser's to tell");
  p.down(one, 3000);
  p.up(3900);
  p.off();
  await wait(SOON);
  ok(one.taps === 1, "两清 closed: nothing is tapped any more");
}

console.log(failed ? `\n${failed} FAILED` : "\nALL PASS");
process.exit(failed ? 1 : 0);
