// The coach's body as numbers: where the hips are, how the chest and head turn, where each hand and
// foot goes. The rig (rig.ts) bends the arms and legs to put the hands and feet there (two-bone IK),
// so a move is written as positions, the way a dance teacher says it: "hands up", "step left".
//
// Sides are the screen's: R is the side on the TV's right (+x), L its left. The coach faces the
// room, so it is everyone's mirror: when the screen-right hand goes up, the players lift their right.
// Units are metres and radians; the coach stands about 1.8 m tall at the middle of its spot.

export type V3 = [number, number, number];

export interface Foot {
  /** across (+ to the screen's right) and forward (+ towards the room), from the middle of the spot */
  x: number;
  z: number;
  /** how far the ankle is off the floor */
  lift: number;
  /** toes turned out (+: towards the screen's right for either foot) */
  yaw: number;
  /** toes up (+) or pointed down (-) */
  pitch: number;
  /** tipped over onto its outer edge, the sole turned in (科目三's 拐) */
  edge?: number;
}

export interface Pose {
  /** the whole body: moved across the floor, and turned round (a spin) */
  rx: number;
  rz: number;
  turn: number;
  /** the hips: off where they stand (m), and turned (yaw), tipped forward (pitch), tilted (roll + leans to the screen's left) */
  px: number;
  py: number;
  pz: number;
  yaw: number;
  pitch: number;
  roll: number;
  /** the chest, on the hips */
  cYaw: number;
  cPitch: number;
  cRoll: number;
  /** the head, on the chest */
  hYaw: number;
  hPitch: number;
  hRoll: number;
  /** the wrists, from between the shoulders (the chest's frame: x across, y up, z forward) */
  hR: V3;
  hL: V3;
  /** which way each palm faces (the chest's frame) */
  pR: V3;
  pL: V3;
  /** which way the fingers point, when it isn't along the forearm (the chest's frame; its length, 0 to 1: how much) */
  qR: V3;
  qL: V3;
  /** which way each elbow points (the chest's frame) */
  eR: V3;
  eL: V3;
  /** the shoulders raised (y) and forward (z), for shoulder rolls */
  sR: [number, number];
  sL: [number, number];
  fR: Foot;
  fL: Foot;
  /** the handkerchiefs' twirl (radians), or 0 with none in hand */
  hanky: number;
  /** 0 to 1: how much a handkerchief shows */
  hankyOn: number;
}

/** Standing easy: feet under the hips, hands by the sides. */
export const BASE: Pose = {
  rx: 0,
  rz: 0,
  turn: 0,
  px: 0,
  py: 0,
  pz: 0,
  yaw: 0,
  pitch: 0,
  roll: 0,
  cYaw: 0,
  cPitch: 0,
  cRoll: 0,
  hYaw: 0,
  hPitch: 0,
  hRoll: 0,
  hR: [0.222, -0.53, 0.05],
  hL: [-0.222, -0.53, 0.05],
  pR: [-1, 0, 0.2],
  pL: [1, 0, 0.2],
  qR: [0, 0, 0],
  qL: [0, 0, 0],
  eR: [0.35, -0.3, -1],
  eL: [-0.35, -0.3, -1],
  sR: [0, 0],
  sL: [0, 0],
  fR: { x: 0.12, z: 0, lift: 0, yaw: 0.14, pitch: 0 },
  fL: { x: -0.12, z: 0, lift: 0, yaw: -0.14, pitch: 0 },
  hanky: 0,
  hankyOn: 0,
};

/** Some of a pose: what a key frame sets (the rest comes from the move's base). */
export type Part = { [K in keyof Pose]?: Pose[K] extends Foot ? Partial<Foot> : Pose[K] };

export function clonePose(p: Pose): Pose {
  return { ...p, hR: [...p.hR], hL: [...p.hL], pR: [...p.pR], pL: [...p.pL], qR: [...p.qR], qL: [...p.qL], eR: [...p.eR], eL: [...p.eL], sR: [...p.sR], sL: [...p.sL], fR: { ...p.fR }, fL: { ...p.fL } };
}

