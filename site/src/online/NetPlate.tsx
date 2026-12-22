import { useEffect, useRef } from "react";
import { paintLines } from "../party/draw/ink";
import type { Neon } from "../party/draw/neon/neon";
import { INK_ERASER, type Stroke } from "../shared/protocol";
import { useRoom, type StrokeStore } from "./RoomContext";

/**
 * Someone else's drawing as it happens (你画我猜 online: every phone but the drawer's, and the big
 * screen). On the light board (`neon`) each batch of points that comes in flows out over the next few
 * pictures, so the line runs along as if the hand were here; without one it is drawn flat.
 * `still` while the board shows something else (the lights at the end of a round).
 */
export function NetPlate({ neon, still }: { neon: Neon | null; still?: boolean }) {
  const { strokes } = useRoom();
  const flat = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (still) return;
    if (neon) return mirror(neon, strokes);
    const c = flat.current;
    if (!c) return;
    let raf = 0;
    const paint = () => {
      raf = 0;
      const size = c.clientWidth;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      if (c.width !== Math.round(size * dpr)) c.width = c.height = Math.round(size * dpr);
      const ctx = c.getContext("2d");
      if (!ctx) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, size, size);
      paintLines(ctx, strokes.list, size);
    };
    const soon = () => {
      if (!raf) raf = requestAnimationFrame(paint);
    };
    paint();
    const ro = new ResizeObserver(paint);
    ro.observe(c);
    const off = strokes.subscribe(soon);
    return () => {
      off();
      ro.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [neon, strokes, still]);

  return neon ? null : (
    <div className="dg-pad" data-flat="" data-locked="">
      <canvas ref={flat} aria-hidden="true" />
    </div>
  );
}

/** Keep the light board showing what the table's strokes say. Returns how to stop. */
function mirror(neon: Neon, strokes: StrokeStore) {
  // the lines on the wall: which one, and how many of its numbers
  let up: { id: string; n: number }[] = [];
  let growing = false;
  let raf = 0;
  const all = () => {
    neon.set(strokes.list.map((s) => ({ c: s.c, w: s.w, p: s.p.slice() })));
    up = strokes.list.map((s) => ({ id: s.id, n: s.p.length }));
    growing = false;
  };
  const step = () => {
    raf = 0;
    const list = strokes.list;
    // a line taken back, the board wiped, everything sent again: put it up afresh
    if (up.length > list.length || up.some((u, i) => list[i].id !== u.id || list[i].p.length < u.n)) {
      all();
      return;
    }
    let more = false;
    for (let i = Math.max(0, up.length - 1); i < list.length; i++) {
      const s: Stroke = list[i];
      const last = i === list.length - 1;
      if (i === up.length) {
        if (growing) neon.finish();
        neon.begin(s.c, s.w, s.p[0], s.p[1]);
        up.push({ id: s.id, n: 2 });
        growing = true;
      }
      const u = up[i];
      const wait = s.p.length - u.n;
      if (wait > 0) {
        if (!growing) {
          // (more of a line that was already up whole: this phone came in the middle of it)
          all();
          return;
        }
        // the line being drawn flows; one that already has another after it is brought up at once
        const now = last && s.c !== INK_ERASER ? Math.max(2, Math.ceil((wait * 0.28) / 2) * 2) : wait;
        neon.extend(s.p.slice(u.n, u.n + now));
        u.n += now;
        more ||= u.n < s.p.length;
      }
    }
    if (more) raf = requestAnimationFrame(step);
  };
  all();
  const off = strokes.subscribe(() => {
    if (!raf) raf = requestAnimationFrame(step);
  });
  return () => {
    off();
    cancelAnimationFrame(raf);
  };
}
