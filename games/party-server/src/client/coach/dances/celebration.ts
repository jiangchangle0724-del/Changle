// Celebration: its video is the band on a stage in white suits, so the dance is the band, one instrument a move (sax, bass,
// drums, keys), the singer clapping and waving, and what a room does to this song at every party since 1980: the hustle,
// arms round each other, a train round the room. Sides are the screen's. (Watched 2026-12-31.)
import { L, R, type Fall } from "../footwork";
import { P, both, clapAt, elbows, fingers, hand, palms } from "../kit";
import { type Part } from "../pose";
import { rock, routine, type Hit } from "../routine";

const { D, move } = routine();
type Side = 1 | -1;
const flip = (s: Side) => -s as Side;
const ALL8 = [1, 2, 3, 4, 5, 6, 7, 8] as const;
const STEP_TAP: Fall[] = [0, 4].flatMap((b) => [R(b, "step", 0.2, 0, 0.3), L(b + 1, "touch", 0.02, 0.05), L(b + 2, "step", -0.2, 0, -0.3), R(b + 3, "touch", -0.02, 0.05)]);
/** right, together, right, tap; left, together, left, tap */
const ALONG: Fall[] = [R(0, "step", 0.2, 0, 0.3), L(1, "step", 0.02, 0), R(2, "step", 0.34, 0, 0.3), L(3, "touch", 0.15, 0.05), L(4, "step", -0.15, 0, -0.3), R(5, "step", 0.04, 0), L(6, "step", -0.29, 0, -0.3), R(7, "touch", -0.1, 0.05)];

const HIPHAND = (s: Side): Part => hand(s, [0.2, -0.375, 0.0], [-1, 0, -0.1], [1, 0, -0.35], [-0.2, -0.5, 0.84]);
const VEE = (k = 0): Part => P(both(0.33 + 0.06 * k, 0.45 - 0.06 * k, 0.05), palms(0, 0, 1), fingers(0.45 + 0.3 * k, 0.9, 0), elbows(1, 0, -0.2), { hPitch: -0.14, cPitch: -0.06 });

