// 江南Style as its video has it, scene by scene (looked at half a beat at a time, 2026-12-31): the deck chair, little
// PSY in the playground, the strut through the stable, arms thrown open in the storm of paper, a head on a shoulder
// in the sauna, "hey!", the disco on the bus, walking off from the explosion, the horse and the lasso, the hips on the hook,
// the dance-off in the car park, the man in the lift, the slow-motion rope in the subway, clapping and pointing in
// the disco, and everybody swaying low at the end. The horse is ridden the way they all ride it there: a knee is UP
// on every beat (R L R R, L R L L) and both feet are down between two. (Until then ours landed on the beat, half a
// beat out, and hardly left the floor.) Sides are the screen's, as everywhere: his right is the players' right.
import { L, R } from "../footwork";
import { AKIMBO, P, TAU, both, clapAt, elbows, fingers, hand, palms } from "../kit";
import { BASE, keys, type Part, type Pose, type V3 } from "../pose";
import { during, from, pulse, rock, routine, thump, wrap, type Hit } from "../routine";

const { D, move } = routine();
type Side = 1 | -1;

// ---------- the horse

/** which knee comes up on each count */
const RIDES: readonly Side[] = [1, -1, 1, 1, -1, 1, -1, -1];
/** a hop on every beat, one knee up on it, both feet down wide between two */
function ride(p: number, o: Pose) {
  const q = wrap(p);
  const near = Math.round(q);
  const t = q - near;
  const side = RIDES[near % 8]!;
  const up = Math.cos(Math.PI * t) ** 1.5;
  // (the hop: off the floor just before the beat, down on it)
  const hop = t < 0 ? Math.sin(Math.PI * Math.min(1, -t / 0.42)) : 0;
  const leg = (s: Side): Pose["fR"] => {
    const free = s === side;
    return { x: s * (0.225 + (free ? 0.03 * up : 0)), z: free ? 0.13 * up : 0, lift: free ? 0.3 * up : 0.028 * hop, yaw: s * 0.42, pitch: free ? -0.55 * up : -0.12 * hop };
  };
  o.fR = leg(1);
  o.fL = leg(-1);
  o.px = -0.085 * side * up;
  o.py = -0.115 + 0.075 * up + 0.02 * hop - 0.012 * thump(q);
  o.roll = 0.05 * side * up;
  o.cRoll -= 0.09 * side * up;
  o.cYaw += 0.1 * side * up;
  o.hRoll += 0.05 * side * up;
  o.cPitch += 0.05 + 0.05 * (1 - up);
  o.hPitch += 0.10 * (1 - up) - 0.05;
  o.sR = [o.sR[0] + 0.03 * up, o.sR[1]];
  o.sL = [o.sL[0] + 0.03 * up, o.sL[1]];
}
const PRINTS = RIDES.flatMap((s, i) => (s > 0 ? [L(i, "step", -0.225, 0, -0.42), R(i, "knee", 0.25, 0.13, 0.42)] : [R(i, "step", 0.225, 0, 0.42), L(i, "knee", -0.25, 0.13, -0.42)]));
/** the reins: wrists crossed in front of the chest, right over left, fists; tugged once a beat */
const REINS = (y: number, z = 0.36): Part => ({ hR: [-0.035, y, z], hL: [0.035, y - 0.03, z - 0.02], pR: [0, -0.8, 0.6], pL: [0, -0.8, 0.6], eR: [0.95, -0.35, -0.2], eL: [-0.95, -0.35, -0.2] });
move("horse-ride", PRINTS, {}, keys(BASE, 1, [[0, REINS(-0.17), "hit"], [0.5, REINS(-0.01, 0.39)]]), { shown: true, legs: ride });
const ACROSS = hand(-1, [-0.06, -0.09, 0.27], [0, -1, 0.2], [1, -0.05, 0]);
move("horse-lasso", PRINTS, {}, keys(BASE, 1, [[0, P(ACROSS, { eR: [1, 0.4, 0], pR: [0, -1, 0.2], hPitch: -0.08 })]]), {
  shown: true,
  legs: (p, o) => {
    ride(p, o);
    // the rope: once round over the head on every beat, the whole arm in it
    const a = TAU * p;
    o.hR = [0.15 + 0.17 * Math.cos(a), 0.52 + 0.03 * Math.sin(a), 0.06 + 0.17 * Math.sin(a)];
    o.hYaw += 0.09 * Math.cos(a);
  },
});
/** (slow motion, in the subway) the rope once round in four counts, the knee floating up under it; then the other side */
move("gs-subway", [L(0, "step", -0.2, 0, -0.32), R(0, "knee", 0.25, 0.14, 0.4), R(4, "step", 0.2, 0, 0.32), L(4, "knee", -0.25, 0.14, -0.4)], {}, () => ({ ...BASE }), {
  shown: true,
  legs: (p, o) => {
    const q = wrap(p);
    const side: Side = q < 4 ? 1 : -1;
    const u = (q % 4) / 4;
    const w = from(q % 4, 0, 0.7) * (1 - from(q % 4, 3.5, 4));
    const up = Math.sin(Math.PI * Math.min(1, Math.max(0, (u - 0.06) / 0.78))) ** 1.4;
    const a = TAU * (u * 1.25 - 0.12);
    const rope: V3 = [0.15 + 0.17 * Math.cos(a), 0.5 + 0.04 * Math.sin(a), 0.07 + 0.17 * Math.sin(a)];
    const h: V3 = [0.27 + (rope[0] - 0.27) * w, -0.2 + (rope[1] + 0.2) * w, 0.22 + (rope[2] - 0.22) * w];
    Object.assign(o, hand(side, h, [0, -0.6, 0.8], [1, 0.1, 0]), hand(-side as Side, [-0.06 * w + 0.27 * (1 - w), -0.09 - 0.11 * (1 - w), 0.26], [0, -1, 0.2], [1, -0.05, 0]));
    const leg = (s: Side): Pose["fR"] => (s === side ? { x: s * (0.2 + 0.05 * up), z: 0.14 * up, lift: 0.32 * up, yaw: s * 0.4, pitch: -0.5 * up } : { x: s * 0.2, z: 0, lift: 0, yaw: s * 0.32, pitch: 0 });
    o.fR = leg(1);
    o.fL = leg(-1);
    o.px = -0.1 * side * up;
    o.py = -0.09 + 0.06 * up;
    o.cRoll = -0.1 * side * up;
    o.hYaw = 0.16 * side * Math.cos(a) * w;
    o.hPitch = -0.1;
  },
});

