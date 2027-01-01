// 海草舞. The seaweed is the official video's: one forearm lying across, the other standing on it, its hand flopping over and
// up with every half beat; and both hands flopping beside the head. The rest is the choreography by 申旭阔 that everybody
// learnt at the end of 2017, whole, half a beat at a time (2026-12-31): both arms rippling out to one side, the lunges and
// the bow, the squats with an arm flung out, the run on the spot, leaning back, rising and sinking, the bow and arrow; the
// rap; and the blade of grass that turns into a hero. Sides are the screen's.
import { L, R } from "../footwork";
import { P, TAU, both, clapAt, elbows, fingers, hand, palms } from "../kit";
import { type Part } from "../pose";
import { from, rock, routine, wrap, type Hit } from "../routine";

const { D, move } = routine();
type Side = 1 | -1;
const flip = (s: Side) => -s as Side;

const GROOVE = { bounce: 0.05, hip: 1.2, sink: 0.025 };
const HIPHAND = (s: Side): Part => hand(s, [0.2, -0.375, 0.0], [-1, 0, -0.1], [1, 0, -0.35], [-0.2, -0.5, 0.84]);
const LOW = (s: Side): Part => hand(s, [0.26, -0.42, 0.06], [-0.9, 0, 0.3], [0.6, -0.3, -0.9]);
const SKY = (s: Side): Part => hand(s, [0.19, 0.55, 0.06], [-0.3, 0, 1], [1, 0, -0.2], [0.1, 1, 0]);
const YOU = (s: Side): Part => hand(s, [0.08, 0.10, 0.54], [0, -1, 0.1], [0.7, -0.9, 0], [0, 0.05, 1]);
const VEE = (k = 0): Part => P(both(0.34 + 0.04 * k, 0.43, 0.06), palms(0, 0, 1), fingers(0.45, 0.9, 0), elbows(1, 0.1, -0.2), { hPitch: -0.14 });
const TEE = (k = 0): Part => P(both(0.54, 0.08 + 0.05 * k, 0.06), palms(0, -0.7, 0.6), fingers(1, 0.05, 0.1), elbows(1, -0.1, -0.3), { hPitch: -0.06 });
/** folded right over, hands to the floor */
const BOW: Part = P(both(0.15, -0.16, 0.46), palms(0, -0.6, 0.8), fingers(0.1, 0.8, 0.6), elbows(1, -0.1, -0.2), { pitch: 0.55, cPitch: 0.55, hPitch: 0.1, py: -0.10 });
/** hands on the shoulders, elbows out */
const SHOULDERS = (k = 0): Part => P(both(0.175, 0.085, 0.10), palms(-0.2, -0.9, -0.2), fingers(-0.5, 0, -0.85), elbows(1, 0.1 + 0.2 * k, 0.3), { hPitch: -0.04 });
/** beside the head, wrists loose: out on the beat, in between */
const BYHEAD = (s: Side, k: number): Part => P(both(0.27 + 0.02 * k, 0.23 + 0.03 * k, 0.12), palms(-0.2, k > 0 ? 0 : -0.8, k > 0 ? 1 : 0.4), fingers(k > 0 ? 0.25 : -0.3, k > 0 ? 1 : 0.05, k > 0 ? 0.1 : 0.95), elbows(1, -0.5, -0.1), { cRoll: -0.1 * s, hRoll: 0.08 * s });

// ---------- before anybody sings

