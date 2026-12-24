// What makes six of the songs themselves, as their own videos dance them (each looked at beat by beat in
// its official video, 2026-12-22, and made simple enough for a living room): Dynamite's fire and its hands
// behind the head, Gentleman's arrogant dance, Levitating's moon and stars, Waka Waka's joined palms and
// thrown arms, Uptown Funk's fanning and its pointed finger, and the wind man from Can't Stop the Feeling. Between them they dance the
// real steps (basics.ts). And three for the arms alone, for a dance in your chair: the hand jive and the
// disco roll. The words are in shared/steps.ts, where each comes from in docs/dance-along.md.
import { L, R, later } from "./footwork";
import { and, blendArms, facing, made, march, swap, twice } from "./basics";
import { AKIMBO, P, both, clapAt, ease, elbows, fingers, hand, palms, type MoveAnim } from "./kit";
import { BASE, keys, over, type Part, type Pose } from "./pose";

const H: Record<string, MoveAnim> = {};
const TAU = 2 * Math.PI;
const mod = (p: number, n = 8) => ((p % n) + n) % n;
/** up to 1 on the beat, down to 0 between */
const onBeat = (p: number) => 0.5 + 0.5 * Math.cos(TAU * p);
/** 0 before a, 1 from b on (eased) */
const from = (q: number, a: number, b: number) => ease((q - a) / (b - a));
/** the hips from side to side, one a beat: 1 is the screen's right */
const sway = (o: Pose, a: number, k = 1) => {
  o.px += 0.070 * a * k;
  o.roll += 0.14 * a * k;
  o.cRoll -= 0.165 * a * k;
  o.hRoll -= 0.05 * a * k;
};
/** a hand laid behind the head, the elbow out */
const BEHIND = (side: 1 | -1): Part => hand(side, [0.150, 0.235, -0.06], [-0.9, 0.1, 0.2], [1, 0.25, 0.1], [-0.7, 0.3, -0.62]);
const HIP = (side: 1 | -1): Part => hand(side, [0.205, -0.36, 0.0], [-1, 0, -0.1], [1, 0, -0.35], [-0.2, -0.5, 0.84]);

// ================================ Waka Waka

/** palms together at the chest, up on every beat, marching with the hips; on 5 and 6 both arms are thrown open */
H["waka-eh"] = made(8, [0, 2, 4, 6].flatMap((k) => later(march(0), k)), (p) => {
  const q = mod(p);
  const o = over(BASE, P(clapAt(0, -0.12 + 0.11 * onBeat(p), 0.255, 0.95), elbows(1, -0.3, -0.15), { hPitch: 0.04 - 0.08 * onBeat(p) }));
  const k = q < 3.5 ? 0 : q < 4 ? from(q, 3.5, 4) ** 1.4 : q < 5 ? 1 - 0.5 * Math.sin(Math.PI * (q - 4)) ** 2 : 1 - from(q, 5, 5.7);
  if (k > 0) blendArms(o, P(both(0.47, 0.42, 0.12), palms(-0.1, 0.15, 1), elbows(0.9, -0.4, -0.2), { hPitch: -0.16, cPitch: -0.06 }), k);
  return o;
}, { bounce: 0.030, hip: 1.5, turn: 0.2 });

/** half turned to one side, the hands up over the head, the hips pushed back on every beat; then the other side */
H["waka-hips"] = made(8, [
  R(0, "step", 0.09, -0.09, 0.85), L(1, "step", -0.08, 0.08, 0.85), R(2, "step", 0.09, -0.09, 0.85), L(3, "step", -0.08, 0.08, 0.85),
  R(4, "step", 0.08, 0.08, -0.85), L(5, "step", -0.09, -0.09, -0.85), R(6, "step", 0.08, 0.08, -0.85), L(7, "step", -0.09, -0.09, -0.85),
], (p) => {
  const w = 0.045 * Math.sin(TAU * p);
  const o = over(BASE, P(palms(-0.7, 0, 0.7), elbows(1, 0.1, 0.05)));
  o.hR = [0.17 + w, 0.50, 0.05 + 0.03 * onBeat(p)];
  o.hL = [-0.17 + w, 0.50, 0.05 + 0.03 * onBeat(p)];
  return o;
}, { bounce: 0.030, hip: 0.6, turn: 0, sink: 0.03 }, (p, o) => {
  const q = mod(p);
  const a = 0.85 * (q < 3.4 ? 2 * from(q, -0.6, 0.4) - 1 : q < 7.4 ? 1 - 2 * from(q, 3.4, 4.4) : 2 * from(q, 7.4, 8.4) - 1);
  o.yaw += a;
  // back on the beat, forward between
  const k = -0.055 * Math.cos(TAU * p);
  o.px += Math.sin(a) * k;
  o.pz += Math.cos(a) * k;
  o.pitch += 0.10 + 0.14 * onBeat(p);
  o.cPitch += 0.02 - 0.10 * onBeat(p);
  o.hYaw -= 0.6 * a;
  o.hPitch -= 0.10;
});