/** the sax: one hand over the other, swung to each side; and blown up at the ceiling */
const SAX = (s: Side): Part => P({ hR: [0.17 + 0.05 * s, -0.33, 0.25], hL: [0.02 + 0.05 * s, -0.1, 0.22] }, { pR: [-0.9, 0, 0.1], pL: [0.8, 0, -0.5] }, { qR: [-0.2, -0.3, 0.9], qL: [0.3, -0.6, 0.6] }, elbows(0.9, -0.3, -0.7), { cYaw: 0.3 * s, cRoll: -0.1 * s, hPitch: 0.1, cPitch: 0.06 });
const BLOW: Part = P({ hR: [0.24, -0.13, 0.42], hL: [0.06, -0.08, 0.27] }, { pR: [-0.9, 0, 0.1], pL: [0.8, 0, -0.5] }, { qR: [-0.2, 0.3, 0.9], qL: [0.3, 0, 0.9] }, elbows(0.9, -0.3, -0.5), { cPitch: -0.22, pitch: -0.05, hPitch: -0.12, cYaw: 0.1 });
move("cb-sax", [...STEP_TAP.slice(0, 4), R(4, "step", 0.2, 0.05, 0.3), L(5, "lean", -0.18, 0, -0.3), R(6, "lean", 0.2, 0.05, 0.3), L(7, "lean", -0.18, 0, -0.3)], { bounce: 0.045, hip: 1.1, sink: 0.02 }, [[1, SAX(1), 0.5], [2, P(SAX(1), { hPitch: 0.16 }), 0.4], [3, SAX(-1), 0.5], [4, P(SAX(-1), { hPitch: 0.16 }), 0.4], [5, BLOW, 0.5], [6, P(BLOW, { cYaw: -0.1 }), 0.44], [7, BLOW, 0.44], [8, SAX(1), 0.5]]);
/** the bass: one hand out on its neck, the other slapping it, your chin going with it */
const BASS = (k: number, out = 0): Part => P({ hL: [-0.45 + 0.13 * out, 0.0 - 0.05 * out, 0.2 + 0.03 * out], hR: [0.1, -0.24 - 0.05 * k, 0.19 + 0.05 * (1 - k)] }, { pL: [0.2, 0.9, 0.2], pR: [-0.4, 0, -0.9] }, { qL: [0, 0.3, 0.9], qR: [-0.9, -0.3, 0.1] }, elbows(0.7, -0.8, -0.3), { cYaw: -0.16, hYaw: -0.1 * k, hPitch: 0.16 * k - 0.05, cRoll: 0.05 });
move("cb-bass", rock(0.19, 0.4), { bounce: 0.06, hip: 1.1, sink: 0.035 }, ALL8.flatMap((c): Hit[] => [[c, BASS(1, c % 4 === 0 ? 1 : 0), 0.34], [c + 0.5, BASS(0, c % 4 === 0 ? 0.5 : 0), 0.3]]));
/** the drums: right, left, right, and a crash up high; round the drums, and a crash on the other side */
const STICKS = (x: number, s: Side): Part => P({ hR: [x + 0.13, -0.19 + 0.09 * s, 0.32], hL: [x - 0.13, -0.19 - 0.09 * s, 0.32] }, palms(-0.3, -0.9, 0), fingers(-0.1, 0, 1), elbows(0.9, -0.4, -0.5), { cYaw: x * 0.8, hYaw: x * 0.3, cPitch: 0.06, hPitch: 0.03 });
const CRASH = (s: Side): Part => P(hand(s, [0.4, 0.27, 0.2], [-0.2, -0.7, 0.6], [1, -0.3, -0.2], [0.6, 0.5, 0.5]), hand(flip(s), [0.1, -0.17, 0.3], [-0.3, -0.9, 0], [0.9, -0.4, -0.5], [-0.1, 0, 1]), { hYaw: 0.3 * s, hPitch: -0.1, cRoll: -0.08 * s, py: 0.02 });
move("cb-drums", rock(0.2, 0.4), { bounce: 0.05, hip: 0.7, sink: 0.03 }, [[1, STICKS(0, 1), 0.34], [1.5, STICKS(0, -1), 0.3], [2, STICKS(0, 1), 0.3], [2.5, STICKS(0, -1), 0.3], [3, STICKS(0, 1), 0.3], [3.5, STICKS(0, -1), 0.3], [4, CRASH(1), 0.4], [5, STICKS(0.16, 1), 0.4], [5.5, STICKS(0.16, -1), 0.3], [6, STICKS(0, 1), 0.3], [6.5, STICKS(0, -1), 0.3], [7, STICKS(-0.16, 1), 0.3], [7.5, STICKS(-0.16, -1), 0.3], [8, CRASH(-1), 0.4]]);
/** the keys: all the way up them, and a chord; all the way down, and a chord */
const KEYS = (x: number, s: Side): Part => P({ hR: [x + 0.13, -0.17 + 0.025 * s, 0.35], hL: [x - 0.13, -0.17 - 0.025 * s, 0.35] }, palms(0, -1, 0.1), fingers(0, -0.15, 1), elbows(0.9, -0.3, -0.5), { cYaw: x * 0.7, hYaw: x * 0.9, cRoll: -x * 0.2, hPitch: 0.05 });
const CHORD = (x: number, up: number): Part => P({ hR: [x + 0.16, -0.17 + 0.17 * up, 0.36], hL: [x - 0.16, -0.17 + 0.17 * up, 0.36] }, palms(0, -1, 0.1), fingers(0, 0.5 * up, 1), elbows(0.9, -0.3, -0.5), { cYaw: x * 0.5, hYaw: x * 0.5, hPitch: -0.12 * up, cPitch: 0.08 - 0.14 * up });
const RUN = (from: number, s: Side): Hit[] => [0, 1, 2].flatMap((i): Hit[] => [[from + i, KEYS(s * (-0.2 + 0.16 * i), 1), 0.3], [from + i + 0.5, KEYS(s * (-0.13 + 0.16 * i), -1), 0.3]]);
move("cb-keys", ALONG, { bounce: 0.045, hip: 0.8, sink: 0.015 }, [...RUN(1, 1).slice(0, 5), [3.5, CHORD(0.16, 1), 0.34], [4, CHORD(0.16, 0), 0.24], ...RUN(5, -1).slice(0, 5), [7.5, CHORD(-0.16, 1), 0.34], [8, CHORD(-0.16, 0), 0.24]]);