// ---------- the deck chair, the playground, the stable

const BEHIND_HEAD = P(...([1, -1] as const).map((s) => hand(s, [0.155, 0.25, -0.05], [-0.9, 0.1, 0.2], [1, 0.25, 0.1], [-0.7, 0.3, -0.62])));
/** the hips out to a side, the trunk and the head over it the other way */
const hip = (s: Side, k = 1): Part => ({ px: 0.05 * s * k, roll: 0.06 * s * k, cRoll: -0.13 * s * k, hRoll: 0.1 * s * k });
const SWAY = rock(0.18, 0.2);
move("gs-lounge", rock(0.18, 0.2, 2), { bounce: 0.034, hip: 1.7, sink: 0.02 }, [[1, P(BEHIND_HEAD, hip(1), { hPitch: -0.2, cPitch: -0.06 })], [2, P(BEHIND_HEAD, hip(-1), { hPitch: -0.2, cPitch: -0.06 })]], { len: 2, quick: 0.62 });

/** elbows out, fists together at the chest; flung back, the chest popped out between them */
const CLOSED: Part = P(both(0.05, -0.10, 0.225), palms(0, -1, 0), elbows(1, 0.15, -0.1), { cPitch: 0.17, hPitch: 0.05 });
const POPPED: Part = P(both(0.185, -0.08, 0.15), palms(0, -1, 0), elbows(1, 0.12, -0.7), { cPitch: -0.17, hPitch: -0.08, pz: 0.03 });
const ROAR: Part = P(both(0.40, -0.09, 0.13), palms(0, -0.4, 0.9), elbows(1, 0.55, -0.1), { cPitch: 0.10, hPitch: -0.14, sR: [0.05, 0], sL: [0.05, 0] });
move("gangnam-bounce", SWAY, { bounce: 0.045, hip: 1, sink: 0.03 }, [
  ...[1, 2, 3, 4, 5].flatMap((c): Hit[] => [[c, P(POPPED, { cYaw: c % 2 ? 0.16 : -0.16 }), 0.3], [c + 0.5, CLOSED, 0.3]]), [6, POPPED, 0.3], [6.6, CLOSED, 0.3], [7, ROAR, 0.36], [7.5, P(ROAR, { cYaw: 0.18, hYaw: 0.1 }), 0.3], [8, P(ROAR, { cYaw: -0.18, hYaw: -0.1 }), 0.3],
]);