/** an arm straight up and nothing but hips; change */
move("hc-start", rock(0.2, 0.35), { bounce: 0.045, hip: 1.9, sink: 0.03 }, [[1, P(SKY(1), HIPHAND(-1), { hPitch: -0.1 }), 0.5], [2, P(SKY(1), HIPHAND(-1), { hPitch: -0.1, cRoll: 0.06 })], [3, P(SKY(1), HIPHAND(-1), { hPitch: -0.1 })], [4, P(SKY(1), HIPHAND(-1), { hPitch: -0.1, cRoll: 0.06 })], [5, P(SKY(-1), HIPHAND(1), { hPitch: -0.1 }), 0.5], [6, P(SKY(-1), HIPHAND(1), { hPitch: -0.1, cRoll: -0.06 })], [7, P(SKY(-1), HIPHAND(1), { hPitch: -0.1 })], [8, P(SKY(-1), HIPHAND(1), { hPitch: -0.1, cRoll: -0.06 })]]);
/** arms crossing low and flying open, three times; hands behind your head; an arm out at everybody, its hand flopping */
const CROSSED: Part = P({ hR: [-0.11, -0.22, 0.27], hL: [0.11, -0.25, 0.22] }, palms(0, -0.4, -0.9), { qR: [-0.8, -0.5, 0.2], qL: [0.8, -0.5, 0.2] }, elbows(1, -0.2, 0), { cPitch: 0.12 });
const FLOWN: Part = P(both(0.42, -0.18, 0.12), palms(0, -0.3, 0.9), fingers(0.9, -0.3, 0.1), elbows(1, -0.3, -0.3), { cPitch: -0.03 });
const NAPE: Part = P(both(0.145, 0.24, -0.07), palms(-0.9, 0.1, 0.2), fingers(-0.7, 0.3, -0.62), elbows(1, 0.25, 0.1), { hPitch: 0.1 });
const REACHED = (s: Side, k: number): Part => P(hand(s, [0.06, 0.12 + 0.03 * k, 0.52], [0, -0.9 + 0.5 * (1 - k), 0.4 - 0.9 * (1 - k)], [0.8, -0.7, 0], [0, k > 0 ? 0.5 : -0.75, 0.8]), hand(flip(s), [0.24, 0.08, 0.14], [0, 0, 1], [0.9, -0.9, 0], [0.1, 1, 0]), { cYaw: -0.14 * s });
move("hc-cross", rock(0.24, 0.45), GROOVE, [[1, CROSSED, 0.4], [1.5, FLOWN, 0.36], [2, CROSSED, 0.36], [2.5, FLOWN, 0.36], [3, CROSSED, 0.36], [3.5, FLOWN, 0.36], [4, P(FLOWN, { hR: [0.44, -0.12, 0.12], hL: [-0.44, -0.12, 0.12] }), 0.34], [5, NAPE, 0.46], [6, REACHED(1, 1), 0.46], [6.5, REACHED(1, 0), 0.34], [7, REACHED(1, 1), 0.34], [7.5, REACHED(1, 0), 0.34], [8, REACHED(1, 1), 0.34]]);

// ---------- 海草海草海草海草

/** the seaweed: one forearm across, the other standing on it, its hand flopping over and up; then the other arm */
const WEED = (s: Side, k: number): Part => P(hand(s, [0.25 + 0.03 * k, 0.165 + 0.02 * k, 0.25], [-0.25, 0, 0.95], [0.25, -1, 0.15], [k > 0 ? 0.3 : -0.6, k > 0 ? 1 : 0.15, k > 0 ? 0 : 0.75]), hand(flip(s), [-0.19, -0.16, 0.26], [0, -1, 0], [1, 0.05, 0], [-1, 0, 0.05]), { cRoll: -0.07 * s * k, hRoll: 0.1 * s * (k > 0 ? 1 : -0.3), hYaw: 0.06 * s, px: 0.02 * s });
move("hc-seaweed", rock(0.19, 0.3), GROOVE, [1, 2, 3, 4, 5, 6, 7, 8].flatMap((c): Hit[] => { const s: Side = c < 5 ? 1 : -1; return [[c, WEED(s, 1), c % 4 === 1 ? 0.46 : 0.36], [c + 0.5, WEED(s, 0), 0.36]]; }));
/** both arms straight out to one side and rippling; gathered in; and out to the other */
const RIPPLE = (s: Side, k: number): Part => P({ hR: s > 0 ? [0.53, 0.06 + 0.05 * k, 0.16] : [-0.20, 0.03 - 0.05 * k, 0.40], hL: s > 0 ? [0.20, 0.03 - 0.05 * k, 0.40] : [-0.53, 0.06 + 0.05 * k, 0.16] }, palms(0, -0.95, 0.2), { qR: [0.9 * s, k > 0 ? 0.4 : -0.5, 0.25], qL: [0.9 * s, k > 0 ? -0.5 : 0.4, 0.25] }, elbows(0.8, -0.5, -0.2), { cYaw: 0.26 * s, hYaw: 0.06 * s, cRoll: -0.05 * s, px: 0.02 * s });
const GATHERED: Part = P(both(0.07, -0.07, 0.25), palms(-0.3, -0.8, -0.4), fingers(-0.6, 0, 0.6), elbows(1, -0.1, 0));
move("hc-waves", [0, 4].flatMap((b) => { const s = b ? 1 : -1; return [R(b, "step", 0.18, 0, 0.3), L(b + 1, "lean", -0.18, 0, -0.3), R(b + 2, "lean", 0.18, 0, 0.3), L(b + 3, "lean", -0.18, 0, -0.3 - 0.05 * s)]; }), { bounce: 0.06, hip: 1.1, sink: 0.035 }, [1, 2, 3, 4, 5, 6, 7, 8].flatMap((c): Hit[] => { const s: Side = c < 5 ? -1 : 1; return c === 5 ? [[4.9, GATHERED, 0.4], [5.4, RIPPLE(s, 0), 0.4]] : [[c, RIPPLE(s, 1), c === 1 ? 0.5 : 0.36], ...(c === 4 ? [] : [[c + 0.5, RIPPLE(s, 0), 0.36] as Hit])]; }));
/** a lunge and a push to one side, in; to the other, in; both arms up, on your shoulders, up; and right down to the floor */
const SHOVE = (s: Side): Part => P({ hR: s > 0 ? [0.54, 0.05, 0.16] : [-0.10, 0.02, 0.40], hL: s > 0 ? [0.10, 0.02, 0.40] : [-0.54, 0.05, 0.16] }, { pR: [s, 0.1, 0.25], pL: [s, 0.1, 0.25] }, { qR: [0.2 * s, 0.95, 0.1], qL: [0.2 * s, 0.95, 0.1] }, elbows(0.8, -0.6, -0.2), { cYaw: 0.3 * s, hYaw: 0.1 * s, cRoll: -0.1 * s, px: 0.04 * s, py: -0.03 });
const TUCKED: Part = P(both(0.12, -0.05, 0.22), palms(-0.8, 0, 0.3), fingers(-0.1, 0.95, 0.2), elbows(0.9, -0.9, 0));
move("hc-storm", [R(0, "step", 0.38, 0, 0.6), R(1, "step", 0.07), L(2, "step", -0.38, 0, -0.6), L(3, "step", -0.07), R(4, "step", 0.25, 0, 0.45), L(4.06, "step", -0.25, 0, -0.45), R(5, "lean", 0.25, 0, 0.45), L(6, "lean", -0.25, 0, -0.45), R(6.6, "step", 0.11), L(7, "step", -0.11)], { bounce: 0.045, hip: 0.6, sink: 0.02 }, [[1, SHOVE(1), 0.46], [2, TUCKED, 0.44], [3, SHOVE(-1), 0.46], [4, TUCKED, 0.44], [5, VEE(1), 0.46], [6, SHOULDERS(), 0.44], [7, VEE(1), 0.44], [8, BOW, 0.5]]);
/** free and easy: both hands flopping beside your head, knees and hips; an arm up; and a finger at everybody */
move("hc-free", rock(0.2, 0.35), { bounce: 0.05, hip: 1.9, sink: 0.04 }, [...[1, 2, 3, 4].flatMap((c): Hit[] => [[c, BYHEAD(c % 2 ? 1 : -1, 1), c === 1 ? 0.5 : 0.36], [c + 0.5, BYHEAD(c % 2 ? 1 : -1, 0), 0.36]]), [5, P(SKY(1), HIPHAND(-1), { hPitch: -0.12 }), 0.46], [6, P(SKY(1), HIPHAND(-1), { hPitch: -0.12, cRoll: 0.07 })], [7, P(YOU(1), HIPHAND(-1), { cYaw: -0.16, hRoll: 0.06 }), 0.46], [8, P(YOU(1), HIPHAND(-1), { cYaw: -0.16, hRoll: -0.08 })]]);

