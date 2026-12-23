// The real steps: what a beginners' class, a party and a square (广场舞) are made of, as step sheets and
// teachers give them: which foot, on which count, with the weight or without (footwork.ts makes the rest
// of the body follow). Every one starts with the right foot free and gives it back free after 8 counts,
// so any of them runs into any other. The steps are everybody's; how they're put together is ours
// (docs/dance-along.md says where each was looked up).
import { Feet, L, R, later, mirrored, standOn, type Fall, type Manner } from "./footwork";
import { AKIMBO, P, both, clapAt, ease, elbows, fingers, hand, meet, palms, type MoveAnim } from "./kit";
import { BASE, keys, over, type Ease, type Part, type Pose, type V3 } from "./pose";

const B: Record<string, MoveAnim> = {};
const TAU = 2 * Math.PI;
export type Arms = [number, Part, Ease?][] | ((p: number) => Pose);

/** A move: its feet, its arms (key frames over standing easy, or worked out), how it holds itself. */
export function made(len: number, falls: readonly Fall[], arms: Arms, manner: Manner = {}, extra?: (p: number, o: Pose) => void): MoveAnim {
  const feet = new Feet(len, falls, manner.over);
  const up = typeof arms === "function" ? arms : keys(BASE, len, arms);
  return {
    len,
    groove: 0,
    feet,
    pose: (p) => {
      const o = standOn(up(p), feet, p, manner);
      extra?.(p, o);
      return o;
    },
  };
}
const step = (id: string, ...how: Parameters<typeof made>) => {
  B[id] = made(...how);
};
/** the same steps again, on the other side, `by` beats on */
export const and = (list: Fall[], by: number): Fall[] => [...list, ...later(mirrored(list), by)];
/** what the arms do, then the same on the other side */
export const swap = (part: Part): Part => {
  const f = (v: V3 | undefined): V3 | undefined => v && [-v[0], v[1], v[2]];
  const o: Part = {};
  if (part.hR || part.hL) Object.assign(o, { hR: f(part.hL) ?? undefined, hL: f(part.hR) ?? undefined });
  if (part.pR || part.pL) Object.assign(o, { pR: f(part.pL) ?? undefined, pL: f(part.pR) ?? undefined });
  if (part.eR || part.eL) Object.assign(o, { eR: f(part.eL) ?? undefined, eL: f(part.eR) ?? undefined });
  if (part.qR || part.qL) Object.assign(o, { qR: f(part.qL) ?? undefined, qL: f(part.qR) ?? undefined });
  if (part.sR || part.sL) Object.assign(o, { sR: part.sL, sL: part.sR });
  for (const k of ["yaw", "roll", "px", "cYaw", "cRoll", "hYaw", "hRoll"] as const) if (part[k] !== undefined) o[k] = -part[k]!;
  for (const k of ["py", "pz", "pitch", "cPitch", "hPitch", "hankyOn", "hanky"] as const) if (part[k] !== undefined) o[k] = part[k];
  for (const k of Object.keys(o) as (keyof Part)[]) if (o[k] === undefined) delete o[k];
  return o;
};
export const twice = (list: [number, Part, Ease?][], by: number): [number, Part, Ease?][] => [...list, ...list.map(([at, p, e]) => [at + by, swap(p), e] as [number, Part, Ease?])];

// ---------- arms everybody has
/** elbows bent, swinging as you walk: a 1: the right hand's in front, -1: the left */
export function jog(a: number, big = 1, o: Pose = over(BASE, {})): Pose {
  const one = (k: number): V3 => {
    const f = Math.max(0, k), b = Math.max(0, -k);
    return [0.245 - 0.075 * f + 0.015 * b, -0.285 + 0.165 * f * big - 0.02 * b, 0.13 + 0.17 * f * big - 0.23 * b * big];
  };
  const r = one(a), l = one(-a);
  o.hR = r;
  o.hL = [-l[0], l[1], l[2]];
  o.pR = [-1, -0.1, 0.1];
  o.pL = [1, -0.1, 0.1];
  o.eR = [0.45, -0.5, -1];
  o.eL = [-0.45, -0.5, -1];
  o.cYaw -= 0.12 * a * big;
  return o;
}
const READY: Part = P(both(0.19, -0.20, 0.24), palms(-1, 0, 0.2), elbows(0.7, -0.8, -0.4));
const FISTS: Part = P(both(0.17, -0.17, 0.25), palms(-1, 0, 0), elbows(0.7, -0.9, -0.3));
const OPEN: Part = P(both(0.50, -0.02, 0.16), palms(0, 0.35, 0.9), elbows(0.6, -0.9, -0.3), fingers(0.75, 0.45, 0.4, 0.8));
const HIGH: Part = P(both(0.30, 0.47, 0.10), palms(-0.2, 0, 1), elbows(1, 0.1, -0.2));

// ================================ on the spot, side to side

/** march: a knee up on every "and", the arms swinging */
export const march = (k: number): Fall[] => [R(k, "step", 0.11), L(k + 0.5, "knee", -0.115, 0.12, -0.12, 0.21), L(k + 1, "step", -0.11), R(k + 1.5, "knee", 0.115, 0.12, 0.12, 0.21)];
step("march", 2, march(0), (p) => jog(Math.sin(Math.PI * p), 1.1), { bounce: 0.022, turn: 0.3, hip: 0.5 });

/** march, and clap on 2, 4, 6, 8 */
step("march-clap", 2, march(0), [[0, P(OPEN, { cPitch: -0.03 }), "snap"], ...meet(1, clapAt(0, -0.06, 0.31))], { bounce: 0.026, turn: 0.2, hip: 0.6 });

/** step touch: out to the side, the other one taps beside it; a clap with the tap */
export const stepTouch: Fall[] = and([R(0, "step", 0.25), L(1, "touch", 0.08, 0.02)], 2);
step("side-step-touch", 4, stepTouch, [
  [0, P(both(0.36, -0.22, 0.20), palms(-0.6, 0, 0.8), elbows(0.8, -0.7, -0.4), { cRoll: -0.05 }), "snap"],
  ...meet(1, P(clapAt(0.05, -0.03, 0.32, 0.75), { hRoll: -0.07, hYaw: 0.10 })),
  [2, P(both(0.36, -0.22, 0.20), palms(-0.6, 0, 0.8), elbows(0.8, -0.7, -0.4), { cRoll: 0.05 }), "snap"],
  ...meet(3, P(clapAt(-0.05, -0.03, 0.32, 0.75), { hRoll: 0.07, hYaw: -0.10 })),
], { bounce: 0.034, hip: 1.0 });

/** side, together, side, touch: the arms sweep up to the side you're going, and clap */
const sideClose: Fall[] = and([R(0, "step", 0.06), L(1, "step", -0.15), R(2, "step", 0.36), L(3, "touch", 0.17, 0.02)], 4);
const SWEEP = (up: number): Part => P({ hR: [0.36 + 0.10 * up, -0.30 + 0.62 * up, 0.20], hL: [0.02 + 0.13 * up, -0.34 + 0.32 * up, 0.33], pR: [0.2, 0.2, 1], pL: [0.4, 0.2, 1], eR: [0.8, -0.8, -0.2], eL: [-0.7, -0.8, 0], qL: [0.75 * up, 0.35 * up, 0.3 * up], cRoll: -0.07 * up, hYaw: 0.16 * up });
step("side-close", 8, sideClose, twice([
  [0, SWEEP(0), "smooth"],
  [2, SWEEP(0.95), "smooth"],
  ...meet(3, P(clapAt(0.06, -0.01, 0.32, 0.8), { hYaw: 0.14, hRoll: -0.05 })),
], 4), { bounce: 0.032, hip: 0.8 });

