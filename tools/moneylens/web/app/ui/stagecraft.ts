// What the flowers' stages share (bloomstage.ts, yearstage.ts): a canvas and its garden, the canvas's own pixels turned
// into places in the world, springs, and a clock that only runs while something moves and can be seen.
import { Flower, Garden, type Look, type V3, type View } from "./flower3d";

const FAR = 6.5, WIDE = 24;
/** The most points a canvas is drawn with (a computer's whole screen has twice as many). */
const MOST = 5e6;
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
/**
 * How sharp a picture may be while it moves, and whether it may move by itself. What counts is how long the device takes
 * over a picture, the quickest of the last few, and not how long goes by between two: that is as often another
 * program's doing, or the browser's own to save the battery, and then a coarser one comes no sooner. (On Steve's
 * computer, 30 December 2026: 3 ms a picture, 30 ms between two and now and then 140; it was drawn at half its size.)
 */
export class Able {
  /** How fine: 1 is as fine as the screen. */
  fine = 1;
  /** It does only what the finger asks for. */
  calm = false;
  /** What a picture takes (ms), as last found out. */
  took = 0;
  private lately: number[] = [];
  /** One more, that took so long: whether it can go on as it is, has to be drawn coarser, or more have to be timed first. */
  told(ms: number): "more" | "well" | "coarser" {
    this.lately.push(ms);
    const least = Math.min(...this.lately), slow = least > 120;
    if (this.lately.length < (slow ? 3 : 5)) return "more";
    this.lately = [];
    this.took = least;
    if (least <= 36) return "well";
    if (slow || this.fine <= 0.6) this.calm = true;
    if (this.fine <= 0.6) return "well";
    this.fine *= slow ? 0.6 : 0.72;
    return "coarser";
  }
}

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
  // (one that cannot keep up draws fewer points, and then only what the finger asks for: five pictures are timed as soon
  // as it moves, and five more each second. `sharp`: at rest, and as fine as the screen whatever it can do)
  const able = new Able();
  let sharp = false, timing = false, again = 0;

  const there = (x: number, y: number, near: number): [number, number, number] => {
    const s = size.per * (FAR - near) / FAR, across = (x - size.w / 2) * s, up = (size.h / 2 - y) * s;
    return [across, up * Math.sin(tilt) - near * Math.cos(tilt), up * Math.cos(tilt) + near * Math.sin(tilt)];
  };
  const fit = (): void => {
    const box = canvas.getBoundingClientRect();
    size.w = Math.max(1, box.width);
    size.h = Math.max(1, box.height);
    // (a whole large screen would take hundreds of megabytes: no more than so many points)
    const dense = Math.min(2, window.devicePixelRatio || 1, Math.sqrt(MOST / size.w / size.h)) * (sharp ? 1 : able.fine);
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
    const past = fresh ? 16 : now - last, began = performance.now();
    fresh = false;
    last = now;
    if (sharp) (sharp = false), fit();
    // (as far as the time that has passed, in small steps: where a picture takes long there are fewer of them, but it
    // is all over as soon as anywhere)
    let moving = false;
    for (let left = Math.min(300, Math.max(1, past)); left > 0; left -= 34) moving = step(Math.min(34, left) / 1000, time += Math.min(34, left));
    place(time);
    garden.draw();
    if (!timing && began >= again) clock(began);
    if (moving) return wake();
    fresh = true;
    canvas.removeAttribute("data-moving");
    // (at rest it is as sharp as the screen, unless that would hold the page up)
    if (able.fine < 1 && able.took < 120) (sharp = true), fit(), draw();
  };
  /** Times the picture begun then, and draws the next ones coarser if it has to. */
  const clock = (began: number): void => {
    const { fine } = able;
    timing = true;
    garden.timed(began, (took) => {
      timing = false;
      // (what was timed was as fine as the ones to come)
      if (!live || sharp || fine !== able.fine) return;
      const so = able.told(took);
      if (so === "well") again = performance.now() + 1000;
      if (so !== "coarser") return;
      if (frame) fit(), draw(); else sharp = true;
    });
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
    if (less.matches) return still(), draw();
    // (the first picture can take a computer many times as long as the next ones, while the last of what draws them is
    // made: it stands until it has been drawn, and only then does anything begin to move)
    draw();
    canvas.setAttribute("data-moving", "");
    garden.timed(0, wake);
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
    garden, size, less, there, wake, draw, calm: () => able.calm || less.matches, time: () => time,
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