/** one arm swung across low, the other behind, the shoulder over it dipping */
const STRUT = (s: Side): Part => P(hand(-s as Side, [0.13, -0.27, 0.27], [-0.8, 0, -0.4], [0.9, -0.3, -0.6]), hand(s, [0.35, -0.33, -0.19], [-0.7, 0, 0.5], [0.8, 0.1, -0.7]), { cYaw: 0.2 * s, cRoll: -0.09 * s, hYaw: -0.14 * s, hPitch: -0.13, cPitch: -0.05 });
const walk = (steps: string, z: readonly number[], at = 0, w = 0.12) => [...steps].map((f, i) => (f === "R" ? R(at + i, "step", w, z[i]!, 0.22) : L(at + i, "step", -w, z[i]!, -0.22)));
move("gs-strut", walk("RLRLRLRL", [0.14, 0.28, 0.42, 0.42, 0.28, 0.16, 0.04, 0]), { bounce: 0.04, hip: 1.5, turn: 0.5, sink: 0.03 }, [1, 2, 3, 4, 5, 6, 7, 8].map((c): Hit => [c, STRUT(c % 2 ? 1 : -1)]), { quick: 0.7 });

const CROSSED: Part = P({ hR: [-0.12, -0.05, 0.24], hL: [0.12, -0.10, 0.28], pR: [0, 0, -1], pL: [0, 0, -1], eR: [1, -0.3, 0], eL: [-1, -0.3, 0] }, { cPitch: 0.10, hPitch: 0.05 });
const FLUNG: Part = P(both(0.53, -0.16, 0.10), palms(0, -0.4, 1), elbows(1, -0.4, -0.5), { cPitch: -0.12, hPitch: -0.12 });
const CHICKEN: Part = P(both(0.13, -0.27, 0.2), palms(0, -1, 0), elbows(1, 0.5, 0), { sR: [0.05, 0], sL: [0.05, 0], cPitch: 0.02 });
const DROPPED: Part = P(both(0.23, -0.43, 0.12), palms(-1, 0, 0.2), elbows(0.7, -0.2, -1), { cPitch: 0.08 });
move("gs-elbows", SWAY, { bounce: 0.04, hip: 1.1, sink: 0.03 }, [[1, P(CROSSED, { cYaw: 0.14 })], [2, FLUNG], [3, P(CHICKEN, { cRoll: -0.1 })], [4, DROPPED], [5, P(CROSSED, { cYaw: -0.14 })], [6, FLUNG], [7, P(CHICKEN, { cRoll: 0.1 })], [8, DROPPED]]);

// ---------- the storm, the sauna, "hey!"

const OPEN_TO = (s: Side): Part => P(both(0.62, 0.22, 0.0), palms(0, 0.2, 1), elbows(1, -0.3, -0.5), { cPitch: -0.2, hPitch: -0.22, cYaw: 0.28 * s, hYaw: 0.1 * s, cRoll: -0.08 * s });
const WRAPPED = (s: Side): Part => P({ hR: [-0.13, -0.10, 0.2], hL: [0.13, -0.15, 0.23], pR: [0.3, 0, -1], pL: [-0.3, 0, -1], eR: [1, -0.5, 0.1], eL: [-1, -0.5, 0.1] }, { cPitch: 0.16, hPitch: 0.16, cYaw: -0.18 * s });
move("gs-fling", [R(0, "step", 0.34, 0.08, 0.4), L(2, "touch", 0.12, 0.02), L(4, "step", -0.34, 0.08, -0.4), R(6, "touch", -0.12, 0.02)], { bounce: 0.03, hip: 0.8, sink: 0.02 }, [[1, OPEN_TO(1), 0.5], [2, OPEN_TO(1), 0.4], [3, WRAPPED(1), 0.6], [5, OPEN_TO(-1), 0.5], [6, OPEN_TO(-1), 0.4], [7, WRAPPED(-1), 0.6]]);

