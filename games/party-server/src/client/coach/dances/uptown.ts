// Uptown Funk as Bruno Mars and the Hooligans dance it down the street in the video (looked at half a beat at a time,
// 2026-12-31): the stroll, brushing off your shoes, a kiss for your own fist, "hot damn" with both hands fanning, the
// hallelujah, the chop in profile; on "don't believe me, just watch" the walk, the slide, the shoulders, the squat and
// the whip; verse two says its words (stop, a cup, a sip, a cheque, the wheel). Sides are the screen's.
import { L, R, type Fall } from "../footwork";
import { P, TAU, both, clapAt, elbows, fingers, hand, palms } from "../kit";
import { type Part } from "../pose";
import { during, rock, routine, wrap } from "../routine";

const { D, move } = routine();
type Side = 1 | -1;
const flip = (s: Side) => -s as Side;

const FUNK = { bounce: 0.05, hip: 1.3, sink: 0.03 };
const HIPHAND = (s: Side): Part => hand(s, [0.2, -0.375, 0.0], [-1, 0, -0.1], [1, 0, -0.35], [-0.2, -0.5, 0.84]);
/** one hand hanging loose, a little out */
const LOOSE = (s: Side): Part => hand(s, [0.27, -0.44, 0.08], [-0.8, 0, 0.5], [0.6, -0.4, -0.9]);
/** each step out, the other foot tapped beside it */
const STEP_TAP: Fall[] = [0, 4].flatMap((b) => [R(b, "step", 0.22, 0, 0.3), L(b + 1, "touch", 0.02, 0.05), L(b + 2, "step", -0.22, 0, -0.3), R(b + 3, "touch", -0.02, 0.05)]);

// ---------- the street

