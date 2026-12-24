import { forwardRef, useEffect, useImperativeHandle, useRef } from "react";
import { INK_ERASER } from "../shared/protocol";
import { reduced } from "../lib/motion";
import { haptic } from "../lib/sfx";
import { eraserWidth, paintLines } from "../party/draw/ink";
import type { Neon } from "../party/draw/neon/neon";
import { snapShape } from "../party/draw/neon/snap";
import type { Ink } from "../party/draw/Replay";
import { drawSound } from "../party/draw/sound";

export type Tool = { color: string; width: number; erasing: boolean };

export type DrawingPlateHandle = {
  /** the drawing's lines, as they are */
  ink: () => Ink[];
  /** ...with the one still under the finger */
  all: () => Ink[];
  /** a new round: the board is empty, and nothing can be taken back */
  reset: () => void;
  undo: () => void;
  /** the bin: everything off, until undo brings it back */
  wipe: () => void;
  /** the finger is lifted for it: whatever is being drawn stays as far as it got */
  lift: () => void;
  /** put these lines up (this phone came back to a drawing it had begun) */
  load: (lines: readonly Ink[]) => void;
};

/**
 * Where the drawing goes besides this screen (online: to everyone at the table). It is told what
 * happens as it happens, line by line.
 */
export type Wire = {
  begin: (ink: Ink) => void;
  more: (p: number[]) => void;
  end: () => void;
  /** the last so many lines are taken back */
  back: (n: number) => void;
  wipe: () => void;
  /** these lines go up at once (a wipe undone, a line that became a true shape) */
  put: (lines: readonly Ink[]) => void;
};

/** nearer than this to the last point is no news (board widths) */
const NEAR = 0.0022;
/** held this long at the end of a line, it becomes the shape it was meant to be */
const HOLD_MS = 460;
/**
 * Counted in so many short beats, not in one go: a phone that stops for half a second says where the finger
 * went only afterwards, and a line in full swing would have turned into a shape.
 */
const BEATS = 8;

type Stroke = {
  id: number;
  kind: string;
  at: number;
  /** the board on the screen while the finger is down */
  box: DOMRect;
  p: number[];
  tool: Tool;
  long: number;
  /** where the finger stood when the hold began (css px) */
  held: [number, number];
  /** the shape it turned into (or is turning into, for a sixth of a second) */
  goal: number[] | null;
  /** off the edge of the board: the line ended there, and a new one starts when it comes back */
  out: boolean;
};

/**
 * The square you draw on (你画我猜). It is only the touching: the picture is the light board's (`neon`,
 * party/draw/neon), or flat on a canvas of its own where there is no light board.
 *
 * One finger draws; a palm or a second finger doesn't spoil the line. Two fingers tapped together take
 * the last line back. A line held still at its end becomes a true shape. While a pen draws, a hand on the glass doesn't.
 */
