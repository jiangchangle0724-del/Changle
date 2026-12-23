/**
 * 木头人蹦迪 · arms and legs (Dec 22, Steve: 「在音乐停下来时，模型需要跟着指示摆出相应的造型」). A 团子
 * dances on two stubs, and no pose can be read off those. So when the music stops, jointed wooden arms
 * and legs spring out of it, a dressmaker's mannequin with a dice for a body, and it strikes the very
 * pictogram on the wall: the angles are poses.tsx's own, so the two can't drift apart. With nothing on
 * the wall, everyone is caught in a shape of their own.
 *
 * Only sums here: where every joint is, in the 团子's own heights, x to the right, y up, z towards you,
 * its feet at 0. crowd.ts builds it in 3D and Drawn.tsx draws it flat.
 */
import { POSES } from "../poses";

/** One bone after another: degrees in the picture (0 straight down, 90 to the right, 180 up), and how far each comes forward. */
export type Bend = { a: number; b: number; fa: number; fb: number };

export type Rig = {
  la: Bend;
  ra: Bend;
  ll: Bend;
  rl: Bend;
  /** the body: leaning to the right, nodding forward, turned a little (radians), its mouth open (0 to 1) */
  lean: number;
  nod: number;
  turn: number;
  open: number;
  /** a phone held up in the right hand */
  phone: boolean;
  /** arms this much longer than usual: over a hat takes more than a dice has */
  reach: number;
};

type Four = [number, number, number?, number?];
const bend = ([a, b, fa = 0, fb = 0]: Four): Bend => ({ a, b, fa, fb });
type Two = [number, number];
type Way = {
  lean?: number;
  nod?: number;
  turn?: number;
  open?: number;
  /** how far the bones come forward: left arm, right arm, left leg, right leg */
  la?: Two;
  ra?: Two;
  ll?: Two;
  rl?: Two;
  /** and an arm that has to go round a dice's corners instead of a neck */
  LA?: Two;
  RA?: Two;
};

/** What the pictogram can't say: a turn of the body, a limb coming forward. In the order of POSES. */
const WAYS: Way[] = [
  { lean: -0.07, la: [0, 8], ra: [0, 8], rl: [22, 6], open: 0 }, // 金鸡独立
  { lean: 0.12, nod: -0.06, turn: 0.16, la: [10, 26], ra: [8, 12], ll: [-10, -12], rl: [14, -4] }, // 超人起飞
  { nod: -0.1, open: 0.75, la: [4, 8], ra: [4, 8] }, // 举手投降
  { lean: -0.13, turn: -0.08, nod: -0.05, la: [12, 14], ra: [6, 8], rl: [10, 0] }, // 迪斯科指天
  { nod: 0.16, la: [0, 4], ra: [0, 4] }, // 稻草人
  { lean: 0.07, nod: -0.12, turn: 0.18, la: [16, 30], ra: [30, 34], LA: [-34, 150] }, // 自拍
  { nod: 0.04, la: [4, 6], ra: [4, 6], LA: [-92, 150], RA: [92, -150] }, // 大力士
  { nod: -0.04, la: [0, 6], ra: [0, 6], rl: [26, 4], LA: [-158, 124], RA: [158, -124] }, // 芭蕾
  { nod: 0.05, la: [26, 44], ra: [10, 26], LA: [-24, 62] }, // 招财猫
  { nod: 0.05, la: [6, 4], ra: [24, 62], RA: [44, -66], ll: [16, 0], rl: [16, 0] }, // 扎马步
  { lean: 0.13, la: [2, 14], ra: [6, 10], LA: [-58, 60] }, // 小茶壶
  { lean: 0.09, turn: 0.22, la: [-6, -4], ra: [14, 18], ll: [4, -8], rl: [10, 0] }, // 冲浪
];