/** the heel out in front, and home */
step("heel-tap", 4, and([R(0, "heel", 0.15, 0.27), R(1, "step", 0.11)], 2), [
  [0, P(both(0.21, -0.30, 0.10), palms(0, -1, 0.2), elbows(0.8, -0.4, -0.7), { cPitch: -0.05, cYaw: 0.10, hYaw: -0.04 }), "snap"],
  [1, P(both(0.21, -0.20, 0.22), palms(-0.3, -1, 0.2), elbows(0.9, -0.6, -0.4)), "smooth"],
  [2, P(both(0.21, -0.30, 0.10), palms(0, -1, 0.2), elbows(0.8, -0.4, -0.7), { cPitch: -0.05, cYaw: -0.10, hYaw: 0.04 }), "snap"],
  [3, P(both(0.21, -0.20, 0.22), palms(-0.3, -1, 0.2), elbows(0.9, -0.6, -0.4)), "smooth"],
], { bounce: 0.030, hip: 0.5 });

/** a knee up with every other count, the arms coming down round to it */
const WIDE: Part = P(both(0.44, 0.10, 0.24), palms(-0.3, -0.2, 0.9), elbows(0.7, -0.7, -0.3));
const TO_KNEE = (side: 1 | -1): Part => P(both(0.16, -0.24, 0.22), palms(-0.9, 0, 0.3), elbows(0.8, -0.7, -0.6), { cPitch: 0.10, cRoll: 0.04 * side });
step("step-knee-lift", 4, and([R(0, "step", 0.17), L(1, "knee", -0.035, 0.17, -0.1, 0.38)], 2), [
  [0, P(HIGH, { hPitch: -0.06 }), "smooth"],
  [0.55, WIDE, "smooth"],
  [1, TO_KNEE(1), "hit"],
  [1.5, WIDE, "smooth"],
  [2, P(HIGH, { hPitch: -0.06 }), "smooth"],
  [2.55, WIDE, "smooth"],
  [3, TO_KNEE(-1), "hit"],
  [3.5, WIDE, "smooth"],
], { bounce: 0.030, hip: 0.7 });

/** the heel up behind you, the arms pulling back */
step("leg-curl", 4, and([R(0, "step", 0.25), L(1, "flick", -0.03, -0.26, -0.1, 0.40)], 2), [
  [0, P(both(0.17, -0.04, 0.47), palms(-1, 0, 0), elbows(0.7, -0.8, 0)), "smooth"],
  [1, P(both(0.26, -0.17, 0.03), palms(-1, 0, 0), elbows(0.6, -0.2, -1), { cPitch: -0.05 }), "hit"],
  [2, P(both(0.17, -0.04, 0.47), palms(-1, 0, 0), elbows(0.7, -0.8, 0)), "smooth"],
  [3, P(both(0.26, -0.17, 0.03), palms(-1, 0, 0), elbows(0.6, -0.2, -1), { cPitch: -0.05 }), "hit"],
], { bounce: 0.036, hip: 0.9, sink: 0.02 });

/** hips out twice to one side, twice to the other, then one, one, one, one */
const bumps = [1, 1, -1, -1, 1, -1, 1, -1];
step("hip-bump", 8, [R(0, "step", 0.24, 0, 0.24), L(2, "lean", -0.24, 0, -0.24), R(4, "lean", 0.24, 0, 0.24), L(5, "lean", -0.24, 0, -0.24), R(6, "lean", 0.24, 0, 0.24), L(7, "lean", -0.24, 0, -0.24)], [
  [0, P(AKIMBO), "smooth"],
], { bounce: 0.012, hip: 0.5, sink: 0.05, over: 0.5 }, (p, o) => {
  const q = ((p % 8) + 8) % 8;
  const k = Math.floor(q), f = q - k;
  // out it goes on the beat, half back between two on the same side
  const s = bumps[k]!, n = bumps[(k + 1) % 8]!;
  const a = f < 0.45 ? s * (1 - 0.35 * ease(f / 0.45)) : s * 0.65 + (n - s * 0.65) * ease((f - 0.45) / 0.55) ** 1.6;
  o.px += 0.075 * a;
  o.roll += 0.15 * a;
  o.cRoll -= 0.17 * a;
  o.hRoll -= 0.05 * a;
});

// ================================ travelling

/** the grapevine: side, behind, side, and a tap with a clap; and back */
const vine: Fall[] = and([R(0, "step", -0.05), L(1, "step", 0.12, -0.19, -0.35), R(2, "step", 0.42), L(3, "touch", 0.23, 0.02)], 4);
step("grapevine", 8, vine, twice([
  [0, P(both(0.46, -0.10, 0.12), palms(0, -0.7, 0.5), elbows(0.5, -0.7, -0.6)), "smooth"],
  [1, P(both(0.30, -0.22, 0.20), palms(-0.3, -0.7, 0.5), elbows(0.7, -0.7, -0.5)), "smooth"],
  [2, P(both(0.50, -0.02, 0.14), palms(0, -0.5, 0.7), elbows(0.5, -0.8, -0.5), { cRoll: -0.04 }), "smooth"],
  ...meet(3, P(clapAt(0.05, -0.02, 0.32, 0.8), { hYaw: 0.10, hRoll: -0.06 })),
], 4), { bounce: 0.026, hip: 0.7 });

/** the grapevine with a turn: round once on the way (forward, back, side), and round again coming home */
const round = (p: number): number => {
  const q = ((p % 8) + 8) % 8;
  const f = (t: number) => ease((t + 0.45) / 2.6);
  return TAU * (q < 3.7 ? f(q) : q < 7.55 ? 1 - f(q - 4) : f(q - 8));
};
/**
 * The whole body turned by `a` over feet that stay where they were put: steps written as they are on
 * the floor (toes' direction too), seen from a body that's facing another way.
 */
export function facing(o: Pose, a: number) {
  const c = Math.cos(a), s = Math.sin(a);
  const at = (x: number, z: number): [number, number] => [x * c - z * s, x * s + z * c];
  [o.px, o.pz] = at(o.px, o.pz);
  for (const f of [o.fR, o.fL]) {
    [f.x, f.z] = at(f.x, f.z);
    // (a foot turns on its ball with the leg above it: no further from where the knees point than a foot goes)
    f.yaw = 0.5 * Math.tanh((f.yaw - a) / 0.5);
  }
  o.turn = a;
}
step("grapevine-turn", 8, [
  R(0, "step", -0.05, 0, Math.PI / 2), L(1, "step", 0.18, 0, Math.PI * 1.5), R(2, "step", 0.42, 0, TAU + 0.14), L(3, "touch", 0.23, 0.02, TAU - 0.14),
  L(4, "step", 0.05, 0, TAU - Math.PI / 2), R(5, "step", -0.18, 0, TAU - Math.PI * 1.5), L(6, "step", -0.42, 0, -0.14), R(7, "touch", -0.23, 0.02, 0.14),
], twice([
  [0, P(both(0.42, -0.02, 0.18), palms(0, -0.5, 0.7), elbows(0.6, -0.8, -0.4)), "smooth"],
  [1, P(both(0.10, -0.12, 0.26), palms(-0.7, -0.2, -0.4), elbows(0.9, -0.6, -0.1)), "smooth"],
  [2, P(both(0.46, 0.04, 0.16), palms(0, -0.4, 0.8), elbows(0.6, -0.8, -0.4)), "smooth"],
  ...meet(3, P(clapAt(0.05, 0.02, 0.32, 0.85), { hYaw: 0.10, hRoll: -0.06 })),
], 4), { bounce: 0.022, hip: 0.4, turn: 0 }, (p, o) => {
  facing(o, round(p));
  // the head looks back at the room as long as it can
  o.hYaw -= 1.05 * Math.sin(o.turn);
});

