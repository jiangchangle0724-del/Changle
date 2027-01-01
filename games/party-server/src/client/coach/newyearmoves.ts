// The New Year songs' own moves as the coach dances them (src/shared/songmoves.ts names them):
// 恭喜发财's salute, its "come in, go away" and its mahjong, 好运来's scooped-up luck and paper
// crane, 拜新年's knock at the door and its dumplings, 欢乐中国年's drums, Celebration's toast and
// fireworks. Written like songmoves.ts: `p` is the beat position in the move's 8-count (0 is
// count 1). Nothing jumps, and the arms carry every move, so they can all be danced sitting down.
//
// Sides are the players': R is their right, the screen's right (+x); the coach is their mirror.
import { AKIMBO, P, TAU, both, countAt as at, elbows, feet, hand, palms, type MoveAnim, fingers } from "./kit";
import { BASE, keys, type Part, type V3 } from "./pose";
import { onFeet } from "./songfeet";

const S: Record<string, MoveAnim> = {};
const other = (side: 1 | -1) => (side > 0 ? -1 : 1) as 1 | -1;
/** the other hand on its hip */
const onHip = (side: 1 | -1): Part => hand(side, AKIMBO.hR!, AKIMBO.pR!, AKIMBO.eR!);
/** a step out to one side, the hips going with it */
const stepTo = (side: 1 | -1, w = 0.24): Part => (side > 0 ? { fR: { x: w }, fL: { x: -0.1 }, px: 0.05 } : { fL: { x: -w }, fR: { x: 0.1 }, px: -0.05 });

// ---------- 拱手拜年: the right fist in the left palm, shaken on every beat, to the front, the right, the left

const GONG: Part = { hR: [0.01, -0.06, 0.28], hL: [-0.015, -0.07, 0.3], pR: [-1, 0, 0.3], pL: [1, 0, 0.3], eR: [0.8, -0.6, -0.2], eL: [-0.8, -0.6, -0.2] };
const gong = (turn: 1 | 0 | -1): Part => P(GONG, { yaw: 0.3 * turn, cYaw: 0.15 * turn, hYaw: 0.12 * turn }, turn === 0 ? feet(0.12) : stepTo(turn));
const BOW: Part = { pitch: 0.26, cPitch: 0.12, hPitch: 0.16, pz: -0.03 };
S["ny-gongxi"] = {
  len: 8,
  groove: 0.4,
  pose: keys(BASE, 8, [
    [0, gong(0), "snap"],
    [1.6, gong(0)],
    [2, gong(1), "snap"],
    [3.6, gong(1)],
    [4, gong(-1), "snap"],
    [5.6, gong(-1)],
    [6, P(gong(0), BOW), "snap"],
    [7.5, gong(0)],
  ]),
  // 恭喜恭喜: the hands shaken down on every beat
  extra: (p, o) => {
    const d = -0.04 * Math.cos(TAU * at(p).f);
    o.hR = [o.hR[0], o.hR[1] + d, o.hR[2]];
    o.hL = [o.hL[0], o.hL[1] + d, o.hL[2]];
  },
};

// ---------- 点个赞: a thumb pushed out to the front, one side then the other

const thumb = (side: 1 | -1): Part => P(hand(side, [0.18, 0.02, 0.46], [-1, 0, 0.2], [0.6, -0.8, -0.2]), onHip(other(side)), stepTo(side, 0.26), { hYaw: 0.1 * side, hRoll: -0.05 * side });
const FISTS_IN: Part = P(both(0.12, -0.14, 0.24), palms(-1, 0, 0.2), elbows(0.7, -0.8, -0.2), feet(0.12));
S["ny-thumbs"] = {
  len: 4,
  groove: 0.6,
  pose: keys(BASE, 4, [
    [0, thumb(1), "hit"],
    [1, FISTS_IN],
    [2, thumb(-1), "hit"],
    [3, FISTS_IN],
  ]),
};

// ---------- 请过来·请走开: beckoning everyone in, then shooing the bad luck away, the head turned