/** styling: hands cross at the chest and one flies back; elbows swung across; a finger to the sky over the city */
const CROSS_IN: Part = P({ hR: [-0.03, -0.10, 0.22], hL: [0.03, -0.06, 0.27] }, palms(-0.2, -0.3, -0.9), { qR: [-0.95, 0.15, 0.1], qL: [0.95, 0.15, 0.1] }, elbows(1, -0.4, 0), { cPitch: 0.08 });
const THROWN = (s: Side): Part => P(hand(s, [0.38, 0.19, 0.05], [0, 0.2, 1], [1, -0.3, -0.3], [0.7, 0.7, 0]), hand(flip(s), [0.22, -0.20, 0.18], [-0.6, 0, 0.3], [0.9, -0.7, -0.4]), { cRoll: -0.15 * s, hRoll: -0.1 * s, hPitch: -0.1, cPitch: -0.08 });
const ELBOW = (s: Side): Part => P(hand(s, [0.10, -0.015, 0.27], [-0.3, -0.6, -0.4], [1, 0.05, 0.1], [-0.95, 0.1, 0.1]), hand(flip(s), [0.30, -0.14, 0.05], [-0.6, 0, 0.4], [0.9, -0.4, -0.7]), { cYaw: -0.3 * s, hYaw: 0.16 * s, cRoll: 0.06 * s, sR: [0.03, 0], sL: [0.03, 0] });
const SKY = (s: Side): Part => P(hand(s, [0.15, 0.555, 0.08], [-0.3, 0, 1], [1, -0.1, -0.2], [0.05, 1, 0]), HIPHAND(flip(s)), { cRoll: 0.15 * s, px: -0.05 * s, roll: -0.1 * s, hRoll: -0.06 * s, hPitch: -0.14 });
move("uf-style", STEP_TAP, FUNK, [[1, CROSS_IN, 0.46], [2, THROWN(-1), 0.42], [3, ELBOW(1), 0.46], [4, ELBOW(-1), 0.5], [5, ELBOW(1), 0.5], [6, THROWN(1), 0.46], [7, CROSS_IN, 0.46], [8, SKY(-1), 0.5]]);
/** down to your shoes and brush them off, twice; pop the collar; flex, and kiss your own fist: so pretty */
const DUST = (s: Side, k: number): Part => P({ hR: [0.16 + 0.20 * s + 0.05 * k * s, -0.47, 0.25], hL: [-0.16 + 0.20 * s + 0.05 * k * s, -0.47, 0.25] }, palms(0, -1, 0.2), fingers(0.1, -0.5, 0.9), elbows(1, 0.1, -0.5), { pitch: 0.2, cPitch: 0.3, cRoll: -0.2 * s, hPitch: -0.12, px: -0.04 * s, py: -0.05 });
const LAPELS: Part = P(both(0.105, -0.085, 0.185), palms(-0.3, 0, -0.9), fingers(-0.25, 0.95, 0), elbows(1, -0.45, -0.1), { hPitch: -0.14, cPitch: -0.07 });
const FLEX = (s: Side): Part => P(hand(s, [0.27, 0.20, 0.08], [-0.9, 0, 0.2], [1, -0.25, 0]), HIPHAND(flip(s)), { hYaw: 0.4 * s, hRoll: -0.08 * s, cRoll: 0.06 * s });
const KISS_FIST = (s: Side): Part => P(hand(s, [0.055, 0.045, 0.20], [-0.5, 0, -0.9], [0.9, -0.5, 0.1]), HIPHAND(flip(s)), { hRoll: -0.1 * s, hPitch: 0.06 });
move("uf-pretty", [R(0, "step", 0.24, 0, 0.35), L(1, "lean", -0.15, 0, -0.2), R(2, "lean", 0.18, 0, 0.3), L(3, "lean", -0.15, 0, -0.2), R(4, "lean", 0.18, 0, 0.3), L(5, "lean", -0.15, 0, -0.2), R(6, "lean", 0.18, 0, 0.3), L(7, "lean", -0.15, 0, -0.2)], FUNK, [[1, DUST(1, 0), 0.5], [1.5, DUST(1, 1), 0.36], [2, DUST(1, 0), 0.36], [2.5, DUST(1, 1), 0.36], [3, P(LAPELS, { hRoll: 0.08 }), 0.44], [4, P(LAPELS, { hRoll: -0.08, sR: [0.05, 0], sL: [0.05, 0] }), 0.4], [5, FLEX(-1), 0.5], [6, KISS_FIST(-1), 0.46], [7, FLEX(1), 0.5], [8, KISS_FIST(1), 0.46]]);
/** too hot: crouched, both hands fanning low; then wave it all away and stroll */
const FAN_LOW = (k: number): Part => P(both(0.16 + 0.05 * k, -0.40 - 0.03 * k, 0.33), palms(0, -0.4, 0.9), fingers(0.35 * k, -0.9, 0.35), elbows(0.9, -0.3, -0.5), { pitch: 0.2, cPitch: 0.26, hPitch: -0.26, py: -0.10 });
const AWAY: Part = P(both(0.46, 0.07, 0.17), palms(0, 0.4, 1), fingers(0.9, 0.3, 0.2), elbows(1, -0.5, -0.3), { hPitch: -0.12 });
const STROLL = (s: Side): Part => P({ hR: [0.27, -0.42, 0.05 - 0.13 * s], hL: [-0.27, -0.42, 0.05 + 0.13 * s] }, palms(-0.9, 0, 0.3), elbows(0.5, -0.3, -1), { cYaw: 0.14 * s, hRoll: -0.06 * s, cRoll: -0.06 * s });
move("uf-hot", [R(0, "step", 0.24, 0, 0.4), L(1, "lean", -0.2, 0, -0.35), R(2, "lean", 0.24, 0, 0.4), L(3, "step", -0.13), R(4, "step", 0.13, 0.05, 0.1), L(5, "step", -0.13, 0.05, -0.1), R(6, "step", 0.13, 0.02, 0.1), L(7, "step", -0.13, 0, -0.1)], FUNK, [[1, FAN_LOW(0), 0.5], [1.5, FAN_LOW(1), 0.34], [2, FAN_LOW(0), 0.34], [2.5, FAN_LOW(1), 0.34], [3, FAN_LOW(0), 0.34], [4, AWAY, 0.46], [5, STROLL(1), 0.56], [6, STROLL(-1), 0.6], [7, STROLL(1), 0.6], [8, STROLL(-1), 0.6]]);

