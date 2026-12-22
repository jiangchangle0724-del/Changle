// Between the room's frames (Steve, 2026-12-04: lag and stutter with several phones). A frame takes a
// trip over the network to come, and a phone's stick another trip to reach the room, so what a frame
// shows is already behind by the time it's drawn, and frames come unevenly. So each screen moves the
// crowd on from the latest frame at the speed each body had (coast), and a phone moves its own body on
// by the stick the room will have steered it by since (ahead): the room's own steering (engine
// steerVelocity), in the room's own steps. The next frame corrects what this guessed wrong, gently
// (Arena3D, ArenaFallback: a body is carried on at its speed, and only the correction is eased).
//
// The room moves a body one whole step (50 ms) at a time, by the stick it holds as the step ends: the
// last one this phone sent that had arrived by then. So `ahead` replays whole steps on the room's own
// beat with the stick as it was SENT (a flick the room never heard of is not replayed, and a step is
// never cut in two: the same push over two half steps lands somewhere else), and only the step still
// under way goes by the stick as it is now. (A second opinion on this from GPT, 2026-12-12: see the
// brief.)
import { ARENA, INPUT_STALE_MS, normalizeVector, PLAYER_ACCELERATION, PLAYER_BRAKING, SIMULATION_STEP_MS, steerVelocity } from "../engine";
import { wallNow } from "./now";

type Vec = { x: number; y: number };
const ZERO: Vec = { x: 0, y: 0 };

/** at most this far on from a frame for the crowd (a frame that's later still: everyone waits for it) */
export const COAST_MS = 200;
/** and at most this far on for this phone's own body (a frame and a round trip; beyond it, it waits) */
export const AHEAD_MS = 350;
/**
 * what was sent is kept this long: the frame the window is anchored to can be seconds old when frames
 * stop coming, and the window must replay the same then (the line is given up after 6.5 s of silence,
 * net.ts). Kept for 1.5 s, a body waiting through a long gap was put back by seconds' worth of
 * walking once its stick was forgotten (a second look from GPT, 2026-12-12).
 */
const KEEP_MS = 10_000;

/** what went out: since when, and when it last went out again (a held stick is resent now and then) */
const sent: { at: number; again: number; v: Vec }[] = [];
let held: Vec = ZERO;

/** The stick as it is now (Controls, as the thumb, the keys or a gamepad move it). */
export function holdStick(v: Vec): void {
  held = { x: v.x, y: v.y };
}

/** The stick as it went out to the room just now (Controls: only what was really sent, resends too). */
export function noteSent(v: Vec, at = wallNow()): void {
  const last = sent[sent.length - 1];
  // (the same stick again, in time: the room still holds it. Too late, and the room let go meanwhile:
  // from here it holds it anew)
  if (last && last.v.x === v.x && last.v.y === v.y && at - last.again <= INPUT_STALE_MS) {
    last.again = at;
    return;
  }
  sent.push({ at, again: at, v: { x: v.x, y: v.y } });
  // (the oldest kept is from before the window: it says what the room held as the window opens)
  while (sent.length > 2 && sent[1].at < at - KEEP_MS) sent.shift();
}

/**
 * The stick let go and its history gone: as the controls come up and as they go (a stick held as one
 * round ended would otherwise still be "held" when the next began), and for the tests.
 */
export function forgetStick(): void {
  sent.length = 0;
  held = ZERO;
}

/**
 * A gamepad is polled, so a button or axis still held across a reset isn't a
 * new press. Wait for a neutral reading before accepting input again.
 */
export function gamepadReady(ready: boolean, active: boolean): boolean {
  return ready || !active;
}

/**
 * What the room held at `time`: the last stick sent by then (still, before anything was sent), unless
 * it had gone unsent for so long that the room let it go (room INPUT_STALE_MS: a line that dropped).
 */
function sentBy(time: number): Vec {
  for (let index = sent.length - 1; index >= 0; index--) {
    const entry = sent[index];
    if (entry.at <= time) return time - entry.again > INPUT_STALE_MS ? ZERO : entry.v;
  }
  return ZERO;
}

export interface Body {
  x: number;
  y: number;
  vx: number;
  vy: number;
}

/**
 * This phone's body on from a frame of it. `from` is the moment, on this phone's clock, up to which
 * the frame's body had been steered by the stick (when the frame was made, less a round trip: what
 * was sent after that, the room hadn't used yet); `to` is now. Whole steps go by what had been sent
 * as each ended; the one under way, by the stick as it is. Never more than AHEAD_MS on from `from`,
 * however long the next frame takes (and no further for a stick moved meanwhile: the body waits).
 * `edge`: how far up the floor anyone can go, as the round is played (engine topOf).
 */
