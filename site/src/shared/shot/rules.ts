import { armsApart, SHOT_POSES } from "./poses";

/**
 * 追着镜头跑 · In the Shot (docs/briefs/shot.md). Squads of two to five. The others give everyone in the squad a place
 * in the line and a pose; ten seconds to learn it; then one of the others walks the phone about for twenty, and it
 * takes three pictures when it likes. In the picture: a point. In the pose as well: another. The whole squad in, and
 * all of them right: three more.
 */
export const LEARN_MS = 10_000;
export const SHOOT_MS = 20_000;
export const PICS = 3;
export const [SQUADS_MIN, SQUADS_MAX, SQUAD_MIN, SQUAD_MAX] = [2, 4, 2, 5];
export const PEOPLE_MIN = SQUADS_MIN * SQUAD_MIN;

/** one person's place in the line, left to right as the picture shows them */
export type Spot = { pid: string; pose: number };
/** one picture: who was in it, and who was right; `sure` false: the phone wasn't, and people look */
export type Mark = { seen: boolean; ok: boolean; sure: boolean };
export type Pic = Mark[];
export type Turn = { squad: number; line: Spot[]; pics: Pic[]; score: number };

type Rand = (n: number) => number;
export function shuffled<T>(a: readonly T[], int: Rand): T[] {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) {
    const j = int(i + 1);
    [b[i], b[j]] = [b[j], b[i]];
  }
  return b;
}
/** How many squads these people can make. */
export const squadsFor = (n: number) => ({ min: Math.max(SQUADS_MIN, Math.ceil(n / SQUAD_MAX)), max: Math.min(SQUADS_MAX, Math.floor(n / SQUAD_MIN)) });
export function split(ids: readonly string[], squads: number, int: Rand): string[][] {
  const { min, max } = squadsFor(ids.length);
  const n = Math.max(min, Math.min(max, squads));
  const out: string[][] = Array.from({ length: n }, () => []);
  shuffled(ids, int).forEach((p, i) => out[i % n].push(p));
  return out;
}

/** poses in one line are this far apart, so that neither the phone nor the squad mixes them up */
const APART = 45;
/** A line to start from: anybody anywhere, in poses not seen tonight if there are any left. */
export function randomLine(squad: readonly string[], int: Rand, seen: readonly number[] = []): Spot[] {
  const picked: number[] = [];
  const all = shuffled(
    SHOT_POSES.map((_, i) => i),
    int,
  );
  for (const deck of [all.filter((i) => !seen.includes(i)), all])
    for (const i of deck) if (picked.length < squad.length && !picked.includes(i) && picked.every((k) => armsApart(SHOT_POSES[i], SHOT_POSES[k]) >= APART)) picked.push(i);
  return shuffled(squad, int).map((pid, i) => ({ pid, pose: picked[i] }));
}
/** Somebody a place to the left or the right. */
export function move(line: readonly Spot[], i: number, by: -1 | 1): Spot[] {
  const b = [...line];
  const j = i + by;
  if (!b[i] || !b[j]) return b;
  [b[i], b[j]] = [b[j], b[i]];
  return b;
}

export const all = (p: Pic) => p.length > 0 && p.every((m) => m.seen && m.ok);
export const pointsOf = (p: Pic) => p.reduce((a, m) => a + (m.seen ? (m.ok ? 2 : 1) : 0), 0) + (all(p) ? 3 : 0);
export const mostOf = (squad: number) => (squad * 2 + 3) * PICS;
export const scoreOf = (pics: readonly Pic[]) => pics.reduce((a, p) => a + pointsOf(p), 0);

/**
 * When the phone takes its three: a moment in each third of the time, never the same, and never in the first two
 * seconds. Each waits (up to `PATIENCE`) while the phone is moving too fast for a picture.
 */
export const PATIENCE = 1600;
export function moments(rand: () => number): number[] {
  const third = SHOOT_MS / PICS;
  return Array.from({ length: PICS }, (_, i) => Math.round((i ? i * third + 700 : 2600) + rand() * (third - (i ? 700 : 2600) - (i === PICS - 1 ? PATIENCE + 300 : 900))));
}

export type Standing = { squad: number; points: number; /** of all it could have had */ rate: number };
/** Best first. Squads of different sizes are ranked by how much of what they could get they got. */
export function standings(squads: readonly (readonly string[])[], turns: readonly Turn[]): Standing[] {
  return squads
    .map((_, squad) => {
      const mine = turns.filter((t) => t.squad === squad);
      const points = mine.reduce((a, t) => a + t.score, 0);
      const most = mine.reduce((a, t) => a + mostOf(t.line.length), 0);
      return { squad, points, rate: most ? points / most : 0 };
    })
    .sort((a, b) => b.rate - a.rate || a.squad - b.squad);
}
/** Who pays: everybody level at the bottom, unless that is everybody. */
export function losers(s: readonly Standing[]): number[] {
  const low = s[s.length - 1]?.rate;
  const at = s.filter((x) => x.rate === low);
  return at.length === s.length ? [] : at.map((x) => x.squad);
}
export type Awards = { /** in every picture, and right */ star: { pid: string; n: number } | null; /** most often not in it */ ghost: { pid: string; n: number } | null; /** pictures with the whole squad right */ full: number };
export function awards(turns: readonly Turn[]): Awards {
  const right: Record<string, number> = {};
  const gone: Record<string, number> = {};
  let full = 0;
  for (const t of turns)
    for (const p of t.pics) {
      if (all(p)) full++;
      p.forEach((m, i) => {
        const who = t.line[i].pid;
        if (m.seen && m.ok) right[who] = (right[who] ?? 0) + 1;
        if (!m.seen) gone[who] = (gone[who] ?? 0) + 1;
      });
    }
  const top = (r: Record<string, number>) => Object.entries(r).reduce<{ pid: string; n: number } | null>((a, [pid, n]) => (n > (a?.n ?? 0) ? { pid, n } : a), null);
  return { star: top(right), ghost: top(gone), full };
}