const COME_OUT: Part = P(both(0.2, -0.1, 0.44), palms(0, 1, 0.3), fingers(-0.1, 0.15, 1), elbows(0.8, -0.6, -0.3), feet(0.12), { pz: 0.03 });
const COME_IN: Part = P(both(0.15, -0.14, 0.24), palms(0, 0.4, -0.9), fingers(-0.15, 0.95, 0.35), elbows(0.9, -0.5, -0.2), feet(0.12), { pz: -0.03, pitch: -0.04 });
const SHOO_IN: Part = P(both(0.14, -0.16, 0.24), palms(0, -0.9, -0.3), fingers(-0.1, -0.45, 0.85), elbows(0.8, -0.7, -0.2), feet(0.12), { hYaw: -0.25 });
const SHOO_OUT: Part = P(both(0.36, -0.20, 0.34), palms(0.35, -0.4, 0.85), fingers(0.35, 0.75, 0.5), elbows(1, -0.4, -0.3), feet(0.12), { hYaw: -0.32, hPitch: -0.1 });
S["ny-come-go"] = {
  len: 8,
  groove: 0.5,
  pose: keys(BASE, 8, [
    [0, COME_OUT, "snap"],
    [1, COME_IN, "hit"],
    [2, COME_OUT, "snap"],
    [3, COME_IN, "hit"],
    [4, SHOO_OUT, "hit"],
    [5, SHOO_IN],
    [6, SHOO_OUT, "hit"],
    [7, SHOO_IN],
  ]),
};

// ---------- 搓麻将: the hands flat on the table, shuffling the tiles round; then "胡了!"

const TABLE: Part = P(both(0.14, -0.28, 0.36), palms(0, -1, 0.1), elbows(0.9, -0.4, -0.2), feet(0.14), { pitch: 0.14, cPitch: 0.1, hPitch: 0.12, py: -0.06 });
const HU: Part = P(both(0.28, 0.5, 0.12), palms(0, 0, 1), elbows(1, 0.1, -0.3), feet(0.14), { hPitch: -0.15, py: 0.01 });
const huSway = (side: 1 | -1): Part => P(HU, { px: 0.05 * side, roll: -0.05 * side, cRoll: -0.08 * side, hRoll: 0.08 * side });
S["ny-mahjong"] = {
  len: 8,
  groove: 0.3,
  pose: keys(BASE, 8, [
    [0, TABLE],
    [3.5, TABLE],
    [4, HU, "hit"],
    [5, huSway(1)],
    [6, huSway(-1)],
    [7, huSway(1)],
    [7.7, TABLE],
  ]),
  // counts 1 to 4: a circle a beat, the hands going round opposite ways; 5 to 8: "胡了!", hands up, happy
  extra: (p, o) => {
    const { q } = at(p);
    if (q >= 4) return;
    const amp = 0.09 * Math.min(1, q / 0.5) * Math.min(1, (4 - q) / 0.5);
    const a = TAU * q;
    o.hR = [o.hR[0] + amp * Math.cos(a), o.hR[1], o.hR[2] + amp * Math.sin(a)];
    o.hL = [o.hL[0] - amp * Math.cos(a), o.hL[1], o.hL[2] + amp * Math.sin(a)];
  },
};

// ---------- 大摇大摆: walking on the spot, the arms swinging big, the shoulders rolling with them

const strut = (side: 1 | -1): Part =>
  P(
    side > 0
      ? { hR: [0.26, -0.4, -0.16], hL: [-0.1, -0.2, 0.3], pR: [-1, 0, 0.2], pL: [1, 0, 0.4], eR: [0.4, -0.3, -1], eL: [-0.7, -0.6, -0.4] }
      : { hL: [-0.26, -0.4, -0.16], hR: [0.1, -0.2, 0.3], pL: [1, 0, 0.2], pR: [-1, 0, 0.4], eL: [-0.4, -0.3, -1], eR: [0.7, -0.6, -0.4] },
    { cRoll: -0.12 * side, roll: 0.06 * side, cYaw: 0.18 * side, hRoll: 0.1 * side, px: 0.06 * side, yaw: 0.08 * side },
    side > 0 ? { fL: { lift: 0.07, z: 0.08 } } : { fR: { lift: 0.07, z: 0.08 } },
  );
S["ny-swagger"] = {
  len: 2,
  groove: 0.9,
  pose: keys(BASE, 2, [
    [0, strut(1), "snap"],
    [1, strut(-1), "snap"],
  ]),
};

