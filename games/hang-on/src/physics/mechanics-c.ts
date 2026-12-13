/** C31 numbers and pure clocks shared by host physics, replays and remote rendering. Times are simulation seconds. */
import type { ClawDef, CraftDef, CraftHandleDef, PepperDef, Pt, Rect } from './level';

export const MECHANICS_C = {
  /** Sneeze: default fill time and push; 0.6 s locked wind-up; 3 s cooldown; the meter halves every second outside fog. */
  sneezeCharge: 1.5,
  sneezePower: 600,
  sneezeHold: 0.6,
  sneezeCooldown: 3,
  sneezeDecay: 0.5,
  /** Crafts: defaults, damping while coasting in zero-g, damping while thrusting, heavy angular damping. */
  craftMass: 2,
  craftMaxSpeed: 300,
  craftCoastDamp: 3,
  craftDamp: 0.2,
  craftAngDamp: 8,
  /** Flip zones: warning, turning time, lockout after a completed turn. */
  flipWarn: 1,
  flipTurn: 0.4,
  flipLock: 2,
  /** Claw: defaults, shortest cable, jaw reach around a body, spring gains, force caps in body weights. */
  clawReach: 400,
  clawSpeed: 300,
  clawWinch: 200,
  clawMinLen: 40,
  clawJaw: 22,
  clawKp: 80,
  clawKd: 18,
  clawLift: 3,
  clawWeak: 0.5,
} as const;

export const inRect = (q: Pt, r: Rect): boolean => q.x >= r.x && q.x <= r.x + r.w && q.y >= r.y && q.y <= r.y + r.h;

export const pepperCharge = (p: PepperDef): number => Math.max(0.1, p.charge ?? MECHANICS_C.sneezeCharge);
export const pepperPower = (p: PepperDef): number => Math.max(0, p.power ?? MECHANICS_C.sneezePower);

/** Meter after `dt` seconds outside the fog: halves every second. */
export const sneezeDecay = (meter: number, dt: number): number => meter * Math.pow(MECHANICS_C.sneezeDecay, dt);

/** Sneeze direction: the stick, or straight up when the stick is idle. */
export function sneezeDir(aim: Pt): Pt {
  const l = Math.hypot(aim.x, aim.y);
  return l < 1e-6 ? { x: 0, y: -1 } : { x: aim.x / l, y: aim.y / l };
}

export const craftMass = (c: CraftDef): number => Math.max(0.1, c.mass ?? MECHANICS_C.craftMass);
export const craftMaxSpeed = (c: CraftDef): number => Math.max(1, c.maxSpeed ?? MECHANICS_C.craftMaxSpeed);

/** Handle centre in the craft's local frame (craft centre is the origin, before rotation). */
export function handleLocal(c: CraftDef, h: CraftHandleDef): Pt {
  return { x: h.x + h.w / 2 - c.w / 2, y: h.y + h.h / 2 - c.h / 2 };
}

/** Unit thrust direction in the craft's local frame. */
export function handleDir(h: CraftHandleDef): Pt {
  const l = Math.hypot(h.dir.x, h.dir.y);
  return l < 1e-9 ? { x: 0, y: -1 } : { x: h.dir.x / l, y: h.dir.y / l };
}

export const rotate = (p: Pt, angle: number): Pt => {
  const c = Math.cos(angle), s = Math.sin(angle);
  return { x: c * p.x - s * p.y, y: s * p.x + c * p.y };
};

/** One flip zone: gravity is `from` until `start`, then turns linearly to `-from` over flipTurn. Idle zones have start = Infinity. */
export interface FlipState { from: number; start: number }

export function flipGravity(z: FlipState, time: number): number {
  if (time < z.start) return z.from;
  const u = Math.min(1, (time - z.start) / MECHANICS_C.flipTurn);
  return z.from - 2 * z.from * u;
}

/** The one-second warning before a turn. */
export const flipWarning = (z: FlipState, time: number): boolean => time >= z.start - MECHANICS_C.flipWarn && time < z.start;

/** A new grab may start a flip only when the zone is idle and the lockout after the last turn is over. */
export const flipReady = (z: FlipState, time: number): boolean =>
  !Number.isFinite(z.start) || time + 1e-9 >= z.start + MECHANICS_C.flipTurn + MECHANICS_C.flipLock;

export const clawReach = (c: ClawDef): number => Math.max(MECHANICS_C.clawMinLen, c.reach ?? MECHANICS_C.clawReach);
export const clawSpeed = (c: ClawDef): number => Math.max(0, c.speed ?? MECHANICS_C.clawSpeed);
export const clawWinch = (c: ClawDef): number => Math.max(0, c.winch ?? MECHANICS_C.clawWinch);
export const clawHead = (c: ClawDef, x: number, len: number): Pt => ({ x, y: c.rail.y + len });
