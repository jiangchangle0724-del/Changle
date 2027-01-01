// Five of the New Year's moves again, as big as the room they're danced in: the same counts and the same words
// (shared/steps.ts) as since 2026-12-12, but a cup that's raised at arm's length, a door with somebody leaning on it, a dumpling
// held up before it's eaten. They were a few centimetres in front of the chest, and five songs are made of them
// (2027-01-01). The weight goes from foot to foot under all of them; whoever sits just does the arms.
import { L, R, type Fall } from "../footwork";
import { P, elbows, hand, palms } from "../kit";
import { type Part } from "../pose";
import { routine, type Hit } from "../routine";

const { D, move } = routine();
type Side = 1 | -1;
const flip = (s: Side) => -s as Side;
const ALL8 = [1, 2, 3, 4, 5, 6, 7, 8] as const;
const HIPHAND = (s: Side): Part => hand(s, [0.2, -0.375, 0.0], [-1, 0, -0.1], [1, 0, -0.35], [-0.2, -0.5, 0.84]);
/** the weight on one foot for two counts, a dip on each, then the other */
const TWOS: Fall[] = [0, 4].flatMap((b) => [R(b, "lean", 0.19, 0, 0.35), L(b + 2, "lean", -0.19, 0, -0.35)]);

/** 举杯: a cup in both hands, out to somebody at arm's length, clinked; head back and drunk; then to somebody on the other side */
const CUP = (x: number, y: number, z: number, more: Part = {}): Part => P({ hR: [x + 0.03, y, z], hL: [x - 0.04, y - 0.05, z - 0.01] }, { pR: [-1, 0, 0.2], pL: [0.2, 1, 0.1] }, { qR: [0, 0.3, 0.95], qL: [0.5, 0, 0.85] }, elbows(0.9, -0.5, -0.2), more);
const TO = (s: Side, k: number): Part => CUP(0.2 * s, 0.1 + 0.07 * k, 0.5 - 0.01 * k, { cYaw: 0.16 * s, hYaw: 0.16 * s, pitch: 0.07, cPitch: 0.05, hPitch: -0.06, cRoll: -0.05 * s });
const DRINK = (s: Side): Part => CUP(0.02, 0.05, 0.2, { cPitch: -0.17, pitch: -0.05, hPitch: -0.2, hYaw: 0.05 * s, py: -0.03 });
move("ny-toast", TWOS, { bounce: 0.045, hip: 0.9, sink: 0.015 }, [1, 5].flatMap((c): Hit[] => { const s: Side = c < 5 ? 1 : -1; return [[c, TO(s, 0), 0.5], [c + 0.6, TO(s, 0.1), 0.3], [c + 1, TO(s, 1), 0.3], [c + 1.3, TO(s, 0.4), 0.26], [c + 2, DRINK(s), 0.5], [c + 2.6, DRINK(s)], [c + 3, CUP(0.02, -0.16, 0.3, { hPitch: 0.08, cPitch: 0.06, py: -0.02 }), 0.4]]; }));
/** 敲敲门: up against the door with one shoulder, knock, knock; and at the next one with the other */
const AT_DOOR = (s: Side, k: number): Part => P(hand(s, [0.24, 0.17, 0.3 + 0.17 * k], [-0.5, 0, 0.9 - 0.4 * k], [1, -0.5, -0.1], [-0.1, 0.8, 0.5 + 0.3 * k]), HIPHAND(flip(s)), { cYaw: 0.16 * s, hYaw: 0.18 * s, cRoll: -0.09 * s, pitch: 0.03 + 0.06 * k, hPitch: -0.03, hRoll: 0.07 * s });
move("ny-knock", TWOS, { bounce: 0.05, hip: 1.3, sink: 0.025 }, [1, 3, 5, 7].flatMap((c, i): Hit[] => { const s: Side = i % 2 ? -1 : 1; return [[c, AT_DOOR(s, 1), 0.36], [c + 0.4, AT_DOOR(s, 0), 0.3], [c + 1, AT_DOOR(s, 1), 0.3], [c + 1.4, AT_DOOR(s, 0), 0.3]]; }));
/** 吃饺子: down to the bowl, the dumpling held up for everybody to see, and in; and another; then both hands round your tummy */
const BOWL: Part = hand(-1, [0.09, -0.17, 0.3], [0, 1, 0.1], [0.8, -0.7, -0.2], [-0.5, 0, 0.85]);
const PICKED: Part = P(BOWL, hand(1, [0.03, -0.02, 0.33], [-0.3, -0.8, 0.2], [1, 0.1, -0.1], [-0.4, -0.8, 0.3]), { cPitch: 0.15, hPitch: 0.16, py: -0.03 });
const HELD_UP: Part = P(BOWL, hand(1, [0.2, 0.36, 0.27], [-0.5, -0.4, 0.4], [1, -0.2, 0], [-0.7, -0.5, 0.1]), { cPitch: -0.1, hPitch: -0.22, hYaw: 0.14 });
const IN_IT_GOES: Part = P(BOWL, hand(1, [0.11, 0.09, 0.22], [-0.5, -0.5, -0.5], [1, 0.3, 0], [-0.75, -0.2, -0.55]), { cPitch: -0.08, hPitch: -0.16 });
const RUBBED = (a: number): Part => P({ hR: [0.1 + 0.075 * Math.cos(a), -0.24 + 0.07 * Math.sin(a), 0.24], hL: [-0.1 - 0.075 * Math.cos(a), -0.24 - 0.07 * Math.sin(a), 0.24] }, palms(0, 0, -1), { qR: [-0.95, -0.1, 0.1], qL: [0.95, -0.1, 0.1] }, elbows(1, -0.1, -0.2), { cPitch: -0.1, hPitch: -0.05 });
move("ny-dumpling", [R(0, "lean", 0.18, 0, 0.3), L(1, "lean", -0.16, 0, -0.3), R(2, "lean", 0.18, 0, 0.3), L(3, "lean", -0.16, 0, -0.3), R(4, "lean", 0.2, 0, 0.35), L(5, "lean", -0.2, 0, -0.35), R(6, "lean", 0.2, 0, 0.35), L(7, "lean", -0.2, 0, -0.35)], { bounce: 0.045, hip: 1.3, sink: 0.015 }, [...[1, 3].flatMap((c): Hit[] => [[c, PICKED, 0.42], [c + 0.55, HELD_UP, 0.46], [c + 1, IN_IT_GOES, 0.36], [c + 1.4, IN_IT_GOES]]), ...Array.from({ length: 8 }, (_, i): Hit => [5 + i / 2, P(RUBBED((Math.PI / 2) * i), { hRoll: 0.13 * (i % 4 < 2 ? 1 : -1) }), 0.5])]);
/** 大摇大摆: one arm thrown up in front and the other right back, chest and all, and every step a stamp */
const STRUT = (s: Side): Part => P(hand(s, [0.27, -0.28, -0.16], [-0.9, 0, -0.3], [0.9, -0.2, -0.9]), hand(flip(s), [0.22, 0.02, 0.4], [-0.9, 0, -0.3], [0.9, -0.7, -0.2]), { cYaw: 0.34 * s, yaw: 0.06 * s, hYaw: -0.3 * s, cRoll: -0.1 * s, hRoll: -0.1 * s, cPitch: -0.1, hPitch: -0.1, sR: [0, 0.03 * s], sL: [0, -0.03 * s] });
move("ny-swagger", ALL8.map((c) => (c % 2 ? R(c - 1, "step", 0.2, 0.03, 0.5) : L(c - 1, "step", -0.2, 0.03, -0.5))), { bounce: 0.06, hip: 1.5, sink: 0.015, turn: 0.2 }, ALL8.map((c): Hit => [c, STRUT(c % 2 ? 1 : -1), 0.6]));
/** 拱手拜年: the right fist in the left palm, out at arm's length and shaken; to the right, to the left; and all the way down */
const SALUTE = (s: Side | 0, k: number): Part => P({ hR: [0.012, 0.06 - 0.14 * k, 0.3], hL: [-0.014, 0.055 - 0.14 * k, 0.32] }, { pR: [-1, 0, 0.3], pL: [1, 0, 0.3] }, elbows(0.9, -0.3, -0.2), { cYaw: 0.24 * s, yaw: 0.3 * s, hYaw: 0.1 * s, cRoll: -0.05 * s, pitch: 0.05 * k, cPitch: 0.07 * k, hPitch: 0.03 });
const BOWED: Part = P({ hR: [0.012, -0.1, 0.3], hL: [-0.014, -0.105, 0.32] }, { pR: [-1, 0, 0.3], pL: [1, 0, 0.3] }, elbows(0.9, -0.3, -0.2), { pitch: 0.42, cPitch: 0.24, hPitch: 0.1, pz: -0.05, py: -0.03 });
const SHAKEN = (c: number, s: Side | 0): Hit[] => [[c, SALUTE(s, 1), 0.4], [c + 0.5, SALUTE(s, 0), 0.34], [c + 1, SALUTE(s, 1), 0.34], [c + 1.45, SALUTE(s, 0), 0.34]];
move("ny-gongxi", [R(0, "lean", 0.13, 0, 0.1), L(1, "lean", -0.13, 0, -0.1), R(2, "step", 0.26, 0, 0.4), L(4, "step", -0.26, 0, -0.4), R(6, "step", 0.12, 0, 0.1), L(7, "step", -0.12, 0, -0.1)], { bounce: 0.045, hip: 0.8, sink: 0.01 }, [...SHAKEN(1, 0), ...SHAKEN(3, 1), ...SHAKEN(5, -1), [7, BOWED, 0.5], [7.5, BOWED], [8, P(SALUTE(0, 0), { hPitch: -0.06 }), 0.44]]);

export const NEWYEAR_ANIMS = D;
