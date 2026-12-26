// The flower on its canvas: when it opens, turns under a finger, leans to the light and rests (flower3d.ts draws it).
// It draws only while something moves, and not at all out of sight.
import { Flower, Garden, type Look, type View } from "./flower3d";

export type Stage = {
  /** What it is to be: out of a bud the first time, from what it was into this after that. */
  show: (look: Look) => void;
  focus: (group: number | null) => void;
  /** Small pictures of other flowers, `size` pixels square, each as it is when open. */
  stills: (looks: readonly Look[], size: number) => ImageData[];
  /** One larger picture, of what is shown: `w` by `h` pixels. */
  picture: (w: number, h: number, view?: Partial<View>) => ImageData;
  /** Draws once now, for whoever is about to copy the canvas. */
  draw: () => void;
  stop: () => void;
};

/** How far the flower may lean with the finger, the pointer and the page (radians). */
const LEAN = 0.2;
/** How long it sways on after the last touch (ms). */
const REST = 5200;
/** A finger that moved less than this meant the petal under it. */
const TAP = 9;

/**
 * Puts a flower on the canvas; null where it cannot be drawn. `still`: the person asked for less motion. `tapped`: the
 * group of the petal under the finger, or null beside the flower. `aside`: how far from the middle it stands, as a part
 * of the canvas's height.
 */