/** low, leaning forward: stamp from foot to foot, both arms swinging over to that side */
H["waka-stomp"] = made(2, [R(0, "stomp", 0.23, 0.03, 0.32), L(1, "stomp", -0.23, 0.03, -0.32)], (p) => {
  const a = Math.cos(Math.PI * p);
  const o = over(BASE, P(palms(0, -0.9, 0.4), elbows(0.8, -0.6, -0.5), { cPitch: 0.20, hPitch: -0.20, cYaw: 0.24 * a, hYaw: -0.12 * a }));
  const near = 0.5 + 0.5 * a, far = 1 - near;
  o.hR = [0.02 + 0.44 * near, -0.17 + 0.12 * near, 0.35 - 0.17 * near];
  o.hL = [-0.02 - 0.44 * far, -0.17 + 0.12 * far, 0.35 - 0.17 * far];
  return o;
}, { bounce: 0.045, hip: 0.8, turn: 0.2, sink: 0.085 });

// ================================ Gentleman

const WIDE = [R(0, "step", 0.27, 0, 0.36), L(1, "lean", -0.27, 0, -0.36), R(2, "lean", 0.27, 0, 0.36), L(3, "lean", -0.27, 0, -0.36), R(4, "lean", 0.27, 0, 0.36), L(5, "lean", -0.27, 0, -0.36), R(6, "lean", 0.27, 0, 0.36), L(7, "lean", -0.27, 0, -0.36)];
/** the arrogant dance: one arm folded, its hand under the other elbow, that one's hand at the chin, and the hips swing */
H["gm-arrogant"] = made(8, WIDE, [
  [0, P(hand(1, [0.075, -0.075, 0.205], [-0.55, 0.05, -0.85], [0.35, -1, 0.2], [-0.38, 0.92, 0.02]), hand(-1, [-0.105, -0.245, 0.215], [0, 0.55, -0.85], [0.7, -0.75, -0.1]), { cPitch: -0.05, hPitch: -0.12, hYaw: 0.10 }), "smooth"],
], { bounce: 0.014, hip: 0.3, sink: 0.07, over: 0.5 }, (p, o) => sway(o, Math.cos(Math.PI * p), 1.15));

/** the same hips, both hands up beside the head, snapping on every beat */
H["gm-snap"] = made(8, WIDE, (p) => {
  const k = onBeat(p);
  const o = over(BASE, P(both(0.285 + 0.03 * k, 0.17 + 0.05 * k, 0.12), palms(-0.55, 0.05, 0.85), elbows(1, -0.55, -0.1), { cPitch: -0.04, hPitch: -0.10 }));
  return o;
}, { bounce: 0.018, hip: 0.3, sink: 0.07, over: 0.5 }, (p, o) => sway(o, Math.cos(Math.PI * p), 1.15));