/** the singer's clap: by one shoulder, by the other; and the two of them again over your head */
const OPEN: Part = P(both(0.4, -0.04, 0.16), palms(-0.5, 0, 0.6), fingers(0.6, 0.5, 0.3), elbows(0.9, -0.7, -0.2));
const CLAP = (x: number, y: number): Part => P(clapAt(x, y, y > 0.3 ? 0.14 : 0.27), { hYaw: x * 0.7, cRoll: -x * 0.35 });
move("cb-clap", STEP_TAP, { bounce: 0.05, hip: 1.1, sink: 0.01 }, [[1, OPEN, 0.44], [2, CLAP(0.2, 0.14), 0.4], [3, OPEN, 0.44], [4, CLAP(-0.2, 0.14), 0.4], [5, OPEN, 0.44], [6, CLAP(0.13, 0.46), 0.42], [7, OPEN, 0.44], [8, CLAP(-0.13, 0.46), 0.42]]);
/** feet apart, both arms thrown up, and sparks all the way down; and again */
const SPARKS = (k: number, s: number): Part => P(both(0.36 + 0.14 * Math.sin(Math.PI * k), 0.43 - 0.62 * k, 0.08), palms(-0.1, 0, 1), fingers(0.5 + 0.3 * s, 0.9 - 0.9 * k, 0.1), elbows(1, -0.3, -0.2), { hPitch: -0.14 + 0.16 * k, cPitch: -0.07 + 0.08 * k, hRoll: 0.05 * s });
move("cb-yahoo", [R(0, "step", 0.26, 0, 0.5), L(0.06, "step", -0.26, 0, -0.5), L(1, "lean", -0.26, 0, -0.5), R(2, "lean", 0.26, 0, 0.5), L(3, "lean", -0.26, 0, -0.5), R(4, "lean", 0.26, 0, 0.5), L(5, "lean", -0.26, 0, -0.5), R(6, "lean", 0.26, 0, 0.5), L(7, "lean", -0.26, 0, -0.5)], { bounce: 0.055, hip: 0.7, sink: 0.02 }, [1, 5].flatMap((c): Hit[] => [[c, VEE(0), 0.42], [c + 0.5, VEE(1), 0.34], [c + 1, VEE(0), 0.34], [c + 1.5, SPARKS(0.28, 1), 0.34], [c + 2, SPARKS(0.5, -1), 0.34], [c + 2.5, SPARKS(0.72, 1), 0.34], [c + 3, SPARKS(1, -1), 0.34]]));
/** come in, everybody: an arm out, and scoop them in, twice; and from the other side */
const REACHOUT = (s: Side): Part => P(hand(s, [0.5, 0.12, 0.16], [0, 0.8, 0.5], [0.8, -0.9, -0.2], [0.9, 0.2, 0.3]), HIPHAND(flip(s)), { hYaw: 0.4 * s, cRoll: -0.06 * s });
const SCOOPIN = (s: Side): Part => P(hand(s, [0.08, -0.1, 0.22], [0, 0.2, -0.95], [0.9, -0.5, -0.1], [-0.95, 0.15, 0.1]), HIPHAND(flip(s)), { hYaw: 0.1 * s, cRoll: 0.06 * s, hPitch: 0.03 });
move("cb-come", [R(0, "step", 0.22, 0, 0.45), L(1, "lean", -0.16, 0, -0.2), R(2, "lean", 0.22, 0, 0.45), L(3, "lean", -0.16, 0, -0.2), R(4, "lean", 0.22, 0, 0.3), L(5, "step", -0.22, 0, -0.45), R(6, "lean", 0.16, 0, 0.2), L(7, "lean", -0.22, 0, -0.45)], { bounce: 0.045, hip: 1.3, sink: 0.015 }, [1, 3, 5, 7].flatMap((c): Hit[] => { const s: Side = c < 5 ? 1 : -1; return [[c, REACHOUT(s), 0.46], [c + 1, SCOOPIN(s), 0.5]]; }));

// ---------- what the room does to it

