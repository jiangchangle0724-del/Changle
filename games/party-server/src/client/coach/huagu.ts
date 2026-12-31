// 闪身步, 浪子踢球 and the rest of what everybody's dancing since September 2026: steps of 花鼓灯, the
// drum-lantern dance of Anhui (a national intangible heritage), out of a dance teacher's class of 2018, with
// two from Shandong's 鼓子秧歌. Watched frame by frame in that class and in the clips it was cut into
// (docs/dance-along.md): when each foot leaves the floor and lands, which way the trunk leans, where it stops.
// What makes them is the stopping: 溜得快，刹得住, off like a shot, then dead still on the gong.
//
// Written like the real steps (basics.ts): the feet as steps, the arms and the trunk as key frames, `p` the
// beat in the eight (0 is count 1). Sides are the screen's: +1 the screen's right, the players' own right.
import { Feet, L, R, mirrored, standOn, type Fall, type Manner } from "./footwork";
import { P, TAU, both, ease, elbows, fingers, hand, palms, type MoveAnim } from "./kit";
import { BASE, flipped, keys, over, type Ease, type Part, type Pose, type V3 } from "./pose";
import { swap } from "./basics";

const H: Record<string, MoveAnim> = {};
type Keys = [number, Part, Ease?][];
const wrap = (p: number) => ((p % 8) + 8) % 8;
/** a line of key frames for the first four counts, and the same the other way for the last four */
const twoSides = (list: Keys): Keys => [...list, ...list.map(([at, part, e]): [number, Part, Ease?] => [at + 4, swap(part), e])];
const bothWays = (falls: Fall[]): Fall[] => [...falls, ...mirrored(falls).map((f) => ({ ...f, at: f.at + 4 }))];

function dance(id: string, falls: readonly Fall[], arms: Keys | ((p: number) => Pose), manner: Manner, extra?: (q: number, o: Pose) => void) {
  const feet = new Feet(8, falls, manner.over);
  const at = typeof arms === "function" ? arms : keys(BASE, 8, arms.map(([k, part, e]) => [wrap(k), part, e]));
  H[id] = {
    len: 8,
    groove: 0,
    feet,
    pose: (p) => {
      const o = at(p);
      extra?.(wrap(p), o);
      return standOn(o, feet, p, manner);
    },
  };
}
const own = (side: 1 | -1, h: V3, pa: V3, el: V3, fi?: V3): Part => hand(side, h, pa, el, fi);

// ---------- 车水步: pedalling a water wheel. Half turned to one side, that arm across the belly, the other
// out low behind; the feet tread on the spot, heels up in turn, the hips rolling with them

const PEDAL: Part = P(own(1, [-0.02, -0.25, 0.27], [0, -1, 0.2], [1, -0.35, -0.2]), own(-1, [0.60, -0.31, -0.06], [-0.1, -1, 0.2], [0.4, -0.2, -1]), { cYaw: 0.30, hYaw: -0.06, cPitch: 0.03 });
const treads = (k: number): Fall[] => [R(k, "step", 0.115, 0.02), L(k + 0.42, "knee", -0.12, 0.03, -0.14, 0.085), L(k + 1, "step", -0.115, 0.02), R(k + 1.42, "knee", 0.12, 0.03, 0.14, 0.085)];
dance("hg-cart", [0, 2, 4, 6].flatMap(treads), twoSides([[0, PEDAL], [3.4, PEDAL]]), { bounce: 0.012, hip: 1.3, turn: 0.2, sink: 0.05 }, (q, o) => {
  // the arms ride on the tread, up and down like the paddles
  const w = Math.sin(Math.PI * q);
  o.hR = [o.hR[0], o.hR[1] + 0.028 * w, o.hR[2]];
  o.hL = [o.hL[0], o.hL[1] - 0.028 * w, o.hL[2]];
  o.cRoll += 0.035 * w;
});

// ---------- 闪身步: wound up to one side, then gone to the other: 1, the outside foot shoots out, the trunk
// thrown back the way it came; 2, the other foot shuts to it and everything stops. 3 and 4: not a hair moves