/** round to show your back, the hips swinging, and round again to the front */
H["gm-turn"] = made(8, [
  R(0, "step", 0.10, -0.12, Math.PI * 0.6), L(1, "step", 0.15, 0.02, Math.PI), R(2, "step", -0.15, 0, Math.PI), L(3, "lean", 0.15, 0.02, Math.PI),
  R(4, "step", -0.10, 0.12, Math.PI * 1.6), L(5, "step", -0.15, -0.02, TAU), R(6, "step", 0.15, 0, TAU + 0.2), L(7, "lean", -0.15, -0.02, TAU),
], [[0, P(AKIMBO, { cPitch: -0.04 }), "smooth"]], { bounce: 0.014, hip: 0.4, turn: 0, sink: 0.03 }, (p, o) => {
  const q = mod(p);
  const a = Math.PI * (q < 3.5 ? from(q, -0.45, 1.5) : q < 7.55 ? 1 + from(q, 3.55, 5.5) : from(q, 7.55, 9.5));
  sway(o, Math.cos(Math.PI * p), 0.9);
  facing(o, a);
  // looking back over a shoulder at everyone
  o.hYaw += 0.85 * Math.sin(Math.PI * Math.min(1, Math.max(0, (q - 0.6) / 3.6))) ** 0.7 * (q < 4.2 ? 1 : 0) - 0.7 * (q > 4.2 && q < 5.6 ? Math.sin(Math.PI * ((q - 4.2) / 1.4)) : 0);
  if (q > 7.55) o.turn = a;
});

// ================================ Dynamite

const CHEST: Part = P(both(0.085, -0.10, 0.245), palms(-0.6, 0, -0.7), elbows(0.9, -0.6, -0.2));
const FIRE: Part = P(hand(1, [0.45, 0.30, 0.16], [-0.1, 0.1, 1], [0.8, -0.5, -0.3]), hand(-1, [0.40, -0.34, 0.0], [-0.4, -0.2, 0.8], [0.5, -0.3, -1]), { cRoll: -0.10, cYaw: 0.10, hYaw: 0.18, hPitch: -0.08 });
/** four steps on the spot, the chest opening to one arm and the other; then a long lunge each way, that arm sweeping up past the brow */
H["dyn-fire"] = made(8, [R(0, "step", 0.12), L(1, "step", -0.12), R(2, "step", 0.12), L(3, "step", -0.12), R(4, "step", 0.32, 0.02, 0.40), L(6, "step", -0.24, 0.02, -0.40)], [
  [0, CHEST, "snap"],
  [1, P(CHEST, hand(1, [0.52, 0.02, 0.14], [0, 0.4, 0.9], [0.5, -0.9, -0.3]), { cYaw: 0.10, hYaw: 0.16 }), "snap"],
  [2, CHEST, "snap"],
  [3, P(CHEST, hand(-1, [0.52, 0.02, 0.14], [0, 0.4, 0.9], [0.5, -0.9, -0.3]), { cYaw: -0.10, hYaw: -0.16 }), "snap"],
  [3.5, P(CHEST, hand(1, [0.02, 0.10, 0.27], [-0.2, 0, -1], [0.9, -0.3, 0])), "smooth"],
  [4, FIRE, "hit"],
  [5.3, FIRE, "smooth"],
  [5.6, P(CHEST, hand(-1, [0.02, 0.10, 0.27], [-0.2, 0, -1], [0.9, -0.3, 0])), "smooth"],
  [6, swap(FIRE), "hit"],
  [7.3, swap(FIRE), "smooth"],
], { bounce: 0.030, hip: 0.8, sink: 0.02 }, (p, o) => {
  const q = mod(p);
  // down into the lunges
  o.py -= 0.055 * (Math.max(0, Math.sin(Math.PI * Math.min(1, Math.max(0, (q - 3.6) / 2)))) + Math.max(0, Math.sin(Math.PI * Math.min(1, Math.max(0, (q - 5.6) / 2)))));
});

