// The New Year's moves again, as big as the room they're danced in: the same counts and the same words (shared/steps.ts) as
// since 2026-12-12, but a cup that's raised at arm's length, a door with somebody leaning on it, a dumpling held up before it's
// eaten, a drum hit from over your head. They were a few centimetres in front of the chest, and five songs are made of
// them (2027-01-01). The weight goes from foot to foot under all of them; whoever sits just does the arms.
import { L, R, type Fall } from "../footwork";
import { P, both, elbows, fingers, fistInPalm, hand, palms } from "../kit";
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
const SALUTE = (s: Side | 0, k: number): Part => P(fistInPalm(0, -0.04 - 0.14 * k, 0.32), { cYaw: 0.24 * s, yaw: 0.3 * s, hYaw: 0.1 * s, cRoll: -0.05 * s, pitch: 0.05 * k, cPitch: 0.07 * k, hPitch: 0.03 });
const BOWED: Part = P(fistInPalm(0, -0.1, 0.31), { pitch: 0.42, cPitch: 0.24, hPitch: 0.1, pz: -0.05, py: -0.03 });
const SHAKEN = (c: number, s: Side | 0): Hit[] => [[c, SALUTE(s, 1), 0.4], [c + 0.5, SALUTE(s, 0), 0.34], [c + 1, SALUTE(s, 1), 0.34], [c + 1.45, SALUTE(s, 0), 0.34]];
move("ny-gongxi", [R(0, "lean", 0.13, 0, 0.1), L(1, "lean", -0.13, 0, -0.1), R(2, "step", 0.26, 0, 0.4), L(4, "step", -0.26, 0, -0.4), R(6, "step", 0.12, 0, 0.1), L(7, "step", -0.12, 0, -0.1)], { bounce: 0.045, hip: 0.8, sink: 0.01 }, [...SHAKEN(1, 0), ...SHAKEN(3, 1), ...SHAKEN(5, -1), [7, BOWED, 0.5], [7.5, BOWED], [8, P(SALUTE(0, 0), { hPitch: -0.06 }), 0.44]]);