export function ahead(body: Body, from: number, to: number, top: number, drift: Vec, edge: number = ARENA.marginY): Body {
  let { x, y, vx, vy } = body;
  const end = Math.min(to, from + AHEAD_MS);
  const limit = top + Math.abs(drift.x);
  for (let time = from; time < end - 0.5; time += SIMULATION_STEP_MS) {
    const whole = time + SIMULATION_STEP_MS <= end + 0.5;
    const step = whole ? SIMULATION_STEP_MS : end - time;
    // (a stick pushed past its rim counts as at the rim, as the room counts it)
    const stick = normalizeVector(whole ? sentBy(time + SIMULATION_STEP_MS) : held);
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
    // (past the floor's edge already, as 木头人 brings people in: it walks on from there, as in the room)
    x = Math.max(Math.min(ARENA.marginX, x), Math.min(Math.max(ARENA.width - ARENA.marginX, x), nextX));
    y = Math.max(edge, Math.min(ARENA.height - ARENA.marginY, nextY));
    if (x !== nextX) vx = 0;
    if (y !== nextY) vy = 0;
  }
  return { x, y, vx, vy };
}

/** Anyone else, `coastMs` on from a frame of them, at the speed they had. */
export function coast(body: Body, coastMs: number): Vec {
  const seconds = Math.max(0, coastMs) / 1000;
  return { x: body.x + body.vx * seconds, y: body.y + body.vy * seconds };
}

/**
 * A drawn body carried on at its place's speed between frames (Arena3D, ArenaFallback), never past
 * the place itself: one that stops at a wall, or is put back by the next frame, isn't carried beyond
 * where it's drawn, and one that has just come is already there (a second look from GPT, 2026-12-12).
 */
export function carried(from: number, to: number, speed: number, seconds: number): number {
  if (speed > 0) return from >= to ? from : Math.min(to, from + speed * seconds);
  if (speed < 0) return from <= to ? from : Math.max(to, from + speed * seconds);
  return from;
}

/** Where a body is drawn right now, and how that place is moving. */
export interface Drawn extends Body {
  /**
   * how fast the place itself moves right now, a second: the picture carries a body on by this
   * between its own frames and eases only what's left (Arena3D, ArenaFallback), so a body walking
   * steadily is drawn where it is, not an easing's length behind. Nothing once the place waits (no
   * frame for too long) or stands against a wall.
   */
  cx: number;
  cy: number;
}

const LEFT = ARENA.marginX;
const RIGHT = ARENA.width - ARENA.marginX;
const BOTTOM = ARENA.height - ARENA.marginY;

/**
 * Where to draw a body right now, from the latest frame of it (`madeAt`: when that frame was made, on
 * this device's clock). `mine`: this phone's own body, on by its stick (`lead`: its round trip to the
 * room); anyone else, on at the speed they had; `still`: just where the frame has it (knocked down,
 * the round over, a replay).
 *
 * The room's own word on where a body is, is never moved: only the guess past it is kept on the
 * floor, and only for a body that was on it. A passer-by walking off at a round's end is past the
 * sides already (engine EXIT_PAST): it goes on out of the picture, where every body used to be held
 * at the floor's edge, walking on the spot until it was gone (a second opinion from GPT, 2026-12-12).
 */
export function drawn(body: Body, mine: boolean, still: boolean, madeAt: number, now: number, lead: number, top: number, drift: Vec, edge: number = ARENA.marginY): Drawn {
  if (still) return { x: body.x, y: body.y, vx: body.vx, vy: body.vy, cx: 0, cy: 0 };
  if (mine) {
    const from = madeAt - Math.max(0, lead);
    const on = ahead(body, from, now, top, drift, edge);
    const going = now < from + AHEAD_MS;
    return { ...on, cx: going ? on.vx : 0, cy: going ? on.vy : 0 };
  }
  const since = Math.max(0, now - madeAt);
  const going = since < COAST_MS;
  const on = coast(body, Math.min(COAST_MS, since));
  let cx = going ? body.vx : 0;
  let cy = going ? body.vy : 0;
  if (body.x >= LEFT && body.x <= RIGHT && (on.x < LEFT || on.x > RIGHT)) {
    on.x = Math.max(LEFT, Math.min(RIGHT, on.x));
    cx = 0;
  }
  if (body.y >= edge && body.y <= BOTTOM && (on.y < edge || on.y > BOTTOM)) {
    on.y = Math.max(edge, Math.min(BOTTOM, on.y));
    cy = 0;
  }
  return { x: on.x, y: on.y, vx: body.vx, vy: body.vy, cx, cy };
}