/** both hands behind the head, rocking; two punches down; hands by the ears; open wide, and a kick */
H["dyn-head"] = made(8, [R(0, "step", 0.27, 0, 0.3), L(1, "lean", -0.24, 0, -0.3), R(2, "lean", 0.27, 0, 0.3), L(3, "lean", -0.24, 0, -0.3), R(4, "step", 0.14), L(5, "step", -0.13), R(6, "touch", 0.17, 0.02), R(7, "kick", 0.09, 0.58, 0.08, 0.40)], [
  [0, P(BEHIND(1), BEHIND(-1), { cRoll: -0.10, cPitch: -0.04 }), "snap"],
  [1, P(BEHIND(1), BEHIND(-1), { cRoll: 0.10, cPitch: -0.04 }), "smooth"],
  [2, P(hand(1, [0.0, -0.17, 0.36], [-0.2, -1, 0.1], [0.9, -0.4, -0.1]), hand(-1, [0.20, -0.08, 0.16], [-0.9, 0, 0.2], [0.6, -0.8, -0.6]), { cPitch: 0.10, cYaw: -0.14 }), "hit"],
  [3, P(hand(-1, [0.0, -0.17, 0.36], [-0.2, -1, 0.1], [0.9, -0.4, -0.1]), hand(1, [0.20, -0.08, 0.16], [-0.9, 0, 0.2], [0.6, -0.8, -0.6]), { cPitch: 0.10, cYaw: 0.14 }), "hit"],
  [4, P(both(0.29, 0.17, 0.12), palms(-0.3, 0, 1), elbows(1, -0.5, -0.1), { hRoll: 0.06 }), "snap"],
  [5, P(both(0.29, 0.21, 0.12), palms(-0.3, 0, 1), elbows(1, -0.5, -0.1), { hRoll: -0.06 }), "snap"],
  [6, P(both(0.56, 0.06, 0.08), palms(0, 0.2, 1), elbows(0.4, -0.9, -0.4), { cPitch: -0.05 }), "snap"],
  [7, P(both(0.40, 0.44, 0.08), palms(-0.1, 0.1, 1), elbows(1, -0.1, -0.2), { cPitch: -0.12, hPitch: -0.05 }), "hit"],
], { bounce: 0.028, hip: 1.0, sink: 0.03 });

// ================================ Levitating

const TOUCHES = [...and([R(0, "step", 0.20), L(1, "touch", 0.04, 0.02)], 2), ...later(and([R(0, "step", 0.20), L(1, "touch", 0.04, 0.02)], 2), 4)];
/** palms pressing the air down by the hips, the shoulders shimmying; then a hand out in front, back to the chest, to the side, and up to the sky */
H["lev-moon"] = made(8, TOUCHES, (p) => {
  const q = mod(p);
  const k = onBeat(p);
  const o = over(BASE, P(both(0.31, -0.35 - 0.035 * k, 0.15), palms(-0.1, -1, 0.15), fingers(0.5, 0.05, 0.85), elbows(0.9, -0.1, -0.7), { hPitch: -0.04 }));
  const s = Math.sin(2 * TAU * p) * (q < 3.6 ? 1 : 0);
  o.sR = [0.018 * s, 0.032 * s];
  o.sL = [-0.018 * s, -0.032 * s];
  const left = HIP(-1);
  for (const [at, part] of [
    [4, P(left, hand(1, [0.09, 0.03, 0.51], [0, -1, 0.15], [0.7, -0.9, 0]), { cYaw: -0.12, hPitch: 0.02 })],
    [5, P(left, hand(1, [0.05, -0.09, 0.225], [-0.2, 0, -1], [0.8, -0.7, 0]), { hPitch: 0.06 })],
    [6, P(left, hand(1, [0.53, 0.06, 0.18], [0, 0, 1], [0.4, -1, -0.2]), { cYaw: 0.12, hYaw: 0.22 })],
    [7, P(left, hand(1, [0.33, 0.49, 0.10], [-0.2, 0, 1], [1, -0.2, -0.2]), { cRoll: -0.08, hYaw: 0.22, hPitch: -0.20 })],
  ] as const) {
    // (each stays until the next is there; from the sky the hand comes down again for 1)
    const on = from(q, at - 0.55, at) * (1 - from(q, 7.45, 8));
    if (on > 0) blendArms(o, part, on);
  }
  return o;
}, { bounce: 0.028, hip: 1.1 });

