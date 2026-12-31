/**
 * 趁热打铁 · Strike While Hot at a table: what the rooms server and the phones agree on. Who stands where, which way of
 * playing, what everybody did, who did best. The table itself (beads, pucks, the Nian) is party/strike/sim.ts: every phone
 * runs it, and the server never does. It gives out the seed and the moment it starts, and hears from one phone how it ended.
 */

export type StrikeMode = "duel" | "mill" | "lamp" | "nian" | "five";
/** In the order of sim.ts's numbers (DUEL to FIVE). */
export const MODES: StrikeMode[] = ["duel", "mill", "lamp", "nian", "five"];
/** Both ends play together, against the Nian or the clock. */
export const TOGETHER: Record<StrikeMode, boolean> = { duel: false, mill: false, lamp: false, nian: true, five: true };
export type StrikeSide = "gold" | "jade";
export const SIDES: StrikeSide[] = ["gold", "jade"];
/** People at one end, at most. */
export const END_MAX = 8;
/** Seconds between the start and the moment anyone may fire: the count. */
export const LEAD = 3.9;
/** How many goals win a duel, with so many at each end (sim.ts, `sizes`). */
export const winsAt = (n: number) => (n < 2 ? 3 : n < 3 ? 4 : n < 5 ? 5 : 7);

/** What one person did in a match: shots fired, how many of them white-hot, how many hit something, goals, saves, lanterns lit. */
export type Deeds = { shots: number; hot: number; hits: number; goals: number; saves: number; lit: number };
export type Best = keyof Deeds;
/** `over`: 0 gold won, 1 jade, 2 the Nian is gone, 3 it has eaten all three flames, 4 the time is up; `rounds`: rings finished. */
export type Outcome = { over: number; score: [number, number]; rounds: number; secs: number; deeds: Deeds[] };

/** Did those at this end win (when both play together: did they all)? */
export function wonBy(o: Pick<Outcome, "over" | "rounds">, side: StrikeSide): boolean {
  if (o.over < 2) return SIDES[o.over] === side;
  return o.over === 2 || (o.over === 4 && o.rounds > 0);
}

/** Who did best at what, by their place at the table: only what somebody really did, four lines at most. `hot` is a percentage. */
export function bestOf(mode: StrikeMode, deeds: Deeds[]): { k: Best; i: number; v: number }[] {
  const rows: { k: Best; i: number; v: number }[] = [];
  const top = (k: Best, of: (d: Deeds) => number) => {
    let i = -1;
    let v = 0;
    deeds.forEach((d, j) => {
      const x = of(d);
      if (x > v) {
        v = x;
        i = j;
      }
    });
    if (i >= 0) rows.push({ k, i, v });
  };
  if (mode === "lamp") top("lit", (d) => d.lit);
  else if (mode === "duel" || mode === "mill") {
    top("goals", (d) => d.goals);
    top("saves", (d) => d.saves);
  } else top("hits", (d) => d.hits);
  top("hot", (d) => (d.shots > 12 ? Math.round((d.hot / d.shots) * 100) : 0));
  top("shots", (d) => d.shots);
  return rows.slice(0, 4);
}

/** The places at one end in the order they fill up: the middle first, then to either side. */
export function middleOut(n: number): number[] {
  const mid = n >> 1;
  return Array.from({ length: n }, (_, i) => mid + (i & 1 ? -1 : 1) * Math.ceil(i / 2)).map((j) => Math.min(n - 1, Math.max(0, j)));
}
/** Who stands at which of the 2n places (gold first): people towards the middle in the order given, the house (null) for the rest. */
export function lineup(gold: string[], jade: string[], n: number): (string | null)[] {
  const end = (ids: string[]) => {
    const at = middleOut(n).slice(0, ids.length).sort((a, b) => a - b);
    const out: (string | null)[] = new Array<string | null>(n).fill(null);
    ids.slice(0, n).forEach((id, i) => (out[at[i]] = id));
    return out;
  };
  return [...end(gold), ...end(jade)];
}