/** Mid-dance, for a round that asks for no pose: arms and legs as the music left them. */
const FREE: { la: Four; ra: Four; ll: Four; rl: Four; way: Way }[] = [
  // a kick, arms flung
  { la: [-128, -150], ra: [72, 40], ll: [-4, 0], rl: [66, 58, 26, 20], way: { lean: -0.16, turn: 0.1, open: 0.5 } },
  // running, going nowhere
  { la: [-40, 74, 20, 40], ra: [62, 168, -10, 10], ll: [-30, -86, -14, -30], rl: [48, -6, 34, 10], way: { lean: 0.12, turn: 0.2 } },
  // walking like an Egyptian
  { la: [-92, -176], ra: [92, 6], ll: [-24, -2], rl: [30, 4], way: { turn: 0.12 } },
  // both arms to one side
  { la: [-64, 112, 12, 30], ra: [112, 116, 8, 12], ll: [-40, -8], rl: [16, 4], way: { lean: -0.16 } },
  // off balance, all of it
  { la: [-150, -120], ra: [128, 96], ll: [-52, -40, 10, -20], rl: [10, 2], way: { lean: 0.2, open: 0.7 } },
  // twisting
  { la: [-34, 60, 24, 40], ra: [70, 130, -14, 20], ll: [-36, 14, 16], rl: [36, -14, 16], way: { turn: 0.3, lean: 0.06 } },
  // one hand on the floor of the sky
  { la: [-172, -164], ra: [36, -58, 10, 30], ll: [-6, -2], rl: [44, -20, 16], way: { lean: 0.1, nod: -0.1 } },
  // shrugging it off
  { la: [-52, -128, 8, 26], ra: [52, 128, 8, 26], ll: [-14, -4], rl: [14, 4], way: { nod: 0.08, open: 0.3 } },
];

/** the winner, on the drum */
const CROWN = { la: [-138, -160] as Four, ra: [138, 160] as Four, ll: [-12, -4] as Four, rl: [50, -34, 24] as Four, way: { nod: -0.08, open: 0.9 } as Way };

const turned = ([a, b]: Two, f: Two = [0, 0]): Bend => bend([a, b, f[0], f[1]]);
/** the body's part of it */
const held = (w: Way) => ({ lean: w.lean ?? 0, nod: w.nod ?? 0, turn: w.turn ?? 0, open: w.open ?? 0 });
const frac = (n: number) => n - Math.floor(n);

/** someone's own number (0 to 1), the same on every phone */
export function seedOf(id: string): number {
  let h = 17;
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return (h % 97) / 97;
}

/** Nobody strikes it quite the same: a few degrees either way (`seed` 0 to 1). */
function own(r: Rig, seed: number): Rig {
  const k = (n: number) => frac(seed * 97.3 * n) * 2 - 1;
  const about = (l: Bend, n: number, by: number): Bend => ({ ...l, a: l.a + by * k(n), b: l.b + by * 1.3 * k(n + 0.7) });
  return { ...r, la: about(r.la, 4.9, 4), ra: about(r.ra, 5.3, 4), ll: about(r.ll, 6.1, 1.5), rl: about(r.rl, 7.7, 2.5), lean: r.lean + 0.04 * k(1.3), turn: r.turn + 0.07 * k(2.1), nod: r.nod + 0.03 * k(3.7) };
}

/** What someone looks like with the music stopped: `pose` as on the wall, or (-1) as `round` caught them. */
export function rigOf(pose: number, seed: number, round = 0): Rig {
  const p = POSES[pose];
  if (!p) {
    const f = FREE[Math.floor(frac(seed * 13.7 + round * 0.381) * FREE.length)];
    const r: Rig = { la: bend(f.la), ra: bend(f.ra), ll: bend(f.ll), rl: bend(f.rl), ...held(f.way), phone: false, reach: 1 };
    // (half of them the other way round, so a full floor doesn't look drilled)
    return own(frac(seed * 29.3 + round * 0.57) > 0.5 ? mirrored(r) : r, seed);
  }
  const w = WAYS[pose] ?? {};
  const s = p.shape;
  return own({ la: turned(w.LA ?? s.la, w.la), ra: turned(w.RA ?? s.ra, w.ra), ll: turned(s.ll, w.ll), rl: turned(s.rl, w.rl), ...held(w), phone: !!s.phone, reach: s.reach ?? 1 }, seed);
}