const TURN4 = (at: number) => [
  R(at, "step", 0.02, -0.12, 0.45 * Math.PI), L(at + 1, "step", 0.12, 0.02, 0.95 * Math.PI), R(at + 2, "step", 0, 0.12, 1.5 * Math.PI), L(at + 3, "step", -0.12, 0, TAU - 0.14),
];
/** one hand behind the head, one on the hip, and sway; then once round on four steps, a finger up to the sky */
H["lev-need"] = made(8, [R(0, "step", 0.22, 0, 0.25), L(1, "lean", -0.16, 0, -0.25), R(2, "lean", 0.22, 0, 0.25), L(3, "lean", -0.16, 0, -0.25), ...TURN4(4)], [
  [0, P(BEHIND(1), HIP(-1), { cRoll: 0.04, hPitch: -0.06 }), "smooth"],
  [3, P(BEHIND(1), HIP(-1), { cRoll: 0.04, hPitch: -0.06 }), "smooth"],
  [4, P(hand(1, [0.17, 0.53, 0.06], [-0.4, 0, 0.9], [1, 0, -0.2]), HIP(-1), { hPitch: -0.12 }), "smooth"],
  [7, P(hand(1, [0.17, 0.53, 0.06], [-0.4, 0, 0.9], [1, 0, -0.2]), HIP(-1), { hPitch: -0.12 }), "smooth"],
], { bounce: 0.022, hip: 1.2, turn: 0 }, (p, o) => {
  const q = mod(p);
  if (q > 3.4 && q < 7.99) {
    facing(o, TAU * ease((q - 3.45) / 3.75));
    o.hYaw -= 0.7 * Math.sin(o.turn);
  }
});

/** palms up, the air under them lifting you, and slowly down again */
H["lev-float"] = made(8, [R(0, "step", 0.20, 0.02), L(2, "touch", 0.03, 0.03), L(4, "step", -0.20, 0.02), R(6, "touch", -0.03, 0.03)], (p) => {
  const q = mod(p);
  // up over three counts, down over the next ones
  const k = q < 4 ? from(q, 0, 3.2) : 1 - from(q, 4, 7.4);
  const up = q < 4 ? 1 : -1;
  const o = over(BASE, P(both(0.27 + 0.10 * k, -0.29 + 0.70 * k, 0.27 - 0.13 * k), palms(0, up * (0.95 - 0.5 * k), 0.3 + 0.5 * k), fingers(0.45, 0.2 + 0.3 * k, 0.8 - 0.4 * k), elbows(0.8, -0.7, -0.3), { cPitch: 0.05 - 0.12 * k, hPitch: -0.16 * k }));
  return o;
}, { bounce: 0.016, every: 2, up: true, hip: 0.9 });

/** a long step to the side with the arms out like wings, beating once; in, and hug yourself */
H["lev-fly"] = made(8, and([R(0, "step", 0.32, 0.03, 0.34), L(2, "touch", 0.10, 0.03)], 4), twice([
  [0, P(both(0.55, 0.16, 0.02), palms(0, -0.8, 0.6), elbows(0.5, 0.1, -1), { cRoll: -0.05, hYaw: 0.14, cPitch: -0.05 }), "snap"],
  [0.6, P(both(0.55, -0.06, 0.06), palms(0, -0.8, 0.6), elbows(0.5, 0.1, -1), { cRoll: -0.05, hYaw: 0.14 }), "smooth"],
  [1.2, P(both(0.55, 0.14, 0.02), palms(0, -0.8, 0.6), elbows(0.5, 0.1, -1), { cRoll: -0.05, hYaw: 0.14, cPitch: -0.05 }), "smooth"],
  [2, P(both(-0.05, -0.07, 0.24), palms(-0.2, 0, -1), elbows(0.9, -0.6, 0.1), { hYaw: 0.04, hPitch: 0.06 }), "smooth"],
  [3, P(both(0.12, -0.10, 0.25), palms(-0.4, 0, -0.9), elbows(0.9, -0.7, -0.1)), "smooth"],
], 4), { bounce: 0.026, hip: 0.8 });

// ================================ Uptown Funk