// ---------- 人海啊 茫茫啊

/** arms over your head; down wide, both flung out to one side; up; and to the other */
const WRAP: Part = P({ hR: [-0.03, 0.40, 0.08], hL: [0.03, 0.44, 0.03] }, palms(0, -0.9, 0.2), { qR: [-1, 0.1, 0], qL: [1, 0.1, 0] }, elbows(1, 0.3, 0.1), { hPitch: 0.06 });
const FLING = (s: Side): Part => P({ hR: s > 0 ? [0.47, 0.30, 0.10] : [-0.08, 0.17, 0.27], hL: s > 0 ? [0.08, 0.17, 0.27] : [-0.47, 0.30, 0.10] }, palms(0, -0.5, 0.8), { qR: [0.9 * s, 0.5, 0], qL: [0.9 * s, 0.5, 0] }, elbows(0.9, -0.2, 0), { cYaw: 0.2 * s, hYaw: 0.06 * s, cRoll: -0.1 * s, py: -0.10, hPitch: 0.04 });
move("hc-crowd", [R(0, "step", 0.28, 0, 0.55), L(1, "step", -0.28, 0, -0.55), ...[2, 4, 6].flatMap((b) => [R(b, "lean", 0.28, 0, 0.55), L(b + 1, "lean", -0.28, 0, -0.55)])], { bounce: 0.02, hip: 0.5, sink: 0.05 }, [[1, WRAP, 0.5], [2, FLING(1), 0.46], [3, WRAP, 0.46], [4, FLING(-1), 0.46], [5, WRAP, 0.46], [6, FLING(1), 0.46], [7, WRAP, 0.46], [8, FLING(-1), 0.46]]);
/** running on the spot, heels flicking, fists by your chest; and a kick with both arms open */
const JOG = (s: Side): Part => P({ hR: [0.17, s < 0 ? 0.02 : -0.12, s < 0 ? 0.28 : 0.10], hL: [-0.17, s > 0 ? 0.02 : -0.12, s > 0 ? 0.28 : 0.10] }, palms(-1, 0, 0), elbows(0.6, -0.7, -0.9), { cYaw: 0.12 * s, hPitch: -0.04 });
move("hc-shuffle", [...[0, 2, 4].flatMap((b) => [R(b, "step", 0.15, 0.10, 0.2), L(b + 0.5, "flick", -0.08, -0.22, -0.1, 0.2), L(b + 1, "step", -0.15, 0.10, -0.2), R(b + 1.5, "flick", 0.08, -0.22, 0.1, 0.2)]), R(6, "step", 0.10), L(7, "kick", -0.30, 0.42, -0.3, 0.34)].filter((f) => !(f.at === 5.5)).concat([L(7.6, "step", -0.11)]), { bounce: 0.06, hip: 0.6, sink: 0.01 }, [...[1, 2, 3, 4, 5, 6].map((c): Hit => [c, JOG(c % 2 ? 1 : -1), 0.5]), [7, TUCKED, 0.46], [8, P(TEE(0), { cPitch: -0.1 }), 0.42]]);
/** side on, and back you go: lower with every beat, hands up in front of you; stand with your arms wide; and bow */
const BACK = (k: number): Part => P(both(0.15, 0.0 + 0.02 * k, 0.28), palms(0, -0.4, 0.9), fingers(0, 0.9, 0.4), elbows(0.9, -0.8, 0), { pitch: -0.16 - 0.05 * k, cPitch: -0.26 - 0.05 * k, hPitch: 0.1, py: -0.05 - 0.018 * k });
move("hc-limbo", [R(0, "step", 0.04, -0.12, -1.0), L(1, "step", -0.04, 0.12, -1.0), R(2, "lean", 0.04, -0.12, -1.0), L(3, "lean", -0.04, 0.12, -1.0), R(4, "lean", 0.04, -0.12, -1.0), L(5, "lean", -0.04, 0.12, -1.0), R(6, "step", 0.11), L(7, "step", -0.11)], { bounce: 0.03, hip: 0.3, sink: 0.03, turn: 0 }, [[1, P(both(0.22, -0.34, 0.16), palms(0, -1, 0.1), fingers(0.1, 0, 1), elbows(0.9, -0.1, -0.7), { hPitch: -0.04 }), 0.5], [2, BACK(0), 0.5], [3, BACK(1), 0.44], [4, BACK(2), 0.44], [5, BACK(3), 0.44], [6, BACK(4), 0.44], [7, TEE(1), 0.5], [8, BOW, 0.5]], {
  face: (p) => { const q = wrap(p); return -1.0 * (from(q, -0.4, 0.5) * (1 - from(q, 5.3, 6)) + (q > 7.6 ? from(q - 8, -0.4, 0.5) : 0)); },
  extra: (p, o) => { const q = wrap(p); o.hYaw += 0.75 * from(q, 0.2, 1) * (1 - from(q, 5.2, 5.9)); },
});
/** up with your arms wide, and sink; up, and sink; a jump and land wide; one arm round and up */
const SUNK: Part = P(both(0.17, -0.20, 0.42), palms(0, -0.7, 0.6), fingers(0.1, 0.5, 0.8), elbows(0.9, -0.3, -0.3), { pitch: 0.36, cPitch: 0.42, hPitch: -0.1, py: -0.17 });
move("hc-sink", [R(0, "step", 0.12), L(1, "step", -0.12), R(2, "lean", 0.12), L(3, "lean", -0.12), R(4, "knee", 0.10, 0.12, 0.2, 0.26), R(4.6, "step", 0.25, 0, 0.45), L(5, "step", -0.25, 0, -0.45), R(6, "lean", 0.25, 0, 0.45), L(7, "lean", -0.25, 0, -0.45)], { bounce: 0.03, hip: 0.6, sink: 0.01 }, [[1, TEE(1), 0.46], [2, SUNK, 0.5], [3, TEE(1), 0.5], [4, SUNK, 0.5], [5, TUCKED, 0.5], [6, FLOWN, 0.44], [7, P(SKY(1), LOW(-1), { hPitch: -0.12, cRoll: -0.06 }), 0.5], [8, P(FLOWN, { hPitch: -0.06 }), 0.5]]);

