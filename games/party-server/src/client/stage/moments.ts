// Which four moments of a move its little pictures show: one from every two counts, where the hands have stopped, and as
// different from each other as they come. Counts 1, 3, 5 and 7 always, as it was, showed "clap" as four pairs of open hands.
import { poseOf } from "../coach/moves";
import { BASE, type Pose } from "../coach/pose";

/** a pose as a row of lengths (m): where the hands are, the feet, how low, which way the body and the head look */
const row = (o: Pose): number[] => [
  ...o.hR,
  ...o.hL,
  ...[o.fR, o.fL].flatMap((f) => [f.x * 0.7, f.z * 0.7, f.lift * 1.1]),
  o.py * 1.5,
  0.45 * Math.sin(o.turn + o.yaw + o.cYaw * 0.6),
  0.45 * Math.cos(o.turn + o.yaw + o.cYaw * 0.6),
  0.2 * o.hYaw,
  0.4 * (o.roll + o.cRoll),
  0.4 * (o.pitch + o.cPitch),
];
const apart = (a: readonly number[], b: readonly number[]) => Math.sqrt(a.reduce((n, v, i) => n + (v - b[i]!) ** 2, 0));
/** standing there, arms down */
const STILL = row({ ...BASE, hR: [0.23, -0.5, 0.06], hL: [-0.23, -0.5, 0.06] });

const known = new Map<string, readonly number[]>();
const best = new Map<string, number>();

/** Four beats of the 8-count (0 to 7.75), one from each two counts. */
export function momentsOf(id: string): readonly number[] {
  const had = known.get(id);
  if (had) return had;
  const at = (p: number) => row(poseOf({ kind: "move", id }, p, 0));
  const all = Array.from({ length: 32 }, (_, i) => {
    const p = i / 4;
    const is = at(p);
    // (on its way somewhere: a worse picture. On a count: a better one)
    return { p, is, worth: 0.55 * Math.min(0.7, apart(is, STILL)) - 1.6 * apart(at(p - 0.06), at(p + 0.06)) - (p % 1 ? 0.05 : 0) };
  });
  const far = all.map((a) => all.map((b) => Math.min(0.75, apart(a.is, b.is))));
  const score = (k: readonly number[]) => {
    let n = 0;
    for (let i = 0; i < 4; i++) {
      n += all[k[i]!]!.worth;
      // (the one right after it has to look different; the others had better)
      for (let j = i + 1; j < 4; j++) n += (j === i + 1 ? 0.5 : 0.3) * far[k[i]!]![k[j]!]!;
    }
    return n;
  };
  // the best way through the four pairs of counts, each against the one before it
  let ways = all.slice(0, 8).map((m, i) => ({ n: m.worth, k: [i] }));
  for (let from = 8; from < 32; from += 8)
    ways = all.slice(from, from + 8).map((m, i) => {
      const w = ways.reduce((x, y) => (y.n + 0.5 * far[y.k[y.k.length - 1]!]![from + i]! > x.n + 0.5 * far[x.k[x.k.length - 1]!]![from + i]! ? y : x));
      return { n: w.n + 0.5 * far[w.k[w.k.length - 1]!]![from + i]! + m.worth, k: [...w.k, from + i] };
    });
  const pick = ways.reduce((x, y) => (y.n > x.n ? y : x)).k;
  // and then against all of the others, one at a time, until none can be changed for the better
  for (let go = 0, was = -Infinity; go < 6; go++) {
    const now = score(pick);
    if (now <= was + 1e-9) break;
    was = now;
    for (let i = 0; i < 4; i++) {
      let top = -Infinity;
      let to = pick[i]!;
      for (let m = i * 8; m < i * 8 + 8; m++) {
        pick[i] = m;
        const n = score(pick);
        if (n > top) [top, to] = [n, m];
      }
      pick[i] = to;
    }
  }
  const beats = pick.map((i) => all[i]!.p);
  known.set(id, beats);
  best.set(id, all[pick.reduce((x, i) => (all[i]!.worth > all[x]!.worth ? i : x))]!.p);
  return beats;
}

/** The one of them that says it best, for when there's room for one. */
export function momentOf(id: string): number {
  momentsOf(id);
  return best.get(id)!;
}
