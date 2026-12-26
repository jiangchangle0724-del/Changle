// The home's flowers on their canvas (flower3d.ts draws them): the months in a row on their stems, and the one chosen
// risen out of it, large, in the middle. Everything moves on springs, so that a finger running along the months sends
// them up and down as it goes.
import { Flower, type Look, type View } from "./flower3d";
import { craft, mix, on, rest, smooth, spring, type Spring } from "./stagecraft";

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

/**
 * Puts them on the canvas; null where it cannot be drawn. `grown`: the person has seen it grow, and finds it open. `bed`:
 * the row the months stand in (without one there is the large one alone). `tapped` and `over`: the group of the petal
 * under a tap, or under a mouse; `HEART` for the seeds, null beside the flower. `failed`: it cannot be drawn after all.
 */
export function stage(canvas: HTMLCanvasElement, { grown: open, bed, tapped, over, failed }: { grown: boolean; bed: Bed | null; tapped: (group: number | null) => void; over: (group: number | null) => void; failed: () => void }): Stage | null {
  type Slot = { flower: Flower; up: Spring; grown: Spring; tall: Spring };
  const slots: Slot[] = [], events = new AbortController(), heed = { signal: events.signal };
  let ready = false, shown = false, spin = 0, until = 0, at = 0, waiting: { plants: readonly Plant[]; at: number } | null = null;
  const aim = { x: 0, y: 0 }, lean = { x: 0, y: 0 };

  /** Every flower to where it is now. */
  const place = (now: number): void => {
    const { w, h, per } = it.size, row = bed && slots.length > 1 ? bed : null, foot = row ? h - row.foot : h, wide = row ? (w - 2 * row.side) / slots.length : w;
    const small = row ? Math.min(row.head, wide * 1.04) : 0, room = (row ? foot - row.reach - small / 2 : h) - (row?.top ?? 0);
    const big = Math.min(room / 1.02, w * 0.74), middle = (row?.top ?? 0) + room / 2, sway = Math.max(0, Math.min(1, (until - now) / 2600));
    slots.forEach(({ flower, up, grown, tall }, i) => {
      const e = row ? up.now : 1, own = (row?.side ?? 0) + wide * (i + 0.5), low = foot - (row ? row.reach : 0) * tall.now * grown.now;
      const x = mix(own, w / 2, smooth(e)), y = mix(low, middle, e), near = 0.5 * e;
      [flower.place.x, flower.place.y, flower.place.z] = it.there(x, y, near);
      flower.place.size = it.sized(Math.exp(mix(Math.log(small || big), Math.log(big), e)), near) * Math.min(1, grown.now * 1.4 + 0.001);
      const part = i + 1, breeze = 0.035 * sway;
      flower.place.leanX = lean.x * mix(0.5, 1, e) + Math.cos(now / 1750 + part) * breeze - 0.12 * (1 - smooth(e));
      flower.place.leanY = lean.y * mix(0.5, 1, e) + Math.sin(now / 1300 + part) * breeze;
      if (!row) return;
      const bend = (i % 2 ? 1 : -1) * Math.min(4, wide * 0.07), long = foot - y, thick = mix(0.95, 2.7, smooth(e));
      flower.stem = {
        by: it.there(mix(own + bend, own + (w / 2 - own) * 0.06, e), mix(foot - long * 0.5, middle + (foot - middle) * 0.6, e), -0.3),
        to: it.there(own, foot, -0.22), top: thick * per, foot: mix(1.2, 2.3, smooth(e)) * per,
        leaf: mix(Math.min(8, long * 0.2), 24, smooth(e)) * per * Math.min(1, grown.now),
      };
    });
  };
  const step = (dt: number, now: number): boolean => {
    let moving = until > now;
    for (const slot of slots) {
      for (const s of [slot.up, slot.grown, slot.tall]) if (on(s, dt, 88, 15.4)) moving = true;
      if (slot.flower.step(dt)) moving = true;
    }
    if (Math.abs(spin) > 0.004) (slots[at]!.flower.place.turn += spin * dt), (spin *= Math.exp(-2.4 * dt)), (moving = true);
    const ease = 1 - Math.exp(-5 * dt);
    lean.x += (aim.x - lean.x) * ease;
    lean.y += (aim.y - lean.y) * ease;
    return moving || Math.abs(aim.x - lean.x) + Math.abs(aim.y - lean.y) > 8e-4;
  };
  /** All of it where it is going, at once. */
  const still = (): void => {
    for (const s of slots) [s.up, s.grown, s.tall].forEach(rest), s.flower.settle();
    until = spin = lean.x = lean.y = aim.x = aim.y = 0;
  };
  const stir = (): void => {
    if (it.less.matches) return still(), it.draw();
    until = it.calm() ? 0 : performance.now() + REST;
    it.wake();
  };
  const grow = (): void => {
    if (!waiting || !ready) return;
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
        if (first && open) rest(slot.grown), rest(slot.up);
      }
      slot.flower.set(look, it.less.matches ? "still" : !fresh ? "turn" : first && open ? "wake" : "bloom");
    });
    it.garden.flowers.splice(0, it.garden.flowers.length, ...slots.map((s) => s.flower));
    shown = true;
    stir();
  };
  const made = craft(canvas, 62, { begin: () => { ready = true; grow(); }, step, place, failed, still });
  if (!made) return null;
  const it = made;

  /** What of the large flower is under this point. */
  const under = (e: PointerEvent): number | null => {
    const slot = slots[at];
    if (!slot) return null;
    const box = canvas.getBoundingClientRect(), x = (e.clientX - box.left) / box.width, y = (e.clientY - box.top) / box.height, { flower } = slot;
    const heart = it.garden.onCanvas([flower.place.x, flower.place.y, flower.place.z]), span = flower.drawn / it.size.per / box.height;
    if (flower.grains && Math.hypot((x - heart.x) * box.width / box.height, (y - heart.y + 0.08 * span) / 0.85) < flower.heart * span * 1.05) return HEART;
    const i = it.garden.petalAt(flower, x, y, 0.22 * span);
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
      if (!it.less.matches) (aim.y = ((e.clientX - box.left) / box.width - 0.5) * LEAN * 1.8), (aim.x = ((e.clientY - box.top) / box.height - 0.5) * LEAN), stir();
      over(under(e));
    }
    if (!held || held.id !== e.pointerId) return;
    const dx = e.clientX - held.x, { place } = slots[at]!.flower;
    held.moved = Math.max(held.moved, Math.hypot(dx, e.clientY - held.y));
    if (held.moved < TAP) return;
    if (!canvas.hasPointerCapture(e.pointerId)) canvas.setPointerCapture(e.pointerId);
    const to = held.turned + dx * 0.0085, dt = Math.max(1, e.timeStamp - held.at) / 1000;
    if (!it.less.matches) spin = spin * 0.6 + (to - place.turn) / dt * 0.4;
    held.at = e.timeStamp;
    place.turn = to;
    stir();
  }, heed);
  const release = (e: PointerEvent): void => {
    if (!held || held.id !== e.pointerId) return;
    if (e.timeStamp - held.at > 90) spin = 0;
    spin = Math.max(-9, Math.min(9, spin));
    if (held.moved < TAP && e.type === "pointerup") tapped(under(e));
    held = null;
    stir();
  };
  canvas.addEventListener("pointerup", release, heed);
  canvas.addEventListener("pointercancel", release, heed);
  canvas.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse") (aim.x = aim.y = 0), over(null), stir(); }, heed);
  // the page scrolling by, its face follows the reader's
  addEventListener("scroll", () => {
    if (!shown || it.less.matches) return;
    const box = canvas.getBoundingClientRect();
    aim.x = Math.max(-1, Math.min(1, ((box.top + box.height / 2) / innerHeight - 0.45) * 1.5)) * LEAN;
    it.wake();
  }, { passive: true, signal: events.signal });

  return {
    plant(plants, next) { waiting = { plants, at: next }; grow(); },
    choose(next) {
      if (waiting) return void (waiting.at = next);
      at = next;
      spin = 0;
      slots.forEach((s, i) => { s.up.to = i === at ? 1 : 0; if (i !== at) s.flower.focus(null); });
      stir();
    },
    focus(group) { slots[at]?.flower.focus(group); if (shown) stir(); },
    picture(across, down, other) {
      const { garden } = it, kept = { view: garden.view, flowers: garden.flowers.splice(0), wall: garden.wall }, { flower } = slots[at]!, { stem } = flower, was = { ...flower.place };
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
    stop(keep) { events.abort(); it.stop(keep); },
  };
}
