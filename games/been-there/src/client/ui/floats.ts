// What the page floats over the table on a player's own screen, measured: the teams along the top
// (`data-hud="top"`), the bar at the bottom (`data-hud="bottom"`), and the card or the sheet that is up.
// The board's square and the middle of what's free come of it (ui/frame.ts). Measured as laid out, so
// what slides up into place counts from the start where it comes to rest; again when any of it, or the
// screen, changes its size.
import type { RefObject } from "preact";
import { useEffect, useLayoutEffect, useState } from "preact/hooks";
import { frameOf, freeOf, NONE, type Frame, type Free, type Insets } from "./frame";

/** A screen wider than it is tall (a phone held sideways, a tablet lying down, a laptop): what to do
 * stands on the right and what's ours on the left, the table between. Else they stack: the teams at the
 * top, what to do at the bottom. (Not a phone held upright with its keyboard up.) styles.css has the
 * same line. */
export const SIDE = "(min-aspect-ratio: 11/10) and (min-width: 560px)";

export function useSide(): boolean {
  const query = typeof matchMedia === "function" ? matchMedia(SIDE) : null;
  const [side, setSide] = useState(!!query?.matches);
  useEffect(() => {
    if (!query) return;
    const change = () => setSide(query.matches);
    change();
    query.addEventListener("change", change);
    return () => query.removeEventListener("change", change);
  }, []);
  return side;
}

/** Where an element is once it has come to rest (its transform, a slide still under way, not counted). */
function laid(el: HTMLElement): { left: number; top: number; right: number; bottom: number } {
  let x = 0;
  let y = 0;
  for (let p: HTMLElement | null = el; p; p = p.offsetParent as HTMLElement | null) {
    x += p.offsetLeft;
    y += p.offsetTop;
  }
  return { left: x, top: y, right: x + el.offsetWidth, bottom: y + el.offsetHeight };
}

const upNow = (covered: Covered) =>
  covered ? document.querySelector<HTMLElement>(covered === "play" ? ".game > .playwin" : ".sheet-bg:not([hidden]) > .sheet.half") : null;

/** What is up over the table: the card with a question, or a sheet (Mine, the trades, the log). */
export type Covered = "play" | "sheet" | null;

function measure(w: number, h: number, covered: Covered, side: boolean): { rest: Insets; now: Insets } {
  const rest: Insets = { ...NONE };
  for (const el of Array.from(document.querySelectorAll<HTMLElement>(".game > [data-hud]"))) {
    if (!el.offsetHeight) continue;
    const r = laid(el);
    if (el.dataset.hud === "top") rest.top = Math.max(rest.top, r.bottom);
    // (sideways, the bar stands in the corner, beside the round board)
    else if (!side) rest.bottom = Math.max(rest.bottom, h - r.top);
  }
  if (side) rest.bottom = 10;
  const now = { ...rest };
  // (the end of the game: its card is what's up, on the right where the screen is wider than tall)
  const up = upNow(covered) ?? (side ? document.querySelector<HTMLElement>(".game > .fin-card") : null);
  if (up?.offsetHeight) {
    const r = laid(up);
    if (!side) now.bottom = Math.max(0, h - r.top);
    else if (r.left + r.right > w) now.right = Math.max(0, w - r.left);
    else now.left = Math.max(0, r.right);
  }
  return { rest, now };
}

/** The board's square on this screen, and the part of the screen that's free now. */
export function useHud(wrap: RefObject<HTMLElement>, on: boolean, covered: Covered, side: boolean): { frame: Frame; free: Free } {
  const [seen, setSeen] = useState<{ frame: Frame; free: Free }>(() => {
    // (a guess, put right before anything is painted)
    const guess: Insets = { ...NONE, top: 100, bottom: side ? 10 : 84 };
    return { frame: frameOf(innerWidth, innerHeight, guess), free: freeOf(innerWidth, innerHeight, guess) };
  });
  useLayoutEffect(() => {
    const box = wrap.current;
    if (!box || !on) return;
    const look = () => {
      const w = box.clientWidth;
      const h = box.clientHeight;
      if (!w || !h) return;
      const { rest, now } = measure(w, h, covered, side);
      const next = { frame: frameOf(w, h, rest), free: freeOf(w, h, now) };
      setSeen((was) => (JSON.stringify(was) === JSON.stringify(next) ? was : next));
    };
    look();
    const ro = new ResizeObserver(look);
    ro.observe(box);
    for (const el of Array.from(document.querySelectorAll<HTMLElement>(".game > [data-hud]"))) ro.observe(el);
    const up = upNow(covered);
    if (up) ro.observe(up);
    return () => ro.disconnect();
  }, [on, covered, side]);
  return seen;
}