/** out, out, in, in: a V on the floor, and one overhead */
step("v-step", 4, [R(0, "step", 0.29, 0.25, 0.34), L(1, "step", -0.29, 0.25, -0.34), R(2, "step", 0.11), L(3, "step", -0.11)], [
  [0, P(hand(1, [0.40, 0.44, 0.10], [-0.2, 0, 1], [1, 0.1, -0.2]), hand(-1, [0.25, -0.30, 0.14], [-0.8, 0, 0.3], [0.6, -0.5, -0.8]), { cRoll: -0.06 }), "snap"],
  [1, P(both(0.40, 0.44, 0.10), palms(-0.2, 0, 1), elbows(1, 0.1, -0.2), { hPitch: -0.08 }), "snap"],
  [2, P(hand(1, [0.215, -0.34, 0.03], [-1, 0, 0], [1, -0.1, -0.5]), hand(-1, [0.40, 0.44, 0.10], [-0.2, 0, 1], [1, 0.1, -0.2]), { cRoll: 0.05 }), "snap"],
  [3, P(both(0.215, -0.34, 0.03), palms(-1, 0, 0), elbows(1, -0.1, -0.5)), "snap"],
], { bounce: 0.030, hip: 0.6 });

/** out to each corner of a K, tapping and clapping at each */
step("k-step", 8, [R(0, "step", 0.32, 0.28, 0.3), L(1, "touch", 0.145, 0.29, 0.1), L(2, "step", -0.11, 0), R(3, "touch", 0.07, 0.02), R(4, "step", 0.32, -0.26, 0.3), L(5, "touch", 0.145, -0.24), L(6, "step", -0.11, 0), R(7, "touch", 0.07, 0.02)], [
  [0, P(READY, { cYaw: 0.12 }), "smooth"],
  ...meet(1, P(clapAt(0.05, 0.14, 0.31, 1.0), { cYaw: 0.10 })),
  [2, P(READY), "smooth"],
  ...meet(3, clapAt(0, -0.08, 0.30)),
  [4, P(READY, { cYaw: -0.10 }), "smooth"],
  ...meet(5, P(clapAt(0.05, -0.22, 0.28, 0.4), { cYaw: -0.08, cPitch: 0.05 })),
  [6, P(READY), "smooth"],
  ...meet(7, clapAt(0, -0.08, 0.30)),
], { bounce: 0.032, hip: 0.8 });

/** three steps forward and a kick; three back and a tap */
step("walk-kick", 8, [R(0, "step", 0.09, -0.10), L(1, "step", -0.09, 0.14), R(2, "step", 0.09, 0.36), L(3, "kick", -0.06, 0.80, -0.06, 0.30), L(4, "step", -0.10, 0.12), R(5, "step", 0.10, -0.12), L(6, "step", -0.11, -0.34), R(7, "touch", 0.08, -0.33)], (p) => {
  const q = ((p % 8) + 8) % 8;
  const o = jog(-Math.cos(Math.PI * q), 1.0);
  // both arms up with the kick, and a clap on 8
  const k = ease(1 - Math.abs(q - 3) / 0.75);
  if (k > 0) blendArms(o, P(both(0.32, 0.42, 0.16), palms(-0.2, 0, 1), elbows(1, 0, -0.2)), k);
  // (the hands side by side first)
  const near = q > 6 ? ease((q - 6) / 0.62) : q < 0.45 ? 1 - ease((q - 0.1) / 0.35) : 0;
  if (near > 0) blendArms(o, P(both(0.146, -0.02, 0.29), palms(-1, 0, 0), fingers(0, 0.8, 0.78), elbows(0.7, -0.7, -0.3)), near);
  const c = q > 6.6 ? ease((q - 6.6) / 0.4) ** 1.6 : q < 0.25 ? 1 - ease(q / 0.25) : 0;
  if (c > 0) blendArms(o, clapAt(0, -0.02, 0.31, 0.8), c);
  return o;
}, { bounce: 0.026, hip: 0.6, turn: 0.8 });

/** four steps up, four steps back, the arms swinging */
const walk = [-0.14, 0.10, 0.34, 0.34];
step("walk-swing", 8, [
  ...walk.map((z, k) => (k % 2 ? L(k, "step", -0.10, z) : R(k, "step", 0.10, z))),
  R(4, "step", 0.10, 0.10), L(5, "step", -0.10, -0.14), R(6, "step", 0.10, -0.36), L(7, "step", -0.10, -0.36),
], (p) => jog(-Math.cos(Math.PI * p), 1.35), { bounce: 0.024, hip: 0.8, turn: 1.0 });

/** the jazz box: cross, back, side, and home */
step("jazz-box", 4, [R(0, "step", -0.15, 0.17, 0.05), L(1, "step", -0.17, -0.15), R(2, "step", 0.20, -0.09), L(3, "step", -0.10, 0.03)], [
  [0, P(hand(1, [0.02, -0.12, 0.32], [-0.3, -0.8, 0.4], [0.8, -0.6, 0]), hand(-1, [0.46, -0.10, 0.02], [0, -0.7, 0.5], [0.5, -0.5, -0.8]), { cYaw: -0.16 }), "smooth"],
  [1, P(both(0.34, -0.20, 0.18), palms(-0.2, -0.8, 0.4), elbows(0.7, -0.6, -0.6)), "smooth"],
  [2, P(both(0.50, 0.02, 0.12), palms(0, -0.4, 0.8), elbows(0.5, -0.8, -0.5), { cYaw: 0.08 }), "smooth"],
  [3, P(both(0.24, -0.06, 0.24), palms(-0.4, 0, 0.9), elbows(0.7, -0.9, -0.2)), "smooth"],
], { bounce: 0.026, hip: 0.9, turn: 1.0 });

/** the rocking chair: forward, and back on the other; back, and forward again */
step("rocking-chair", 4, [R(0, "step", 0.12, 0.28), L(1, "lean", -0.11, 0), R(2, "step", 0.12, -0.27), L(3, "lean", -0.11, 0)], [
  [0, P(both(0.18, -0.02, 0.46), palms(0, 0.25, 1), elbows(0.7, -0.8, 0), fingers(0, 1, 0.1), { cPitch: 0.05 }), "hit"],
  [1, P(both(0.20, -0.16, 0.18), palms(0, 0.25, 1), elbows(0.7, -0.9, -0.3), fingers(0, 1, 0.1)), "smooth"],
  [2, P(both(0.30, -0.20, -0.02), palms(-0.8, 0, 0.3), elbows(0.7, -0.2, -1), { cPitch: -0.05 }), "smooth"],
  [3, P(both(0.20, -0.16, 0.18), palms(0, 0.25, 1), elbows(0.7, -0.9, -0.3), fingers(0, 1, 0.1)), "smooth"],
], { bounce: 0.028, hip: 0.6, turn: 0.9 });