/** the hustle: back, two, three, clap; forward, two, three, and point at the ceiling */
const SWING = (s: Side): Part => P({ hR: [0.24, s > 0 ? -0.24 : -0.16, s > 0 ? -0.06 : 0.26], hL: [-0.24, s > 0 ? -0.16 : -0.24, s > 0 ? 0.26 : -0.06] }, palms(-1, 0, 0), elbows(0.6, -0.6, -1), { cYaw: -0.12 * s });
move("cb-hustle", [R(0, "step", 0.1, -0.14, 0.15), L(1, "step", -0.1, -0.28, -0.15), R(2, "step", 0.1, -0.42, 0.15), L(3, "touch", -0.06, -0.36), L(4, "step", -0.1, -0.26, -0.15), R(5, "step", 0.1, -0.12, 0.15), L(6, "step", -0.1, 0.02, -0.15), R(7, "touch", 0.06, -0.02)], { bounce: 0.05, hip: 1.2, sink: 0.01 }, [[1, SWING(1), 0.5], [2, SWING(-1), 0.5], [3, SWING(1), 0.5], [4, clapAt(0, 0.06, 0.3), 0.42], [5, SWING(-1), 0.5], [6, SWING(1), 0.5], [7, SWING(-1), 0.5], [8, P(hand(1, [0.36, 0.44, 0.1], [-0.1, -0.2, 1], [1, -0.2, -0.2], [0.65, 0.75, 0]), HIPHAND(-1), { hYaw: 0.2, hPitch: -0.14, cRoll: -0.06 }), 0.44]]);
/** arms round the people next to you: lean with them, one way and the other; and a little kick, and another */
const ROUND = (s: number): Part => P(both(0.49, 0.05, -0.01), palms(0, -0.8, 0.5), fingers(0.9, -0.1, 0.3), elbows(1, -0.3, -0.4), { cRoll: -0.15 * s, hRoll: -0.1 * s, px: 0.03 * s, hPitch: -0.05 });
move("cb-round", [R(0, "step", 0.17, 0, 0.25), L(1, "lean", -0.17, 0, -0.25), R(2, "lean", 0.17, 0, 0.25), L(3, "lean", -0.17, 0, -0.25), R(4, "kick", 0.06, 0.3, 0.1, 0.24), R(5, "step", 0.12, 0, 0.2), L(6, "kick", -0.06, 0.3, -0.1, 0.24), L(7, "step", -0.12, 0, -0.2)], { bounce: 0.045, hip: 0.8, sink: 0.01 }, [[1, ROUND(1), 0.55], [2, ROUND(-1), 0.6], [3, ROUND(1), 0.6], [4, ROUND(-1), 0.6], [5, ROUND(0), 0.5], [6, ROUND(0.4), 0.5], [7, ROUND(0), 0.5], [8, ROUND(-0.4), 0.5]]);
/** the train: hands on the shoulders in front of you, one, two, three, kick; one, two, three, kick */
const TRAIN = (s: number): Part => P(both(0.17, 0.0, 0.43), palms(0, -0.9, 0.2), fingers(0, 0, 1), elbows(0.9, -0.6, -0.2), { cYaw: 0.1 * s, hRoll: -0.09 * s, cRoll: -0.07 * s, hPitch: -0.03 });
move("cb-train", [R(0, "step", 0.11, 0.06, 0.1), L(1, "step", -0.08, 0.1, -0.1), R(2, "step", 0.11, 0.14, 0.1), L(3, "kick", -0.34, 0.16, -0.5, 0.2), L(4, "step", -0.11, 0.08, -0.1), R(5, "step", 0.08, 0.04, 0.1), L(6, "step", -0.11, 0, -0.1), R(7, "kick", 0.34, 0.06, 0.5, 0.2)], { bounce: 0.055, hip: 1.4, sink: 0.015 }, [[1, TRAIN(1), 0.5], [2, TRAIN(-1), 0.5], [3, TRAIN(1), 0.5], [4, P(TRAIN(2), { py: 0.01 }), 0.44], [5, TRAIN(-1), 0.5], [6, TRAIN(1), 0.5], [7, TRAIN(-1), 0.5], [8, P(TRAIN(-2), { py: 0.01 }), 0.44]]);
/** the singer's wave: one hand, high, all the way over and back; and both of them */
const WAVED = (k: number): Part => P(hand(1, [0.27 + 0.15 * k, 0.47 - 0.03 * Math.abs(k), 0.08], [-0.1 * k, 0, 1], [1, -0.1, -0.2], [0.55 * k, 0.9, 0]), HIPHAND(-1), { cRoll: -0.07 * k, hRoll: -0.06 * k, hPitch: -0.12 });
const BOTHWAVED = (k: number): Part => P({ hR: [0.25 + 0.14 * k, 0.48 - 0.04 * k, 0.08], hL: [-0.25 + 0.14 * k, 0.48 + 0.04 * k, 0.08] }, palms(0, 0, 1), { qR: [0.5 * k, 0.9, 0], qL: [0.5 * k, 0.9, 0] }, elbows(1, -0.1, -0.2), { cRoll: -0.1 * k, hRoll: -0.07 * k, hPitch: -0.14 });
move("cb-wave", rock(0.19, 0.3), { bounce: 0.045, hip: 1.1, sink: 0.01 }, ALL8.map((c): Hit => { const k = c % 2 ? 1 : -1; return [c, c < 5 ? WAVED(k) : BOTHWAVED(k), c === 5 ? 0.85 : 0.62]; }));

export const CELEBRATION_ANIMS = D;
