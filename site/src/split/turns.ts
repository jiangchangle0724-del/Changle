/**
 * 两清's pages turn (the touch round, Steve 2026-12-12). A step deeper (a ledger opened from the
 * list) pushes the old page off toward the start and brings the new one in from the end, as a
 * phone's own apps do; a step back goes the other way; 记一笔 comes up from the bottom over the
 * ledger and goes back down. The bar stays where it is and its title changes in place.
 *
 * It's the browser's View Transitions (Chrome 111, Safari 18, Firefox 144; WeChat's browser on
 * Android has them, on an iPhone it's that phone's Safari): a picture of the old page and the live
 * new one, moved by CSS (split.css, `data-split-turn`). Where a browser has none, with less motion
 * asked for, or with the page out of sight, the change is simply made.
 *
 * Only for steps 两清 takes itself. The phone's own back (a button, an iPhone's swipe from the edge,
 * which has a slide of its own) is left as it is: two slides at once would flash.
 */
import { flushSync } from "react-dom";
import { reduced } from "../lib/motion";

/** Which way a turn goes: deeper, back, up over the page, back down. */
export type Way = "next" | "back" | "up" | "down";

type ViewTransition = { finished: Promise<void>; skipTransition: () => void };
type WithTransitions = Document & { startViewTransition?: (update: () => Promise<void> | void) => ViewTransition };

/** The most a turn waits for a page that comes later (the router's back): past that it goes on with what's there. */
const WAIT_MS = 600;

let arrived: (() => void) | null = null;

/**
 * A finger never waits on a turn (the touch round, 12-12). While a page turns, the browser gives every
 * tap to the page as a whole, so one on a button then did nothing. Now a finger coming down ends the
 * turn at once; and going back down (the page under it already where it stays, as it is seen), the tap
 * is that page's: on what is under the finger there, it presses it. The other ways the page coming in
 * was still on its way, so the tap only ends the turn.
 */
let turning: { way: Way; t: ViewTransition } | null = null;
let watching = false;
function interrupt(e: PointerEvent) {
  const now = turning;
  if (!now) return;
  turning = null;
  now.t.skipTransition();
  if (now.way !== "down") return;
  const [x, y] = [e.clientX, e.clientY];
  const pass = (c: MouseEvent) => {
    window.removeEventListener("click", pass, true);
    // (the tap's click comes to the page as a whole, as its finger came down on it: pressed for it, on
    // what is under it once the turn has gone, since until then every tap still goes to the whole page)
    if (c.target !== document.documentElement) return;
    c.preventDefault();
    c.stopPropagation();
    const press = () => {
      const under = document.elementFromPoint(x, y)?.closest<HTMLElement>("button, a[href], [role='button'], [role='tab']");
      if (under && !(under as HTMLButtonElement).disabled) under.click();
    };
    now.t.finished.then(press, press);
  };
  window.addEventListener("click", pass, true);
  window.setTimeout(() => window.removeEventListener("click", pass, true), 1000);
}

/** The new page is on the screen (SplitApp says so as the page changes, or as 两清 closes). */
export function arrive() {
  const done = arrived;
  arrived = null;
  done?.();
}

/**
 * Turns the page `way`, with `change` making the new one. `later`: the change only lands later
 * (going back through the browser's history): the turn waits until `arrive()` says it has.
 */
export function turn(way: Way, change: () => void, later = false) {
  const doc = document as WithTransitions;
  // (`popstate`: the phone's own back is what asked, through whatever it closed)
  if (!doc.startViewTransition || reduced() || document.visibilityState !== "visible" || window.event?.type === "popstate") {
    change();
    return;
  }
  const root = document.documentElement;
  root.dataset.splitTurn = way;
  const over = () => {
    if (root.dataset.splitTurn === way) delete root.dataset.splitTurn;
  };
  try {
    const t = doc.startViewTransition(() =>
      later
        ? new Promise<void>((done) => {
            const timer = window.setTimeout(() => {
              arrived = null;
              done();
            }, WAIT_MS);
            arrived = () => {
              window.clearTimeout(timer);
              done();
            };
            change();
          })
        : flushSync(change),
    );
    if (!watching) {
      watching = true;
      window.addEventListener("pointerdown", interrupt, true);
    }
    turning = { way, t };
    const ended = () => {
      if (turning?.t === t) turning = null;
      over();
    };
    t.finished.then(ended, ended);
    // (a turn the browser gives up on, say the page hidden halfway, says so on ready: nobody waits on
    // it, so it is caught here instead of showing as an error, 2026-12-20)
    t.ready.catch(() => {});
  } catch {
    over();
    change();
  }
}
