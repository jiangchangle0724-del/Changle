// The flowers on their canvas (flower3d.ts draws them): the months in a row on their stems, and the one chosen risen out
// of it, large, in the middle. Everything moves on springs, so that a finger running along the months sends them up and
// down as it goes. It draws only while something moves, and not at all out of sight.
import { Flower, Garden, type Look, type View } from "./flower3d";

/** `tall`: how high it stands beside the tallest, 0 to 1. */
export type Plant = { look: Look; tall: number };
/** The seeds, where a group of petals could be. */
export const HEART = -1;
export type Stage = {
  /** What grows here, and which is the large one: up out of the ground the first time, from what it was into this after that. */
  plant: (plants: readonly Plant[], at: number) => void;
  choose: (at: number) => void;
  /** One group of the large one's petals (or `HEART`) comes forward, the rest pale. */
  focus: (group: number | null) => void;
  /** A picture of the large one alone, `w` by `h` pixels. */
  picture: (w: number, h: number, view?: Partial<View>) => ImageData;
  /** `keep`: the canvas goes on (its picture was lost, and is made again). */
  stop: (keep?: boolean) => void;
};
/** In the canvas's own pixels. `foot`: how far above its lower edge the stems stand; `head`: how wide a flower in the row
 *  is, and `reach` how high the tallest stands; `top`: the room above the large one; `side`: left and right of the row. */
export type Bed = { foot: number; head: number; reach: number; top: number; side: number };

/** How far a flower may lean with the pointer and the page (radians), and how long it sways after the last touch (ms). */
const LEAN = 0.2, REST = 5200;
/** A finger that moved less than this meant the petal under it. */
const TAP = 9;
const HIGH = 62 * Math.PI / 180, FAR = 6.5, WIDE = 24;
/** From a flower's heart to the tip of its widest petals, at its own size. */
const SPAN = 1.12;

type Spring = { now: number; pace: number; to: number; wait: number };
const spring = (now: number): Spring => ({ now, pace: 0, to: now, wait: 0 });
/** On by `dt`; whether it still moves. */
function on(s: Spring, dt: number, k: number, c: number): boolean {
  if (s.wait > 0) return (s.wait -= dt), true;
  const left = s.to - s.now;
  if (Math.abs(left) < 5e-4 && Math.abs(s.pace) < 5e-3) return (s.now = s.to), (s.pace = 0), false;
  s.pace += (left * k - s.pace * c) * dt;
  s.now += s.pace * dt;
  return true;
}
const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
const smooth = (t: number): number => { const x = Math.max(0, Math.min(1, t)); return x * x * (3 - 2 * x); };

/**
 * Puts them on the canvas; null where it cannot be drawn. `grown`: the person has seen it grow, and finds it open. `bed`:
 * the row the months stand in (without one there is the large one alone). `tapped` and `over`: the group of the petal
 * under a tap, or under a mouse; `HEART` for the seeds, null beside the flower. `failed`: it cannot be drawn after all.
 */