/** 点个赞: a thumb pushed right out at somebody, the other hand on your hip; fists back in; and the other side */
const TAPS: Fall[] = [0, 4].flatMap((b) => [R(b, "step", 0.26, 0, 0.35), L(b + 1, "touch", 0.1, 0.03, -0.1), L(b + 2, "step", -0.26, 0, -0.35), R(b + 3, "touch", -0.1, 0.03, 0.1)]);
const THUMB = (s: Side, k = 0): Part => P(hand(s, [0.25, 0.12 + 0.05 * k, 0.49 - 0.02 * k], [-1, 0, 0.1], [0.8, -0.7, -0.2]), HIPHAND(flip(s)), { cYaw: -0.16 * s, hYaw: 0.14 * s, cRoll: -0.08 * s, hRoll: 0.1 * s, cPitch: 0.04, px: 0.02 * s });
const PULLED_IN: Part = P(both(0.16, -0.08, 0.19), palms(-1, 0, 0.2), elbows(0.9, -0.5, -0.6), { cPitch: -0.05, py: -0.02 });
move("ny-thumbs", TAPS, { bounce: 0.055, hip: 1.0, sink: 0.012 }, [1, 3, 5, 7].flatMap((c, i): Hit[] => { const s: Side = i % 2 ? -1 : 1; return [[c, THUMB(s), 0.42], [c + 0.35, THUMB(s, 1), 0.26], [c + 1, PULLED_IN, 0.44]]; }));
/** 请过来·请走开: both arms right out and all that luck gathered in to your shoulders, twice; your head turned away and the bad luck pushed off on both sides, twice */
const CALLED: Part = P(both(0.27, -0.06, 0.48), palms(0, 1, 0.3), fingers(0.15, 0.05, 1), elbows(0.9, -0.6, -0.2), { pitch: 0.06, cPitch: 0.07, hPitch: -0.06, pz: 0.03 });
const IN_TO_ME: Part = P(both(0.19, 0.03, 0.2), palms(-0.1, 0.3, -1), fingers(-0.25, 0.9, -0.1), elbows(1, -0.3, 0.1), { cPitch: -0.09, pitch: -0.03, hPitch: -0.05, pz: -0.04 });
const TUCKED: Part = P(both(0.2, -0.02, 0.2), palms(0.2, -0.2, 1), fingers(0, 0.95, 0.2), elbows(0.9, -0.7, -0.3), { hYaw: -0.34, hRoll: 0.06, hPitch: 0.04 });
const PUSHED: Part = P(both(0.51, 0.02, 0.2), palms(0.9, 0, 0.4), fingers(0.1, 1, 0.05), elbows(0.9, -0.5, -0.3), { hYaw: -0.52, hRoll: 0.1, hPitch: -0.08, cPitch: -0.04 });
move("ny-come-go", TWOS, { bounce: 0.045, hip: 1.0, sink: 0.015 }, [[1, CALLED, 0.46], [2, IN_TO_ME, 0.46, P(both(0.34, 0.12, 0.34), palms(-0.5, 0.5, -0.6), fingers(-0.3, 0.7, 0.6), elbows(1, -0.3, 0))], [3, CALLED, 0.46], [4, IN_TO_ME, 0.46, P(both(0.34, 0.12, 0.34), palms(-0.5, 0.5, -0.6), fingers(-0.3, 0.7, 0.6), elbows(1, -0.3, 0))], [5, PUSHED, 0.4, TUCKED], [6, TUCKED, 0.46], [7, PUSHED, 0.4], [8, TUCKED, 0.46]]);
/** 搓麻将: the tiles shuffled in big circles, your whole trunk going round with them; and "胡了!", up you go, swaying */
const TILES = (a: number): Part => P({ hR: [0.19 + 0.13 * Math.cos(a), -0.25, 0.36 + 0.09 * Math.sin(a)], hL: [-0.19 - 0.13 * Math.cos(a), -0.25, 0.36 + 0.09 * Math.sin(a)] }, palms(0, -1, 0.1), fingers(-0.2, 0, 1), elbows(1, -0.1, -0.3), { pitch: 0.14, cPitch: 0.14 + 0.05 * Math.sin(a), hPitch: 0.08, hRoll: 0.1 * Math.cos(a), py: -0.05 });
const WON = (s: Side | 0): Part => P(both(0.3, 0.5, 0.06), palms(-0.1, 0.1, 1), fingers(0.35, 0.95, 0), elbows(1, -0.1, -0.2), { px: 0.09 * s, cRoll: -0.14 * s, hRoll: 0.12 * s, hPitch: -0.14, py: s ? 0 : 0.02 });
move("ny-mahjong", [R(0, "lean", 0.15, 0, 0.2), L(1, "lean", -0.15, 0, -0.2), R(2, "lean", 0.15, 0, 0.2), L(3, "lean", -0.15, 0, -0.2), R(5, "lean", 0.19, 0, 0.3), L(6, "lean", -0.19, 0, -0.3), R(7, "lean", 0.17, 0, 0.2), L(7.6, "lean", -0.15, 0, -0.2)], { bounce: 0.045, hip: 0.9, sink: 0.02 }, [...Array.from({ length: 14 }, (_, i): Hit => [1 + i / 4, TILES((Math.PI / 2) * i), 0.25]), [5, WON(0), 0.4], [6, WON(1), 0.5], [7, WON(-1), 0.6], [8, WON(1), 0.6]]);
/** 喊出来: hands round your mouth and your whole body behind it; then both fists at the sky, twice over */
const CALLING = (k: number): Part => P({ hR: [0.075, 0.03, 0.21], hL: [-0.075, 0.03, 0.21] }, { pR: [-0.8, 0, -0.5], pL: [0.8, 0, -0.5] }, elbows(1, -0.35, 0), { pitch: 0.1 + 0.05 * k, cPitch: 0.06 + 0.06 * k, hPitch: -0.16 - 0.05 * k, pz: -0.02, py: -0.03 - 0.02 * k });
const AT_THE_SKY = (k: number): Part => P(both(0.24, 0.53 - 0.07 * k, 0.06), palms(-0.3, 0, 1), elbows(1, 0, -0.2), { hPitch: -0.16, cPitch: -0.08, py: 0.015 - 0.03 * k });
move("ny-shout", TWOS, { bounce: 0.05, hip: 0.8, sink: 0.015 }, [1, 5].flatMap((c): Hit[] => [[c, CALLING(0), 0.5], [c + 0.5, CALLING(1), 0.34], [c + 1, CALLING(0), 0.34], [c + 1.35, CALLING(1)], [c + 2, AT_THE_SKY(0), 0.46], [c + 2.5, AT_THE_SKY(1), 0.34], [c + 3, AT_THE_SKY(0), 0.34]]));
/** 招财进宝: the bowl at your chest; the other arm right out for the luck, and round and in with it */
const BASIN = (s: Side): Part => hand(s, [0.1, -0.17, 0.27], [0, 1, 0.15], [0.8, -0.7, -0.2], [-0.5, 0, 0.85]);
const FETCH = (s: Side): Part => P(BASIN(flip(s)), hand(s, [0.47, 0.0, 0.33], [0, 1, 0.25], [0.9, -0.5, -0.3], [0.8, 0.1, 0.6]), { cYaw: 0.2 * s, hYaw: 0.18 * s, cRoll: -0.1 * s, px: 0.03 * s, cPitch: 0.04 });
const POURED = (s: Side): Part => P(BASIN(flip(s)), hand(s, [0.03, -0.05, 0.27], [-0.2, -0.3, -0.9], [1, 0.1, 0.1], [-0.9, -0.35, 0.1]), { hPitch: 0.1, cPitch: 0.06, hRoll: -0.05 * s, py: -0.02 });
move("ny-zhaocai", TAPS, { bounce: 0.055, hip: 1.0, sink: 0.012 }, [1, 3, 5, 7].flatMap((c, i): Hit[] => { const s: Side = i % 2 ? -1 : 1; return [[c, FETCH(s), 0.46], [c + 0.3, FETCH(s)], [c + 1, POURED(s), 0.5, P(BASIN(flip(s)), hand(s, [0.34, 0.16, 0.34], [-0.6, 0.3, -0.5], [1, -0.1, 0], [-0.2, 0.7, 0.6]))]]; }));
/** 敲锣打鼓: a stick from up by your ear down on the drum, the other one, both over your head, and BOOM with your knees in it */
const STICKS = (r: number, l: number): Part => P({ hR: [0.2 - 0.05 * r, 0.24 - 0.48 * r, 0.22 + 0.19 * r], hL: [-0.2 + 0.05 * l, 0.24 - 0.48 * l, 0.22 + 0.19 * l] }, { pR: [-1, 0, 0.2], pL: [1, 0, 0.2] }, elbows(1, -0.4, -0.3), { pitch: 0.05 + 0.03 * Math.max(r, l), cPitch: 0.1 * Math.max(r, l), cYaw: -0.14 * (r - l), cRoll: -0.07 * (r - l), hRoll: 0.05 * (r - l), py: -0.05 });
const BOOM_UP: Part = P(both(0.21, 0.55, 0.05), palms(-1, 0, 0.3), elbows(1, 0.1, -0.1), { hPitch: -0.14, cPitch: -0.08, py: 0.0 });
move("ny-drum", [0, 4].flatMap((b) => [R(b, b ? "lean" : "step", 0.24, 0, 0.4), L(b + 1, b ? "lean" : "step", -0.24, 0, -0.4), R(b + 2, "lean", 0.24, 0, 0.4), L(b + 3, "lean", -0.24, 0, -0.4)]), { bounce: 0.04, hip: 0.7, sink: 0.02 }, [1, 5].flatMap((c): Hit[] => [[c, STICKS(1, 0), 0.36], [c + 0.45, STICKS(0, 0), 0.3], [c + 1, STICKS(0, 1), 0.36], [c + 2, BOOM_UP, 0.5], [c + 2.5, BOOM_UP], [c + 3, P(STICKS(1, 1), { py: -0.14, pitch: 0.12, cPitch: 0.16, hPitch: -0.06 }), 0.38], [c + 3.5, P(STICKS(0.35, 0.35), { py: -0.06 }), 0.36]]));
/** 放烟花: right down to the fuse, up on a whoosh, bang, as wide as you are, and glittering down */
const FUSED: Part = P({ hR: [0.035, -0.36, 0.33], hL: [-0.035, -0.36, 0.33] }, { pR: [-1, 0, 0], pL: [1, 0, 0] }, { qR: [0, -0.5, 0.85], qL: [0, -0.5, 0.85] }, elbows(0.9, -0.2, -0.4), { pitch: 0.16, cPitch: 0.16, hPitch: 0.06, py: -0.13 });
const WHOOSH: Part = P({ hR: [0.04, 0.56, 0.1], hL: [-0.04, 0.56, 0.1] }, { pR: [-1, 0, 0], pL: [1, 0, 0] }, { qR: [0, 1, 0], qL: [0, 1, 0] }, elbows(0.9, 0.1, 0), { hPitch: -0.17, cPitch: -0.05, py: 0.025 });
const BANG: Part = P(both(0.43, 0.43, 0.03), palms(0, 0.1, 1), fingers(0.75, 0.7, 0), elbows(1, -0.1, -0.3), { hPitch: -0.16, cPitch: -0.08, py: 0.01 });
move("ny-firework", TWOS, { bounce: 0.03, hip: 0.8, sink: 0.01 }, [1, 5].flatMap((c): Hit[] => [[c, FUSED, 0.5], [c + 1, WHOOSH, 0.44, P({ hR: [0.065, 0.05, 0.33], hL: [-0.065, 0.05, 0.33] })], [c + 2, BANG, 0.4], [c + 2.35, BANG], [c + 3, P(both(0.5, -0.02, 0.1), palms(0, -0.4, 0.95), fingers(0.9, 0.1, 0.1), elbows(1, -0.3, -0.3), { hPitch: -0.03 }), 0.62], [c + 3.4, P(both(0.34, -0.26, 0.18), palms(0, -0.6, 0.8), fingers(0.5, -0.7, 0.4), elbows(0.9, -0.2, -0.4)), 0.36]]), { extra: (p, o) => {
  const q = ((p % 4) + 4) % 4;
  if (q < 2.2) return;
  const w = 0.35 * Math.sin(8 * Math.PI * p);
  o.pR = [o.pR[0] + w, o.pR[1], o.pR[2]];
  o.pL = [o.pL[0] - w, o.pL[1], o.pL[2]];
} });
/** 捧好运: both hands right down for it, up to your chest, over your head, and out over everybody */
const DOWN_THERE: Part = P(both(0.13, -0.46, 0.38), palms(0, 1, 0.3), fingers(-0.3, 0, 0.95), elbows(0.9, -0.1, -0.5), { pitch: 0.3, cPitch: 0.2, hPitch: 0.04, pz: -0.06, py: -0.15 });
const HELD_IN: Part = P(both(0.12, -0.08, 0.28), palms(0, 1, 0.1), fingers(-0.4, 0.1, 0.9), elbows(1, -0.5, -0.1), { hPitch: 0.08 });
const OFFERED_UP: Part = P(both(0.16, 0.5, 0.13), palms(0, 1, 0.1), fingers(-0.45, 0.1, -0.85), elbows(1, 0.1, 0.1), { hPitch: -0.17, cPitch: -0.07, py: 0.02 });
const OVER_YOU_ALL: Part = P(both(0.52, 0.16, 0.12), palms(0, 0.2, 1), fingers(0.95, 0.35, 0.1), elbows(1, -0.3, -0.3), { hPitch: -0.1, cPitch: -0.08 });
move("ny-scoop", TWOS, { bounce: 0.03, hip: 0.8, sink: 0.01 }, [[1, DOWN_THERE, 0.7, P(both(0.32, -0.3, 0.26), palms(-0.3, 0.6, 0.6), elbows(0.9, -0.2, -0.5), { pitch: 0.14, cPitch: 0.1, py: -0.06 })], [1.8, DOWN_THERE], [3, HELD_IN, 0.9], [3.8, HELD_IN], [5, OFFERED_UP, 0.8], [5.8, OFFERED_UP], [7, OVER_YOU_ALL, 0.7], [8, P(both(0.5, -0.1, 0.16), palms(0, -0.4, 0.9), fingers(0.9, -0.2, 0.3), elbows(1, -0.3, -0.3)), 0.8]]);
/** 灯笼摇: two lanterns held up high, and you lean under them from side to side */
const LANTERNS = (s: Side): Part => P({ hR: [0.27 + 0.08 * s, 0.37 + 0.05 * s, 0.1], hL: [-0.27 + 0.08 * s, 0.37 - 0.05 * s, 0.1] }, palms(-0.4, 0, 1), elbows(1, -0.4, 0), { px: 0.07 * s, cRoll: -0.14 * s, hRoll: 0.12 * s, hYaw: 0.06 * s, hPitch: -0.04 });
move("ny-lantern", Array.from({ length: 8 }, (_, i) => (i % 2 ? L(i, "lean", -0.18, 0, -0.3) : R(i, "lean", 0.18, 0, 0.3))), { bounce: 0.05, hip: 1.5, sink: 0.012 }, ALL8.map((c): Hit => [c, LANTERNS(c % 2 ? 1 : -1), 0.62]));

export const NEWYEAR_ANIMS = D;