/** cheek on the hands, the head down on somebody's shoulder */
const CHEEK = (s: Side, k: number): Part => P(hand(s, [0.175, 0.05, 0.13], [-1, 0.2, 0.1], [0.8, -0.8, 0], [-0.25, 1, 0.1]), hand(-s as Side, [-0.14, 0.02, 0.15], [-1, 0.2, 0.1], [0.5, -1, 0.1], [-0.3, 0.9, 0.2]), { cRoll: -0.13 * s * k, hRoll: -0.3 * s * k, hYaw: -0.08 * s, px: 0.04 * s * k, hPitch: -0.05 });
move("gs-lean", [R(0, "step", 0.2, 0, 0.2), L(1, "touch", 0.0, 0.03), L(4, "step", -0.2, 0, -0.2), R(5, "touch", 0.0, 0.03)], { bounce: 0.032, hip: 1.3 }, [[1, CHEEK(1, 0.7), 0.6], [2, CHEEK(1, 1.15), 0.5], [3, CHEEK(1, 0.75), 0.5], [4, CHEEK(1, 1.15), 0.5], [5, CHEEK(-1, 0.7), 0.7], [6, CHEEK(-1, 1.15), 0.5], [7, CHEEK(-1, 0.75), 0.5], [8, CHEEK(-1, 1.15), 0.5]]);

const PUMP = (s: Side): Part => P(hand(s, [0.2, -0.06, 0.24], [-0.6, 0, 0.8], [0.8, -0.9, -0.2]), hand(-s as Side, [0.24, -0.27, 0.12], [-1, 0, 0.2], [0.8, -0.4, -0.8]), { cYaw: -0.12 * s, cRoll: -0.05 * s });
const HEY = (s: Side): Part => P(hand(s, [0.43, 0.2, 0.40], [0, -0.4, 1], [1, 0, -0.3]), hand(-s as Side, [0.2, -0.375, 0.0], [-1, 0, -0.1], [1, 0, -0.35], [-0.2, -0.5, 0.84]), { px: 0.04 * s, cYaw: -0.16 * s, hPitch: -0.14, cRoll: -0.06 * s, py: -0.03 });
move("hey-point", [R(0, "step", 0.15), L(1, "step", -0.15), R(2, "touch", 0.13, 0.02), R(3, "step", 0.40, 0.12, 0.35), L(4, "step", -0.15), R(5, "step", 0.15), L(6, "touch", -0.13, 0.02), L(7, "step", -0.40, 0.12, -0.35)], { bounce: 0.04, hip: 0.8, sink: 0.02 }, [[1, PUMP(1)], [2, PUMP(-1)], [3, PUMP(1)], [4, HEY(1), 0.34], [5, PUMP(-1)], [6, PUMP(1)], [7, PUMP(-1)], [8, HEY(-1), 0.34]]);

// ---------- the bus, the explosion

const LOW_SEAT = { bounce: 0.05, hip: 0.8, sink: 0.07 };
const WIDE_SWAY = rock(0.27, 0.4);
const SKY = (s: Side): Part => P(hand(s, [0.30, 0.50, 0.12], [0, 0.2, 1], [1, 0, -0.3]), hand(-s as Side, [0.23, -0.27, 0.15], [-1, 0, 0.1], [0.8, -0.3, -1]), { cRoll: -0.12 * s, hPitch: -0.14, cYaw: -0.1 * s, sR: s > 0 ? [0.04, 0] : [0, 0], sL: s < 0 ? [0.04, 0] : [0, 0] });
const COCKED = (s: Side): Part => P(hand(s, [0.27, 0.03, 0.17], [-0.6, 0, 0.8], [0.9, -0.9, -0.1]), hand(-s as Side, [0.23, -0.24, 0.17], [-1, 0, 0.1], [0.8, -0.3, -1]), { cRoll: -0.03 * s, hPitch: -0.04, py: -0.02 });
/** the wild swing: one arm bent up by the head, the other flung low across */
const SWING = (s: Side): Part => P(hand(s, [0.25, 0.22, 0.2], [-0.3, 0, 1], [1, -0.5, 0.1]), hand(-s as Side, [0.10, -0.24, 0.33], [-0.5, -0.6, -0.4], [1, -0.1, -0.2]), { cYaw: -0.24 * s, cRoll: 0.08 * s, hYaw: 0.14 * s, hPitch: -0.1, cPitch: -0.06 });
move("gs-bus", WIDE_SWAY, LOW_SEAT, [[1, SKY(1), 0.32], [1.5, COCKED(1), 0.3], [2, SKY(1), 0.32], [3, SWING(-1)], [4, SWING(1)], [5, SKY(-1), 0.32], [5.5, COCKED(-1), 0.3], [6, SKY(-1), 0.32], [7, SWING(1)], [8, SWING(-1)]], { len: 8 });
/** pointing up on the diagonal, the other hand pointing at the floor; and both arms up in a V, somebody on each side */
const DIAGONAL = (jab: number): Part => P(hand(-1, [0.50 + 0.05 * jab, 0.34 + 0.1 * jab, 0.16], [0, 0.3, 1], [1, 0.2, -0.3]), hand(1, [0.34, -0.48, 0.3], [-0.4, -0.6, 0.7], [0.8, -0.1, -0.5]), { cRoll: 0.05 + 0.07 * jab, cYaw: 0.08, hYaw: -0.12, hPitch: -0.1 });
const VEE = (s: Side): Part => P(both(0.37, 0.5, 0.12), palms(0, 0.2, 1), elbows(1, 0.3, -0.3), { px: 0.04 * s, cRoll: -0.13 * s, hRoll: -0.05 * s, hPitch: -0.16 });
move("disco-point", WIDE_SWAY, LOW_SEAT, [...[1, 2, 3, 4].flatMap((c): Hit[] => [[c, DIAGONAL(1), 0.3], [c + 0.5, DIAGONAL(0), 0.3]]), [5, VEE(1)], [6, VEE(-1)], [7, VEE(1)], [8, VEE(-1)]]);

