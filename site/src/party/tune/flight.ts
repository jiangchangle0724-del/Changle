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

/** how long the record is in the air, ms */
export const FLIGHT = 640;

/** The shelf on its way out: a picture of it, over the new screen, going up and away. */
export function leaveBehind(el: HTMLElement | null) {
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

export function useFlight(from: From | null, deck: RefObject<HTMLElement | null>, disc: RefObject<HTMLElement | null>) {
  useLayoutEffect(() => {
    const d = deck.current;
    const r = disc.current;
    const to = boxOf(d);
    if (!from || !d || !r || !to || reduced() || typeof d.animate !== "function") return;
    // the player moves up to where it plays
    const s = from.deck ? from.deck.w / to.w : 1;
    const dx = from.deck ? from.deck.x - to.x : 0;
    const dy = from.deck ? from.deck.y - to.y : 0;
    const glide = "cubic-bezier(0.22, 0.9, 0.28, 1)";
    const all = [d.animate([{ transform: `translate(${dx}px, ${dy}px) scale(${s})` }, { transform: "none" }], { duration: FLIGHT, easing: glide })];
    if (from.disc) {
      // the record is drawn inside the player: where it starts, seen from there
      const u = { x: (from.disc.x - to.x - dx) / s, y: (from.disc.y - to.y - dy) / s, k: from.disc.w / (to.w * s) };
      all.push(
        r.animate(
          [
            { transform: `translate(${u.x}px, ${u.y}px) scale(${u.k})`, easing: "cubic-bezier(0.3, 0, 0.5, 1)" },
            { transform: `translate(${u.x + 26}px, ${u.y - 30}px) scale(${u.k * 1.08})`, offset: 0.26, easing: "cubic-bezier(0.5, 0, 0.3, 1)" },
            { transform: "translate(0, -3%) scale(1.05)", offset: 0.84, easing: "cubic-bezier(0.4, 0, 1, 1)" },
            { transform: "none" },
          ],
          { duration: FLIGHT, easing: "linear" },
        ),
      );
    }
    return () => all.forEach((a) => a.cancel());
    // only as it arrives
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}
