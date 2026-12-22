// A card or a sheet that goes with the finger: pulled down by its head (or by what's in it, once that is
// scrolled to its top), it follows one to one; let go with a flick, or past two fifths of its height, it
// carries on down at the finger's own speed and is gone; let go sooner, it springs back up. Caught again
// while it's still moving, it goes on from where it is. The night behind it (`.sheet-bg`) lightens as it
// goes. Nothing is drawn again for it: one transform, written as the finger moves.
import type { RefObject } from "preact";
import { useEffect, useRef } from "preact/hooks";
import { reducedMotion } from "../motion";

/** A finger has to go this far (px) before it's a pull and not a tap. */
const SLOP = 6;
/** Let go at this speed (px a ms) downward, it goes however far it was. */
const FLICK = 0.55;

/** How far past its place a sheet comes when it's pushed up (px): less and less. */
const up = (d: number) => (d * 60 * 0.5) / (60 + 0.5 * d);

/** Where a sheet let go at `dy` px down (of its `h`) and moving at `v` px a ms goes: away, or back. */
export const goes = (dy: number, h: number, v: number): boolean => v > FLICK || (v > -0.2 && dy + v * 160 > h * 0.4);

export function useSheetDrag(ref: RefObject<HTMLElement>, close: () => void, on: boolean): void {
  const latest = useRef(close);
  latest.current = close;
  useEffect(() => {
    const el = ref.current;
    if (!el || !on) return;
    const back = el.closest<HTMLElement>(".sheet-bg");
    let run: Animation | null = null;
    let base = 0;
    let dy = 0;
    let v = 0;
    let from: { x: number; y: number; t: number } | null = null;
    let last = { y: 0, t: 0 };
    /** This touch is a pull; or it's something else's (a scroll, a slider, a tap). */
    let mode: "" | "pull" | "not" = "";
    let head = false;
    const put = (y: number) => {
      dy = y;
      el.style.transform = y ? `translate3d(0, ${y.toFixed(1)}px, 0)` : "";
      if (back) back.style.setProperty("--gone", String(Math.max(0, Math.min(1, y / Math.max(1, el.offsetHeight)))));
    };
    const start = (x: number, y: number, t: number, target: Element | null) => {
      mode = "";
      from = null;
      // (a button is pressed, a slider or a field used: not a handle)
      if (target?.closest("input, select, textarea, .no-pull")) return;
      head = !!target?.closest(".playwin-head, .sheet > header, .playwin-grip");
      from = { x, y, t };
      last = { y, t };
      v = 0;
    };
    const begin = () => {
      // (from where it's drawn now: it may still be on its way up, or back)
      base = new DOMMatrixReadOnly(getComputedStyle(el).transform).f || 0;
      run?.cancel();
      run = null;
      for (const a of el.getAnimations?.() ?? []) a.cancel();
      el.style.transition = "none";
      el.classList.add("pulled");
      mode = "pull";
    };
    const move = (x: number, y: number, t: number): boolean => {
      if (!from || mode === "not") return false;
      const mx = x - from.x;
      const my = y - from.y;
      if (!mode) {
        if (Math.hypot(mx, my) < SLOP) return false;
        // (what's in it scrolls first; down from its top, the whole of it comes along)
        const inner = el.classList.contains("sheet") ? el : el.querySelector<HTMLElement>(".playwin-body");
        const top = head || !inner || inner.scrollTop <= 0;
        if (!top || Math.abs(mx) > Math.abs(my) || (my < 0 && !head)) {
          mode = "not";
          return false;
        }
        begin();
        // (all but the little way that told a pull from a tap)
        from = { x, y: from.y + Math.sign(my) * SLOP, t };
        last = { y, t };
        put(Math.max(0, base + y - from.y));
        return true;
      }
      const d = base + my;
      put(d >= 0 ? d : -up(-d));
      const dt = Math.max(1, t - last.t);
      v = 0.7 * ((y - last.y) / dt) + 0.3 * v;
      last = { y, t };
      return true;
    };
    const end = (t: number) => {
      if (mode !== "pull") {
        from = null;
        return;
      }
      from = null;
      mode = "";
      if (t - last.t > 90) v = 0;
      const h = el.offsetHeight;
      const still = reducedMotion();
      if (goes(dy, h, v)) {
        const far = h + 60;
        const ms = still ? 1 : Math.max(110, Math.min(260, (far - dy) / Math.max(1.4, v)));
        run = el.animate([{ transform: `translate3d(0, ${dy}px, 0)` }, { transform: `translate3d(0, ${far}px, 0)` }], { duration: ms, easing: "cubic-bezier(0.3, 0.3, 0.6, 1)", fill: "forwards" });
        el.style.transform = `translate3d(0, ${far}px, 0)`;
        run.onfinish = () => {
          run?.cancel();
          run = null;
          latest.current();
          // (gone: its place is given back once the page has put it away)
          requestAnimationFrame(() =>
            requestAnimationFrame(() => {
              el.classList.remove("pulled");
              el.style.transform = "";
              el.style.transition = "";
              back?.style.removeProperty("--gone");
            }),
          );
        };
        return;
      }
      const at = dy;
      el.style.transform = "";
      el.classList.remove("pulled");
      back?.style.removeProperty("--gone");
      run = el.animate([{ transform: `translate3d(0, ${at}px, 0)` }, { transform: "none" }], { duration: still ? 1 : 340, easing: "cubic-bezier(0.22, 1.18, 0.36, 1)" });
      run.onfinish = () => {
        run = null;
        el.style.transition = "";
      };
      dy = 0;
    };
    const touch = (e: TouchEvent) => {
      if (e.touches.length !== 1) return end(e.timeStamp);
      const p = e.touches[0];
      start(p.clientX, p.clientY, e.timeStamp, e.target as Element);
    };
    const touched = (e: TouchEvent) => {
      const p = e.touches[0];
      if (e.touches.length === 1 && p && move(p.clientX, p.clientY, e.timeStamp) && e.cancelable) e.preventDefault();
    };
    const lifted = (e: TouchEvent) => end(e.timeStamp);
    // (a mouse has the head only)
    const down = (e: PointerEvent) => {
      const t = e.target as Element;
      if (e.pointerType !== "mouse" || e.button !== 0 || t.closest("button") || !t.closest(".playwin-head, .sheet > header")) return;
      start(e.clientX, e.clientY, e.timeStamp, t);
      const go = (m: PointerEvent) => void move(m.clientX, m.clientY, m.timeStamp);
      const done = (m: PointerEvent) => {
        removeEventListener("pointermove", go);
        removeEventListener("pointerup", done);
        removeEventListener("pointercancel", done);
        end(m.timeStamp);
      };
      addEventListener("pointermove", go);
      addEventListener("pointerup", done);
      addEventListener("pointercancel", done);
    };
    el.addEventListener("touchstart", touch, { passive: true });
    el.addEventListener("touchmove", touched, { passive: false });
    el.addEventListener("touchend", lifted);
    el.addEventListener("touchcancel", lifted);
    el.addEventListener("pointerdown", down);
    return () => {
      run?.cancel();
      el.classList.remove("pulled");
      el.style.transform = "";
      el.style.transition = "";
      el.removeEventListener("touchstart", touch);
      el.removeEventListener("touchmove", touched);
      el.removeEventListener("touchend", lifted);
      el.removeEventListener("touchcancel", lifted);
      el.removeEventListener("pointerdown", down);
    };
  }, [on]);
}