const CROUCH: Part = P(CROSSED, { py: -0.16, cPitch: 0.3, hPitch: 0.12 });
const BURST: Part = P(both(0.42, 0.46, 0.06), palms(0, 0.2, 1), elbows(1, 0.2, -0.3), fingers(0.6, 0.8, 0.1), { cPitch: -0.16, hPitch: -0.24 });
move("gs-boom", [R(0, "step", 0.26, 0, 0.35), L(0, "step", -0.26, 0, -0.35), ...walk("RLRL", [0.16, 0.32, 0.46, 0.46], 4)], { bounce: 0.036, hip: 1.2, turn: 0.6, sink: 0.02 }, [[1, CROUCH, 0.7], [3, BURST, 0.4], [4, BURST, 0.4], [5, STRUT(1), 0.7], [6, STRUT(-1), 0.7], [7, STRUT(1), 0.7], [8, STRUT(-1), 0.7]]);
/** the call before the chorus: fists on the reins, a stamp of each foot, and the arm goes up for the rope */
move("gs-ready", [R(0, "stomp", 0.24, 0, 0.4), L(1, "stomp", -0.24, 0, -0.4), R(4, "stomp", 0.24, 0, 0.4), L(5, "stomp", -0.24, 0, -0.4)], { bounce: 0.03, hip: 0.7, sink: 0.06 }, [
  [1, P(REINS(-0.15), { hPitch: 0.16, cPitch: 0.12 })], [2, P(REINS(-0.15), { hPitch: 0.10, cPitch: 0.12 })], [3, P(ACROSS, hand(1, [0.27, 0.44, 0.14], [0, -0.6, 0.8], [1, 0.3, 0]), { hPitch: -0.12 }), 0.8],
  [5, P(REINS(-0.15), { hPitch: 0.16, cPitch: 0.12 })], [6, P(REINS(-0.15), { hPitch: 0.10, cPitch: 0.12 })], [7, P(ACROSS, hand(1, [0.27, 0.44, 0.14], [0, -0.6, 0.8], [1, 0.3, 0]), { hPitch: -0.12 }), 0.8],
]);

// ---------- the hook

