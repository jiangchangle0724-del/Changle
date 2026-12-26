/**
 * 憋住别笑's judge, as numbers: what the face model says of a face, against that same face held straight a moment
 * ago, comes out as how much of a laugh it is (0 to 1), and fills or drains a meter. Kept apart from the camera so
 * tests can drive it (tests/crack.test.ts).
 */

/** One look at one face. Positions are in the picture's widths and heights, as the players see it (mirrored). */
export type Face = {
  /** both corners of the mouth up, as the model scores it: 0 to 1 */
  smile: number;
  /** the jaw dropped: 0 to 1 */
  jaw: number;
  /** the mouth's width over the face's own (in 3D, so that turning the head doesn't change it much) */
  wide: number;
  /** degrees turned away from the camera, sideways or up and down */
  turned: number;
  /** how much the lips stand out from the skin round them; a hand over the mouth has less */
  lips: number;
  /** the skin round the mouth, against the forehead: red, green, blue at each of a few points (empty: not looked at) */
  skin: number[];
  x: number;
  y: number;
  /** the face's height in the picture */
  size: number;
};
export type Base = { smile: number; jaw: number; wide: number; lips: number; turned: number; skin: number[] };

/** How long a laugh has to last (ms), and how much of one counts as one. */
export const LAUGH_MS = 300;
export const LAUGH = 0.52;
/** less than this is a face at rest: the meter goes down */
const QUIET = 0.16;
/** hiding: this long is only a warning */
export const HIDE_MS = 2000;
const FAR = 38;
const SMOOTH_S = 0.09;
const clamp = (x: number) => Math.max(0, Math.min(1, x));
const median = (a: number[]) => [...a].sort((x, y) => x - y)[a.length >> 1];

/** Laughing already: no face at rest looks like this. (A mouth that turns up by nature is closed, and reads 0.6 at most.) */
export const grinning = (f: Face): boolean => f.smile > 0.8 || (f.smile > 0.62 && f.jaw > 0.12);

/** Three seconds of not laughing. Null until it has seen the face well enough. */
export function calibration() {
  const seen: Face[] = [];
  return {
    feed(f: Face | null) {
      if (f && f.turned < FAR) seen.push(f);
    },
    get seen() {
      return seen.length;
    },
    base(): Base | null {
      if (seen.length < 8) return null;
      const of = (k: Exclude<keyof Base, "skin">) => median(seen.map((f) => f[k]));
      const lit = seen.filter((f) => f.skin.length);
      // (a grin through the three seconds isn't somebody's resting face)
      return { smile: Math.min(0.75, of("smile")), jaw: Math.min(0.3, of("jaw")), wide: of("wide"), lips: of("lips"), turned: of("turned"), skin: lit[0]?.skin.map((_, i) => median(lit.map((f) => f.skin[i]))) ?? [] };
    },
  };
}

/**
 * How much of a laugh this is. The model takes an open, talking mouth for half a smile, so an open mouth only
 * counts as far as it is also wider than this face's own; and a mouth whose corners turn up by nature starts from there.
 */
export function laughOf(f: Face, b: Base): number {
  const up = clamp((f.smile - b.smile - 0.08) / Math.max(0.35, 0.92 - b.smile));
  const wide = clamp((f.wide / b.wide - 1.05) / 0.16);
  const open = clamp((f.jaw - b.jaw - 0.08) / 0.18);
  const born = b.smile > 0.4 ? wide * (b.smile - 0.4) * 1.6 : 0;
  return clamp(up * (1 - 0.8 * open * (1 - wide)) + born);
}

/**
 * A hand over the mouth: the skin round it isn't the same colour any more. (The model draws a mouth on the hand and
 * goes on.) Whoever it is wrong about hears a warning first, and the table has the last word: `Crack.sure`.
 */
export function covered(f: Face, b: Base): boolean {
  if (!f.skin.length || f.skin.length !== b.skin.length) return false;
  const off: number[] = [];
  for (let i = 0; i < f.skin.length; i += 3) off.push((Math.abs(f.skin[i] - b.skin[i]) + Math.abs(f.skin[i + 1] - b.skin[i + 1]) + Math.abs(f.skin[i + 2] - b.skin[i + 2])) / 3);
  const much = median(off);
  return much > 0.12 || (much > 0.05 && f.lips < b.lips * 0.8);
}
/** (grin: still laughing while the phone learns their face at rest, sitting.ts) */
export type Hiding = "gone" | "turned" | "covered" | "grin" | null;
export const hiding = (f: Face | null, b: Base): Hiding => (!f ? "gone" : Math.abs(f.turned - b.turned) > FAR || f.turned > 52 ? "turned" : covered(f, b) ? "covered" : null);

export type Crack = { why: "laugh" | "hide"; /** nobody could argue: no need to look again */ sure: boolean };

/** One person's meter. Feed it every look (null: no face where theirs was) with the time (ms). */
export function laughJudge(base: Base) {
  let ema = 0;
  let last = 0;
  let level = 0;
  let hidAt = 0;
  let clear = 0;
  let hid: Hiding = null;
  return {
    feed(f: Face | null, t: number): Crack | null {
      const dt = last ? Math.min(0.2, Math.max(0, (t - last) / 1000)) : 0;
      last = t;
      hid = hiding(f, base);
      if (hid) {
        hidAt ||= t;
        clear = 0;
        // (what it reads off half a face is worth nothing)
        ema *= Math.exp(-dt / SMOOTH_S);
        if (t - hidAt > HIDE_MS) level += 0.4 * dt;
      } else {
        hidAt = 0;
        ema += (laughOf(f!, base) - ema) * (1 - Math.exp(-dt / SMOOTH_S));
        if (ema >= LAUGH) {
          level += dt / (LAUGH_MS / 1000);
          clear += dt;
        } else {
          clear = 0;
          level += ema > QUIET ? (ema - QUIET) * 1.3 * dt : -0.13 * dt;
        }
      }
      level = clamp(level);
      if (level < 1) return null;
      return { why: hid ? "hide" : "laugh", sure: !hid && clear >= 0.15 };
    },
    /** the table said it wasn't one */
    pardon() {
      level = 0.25;
      ema = 0;
      clear = 0;
      hidAt = 0;
    },
    get level() {
      return level;
    },
    get laugh() {
      return ema;
    },
    /** hiding from the camera, and for how long */
    get hiding() {
      return hid;
    },
    get hidFor() {
      return hidAt ? last - hidAt : 0;
    },
  };
}

/** Which face belongs to whom: everyone keeps the one nearest to where theirs was. Null where nobody is near. */
export function seated(faces: Face[], spots: { x: number; y: number }[]): (Face | null)[] {
  const out: (Face | null)[] = spots.map(() => null);
  const pairs = faces.flatMap((f, i) => spots.map((s, k) => ({ i, k, d: Math.hypot(f.x - s.x, (f.y - s.y) * 0.8) / Math.max(0.12, f.size) })));
  const used = new Set<number>();
  for (const p of pairs.sort((a, b) => a.d - b.d)) {
    if (p.d > 1.1 || out[p.k] || used.has(p.i)) continue;
    out[p.k] = faces[p.i];
    used.add(p.i);
  }
  return out;
}

/** Whoever is sitting for it, from left to right: the `n` biggest faces (the ones behind are the audience). Null when there are fewer. */
export function sitters(faces: Face[], n: number): Face[] | null {
  if (faces.length < n) return null;
  return [...faces].sort((a, b) => b.size - a.size).slice(0, n).sort((a, b) => a.x - b.x);
}