/** the Charleston: step, kick, step back, tap back, the arms swinging against the legs */
step("charleston", 4, [R(0, "step", 0.09, 0.16), L(1, "kick", -0.07, 0.62, -0.05, 0.32), L(2, "step", -0.10, -0.05), R(3, "toe", 0.10, -0.40)], (p) => {
  // (the right hand's across in front with the left foot's kick)
  const a = -Math.cos((Math.PI / 2) * (p - 1)) * -1;
  const o = over(BASE, P(palms(0, -1, 0.15), elbows(0.9, -0.3, -0.6)));
  o.hR = [0.20 - 0.17 * a, -0.17 + 0.05 * Math.abs(a), 0.18 + 0.20 * a];
  o.hL = [-0.20 - 0.17 * a, -0.17 + 0.05 * Math.abs(a), 0.18 - 0.20 * a];
  o.cYaw = -0.22 * a;
  return o;
}, { bounce: 0.030, up: true, every: 1, hip: 0.4, turn: 0.4 });

/** skating: a long glide to the side, the other foot tucked in behind */
step("skater", 4, and([R(0, "step", 0.27, 0.05, 0.3), L(1, "toe", 0.06, -0.22, -0.3)], 2), [
  [0, P(both(0.28, -0.26, 0.14), palms(-1, 0, 0), elbows(0.5, -0.4, -1)), "smooth"],
  [1, P(hand(-1, [-0.10, -0.12, 0.32], [-0.6, -0.4, 0.4], [0.7, -0.7, 0]), hand(1, [0.30, -0.26, -0.20], [-1, 0, 0], [0.4, 0.2, -1]), { cYaw: 0.24, cPitch: 0.10, hYaw: -0.10 }), "smooth"],
  [2, P(both(0.28, -0.26, 0.14), palms(-1, 0, 0), elbows(0.5, -0.4, -1)), "smooth"],
  [3, P(hand(1, [-0.10, -0.12, 0.32], [-0.6, -0.4, 0.4], [0.7, -0.7, 0]), hand(-1, [0.30, -0.26, -0.20], [-1, 0, 0], [0.4, 0.2, -1]), { cYaw: -0.24, cPitch: 0.10, hYaw: 0.10 }), "smooth"],
], { bounce: 0.034, sink: 0.045, hip: 0.6 });

// ================================ from the square (广场舞)

/** 十字步: cross in front, cross in front, back, and home; the hankies swing across you and out */
const crossStep: Fall[] = [R(0, "step", -0.06, 0.17, -0.1), L(1, "step", 0.05, 0.40, 0.1), R(2, "step", 0.18, -0.05), L(3, "step", -0.12, -0.01)];
const FAN = (side: 1 | -1): Part => P(hand(side, [-0.02, 0.02, 0.36], [-0.2, -0.3, 1], [0.9, -0.6, 0]), hand(-side as 1 | -1, [0.40, -0.26, 0.02], [-0.2, -0.3, 1], [0.6, -0.4, -0.8]), { hankyOn: 1, cYaw: -0.16 * side, cRoll: 0.05 * side, hYaw: 0.10 * side, hRoll: 0.06 * side });
step("cross-step", 4, crossStep, [[0, FAN(1), "smooth"], [1, FAN(-1), "smooth"], [2, FAN(1), "smooth"], [3, FAN(-1), "smooth"]], { bounce: 0.034, hip: 1.3, turn: 1.0 }, (p, o) => {
  o.hanky = TAU * p * 1.5;
});

/** 扭秧歌: forward and home with a twist of the waist, the hankies turning over one shoulder and by the other hip */
step("yangge-twist", 4, [R(0, "step", 0.10, 0.17), L(1, "step", -0.10, 0.17), R(2, "step", 0.11, -0.02), L(3, "step", -0.11, -0.02)], [
  [0, P(hand(1, [0.07, 0.01, 0.37], [0, -0.3, 1], [1, -0.6, 0]), hand(-1, [0.34, -0.36, -0.04], [-0.3, 0, 1], [0.6, -0.3, -1]), { cYaw: -0.12, hankyOn: 1, hRoll: 0.08, hYaw: 0.10 }), "smooth"],
  [1, P(hand(-1, [0.07, 0.01, 0.37], [0, -0.3, 1], [1, -0.6, 0]), hand(1, [0.34, -0.36, -0.04], [-0.3, 0, 1], [0.6, -0.3, -1]), { cYaw: 0.12, hankyOn: 1, hRoll: -0.08, hYaw: -0.10 }), "smooth"],
  [2, P(hand(1, [0.07, 0.01, 0.37], [0, -0.3, 1], [1, -0.6, 0]), hand(-1, [0.34, -0.36, -0.04], [-0.3, 0, 1], [0.6, -0.3, -1]), { cYaw: -0.12, hankyOn: 1, hRoll: 0.08, hYaw: 0.10 }), "smooth"],
  [3, P(hand(-1, [0.07, 0.01, 0.37], [0, -0.3, 1], [1, -0.6, 0]), hand(1, [0.34, -0.36, -0.04], [-0.3, 0, 1], [0.6, -0.3, -1]), { cYaw: 0.12, hankyOn: 1, hRoll: -0.08, hYaw: -0.10 }), "smooth"],
], { bounce: 0.036, hip: 1.5, turn: 1.0 }, (p, o) => {
  o.hanky = TAU * p * 1.5;
});

/** 恰恰并步: side-together-side, then rock back and forward */
const chasse: Fall[] = and([R(0, "step", 0.10), L(0.5, "step", -0.09), R(1, "step", 0.31), L(2, "step", 0.17, -0.22, -0.4), R(3, "lean", 0.31)], 4);
step("cha-side", 8, chasse, twice([
  [0, P(both(0.38, -0.16, 0.20), palms(0, -1, 0.3), elbows(0.7, -0.6, -0.5)), "smooth"],
  [1, P(both(0.46, -0.06, 0.18), palms(0, -0.8, 0.5), elbows(0.6, -0.8, -0.4), { cRoll: -0.05 }), "smooth"],
  [2, P(hand(-1, [0.32, -0.22, -0.06], [-0.6, -0.4, 0.3], [0.5, -0.2, -1]), hand(1, [0.10, -0.06, 0.36], [-0.4, -0.7, 0.4], [0.8, -0.6, 0]), { cYaw: -0.20 }), "smooth"],
  [3, P(both(0.24, -0.16, 0.24), palms(-0.4, -0.7, 0.4), elbows(0.8, -0.7, -0.4)), "smooth"],
], 4), { bounce: 0.024, hip: 1.1, turn: 0.9 });