const HIP = (s: Side): Part => P(AKIMBO, { px: 0.055 * s, roll: 0.15 * s, cRoll: -0.21 * s, hRoll: 0.12 * s, hPitch: -0.18, cPitch: -0.04 });
const SUNK = (s: Side): Part => P(AKIMBO, { py: -0.13, px: 0.05 * s, roll: -0.02 * s, cRoll: -0.16 * s, cPitch: 0.14, hPitch: -0.12, hYaw: 0.16 * s });
move("sexy-lady", [R(0, "lean", 0.25, 0, 0.3), L(1, "lean", -0.25, 0, -0.3), R(2, "lean", 0.25, 0, 0.3), L(3, "lean", -0.25, 0, -0.3), R(4, "step", 0.40, 0, 0.45), L(6, "lean", -0.25, 0, -0.3), R(7, "step", 0.25, 0, 0.3)], { bounce: 0.02, hip: 1.9, sink: 0.05 }, [[1, HIP(1)], [2, HIP(-1)], [3, HIP(1)], [4, HIP(-1)], [5, SUNK(1), 0.6], [6, P(SUNK(1), { py: -0.17 }), 0.5], [7, HIP(-1), 0.7], [8, HIP(1)]], { quick: 0.55 });
/** everybody at the end: bent forward over wide legs, a hand on each thigh, the hips slung from side to side */
const LOW = (s: Side): Part => P(both(0.25, -0.44, 0.24), palms(-0.3, -0.3, -1), elbows(1, 0.2, -0.3), { px: 0.075 * s, cPitch: 0.36, pitch: 0.16, hPitch: -0.38, roll: 0.09 * s, cRoll: -0.18 * s, hRoll: 0.08 * s, hYaw: 0.18 * s, py: -0.06 });
move("gs-low", [R(0, "lean", 0.31, 0, 0.45), L(2, "lean", -0.31, 0, -0.45), R(4, "lean", 0.31, 0, 0.45), L(5, "lean", -0.31, 0, -0.45), R(6, "lean", 0.31, 0, 0.45), L(7, "lean", -0.31, 0, -0.45)], { bounce: 0.03, hip: 1.4, sink: 0.08 }, [[1, LOW(1), 0.7], [2, P(LOW(1), { py: -0.09 }), 0.4], [3, LOW(-1), 0.7], [4, P(LOW(-1), { py: -0.09 }), 0.4], [5, LOW(1)], [6, LOW(-1)], [7, LOW(1)], [8, LOW(-1)]], { quick: 0.6 });
/** both hands back over the hair, the elbows wide, the hips going */
const TEMPLES = P(...([1, -1] as const).map((s) => hand(s, [0.165, 0.275, 0.11], [-0.9, 0, -0.3], [1, 0.2, 0.5], [-0.35, 0.6, -0.7])));
move("gs-hair", rock(0.23, 0.3), { bounce: 0.024, hip: 1.9, sink: 0.04 }, [1, 3, 5, 7].flatMap((c): Hit[] => [[c, P(TEMPLES, HIP(1), AT_HAIR(0)), 0.55], [c + 1, P(TEMPLES, HIP(-1), AT_HAIR(1)), 0.55]]));
function AT_HAIR(k: 0 | 1): Part {
  return k ? P(...([1, -1] as const).map((s) => hand(s, [0.15, 0.27, -0.06], [-0.9, 0.1, 0.1], [1, 0.3, 0.1], [-0.6, 0.35, -0.7])), { hPitch: -0.2 }) : P(...([1, -1] as const).map((s) => hand(s, [0.165, 0.275, 0.11], [-0.9, 0, -0.3], [1, 0.2, 0.5], [-0.35, 0.6, -0.7])), { hPitch: -0.08 });
}

// ---------- the car park, the lift, the car