// ---------- what leads up to it

/** "girls, hit your hallelujah": palms turned up, rising; "whoo!" up there; then snapping along at your side */
const PRAISE = (k: number): Part => P(both(0.34 - 0.03 * k, -0.24 + 0.24 * k, 0.24), palms(0, 1, 0.3), fingers(0.6, 0.2, 0.7), elbows(0.7, -1, -0.3), { hPitch: -0.06 - 0.05 * k, cPitch: -0.04 * k });
const WHOO: Part = P(both(0.27, 0.48, 0.1), palms(0, 0, 1), fingers(0.2, 1, 0), elbows(1, -0.1, -0.2), { hPitch: -0.2, cPitch: -0.08 });
const SNAPS = (s: Side): Part => P(hand(s, [0.34, -0.06, 0.17], [-0.3, 0.3, 0.9], [0.8, -0.9, -0.3]), LOOSE(flip(s)), { px: 0.04 * s, roll: 0.1 * s, cRoll: -0.12 * s, hRoll: -0.1 * s, hYaw: 0.14 * s });
move("uf-halle", rock(0.2, 0.28), { bounce: 0.045, hip: 1.9, sink: 0.02 }, [[1, P(PRAISE(0), { hRoll: -0.08 }), 0.5], [2, P(PRAISE(0.5), { hRoll: 0.08 }), 0.5], [3, P(PRAISE(1), { hRoll: -0.08 }), 0.5], [4, WHOO, 0.46], [5, P(WHOO, { cRoll: 0.1 })], [6, SNAPS(1), 0.5], [7, SNAPS(-1), 0.5], [8, SNAPS(1), 0.5]], {
  extra: (p, o) => {
    const w = during(wrap(p), 3, 4.8) * Math.sin(2 * TAU * p);
    o.hR = [o.hR[0] + 0.05 * w, o.hR[1], o.hR[2]];
    o.hL = [o.hL[0] + 0.05 * w, o.hL[1], o.hL[2]];
  },
});
/** "gon' give it to you": turned to one side, chopping a hand down on the beat; then claps, leaning in */
const CHOP = (s: Side, k: number): Part => P(hand(s, [0.29, 0.06 - 0.30 * k, 0.30 - 0.02 * k], [-0.9, 0, 0.1], [0.8, -0.8, -0.5], [0, 0.75 - 0.95 * k, 0.75]), LOOSE(flip(s)), { hYaw: -0.35 * s, cRoll: -0.05 * s, cPitch: 0.08 * k });
const LEAN_CLAP = (s: Side): Part => P(clapAt(0.05 * s, -0.14, 0.30), { cPitch: 0.16, hPitch: -0.14, cRoll: -0.1 * s, px: 0.05 * s, py: -0.03 });
move("uf-give", [R(0, "step", 0.17, 0, 0.5), L(1, "lean", -0.14, 0, 0.1), R(2, "lean", 0.17, 0, 0.5), L(3, "lean", -0.14, 0, 0.1), R(4, "step", 0.22, 0, 0.3), L(5, "lean", -0.2, 0, -0.3), R(6, "lean", 0.22, 0, 0.3), L(7, "lean", -0.2, 0, -0.3)], FUNK, [[1, CHOP(1, 1), 0.34], [1.5, CHOP(1, 0), 0.3], [2, CHOP(1, 1), 0.3], [2.5, CHOP(1, 0), 0.3], [3, CHOP(1, 1), 0.3], [3.5, CHOP(1, 0), 0.3], [4, CHOP(1, 1), 0.3], [5, LEAN_CLAP(1), 0.4], [6, LEAN_CLAP(-1), 0.4, P(both(0.2, -0.13, 0.27), palms(-1, 0, 0), elbows(0.9, -0.7, -0.3))], [7, LEAN_CLAP(1), 0.4, P(both(0.2, -0.13, 0.27), palms(-1, 0, 0), elbows(0.9, -0.7, -0.3))], [8, LEAN_CLAP(-1), 0.4, P(both(0.2, -0.13, 0.27), palms(-1, 0, 0), elbows(0.9, -0.7, -0.3))]], { face: (p) => 0.5 * during(wrap(p), 0, 3.6, 0.45) + 0.5 * during(wrap(p), 7.9, 9, 0.35) });
/** "don't believe me": arms wide, shoulders; a finger wagged, "just watch": two fingers from your eyes to everybody */
const SHOULDERS = (s: Side): Part => P(both(0.29, -0.40, 0.09), palms(-0.4, 0, 0.9), elbows(0.6, -0.5, -0.9), { sR: [0.05 * (s > 0 ? 1 : 0), 0.05 * s], sL: [0.05 * (s < 0 ? 1 : 0), -0.05 * s], cYaw: 0.16 * s, cRoll: -0.12 * s, hRoll: 0.06 * s });
const WAG = (t: Side): Part => P(hand(1, [0.22 + 0.06 * t, 0.10, 0.27], [0, 0, 1], [0.8, -1, -0.1], [0.3 * t, 1, 0]), HIPHAND(-1), { hRoll: -0.08 * t, hYaw: 0.05, px: 0.02 * t });
const MY_EYES: Part = P(hand(1, [0.085, 0.165, 0.195], [-0.1, 0.1, -1], [0.9, -0.7, 0.2], [-0.35, 0.3, -0.9]), HIPHAND(-1), { hPitch: 0.05 });
const YOU_ALL: Part = P(hand(1, [0.22, 0.07, 0.49], [0, -0.9, 0.3], [0.8, -0.7, -0.2], [0.05, 0.05, 1]), HIPHAND(-1), { cYaw: -0.12, cPitch: 0.07 });
move("uf-watch", [R(0, "step", 0.25, 0, 0.35), L(1, "lean", -0.2, 0, -0.25), R(2, "lean", 0.22, 0, 0.3), L(3, "lean", -0.2, 0, -0.25), R(4, "lean", 0.2, 0, 0.3), L(5, "lean", -0.2, 0, -0.25), R(6, "lean", 0.2, 0, 0.3), L(7, "lean", -0.2, 0, -0.25)], FUNK, [[1, AWAY, 0.5], [2, SHOULDERS(1), 0.42], [2.5, SHOULDERS(-1), 0.36], [3, SHOULDERS(1), 0.36], [3.5, SHOULDERS(-1), 0.36], [4, SHOULDERS(1), 0.36], [5, WAG(1), 0.46], [5.5, WAG(-1), 0.34], [6, WAG(1), 0.34], [7, MY_EYES, 0.46], [8, YOU_ALL, 0.42]]);