/** 毽子步: a foot up inside to the other hand, and down; then up outside to its own hand */
step("jianzi", 8, [
  R(0, "knee", 0.0, 0.14, 1.05, 0.50), R(1, "step", 0.12), L(2, "knee", 0.0, 0.14, -1.05, 0.50), L(3, "step", -0.12),
  R(4, "flick", 0.40, -0.10, -0.55, 0.46), R(5, "step", 0.12), L(6, "flick", -0.40, -0.10, 0.55, 0.46), L(7, "step", -0.12),
], (p) => {
  const q = ((p % 8) + 8) % 8;
  const o = over(BASE, P(both(0.44, -0.06, 0.12), palms(0, -1, 0.2), elbows(0.5, -0.7, -0.6)));
  const near = (at: number) => ease(1 - Math.min(Math.abs(q - at), 8 - Math.abs(q - at)) / 0.8);
  // the hand that goes down to the foot, the body leaning over it
  for (const [at, part] of [
    [0, P(hand(-1, [0.02, -0.47, 0.28], [-0.2, -1, 0.1], [0.8, 0, -0.3]), { cPitch: 0.26, cYaw: 0.16, hPitch: 0.10 })],
    [2, P(hand(1, [0.02, -0.47, 0.28], [-0.2, -1, 0.1], [0.8, 0, -0.3]), { cPitch: 0.26, cYaw: -0.16, hPitch: 0.10 })],
    [4, P(hand(1, [0.34, -0.50, -0.06], [0, -1, 0], [0.8, 0.2, -0.5]), { cRoll: -0.18, cPitch: 0.06, hYaw: 0.22 })],
    [6, P(hand(-1, [0.34, -0.50, -0.06], [0, -1, 0], [0.8, 0.2, -0.5]), { cRoll: 0.18, cPitch: 0.06, hYaw: -0.22 })],
  ] as const) {
    const k = near(at);
    if (k > 0) blendArms(o, part, k);
  }
  return o;
}, { bounce: 0.030, hip: 0.5, turn: 0.3 });

/** 八步摇: forward, a heel out, back, and home; out to one side, to the other, and home, home: the hips swinging on every one */
step("eight-step-sway", 8, [R(0, "step", 0.10, 0.20), L(1, "heel", -0.12, 0.43), L(2, "step", -0.11, 0), R(3, "touch", 0.09, 0.02), R(4, "step", 0.27, 0, 0.28), L(5, "step", -0.27, 0, -0.28), R(6, "step", 0.12), L(7, "step", -0.12)], (p) => {
  const a = Math.cos(Math.PI * p);
  const o = over(BASE, P(palms(-0.5, -0.5, 0.6), elbows(0.9, -0.5, -0.4)));
  // the hands loose in front of the chest, going with the hips
  o.hR = [0.17 + 0.10 * a, -0.13 + 0.04 * a, 0.27 - 0.03 * a];
  o.hL = [-0.17 + 0.10 * a, -0.13 - 0.04 * a, 0.27 + 0.03 * a];
  o.hYaw = 0.10 * a;
  o.hRoll = -0.05 * a;
  return o;
}, { bounce: 0.026, hip: 1.7, turn: 0.4, sink: 0.02, over: 0.6 });

/** 科目三: the hands rolling round each other over one hip and then the other (花手), the free knee turned in (拐腿) */
step("kemusan-hand-twirl", 4, and([R(0, "step", 0.17, 0, 0.30), L(1, "touch", -0.03, -0.03, 0.42)], 2), (p) => {
  const q = ((p % 4) + 4) % 4;
  const s = q < 1.55 ? 1 : q < 2.05 ? 1 - 2 * ease((q - 1.55) / 0.5) : q < 3.55 ? -1 : -1 + 2 * ease((q - 3.55) / 0.5);
  const a = TAU * p, r = 0.070;
  const o = over(BASE, P(elbows(0.9, -0.55, -0.2)));
  o.hR = [0.17 * s + 0.045, -0.19 + r * Math.sin(a), 0.29 + r * Math.cos(a)];
  o.hL = [0.17 * s - 0.045, -0.19 - r * Math.sin(a), 0.29 - r * Math.cos(a)];
  o.pR = [-0.6 * Math.cos(a), -0.6, 0.8];
  o.pL = [0.6 * Math.cos(a), -0.6, 0.8];
  o.cYaw = 0.22 * s;
  o.hYaw = -0.10 * s;
  o.hRoll = 0.06 * s;
  return o;
}, { bounce: 0.034, hip: 1.2, turn: 0.2, sink: 0.03 });

/** 擦玻璃: wiping a window, one hand and then the other, the hips going with it */
step("wipe", 4, [R(0, "step", 0.22, 0, 0.2), L(2, "lean", -0.22, 0, -0.2)], (p) => {
  const q = ((p % 4) + 4) % 4;
  const o = over(BASE, AKIMBO);
  for (const side of [1, -1] as const) {
    // on the glass by its count, half a circle from the middle out and up to its own side, and back to the hip
    const t = ((q - (side > 0 ? 0 : 2) + 4.6) % 4) - 0.6;
    const k = ease((t + 0.6) / 0.6) * (1 - ease((t - 1.3) / 0.65));
    if (k <= 0) continue;
    const a = Math.PI * Math.min(1, Math.max(0, t / 1.25));
    const wide = 0.29 - 0.23 * Math.cos(a), up = -0.09 + 0.38 * Math.sin(a);
    blendArms(o, P(hand(side, [wide, up, 0.34], [0, 0.05, 1], [0.8, -0.8, -0.1], [-0.3 + 0.6 * (a / Math.PI), 1, 0.05]), { hYaw: 0.16 * side, cYaw: 0.10 * side }), k);
  }
  return o;
}, { bounce: 0.022, every: 1, hip: 1.4, sink: 0.05, over: 0.55 });

/** 绕手: the forearms rolling round each other, going to the side */
step("arm-roll", 8, and([R(0, "step", 0.06), L(1, "step", -0.15), R(2, "step", 0.36), L(3, "touch", 0.17, 0.02)], 4), (p) => {
  const q = ((p % 8) + 8) % 8;
  const a = TAU * p;
  const go = q < 4 ? q : q - 4;
  const side = q < 4 ? 1 : -1;
  // rising as they go; thrown open on 4 (and low again when they start over)
  const y = -0.20 + (go < 3 ? 0.26 * ease(go / 3) : 0);
  const o = over(BASE, P(elbows(1, -0.45, -0.1), palms(0, 0, -1)));
  const r = 0.075;
  o.hR = [-0.055, y + r * Math.sin(a), 0.29 + r * Math.cos(a)];
  o.hL = [0.055, y - r * Math.sin(a), 0.29 - r * Math.cos(a)];
  o.qR = [-1, 0, 0];
  o.qL = [1, 0, 0];
  o.cYaw = 0.10 * side;
  o.hYaw = 0.08 * side;
  const k = go > 2.7 ? ease((go - 2.7) / 0.3) * (go > 3.55 ? 1 - ease((go - 3.55) / 0.45) : 1) : 0;
  if (k > 0) blendArms(o, P(both(0.42, 0.26, 0.20), palms(-0.1, 0.1, 1), elbows(0.9, -0.5, -0.2), fingers(0.3, 0.95, 0.1)), k);
  return o;
}, { bounce: 0.032, hip: 0.8 });

// ================================ Latin