/** bent low, fanning yourself; up with the arms, and brush your shoulders off */
H["uf-hot"] = made(8, [R(0, "step", 0.21, 0.04, 0.32), L(1, "step", -0.21, 0.04, -0.32), R(2, "step", 0.21, 0.04, 0.32), L(3, "step", -0.21, 0.04, -0.32), R(4, "step", 0.17), L(5, "step", -0.15), R(6, "touch", 0.17, 0.03)], (p) => {
  const q = mod(p);
  const f = Math.sin(2 * TAU * p);
  const o = over(BASE, P(palms(-0.2, -0.95, 0.2), elbows(0.9, -0.3, -0.5)));
  o.hR = [0.17 + 0.045 * f, -0.27 - 0.025 * Math.abs(f), 0.33];
  o.hL = [-0.17 + 0.045 * f, -0.27 - 0.025 * Math.abs(f), 0.33];
  const low = q < 3.5 ? 1 : q < 4 ? 1 - from(q, 3.5, 4) : from(q, 7.5, 8);
  o.pitch = 0.30 * low;
  o.cPitch = 0.20 * low;
  o.hPitch = -0.34 * low;
  o.py = -0.085 * low;
  const upp = from(q, 3.5, 4) ** 1.3 * (1 - from(q, 5.3, 6));
  if (upp > 0) blendArms(o, P(both(0.44, 0.43, 0.08), palms(-0.1, 0.1, 1), elbows(0.9, -0.4, -0.2)), upp);
  for (const [at, side] of [[6, 1], [7, -1]] as const) {
    const k = from(q, at - 0.5, at) * (1 - from(q, at + 0.35, at + 0.85));
    if (k <= 0) continue;
    // over the other shoulder and off it
    const off = from(q, at - 0.1, at + 0.45);
    blendArms(o, P(hand(side, [-0.17 - 0.09 * off, 0.015 - 0.02 * off, 0.205 + 0.02 * off], [-0.15, -0.35, -1], [0.7, -0.75, 0.2]), hand(-side as 1 | -1, [0.27, -0.33, 0.08], [-0.8, 0, 0.3], [0.5, -0.3, -1]), { hYaw: -0.26 * side, cYaw: -0.06 * side }), k);
  }
  return o;
}, { bounce: 0.032, hip: 0.8 });

/** a slide each way; then the arms open, two fingers at your eyes, and at them */
const LOWS: Part = P(both(0.24, -0.33, 0.16), palms(-0.7, -0.4, 0.3), elbows(0.7, -0.3, -0.8));
const SWUNG: Part = P(hand(1, [0.43, 0.0, 0.20], [-0.4, -0.3, 0.8], [0.6, -0.9, -0.2]), hand(-1, [-0.04, -0.09, 0.33], [-0.2, -0.6, 0.6], [0.8, -0.6, 0]), { cRoll: -0.06, hYaw: 0.18, hRoll: -0.06 });
const OPENED: Part = P(both(0.53, -0.06, 0.18), palms(0, 0.75, 0.6), elbows(0.4, -1, -0.2), { cPitch: -0.05, hPitch: -0.08 });
const EYES: Part = P(hand(1, [0.085, 0.020, 0.275], [-0.15, 0, -1], [0.8, -0.8, 0], [-0.20, 0.95, -0.2]), HIP(-1), { hPitch: 0.04 });
H["uf-watch"] = made(8, [R(0, "step", 0.30, 0.02), L(1, "touch", 0.09, 0.03), L(2, "step", -0.22, 0.02), R(3, "touch", -0.01, 0.03), R(4, "step", 0.24, 0, 0.25), L(5, "lean", -0.22, 0, -0.25), R(6, "lean", 0.24, 0, 0.25), L(7, "lean", -0.22, 0, -0.25)], [
  [0, LOWS, "smooth"],
  [1, SWUNG, "hit"],
  [2, LOWS, "smooth"],
  [3, swap(SWUNG), "hit"],
  [4, OPENED, "snap"],
  [5.2, OPENED, "smooth"],
  [6, EYES, "snap"],
  [6.45, EYES, "smooth"],
  [7, P(hand(1, [0.10, 0.03, 0.51], [0, -1, 0.1], [0.7, -0.9, 0]), HIP(-1), { cPitch: 0.06, cYaw: -0.12 }), "hit"],
  [7.4, P(hand(1, [0.10, 0.03, 0.51], [0, -1, 0.1], [0.7, -0.9, 0]), HIP(-1), { cPitch: 0.06, cYaw: -0.12 }), "smooth"],
], { bounce: 0.030, hip: 1.1 });

const SNAP: Part = P(hand(1, [0.42, 0.02, 0.21], [-0.4, -0.2, 0.9], [0.6, -0.9, -0.2]), hand(-1, [-0.05, -0.08, 0.33], [-0.2, -0.6, 0.6], [0.8, -0.6, 0]), { cRoll: -0.07, cYaw: 0.10, hYaw: 0.16, hRoll: -0.08 });
/** the band's own step: out to the side, tap behind, both arms swinging over with a snap */
H["uf-snap"] = made(4, and([R(0, "step", 0.25, 0.02, 0.2), L(1, "toe", 0.09, -0.15, -0.35)], 2), [
  [0, P(both(0.23, -0.35, 0.15), palms(-0.7, -0.4, 0.3), elbows(0.7, -0.3, -0.8), { cPitch: 0.06 }), "smooth"],
  [1, SNAP, "hit"],
  [2, P(both(0.23, -0.35, 0.15), palms(-0.7, -0.4, 0.3), elbows(0.7, -0.3, -0.8), { cPitch: 0.06 }), "smooth"],
  [3, swap(SNAP), "hit"],
], { bounce: 0.036, hip: 0.9 });