export function stage(canvas: HTMLCanvasElement, { still, tapped, aside = 0, view }: { still: boolean; tapped: (group: number | null) => void; aside?: number; view?: Partial<View> }): Stage | null {
  const garden = Garden.on(canvas);
  if (!garden) return null;
  const flower = new Flower(), { place } = flower, events = new AbortController(), on = { signal: events.signal };
  garden.flowers.push(flower);
  Object.assign(garden.view, { high: 56, far: 6.5, wide: 24, at: [0, -0.04, 0.12] }, view);
  // (its shadow falls on the card behind it)
  const high = garden.view.high * Math.PI / 180, back = 0.85;
  garden.reach = 2.1;
  garden.wall = { at: [0, Math.cos(high) * back, -Math.sin(high) * back], across: [3, 0, 0], up: [0, Math.sin(high) * 2.6, Math.cos(high) * 2.6] };

  let shown = false, visible = false, frame = 0, last = 0, spin = 0, until = 0, live = true;
  const aim = { x: 0, y: 0 };
  let pending: Look | null = null;

  const fit = (): void => {
    const box = canvas.getBoundingClientRect(), dense = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.max(1, Math.round(box.width * dense)), h = Math.max(1, Math.round(box.height * dense));
    if (canvas.width !== w || canvas.height !== h) (canvas.width = w), (canvas.height = h);
    // (aside: the eye moves the other way)
    const half = Math.tan((garden.view.wide ?? 24) * Math.PI / 360) * garden.view.far;
    garden.view = { ...garden.view, at: [-aside * 2 * half, garden.view.at[1], garden.view.at[2]] };
  };
  const draw = (): void => { if (live && shown) garden.draw(); };
  const tick = (now: number): void => {
    frame = 0;
    if (!live) return;
    const dt = Math.min(0.034, Math.max(0.001, (now - last) / 1000));
    last = now;
    let moving = flower.step(dt);
    if (Math.abs(spin) > 0.004) { place.turn += spin * dt; spin *= Math.exp(-2.4 * dt); moving = true; }
    // (a flower in no wind at all is a thing of plastic: it sways a little for a while, and less and less)
    const sway = still ? 0 : Math.max(0, Math.min(1, (until - now) / 2600));
    const x = aim.x + Math.sin(now / 1300) * 0.03 * sway, y = aim.y + Math.cos(now / 1750) * 0.04 * sway, ease = 1 - Math.exp(-5 * dt);
    place.leanX += (x - place.leanX) * ease;
    place.leanY += (y - place.leanY) * ease;
    if (sway > 0 || Math.abs(x - place.leanX) + Math.abs(y - place.leanY) > 8e-4) moving = true;
    garden.draw();
    if (moving) wake();
  };
  const wake = (): void => {
    if (frame || !visible || !shown || document.hidden || !live) return;
    if (!last || performance.now() - last > 200) last = performance.now() - 16;
    frame = requestAnimationFrame(tick);
  };
  const stir = (): void => { until = performance.now() + REST; wake(); };

  // opened when it is first seen, not behind the person's back
  const open = (): void => {
    if (!pending) return;
    flower.set(pending, still ? "still" : shown ? "turn" : "bloom");
    pending = null;
    shown = true;
    stir();
  };
  const sight = new IntersectionObserver(([entry]) => {
    visible = !!entry?.isIntersecting;
    if (visible) fit(), open(), wake();
  }, { threshold: 0.12 });
  sight.observe(canvas);
  const sized = new ResizeObserver(() => { fit(); draw(); });
  sized.observe(canvas);

  // a finger turns it, about its stem; one that goes up or down scrolls the page as ever
  let held: { id: number; x: number; y: number; turned: number; at: number; moved: number } | null = null;
  canvas.addEventListener("pointerdown", (e) => {
    if (!e.isPrimary || e.button !== 0) return;
    held = { id: e.pointerId, x: e.clientX, y: e.clientY, turned: place.turn, at: e.timeStamp, moved: 0 };
    spin = 0;
  }, on);
  canvas.addEventListener("pointermove", (e) => {
    const box = canvas.getBoundingClientRect();
    if (e.pointerType === "mouse" && !held && !still) {
      aim.y = ((e.clientX - box.left) / box.width - 0.5 - aside * box.height / box.width) * LEAN * 1.6;
      aim.x = ((e.clientY - box.top) / box.height - 0.5) * LEAN;
      stir();
    }
    if (!held || held.id !== e.pointerId) return;
    const dx = e.clientX - held.x;
    held.moved = Math.max(held.moved, Math.hypot(dx, e.clientY - held.y));
    if (held.moved < TAP) return;
    if (!canvas.hasPointerCapture(e.pointerId)) canvas.setPointerCapture(e.pointerId);
    const to = held.turned + dx * 0.0085, dt = Math.max(1, e.timeStamp - held.at) / 1000;
    if (!still) spin = spin * 0.6 + (to - place.turn) / dt * 0.4;
    held.at = e.timeStamp;
    place.turn = to;
    stir();
  }, on);
  const let_ = (e: PointerEvent): void => {
    if (!held || held.id !== e.pointerId) return;
    const tap = held.moved < TAP && e.type === "pointerup";
    if (e.timeStamp - held.at > 90) spin = 0;
    spin = Math.max(-9, Math.min(9, spin));
    held = null;
    if (tap) {
      const box = canvas.getBoundingClientRect(), i = garden.petalAt(flower, (e.clientX - box.left) / box.width, (e.clientY - box.top) / box.height, 0.13);
      tapped(i === null ? null : flower.groupOf(i));
    }
    stir();
  };
  canvas.addEventListener("pointerup", let_, on);
  canvas.addEventListener("pointercancel", let_, on);
  canvas.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse") aim.x = aim.y = 0, stir(); }, on);
  // the page scrolling by, its face follows the reader's
  if (!still) addEventListener("scroll", () => {
    if (!visible) return;
    const box = canvas.getBoundingClientRect();
    aim.x = Math.max(-1, Math.min(1, ((box.top + box.height / 2) / innerHeight - 0.45) * 1.5)) * LEAN;
    wake();
  }, { passive: true, signal: events.signal });
  document.addEventListener("visibilitychange", () => { if (!document.hidden) wake(); }, on);

  return {
    show(look) { pending = look; if (visible || still) fit(), (visible = true), open(); if (still) draw(); },
    focus(group) { flower.focus(group); if (still) { for (let i = 0; i < 90; i++) flower.step(1 / 30); draw(); } else stir(); },
    stills(looks, size) {
      const kept = { flowers: garden.flowers.splice(0), view: garden.view, wall: garden.wall, reach: garden.reach };
      const one = new Flower();
      garden.flowers.push(one);
      garden.view = { high: 64, far: 6.2, wide: 24, at: [0, 0.02, 0.1] };
      garden.wall = null;
      garden.reach = 1.45;
      const out = looks.map((look) => { one.set({ ...look, most: undefined }, "still"); return garden.still(size, size); });
      garden.flowers.splice(0, 1, ...kept.flowers);
      Object.assign(garden, { view: kept.view, wall: kept.wall, reach: kept.reach });
      return out;
    },
    picture(w, h, other) {
      const kept = garden.view;
      garden.view = { ...kept, ...other };
      const out = garden.still(w, h);
      garden.view = kept;
      return out;
    },
    draw,
    stop() {
      live = false;
      cancelAnimationFrame(frame);
      events.abort();
      sight.disconnect();
      sized.disconnect();
      garden.leave();
    },
  };
}