// ---------- 喊出来: the hands cupped round the mouth, then both fists up

const CUP_MOUTH: Part = P({ hR: [0.07, 0.01, 0.2], hL: [-0.07, 0.01, 0.2], pR: [-0.8, 0, -0.5], pL: [0.8, 0, -0.5], eR: [0.9, -0.4, 0], eL: [-0.9, -0.4, 0] }, feet(0.14), { pitch: 0.06, cPitch: 0.06, hPitch: -0.12, pz: 0.02 });
const FISTS_UP: Part = P(both(0.2, 0.52, 0.08), palms(-0.4, 0, 1), elbows(1, 0, -0.3), feet(0.14), { hPitch: -0.18, cPitch: -0.06 });
S["ny-shout"] = {
  len: 4,
  groove: 0.6,
  pose: keys(BASE, 4, [
    [0, CUP_MOUTH, "snap"],
    [1.7, CUP_MOUTH],
    [2, FISTS_UP, "hit"],
    [3.6, FISTS_UP],
  ]),
};

// ---------- 招财进宝: one hand holds the bowl at the chest, the other scoops the luck into it

const reachIn = (side: 1 | -1, out: boolean): Part =>
  P(
    hand(side, out ? [0.42, -0.06, 0.36] : [0.08, -0.12, 0.2], out ? [0, 1, 0.3] : [0, 0.4, -0.9], out ? [0.9, -0.4, -0.3] : [0.9, -0.6, -0.1]),
    hand(other(side), [0.1, -0.16, 0.22], [0, 1, 0.2], [0.8, -0.7, -0.2]),
    out ? P(stepTo(side, 0.26), { cYaw: 0.12 * side }) : feet(0.12),
  );
S["ny-zhaocai"] = {
  len: 4,
  groove: 0.6,
  pose: keys(BASE, 4, [
    [0, reachIn(1, true), "snap"],
    [1, reachIn(1, false), "hit"],
    [2, reachIn(-1, true), "snap"],
    [3, reachIn(-1, false), "hit"],
  ]),
};

// ---------- 放烟花: the hands together low (the fuse), shooting up, bursting open, sparkling down

const FUSE: Part = P({ hR: [0.04, -0.2, 0.26], hL: [-0.04, -0.2, 0.26], pR: [-1, 0, 0], pL: [1, 0, 0], eR: [0.8, -0.6, -0.2], eL: [-0.8, -0.6, -0.2] }, feet(0.14), { py: -0.07, pitch: 0.05 });
const ROCKET: Part = P({ hR: [0.08, 0.5, 0.1], hL: [-0.08, 0.5, 0.1], pR: [-1, 0, 0], pL: [1, 0, 0], eR: [0.6, 0.2, -0.2], eL: [-0.6, 0.2, -0.2] }, feet(0.14), { hPitch: -0.2 });
const BURST: Part = P(both(0.46, 0.42, 0.12), palms(0, 0.2, 1), elbows(1, 0.2, -0.3), feet(0.14), { hPitch: -0.18, py: 0.01 });
const SPARKLE: Part = P(both(0.44, -0.12, 0.14), palms(0, -0.5, 1), elbows(1, -0.4, -0.3), feet(0.14));
S["ny-firework"] = {
  len: 4,
  groove: 0.5,
  pose: keys(BASE, 4, [
    [0, FUSE, "snap"],
    [1, ROCKET, "hit"],
    [2, BURST, "snap"],
    [3, SPARKLE],
  ]),
  // the sparks: the hands twinkling as they come down
  extra: (p, o) => {
    if (at(p).q % 4 < 2) return;
    const w = 0.3 * Math.sin(4 * TAU * p);
    o.pR = [o.pR[0] + w, o.pR[1], o.pR[2]];
    o.pL = [o.pL[0] - w, o.pL[1], o.pL[2]];
  },
};

// ---------- 捧好运: scooping the luck up from the floor, lifting it high, scattering it round