// ---------- 人生啊 如梦啊

/** a bow and arrow: both arms drawn up to one side over a deep knee, and pulled four times; the other side */
const ARCHER = (s: Side, k: number): Part => P(hand(s, [0.46 + 0.03 * k, 0.30 + 0.03 * k, 0.10], [-0.1, -0.3, 0.9], [0.8, -0.5, -0.2], [0.85, 0.55, 0]), hand(flip(s), [-0.13 + 0.06 * k, 0.03 + 0.02 * k, 0.26], [0, -0.3, -0.9], [0.95, 0.15, 0], [-0.9, 0.4, 0]), { cYaw: 0.18 * s, hYaw: 0.1 * s, cRoll: -0.12 * s, px: -0.05 * s * k, hPitch: -0.04 });
move("hc-archer", [R(0, "step", 0.33, 0, 0.55), L(1, "lean", -0.33, 0, -0.5), R(2, "lean", 0.33, 0, 0.55), L(3, "lean", -0.33, 0, -0.5), R(4, "lean", 0.33, 0, 0.55), L(5, "lean", -0.33, 0, -0.5), R(6, "lean", 0.33, 0, 0.55), L(7, "lean", -0.33, 0, -0.5)], { bounce: 0.04, hip: 0.9, sink: 0.05 }, [1, 2, 3, 4, 5, 6, 7, 8].flatMap((c): Hit[] => { const s: Side = c < 5 ? 1 : -1; return [[c, ARCHER(s, 1), c % 4 === 1 ? 0.48 : 0.36], ...(c % 4 === 0 ? [] : [[c + 0.5, ARCHER(s, 0), 0.36] as Hit])]; }));
/** dreaming: hands by your ears, hips going round; fold over a knee; and up, as if nothing had happened */
const FOLDED: Part = P(both(0.19, 0.10, 0.17), palms(-0.7, 0, 0.3), fingers(-0.2, 0.9, 0.1), elbows(0.9, -0.3, 0.6), { pitch: 0.24, cPitch: 0.50, hPitch: 0.16, py: -0.05 });
move("hc-dream", [...rock(0.2, 0.35).slice(0, 4), R(4, "step", 0.08), L(5, "knee", -0.05, 0.16, -0.1, 0.34), L(6, "step", -0.12), R(7, "touch", 0.13, 0.06, 0.4)], { bounce: 0.035, hip: 1.8, sink: 0.03 }, [...[1, 2, 3, 4].flatMap((c): Hit[] => [[c, BYHEAD(c % 2 ? 1 : -1, 1), c === 1 ? 0.5 : 0.4], [c + 0.5, BYHEAD(c % 2 ? 1 : -1, 0), 0.4]]), [5, VEE(0), 0.46], [6, FOLDED, 0.44], [7, P(LOW(1), LOW(-1), { hPitch: -0.1, cPitch: -0.04 }), 0.5], [8, P(HIPHAND(1), LOW(-1), { hPitch: -0.12, hRoll: 0.1 }), 0.44]]);
/** lean back and throw an arm up; fold down to your knee; roll up; and again with the other */
const THROWN = (s: Side): Part => P(hand(s, [0.24, 0.52, 0.02], [-0.3, 0, 1], [1, 0, -0.3], [0.3, 0.95, 0]), LOW(flip(s)), { cPitch: -0.16, pitch: -0.05, hPitch: -0.16, cRoll: -0.1 * s, hYaw: 0.14 * s });
const KNEE = (s: Side): Part => P({ hR: [0.10 + 0.05 * s, -0.20, 0.38], hL: [-0.10 + 0.05 * s, -0.20, 0.38] }, palms(0, -0.8, 0.2), fingers(0, 0.2, 0.9), elbows(0.9, -0.3, -0.3), { pitch: 0.30, cPitch: 0.38, hPitch: 0.06, py: -0.10, cYaw: 0.14 * s });
move("hc-dear", [R(0, "step", 0.20, 0, 0.3), L(1, "touch", -0.04, 0.06), L(2, "step", -0.20, 0.02, -0.3), R(3, "lean", 0.16, 0, 0.3), L(4, "lean", -0.20, 0.02, -0.3), R(5, "touch", 0.04, 0.06), R(6, "step", 0.20, 0.02, 0.3), L(7, "lean", -0.20, 0.02, -0.3)], { bounce: 0.03, hip: 1.1, sink: 0.02 }, [[1, THROWN(-1), 0.5], [2, P(THROWN(-1), { cPitch: -0.19 })], [3, KNEE(-1), 0.5], [4, P(TUCKED, { hPitch: -0.04 }), 0.5], [5, THROWN(1), 0.5], [6, P(THROWN(1), { cPitch: -0.19 })], [7, KNEE(1), 0.5], [8, P(TUCKED, { hPitch: -0.04 }), 0.5]]);
/** where are you: all the way round with an arm up, looking; and a finger and thumb under your chin */
const CHIN = (k: number): Part => P(hand(1, [0.085, 0.035 + 0.01 * k, 0.20], [-0.3, 0.4, -0.85], [0.9, -1, 0], [-0.55, 0.8, 0]), hand(-1, [-0.06, -0.17, 0.22], [0, 0, -1], [1, -0.4, 0], [-1, 0.05, 0]), { hRoll: 0.09 * k, hPitch: -0.05, cYaw: 0.08 });
move("hc-where", [R(0, "step", 0.10, -0.06, 1.2), L(1, "step", 0.12, 0.04, 2.7), R(2, "step", -0.12, 0.02, 4.3), L(3, "step", -0.13, 0, TAU - 0.15), R(4, "step", 0.19, 0, TAU + 0.3), L(5, "lean", -0.15, 0, TAU - 0.25), R(6, "lean", 0.19, 0, TAU + 0.3), L(7, "lean", -0.15, 0, TAU - 0.25)], { bounce: 0.04, hip: 1, sink: 0.015, turn: 0 }, [[1, P(hand(1, [0.34, 0.44, 0.06], [-0.1, 0, 1], [1, -0.1, -0.2], [0.5, 0.85, 0]), LOW(-1), { hPitch: -0.1 }), 0.5], [3.6, P(hand(1, [0.34, 0.44, 0.06], [-0.1, 0, 1], [1, -0.1, -0.2], [0.5, 0.85, 0]), LOW(-1), { hPitch: -0.1 })], [5, CHIN(1), 0.6], [6, CHIN(-1), 0.5], [7, CHIN(1), 0.5], [8, CHIN(-1), 0.5]], { face: (p) => { const q = wrap(p); return q < 7.8 ? TAU * from(q, -0.2, 3.5) : TAU + TAU * from(q - 8, -0.2, 3.5); } });