// ---------- the drop

/** the walk: two steps to each side, leaning back, the arms swinging low across */
const LOW_SWING = (s: Side): Part => P({ hR: s > 0 ? [0.42, -0.25, 0.08] : [0.05, -0.33, 0.25], hL: s > 0 ? [-0.05, -0.33, 0.25] : [-0.42, -0.25, 0.08] }, palms(-0.5, 0, 0.8), elbows(0.8, -0.5, -0.5), { cRoll: -0.1 * s, cPitch: -0.07, hRoll: 0.06 * s, hYaw: 0.16 * s, hPitch: -0.05 });
move("uf-walk", [R(0, "step", 0.20, 0, 0.3), L(1, "step", 0.04, 0.02, 0), R(2, "step", 0.36, 0, 0.3), L(3, "touch", 0.22, 0.04), L(4, "step", 0.02, 0, -0.3), R(5, "step", 0.16, 0.02, 0), L(6, "step", -0.16, 0, -0.3), R(7, "touch", -0.02, 0.04)], { bounce: 0.06, hip: 1.2, sink: 0.05 }, [[1, LOW_SWING(1), 0.5], [2, LOW_SWING(-1), 0.5], [3, LOW_SWING(1), 0.5], [4, P(SNAPS(1), { px: 0.02 }), 0.42], [5, LOW_SWING(-1), 0.5], [6, LOW_SWING(1), 0.5], [7, LOW_SWING(-1), 0.5], [8, P(SNAPS(-1), { px: -0.02 }), 0.42]]);
/** jump out wide; shimmy; then the feet slide in and out, quick and low; a turn to the side, hands rolling */
const WIDE_ARMS: Part = P(both(0.42, -0.08, 0.2), palms(0, -0.3, 1), fingers(0.6, 0.5, 0.5), elbows(1, -0.4, -0.3), { py: -0.11, hPitch: -0.14 });
const ROLLING = (k: number): Part => P({ hR: [0.05, -0.19 + 0.05 * k, 0.27 + 0.04 * k], hL: [-0.05, -0.19 - 0.05 * k, 0.27 - 0.04 * k] }, palms(-0.1, -0.4, -0.9), { qR: [-0.95, 0.1, 0], qL: [0.95, 0.1, 0] }, elbows(1, -0.3, -0.2), { cPitch: 0.06, hYaw: 0.1 });
move("uf-slide", [R(0, "step", 0.33, 0, 0.5), L(0.06, "step", -0.33, 0, -0.5), R(2, "step", 0.1, 0, 0.1), L(2.5, "step", -0.28, 0, -0.35), R(3, "step", 0.28, 0, 0.35), L(3.5, "step", -0.08, 0, -0.1), R(4, "step", 0.28, 0, 0.35), L(4.5, "step", -0.28, 0, -0.35), R(5, "step", 0.08, 0, 0.1), L(5.5, "step", -0.12, 0, -0.1), R(6, "step", 0.16, 0, 0.4), L(7, "lean", -0.14, 0, 0.1)], { bounce: 0.02, hip: 0.8, sink: 0.06 }, [[1, WIDE_ARMS, 0.42], [2, P(SHOULDERS(1), { py: -0.06 }), 0.4], [2.5, P(SHOULDERS(-1), { py: -0.06 }), 0.34], [3, LOW_SWING(1), 0.4], [4, LOW_SWING(-1), 0.46], [5, LOW_SWING(1), 0.46], [6, LOW_SWING(-1), 0.46], [7, ROLLING(1), 0.42], [7.5, ROLLING(-1), 0.34], [8, ROLLING(1), 0.34]], {
  extra: (p, o) => {
    const w = during(wrap(p), 0.9, 1.9) * Math.sin(3 * TAU * p);
    o.cYaw += 0.1 * w;
  },
});
/** cool: a hand smoothed along the hat, the head turned; snaps by the face, one side and the other */
const BRIM = (s: Side): Part => P(hand(s, [0.165, 0.235, 0.12], [-0.4, -0.6, 0.6], [1, 0, -0.1], [-0.75, 0.3, 0.5]), LOOSE(flip(s)), { hYaw: -0.22 * s, hRoll: 0.08 * s, cRoll: 0.08 * s });
const BRIM_OUT = (s: Side): Part => P(hand(s, [0.36, 0.25, 0.15], [0, -0.6, 0.8], [1, -0.2, -0.2], [0.8, 0.4, 0.3]), LOOSE(flip(s)), { hYaw: 0.24 * s, cRoll: 0.06 * s });
const FACE_SNAP = (s: Side): Part => P(hand(s, [0.24, 0.07, 0.2], [-0.6, 0, 0.7], [0.8, -1, -0.1]), hand(flip(s), [0.20, -0.17, 0.2], [-0.6, 0, 0.5], [0.8, -0.9, -0.4]), { hRoll: -0.12 * s, px: 0.045 * s, roll: 0.11 * s, cRoll: -0.12 * s, hYaw: 0.1 * s });
move("uf-cool", STEP_TAP, FUNK, [[1, BRIM(1), 0.5], [2, BRIM_OUT(1), 0.5], [3, BRIM(-1), 0.56], [4, BRIM_OUT(-1), 0.5], [5, FACE_SNAP(1), 0.46], [6, P(FACE_SNAP(1), { py: -0.03 })], [7, FACE_SNAP(-1), 0.5], [8, P(FACE_SNAP(-1), { py: -0.03 })]]);
/** down in a squat, knees swinging out and in; then an arm whipped round overhead */
const SQUAT = (k: number): Part => P(both(0.25 + 0.05 * k, -0.34, 0.24), palms(-0.3, -0.3, 0.9), elbows(0.9, -0.3, -0.4), { py: -0.13 - 0.03 * k, cPitch: 0.1, hPitch: -0.16 });
const WHIP_ARM = (a: number): Part => P(hand(1, [0.20 + 0.12 * Math.cos(a), 0.47, 0.08 + 0.12 * Math.sin(a)], [-0.3, 0, 0.9], [1, 0, -0.2]), HIPHAND(-1), { cRoll: 0.06 * Math.cos(a), hRoll: -0.05 * Math.cos(a), hPitch: -0.08 });
move("uf-whip", [R(0, "step", 0.3, 0, 0.6), L(1, "lean", -0.28, 0, -0.6), R(2, "lean", 0.3, 0, 0.6), L(3, "lean", -0.28, 0, -0.6), R(4, "lean", 0.24, 0, 0.35), L(5, "lean", -0.22, 0, -0.3), R(6, "lean", 0.24, 0, 0.35), L(7, "lean", -0.22, 0, -0.3)], { bounce: 0.02, hip: 1, sink: 0.02 }, (p) => WHIP_POSE(p));
// (the squat's hits, then a hand that goes round and round)
const SQUATS = routine();
SQUATS.move("s", [], {}, [[1, SQUAT(1), 0.42], [1.5, SQUAT(0), 0.34], [2, SQUAT(1), 0.34], [2.5, SQUAT(0), 0.34], [3, SQUAT(1), 0.34], [3.5, SQUAT(0), 0.34], [4, SQUAT(1), 0.34], [5, WHIP_ARM(0), 0.5], [8, WHIP_ARM(0), 0.4]], { shown: true });
function WHIP_POSE(p: number) {
  const o = SQUATS.D.s!.pose(p);
  const q = wrap(p), k = during(q, 4, 7.6, 0.3);
  if (k > 0) {
    const a = TAU * (q - 4);
    o.hR = [o.hR[0] + k * 0.12 * (Math.cos(a) - 1), o.hR[1], o.hR[2] + k * 0.12 * Math.sin(a)];
    o.cRoll += 0.05 * k * Math.sin(a);
    o.hRoll -= 0.05 * k * Math.sin(a);
  }
  return o;
}

