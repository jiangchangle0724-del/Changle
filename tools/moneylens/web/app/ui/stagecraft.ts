// What the flowers' stages share (bloomstage.ts, yearstage.ts): a canvas and its garden, the canvas's own pixels turned
// into places in the world, springs, and a clock that only runs while something moves and can be seen.
import { Flower, Garden, type Look, type V3, type View } from "./flower3d";

const FAR = 6.5, WIDE = 24;
/** From a flower's heart to the tip of its widest petals, at its own size. */
const SPAN = 1.12;

/** The canvas last taken off a screen, and until when it is kept for the next (ms). */
let resting: { canvas: HTMLCanvasElement; until: ReturnType<typeof setTimeout> } | null = null;
const KEPT = 120_000;

/**
 * Puts a canvas in `host` and flowers on it (`start`; null where they cannot be drawn), until what comes back is called.
 * The canvas goes from screen to screen: to make one ready takes a phone a moment, and the home would stand there
 * without its flower every time the person came back to it. A phone that has taken the canvas's memory back, from a page
 * it had put away, says when it may be made again.
 */
export function onStage(host: HTMLElement, start: (canvas: HTMLCanvasElement) => { stop: (keep?: boolean) => void } | null): () => void {
  const canvas = resting?.canvas ?? document.createElement("canvas"), events = new AbortController(), heed = { signal: events.signal };
  clearTimeout(resting?.until);
  resting = null;
  host.append(canvas);
  let on = start(canvas);
  canvas.addEventListener("webglcontextlost", (e) => e.preventDefault(), heed);
  canvas.addEventListener("webglcontextrestored", () => { on?.stop(true); on = start(canvas); }, heed);
  return () => {
    events.abort();
    on?.stop(true);
    canvas.remove();
    if (resting) return Garden.leave(canvas);
    const mine = resting = { canvas, until: setTimeout(() => { resting = null; Garden.leave(canvas); }, KEPT) };
    canvas.addEventListener("webglcontextlost", () => { if (resting === mine) clearTimeout(mine.until), (resting = null); }, { once: true });
  };
}

export type Spring = { now: number; pace: number; to: number; wait: number };
export const spring = (now: number): Spring => ({ now, pace: 0, to: now, wait: 0 });
/** On by `dt` seconds; whether it still moves. */
export function on(s: Spring, dt: number, k: number, c: number): boolean {
  if (s.wait > 0) return (s.wait -= dt), true;
  const left = s.to - s.now;
  if (Math.abs(left) < 5e-4 && Math.abs(s.pace) < 5e-3) return (s.now = s.to), (s.pace = 0), false;
  s.pace += (left * k - s.pace * c) * dt;
  s.now += s.pace * dt;
  return true;
}
export const rest = (s: Spring): void => { s.now = s.to; s.pace = s.wait = 0; };
export const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
export const smooth = (t: number): number => { const x = Math.max(0, Math.min(1, t)); return x * x * (3 - 2 * x); };

export type Craft = {
  readonly garden: Garden;
  /** The canvas in its own pixels, and what one of them is in the world. */
  readonly size: { w: number; h: number; per: number };
  /** Asked for less motion, now or later. */
  readonly less: MediaQueryList;
  /** A phone that cannot keep up does only what the finger asks for. */
  calm: () => boolean;
  /** The stage's own time (ms): it stands still while nothing moves. */
  time: () => number;
  /** A point of the canvas (in its own pixels), so near the eye, in the world. */
  there: (x: number, y: number, near: number) => [number, number, number];
  /** How large a flower is that measures so many pixels across, so near the eye. */
  sized: (across: number, near: number) => number;
  /** Something moves: the clock runs until nothing does. */
  wake: () => void;
  draw: () => void;
  /** On a canvas that was ready before: begins now, without waiting to be told that it is in sight. */
  soon: () => void;
  /** A picture of one flower by itself, `across` by `down` pixels. Only once it has begun. */
  portrait: (look: Look, across: number, down: number, view: Partial<View>) => ImageData;
  /** `keep`: the canvas goes on (its picture was lost, and is made again). */
  stop: (keep?: boolean) => void;
};

/**
 * `high`: how high the eye stands over a flower's side, in degrees. `begin`: it can be drawn and is in sight for the
 * first time. `step`: on by `dt` seconds, whether anything still moves; `place`: everything to where it is now. `failed`:
 * it cannot be drawn after all. `whole`: it is the whole screen while it is there (a dialog that slides in is not
 * always told when it has come into sight). `behind`: how far behind them the wall is that their shadows fall on, in the
 * canvas's own pixels, for a canvas as long as a list. Null where the browser says so at once.
 */