// ---------- the rap

/** hands on your shoulders, elbows and legs out; an arm up; side on, strolling; a clap over your head */
const STROLL = (s: Side): Part => P({ hR: [0.25, s < 0 ? -0.22 : -0.36, s < 0 ? 0.20 : -0.08], hL: [-0.25, s > 0 ? -0.22 : -0.36, s > 0 ? 0.20 : -0.08] }, palms(-0.9, 0, 0), elbows(0.8, -0.3, -0.9), { cPitch: -0.06, hPitch: -0.06, cRoll: -0.05 * s });
move("hc-elbow", [R(0, "step", 0.10), L(0.6, "kick", -0.36, 0.06, -0.5, 0.16), L(1, "step", -0.10), R(1.6, "kick", 0.36, 0.06, 0.5, 0.16), R(2, "step", 0.10), L(3, "step", -0.12), R(4, "step", 0.04, -0.1, 0.9), L(5, "step", -0.04, 0.1, 0.9), R(6, "step", 0.04, -0.1, 0.9), L(7, "step", -0.12)], { bounce: 0.055, hip: 1, sink: 0.02, turn: 0.4 }, [[1, P(SHOULDERS(0), { cRoll: -0.16, cYaw: 0.1 }), 0.46], [2, P(SHOULDERS(0), { cRoll: 0.16, cYaw: -0.1 }), 0.5], [3, P(SHOULDERS(0), { cRoll: -0.16, cYaw: 0.1 }), 0.5], [4, P(SKY(1), LOW(-1), { hPitch: -0.1 }), 0.46], [5, STROLL(1), 0.5], [6, STROLL(-1), 0.5], [7, STROLL(1), 0.5], [8, clapAt(0, 0.49, 0.10), 0.46]], {
  face: (p) => { const q = wrap(p); return 0.95 * from(q, 3.3, 4.1) * (1 - from(q, 6.2, 7)); },
  extra: (p, o) => { const q = wrap(p); o.hYaw -= 0.6 * from(q, 3.5, 4.2) * (1 - from(q, 6.1, 6.9)); },
});
/** down wide, arms thrown out; your muscles; out, folded; both arms up; hands on your hips, and two hips */
const FLEX = (k = 0): Part => P(both(0.35, 0.20 + 0.03 * k, 0.05), palms(-0.7, 0, -0.5), fingers(-0.3, 0.95, 0), elbows(0.9, -0.9, -0.1), { cPitch: -0.07, hPitch: -0.06 });
const ARMSFOLDED: Part = P({ hR: [-0.15, -0.075, 0.255], hL: [0.15, -0.115, 0.205] }, palms(0, -0.35, -0.95), { qR: [-0.95, 0.15, 0], qL: [0.95, 0.15, 0] }, elbows(1, -0.1, 0.05), { hPitch: -0.06, cPitch: -0.04 });
move("hc-flex", [R(0, "step", 0.30, 0, 0.6), L(1, "step", -0.14), R(2, "step", 0.24, 0, 0.4), L(3, "step", -0.24, 0, -0.4), R(4, "lean", 0.24, 0, 0.4), L(5, "lean", -0.24, 0, -0.4), R(6, "lean", 0.24, 0, 0.4), L(7, "lean", -0.24, 0, -0.4)], { bounce: 0.05, hip: 1, sink: 0.025 }, [[1, P(FLOWN, { py: -0.12, cPitch: 0.14, hPitch: -0.14 }), 0.46], [2, FLEX(1), 0.46], [3, TEE(0), 0.46], [4, ARMSFOLDED, 0.48], [5, VEE(1), 0.5], [6, P(HIPHAND(1), HIPHAND(-1)), 0.5], [7, P(HIPHAND(1), HIPHAND(-1), { roll: 0.14, px: 0.05, cRoll: -0.16 }), 0.5], [8, P(HIPHAND(1), HIPHAND(-1), { roll: -0.14, px: -0.05, cRoll: 0.16 }), 0.5]]);
/** hands on your hips and only hips, four; arms wide; fold over a knee; jump open; and down */
const HIPPED = (s: Side): Part => P(HIPHAND(1), HIPHAND(-1), { roll: 0.17 * s, px: 0.06 * s, cRoll: -0.2 * s, hRoll: 0.04 * s });
move("hc-hips", [...rock(0.24, 0.45).slice(0, 4), R(4, "step", 0.28, 0, 0.45), L(5, "knee", -0.02, 0.18, 0, 0.34), L(6, "step", -0.28, 0, -0.45), R(7, "step", 0.11), L(7.06, "step", -0.11)], { bounce: 0.035, hip: 1, sink: 0.035 }, [[1, HIPPED(1), 0.5], [2, HIPPED(-1), 0.5], [3, HIPPED(1), 0.5], [4, HIPPED(-1), 0.5], [5, TEE(0), 0.46], [6, P(FOLDED, both(0.12, -0.12, 0.34), palms(0, -0.9, 0), elbows(0.9, -0.2, -0.3)), 0.44], [7, FLOWN, 0.44], [8, BOW, 0.48]]);
/** cool, one way and the other; down wide with your arms level, twice; together; a finger from your lips up to the sky */
move("hc-sky", [R(0, "step", 0.20, 0, 0.35), L(1, "lean", -0.16, 0, -0.2), R(2, "step", 0.30, 0, 0.6), L(3, "step", -0.30, 0, -0.6), R(4, "step", 0.09), L(5, "step", -0.20, 0, -0.3), R(6, "lean", 0.12, 0, 0.3), L(7, "lean", -0.20, 0, -0.3)], { bounce: 0.04, hip: 1.1, sink: 0.015 }, [[1, P(LOW(1), LOW(-1), { hPitch: -0.12, hYaw: 0.3, cPitch: -0.06 }), 0.5], [2, P(LOW(1), LOW(-1), { hPitch: -0.12, hYaw: -0.3, cPitch: -0.06 }), 0.5], [3, P(TEE(0), { py: -0.12 }), 0.46], [3.5, P(TEE(1), { py: -0.05 }), 0.36], [4, P(TEE(0), { py: -0.12 }), 0.36], [5, TEE(1), 0.46], [6, P(hand(1, [0.02, 0.13, 0.21], [-0.8, 0, -0.2], [0.9, -0.8, 0], [-0.1, 1, 0.1]), HIPHAND(-1), { hPitch: 0.02 }), 0.5], [7, P(hand(1, [0.10, 0.52, 0.12], [-0.4, 0, 0.9], [1, -0.1, 0], [0, 1, 0]), HIPHAND(-1), { hPitch: -0.24 }), 0.8], [8, P(hand(1, [0.14, 0.56, 0.08], [-0.4, 0, 0.9], [1, -0.1, 0], [0, 1, 0]), HIPHAND(-1), { hPitch: -0.28, cRoll: 0.05 })]]);
/** looking a long way off: lean back, a hand at your brow, the other arm out behind; the other side */
const FAR = (s: Side, k: number): Part => P(hand(flip(s), [0.12, 0.275, 0.15], [-0.1, -1, 0.15], [1, 0.1, -0.1], [-0.9, 0.1, 0.3]), hand(s, [0.44, -0.22 - 0.03 * k, -0.06], [0, -0.3, 0.9], [0.8, -0.2, -0.6], [0.9, -0.5, -0.1]), { cPitch: -0.13 - 0.04 * k, pitch: -0.05, cRoll: 0.13 * s, hPitch: -0.1, hYaw: -0.22 * s, px: -0.02 * s });
move("hc-far", rock(0.24, 0.4), { bounce: 0.045, hip: 0.8, sink: 0.02 }, [1, 2, 3, 4, 5, 6, 7, 8].flatMap((c): Hit[] => { const s: Side = c < 5 ? 1 : -1; return [[c, FAR(s, 1), c % 4 === 1 ? 0.5 : 0.36], ...(c % 4 === 0 ? [] : [[c + 0.5, FAR(s, 0), 0.36] as Hit])]; }));
/** wings: lean out over one leg with your arms spread, the other leg up behind; up; and over the other */
const WINGS = (s: Side): Part => P(both(0.53, 0.06, 0.05), palms(0, -0.9, 0.3), fingers(1, 0.05, 0), elbows(1, 0, -0.3), { pitch: 0.34, cPitch: 0.34, hPitch: -0.44, cRoll: -0.12 * s, py: -0.03 });
move("hc-wings", [R(0, "step", 0.10), L(1, "flick", -0.10, -0.42, -0.1, 0.34), L(2, "step", -0.10), R(3, "touch", 0.08, 0.05), R(3.6, "step", 0.10), L(4, "step", -0.10), R(5, "flick", 0.10, -0.42, 0.1, 0.34), R(6, "step", 0.10), L(7, "step", -0.10)], { bounce: 0.04, hip: 0.6, sink: 0.01 }, [[1, P(HIPHAND(1), HIPHAND(-1)), 0.46], [2, WINGS(1), 0.48], [3, P(FLOWN), 0.5], [4, P(HIPHAND(1), HIPHAND(-1)), 0.46], [5, P(HIPHAND(1), HIPHAND(-1))], [6, WINGS(-1), 0.48], [7, P(FLOWN), 0.5], [8, P(HIPHAND(1), HIPHAND(-1)), 0.46]]);

