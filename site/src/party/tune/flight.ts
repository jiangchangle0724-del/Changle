/**
 * A record goes from its sleeve to the player: the screens change underneath in one step, and what was
 * on the old one flies to its place on the new (measured before, played after: nothing is laid out
 * twice while it moves). Without motion it is simply there.
 */
import { useLayoutEffect, type RefObject } from "react";
import { reduced } from "../../lib/motion";

export type Box = { x: number; y: number; w: number; h: number };
/** where the player and the record were on the shelf's screen */
export type From = { deck: Box | null; disc: Box | null };
export const boxOf = (el: Element | null | undefined): Box | null => {
  if (!el) return null;
  const r = el.getBoundingClientRect();
  return r.width ? { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height } : null;
};

/** Off the shelf: where the player and the record are, for the flight, and the crate left to go its way. */
export function leaveShelf(refs: { crate: RefObject<HTMLElement | null>; disc: RefObject<HTMLElement | null>; deck: RefObject<HTMLElement | null> }): From {
  const d = boxOf(refs.disc.current);
  // (the sleeve's record is drawn 1.28 times its box, as the player's fills its own)
  const from = { deck: boxOf(refs.deck.current), disc: d && { ...d, w: d.w * 1.28, h: d.h * 1.28 } };
  leaveBehind(refs.crate.current);
  return from;
}

/** how long the record is in the air, ms */
export const FLIGHT = 760;

/** The shelf on its way out: a picture of it, over the new screen, going up and away. */
function leaveBehind(el: HTMLElement | null) {
  if (!el || reduced() || typeof el.animate !== "function") return;
  const r = el.getBoundingClientRect();
  const c = el.cloneNode(true) as HTMLElement;
  c.setAttribute("aria-hidden", "true");
  c.inert = true;
  Object.assign(c.style, { position: "fixed", left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px`, margin: "0", zIndex: "4", pointerEvents: "none" });
  document.body.appendChild(c);
  // (a copy doesn't keep how far its row was scrolled)
  const from = el.querySelectorAll<HTMLElement>(".crate-row");
  c.querySelectorAll<HTMLElement>(".crate-row").forEach((row, i) => (row.scrollLeft = from[i].scrollLeft));
  c.querySelectorAll<HTMLElement>(".sl-disc").forEach((d) => (d.style.visibility = "hidden"));
  const a = c.animate(
    [
      { transform: "none", opacity: 1 },
      { transform: "translateY(-46px) scale(0.94)", opacity: 0 },
    ],
    { duration: 340, easing: "cubic-bezier(0.4, 0, 1, 1)", fill: "forwards" },
  );
  const gone = () => c.remove();
  a.onfinish = gone;
  a.oncancel = gone;
}

/** a CSS cubic-bezier, worked out here so the two parts of the flight stay in step */
function bezier(x1: number, y1: number, x2: number, y2: number) {
  const at = (a: number, b: number, t: number) => ((1 - 3 * b + 3 * a) * t + (3 * b - 6 * a)) * t * t + 3 * a * t;
  return (x: number) => {
    let lo = 0;
    let hi = 1;
    for (let i = 0; i < 18; i++) {
      const m = (lo + hi) / 2;
      if (at(x1, x2, m) < x) lo = m;
      else hi = m;
    }
    return at(y1, y2, (lo + hi) / 2);
  };
}
const GLIDE = bezier(0.3, 0.7, 0.2, 1);
const SWOOP = bezier(0.5, 0.05, 0.3, 1);
const FRAMES = 26;

export function useFlight(from: From | null, deck: RefObject<HTMLElement | null>, disc: RefObject<HTMLElement | null>) {
  useLayoutEffect(() => {
    const d = deck.current;
    const r = disc.current;
    const to = boxOf(d);
    if (!from || !d || !r || !to || reduced() || typeof d.animate !== "function") return;
    const a = from.deck ?? to;
    const src = from.disc;
    const player: Keyframe[] = [];
    const record: Keyframe[] = [];
    for (let i = 0; i <= FRAMES; i++) {
      const p = i / FRAMES;
      // the player glides up to where it plays, and gives a little as the record lands
      const e = GLIDE(p);
      const cx = a.x + (to.x - a.x) * e;
      const cy = a.y + (to.y - a.y) * e;
      const land = p > 0.86 ? Math.sin(((p - 0.86) / 0.14) * Math.PI) * 0.014 : 0;
      const s = (a.w + (to.w - a.w) * e) / to.w - land;
      player.push({ transform: `translate(${(cx - to.x).toFixed(2)}px, ${(cy - to.y).toFixed(2)}px) scale(${s.toFixed(4)})` });
      if (!src) continue;
      // the record slides out to the right, and comes round and down onto it: a curve on the screen,
      // then seen from inside the player, which is moving too
      const t = SWOOP(p);
      const q = 1 - t;
      const x = q * q * q * src.x + 3 * q * q * t * (src.x + src.w * 0.52) + 3 * q * t * t * (to.x + to.w * 0.34) + t * t * t * to.x;
      const y = q * q * q * src.y + 3 * q * q * t * (src.y - src.w * 0.1) + 3 * q * t * t * (to.y - to.w * 0.2) + t * t * t * to.y;
      const lift = Math.sin(Math.min(1, p * 1.06) * Math.PI) * 0.1;
      const w = (src.w + (to.w - src.w) * t) * (1 + lift);
      const deg = -18 * Math.sin(p * Math.PI);
      record.push({ transform: `translate(${((x - cx) / s).toFixed(2)}px, ${((y - cy) / s).toFixed(2)}px) rotate(${deg.toFixed(2)}deg) scale(${(w / (to.w * s)).toFixed(4)})` });
    }
    const all = [d.animate(player, { duration: FLIGHT, easing: "linear" })];
    if (src) all.push(r.animate(record, { duration: FLIGHT, easing: "linear" }));
    return () => all.forEach((x) => x.cancel());
    // only as it arrives
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}