// ---------- verse two, word by word

/** "stop! wait a minute": a hand out flat, a finger; "fill my cup, put some liquor in it": a cup, and pour */
const STOP: Part = P(hand(1, [0.22, 0.0, 0.48], [0, 0, 1], [0.9, -0.6, -0.2], [0, 1, 0.05]), HIPHAND(-1), { cYaw: -0.14, cPitch: 0.06 });
const MINUTE: Part = P(hand(1, [0.20, 0.15, 0.26], [-0.1, 0, 1], [0.8, -1, 0], [0, 1, 0]), HIPHAND(-1), { hRoll: 0.1, hPitch: -0.05 });
const CUP: Part = P(hand(-1, [0.12, -0.14, 0.30], [-0.9, 0, 0.1], [0.7, -0.9, -0.2]), LOOSE(1), { hPitch: 0.1, hYaw: -0.1 });
const POUR = (k: number): Part => P(hand(-1, [0.12, -0.14, 0.30], [-0.9, 0, 0.1], [0.7, -0.9, -0.2]), hand(1, [0.03, 0.10 + 0.06 * k, 0.33], [-0.6, -0.7, 0], [1, -0.2, 0]), { hPitch: 0.1, hYaw: -0.08, hRoll: 0.06 });
move("uf-stop", STEP_TAP, FUNK, [[1, STOP, 0.34], [2, P(STOP, { hRoll: 0.08 })], [3, MINUTE, 0.46], [4, P(MINUTE, { hRoll: -0.08 })], [5, CUP, 0.46], [6, POUR(0), 0.46], [7, POUR(1)], [8, P(POUR(0), { hRoll: -0.04 })]]);
/** "take a sip, sign a cheque": drink, write in your palm; "Julio! Get the stretch": call him; as long as this */
const SIP: Part = P(hand(-1, [0.045, 0.075, 0.215], [-0.8, 0, -0.4], [0.9, -0.5, 0.1]), HIPHAND(1), { hPitch: -0.24, cPitch: -0.07 });
const SIGN = (k: number): Part => P(hand(-1, [0.02, -0.16, 0.29], [0, 1, 0.1], [0.8, -0.8, -0.2], [0.7, 0, 0.6]), hand(1, [0.02 + 0.045 * k, -0.105, 0.31], [-0.3, -0.9, 0], [0.9, -0.5, -0.1]), { hPitch: 0.16 });
const SHOUT: Part = P(hand(1, [0.115, 0.05, 0.17], [-0.9, 0, -0.4], [0.9, -0.9, 0.1], [0.05, 0.8, 0.6]), HIPHAND(-1), { hYaw: -0.3, hPitch: -0.1 });
const LONG = (k: number): Part => P(both(0.16 + 0.36 * k, -0.02, 0.28 - 0.12 * k), palms(-1, 0, 0.1), fingers(0, 0.5, 0.85), elbows(0.9, -0.7, -0.3), { hPitch: -0.04 });
move("uf-sip", rock(0.18, 0.25), FUNK, [[1, SIP, 0.5], [2, P(SIP, { hPitch: -0.3 })], [3, SIGN(-1), 0.46], [3.5, SIGN(1), 0.3], [4, SIGN(-1), 0.3], [5, SHOUT, 0.46], [6, P(SHOUT, { hPitch: -0.02 })], [7, LONG(0), 0.42], [8, LONG(1), 0.5]]);
/** "ride to Harlem, Hollywood, Jackson, Mississippi": both hands on the wheel, leaning into it */
const WHEEL = (s: Side): Part => P({ hR: [0.155, -0.10 - 0.09 * s, 0.34], hL: [-0.155, -0.10 + 0.09 * s, 0.34] }, palms(-0.5, 0, 0.6), elbows(0.8, -0.9, -0.3), { cRoll: -0.16 * s, hRoll: -0.06 * s, px: 0.05 * s, hYaw: 0.1 * s });
move("uf-ride", rock(0.2, 0.25), { bounce: 0.055, hip: 1.4, sink: 0.05 }, [[1, WHEEL(1), 0.5], [2, P(WHEEL(1), { py: -0.03 })], [3, WHEEL(-1), 0.56], [4, P(WHEEL(-1), { py: -0.03 })], [5, WHEEL(1), 0.5], [6, WHEEL(-1), 0.5], [7, WHEEL(1), 0.5], [8, SKY(1), 0.5]]);
/** "if we show up, we gon' show out": the jacket open; a shoulder brushed; "smoother than": a hand gliding across */
const JACKET = (k: number): Part => P(both(0.12 + 0.13 * k, -0.17, 0.17), palms(-0.6, 0, -0.7), fingers(-0.2, 0.6, 0.3), elbows(1, -0.1, -0.5), { cPitch: -0.07 * k, hPitch: -0.08 * k });
const DUST_OFF = (s: Side, k: number): Part => P(hand(s, [-0.135 - 0.05 * k, 0.045 + 0.02 * k, 0.16], [-0.3, -0.5, -0.7], [0.7, -0.5, 0.5], [-0.9, 0.3, -0.1]), LOOSE(flip(s)), { hYaw: -0.24 * s, hRoll: 0.06 * s });
const GLIDE = (x: number): Part => P(hand(1, [0.20 + x, -0.06, 0.34], [0, -1, 0.1], [0.8, -0.5, -0.3], [0.3, 0, 0.95]), HIPHAND(-1), { hYaw: 0.5 * x, cYaw: 0.4 * x });
move("uf-show", STEP_TAP, FUNK, [[1, JACKET(0), 0.46], [2, JACKET(1), 0.42], [3, DUST_OFF(1, 0), 0.5], [3.5, DUST_OFF(1, 1), 0.3], [4, DUST_OFF(1, 0), 0.3], [5, GLIDE(-0.16), 0.56], [6, GLIDE(0.02), 0.9], [7, GLIDE(0.2), 0.9], [8, THROWN(1), 0.5]]);