const WOUND: Part = P(own(-1, [0.55, -0.35, 0.06], [-0.2, -0.7, 0.6], [0.4, -0.2, -1]), own(1, [-0.13, -0.27, 0.27], [0, -0.6, -0.8], [1, -0.4, -0.2]), { cYaw: -0.34, hYaw: 0.16, py: -0.075, cRoll: 0.06, px: -0.02 });
const BURST: Part = P(own(-1, [-0.15, -0.36, 0.26], [0, -0.3, -1], [0.9, -0.4, -0.3]), own(1, [0.68, -0.06, -0.17], [-0.2, -0.5, 1], [0.2, -0.3, -1]), { cYaw: -0.50, cRoll: 0.30, roll: 0.10, hYaw: -0.34, hRoll: 0.10, py: -0.11 });
const SHUT: Part = P(own(-1, [0.05, -0.27, 0.26], [0, -0.7, -0.7], [1, -0.4, -0.2]), own(1, [0.50, -0.42, 0.0], [-0.4, -0.6, 0.6], [0.4, -0.2, -1]), { cYaw: -0.14, hYaw: 0.05, cPitch: -0.05, hPitch: -0.05 });
dance("hg-flash", bothWays([R(0.02, "step", 0.50, 0, 0.35), L(0.92, "step", 0.29, 0, -0.12)]), twoSides([
  [-0.42, WOUND],
  [0.04, BURST, "hit"],
  [0.45, BURST],
  [0.98, SHUT, "snap"],
  [3.18, SHUT],
]), { bounce: 0.004, hip: 0.5, turn: 0, sink: 0.01, over: 0.55 });

// ---------- 浪子踢球: up on the toes, arms like wings; down to look at the ball; the foot cocked behind;
// and kicked across, low, the body leaning away with the hands turned up; held; the feet together. The right
// foot kicks; `-l`: the left

const WINGS_UP: Part = P(both(0.63, 0.29, 0.05), palms(0, -0.7, 0.7), elbows(0.3, -0.4, -1), { py: 0.01, hPitch: -0.06 });
const AT_BALL: Part = P(both(0.64, -0.26, 0.10), palms(0, -1, 0), fingers(1, 0.25, 0.2), elbows(0.2, -0.2, -1), { yaw: -0.30, cYaw: -0.16, pitch: 0.30, cPitch: 0.14, hPitch: 0.10, hYaw: -0.12, py: -0.17, pz: -0.05 });
const COCKED: Part = P(AT_BALL, both(0.67, -0.20, 0.03), { py: -0.12, pitch: 0.33, cRoll: 0.05 });
const KICKED: Part = P(both(0.71, -0.03, 0.08), palms(0.75, -0.65, 0.1), fingers(0.30, 0.95, 0.05), elbows(0.2, -0.7, -1), { yaw: -0.22, cYaw: -0.10, pitch: -0.13, cPitch: -0.07, cRoll: -0.12, hYaw: -0.34, hPitch: 0.06, py: -0.06 });
const KICK_FEET: Fall[] = [L(0, "lean", -0.10, 0, -0.35), R(0.06, "touch", 0.10, -0.05, 0.05), R(2.06, "flick", 0.11, -0.24, 0.1, 0.27), R(3, "flick", 0.11, -0.24, 0.1, 0.27), R(4.06, "kick", -0.29, 0.52, -0.5, 0.29), R(5, "kick", -0.29, 0.52, -0.5, 0.27), R(6, "kick", -0.28, 0.51, -0.5, 0.25), R(6.98, "step", 0.10, 0, 0.14)];
const KICK_ARMS: Keys = [
  [-0.45, WINGS_UP],
  [0.06, AT_BALL, "hit"],
  [1.5, AT_BALL],
  [2.06, COCKED, "snap"],
  [3.6, COCKED],
  [4.06, KICKED, "hit"],
  [6.35, KICKED],
  [6.98, P(both(0.27, -0.46, 0.05), palms(-1, 0, 0.2), elbows(0.5, -0.2, -1)), "snap"],
  [7.1, P(both(0.27, -0.46, 0.05), palms(-1, 0, 0.2), elbows(0.5, -0.2, -1))],
];
const KICKING: Manner = { bounce: 0.003, hip: 0.35, turn: 0, sink: 0.006 };
dance("hg-kick", KICK_FEET, KICK_ARMS, KICKING);
{
  const one = H["hg-kick"]!;
  H["hg-kick-l"] = { ...one, feet: new Feet(8, mirrored(KICK_FEET)), pose: (p) => flipped(one.pose(p)) };
}

// ---------- 狗熊哆嗦毛: a bear shaking its coat. The arms go up over the head, cross in front of the face and
// fall open; down on the gong, legs wide, then legs crossed, shivering all over