const SCOOP_LOW: Part = P(both(0.14, -0.44, 0.3), palms(0, 1, 0.3), fingers(-0.25, 0.1, 0.95), elbows(0.7, -0.4, -0.5), feet(0.15), { py: -0.1, pitch: 0.16, cPitch: 0.06, hPitch: 0.12 });
const SCOOP_CHEST: Part = P(both(0.13, -0.12, 0.26), palms(0, 1, 0.1), fingers(-0.3, 0.1, 0.95), elbows(0.8, -0.7, -0.2), feet(0.15));
const SCOOP_UP: Part = P(both(0.15, 0.46, 0.14), palms(0, 1, 0), fingers(0.35, 0.15, -0.9, 0.8), elbows(1, 0, -0.3), feet(0.15), { hPitch: -0.2 });
const SCOOP_OPEN: Part = P(both(0.5, 0.06, 0.12), palms(0, 0.4, 1), elbows(1, -0.3, -0.3), feet(0.15), { hPitch: -0.05 });
S["ny-scoop"] = {
  len: 8,
  groove: 0.5,
  pose: keys(BASE, 8, [
    [0, SCOOP_LOW, "snap"],
    [1.5, SCOOP_LOW],
    [2, SCOOP_CHEST],
    [3.5, SCOOP_CHEST],
    [4, SCOOP_UP],
    [5.5, SCOOP_UP],
    [6, SCOOP_OPEN, "snap"],
    [7.5, P(SCOOP_OPEN, both(0.48, -0.16, 0.12))],
  ]),
};

// ---------- 团团圆圆: the arms drawing a big circle up over the head, then a hug

// (the left arm over the right, as in the hug it comes out of: changing over on the way made a hand jump)
const LOW_X: Part = P({ hR: [-0.05, -0.42, 0.17], hL: [0.05, -0.4, 0.26], pR: [0, 0, 1], pL: [0, 0, 1], eR: [0.8, -0.4, -0.4], eL: [-0.8, -0.4, -0.4] }, feet(0.14));
const SIDES: Part = P(both(0.54, 0, 0.08), palms(0, -0.2, 1), elbows(1, -0.2, -0.3), feet(0.14));
const RING: Part = P({ hR: [0.04, 0.48, 0.14], hL: [-0.04, 0.48, 0.14], pR: [-1, 0, 0], pL: [1, 0, 0], eR: [1, 0.3, -0.2], eL: [-1, 0.3, -0.2] }, feet(0.14), { hPitch: -0.1 });
// (one arm over the other, each hand on the other arm)
const HUG: Part = P({ hR: [-0.11, -0.13, 0.19], hL: [0.11, -0.06, 0.28], pR: [-0.2, 0, -1], pL: [0.2, 0, -1], qR: [-0.93, 0.35, -0.1], qL: [0.93, 0.35, -0.1], eR: [0.55, -1, 0.2], eL: [-0.55, -1, 0.2] }, feet(0.12), { hRoll: 0.12, py: -0.02 });
S["ny-circle"] = {
  len: 8,
  groove: 0.4,
  pose: keys(BASE, 8, [
    [0, LOW_X],
    [2, SIDES],
    [3.6, RING],
    [4.2, P(RING, { px: 0.05, roll: -0.05 })],
    [5.2, P(RING, { px: -0.05, roll: 0.05 })],
    [6, RING],
    // (down past the face with the arms open, then round yourself)
    [6.5, P(both(0.34, 0.14, 0.34), palms(-0.7, 0, -0.7), fingers(-0.2, 0.7, 0.7), elbows(1, -0.5, -0.1), feet(0.13), { hPitch: -0.04 })],
    // (the right arm first, and the left over it)
    [6.75, P(HUG, hand(-1, [0.3, 0.02, 0.38], [-0.3, 0, -0.9], [0.8, -0.8, 0.1]))],
    [7.05, HUG],
    [7.6, HUG],
  ]),
};

// ---------- 红飘带: both arms up, waving red ribbons over the head from side to side

const ribbon = (side: 1 | -1): Part =>
  P(
    { hR: [0.24 + 0.14 * side, 0.44, 0.12], hL: [-0.24 + 0.14 * side, 0.44, 0.12], pR: [0, 0, 1], pL: [0, 0, 1], eR: [1, 0, -0.3], eL: [-1, 0, -0.3], hankyOn: 1 },
    { px: 0.06 * side, roll: -0.05 * side, cRoll: -0.08 * side, hRoll: 0.06 * side },
    side > 0 ? { fR: { x: 0.24 } } : { fL: { x: -0.24 } },
  );