// ---------- "jump on it", "Uptown funk you up"

/** jump on it: a hand slaps the thigh as the knee comes up; then hands slide down your sides: flaunt it */
const SLAP = (s: Side): Part => P(hand(s, [0.13, -0.38, 0.28], [-0.2, -0.8, -0.3], [0.8, -0.3, -0.6], [-0.2, -0.5, 0.8]), hand(flip(s), [0.35, 0.15, 0.1], [-0.3, 0, 0.9], [1, -0.5, -0.1]), { cRoll: -0.06 * s, hPitch: 0.04 });
const SIDES_DOWN = (k: number, s: Side): Part => P(both(0.175 + 0.02 * k, -0.12 - 0.24 * k, 0.11), palms(-1, 0, -0.2), fingers(0, -0.9, 0.4), elbows(1, -0.1, -0.4), { px: 0.06 * s, roll: 0.16 * s, cRoll: -0.2 * s, hRoll: -0.1 * s });
move("uf-jump", [R(0, "knee", 0.12, 0.13, 0.1), R(0.5, "step", 0.14), L(1, "knee", -0.12, 0.13, -0.1), L(1.5, "step", -0.14), R(2, "knee", 0.12, 0.13, 0.1), R(2.5, "step", 0.14), L(3, "knee", -0.12, 0.13, -0.1), L(3.5, "step", -0.15), ...rock(0.19, 0.3).slice(4)], { bounce: 0.06, hip: 1.5, sink: 0.01 }, [[1, SLAP(1), 0.46], [2, SLAP(-1), 0.5], [3, SLAP(1), 0.5], [4, SLAP(-1), 0.5], [5, SIDES_DOWN(0, 1), 0.5], [6, SIDES_DOWN(0.4, -1), 0.5], [7, SIDES_DOWN(0.75, 1), 0.5], [8, SIDES_DOWN(1, -1), 0.5]]);
/** "Uptown funk you up": fists pumped up to one side twice, and the other; then hips, a hand on the belt and one in the air */
const PUMPS = (s: Side, k: number): Part => P({ hR: [0.22 + 0.12 * s, 0.30 + 0.16 * k, 0.15], hL: [-0.22 + 0.12 * s, 0.30 + 0.16 * k, 0.15] }, palms(-0.3, 0, 1), elbows(1, -0.4, -0.1), { cRoll: -0.12 * s, hRoll: 0.05 * s, hPitch: -0.12, px: 0.04 * s });
const BELT = (s: Side): Part => P(hand(-1, [0.06, -0.33, 0.19], [-0.2, 0, -1], [1, -0.1, -0.4], [-0.8, -0.3, 0.2]), hand(1, [0.27 + 0.05 * s, 0.42, 0.1], [-0.2, 0, 1], [1, -0.1, -0.2]), { px: 0.055 * s, roll: 0.16 * s, cRoll: -0.18 * s, hRoll: -0.08 * s, hPitch: -0.06 });
move("uf-up", STEP_TAP, { bounce: 0.055, hip: 1.3, sink: 0.02 }, [[1, PUMPS(1, 1), 0.42], [1.5, PUMPS(1, 0), 0.34], [2, PUMPS(1, 1), 0.34], [3, PUMPS(-1, 1), 0.46], [3.5, PUMPS(-1, 0), 0.34], [4, PUMPS(-1, 1), 0.34], [5, BELT(1), 0.5], [6, BELT(-1), 0.46], [7, BELT(1), 0.46], [8, BELT(-1), 0.46]]);

export const UPTOWN_ANIMS = D;