/** A pose with a part laid over it. */
export function over(base: Pose, part: Part): Pose {
  const out = clonePose(base);
  for (const k of Object.keys(part) as (keyof Pose)[]) {
    const v = part[k];
    if (v === undefined) continue;
    if (k === "fR" || k === "fL") out[k] = { ...out[k], ...(v as Partial<Foot>) };
    else (out as unknown as Record<string, unknown>)[k] = Array.isArray(v) ? [...v] : v;
  }
  return out;
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const lerp3 = (a: V3, b: V3, t: number): V3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const lerpFoot = (a: Foot, b: Foot, t: number): Foot => ({ x: lerp(a.x, b.x, t), z: lerp(a.z, b.z, t), lift: lerp(a.lift, b.lift, t), yaw: lerp(a.yaw, b.yaw, t), pitch: lerp(a.pitch, b.pitch, t), ...(a.edge || b.edge ? { edge: lerp(a.edge ?? 0, b.edge ?? 0, t) } : {}) });

/** Between two poses (t 0 to 1). A foot that travels lifts off the floor on the way. */
export function mix(a: Pose, b: Pose, t: number, arc = true): Pose {
  const foot = (fa: Foot, fb: Foot) => {
    const f = lerpFoot(fa, fb, t);
    if (arc) {
      const d = Math.hypot(fb.x - fa.x, fb.z - fa.z);
      if (d > 0.03) f.lift += Math.min(0.11, 0.35 * d) * Math.sin(Math.PI * t);
    }
    return f;
  };
  return {
    rx: lerp(a.rx, b.rx, t),
    rz: lerp(a.rz, b.rz, t),
    turn: lerp(a.turn, b.turn, t),
    px: lerp(a.px, b.px, t),
    py: lerp(a.py, b.py, t),
    pz: lerp(a.pz, b.pz, t),
    yaw: lerp(a.yaw, b.yaw, t),
    pitch: lerp(a.pitch, b.pitch, t),
    roll: lerp(a.roll, b.roll, t),
    cYaw: lerp(a.cYaw, b.cYaw, t),
    cPitch: lerp(a.cPitch, b.cPitch, t),
    cRoll: lerp(a.cRoll, b.cRoll, t),
    hYaw: lerp(a.hYaw, b.hYaw, t),
    hPitch: lerp(a.hPitch, b.hPitch, t),
    hRoll: lerp(a.hRoll, b.hRoll, t),
    hR: lerp3(a.hR, b.hR, t),
    hL: lerp3(a.hL, b.hL, t),
    pR: lerp3(a.pR, b.pR, t),
    pL: lerp3(a.pL, b.pL, t),
    qR: lerp3(a.qR, b.qR, t),
    qL: lerp3(a.qL, b.qL, t),
    eR: lerp3(a.eR, b.eR, t),
    eL: lerp3(a.eL, b.eL, t),
    sR: [lerp(a.sR[0], b.sR[0], t), lerp(a.sR[1], b.sR[1], t)],
    sL: [lerp(a.sL[0], b.sL[0], t), lerp(a.sL[1], b.sL[1], t)],
    fR: foot(a.fR, b.fR),
    fL: foot(a.fL, b.fL),
    hanky: lerp(a.hanky, b.hanky, t),
    hankyOn: lerp(a.hankyOn, b.hankyOn, t),
  };
}

/**
 * How a key frame is reached. hit: fast at the end, landing hard on the beat (a clap, a punch).
 * smooth: eased in and out (a sway). snap: there early, then held (a pose struck on the beat).
 */
export type Ease = "hit" | "smooth" | "snap";
const EASES: Record<Ease, (t: number) => number> = {
  hit: (t) => t * t * (1.6 - 0.6 * t),
  smooth: (t) => 0.5 - 0.5 * Math.cos(Math.PI * t),
  snap: (t) => 1 - (1 - t) ** 3,
};

export interface Key {
  /** where in the loop, in beats from its first beat */
  at: number;
  pose: Pose;
  ease: Ease;
}

/**
 * A loop of key frames `len` beats long, as a pose at any beat position (it wraps round: the last
 * key runs into the first). Each key is a part laid over `base`; one before the loop's first beat (what
 * the hands do on the way to it) is at its end. With `swing`, straight arms stay straight on the way: they go
 * round the shoulder and don't cut across (drill).
 */
export function keys(base: Pose, len: number, list: [number, Part, Ease?][], swing = false): (p: number) => Pose {
  const ks: Key[] = list.map(([at, part, ease]) => ({ at: at < 0 ? at + len : at, pose: over(base, part), ease: ease ?? "smooth" })).sort((a, b) => a.at - b.at);
  return (p: number) => {
    const q = ((p % len) + len) % len;
    let i = ks.length - 1;
    for (let j = 0; j < ks.length; j++) if (ks[j]!.at <= q) i = j;
    const a = ks[i]!;
    const b = ks[(i + 1) % ks.length]!;
    const from = a.at;
    let to = b.at;
    let at = q;
    if (to <= from) to += len;
    if (at < from) at += len;
    const span = to - from;
    const t = EASES[b.ease](span > 0 ? Math.min(1, Math.max(0, (at - from) / span)) : 1);
    const o = mix(a.pose, b.pose, t);
    if (swing && t > 0 && t < 1) {
      o.hR = round(a.pose.hR, b.pose.hR, o.hR, t, 1);
      o.hL = round(a.pose.hL, b.pose.hL, o.hL, t, -1);
    }
    return o;
  };
}

/**
 * A hand on its way from a to b (h: straight across), round its shoulder instead, if the arm's straight at both
 * ends. (From hanging to straight up there are many ways round: that one goes as it's written, or by a key between.)
 */
function round(a: V3, b: V3, h: V3, t: number, side: 1 | -1): V3 {
  const u: V3 = [a[0] - side * 0.19, a[1], a[2]], v: V3 = [b[0] - side * 0.19, b[1], b[2]];
  const da = Math.hypot(...u), db = Math.hypot(...v);
  const soft = (x: number, from: number, to: number) => {
    const s = Math.min(1, Math.max(0, (x - from) / (to - from)));
    return s * s * (3 - 2 * s);
  };
  const th = Math.acos(Math.min(1, Math.max(-1, (u[0] * v[0] + u[1] * v[1] + u[2] * v[2]) / (da * db))));
  const k = soft(Math.min(da, db), 0.46, 0.52) * (1 - soft(th, 2.2, 2.7));
  if (k <= 0 || th < 0.02) return h;
  const p = Math.sin((1 - t) * th) / Math.sin(th) / da, q = Math.sin(t * th) / Math.sin(th) / db;
  const d = lerp(da, db, t);
  return lerp3(h, [side * 0.19 + (u[0] * p + v[0] * q) * d, (u[1] * p + v[1] * q) * d, (u[2] * p + v[2] * q) * d], k);
}

/** The bounce under every move: down on the beat, up between. `frac` is how far through the beat. */
export function groove(p: Pose, frac: number, amount: number): Pose {
  const down = 0.5 + 0.5 * Math.cos(2 * Math.PI * frac);
  p.py -= 0.032 * amount * down;
  p.cPitch += 0.03 * amount * down;
  p.hPitch += 0.06 * amount * down;
  return p;
}

/** The same pose on the other side: left for right, everything. */
export function flipped(p: Pose): Pose {
  const v = (a: V3): V3 => [-a[0], a[1], a[2]];
  const f = (a: Foot): Foot => ({ ...a, x: -a.x, yaw: -a.yaw });
  return {
    ...p,
    rx: -p.rx, turn: -p.turn, px: -p.px, yaw: -p.yaw, roll: -p.roll, cYaw: -p.cYaw, cRoll: -p.cRoll, hYaw: -p.hYaw, hRoll: -p.hRoll,
    hR: v(p.hL), hL: v(p.hR), pR: v(p.pL), pL: v(p.pR), qR: v(p.qL), qL: v(p.qR), eR: v(p.eL), eL: v(p.eR),
    sR: [...p.sL], sL: [...p.sR],
    fR: f(p.fL), fL: f(p.fR),
  };
}

const ANGLES = ["px", "py", "pz", "yaw", "pitch", "roll", "cYaw", "cPitch", "cRoll", "hYaw", "hPitch", "hRoll"] as const;
/** how far a wrist can be from its shoulder (the arm straight) */
const REACH = 0.55;

/**
 * A pose pushed further than its key frames (`k` 1.3: a third bigger): the body's bounce, sway and
 * tilt, the hands' reach from where they hang, the feet's steps and kicks. Hands that keep to their
 * own side stay there (a clap still meets in the middle); an arm can't reach past straight; and a hand
 * that's on the body (at the chin, behind the head, on a hip) stays where it's laid.
 */
export function exaggerate(p: Pose, k: number): Pose {
  if (k === 1) return p;
  const o: Pose = { ...p };
  for (const a of ANGLES) o[a] = BASE[a] + (p[a] - BASE[a]) * k;
  const over01 = (v: number, a: number, b: number) => {
    const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };
  const arm = (h: V3, rest: V3, side: 1 | -1): V3 => {
    // how much it's out in the air: away from the spine, or over the head
    const air = Math.max(over01(Math.hypot(h[0], h[2]), 0.25, 0.38), over01(h[1], 0.30, 0.42));
    const kk = 1 + (k - 1) * air;
    const x = rest[0] + (h[0] - rest[0]) * kk;
    const out: V3 = [side > 0 ? (h[0] >= 0 ? Math.max(0, x) : x) : h[0] <= 0 ? Math.min(0, x) : x, rest[1] + (h[1] - rest[1]) * kk, rest[2] + (h[2] - rest[2]) * kk];
    // no further from the shoulder than the arm reaches
    const dx = out[0] - side * 0.19;
    const d = Math.hypot(dx, out[1], out[2]);
    if (d > REACH) {
      const f = REACH / d;
      out[0] = side * 0.19 + dx * f;
      out[1] *= f;
      out[2] *= f;
    }
    return out;
  };
  o.hR = arm(p.hR, BASE.hR, 1);
  o.hL = arm(p.hL, BASE.hL, -1);
  // (from where they stand at rest, on the floor: it doesn't go round with a body that turns)
  const c = Math.cos(p.turn), s = Math.sin(p.turn);
  const leg = (f: Foot, rest: Foot): Foot => ({ ...f, x: f.x * k + rest.x * (1 - k) * c, z: f.z * k + rest.x * (1 - k) * s, lift: f.lift * k });
  o.fR = leg(p.fR, BASE.fR);
  o.fL = leg(p.fL, BASE.fL);
  return o;
}