const OVERHEAD: Part = P({ hR: [0.10, 0.54, 0.08], hL: [-0.10, 0.54, 0.08] }, palms(-0.3, 0, 1), elbows(1, 0.1, -0.2), { hPitch: -0.12, py: 0.012 });
const PAWS: Part = P({ hR: [-0.07, 0.16, 0.35], hL: [0.07, 0.13, 0.31] }, palms(-0.1, 0, 1), elbows(1, -0.3, 0), { hPitch: 0.05 });
const SPREAD: Part = P(both(0.71, -0.05, 0.12), palms(0, -1, 0.1), fingers(1, -0.35, 0.25), elbows(0.2, -0.3, -1), { py: -0.12, cPitch: 0.10, hPitch: 0.10 });
const shivers = (q: number, o: Pose) => {
  const t = (((q - 1) % 2) + 2) % 2;
  if (t > 1.05) return;
  const k = Math.sin(Math.min(1, t / 0.12) * Math.PI / 2) * (1 - ease((t - 0.55) / 0.5));
  const w = Math.sin(TAU * 5 * t) * k;
  o.hR = [o.hR[0], o.hR[1] + 0.030 * w, o.hR[2]];
  o.hL = [o.hL[0], o.hL[1] - 0.030 * w, o.hL[2]];
  o.cYaw += 0.10 * w;
  o.yaw -= 0.05 * w;
  o.hRoll += 0.10 * w;
};
dance("hg-bear", [
  R(1, "step", 0.31, 0, 0.35), L(1, "step", -0.31, 0, -0.35),
  R(3, "step", -0.07, 0.11, 0.10), L(3, "step", 0.07, -0.09, -0.10),
  R(5, "step", 0.31, 0, 0.35), L(5, "step", -0.31, 0, -0.35),
  L(7, "step", 0.07, 0.11, -0.10), R(7, "step", -0.07, -0.09, 0.10),
], [0, 2, 4, 6].flatMap((k): Keys => [[k + 0.02, OVERHEAD, "snap"], [k + 0.52, PAWS], [k + 1, SPREAD, "hit"], [k + 1.4, SPREAD]]), { bounce: 0.006, hip: 0.2, turn: 0, sink: 0.01, over: 0.2 }, shivers);

// ---------- 摇头晃脑: in a deep straddle, one palm kept at the chest, the other arm drawing a big circle, out
// and back past the face, once every two counts; the head goes round with it. The other arm for the last four

const roundArm = (q: number): V3 => {
  // from the chest up past the face, out to the side, and home underneath
  const a = Math.PI * q;
  const out = 0.5 - 0.5 * Math.cos(a);
  return [0.02 + 0.60 * out, -0.06 + 0.15 * Math.sin(a) + 0.02 * out, 0.27 - 0.13 * out];
};
dance("hg-sway", [R(0, "lean", 0.36, 0, 0.55), L(0, "lean", -0.36, 0, -0.55)], (p) => {
  const q = wrap(p);
  const side: 1 | -1 = q < 4 ? 1 : -1;
  const a = Math.PI * q;
  const o = over(BASE, P(own(side, roundArm(q), [-0.15, -0.6, 0.8], [0.8, -0.5, -0.3]), own(-side as 1 | -1, [0.0, -0.10, 0.215], [-0.1, 0.1, -1], [1, -0.4, -0.1]), { py: -0.20, cPitch: 0.03 }));
  o.hYaw = 0.30 * side * Math.sin(a);
  o.hRoll = -0.26 * side * Math.cos(a - 0.5);
  o.hPitch = 0.10 * Math.cos(2 * a);
  o.cYaw = 0.14 * side * (0.5 - 0.5 * Math.cos(a));
  o.cRoll = -0.08 * side * Math.sin(a);
  o.px = 0.035 * side * Math.sin(a);
  return o;
}, { bounce: 0.030, hip: 0, turn: 0, over: 0 });

// ---------- 打虎式: the hero who killed the tiger. A long step to the side and down into it, that arm arched
// over, the other fist at the ribs, looking back over the straight leg; held. 4: up, the feet together

const TIGER: Part = P(own(1, [0.44, 0.17, 0.16], [-0.3, -1, 0.1], [0.8, 0.9, -0.2]), own(-1, [-0.08, -0.17, 0.235], [0, -0.3, -1], [1, -0.3, -0.1]), { cYaw: -0.12, hYaw: -0.72, hPitch: -0.04, cPitch: -0.05, py: -0.17 });
const GATHER: Part = P(both(0.10, -0.12, 0.27), palms(-1, 0, 0.1), elbows(0.8, -0.7, -0.2), { py: -0.03 });
dance("hg-tiger", bothWays([R(0.04, "stomp", 0.52, 0, 0.75), L(0.3, "lean", -0.14, 0, -0.15), R(3, "step", 0.12, 0, 0.14)]), twoSides([[0.04, TIGER, "hit"], [2.5, TIGER], [3, GATHER], [3.3, GATHER]]), { bounce: 0.004, hip: 0.4, turn: 0, over: 0.7 });

/** Their moves, by id. */
export const HUAGU_ANIMS: Readonly<Record<string, MoveAnim>> = H;
