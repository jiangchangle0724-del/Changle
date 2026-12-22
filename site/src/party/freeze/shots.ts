/** 木头人蹦迪 · what the end is made from: the night's holds, and who fell how often. Nothing of the page in here, so the tests can read it. */

/** One hold, as it ended: the picture, who fell, and the pose. */
export type Shot = { round: number; picture: HTMLCanvasElement; moved: string[]; pose: number };
export type Fallen = { name: string; falls: number; outAt?: number };

/** The four that tell the night: the first, the last, and the two with the most of them on the floor between. */
export function bestShots(shots: Shot[], n = 4): Shot[] {
  if (shots.length <= n) return shots;
  const middle = shots
    .slice(1, -1)
    .sort((a, b) => b.moved.length - a.moved.length || a.round - b.round)
    .slice(0, n - 2);
  return [shots[0], ...middle.sort((a, b) => a.round - b.round), shots[shots.length - 1]];
}

/** Who kept stillest, and who couldn't: nobody if there's nothing to tell them apart. */
export function holdAwards(people: Fallen[], mode: "out" | "drink", winner: string | null) {
  const most = Math.max(0, ...people.map((p) => p.falls));
  const least = Math.min(...people.map((p) => p.falls));
  if (mode === "out") {
    const first = Math.min(...people.map((p) => p.outAt ?? Infinity));
    return { stillest: winner ? [winner] : [], fidgets: Number.isFinite(first) ? people.filter((p) => p.outAt === first).map((p) => p.name) : [], round: first };
  }
  return { stillest: most > least ? people.filter((p) => p.falls === least).map((p) => p.name) : [], fidgets: most > 0 && most > least ? people.filter((p) => p.falls === most).map((p) => p.name) : [], times: most };
}