// ---------- a blade of grass, and a hero

/** grass in the wind: both arms up, blown from side to side; tall; and down it goes */
const BLOWN = (s: Side): Part => P({ hR: [0.20 + 0.17 * s, 0.47, 0.07], hL: [-0.20 + 0.17 * s, 0.47, 0.07] }, palms(0, 0, 1), { qR: [0.5 * s, 0.85, 0], qL: [0.5 * s, 0.85, 0] }, elbows(1, 0, -0.2), { cRoll: -0.17 * s, hRoll: -0.06 * s, px: 0.03 * s, hPitch: -0.1 });
const SMALL = (k: number): Part => P(both(0.11, -0.05, 0.24), palms(-0.7, 0.3, -0.2), fingers(-0.1, 0.95, 0), elbows(0.9, -0.9, 0), { py: -0.22 - 0.02 * k, pitch: 0.2, cPitch: 0.26, hPitch: -0.34 });
move("hc-grass", rock(0.22, 0.4), { bounce: 0.045, hip: 1, sink: 0.02 }, [[1, BLOWN(1), 0.5], [2, BLOWN(-1), 0.6], [3, BLOWN(1), 0.6], [4, BLOWN(-1), 0.6], [5, P(SKY(1), SKY(-1), { hPitch: -0.16 }), 0.5], [6, P(SKY(1), SKY(-1), { hPitch: -0.16, py: 0.012 })], [7, SMALL(0), 0.6], [8, SMALL(1)]]);
/** a knee up and both arms; down; the other knee; a bow to the floor; and up: muscles, four times */
move("hc-hero", [R(0, "knee", 0.10, 0.15, 0.2, 0.38), R(1, "step", 0.14), L(2, "knee", -0.10, 0.15, -0.2, 0.38), L(3, "step", -0.14), R(4, "step", 0.26, 0, 0.45), L(5, "step", -0.26, 0, -0.45), R(6, "lean", 0.26, 0, 0.45), L(7, "lean", -0.26, 0, -0.45)], { bounce: 0.05, hip: 0.8, sink: 0.015 }, [[1, VEE(1), 0.46], [2, TUCKED, 0.44], [3, VEE(1), 0.46], [4, BOW, 0.5], [5, FLEX(1), 0.56], [5.5, FLEX(0), 0.34], [6, FLEX(1), 0.34], [6.5, FLEX(0), 0.34], [7, FLEX(1), 0.34], [7.5, FLEX(0), 0.34], [8, FLEX(1), 0.34]]);
/** ready for anything: fists up, bouncing; two punches; elbows out; and your muscles */
const GUARD = (s: Side): Part => P({ hR: [0.10, 0.06, 0.25], hL: [-0.10, 0.06, 0.25] }, palms(-0.9, 0, -0.1), elbows(0.7, -1, 0), { cYaw: 0.1 * s, py: -0.02, cPitch: 0.08 });
const PUNCH = (s: Side): Part => P(hand(s, [0.05, 0.05, 0.52], [0, -1, 0], [0.7, -0.8, 0], [0, 0, 1]), hand(flip(s), [0.11, 0.05, 0.22], [-0.9, 0, -0.1], [0.7, -1, 0], [-0.1, 0.9, 0.2]), { cYaw: -0.26 * s, cPitch: 0.06 });
move("hc-fight", rock(0.22, 0.4), { bounce: 0.055, hip: 0.8, sink: 0.04 }, [[1, GUARD(1), 0.5], [2, GUARD(-1), 0.5], [3, PUNCH(1), 0.4], [3.5, GUARD(1), 0.34], [4, PUNCH(-1), 0.36], [5, ARMSFOLDED, 0.5], [6, P(ARMSFOLDED, { hRoll: 0.1 })], [7, FLEX(1), 0.5], [7.5, FLEX(0), 0.34], [8, FLEX(1), 0.34]]);

export const HAICAOWU_ANIMS = D;