const RUN = (s: Side): Part => P(hand(s, [0.19, -0.11, 0.27], [-1, 0, 0.1], [0.7, -0.8, -0.5]), hand(-s as Side, [0.29, -0.23, -0.1], [-1, 0, 0.2], [0.8, 0.1, -1]), { cYaw: -0.2 * s, hYaw: 0.14 * s, cPitch: -0.1, hPitch: -0.06 });
move("gs-shuffle", [R(0, "heel", 0.36, 0.16, 0.5), R(1, "step", 0.10), L(2, "heel", -0.36, 0.16, -0.5), L(3, "step", -0.10)], { bounce: 0.05, hip: 0.9, sink: 0.05 }, [[1, P(RUN(-1), { cRoll: 0.12 })], [2, P(RUN(1), { cPitch: 0.06 })], [3, P(RUN(1), { cRoll: -0.12 })], [4, P(RUN(-1), { cPitch: 0.06 })]], { len: 4 });
const REACH: Part = P(both(0.17, 0.05, 0.52), palms(0, -1, 0.1), elbows(1, -0.5, -0.2), { cPitch: 0.10, pz: -0.05, hPitch: -0.05 });
const PULL: Part = P(both(0.13, -0.10, 0.18), palms(0, -0.3, -1), elbows(1, -0.1, -0.9), { cPitch: -0.16, pz: 0.09, pitch: -0.12, hPitch: -0.06 });
const LAPELS: Part = P(both(0.115, -0.07, 0.185), palms(0.2, 0, -1), elbows(1, 0.1, 0), { cPitch: -0.08, hPitch: -0.12 });
move("gs-pull", rock(0.2), { bounce: 0.045, hip: 0.9, sink: 0.04 }, [[1, REACH], [2, PULL], [3, REACH], [4, PULL], [5, LAPELS], [6, LAPELS], [7, LAPELS], [8, LAPELS]], {
  extra: (p, o) => {
    // the shoulders shaken, twice a beat, the jacket held open
    const w = during(wrap(p), 4, 7.8) * Math.sin(TAU * 2 * p);
    o.sR = [o.sR[0], o.sR[1] + 0.07 * w];
    o.sL = [o.sL[0], o.sL[1] - 0.07 * w];
    o.cYaw += 0.12 * w;
  },
});
/** the man in the lift: arms out low, and the hips do it all; twice as fast from count 5 */
move("gs-elevator", [R(0, "step", 0.26, 0, 0.45), L(0, "step", -0.26, 0, -0.45)], { bounce: 0.012, hip: 0.3, sink: 0.08 }, keys(BASE, 1, [[0, P(both(0.47, -0.27, 0.10), palms(0, -1, 0.3), elbows(1, -0.2, -0.6), { cPitch: 0.05, hPitch: -0.12 })]]), {
  extra: (p, o) => {
    const q = wrap(p);
    const fast = from(q, 3.8, 4) * (1 - from(q, 7.75, 8));
    const a = pulse(q, 1.3) * 2 - 1, b = pulse(2 * q, 1.2) * 2 - 1;
    const w = a * (1 - fast) + 0.72 * b * fast;
    o.pz += 0.085 * w;
    o.pitch -= 0.2 * w;
    o.cPitch += 0.18 * w;
    o.hR = [o.hR[0], o.hR[1] + 0.03 * w, o.hR[2]];
    o.hL = [o.hL[0], o.hL[1] + 0.03 * w, o.hL[2]];
  },
});
const WHEEL = (s: Side): Part => P({ hR: [0.16, -0.13 - 0.08 * s, 0.36], hL: [-0.16, -0.13 + 0.08 * s, 0.36], pR: [-0.6, 0, 0.8], pL: [0.6, 0, 0.8], eR: [0.9, -0.7, -0.2], eL: [-0.9, -0.7, -0.2] }, { cRoll: -0.1 * s, hRoll: -0.06 * s, px: 0.03 * s });
const BYE = (k: number): Part => P(WHEEL(0 as Side), hand(1, [0.36 + 0.11 * k, 0.42, 0.12], [0, 0.1, 1], [1, -0.6, -0.2], [0.35 * k, 1, 0]), { hYaw: 0.18, cRoll: -0.06, hPitch: -0.1 });
move("gs-drive", SWAY, { bounce: 0.04, hip: 0.9, sink: 0.06 }, [[1, WHEEL(1)], [2, WHEEL(-1)], [3, WHEEL(1)], [4, WHEEL(-1)], [5, BYE(1), 0.4], [5.5, BYE(-1), 0.36], [6, BYE(1), 0.36], [6.5, BYE(-1), 0.36], [7, BYE(1), 0.36], [7.5, BYE(-1), 0.36], [8, BYE(1), 0.36]]);

// ---------- the subway door, the disco, the end

/** both palms at the glass, wiping across */
const GLASS = (s: Side): Part => P({ hR: [0.21 + 0.15 * s, -0.05, 0.42], hL: [-0.21 + 0.15 * s, -0.05, 0.42], pR: [0, 0, 1], pL: [0, 0, 1], qR: [0.1 * s, 1, 0.1], qL: [0.1 * s, 1, 0.1], eR: [1, -0.8, 0], eL: [-1, -0.8, 0] }, { px: 0.05 * s, cRoll: -0.09 * s, hRoll: 0.06 * s, cYaw: 0.05 * s });
move("gs-wave", [R(0, "lean", 0.22, 0, 0.25), L(2, "lean", -0.22, 0, -0.25)], { bounce: 0.03, hip: 1.4, sink: 0.02 }, [[1, GLASS(1), 0.8], [2, P(GLASS(1), { hPitch: 0.08 }), 0.4], [3, GLASS(-1), 0.8], [4, P(GLASS(-1), { hPitch: 0.08 }), 0.4]], { len: 4 });