/** the cha-cha: rock forward, back, cha-cha-cha; rock back, forward, cha-cha-cha */
step("cha-basic", 8, [
  R(0, "step", 0.10, 0.25), L(1, "lean", -0.10), R(2, "step", 0.13, -0.02), L(2.5, "step", -0.08), R(3, "step", 0.13, -0.02),
  L(4, "step", -0.10, -0.27), R(5, "lean", 0.13, -0.02), L(6, "step", -0.11, 0), R(6.5, "step", 0.10, 0), L(7, "step", -0.11, 0),
], [
  [0, P(hand(-1, [0.12, -0.10, 0.36], [-0.5, -0.7, 0.3], [0.8, -0.6, 0]), hand(1, [0.33, -0.20, -0.02], [-0.6, -0.6, 0.2], [0.5, -0.2, -1]), { cYaw: 0.14 }), "smooth"],
  [1, P(both(0.24, -0.15, 0.22), palms(-0.4, -0.8, 0.3), elbows(0.9, -0.5, -0.5)), "smooth"],
  [2, P(both(0.27, -0.12, 0.20), palms(-0.3, -0.8, 0.3), elbows(0.9, -0.5, -0.5), { cYaw: -0.06 }), "smooth"],
  [3, P(both(0.27, -0.16, 0.20), palms(-0.3, -0.8, 0.3), elbows(0.9, -0.5, -0.5), { cYaw: 0.06 }), "smooth"],
  [4, P(hand(1, [0.12, -0.10, 0.36], [-0.5, -0.7, 0.3], [0.8, -0.6, 0]), hand(-1, [0.33, -0.20, -0.02], [-0.6, -0.6, 0.2], [0.5, -0.2, -1]), { cYaw: -0.14 }), "smooth"],
  [5, P(both(0.24, -0.15, 0.22), palms(-0.4, -0.8, 0.3), elbows(0.9, -0.5, -0.5)), "smooth"],
  [6, P(both(0.27, -0.12, 0.20), palms(-0.3, -0.8, 0.3), elbows(0.9, -0.5, -0.5), { cYaw: 0.06 }), "smooth"],
  [7, P(both(0.27, -0.16, 0.20), palms(-0.3, -0.8, 0.3), elbows(0.9, -0.5, -0.5), { cYaw: -0.06 }), "smooth"],
], { bounce: 0.016, hip: 1.4, turn: 0.8, sink: 0.018 });

/** salsa to the side: out, back on the other, together, wait */
step("salsa-side", 8, and([R(0, "step", 0.36, 0, 0.2), L(1, "lean", -0.11), R(2, "step", 0.11)], 4), twice([
  [0, P(hand(1, [0.44, -0.04, 0.16], [0, -0.8, 0.4], [0.6, -0.7, -0.4]), hand(-1, [0.16, -0.16, 0.26], [-0.5, -0.7, 0.3], [0.9, -0.6, -0.2]), { cRoll: 0.05, hYaw: 0.14 }), "smooth"],
  [1, P(both(0.24, -0.15, 0.23), palms(-0.4, -0.8, 0.3), elbows(0.9, -0.5, -0.5)), "smooth"],
  [2, P(both(0.22, -0.17, 0.23), palms(-0.4, -0.8, 0.3), elbows(0.9, -0.5, -0.5), { cYaw: 0.07 }), "smooth"],
  [3, P(both(0.24, -0.13, 0.23), palms(-0.4, -0.8, 0.3), elbows(0.9, -0.5, -0.5), { cYaw: -0.05 }), "smooth"],
], 4), { bounce: 0.014, hip: 1.5, turn: 0.6, sink: 0.018 });

// ================================ the party

/** the disco point: up there, then down across to the other hip */
const POINT_UP: Part = P(hand(1, [0.38, 0.46, 0.12], [0, 0, 1], [1, 0.1, -0.2]), hand(-1, [0.205, -0.36, 0.0], [-1, 0, -0.1], [1, 0, -0.35], [-0.2, -0.5, 0.84]), { cRoll: -0.10, hYaw: 0.22, hPitch: -0.16, cYaw: 0.06 });
const POINT_DOWN: Part = P(hand(1, [-0.16, -0.36, 0.28], [-0.1, 0, -1], [0.8, -0.3, 0]), hand(-1, [0.205, -0.36, 0.0], [-1, 0, -0.1], [1, 0, -0.35], [-0.2, -0.5, 0.84]), { cRoll: 0.08, cYaw: -0.16, hYaw: -0.12, hPitch: 0.08 });
step("disco-fever", 8, [R(0, "step", 0.25, 0, 0.35), L(1, "lean", -0.20, 0, -0.25), R(2, "lean", 0.25, 0, 0.35), L(3, "lean", -0.20, 0, -0.25), L(4, "step", -0.25, 0, -0.35), R(5, "lean", 0.20, 0, 0.25), L(6, "lean", -0.25, 0, -0.35), R(7, "touch", 0.18, 0.02, 0.25)], [
  [0, POINT_UP, "snap"], [1, POINT_DOWN, "snap"], [2, POINT_UP, "snap"], [3, POINT_DOWN, "snap"],
  [4, swap(POINT_UP), "snap"], [5, swap(POINT_DOWN), "snap"], [6, swap(POINT_UP), "snap"], [7, swap(POINT_DOWN), "snap"],
], { bounce: 0.024, hip: 1.4, sink: 0.05, over: 0.6 });

/** raise the roof: both palms push it up, twice as you step */
step("raise-roof", 4, stepTouch, (p) => {
  const up = 0.5 + 0.5 * Math.cos(TAU * p);
  // (the elbows a little in front, so the hands can lie flat under the ceiling)
  const o = over(BASE, P(palms(0, 1, 0.1), elbows(0.95, -0.45, 0.40), fingers(1, 0.05, -0.45)));
  o.hR = [0.28 - 0.05 * up, 0.15 + 0.30 * up, 0.03];
  o.hL = [-0.28 + 0.05 * up, 0.15 + 0.30 * up, 0.03];
  o.sR = o.sL = [0.02 * up, 0];
  o.hPitch = -0.10 * up;
  return o;
}, { bounce: 0.036, up: true, hip: 0.9 });

/** the cabbage patch: both fists round a big pot, leaning into it */
step("cabbage-patch", 8, [R(0, "step", 0.24, 0, 0.25), L(2, "lean", -0.24, 0, -0.25), R(4, "lean", 0.24, 0, 0.25), L(6, "lean", -0.24, 0, -0.25)], (p) => {
  const q = ((p % 8) + 8) % 8;
  const way = q < 4 ? 1 : -1;
  const a = (TAU * q) / 2;
  const o = over(BASE, P(palms(-1, 0, 0), elbows(0.9, -0.5, -0.3)));
  const x = 0.15 * Math.sin(a) * way, z = 0.30 + 0.10 * Math.cos(a);
  o.hR = [x + 0.055, -0.11, z];
  o.hL = [x - 0.055, -0.11, z];
  o.cYaw = 0.20 * Math.sin(a) * way;
  o.cPitch = 0.05 + 0.09 * Math.cos(a);
  o.hYaw = 0.08 * Math.sin(a) * way;
  return o;
}, { bounce: 0.026, hip: 1.0, sink: 0.055, over: 0.6 });

