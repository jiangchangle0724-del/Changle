// Between the room's frames (Steve, 2026-12-04: lag and stutter with several phones). A frame takes a
// trip over the network to come, and a phone's stick another trip to reach the room, so what a frame
// shows is already behind by the time it's drawn, and frames come unevenly. So each screen moves the
// crowd on from the latest frame at the speed each body had (coast), and a phone moves its own body on
// by the stick it has held since the room last heard it (ahead): the same steering as the room's
// (engine steerVelocity), over the stick as it actually moved. The next frame corrects what this
// guessed wrong, gently (Arena3D, ArenaFallback ease towards it).
import { ARENA, PLAYER_ACCELERATION, PLAYER_BRAKING, SIMULATION_STEP_MS, steerVelocity } from "../engine";

type Vec = { x: number; y: number };

/** at most this far on from a frame for the crowd (a frame that's later still: everyone waits for it) */
export const COAST_MS = 200;
/** and at most this far on for this phone's own body (a frame and a round trip; beyond it, it waits) */
export const AHEAD_MS = 350;
/** the stick's history is kept this long */
const KEEP_MS = 1_500;

const held: { at: number; v: Vec }[] = [];

/** The stick as the thumb (or the keys, or a gamepad) moves it: Controls tells this as it happens. */
export function noteStick(v: Vec, at = Date.now()): void {
  const last = held[held.length - 1];
  if (last && last.v.x === v.x && last.v.y === v.y) return;
  held.push({ at, v: { x: v.x, y: v.y } });
  // (the oldest kept is from before the window: it says where the stick was as the window opens)
  while (held.length > 2 && held[1].at < at - KEEP_MS) held.shift();
}

/** For the tests: the stick's history, gone. */
export function forgetStick(): void {
  held.length = 0;
}

/** Where the stick was at `time` (still, before anything was heard). */
function stickAt(time: number): Vec {
  for (let index = held.length - 1; index >= 0; index--) if (held[index].at <= time) return held[index].v;
  return { x: 0, y: 0 };
}

/** The next time after `time` the stick moved (or Infinity). */
function nextMove(time: number): number {
  for (const record of held) if (record.at > time) return record.at;
  return Infinity;
}

export interface Body {
  x: number;
  y: number;
  vx: number;
  vy: number;
}

/**
 * This phone's body, `aheadMs` on from a frame of it: the stick it held from `now - aheadMs` to `now`
 * steers it, as the room will (top speed `top`, the floor's drift under it, the arena's edges).
 */
export function ahead(body: Body, aheadMs: number, now: number, top: number, drift: Vec): Body {
  let { x, y, vx, vy } = body;
  let time = now - Math.max(0, aheadMs);
  const limit = top + Math.abs(drift.x);
  while (time < now - 0.5) {
    const step = Math.min(SIMULATION_STEP_MS, now - time, nextMove(time) - time);
    const stick = stickAt(time);
    const desired = { x: stick.x * top + drift.x, y: stick.y * top + drift.y };
    const speed = Math.hypot(desired.x, desired.y);
    if (speed > limit) {
      desired.x *= limit / speed;
      desired.y *= limit / speed;
    }
    const steered = steerVelocity({ x: vx, y: vy }, desired, step / 1000, PLAYER_ACCELERATION, PLAYER_BRAKING);
    vx = steered.x;
    vy = steered.y;
    const nextX = x + (vx * step) / 1000;
    const nextY = y + (vy * step) / 1000;
    x = Math.max(ARENA.marginX, Math.min(ARENA.width - ARENA.marginX, nextX));
    y = Math.max(ARENA.marginY, Math.min(ARENA.height - ARENA.marginY, nextY));
    if (x !== nextX) vx = 0;
    if (y !== nextY) vy = 0;
    time += step;
  }
  return { x, y, vx, vy };
}

/** Anyone else, `coastMs` on from a frame of them, at the speed they had. */
export function coast(body: Body, coastMs: number): Vec {
  const seconds = Math.max(0, coastMs) / 1000;
  return { x: body.x + body.vx * seconds, y: body.y + body.vy * seconds };
}