export const DrawingPlate = forwardRef<DrawingPlateHandle, { neon: Neon | null; tool: Tool; disabled?: boolean; label: string; wire?: Wire; onChange?: (now: { empty: boolean; canUndo: boolean }) => void }>(function DrawingPlate(
  { neon, tool, disabled, label, wire, onChange },
  ref,
) {
  const surface = useRef<HTMLDivElement>(null);
  const flat = useRef<HTMLCanvasElement>(null);
  const lines = useRef<Ink[]>([]);
  const past = useRef<Ink[][]>([]);
  const now = useRef<Stroke | null>(null);
  const live = useRef({ neon, tool, disabled, onChange, wire });
  live.current = { neon, tool, disabled, onChange, wire };

  const paint = () => {
    const c = flat.current;
    if (!c) return;
    const size = c.clientWidth;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    if (c.width !== Math.round(size * dpr)) c.width = c.height = Math.round(size * dpr);
    const ctx = c.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, size, size);
    const s = now.current;
    paintLines(ctx, s && s.p.length ? [...lines.current, asInk(s)] : lines.current, size);
  };
  const tell = () => live.current.onChange?.({ empty: lines.current.length === 0, canUndo: past.current.length > 0 });
  const show = () => {
    if (live.current.neon) live.current.neon.set(lines.current);
    else paint();
  };
  const remember = () => {
    past.current.push(lines.current);
    if (past.current.length > 200) past.current.shift();
  };

  const finish = () => {
    const s = now.current;
    now.current = null;
    if (!s || !s.p.length) return;
    lines.current = [...lines.current, asInk(s)];
    live.current.neon?.finish();
    live.current.wire?.end();
    // (the table saw the line as it was drawn: the shape takes its place)
    if (s.goal) {
      live.current.wire?.back(1);
      live.current.wire?.put([asInk(s)]);
    }
    if (!live.current.neon) paint();
    tell();
  };

  const undo = () => {
    if (!past.current.length) return;
    finish();
    const was = lines.current;
    lines.current = past.current.pop() ?? [];
    const w = live.current.wire;
    if (w) {
      if (was.length >= lines.current.length) w.back(was.length - lines.current.length);
      else w.put(lines.current.slice(was.length));
    }
    show();
    drawSound.off();
    haptic(8);
    tell();
  };

  useImperativeHandle(ref, () => ({
    ink: () => lines.current,
    all: () => (now.current?.p.length ? [...lines.current, asInk(now.current)] : lines.current),
    reset: () => {
      now.current = null;
      past.current = [];
      lines.current = [];
      show();
      tell();
    },
    undo,
    wipe: () => {
      finish();
      if (!lines.current.length) return;
      remember();
      lines.current = [];
      show();
      live.current.wire?.wipe();
      drawSound.wipe();
      haptic(14);
      tell();
    },
    lift: finish,
    load: (some) => {
      now.current = null;
      const all = some.map((l) => ({ c: l.c, w: l.w, p: [...l.p] }));
      lines.current = all;
      // (each of them can still be taken back)
      past.current = all.map((_, i) => all.slice(0, i));
      show();
      tell();
    },
  }));

  // the light board arrived, or the board is drawn flat: put up what there is
  useEffect(() => {
    if (neon) neon.set(lines.current);
    else paint();
    if (neon || !flat.current) return;
    const ro = new ResizeObserver(paint);
    ro.observe(flat.current);
    return () => ro.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [neon]);

  // locked in the middle of a line (time's up): the line stays as far as it got
  useEffect(() => {
    if (disabled) finish();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [disabled]);

  useEffect(() => {
    const el = surface.current;
    if (!el) return;
    let hold = 0;
    let morph = 0;
    let penAt = -1e9; // a pen drew here just now: a hand resting on the glass is no line
    let two: { at: number; ids: Set<number>; from: Map<number, [number, number]>; still: boolean } | null = null;

    const at = (s: Stroke, x: number, y: number): [number, number] => [(x - s.box.left) / s.box.width, (y - s.box.top) / s.box.height];
    const inside = (x: number, y: number) => x >= 0 && y >= 0 && x <= 1 && y <= 1;
    const edge = (n: number) => Math.round(Math.max(0, Math.min(1, n)) * 1e4) / 1e4;

    const start = (s: Stroke, x: number, y: number) => {
      s.p = [edge(x), edge(y)];
      s.long = 0;
      s.out = false;
      const n = live.current.neon;
      const i = asInk(s);
      if (n) n.begin(i.c, i.w, s.p[0], s.p[1]);
      else paint();
      live.current.wire?.begin({ ...i, p: [...i.p] });
      if (!s.tool.erasing) drawSound.pen(s.tool.color, y, true);
    };

    const add = (s: Stroke, raw: [number, number][]) => {
      const fresh: number[] = [];
      for (const [cx, cy] of raw) {
        const [x, y] = at(s, cx, cy);
        if (s.out) {
          if (!inside(x, y)) continue;
          // back on the board: a new line, in the same breath (one undo takes both)
          start(s, x, y);
          continue;
        }
        const ex = edge(x);
        const ey = edge(y);
        const n = s.p.length;
        const step = Math.hypot(ex - s.p[n - 2], ey - s.p[n - 1]);
        if (step >= NEAR) {
          s.p.push(ex, ey);
          s.long += step;
          fresh.push(ex, ey);
        }
        if (!inside(x, y)) {
          if (fresh.length) {
            live.current.wire?.more([...fresh]);
            live.current.neon?.extend(fresh.splice(0));
          }
          const i = asInk(s);
          lines.current = [...lines.current, i];
          live.current.neon?.finish();
          live.current.wire?.end();
          s.p = [];
          s.out = true;
        }
      }
      if (fresh.length) {
        live.current.neon?.extend(fresh);
        live.current.wire?.more(fresh);
        if (!s.tool.erasing) drawSound.pen(s.tool.color, fresh[fresh.length - 1]);
      }
      if (!live.current.neon) paint();
    };

    /** Held still: a line becomes the shape it was meant to be, in a sixth of a second. */
    const snap = () => {
      const s = now.current;
      if (!s || s.goal || s.out || s.tool.erasing || s.long < 0.09) return;
      const shape = snapShape(s.p);
      if (!shape) return;
      const goal = shape.p.map((v) => Math.round(v * 1e4) / 1e4);
      s.goal = goal;
      haptic(12);
      drawSound.snap();
      const was = resample(s.p, 72);
      const will = resample(goal, 72);
      const t0 = performance.now();
      const step = () => {
        if (now.current !== s) return;
        const f = reduced() ? 1 : Math.min(1, (performance.now() - t0) / 170);
        const e = 1 - (1 - f) ** 3;
        s.p = f < 1 ? was.map((v, i) => v + (will[i] - v) * e) : goal;
        const n = live.current.neon;
        if (n) n.reshape(s.p);
        else paint();
        if (f < 1) morph = requestAnimationFrame(step);
        else if (n && !reduced())
          for (let i = 0; i < 10; i++) {
            const k = Math.floor((i / 10) * (s.p.length / 2)) * 2;
            n.spark({ x: s.p[k], y: s.p[k + 1], vx: (Math.random() - 0.5) * 90, vy: -30 - Math.random() * 70, life: 0.45, size: 1, color: s.tool.color, board: true });
          }
      };
      step();
    };
    /** A shape that is still being turned into: it's there. */
    const settle = (s: Stroke) => {
      if (!s.goal || s.p === s.goal) return;
      cancelAnimationFrame(morph);
      s.p = s.goal;
      live.current.neon?.reshape(s.p);
    };
    const holdOn = (s: Stroke, x: number, y: number) => {
      s.held = [x, y];
      window.clearTimeout(hold);
      if (s.tool.erasing || s.goal) return;
      let beats = 0;
      const beat = () => {
        if (++beats === BEATS) snap();
        else hold = window.setTimeout(beat, HOLD_MS / BEATS);
      };
      hold = window.setTimeout(beat, HOLD_MS / BEATS);
    };

    const down = (e: PointerEvent) => {
      const { disabled: locked, tool: t } = live.current;
      if (locked || (e.pointerType === "mouse" && e.button !== 0)) return;
      if (e.pointerType === "pen") penAt = performance.now();
      else if (e.pointerType === "touch" && (now.current?.kind === "pen" || performance.now() - penAt < 1500)) return;
      const s = now.current;
      if (s) {
        // a second finger. Put down together with the first, the two of them may be a tap: undo
        if (e.pointerType === "touch" && performance.now() - s.at < 180 && s.long < 0.03) {
          window.clearTimeout(hold);
          now.current = null;
          lines.current = past.current.pop() ?? lines.current;
          live.current.neon?.cancel();
          live.current.wire?.end();
          live.current.wire?.back(1);
          if (!live.current.neon) paint();
          two = { at: performance.now(), ids: new Set([s.id, e.pointerId]), from: new Map([[s.id, s.held], [e.pointerId, [e.clientX, e.clientY]]]), still: true };
        }
        return;
      }
      if (two) return;
      try {
        el.setPointerCapture(e.pointerId);
      } catch {
        /* the finger is already up again */
      }
      const box = el.getBoundingClientRect();
      const next: Stroke = { id: e.pointerId, kind: e.pointerType, at: performance.now(), box, p: [], tool: { ...t }, long: 0, held: [e.clientX, e.clientY], goal: null, out: false };
      remember();
      now.current = next;
      start(next, ...at(next, e.clientX, e.clientY));
      holdOn(next, e.clientX, e.clientY);
      tell();
    };

    const move = (e: PointerEvent) => {
      if (two) {
        const from = two.from.get(e.pointerId);
        if (from && Math.hypot(e.clientX - from[0], e.clientY - from[1]) > 14) two.still = false;
        return;
      }
      const s = now.current;
      if (e.pointerType === "pen") penAt = performance.now();
      if (!s || e.pointerId !== s.id) return;
      if (s.goal) {
        // it stood still in the middle of a line (to think, at a corner), that became a shape, and now it goes
        // on: the shape stays, and the next line starts where it ends, or under the finger
        if (Math.hypot(e.clientX - s.held[0], e.clientY - s.held[1]) < 11) return;
        settle(s);
        const [hx, hy] = at(s, ...s.held);
        const [ex, ey] = s.goal.slice(-2);
        finish();
        const next: Stroke = { ...s, at: performance.now(), p: [], long: 0, goal: null, out: false };
        remember();
        now.current = next;
        start(next, ...(Math.hypot(ex - hx, ey - hy) < 0.07 ? ([ex, ey] as [number, number]) : ([hx, hy] as [number, number])));
        add(next, [[e.clientX, e.clientY]]);
        holdOn(next, e.clientX, e.clientY);
        tell();
        return;
      }
      // a phone that batches its touches hands over the ones in between too: a quick curve stays round
      const all = e.getCoalescedEvents?.() ?? [];
      add(s, (all.length ? all : [e]).map((q) => [q.clientX, q.clientY]));
      if (Math.hypot(e.clientX - s.held[0], e.clientY - s.held[1]) > 5) holdOn(s, e.clientX, e.clientY);
    };

    const up = (e: PointerEvent) => {
      if (two?.ids.has(e.pointerId)) {
        two.ids.delete(e.pointerId);
        if (!two.ids.size) {
          const tapped = two.still && performance.now() - two.at < 400;
          two = null;
          if (tapped) undo();
        }
        return;
      }
      const s = now.current;
      if (!s || e.pointerId !== s.id) return;
      window.clearTimeout(hold);
      // (lifted while it was still turning into the shape: it gets there)
      settle(s);
      finish();
    };

    // no magnifying glass, no page moving under the finger, no made-up mouse clicks after it
    const keep = (e: TouchEvent) => {
      if (e.cancelable) e.preventDefault();
    };
    el.addEventListener("pointerdown", down);
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
    // (the system took the finger away, a call or a notification: what was drawn stays)
    el.addEventListener("pointercancel", up);
    el.addEventListener("touchstart", keep, { passive: false });
    el.addEventListener("touchmove", keep, { passive: false });
    return () => {
      window.clearTimeout(hold);
      cancelAnimationFrame(morph);
      el.removeEventListener("pointerdown", down);
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
      el.removeEventListener("pointercancel", up);
      el.removeEventListener("touchstart", keep);
      el.removeEventListener("touchmove", keep);
    };
    // everything it needs is read from refs as it happens
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div ref={surface} className="dg-pad" data-flat={neon ? undefined : ""} data-locked={disabled ? "" : undefined} role="img" aria-label={label}>
      {!neon && <canvas ref={flat} aria-hidden="true" />}
    </div>
  );
});

const asInk = (s: Stroke): Ink => ({ c: s.tool.erasing ? INK_ERASER : s.tool.color, w: s.tool.erasing ? eraserWidth(s.tool.width) : s.tool.width, p: s.p });

/** The same line as `n` points, evenly spaced (x, y, x, y…). */
function resample(p: readonly number[], n: number): number[] {
  const at = [0];
  for (let i = 2; i < p.length; i += 2) at.push(at[at.length - 1] + Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]));
  const whole = at[at.length - 1];
  const out: number[] = [];
  let k = 1;
  for (let i = 0; i < n; i++) {
    const d = (whole * i) / (n - 1);
    while (k < at.length - 1 && at[k] < d) k++;
    const f = at.length > 1 ? (d - at[k - 1]) / Math.max(1e-9, at[k] - at[k - 1]) : 0;
    const j = at.length > 1 ? k : 0;
    const h = Math.max(0, j - 1);
    out.push(p[2 * h] + (p[2 * j] - p[2 * h]) * f, p[2 * h + 1] + (p[2 * j + 1] - p[2 * h + 1]) * f);
  }
  return out;
}