/** the sprinkler: one hand behind the head, the other arm ticking round; then all the way back */
step("sprinkler", 8, [R(0, "step", 0.20, 0, 0.3), L(1, "lean", -0.20), R(2, "lean", 0.20, 0, 0.3), L(3, "lean", -0.20), R(4, "lean", 0.20, 0, 0.3), L(5, "lean", -0.20), R(6, "lean", 0.20, 0, 0.3), L(7, "lean", -0.20)], (p) => {
  const q = ((p % 8) + 8) % 8;
  // six ticks from one side to the other, and back with a hiss
  const k = Math.floor(q), f = q - k;
  const tick = k < 6 ? (k + 0.0 + ease(Math.min(1, f / 0.35))) / 6 : 1 - ease((q - 6) / 1.9);
  const turn = 0.62 - 1.16 * tick;
  const o = over(BASE, P(hand(-1, [0.150, 0.235, -0.06], [-0.9, 0.1, 0.2], [1, 0.25, 0.1], [-0.7, 0.3, -0.62]), hand(1, [0.44, 0.03, 0.34], [-0.5, -0.6, 0.2], [0.6, -0.8, -0.2])));
  o.cYaw = turn * 0.75;
  o.yaw = turn * 0.35;
  o.hYaw = turn * 0.2;
  return o;
}, { bounce: 0.028, hip: 0.6, sink: 0.05, over: 0.35, turn: 0 });

/** the lawnmower: pull the cord twice, then push it along */
step("lawnmower", 8, [R(0, "step", 0.20, 0.03, 0.25), L(1, "lean", -0.17), R(2, "lean", 0.20, 0.03, 0.25), L(3, "lean", -0.17), R(4, "step", 0.11, 0.06), L(5, "step", -0.11, 0.06), R(6, "step", 0.11, 0), L(7, "step", -0.11, 0)], (p) => {
  const q = ((p % 8) + 8) % 8;
  const o = over(BASE, P(hand(-1, [0.13, -0.30, 0.36], [0, -1, 0.1], [0.8, -0.2, -0.3])));
  const pull = q < 4 ? 0.5 - 0.5 * Math.cos(Math.PI * q) : 0;
  const down: V3 = [-0.02, -0.40, 0.36], up: V3 = [0.36, 0.08, -0.02];
  o.hR = down.map((v, i) => v + (up[i]! - v) * pull) as V3;
  o.pR = [-0.8, -0.3, 0.3];
  o.eR = [1, 0.2, -0.7];
  o.cPitch = 0.24 - 0.22 * pull;
  o.cYaw = -0.20 + 0.45 * pull;
  const push = q > 3.2 ? ease((q - 3.2) / 0.8) * (q > 7.5 ? 1 - ease((q - 7.5) / 0.5) : 1) : 0;
  if (push > 0) blendArms(o, P(both(0.17, -0.20, 0.42 + 0.03 * Math.cos(TAU * q)), palms(0, -1, 0.2), elbows(0.7, -0.6, -0.3), { cPitch: 0.10, cYaw: 0 }), push);
  return o;
}, { bounce: 0.030, hip: 0.6, sink: 0.04, over: 0.5 });

/** the shopping cart: push it along, reach up for something, drop it in */
step("shopping-cart", 8, [...march(0), ...later(march(0), 2), ...later(march(0), 4), ...later(march(0), 6)], (p) => {
  const q = ((p % 8) + 8) % 8;
  const o = over(BASE, P(both(0.15, -0.20, 0.38), palms(0, -1, 0.2), elbows(0.7, -0.7, -0.3)));
  // 1: something off the top shelf, 2: in it goes; 3: off the one below, 4: in; then the other hand
  const n = Math.floor((q + 1) / 2) % 4;
  const side: 1 | -1 = n < 2 ? 1 : -1;
  const out = ease(1 - Math.abs(((q + 1) % 2) - 1));
  blendArms(o, P(hand(side, [0.50, n % 2 ? 0.06 : 0.30, 0.22], [-0.6, 0, 0.7], [0.5, -0.9, -0.2]), { cRoll: -0.08 * side, hYaw: 0.34 * side, cYaw: 0.10 * side }), out);
  return o;
}, { bounce: 0.024, hip: 0.5, turn: 0.2 });

/** the swim: four strokes of front crawl, then down under the water holding your nose, and up */
step("swim", 8, [R(0, "step", 0.21, 0, 0.2), L(1, "lean", -0.21), R(2, "lean", 0.21, 0, 0.2), L(3, "lean", -0.21), R(4, "lean", 0.21, 0, 0.2), L(5, "lean", -0.21), R(6, "lean", 0.21, 0, 0.2), L(7, "lean", -0.21)], (p) => {
  const q = ((p % 8) + 8) % 8;
  const o = over(BASE, P(palms(0, -1, 0.3), elbows(1, 0.1, -0.2)));
  const crawl = (a: number): V3 => {
    // over the top and forward, then down and back under
    const c = Math.cos(a), s = Math.sin(a);
    return [0.20 + 0.03 * s, 0.06 + 0.26 * s, 0.24 + 0.24 * c];
  };
  const a = Math.PI * (1 - q);
  const r = crawl(a), l = crawl(a + Math.PI);
  o.hR = r;
  o.hL = [-l[0], l[1], l[2]];
  o.cYaw = -0.16 * Math.cos(a);
  o.cRoll = 0.08 * Math.cos(a);
  const under = q > 3.5 ? ease((q - 3.5) / 0.5) * (q > 7.4 ? 1 - ease((q - 7.4) / 0.6) : 1) : 0;
  if (under > 0) {
    const wave = Math.sin(TAU * q);
    blendArms(o, P(hand(-1, [0.045, 0.045, 0.235], [-0.2, 0.2, -1], [0.8, -0.8, 0.1], [0.45, 0.88, -0.1]), hand(1, [0.17 + 0.05 * wave, 0.52, 0.06], [0, 0, 1], [1, 0, -0.2]), { cYaw: 0, cRoll: 0.05 * wave }), under);
  }
  return o;
}, { bounce: 0.022, hip: 1.1, sink: 0.05, over: 0.5 }, (p, o) => {
  const q = ((p % 8) + 8) % 8;
  // down for two counts, up for two
  o.py -= 0.20 * (q > 4 ? Math.sin((Math.PI * (q - 4)) / 4) ** 1.2 : 0);
});

/** the twist: on the balls of your feet, as if putting something out; down, and up again */
step("twist", 8, [R(0, "step", 0.13), L(0, "step", -0.13), L(7.5, "lean", -0.13)], (p) => {
  const a = Math.sin(Math.PI * (p + 0.5));
  const o = over(BASE, P(elbows(0.9, -0.5, -0.5), palms(-0.8, -0.4, 0)));
  // (the arms the other way, as if drying your back)
  o.hR = [0.24 - 0.10 * a, -0.17, 0.22 + 0.13 * a];
  o.hL = [-0.24 - 0.10 * a, -0.17, 0.22 - 0.13 * a];
  o.cYaw = -0.34 * a;
  o.yaw = 0.42 * a;
  o.hYaw = -0.06 * a;
  return o;
}, { bounce: 0.014, every: 0.5, hip: 0, turn: 0, sink: 0.05 }, (p, o) => {
  const q = ((p % 8) + 8) % 8;
  const a = Math.sin(Math.PI * (p + 0.5));
  o.py -= 0.15 * Math.sin((Math.PI * q) / 8) ** 2;
  o.pitch += 0.10 * Math.sin((Math.PI * q) / 8) ** 2;
  for (const [f, side] of [[o.fR, 1], [o.fL, -1]] as const) {
    f.yaw = side * 0.05 + 0.62 * a;
    f.pitch = -0.30;
    f.lift = 0;
  }
});