// ================================ Can't Stop the Feeling

/** the wind man outside the car wash: the arms loose overhead, blown from side to side; he folds up, and shoots up again */
H["cs-tube"] = made(8, [R(0, "step", 0.17, 0, 0.2), L(1, "lean", -0.17, 0, -0.2), R(2, "lean", 0.17, 0, 0.2), L(3, "lean", -0.17, 0, -0.2), R(4, "lean", 0.17, 0, 0.2), L(5, "lean", -0.17, 0, -0.2), R(6, "lean", 0.17, 0, 0.2), L(7, "lean", -0.17, 0, -0.2)], (p) => {
  const q = mod(p);
  const a = Math.cos(Math.PI * p), b = Math.cos(Math.PI * p - 1.0);
  const o = over(BASE, P(palms(-0.1, 0, 1), elbows(1, -0.1, -0.1), { roll: 0.08 * a, cRoll: -0.30 * a, hRoll: 0.12 * b - 0.05 * a, px: -0.02 * a }));
  const w = 0.03 * Math.sin(TAU * p + 0.8);
  o.hR = [0.27 + 0.15 * b, 0.47 - 0.10 * Math.max(0, b) + w, 0.06 + 0.05 * Math.sin(Math.PI * p)];
  o.hL = [-0.27 + 0.15 * b, 0.47 - 0.10 * Math.max(0, -b) - w, 0.06 - 0.05 * Math.sin(Math.PI * p)];
  // 7: the wind's gone; 8: and there it is again
  const k = from(q, 5.5, 6.1) * (1 - from(q, 6.55, 7.05) ** 1.4);
  if (k > 0) blendArms(o, P(both(0.17, -0.44, 0.27), palms(-0.3, -0.2, -0.9), elbows(0.8, 0.2, 0.2), { pitch: 0.34, cPitch: 0.46, hPitch: 0.30, cRoll: 0, roll: 0, py: -0.09 }), k);
  return o;
}, { bounce: 0.030, hip: 0.5, sink: 0.03, over: 0.4 });

// ================================ sitting down: the arms alone