export function craft(canvas: HTMLCanvasElement, high: number, { begin, step, place, failed, still, whole = false, behind }: { whole?: boolean; behind?: number; begin: () => void; step: (dt: number, now: number) => boolean; place: (now: number) => void; failed: () => void; /** everything to where it is going */ still: () => void }): Craft | null {
  const garden = Garden.on(canvas, canvas.clientWidth > 460 ? 2048 : 1024);
  if (!garden) return null;
  const less = matchMedia("(prefers-reduced-motion: reduce)"), tilt = high * Math.PI / 180, size = { w: 1, h: 1, per: 1 };
  garden.view = { high, far: FAR, wide: WIDE, at: [0, 0, 0] };
  garden.middle = [0, 0, 0];
  let live = true, begun = false, asked = false, visible = false, frame = 0, last = 0, time = 0, fresh = true;
  // (a phone that cannot keep up draws fewer points, and then only what the finger asks for. How long a picture takes it
  // is the middle one of its last five, so that one that was held up says nothing; and the first two are not counted,
  // while what draws them is still being made ready)
  let fine = 1, calm = false, gap = 0, frames = -2, sharp = false;
  const lately: number[] = [];

  const there = (x: number, y: number, near: number): [number, number, number] => {
    const s = size.per * (FAR - near) / FAR, across = (x - size.w / 2) * s, up = (size.h / 2 - y) * s;
    return [across, up * Math.sin(tilt) - near * Math.cos(tilt), up * Math.cos(tilt) + near * Math.sin(tilt)];
  };
  const fit = (): void => {
    const box = canvas.getBoundingClientRect(), dense = Math.min(2, window.devicePixelRatio || 1) * (sharp ? 1 : fine);
    size.w = Math.max(1, box.width);
    size.h = Math.max(1, box.height);
    size.per = 2 * Math.tan(WIDE * Math.PI / 360) * FAR / size.h;
    const across = Math.round(size.w * dense), down = Math.round(size.h * dense), { w, h, per } = size;
    if (canvas.width !== across || canvas.height !== down) (canvas.width = across), (canvas.height = down);
    garden.reach = Math.hypot(w, h) / 2 * per + 0.25;
    garden.coarse = 110 * per / 2 / SPAN;
    const side: V3 = [w * per * 0.75, 0, 0], up: V3 = [0, Math.sin(tilt) * h * per * 0.75, Math.cos(tilt) * h * per * 0.75];
    // (the light comes from before it, high on the left: the shadow falls a little to the right and down)
    garden.soft = behind === undefined ? 1 : behind * per / 0.35;
    garden.wall = { at: there(w / 2, h / 2, -0.35 * garden.soft), across: side, up, light: [-0.42, 0.5 * Math.sin(tilt) - Math.cos(tilt), 0.5 * Math.cos(tilt) + Math.sin(tilt)] };
  };
  const draw = (): void => { if (live && begun) place(time), garden.draw(); };
  const tick = (now: number): void => {
    frame = 0;
    if (!live) return;
    const past = fresh ? 16 : now - last;
    if (!fresh && frames >= 0) {
      if (lately.push(past) > 5) lately.shift();
      gap = [...lately].sort((a, b) => a - b)[lately.length >> 1]!;
    }
    const slow = gap > 120;
    fresh = false;
    last = now;
    if (sharp) (sharp = false), fit();
    if (++frames > (slow ? 3 : 16) && gap > 42) {
      frames = 0;
      if (slow || fine <= 0.6) calm = true;
      if (fine > 0.6) (fine *= slow ? 0.6 : 0.72), fit();
    }
    // (as far as the time that has passed, in small steps: where a picture takes long there are fewer of them, but it
    // is all over as soon as anywhere)
    let moving = false;
    for (let left = Math.min(300, Math.max(1, past)); left > 0; left -= 34) moving = step(Math.min(34, left) / 1000, time += Math.min(34, left));
    place(time);
    garden.draw();
    if (moving) return wake();
    fresh = true;
    canvas.removeAttribute("data-moving");
    // (at rest it is as sharp as the screen, unless that would hold the page up)
    if (fine < 1 && gap < 120) (sharp = true), fit(), draw();
  };
  const wake = (): void => {
    if (frame) return;
    if (!visible || !begun || document.hidden || !live) return canvas.removeAttribute("data-moving"), void (fresh = true);
    frame = requestAnimationFrame(tick);
    canvas.setAttribute("data-moving", "");
  };
  // (what draws it may still be on its way: asked for again with each frame, without holding the page up)
  const start = (): void => {
    if (!live) return;
    try {
      if (!garden.ready()) return void requestAnimationFrame(start);
    } catch {
      live = false;
      return failed();
    }
    begun = true;
    fit();
    begin();
    if (less.matches) still(), draw(); else wake();
  };
  const sight = new IntersectionObserver(([entry]) => {
    visible = !!entry?.isIntersecting;
    if (!visible) return;
    fit();
    if (!asked) (asked = true), start(); else wake();
  }, { threshold: 0.12 });
  if (whole) (visible = asked = true), requestAnimationFrame(start); else sight.observe(canvas);
  const sized = new ResizeObserver(() => { fit(); draw(); });
  sized.observe(canvas);
  const seen = (): void => { if (!document.hidden) wake(); }, calmed = (): void => { if (less.matches && begun) still(), draw(); };
  document.addEventListener("visibilitychange", seen);
  less.addEventListener?.("change", calmed);
  // (whoever is about to copy the canvas asks for it first: a browser clears what it has shown)
  canvas.addEventListener("redraw", draw);

  return {
    garden, size, less, there, wake, draw, calm: () => calm || less.matches, time: () => time,
    soon() {
      if (asked || !garden.used) return;
      visible = asked = true;
      start();
    },
    sized: (across, near) => Math.max(1e-3, across / 2 * size.per * (FAR - near) / FAR / SPAN),
    portrait(look, across, down, view) {
      const kept = { view: garden.view, wall: garden.wall }, flowers = garden.flowers.splice(0), one = new Flower();
      one.set(look, "still");
      garden.flowers.push(one);
      Object.assign(garden, { view: { ...kept.view, at: [0, 0, 0.1], ...view }, wall: null });
      const made = garden.still(across, down);
      Object.assign(garden, kept);
      garden.flowers.splice(0, 1, ...flowers);
      return made;
    },
    stop(keep = false) {
      live = false;
      cancelAnimationFrame(frame);
      sight.disconnect();
      sized.disconnect();
      document.removeEventListener("visibilitychange", seen);
      less.removeEventListener?.("change", calmed);
      canvas.removeEventListener("redraw", draw);
      canvas.removeAttribute("data-moving");
      if (!keep) garden.leave();
    },
  };
}
