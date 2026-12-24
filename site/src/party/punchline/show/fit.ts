import { useEffect, useLayoutEffect, useState, type RefObject } from "react";
import { nudge } from "./words";

/*
 * Giant type. An answer is a word or eighty characters, on a phone or across a TV: it is set at the
 * largest size its box takes, on one line when that costs little, and every screen works it out for
 * itself (each device has its own Chinese face).
 */

/**
 * The size type is tried at. A line of type grows with its size, so whether words fit `w` at 60px is the
 * same question as whether they fit `w * TRY / 60` at this one: only the box changes from try to try, and
 * the phone doesn't have to draw up the letters again for each (Chinese ones cost it the most).
 */
export const TRY = 50;

/**
 * Set `el`'s text at the largest size that fits `w` by `h` (between `min` and `max`), and give back the
 * block it makes. It stays on one line while that keeps at least `keep` of the size two would have.
 */
export function fit(el: HTMLElement, w: number, h: number, min: number, max: number, keep = 0.62) {
  const s = el.style;
  s.overflowWrap = "normal";
  // (evening the lines out changes how wide they are, never how many: that is left for the end)
  s.setProperty("text-wrap", "wrap");
  // one line, as large as the width allows
  s.width = "max-content";
  s.whiteSpace = "nowrap";
  s.fontSize = `${TRY}px`;
  const lineH = el.offsetHeight / TRY;
  const one = Math.min(max, (w / Math.max(1, el.offsetWidth)) * TRY, h / lineH);
  // or as many as it takes
  s.whiteSpace = "";
  let lo = min;
  let hi = Math.max(min, max);
  for (let i = 0; i < 9 && hi - lo > 0.5; i++) {
    const mid = (lo + hi) / 2;
    const k = mid / TRY;
    s.width = `${w / k}px`;
    // (its own height, not what is in it: the words may be on the move)
    if (el.offsetHeight * k <= h + 1 && el.scrollWidth * k <= w + 1) lo = mid;
    else hi = mid;
  }
  const oneLine = one >= lo * keep && one >= min;
  const size = Math.floor((oneLine ? one : lo) * 2) / 2;
  s.fontSize = `${size}px`;
  s.width = `${w}px`;
  // (a word longer than the whole width is cut rather than lost)
  s.overflowWrap = "anywhere";
  if (oneLine) {
    s.whiteSpace = "nowrap";
    s.width = "max-content";
  }
  s.removeProperty("text-wrap");
  // the ink's own width: what is left of the box is room to grow into
  const range = document.createRange();
  range.selectNodeContents(el);
  const k = el.getBoundingClientRect().width / Math.max(1, el.offsetWidth) || 1;
  const ink = Math.min(el.offsetWidth, range.getBoundingClientRect().width / k || el.offsetWidth);
  const block = { size, w: Math.max(1, ink), h: Math.max(1, el.offsetHeight) };
  level(el, size);
  return block;
}

/** The type of the line under an answer set at `size`: about a third of it, large enough to read across a table (or a room), and never as loud as the answer: under small type it is small too. */
export const underSize = (size: number, tv: boolean) => (tv ? Math.min(46, Math.max(27, size * 0.4)) : Math.min(21, Math.max(12, Math.min(14, size * 0.8), size * 0.4)));

/** ...and the air above it. */
export const underGap = (size: number, tv: boolean) => size * 0.1 + (tv ? 4 : 2);

/**
 * `fit` for an answer with what it says in the other language under it: that line gets its room first, and the
 * answer is as large as what is left. Both stand in the middle of the same spot: `up` and `down` are how far
 * each moves from it, `under` how much taller the two are than the answer alone, `gw` how wide the line is.
 */
export function fitBoth(el: HTMLElement, line: HTMLElement | null, w: number, h: number, min: number, max: number, keep: number, tv: boolean) {
  let a = fit(el, w, h, min, max, keep);
  if (!line) return { ...a, gw: 0, under: 0, up: 0, down: 0, type: 0 };
  let type = 0;
  let gap = 0;
  const room = () => {
    type = underSize(a.size, tv);
    gap = underGap(a.size, tv);
    line.style.fontSize = `${type}px`;
    line.style.maxWidth = `${w}px`;
    return line.offsetHeight + gap;
  };
  let under = room();
  if (a.h + under > h) {
    a = fit(el, w, Math.max(h - under, h * 0.5), min, max, keep);
    under = room();
  }
  return { ...a, gw: line.offsetWidth, under, up: under / 2, down: (a.h + gap) / 2, type };
}