const arms = (list: [number, Part, ("hit" | "smooth" | "snap")?][], groove = 0.55, extra?: MoveAnim["extra"]): MoveAnim => ({ len: 8, groove, pose: keys(BASE, 8, list), ...(extra ? { extra } : {}) });
const PAT: Part = P(both(0.135, -0.475, 0.215), palms(-0.1, -0.5, -0.85), elbows(0.9, -0.1, -0.6), { cPitch: 0.08 });
const LIFT: Part = P(both(0.15, -0.36, 0.30), palms(-0.1, -0.8, -0.4), elbows(0.9, -0.2, -0.5));
const JCLAP = clapAt(0, -0.15, 0.30);
const JOPEN: Part = P(both(0.14, -0.16, 0.30), palms(-1, 0, 0.1), fingers(0.1, 0.6, 0.78), elbows(0.7, -0.7, -0.3));
/** one hand sliced over the other, palms down; `top` 1: the screen-right one's above */
const SLICE = (top: 1 | -1, k: number): Part => P({ hR: [-0.07 * k + 0.20 * (1 - k), -0.12 + 0.035 * top, 0.32], hL: [0.07 * k - 0.20 * (1 - k), -0.12 - 0.035 * top, 0.32] }, palms(0, -1, 0.05), fingers(-0.35, 0, 0.9), elbows(0.95, -0.35, -0.2));
/** the hand jive: thighs, thighs, clap, clap, slice over, over, under, under */
H["hand-jive-1"] = arms([
  [0, PAT, "hit"], [0.5, LIFT], [1, PAT, "hit"], [1.6, JOPEN],
  [2, JCLAP, "hit"], [2.5, JOPEN], [3, JCLAP, "hit"], [3.5, SLICE(1, 0)],
  [4, SLICE(1, 1), "hit"], [4.5, SLICE(1, 0)], [5, SLICE(1, 1), "hit"], [5.5, SLICE(-1, 0)],
  [6, SLICE(-1, 1), "hit"], [6.5, SLICE(-1, 0)], [7, SLICE(-1, 1), "hit"], [7.5, LIFT],
]);
/** a fist knocked on the other */
const STACK = (top: 1 | -1, up: number): Part => P({ hR: [0.012, -0.125 + top * 0.052 + (top > 0 ? up : 0), 0.29], hL: [-0.012, -0.125 - top * 0.052 + (top < 0 ? up : 0), 0.29] }, palms(-1, 0, -0.1), elbows(0.9, -0.5, -0.2));
const HITCH = (side: 1 | -1, out: number): Part => P(hand(side, [0.27 + 0.02 * out, -0.02 + 0.06 * out, 0.16 - 0.10 * out], [-0.9, 0.1, -0.2], [0.4, -1, -0.1], [0.15, 0.9, 0.35]), HIP(-side as 1 | -1), { hYaw: 0.16 * side * out, cYaw: 0.06 * side });
/** and on: fist on fist, twice each way, then a thumb over the shoulder, twice each side */
H["hand-jive-2"] = arms([
  [0, STACK(1, 0), "hit"], [0.5, STACK(1, 0.055)], [1, STACK(1, 0), "hit"], [1.5, STACK(-1, 0.06)],
  [2, STACK(-1, 0), "hit"], [2.5, STACK(-1, 0.055)], [3, STACK(-1, 0), "hit"], [3.5, HITCH(1, 0)],
  [4, HITCH(1, 1), "hit"], [4.5, HITCH(1, 0)], [5, HITCH(1, 1), "hit"], [5.6, HITCH(-1, 0)],
  [6, HITCH(-1, 1), "hit"], [6.5, HITCH(-1, 0)], [7, HITCH(-1, 1), "hit"], [7.6, STACK(1, 0.06)],
]);
const UPP: Part = P(hand(1, [0.38, 0.46, 0.12], [0, 0, 1], [1, 0.1, -0.2]), HIP(-1), { cRoll: -0.06, hYaw: 0.20, hPitch: -0.14 });
const DWN: Part = P(hand(1, [-0.14, -0.34, 0.29], [-0.1, 0, -1], [0.8, -0.3, 0]), HIP(-1), { cRoll: 0.05, cYaw: -0.14, hYaw: -0.10, hPitch: 0.08 });
const POINTS = keys(BASE, 8, [[4, UPP, "snap"], [5, DWN, "snap"], [6, UPP, "snap"], [7, DWN, "snap"], [7.6, DWN]]);
const DOWNED = over(BASE, DWN);
/** the disco roll: the forearms round each other for four, then point: up, down, up, down */
H["disco-roll"] = {
  len: 8,
  groove: 0.6,
  pose: (p) => {
    const q = mod(p);
    const roll = over(BASE, P(elbows(1, -0.45, -0.1), palms(0, 0, -1)));
    const a = TAU * p, r = 0.082, y = -0.20 + (q < 4 ? 0.20 * ease(q / 3.4) : 0);
    roll.hR = [-0.055, y + r * Math.sin(a), 0.29 + r * Math.cos(a)];
    roll.hL = [0.055, y - r * Math.sin(a), 0.29 - r * Math.cos(a)];
    roll.qR = [-1, 0, 0];
    roll.qL = [1, 0, 0];
    if (q <= 3.45) return q < 0.35 ? join(DOWNED, roll, 0.5 + 0.5 * ease(q / 0.35)) : roll;
    if (q < 4) return join(roll, POINTS(4), ease((q - 3.45) / 0.55));
    return q > 7.55 ? join(DOWNED, roll, 0.5 * ease((q - 7.55) / 0.45)) : POINTS(p);
  },
};
function join(a: Pose, b: Pose, k: number): Pose {
  const o = over(a, {});
  blendArms(o, b as Part, k);
  return o;
}

export const HIT_ANIMS: Record<string, MoveAnim> = H;
