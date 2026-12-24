/*
 * A press that lasts still counts. In an app a button answers when the finger lifts, however long it was down. A
 * phone's browser takes a long press for something else and drops it, so whoever presses slowly presses for nothing.
 * Measured on both (tools/split/scripts/phones, 2026-12-24): Android's Chrome tells a button nothing from 0.6 seconds
 * on, and opens a menu of its own over a link; an iPhone's Safari begins to drag a link away after 0.67, and gives up
 * on a button somewhere between 1.2 and 2.5. So while 两清 is open, a finger that came down on a link or a button,
 * stayed where it was and lifts there is a tap.
 *
 * What a held finger already means something to is left alone: a text field (the phone's loupe, its 粘贴), and whatever
 * goes along with the finger (a row, the little world, an amount in the picture), because that finger has moved.
 */

/** From here on a phone may take it for a long press (Android from half a second, or from less if its owner chose so). */
const LONG = 380;
/** The browser's own tap comes right behind the finger: this long after it, none is coming. */
const WAIT = 120;
/** Further than this, it was on its way somewhere. */
const STILL = 10;

const PRESSED = "a[href], button";
/** (after those: the unseen switch that ticks on an iPhone is a label inside a button) */
const AROUND = "label, summary";
const TYPED = "input:not([type=checkbox], [type=radio], [type=file]), textarea, select, [contenteditable]";

export function heldCounts(win: Window = window) {
  /** the finger that is down: on what, where, since when */
  let down: { el: HTMLElement; id: number; x: number; y: number; at: number } | null = null;
  /** lifted after long enough, with no tap from the browser yet */
  let due: { el: HTMLElement; timer: number } | null = null;
  /** tapped in the browser's place: should its own come after all, that is the same press */
  let given: HTMLElement | null = null;

  const give = () => {
    if (!due) return;
    const { el, timer } = due;
    win.clearTimeout(timer);
    due = null;
    if (!el.isConnected) return;
    given = el;
    el.click();
  };
  const start = (e: TouchEvent) => {
    give();
    given = null;
    down = null;
    const on = e.target as Element | null;
    if (e.touches.length !== 1 || !on?.closest || on.closest(TYPED)) return;
    const el = on.closest<HTMLElement>(PRESSED) ?? on.closest<HTMLElement>(AROUND);
    const { identifier: id, clientX: x, clientY: y } = e.touches[0];
    if (el) down = { el, id, x, y, at: e.timeStamp };
  };
  const move = (e: TouchEvent) => {
    const t = down && [...e.touches].find((t) => t.identifier === down!.id);
    if (!t || Math.hypot(t.clientX - down!.x, t.clientY - down!.y) > STILL) down = null;
  };
  const end = (e: TouchEvent) => {
    const d = down;
    const t = e.changedTouches[0];
    down = null;
    // (whoever turned the finger's lifting down has done with it what there was to do)
    if (!d || t.identifier !== d.id || e.defaultPrevented || e.timeStamp - d.at < LONG) return;
    // (still over it: a sheet may have come up under the finger meanwhile)
    if (!d.el.contains(win.document.elementFromPoint(t.clientX, t.clientY))) return;
    due = { el: d.el, timer: win.setTimeout(give, WAIT) };
  };
  const cancel = () => {
    down = null;
  };
  const tapped = (e: MouseEvent) => {
    if (!e.isTrusted) return;
    if (due) {
      win.clearTimeout(due.timer);
      due = null;
    } else if (given?.contains(e.target as Node)) {
      given = null;
      e.preventDefault();
      e.stopImmediatePropagation();
    }
  };
  // (what a phone does with a link meanwhile takes the finger away from the page: Android's menu for it, and dragging it
  // off, on an iPhone. An iPhone's own menu is off all over the site: global.css)
  const theirs = (e: Event) => {
    if (down && e.cancelable) e.preventDefault();
  };

  const first = { capture: true, passive: true } as const;
  win.addEventListener("touchstart", start, first);
  win.addEventListener("touchmove", move, first);
  win.addEventListener("touchend", end, { passive: true });
  win.addEventListener("touchcancel", cancel, first);
  win.addEventListener("click", tapped, true);
  win.addEventListener("contextmenu", theirs, true);
  win.addEventListener("dragstart", theirs, true);
  return () => {
    if (due) win.clearTimeout(due.timer);
    win.removeEventListener("touchstart", start, first);
    win.removeEventListener("touchmove", move, first);
    win.removeEventListener("touchend", end);
    win.removeEventListener("touchcancel", cancel, first);
    win.removeEventListener("click", tapped, true);
    win.removeEventListener("contextmenu", theirs, true);
    win.removeEventListener("dragstart", theirs, true);
  };
}