export function crownRig(): Rig {
  const { la, ra, ll, rl, way } = CROWN;
  return { la: bend(la), ra: bend(ra), ll: bend(ll), rl: bend(rl), ...held(way), phone: false, reach: 1 };
}

function mirrored(r: Rig): Rig {
  const m = (l: Bend): Bend => ({ ...l, a: -l.a, b: -l.b });
  return { ...r, la: m(r.ra), ra: m(r.la), ll: m(r.rl), rl: m(r.ll), lean: -r.lean, turn: -r.turn };
}

export type At = [x: number, y: number, z: number];
export type Limb = [from: At, mid: At, end: At];
export type Bones = {
  arms: [Limb, Limb];
  legs: [Limb, Limb];
  /** how far the body has been lifted off the floor, and how big it is beside its arms and legs */
  lift: number;
  body: number;
};

/** The lengths, in 团子 heights. */
export const ARM: [number, number] = [0.3, 0.29];
export const LEG: [number, number] = [0.25, 0.25];
/** a dice this much smaller has room for arms and legs in the same place on the floor */
export const BODY = 0.8;
export const THICK = 0.058;
/** where they come out of the body, before it leans: at its sides (higher for an arm held up), and under it */
const SHOULDER: At = [0.45, 0.5, 0.05];
const RAISED = 0.16;
const HIP: At = [0.2, 0.1, 0.02];
/** the ankle's height over the sole */
const SOLE = 0.075;
const R = Math.PI / 180;

/** Every joint of it, `k` of the way out (0: folded away, 1: all of it, a little more as it springs). */
export function bonesOf(r: Rig, k: number): Bones {
  const out = Math.max(0, k);
  const body = 1 + (BODY - 1) * Math.min(1.1, out);
  const cosT = Math.cos(r.turn);
  const sinT = Math.sin(r.turn);
  /** a point or a direction of the body's, turned with it */
  const spin = ([x, y, z]: At): At => [x * cosT + z * sinT, y, -x * sinT + z * cosT];
  const way = (a: number, f: number, len: number): At => spin([Math.sin(a * R) * Math.cos(f * R) * len, -Math.cos(a * R) * Math.cos(f * R) * len, Math.sin(f * R) * len]);
  const add = (p: At, q: At): At => [p[0] + q[0], p[1] + q[1], p[2] + q[2]];
  const limb = (from: At, l: Bend, len: [number, number]): Limb => {
    const mid = add(from, way(l.a, l.fa, len[0] * out));
    return [from, mid, add(mid, way(l.b, l.fb, len[1] * out))];
  };
  const hip = (side: number): At => spin([HIP[0] * side * body, HIP[1] * body, HIP[2] * body]);
  const legs = [limb(hip(-1), r.ll, LEG), limb(hip(1), r.rl, LEG)] as [Limb, Limb];
  // it stands on whichever foot is lower
  const lift = Math.max(0, SOLE * Math.min(1, out) - Math.min(legs[0][2][1], legs[1][2][1]));
  const up = (l: Limb): Limb => l.map(([x, y, z]) => [x, y + lift, z]) as Limb;
  // the shoulders lean and nod with the body
  const lean = (p: At): At => {
    const c = Math.cos(-r.lean);
    const s = Math.sin(-r.lean);
    const [x, y, z] = [p[0] * c - p[1] * s, p[0] * s + p[1] * c, p[2]];
    const cn = Math.cos(r.nod);
    const sn = Math.sin(r.nod);
    return [x, y * cn - z * sn, y * sn + z * cn];
  };
  const arm = (side: number, l: Bend): Limb => {
    const high = Math.min(1, Math.max(0, (Math.abs(l.a) - 75) / 70)) * Math.min(1, out);
    const from = lean([SHOULDER[0] * side * body, (SHOULDER[1] + RAISED * high) * body, SHOULDER[2] * body]);
    return limb(add(spin(from), [0, lift, 0]), l, [ARM[0] * r.reach, ARM[1] * r.reach]);
  };
  return { arms: [arm(-1, r.la), arm(1, r.ra)], legs: [up(legs[0]), up(legs[1])], lift, body };
}
