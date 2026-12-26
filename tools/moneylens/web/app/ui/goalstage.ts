// The goals' plants (Goals.tsx). Each stands at the foot of its own row and has grown as far as its goal has come: a
// low bud at first, opening on the way up, in full flower once the goal is reached.
import { Flower, type Look, type Rgb } from "./flower3d";
import { craft, mix, on, rest, spring, type Spring } from "./stagecraft";

/** `share`: how far the goal has come, 0 to 1. `top` and `foot`: its row on the canvas, in the canvas's own pixels. */
export type Sprout = { ink: Rgb; inner: Rgb; share: number; top: number; foot: number };
export type GoalStage = { grow: (rows: readonly Sprout[]) => void; stop: (keep?: boolean) => void };

/** Petals round the outside, petals within, seeds; and how long it sways after it was last asked for anything (ms). */
const OUTER = 13, WITHIN = 8, SEEDS = 12, REST = 5200;
/** How wide a bud is and a flower in full bloom, in pixels; and the room left above it. */
const BUD = 40, BLOOM = 76, ABOVE = 46;
/** How far before the row a flower stands and how far behind it the shadows fall, in pixels too: however many rows there are. */
const BEFORE = 22, BEHIND = 26;

/** Puts them on the canvas; null where it cannot be drawn. */
export function goalStage(canvas: HTMLCanvasElement, failed: () => void): GoalStage | null {
  type Slot = { flower: Flower; share: Spring; up: Spring; row: Sprout };
  const slots: Slot[] = [];
  let ready = false, until = 0, waiting: readonly Sprout[] | null = null;

  const place = (now: number): void => {
    const { w, per } = it.size, sway = Math.max(0, Math.min(1, (until - now) / 2600)) * 0.05;
    slots.forEach(({ flower, share, up, row }, i) => {
      const e = Math.max(0, Math.min(1, share.now)), side = i % 2 ? 1 : -1, foot = row.foot, high = (foot - row.top - ABOVE) * mix(0.42, 1, e) * up.now;
      const x = w / 2 + side * 3 * e, y = foot - high, near = BEFORE * per;
      [flower.place.x, flower.place.y, flower.place.z] = it.there(x, y, near);
      flower.place.size = it.sized(mix(BUD, BLOOM, e), near) * Math.max(0.001, Math.min(1, up.now * 1.3));
      flower.place.leanX = Math.cos(now / 1750 + i) * sway - 0.1;
      flower.place.leanY = Math.sin(now / 1300 + i) * sway;
      flower.stem = {
        by: it.there(w / 2 - side * 7, foot - high * 0.5, -near), to: it.there(w / 2 + side * 2, foot, -near * 0.7),
        top: mix(0.9, 1.5, e) * per, foot: mix(1.2, 1.9, e) * per, leaf: mix(9, 15, e) * per * Math.min(1, up.now),
      };
    });
  };
  const step = (dt: number, now: number): boolean => {
    let moving = until > now && !it.calm();
    for (const { flower, share, up } of slots) {
      for (const s of [share, up]) if (on(s, dt, 40, 11)) moving = true;
      if (flower.step(dt)) moving = true;
    }
    return moving;
  };
  const still = (): void => { for (const { flower, share, up } of slots) rest(share), rest(up), flower.settle(); until = 0; };
  const grow = (): void => {
    if (!waiting || !ready) return;
    const rows = waiting;
    waiting = null;
    while (slots.length > rows.length) slots.pop();
    let changed = false;
    rows.forEach((row, i) => {
      let slot = slots[i];
      if (!slot || slot.row.ink !== row.ink) {
        const look: Look = { petals: Array.from({ length: OUTER + WITHIN }, (_, p) => ({ ink: p < OUTER ? row.ink : row.inner, group: 0 })), seeds: SEEDS };
        slots[i] = slot = { flower: new Flower(), share: spring(0), up: spring(0), row };
        slot.flower.place.turn = i * 0.9;
        slot.flower.set(look, "bloom");
        slot.up.to = 1;
        slot.up.wait = 0.08 * i;
        changed = true;
      }
      slot.row = row;
      if (slot.share.to !== row.share) {
        slot.share.to = row.share;
        // (a bud stays shut for a while, and is only all open when the goal is reached)
        slot.flower.unfold(mix(0.16, 1, Math.max(0, (row.share - 0.12) / 0.88)));
        changed = true;
      }
    });
    it.garden.flowers.splice(0, it.garden.flowers.length, ...slots.map((s) => s.flower));
    if (it.less.matches) return still(), it.draw();
    if (changed) until = it.calm() ? 0 : it.time() + REST;
    it.draw();
    it.wake();
  };
  const made = craft(canvas, 62, { begin: () => { ready = true; grow(); }, step, place, failed, still, behind: BEHIND });
  if (!made) return null;
  const it = made;
  it.soon();
  return { grow(rows) { waiting = rows; grow(); }, stop: it.stop };
}