S["ny-ribbon"] = {
  len: 4,
  groove: 0.6,
  pose: keys(BASE, 4, [
    [0, ribbon(1)],
    [2, ribbon(-1)],
  ]),
  extra: (p, o) => {
    o.hanky = TAU * p * 1.5;
    const w = 0.4 * Math.cos(TAU * p);
    o.pR = [w, 0, 1];
    o.pL = [w, 0, 1];
  },
};

// ---------- 千纸鹤: folding the paper at the chest, then the crane's wings opening and flapping

const fold = (flip: boolean): Part => P({ hR: [0.03, -0.1, 0.28], hL: [-0.03, -0.12, 0.28], pR: flip ? [0, -1, 0] : [-1, 0, 0.2], pL: flip ? [0, 1, 0] : [1, 0, 0.2], eR: [0.8, -0.6, -0.2], eL: [-0.8, -0.6, -0.2] }, feet(0.12));
const WINGS_UP: Part = P(both(0.54, 0.1, 0.02), palms(0, -1, 0.1), elbows(1, 0.1, -0.2), feet(0.12), { py: 0.015 });
const WINGS_DOWN: Part = P(both(0.5, -0.22, 0.06), palms(0, -1, 0.2), elbows(1, -0.3, -0.3), feet(0.12));
S["ny-crane"] = {
  len: 8,
  groove: 0.4,
  pose: keys(BASE, 8, [
    [0, fold(false), "snap"],
    [1, fold(true), "snap"],
    [2, WINGS_DOWN],
    [3, WINGS_UP],
    [4, WINGS_DOWN, "snap"],
    [5, WINGS_UP, "snap"],
    [6, WINGS_DOWN, "snap"],
    [7, WINGS_UP, "snap"],
    [7.7, fold(false)],
  ]),
};

// ---------- 灯笼摇: fists up by the head like lanterns held high, swinging from side to side

const lantern = (side: 1 | -1): Part =>
  P(
    { hR: [0.24, 0.26, 0.1], hL: [-0.24, 0.26, 0.1], pR: [-0.3, 0, 1], pL: [0.3, 0, 1], eR: [1, -0.4, -0.1], eL: [-1, -0.4, -0.1] },
    { px: 0.06 * side, roll: -0.06 * side, cRoll: -0.1 * side, hRoll: 0.08 * side },
    side > 0 ? { fR: { x: 0.22 }, fL: { x: -0.14 } } : { fL: { x: -0.22 }, fR: { x: 0.14 } },
  );
S["ny-lantern"] = {
  len: 2,
  groove: 0.7,
  pose: keys(BASE, 2, [
    [0, lantern(1)],
    [1, lantern(-1)],
  ]),
};

// ---------- 敲敲门: knocking twice with the right fist, then twice with the left, the other hand on the hip

const knock = (side: 1 | -1, out: boolean): Part => P(hand(side, out ? [0.26, -0.02, 0.42] : [0.28, -0.02, 0.3], [0, -0.3, 1], [0.8, -0.6, -0.2]), onHip(other(side)), feet(0.12), { hYaw: 0.08 * side, hRoll: -0.06 * side, px: 0.03 * side, pz: 0.02 });
S["ny-knock"] = {
  len: 4,
  groove: 0.5,
  pose: keys(BASE, 4, [
    [0, knock(1, true), "hit"],
    [0.25, knock(1, false)],
    [0.5, knock(1, true), "hit"],
    [1, knock(1, false)],
    [2, knock(-1, true), "hit"],
    [2.25, knock(-1, false)],
    [2.5, knock(-1, true), "hit"],
    [3, knock(-1, false)],
  ]),
};

// ---------- 吃饺子: the bowl in the left hand, a dumpling to the mouth twice, then a happy tummy rub