const CLAP_AT = (s: Side): Part => P(clapAt(0.17 * s, 0.08, 0.27), { cYaw: 0.18 * s, cRoll: -0.08 * s, hYaw: 0.1 * s, hPitch: -0.05 });
const APART_AT = (s: Side): Part => P(both(0.17, 0.06, 0.28), palms(-1, 0, 0.2), fingers(0.1, 0.62, 0.78), elbows(0.7, -0.7, -0.3), { cYaw: 0.1 * s, cRoll: -0.04 * s });
const AT_YOU = (s: Side): Part => P(hand(s, [0.30, 0.03, 0.52], [0, -0.8, 0.3], [1, -0.3, -0.3]), hand(-s as Side, [0.2, -0.375, 0.0], [-1, 0, -0.1], [1, 0, -0.35], [-0.2, -0.5, 0.84]), { cYaw: -0.2 * s, hPitch: -0.12, px: 0.05 * s, cRoll: -0.06 * s });
move("gs-clap", [R(0, "step", 0.2, 0, 0.25), L(1, "touch", 0.0, 0.03), L(2, "step", -0.24, 0, -0.25), R(3, "touch", 0.02, 0.03), L(4, "step", -0.24, 0, -0.25), R(5, "touch", 0.0, 0.03), R(6, "step", 0.2, 0, 0.25), L(7, "touch", -0.02, 0.03)], { bounce: 0.045, hip: 1, sink: 0.02 }, [[1, CLAP_AT(1), 0.24], [1.5, APART_AT(1), 0.3], [2, CLAP_AT(1), 0.24], [3, AT_YOU(-1), 0.4], [4, P(AT_YOU(-1), { hPitch: 0.05 }), 0.3], [5, CLAP_AT(-1), 0.24], [5.5, APART_AT(-1), 0.3], [6, CLAP_AT(-1), 0.24], [7, AT_YOU(1), 0.4], [8, P(AT_YOU(1), { hPitch: 0.05 }), 0.3]]);

/** leaning into the camera, jabbing a finger down at it */
const JAB = (s: Side, k: number): Part => P(hand(s, [0.13, 0.12 - 0.2 * k, 0.40 + 0.07 * k], [0, -1, 0.1], [1, 0.3, 0], [-0.2, -0.75, 0.6]), hand(-s as Side, [0.25, -0.3, -0.02], [-1, 0, 0.2], [0.8, 0.1, -1]), { cPitch: 0.26 + 0.07 * k, hPitch: -0.12 + 0.1 * k, cYaw: -0.18 * s, hYaw: 0.14 * s, px: 0.04 * s, py: -0.05 });
const SO_WHAT: Part = P(both(0.36, -0.12, 0.26), palms(0, 1, 0.2), elbows(0.6, -1, -0.2), { sR: [0.05, 0], sL: [0.05, 0], hRoll: 0.16, cPitch: -0.06 });
const FOLDED: Part = P({ hR: [-0.13, -0.13, 0.19], hL: [0.13, -0.17, 0.235], pR: [0.2, -0.3, -1], pL: [-0.2, -0.3, -1], eR: [1, -0.55, 0.15], eL: [-1, -0.55, 0.15] }, { cPitch: -0.12, hPitch: -0.14 });
move("gs-rap", WIDE_SWAY.map((f) => ({ ...f, x: f.x * 0.8 })), { bounce: 0.045, hip: 0.8, sink: 0.04 }, [...([1, 1, -1, -1] as const).flatMap((s, i): Hit[] => [[1 + i, JAB(s, 1), 0.28], [1.5 + i, JAB(s, 0), 0.3]]), [5, SO_WHAT], [6, P(SO_WHAT, { hRoll: -0.16 })], [7, FOLDED, 0.5], [7.5, P(FOLDED, { hPitch: 0.12 }), 0.3], [8, P(FOLDED, { hPitch: -0.16 }), 0.3]]);

const FINAL: Part = P(hand(-1, [0.40, 0.42, -0.06], [0, 0.4, 1], [1, 0, -0.4]), hand(1, [0.46, -0.34, 0.2], [0, -0.6, 0.8], [1, 0, -0.6]), { px: -0.09, py: -0.13, roll: 0.03, cRoll: 0.24, cPitch: -0.08, hRoll: 0.06, hYaw: 0.2, hPitch: -0.12 });
move("gangnam-pose", [R(0, "step", 0.40, 0, 0.5), L(0, "step", -0.30, 0, -0.45)], { bounce: 0, sink: 0.04 }, [[1, FINAL, 0.6], [8.4, FINAL, 0.1]]);

export const GANGNAM_ANIMS = D;
