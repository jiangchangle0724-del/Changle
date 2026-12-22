/**
 * 打碟 · the crowd's steps (Dec 21): everyone at the table is a 骰子团子, and they dance the same
 * routine, on the beat, each mirrored from the next, the way a floor of friends does. Worked out from
 * where the beat is, so it lands on it however the frames fall; the same numbers move the 3D ones
 * (dumpling3d.ts) and the drawn ones (Dumpling.tsx).
 */

/** How a 团子 stands at one moment: lengths in its own heights, turns in radians, arms 0 (down) to 1 (up). */
export type Pose = {
  x: number;
  y: number;
  /** wide by this much (and lower by it): landing, or about to go */
  squash: number;
  /** leaning to a side, nodding, turning round */
  lean: number;
  nod: number;
  turn: number;
  left: number;
  right: number;
  /** the mouth, 0 a smile to 1 wide open */
  open: number;
};

export const REST: Pose = { x: 0, y: 0, squash: 0, lean: 0, nod: 0, turn: 0, left: 0.08, right: 0.08, open: 0 };

const frac = (b: number) => b - Math.floor(b);
/** up and down once a beat, down on it */
const hop = (b: number) => {
  const f = frac(b);
  return 4 * f * (1 - f);
};
/** the give as it lands, and a little before it goes again */
const land = (b: number) => {
  const f = frac(b);
  return Math.exp(-f * 9) + 0.35 * Math.max(0, (f - 0.86) / 0.14);
};
const sway = (b: number) => Math.sin(Math.PI * b);
const ease = (k: number) => k * k * (3 - 2 * k);

export type MoveId = "bounce" | "step" | "hands" | "spin" | "twist" | "wave" | "nod" | "pump" | "sway";

/** `b`: beats; `a`: how big (0 to 1.2); `side`: 1 or -1, every other one mirrored; `k`: its place in the row. */
const MOVES: Record<MoveId, (b: number, a: number, side: number, k: number) => Pose> = {
  bounce: (b, a, side) => ({ x: 0, y: 0.17 * a * hop(b), squash: 0.15 * a * land(b), lean: 0.1 * a * side * sway(b), nod: 0.05 * land(b), turn: 0, left: 0.12 + 0.3 * hop(b), right: 0.12 + 0.3 * hop(b), open: 0 }),
  step: (b, a, side) => {
    const s = sway(b) * side;
    return { x: 0.17 * a * s, y: 0.08 * a * hop(b), squash: 0.1 * a * land(b), lean: -0.13 * a * s, nod: 0, turn: 0.24 * a * s, left: s < 0 ? 0.55 : 0.1, right: s > 0 ? 0.55 : 0.1, open: 0 };
  },
  hands: (b, a, side) => {
    const s = Math.sin((Math.PI * b) / 2) * side;
    return { x: 0.06 * a * s, y: 0.1 * a * hop(b), squash: 0.1 * a * land(b), lean: 0.17 * a * s, nod: -0.06, turn: 0, left: 0.95, right: 0.95, open: 0.45 };
  },
  spin: (b, a, side) => {
    // three beats' bounce, and round in the air on the fourth
    const f = b - 4 * Math.floor(b / 4);
    if (f < 3) return MOVES.bounce(b, a, side, 0);
    const u = f - 3;
    return { x: 0, y: 0.46 * a * 4 * u * (1 - u), squash: 0.12 * a * land(b), lean: 0, nod: 0, turn: 2 * Math.PI * side * ease(Math.min(1, u * 1.08)), left: 0.75, right: 0.75, open: 0.7 };
  },
  twist: (b, a, side) => {
    const s = sway(b) * side;
    return { x: 0.05 * a * s, y: 0.05 * a * hop(b * 2), squash: 0.07 * a * land(b * 2), lean: 0.05 * a * s, nod: 0.03, turn: 0.62 * a * s, left: 0.42, right: 0.42, open: 0 };
  },
  // up one after another along the row, as in a stand
  wave: (b, a, _side, k) => {
    const f = (((b - k * 0.5) % 4) + 4) % 4;
    const u = f < 1 ? 4 * f * (1 - f) : 0;
    return { x: 0, y: 0.42 * a * u + 0.05 * a * hop(b), squash: 0.12 * a * (f >= 1 ? land(b) : 0), lean: 0, nod: -0.08 * u, turn: 0, left: 0.1 + 0.9 * u, right: 0.1 + 0.9 * u, open: u };
  },
  nod: (b, a, side) => ({ x: 0, y: 0.05 * a * hop(b), squash: 0.12 * a * land(b), lean: 0.05 * side * sway(b / 2), nod: 0.34 * a * land(b) - 0.06, turn: 0, left: 0.2, right: 0.2, open: 0 }),
  pump: (b, a, side) => {
    const h = hop(b);
    const up = 0.55 + 0.45 * h;
    return { x: 0, y: 0.13 * a * h, squash: 0.13 * a * land(b), lean: -0.08 * a * side, nod: 0, turn: -0.18 * side, left: side > 0 ? 0.12 : up, right: side > 0 ? up : 0.12, open: 0.5 * h };
  },
  // a slow song: arms up, side to side together, a light in the hand
  sway: (b, a, _side, k) => {
    const s = Math.sin((Math.PI * b) / 2 - k * 0.12);
    return { x: 0.07 * a * s, y: 0.02 * hop(b), squash: 0.03 * land(b), lean: 0.15 * a * s, nod: -0.04, turn: 0, left: 0.3, right: 0.92, open: 0.3 + 0.3 * Math.max(0, Math.sin(b * 0.9 + k)) };
  },
};