/** the floss: both arms over to one side, back, over again round you (one in front, one behind), and hold; then the other way */
const FLOSS = [1, -1, 1, 1, -1, 1, -1, -1];
step("floss", 4, [R(0, "step", 0.17), L(0, "step", -0.17), L(3.6, "lean", -0.17)], (p) => {
  // there on each half beat, on its way over the end of the one before
  const t = (((p * 2) % 8) + 8) % 8;
  const i = Math.floor(t), k = ease((t - i - 0.34) / 0.66);
  const x = FLOSS[i]! + (FLOSS[(i + 1) % 8]! - FLOSS[i]!) * k;
  // (the third swing of each three goes round behind you)
  const wrap = (n: number) => (n % 4 > 1 ? 1 : 0);
  const w = wrap(i) + (wrap((i + 1) % 8) - wrap(i)) * k;
  const r = Math.max(0, x), l = Math.max(0, -x);
  const o = over(BASE, P(palms(0, 0, -1), elbows(0.6, -0.1, -1)));
  // over to the right: the right arm out beside you (behind, when it wraps), the left across the front; and the other way round
  o.hR = [0.14 + 0.24 * r - 0.24 * l, -0.415, 0.14 + 0.06 * l - r * w * 0.30];
  o.hL = [-0.14 + 0.24 * r - 0.24 * l, -0.415, 0.14 + 0.06 * r - l * w * 0.30];
  o.px = -0.065 * x;
  o.roll = -0.13 * x;
  o.cRoll = 0.14 * x;
  return o;
}, { bounce: 0.012, hip: 0, sink: 0.035 });

/** a wave down through you, from the chest to the knees */
step("body-roll", 8, [R(0, "step", 0.20, 0.02, 0.2), L(2, "lean", -0.20), R(4, "lean", 0.20, 0.02, 0.2), L(6, "lean", -0.20)], (p) => {
  const a = Math.PI * p;
  const o = over(BASE, P(both(0.27, -0.33, 0.12), palms(-0.8, 0, 0.3), elbows(0.9, -0.2, -0.7)));
  o.hPitch = -0.16 * Math.sin(a + 0.7);
  o.cPitch = -0.20 * Math.sin(a);
  o.pitch = 0.20 * Math.sin(a - 1.0);
  o.pz = 0.055 * Math.sin(a - 1.3);
  o.py = -0.035 * (0.5 - 0.5 * Math.cos(a - 1.2));
  return o;
}, { bounce: 0.006, hip: 0.7, sink: 0.05, over: 0.45 });

/** kick, ball, change; kick, ball, change; walk, walk, back, together */
step("kick-ball-change", 8, [
  R(0, "kick", 0.09, 0.44, 0.1, 0.20), R(0.5, "step", 0.12, -0.10), L(1, "step", -0.11), R(2, "kick", 0.09, 0.44, 0.1, 0.20), R(2.5, "step", 0.12, -0.10), L(3, "step", -0.11),
  R(4, "step", 0.11, 0.24), L(5, "step", -0.11, 0.44), R(6, "step", 0.13, 0.10), L(7, "step", -0.11, 0),
], [
  [0, P(hand(-1, [0.12, -0.08, 0.34], [-0.9, 0, 0.1], [0.8, -0.7, 0]), hand(1, [0.32, -0.22, -0.08], [-1, 0, 0], [0.4, -0.1, -1])), "snap"],
  [1, P(FISTS), "smooth"],
  [2, P(hand(-1, [0.12, -0.08, 0.34], [-0.9, 0, 0.1], [0.8, -0.7, 0]), hand(1, [0.32, -0.22, -0.08], [-1, 0, 0], [0.4, -0.1, -1])), "snap"],
  [3, P(FISTS), "smooth"],
  [4, P(both(0.34, 0.02, 0.26), palms(0, -0.2, 1), elbows(0.8, -0.8, -0.1)), "smooth"],
  [5, P(both(0.42, 0.30, 0.18), palms(0, 0, 1), elbows(1, -0.4, -0.2)), "smooth"],
  [6, P(both(0.32, -0.16, 0.20), palms(-0.4, -0.4, 0.6), elbows(0.8, -0.6, -0.6)), "smooth"],
  ...meet(7, clapAt(0, -0.06, 0.30)),
], { bounce: 0.028, hip: 0.5, turn: 0.6 });

/** the running man: a step out in front as the other foot slides back, and the knee comes through */
const run: Fall[] = [];
for (let k = 0; k < 8; k++) {
  const [A, B2, x] = k % 2 === 0 ? [R, L, 0.11] : [L, R, -0.11];
  run.push(A(k, "step", x, 0.17), B2(k, "slide", -x, -0.25), B2(k + 0.5, "knee", -x * 0.95, 0.10, undefined, 0.27));
}
step("running-man", 8, run, (p) => {
  // both fists out as the foot lands, in between
  const out = 0.5 + 0.5 * Math.cos(TAU * p);
  const o = over(BASE, P(palms(0, -1, 0), elbows(0.8, -0.6, -0.4)));
  o.hR = [0.17, -0.15 + 0.03 * out, 0.16 + 0.24 * out];
  o.hL = [-0.17, -0.15 + 0.03 * out, 0.16 + 0.24 * out];
  o.cPitch = 0.05;
  return o;
}, { bounce: 0.045, hip: 0.2, turn: 0.25, sink: 0.035, over: 0.15 });

/** 曳步 T: the standing foot swivels you along, heel, toe, heel, toe, the other one tapping and lifting; it steps down to change sides */
const tstep: Fall[] = [];
for (let k = 0; k < 4; k++) {
  const x = -0.28 + 0.12 * k;
  tstep.push(L(k, "swivel", x, 0, 0.45), R(k, "touch", x + 0.30, 0.0, 0.9), L(k + 0.5, "swivel", x + 0.06, 0, -0.55), R(k + 0.5, "knee", x + 0.25, 0.07, 0.25, 0.22));
}
step("t-step", 8, [...tstep.filter((f) => f.at !== 3.5), R(3.5, "step", 0.27, 0, 0.2), ...later(mirrored(tstep), 4).filter((f) => f.at !== 7.5), L(7.5, "step", -0.27, 0, -0.2)], (p) => {
  const q = ((p % 8) + 8) % 8;
  const side = q < 4 ? 1 : -1;
  const out = 0.5 + 0.5 * Math.cos(TAU * p);
  const o = over(BASE, P(both(0.24 + 0.20 * out, -0.16 + 0.05 * out, 0.20), palms(0, -1, 0.2), elbows(0.8, -0.5, -0.5)));
  o.hYaw = 0.14 * side;
  return o;
}, { bounce: 0.030, hip: 0.4, turn: 0 });

/** Arms (and whatever else) towards another part, by k. */
export function blendArms(o: Pose, part: Part, k: number) {
  const to = over(o, part);
  for (const f of ["hR", "hL", "pR", "pL", "eR", "eL", "qR", "qL"] as const) o[f] = o[f].map((v, i) => v + (to[f][i]! - v) * k) as V3;
  for (const f of ["cYaw", "cPitch", "cRoll", "hYaw", "hPitch", "hRoll", "yaw", "pitch", "roll", "px", "py", "pz"] as const) o[f] += (to[f] - o[f]) * k;
}

export const BASIC_ANIMS: Record<string, MoveAnim> = B;