/** Each line in the middle to the eye: one that ends in a full-width mark moves over by the half of it that is empty. */
function level(el: HTMLElement, size: number) {
  const bits = [...el.querySelectorAll<HTMLElement>(".pn-bit")];
  if (!bits.length) return;
  const tops = bits.map((b) => b.offsetTop);
  let from = 0;
  bits.forEach((_, i) => {
    if (i + 1 < bits.length && Math.abs(tops[i + 1] - tops[i]) < size * 0.6) return;
    const row = bits.slice(from, i + 1);
    const by = nudge(row.map((b) => b.textContent).join(""));
    const left = by ? `${by}em` : "";
    for (const b of row) if (b.style.left !== left) b.style.left = left;
    from = i + 1;
  });
}

/** The stage in its own px, and how much of it the bars above and below leave free. */
export type Box = { w: number; h: number; top: number; bottom: number; ready: boolean };

/** How far the curtain hangs below a phone's bar: what has to be read starts under its gold hem (sideways there is no room for one). */
export const hemOf = (box: Box) => (box.h > 460 ? 24 : 0);

/** The shared "phone" is a laptop or a tablet on its side: there is room for larger everything. */
export const roomy = (box: Box) => box.w > box.h * 1.15 && box.h > 520;

/** What lies over the stage on a phone: the top bar and the strips under it, and the buttons at the bottom. */
const ABOVE = ".ui-game-header, .topbar, .watch-strip, .sound-nudge";
const BELOW = ".game-foot, .react-dock, .pn-foot, .pn-edit, .pn-watching";

/**
 * Measure the stage. On a phone it fills the whole screen behind the game's bars, so what has to be
 * read stays between them, whatever they are just now (a strip more, a button less).
 */
export function useBox(root: RefObject<HTMLElement | null>, bars: boolean, deps: unknown[]): Box {
  const [box, setBox] = useState<Box>({ w: 0, h: 0, top: 0, bottom: 0, ready: false });
  useLayoutEffect(() => {
    const el = root.current;
    if (!el) return;
    const screen = bars ? el.closest(".screen") : null;
    const measure = () => {
      const w = el.offsetWidth;
      const h = el.offsetHeight;
      let top = 0;
      let bottom = h;
      const me = el.getBoundingClientRect();
      const k = me.height / Math.max(1, h) || 1;
      screen?.querySelectorAll<HTMLElement>(`${ABOVE}, ${BELOW}`).forEach((bar) => {
        const r = bar.getBoundingClientRect();
        if (!r.height) return;
        if (bar.matches(BELOW)) bottom = Math.min(bottom, (r.top - me.top) / k);
        else top = Math.max(top, (r.bottom - me.top) / k);
      });
      setBox((b) => (b.ready && Math.abs(b.w - w) < 1 && Math.abs(b.h - h) < 1 && Math.abs(b.top - top) < 1 && Math.abs(b.bottom - bottom) < 1 ? b : { w, h, top, bottom, ready: w > 0 }));
    };
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const seen = new ResizeObserver(measure);
    seen.observe(el);
    const watch = () => screen?.querySelectorAll(`${ABOVE}, ${BELOW}`).forEach((bar) => seen.observe(bar));
    watch();
    // (a bar that comes or goes: the host's button, a strip under the title)
    const kids = typeof MutationObserver === "undefined" || !screen ? null : new MutationObserver(() => (watch(), measure()));
    if (screen) for (const from of [screen, el.parentElement]) if (from) kids?.observe(from, { childList: true });
    window.addEventListener("resize", measure);
    return () => {
      seen.disconnect();
      kids?.disconnect();
      window.removeEventListener("resize", measure);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bars, ...deps]);
  // the Latin face arrives after the first picture: a new box (the same size), so whoever sets type by it does so again
  useEffect(() => {
    let on = true;
    void document.fonts?.ready.then(() => on && setBox((b) => ({ ...b })));
    return () => {
      on = false;
    };
  }, []);
  return box;
}