/** The night's energy picks the routine; each step lasts two bars. */
const EASY: MoveId[] = ["bounce", "step", "nod", "hands"];
const FULL: MoveId[] = ["bounce", "step", "pump", "wave", "twist", "hands", "spin", "nod"];
const HOT: MoveId[] = ["pump", "wave", "spin", "hands", "bounce", "wave"];
export const STEP_BEATS = 8;

export function moveAt(b: number, level: number, slow: boolean): MoveId {
  if (slow) return "sway";
  const list = level >= 0.8 ? HOT : level >= 0.45 ? FULL : EASY;
  return list[Math.floor(Math.max(0, b) / STEP_BEATS) % list.length];
}

/** How one stands on the beat `b` (NaN: no beat; it stands easy). `k`: its place, `n`: how many. */
export function poseAt(b: number, level: number, slow: boolean, k: number): Pose {
  if (!Number.isFinite(b)) return REST;
  return MOVES[moveAt(b, level, slow)](Math.max(0, b), 0.62 + 0.5 * level, k % 2 ? -1 : 1, k);
}

/** A throw off the phone: its owner jumps, `t` ms after (null: down again). */
export const JUMP_MS = 560;
export function jumpAt(t: number): Pose | null {
  if (t < 0 || t >= JUMP_MS) return null;
  const u = t / JUMP_MS;
  const h = 4 * u * (1 - u);
  return { x: 0, y: 0.62 * h, squash: u < 0.12 ? 0.16 * (1 - u / 0.12) : u > 0.93 ? 0.2 : -0.07 * h, lean: 0, nod: -0.12 * h, turn: 0, left: 1, right: 1, open: 1 };
}

/* ------------------------------------------------------------------ what each wears */

export type Prop = "crown" | "phones" | "shades" | "hat" | "bow" | "cat" | "bunny" | "cap" | "sprout" | "star" | "santa";
export const PROPS: readonly Prop[] = ["phones", "shades", "bow", "cat", "bunny", "cap", "sprout", "star", "hat"];

/** Whether it's Christmas: red hats for a few of them (Dec 1 to 26). */
export const isXmas = (d: Date) => d.getMonth() === 11 && d.getDate() <= 26;

/**
 * What each of them wears: the host a crown; the others their own thing, the same all night (picked by
 * who they are), two alike only once every one is worn. At Christmas every other one gets the red hat.
 */
export function propsOf(ids: string[], host: string | undefined, xmas: boolean): Map<string, Prop> {
  const out = new Map<string, Prop>();
  const used = new Set<Prop>();
  ids.forEach((id, i) => {
    if (id === host) return void out.set(id, "crown");
    if (xmas && i % 2 === 1) return void out.set(id, "santa");
    let h = 5;
    for (const c of id) h = (h * 33 + c.charCodeAt(0)) >>> 0;
    if (used.size >= PROPS.length) used.clear();
    let p = PROPS[h % PROPS.length];
    for (let j = 1; used.has(p); j++) p = PROPS[(h + j) % PROPS.length];
    used.add(p);
    out.set(id, p);
  });
  return out;
}
