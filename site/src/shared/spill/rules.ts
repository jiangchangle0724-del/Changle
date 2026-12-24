/**
 * 端稳了 · Don't Spill: what a round is made of, the same for the rooms server, every phone and the tests.
 * The music has two gears. In the slow one a small jolt spills the bowl; in the quick one you may walk
 * briskly and reach out. When it changes is worked out once, at the start of the round, by the table's clock.
 */

/** Holding still while the phone learns its own noise, then the soup is hot. */
export const STEADY_MS = 3000;
export const LEAD_MS = 4200;
/** How long before a change of gear the cue sounds. */
export const CUE_MS = 500;
/** Slowing down takes a moment: the bar comes down over this long. */
export const EASE_MS = 900;
/** From here the bowl fills up, so every round ends. */
export const FILL_FROM = 50_000;
export const FILL_BY = 100_000;
/** Whoever still has soup then has held out. */
export const LONGEST = 150_000;
/** How long a phone that went away has to come back. */
export const AWAY_MS = 5000;

export type Gear = "slow" | "fast";
/** A stretch of one gear, from `at` ms after the music starts until the next one. */
export type Stretch = { at: number; gear: Gear };

/** The whole round's changes of gear: slow first, and never a rhythm to learn. */
export function plan(rand: () => number): Stretch[] {
  const out: Stretch[] = [{ at: 0, gear: "slow" }];
  let at = 7000 + rand() * 6000;
  while (at < LONGEST) {
    const gear: Gear = out[out.length - 1].gear === "slow" ? "fast" : "slow";
    out.push({ at: Math.round(at), gear });
    at += gear === "fast" ? 9000 + rand() * 5000 : 7000 + rand() * 10_000;
  }
  return out;
}

export function gearAt(stretches: Stretch[], ms: number): { gear: Gear; since: number; next: number } {
  let i = 0;
  while (i + 1 < stretches.length && stretches[i + 1].at <= ms) i++;
  return { gear: stretches[i]?.gear ?? "slow", since: ms - (stretches[i]?.at ?? 0), next: stretches[i + 1]?.at ?? Infinity };
}

/** How full the bowl is, 0 as it was served, 1 up to the brim: the bars come down with it. */
export const fullness = (ms: number) => Math.max(0, Math.min(1, (ms - FILL_FROM) / (FILL_BY - FILL_FROM)));

/** One bowl's story in a round: how long it held (ms after the music started), or null while there's soup in it. */
export type Fall = { pid: string; at: number };

/** Everyone in a round, last one standing first. Those who held out to the end come first of all. */
export function order(inRound: string[], fell: Fall[]): string[] {
  const at = new Map(fell.map((f) => [f.pid, f.at]));
  return [...inRound].sort((a, b) => (at.get(b) ?? Infinity) - (at.get(a) ?? Infinity));
}

export type RoundLog = { in: string[]; fell: Fall[]; ms: number; winners: string[] };
export type Awards = { steadiest: { pid: string; ms: number } | null; quickest: { pid: string; ms: number } | null; duel: { pids: string[]; ms: number } | null };

/** The end of the match: who held longest in all, who spilled soonest, and the longest stand-off between the last two. */
export function awards(rounds: RoundLog[]): Awards {
  const held = new Map<string, number>();
  let quickest: Awards["quickest"] = null;
  let duel: Awards["duel"] = null;
  for (const r of rounds) {
    const at = new Map(r.fell.map((f) => [f.pid, f.at]));
    for (const pid of r.in) held.set(pid, (held.get(pid) ?? 0) + (at.get(pid) ?? r.ms));
    for (const f of r.fell) if (!quickest || f.at < quickest.ms) quickest = { pid: f.pid, ms: f.at };
    const line = order(r.in, r.fell);
    if (line.length >= 2) {
      const from = line.length > 2 ? (at.get(line[2]) ?? r.ms) : 0;
      const ms = (at.get(line[1]) ?? r.ms) - from;
      if (!duel || ms > duel.ms) duel = { pids: line.slice(0, 2), ms };
    }
  }
  let steadiest: Awards["steadiest"] = null;
  for (const [pid, ms] of held) if (!steadiest || ms > steadiest.ms) steadiest = { pid, ms };
  return { steadiest, quickest, duel };
}