const BOWL: Part = { hL: [-0.17, -0.2, 0.25], pL: [0, 1, 0.1], qL: [0.62, 0, 0.78], eL: [-0.8, -0.8, -0.2] };
const PICK: Part = P(BOWL, feet(0.12), { hR: [0.075, -0.075, 0.33], pR: [-0.5, -0.7, -0.4], qR: [-0.8, -0.55, 0.15], eR: [0.9, -0.4, -0.2], hPitch: 0.12, hYaw: -0.12 });
const BITE: Part = P(BOWL, feet(0.12), { hR: [0.125, 0.0, 0.225], pR: [-0.45, -0.3, -0.85], qR: [-0.7, 0.55, -0.42], eR: [0.95, -0.6, 0], hPitch: -0.04 });
const TUMMY: Part = P(feet(0.12), { hR: [0.06, -0.36, 0.2], pR: [-0.3, 0, -1], eR: [0.7, -0.5, -0.4], hL: [-0.06, -0.3, 0.2], pL: [0.3, 0, -1], eL: [-0.7, -0.5, -0.4] });
S["ny-dumpling"] = {
  len: 8,
  groove: 0.4,
  pose: keys(BASE, 8, [
    [0, PICK, "snap"],
    [1, BITE, "snap"],
    [2, PICK, "snap"],
    [3, BITE, "snap"],
    [4, TUMMY],
    [7.6, TUMMY],
  ]),
  // counts 5 to 8: the hands rubbing round the tummy, the head rocking happily
  extra: (p, o) => {
    const { q } = at(p);
    if (q < 4) return;
    const amp = 0.05 * Math.min(1, (q - 4) / 0.5) * Math.min(1, (8 - q) / 0.4);
    const a = TAU * (q - 4);
    o.hR = [o.hR[0] + amp * Math.cos(a), o.hR[1] + amp * Math.sin(a), o.hR[2]];
    o.hL = [o.hL[0] - amp * Math.cos(a), o.hL[1] - amp * Math.sin(a), o.hL[2]];
    o.hRoll += 0.1 * Math.sin((TAU * (q - 4)) / 2);
  },
};

// ---------- 举杯: a cup held in both hands, raised to everyone, clinked, drunk

const cup = (h: V3): Part => ({ hR: [h[0] + 0.02, h[1], h[2]], hL: [h[0] - 0.04, h[1] - 0.04, h[2] - 0.01], pR: [-1, 0, 0.2], pL: [0, 1, 0.1], eR: [0.8, -0.6, -0.2], eL: [-0.8, -0.6, -0.2] });
S["ny-toast"] = {
  len: 4,
  groove: 0.5,
  pose: keys(BASE, 4, [
    [0, P(cup([0.02, -0.06, 0.46]), feet(0.12), { pz: 0.03, pitch: 0.06, hPitch: 0.05 }), "snap"],
    [1, P(cup([0.02, -0.04, 0.38]), feet(0.12), { pz: 0.01 }), "hit"],
    [2, P(cup([0.03, 0, 0.17]), feet(0.12), { hPitch: -0.26, cPitch: -0.05 }), "snap"],
    [3, P(cup([0.02, -0.12, 0.26]), feet(0.12))],
  ]),
};

// ---------- 敲锣打鼓: a big drum in front: right, left, both sticks up, and BOOM

const sticks = (rDown: boolean, lDown: boolean): Part => ({ hR: rDown ? [0.14, -0.22, 0.38] : [0.18, 0.06, 0.3], hL: lDown ? [-0.14, -0.22, 0.38] : [-0.18, 0.06, 0.3], pR: [-1, 0, 0.3], pL: [1, 0, 0.3], eR: [0.8, -0.5, -0.2], eL: [-0.8, -0.5, -0.2] });
const DRUM_STANCE: Part = { fR: { x: 0.22 }, fL: { x: -0.22 }, py: -0.05, pitch: 0.05 };
S["ny-drum"] = {
  len: 4,
  groove: 0.5,
  pose: keys(BASE, 4, [
    [0, P(sticks(true, false), DRUM_STANCE), "hit"],
    [1, P(sticks(false, true), DRUM_STANCE), "hit"],
    [2, P(both(0.2, 0.44, 0.12), palms(-1, 0, 0.3), elbows(1, 0.1, -0.2), DRUM_STANCE, { hPitch: -0.12 }), "snap"],
    [3, P(sticks(true, true), DRUM_STANCE, { py: -0.09 }), "hit"],
    [3.6, P(sticks(false, false), DRUM_STANCE)],
  ]),
};

export const NY_ANIMS: Record<string, MoveAnim> = onFeet(S);