export function stage(canvas: HTMLCanvasElement, { grown: open, bed, tapped, over, failed }: { grown: boolean; bed: Bed | null; tapped: (group: number | null) => void; over: (group: number | null) => void; failed: () => void }): Stage | null {
  const garden = Garden.on(canvas, canvas.clientWidth > 460 ? 2048 : 1024);
  if (!garden) return null;
  // (asked for less motion, now or later: everything is where it is going, at once)
  const less = matchMedia("(prefers-reduced-motion: reduce)");
  type Slot = { flower: Flower; up: Spring; grown: Spring; tall: Spring };
  const slots: Slot[] = [], events = new AbortController(), heed = { signal: events.signal };
  garden.view = { high: 62, far: FAR, wide: WIDE, at: [0, 0, 0] };
  garden.middle = [0, 0, 0];

  let ready = false, shown = false, visible = false, frame = 0, last = 0, spin = 0, until = 0, live = true, at = 0;
  let waiting: { plants: readonly Plant[]; at: number } | null = null, w = 1, h = 1, per = 1;
  const aim = { x: 0, y: 0 }, lean = { x: 0, y: 0 };
  // (a phone that cannot keep up draws fewer points, and then only what the finger asks for)
  let fine = 1, calm = false, gap = 0, frames = 0;

  /** A point of the canvas (in its own pixels), so near the eye, in the world. */
  const there = (x: number, y: number, near: number): [number, number, number] => {
    const s = per * (FAR - near) / FAR, across = (x - w / 2) * s, up = (h / 2 - y) * s;
    return [across, up * Math.sin(HIGH) - near * Math.cos(HIGH), up * Math.cos(HIGH) + near * Math.sin(HIGH)];
  };
  const fit = (): void => {
    const box = canvas.getBoundingClientRect(), dense = Math.min(2, window.devicePixelRatio || 1) * fine;
    w = Math.max(1, box.width);
    h = Math.max(1, box.height);
    per = 2 * Math.tan(WIDE * Math.PI / 360) * FAR / h;
    const [across, down] = [Math.round(w * dense), Math.round(h * dense)];
    if (canvas.width !== across || canvas.height !== down) (canvas.width = across), (canvas.height = down);
    const back = there(w / 2, h / 2, -0.35);
    garden.reach = Math.hypot(w, h) / 2 * per + 0.25;
    garden.wall = {
      at: back, across: [w * per * 0.75, 0, 0], up: [0, Math.sin(HIGH) * h * per * 0.75, Math.cos(HIGH) * h * per * 0.75],
      // (from before it, high on the left: the shadow falls a little to the right and down)
      light: [-0.42, 0.5 * Math.sin(HIGH) - Math.cos(HIGH), 0.5 * Math.cos(HIGH) + Math.sin(HIGH)],
    };
  };
  /** Every flower to where it is now. */
  const place = (now: number): void => {
    const row = bed && slots.length > 1 ? bed : null, foot = row ? h - row.foot : h, wide = row ? (w - 2 * row.side) / slots.length : w;
    const small = row ? Math.min(row.head, wide * 1.04) : 0, room = (row ? foot - row.reach - small / 2 : h) - (row?.top ?? 0);
    const big = Math.min(room / 1.02, w * 0.74), middle = (row?.top ?? 0) + room / 2, sway = Math.max(0, Math.min(1, (until - now) / 2600));
    slots.forEach(({ flower, up, grown, tall }, i) => {
      const e = row ? up.now : 1, own = (row?.side ?? 0) + wide * (i + 0.5), low = foot - (row ? row.reach : 0) * tall.now * grown.now;
      const x = mix(own, w / 2, smooth(e)), y = mix(low, middle, e), near = 0.5 * e;
      const size = Math.exp(mix(Math.log(small || big), Math.log(big), e)) / 2 * per * (FAR - near) / FAR / SPAN;
      [flower.place.x, flower.place.y, flower.place.z] = there(x, y, near);
      flower.place.size = Math.max(1e-3, size * Math.min(1, grown.now * 1.4 + 0.001));
      const part = i + 1, breeze = 0.035 * sway;
      flower.place.leanX = lean.x * mix(0.5, 1, e) + Math.cos(now / 1750 + part) * breeze - 0.12 * (1 - smooth(e));
      flower.place.leanY = lean.y * mix(0.5, 1, e) + Math.sin(now / 1300 + part) * breeze;
      if (!row) return;
      const bend = (i % 2 ? 1 : -1) * Math.min(4, wide * 0.07), long = foot - y, thick = mix(0.95, 2.7, smooth(e));
      flower.stem = {
        by: there(mix(own + bend, own + (w / 2 - own) * 0.06, e), mix(foot - long * 0.5, middle + (foot - middle) * 0.6, e), -0.3),
        to: there(own, foot, -0.22), top: thick * per, foot: mix(1.2, 2.3, smooth(e)) * per,
        leaf: mix(Math.min(8, long * 0.2), 24, smooth(e)) * per * Math.min(1, grown.now),
      };
    });
  };
  const draw = (): void => { if (live && shown) place(performance.now()), garden.draw(); };
  const tick = (now: number): void => {
    frame = 0;
    if (!live) return;
    const past = now - last, dt = Math.min(0.034, Math.max(0.001, past / 1000));
    last = now;
    if (past < 400) gap = gap ? gap * 0.86 + past * 0.14 : past;
    if (++frames > 16 && gap > 42) {
      frames = 0;
      if (fine > 0.6) (fine *= 0.72), fit(); else calm = true;
    }
    let moving = until > now;
    for (const slot of slots) {
      for (const s of [slot.up, slot.grown, slot.tall]) if (on(s, dt, 88, 15.4)) moving = true;
      if (slot.flower.step(dt)) moving = true;
    }
    if (Math.abs(spin) > 0.004) (slots[at]!.flower.place.turn += spin * dt), (spin *= Math.exp(-2.4 * dt)), (moving = true);
    const ease = 1 - Math.exp(-5 * dt);
    lean.x += (aim.x - lean.x) * ease;
    lean.y += (aim.y - lean.y) * ease;
    if (Math.abs(aim.x - lean.x) + Math.abs(aim.y - lean.y) > 8e-4) moving = true;
    place(now);
    garden.draw();
    if (moving) wake();
  };
  const wake = (): void => {
    if (frame || !visible || !shown || document.hidden || !live) return;
    if (!last || performance.now() - last > 200) last = performance.now() - 16;
    frame = requestAnimationFrame(tick);
  };
  const stir = (): void => { until = calm || less.matches ? 0 : performance.now() + REST; wake(); };
  /** All of it where it is going, at once. */
  const settle = (): void => {
    for (const s of slots) {
      for (const it of [s.up, s.grown, s.tall]) (it.now = it.to), (it.pace = 0), (it.wait = 0);
      s.flower.settle();
    }
    until = spin = lean.x = lean.y = aim.x = aim.y = 0;
    draw();
  };

  // (what draws it may still be on its way: asked for again with each frame, without holding the page up)
  const begin = (): void => {
    if (!live) return;
    try {
      ready = garden.ready();
    } catch {
      live = false;
      return failed();
    }
    if (ready) grow(); else requestAnimationFrame(begin);
  };
  const grow = (): void => {
    if (!waiting || !visible) return;
    if (!ready) return begin();
    const { plants } = waiting, first = !shown;
    at = waiting.at;
    waiting = null;
    while (slots.length > plants.length) slots.pop();
    plants.forEach(({ look, tall }, i) => {
      let slot = slots[i];
      const fresh = !slot;
      if (!slot) slots.push(slot = { flower: new Flower(), up: spring(0), grown: spring(0), tall: spring(tall) });
      slot.tall.to = tall;
      slot.grown.to = 1;
      slot.up.to = i === at ? 1 : 0;
      if (fresh) {
        slot.flower.place.turn = i * 0.9;
        slot.grown.wait = first ? 0.045 * i : 0;
        slot.up.wait = first ? 0.12 : 0;
        if (first && open) (slot.grown.now = 1), (slot.up.now = slot.up.to), (slot.grown.wait = slot.up.wait = 0);
      }
      slot.flower.set(look, less.matches ? "still" : !fresh ? "turn" : first && open ? "wake" : "bloom");
    });
    garden.flowers.splice(0, garden.flowers.length, ...slots.map((s) => s.flower));
    shown = true;
    if (less.matches) settle(); else stir();
  };
  // grown when it is first seen, not behind the person's back
  const sight = new IntersectionObserver(([entry]) => {
    visible = !!entry?.isIntersecting;
    if (visible) fit(), grow(), wake();
  }, { threshold: 0.12 });
  sight.observe(canvas);
  const sized = new ResizeObserver(() => { fit(); draw(); });
  sized.observe(canvas);

  /** What of the large flower is under this point. */
  const under = (e: PointerEvent): number | null => {
    const slot = slots[at];
    if (!slot) return null;
    const box = canvas.getBoundingClientRect(), x = (e.clientX - box.left) / box.width, y = (e.clientY - box.top) / box.height, { flower } = slot;
    const heart = garden.onCanvas([flower.place.x, flower.place.y, flower.place.z]), span = flower.drawn / per / box.height;
    if (flower.grains && Math.hypot((x - heart.x) * box.width / box.height, (y - heart.y + 0.08 * span) / 0.85) < flower.heart * span * 1.05) return HEART;
    const i = garden.petalAt(flower, x, y, 0.22 * span);
    return i === null ? null : flower.groupOf(i);
  };
  // a finger turns it, about its stem; one that goes up or down scrolls the page as ever
  let held: { id: number; x: number; y: number; turned: number; at: number; moved: number } | null = null;
  canvas.addEventListener("pointerdown", (e) => {
    const slot = slots[at];
    if (!e.isPrimary || e.button !== 0 || !slot) return;
    held = { id: e.pointerId, x: e.clientX, y: e.clientY, turned: slot.flower.place.turn, at: e.timeStamp, moved: 0 };
    spin = 0;
  }, heed);
  canvas.addEventListener("pointermove", (e) => {
    if (e.pointerType === "mouse" && !held) {
      const box = canvas.getBoundingClientRect();
      if (!less.matches) (aim.y = ((e.clientX - box.left) / box.width - 0.5) * LEAN * 1.8), (aim.x = ((e.clientY - box.top) / box.height - 0.5) * LEAN), stir();
      over(under(e));
    }
    if (!held || held.id !== e.pointerId) return;
    const dx = e.clientX - held.x, { place } = slots[at]!.flower;
    held.moved = Math.max(held.moved, Math.hypot(dx, e.clientY - held.y));
    if (held.moved < TAP) return;
    if (!canvas.hasPointerCapture(e.pointerId)) canvas.setPointerCapture(e.pointerId);
    const to = held.turned + dx * 0.0085, dt = Math.max(1, e.timeStamp - held.at) / 1000;
    if (!less.matches) spin = spin * 0.6 + (to - place.turn) / dt * 0.4;
    held.at = e.timeStamp;
    place.turn = to;
    if (less.matches) draw(); else stir();
  }, heed);
  const release = (e: PointerEvent): void => {
    if (!held || held.id !== e.pointerId) return;
    if (e.timeStamp - held.at > 90) spin = 0;
    spin = Math.max(-9, Math.min(9, spin));
    if (held.moved < TAP && e.type === "pointerup") tapped(under(e));
    held = null;
    if (!less.matches) stir();
  };
  canvas.addEventListener("pointerup", release, heed);
  canvas.addEventListener("pointercancel", release, heed);
  canvas.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse") (aim.x = aim.y = 0), over(null), stir(); }, heed);
  // the page scrolling by, its face follows the reader's
  addEventListener("scroll", () => {
    if (!visible || less.matches) return;
    const box = canvas.getBoundingClientRect();
    aim.x = Math.max(-1, Math.min(1, ((box.top + box.height / 2) / innerHeight - 0.45) * 1.5)) * LEAN;
    wake();
  }, { passive: true, signal: events.signal });
  less.addEventListener?.("change", () => { if (less.matches && shown) settle(); }, heed);
  // (whoever is about to copy the canvas asks for it first: a browser clears what it has shown)
  canvas.addEventListener("redraw", draw, heed);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) wake(); }, heed);

  return {
    plant(plants, next) { waiting = { plants, at: next }; grow(); },
    choose(next) {
      if (waiting) return void (waiting.at = next);
      at = next;
      spin = 0;
      slots.forEach((s, i) => { s.up.to = i === at ? 1 : 0; if (i !== at) s.flower.focus(null); });
      if (less.matches) settle(); else stir();
    },
    focus(group) {
      slots[at]?.flower.focus(group);
      if (less.matches) settle(); else stir();
    },
    picture(across, down, other) {
      const kept = { view: garden.view, flowers: garden.flowers.splice(0), wall: garden.wall }, { flower } = slots[at]!, { stem } = flower, was = { ...flower.place };
      flower.stem = null;
      Object.assign(flower.place, { x: 0, y: 0, z: 0, size: 1, leanX: 0, leanY: 0 });
      garden.flowers.push(flower);
      garden.view = { ...kept.view, at: [0, 0, 0.1], ...other };
      garden.wall = null;
      const out = garden.still(across, down);
      Object.assign(garden, { view: kept.view, wall: kept.wall });
      Object.assign(flower, { stem });
      Object.assign(flower.place, was);
      garden.flowers.splice(0, 1, ...kept.flowers);
      return out;
    },
    stop(keep = false) {
      live = false;
      cancelAnimationFrame(frame);
      events.abort();
      sight.disconnect();
      sized.disconnect();
      if (!keep) garden.leave();
    },
  };
}
