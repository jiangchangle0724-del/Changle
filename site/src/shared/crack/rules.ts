/**
 * 憋住别笑 · Don't Crack: what a match is made of, the same for the phone on the table, the rooms server and the tests.
 */

/* ---------------------------------------------------------------- one phone: 守擂 and 一对全场 */

/** A duel, how long each thing for the audience to do stays up, and the extra time of staring at each other. */
export const DUEL_MS = 45_000;
export const DARE_MS = 15_000;
export const EXTRA_MS = 15_000;
/** Three wins in a row make a 石头脸. */
export const STONE = 3;
/** A night of duels ends here even if nobody turns to stone. */
export const MOST_DUELS = 8;

/** Who sits next, who holds the chair and for how many wins. */
export type Chair = { queue: string[]; holder: string | null; streak: number };
export const seatTwo = (c: Chair): [string, string] => (c.holder ? [c.holder, c.queue[0]] : [c.queue[0], c.queue[1]]);

/** After a duel: the winner keeps the chair, the loser goes to the back. A draw (null) keeps the holder, and counts for nobody. */
export function afterDuel(c: Chair, winner: string | null): Chair {
  const [a, b] = seatTwo(c);
  const rest = c.queue.filter((p) => p !== a && p !== b);
  if (winner) return { holder: winner, streak: winner === c.holder ? c.streak + 1 : 1, queue: [...rest, winner === a ? b : a] };
  if (c.holder) return { ...c, queue: [...rest, b] };
  return { holder: null, streak: 0, queue: [...rest, a, b] };
}

/** 一对全场: everyone else, one after another, and round again when there are few of them. */
export function callers(all: string[], sitter: string): string[] {
  const rest = all.filter((p) => p !== sitter);
  const out: string[] = [];
  while (rest.length && out.length < Math.max(rest.length, 4)) out.push(...rest);
  return out;
}

/* ---------------------------------------------------------------- a phone each */

export const ROUNDS = 3;
/** The face at rest is looked at while this counts down. */
export const LEAD_MS = 4500;
/** A line stays up this long, and a round has at most so many: whoever hasn't laughed by then has held out. */
export const LINE_MS = 12_000;
export const LINES = 10;
export const LONGEST = LINE_MS * LINES;
/** How long a phone that went away has to come back, and how long the table has to make up its mind. */
export const AWAY_MS = 5000;
export const VOTE_MS = 12_000;
/** How many lines there are to draw from, in either language (data/crack.ts, JOKES). */
export const DECK = 40;

/** Somebody laughed (or hid, or left), so many ms into the round, at its nth line. */
export type Fall = { pid: string; at: number; line: number };
export type RoundLog = { in: string[]; fell: Fall[]; ms: number; lines: number[]; winners: string[] };

export function order(inRound: string[], fell: Fall[]): string[] {
  const at = new Map(fell.map((f) => [f.pid, f.at]));
  return [...inRound].sort((a, b) => (at.get(b) ?? Infinity) - (at.get(a) ?? Infinity));
}

export type Awards = { coolest: { pid: string; ms: number } | null; quickest: { pid: string; ms: number } | null; /** the line (its place in the deck) more than one of them went at */ funniest: { line: number; n: number } | null };

export function awards(rounds: RoundLog[]): Awards {
  const held = new Map<string, number>();
  const got = new Map<number, number>();
  let quickest: Awards["quickest"] = null;
  for (const r of rounds) {
    const at = new Map(r.fell.map((f) => [f.pid, f.at]));
    for (const p of r.in) held.set(p, (held.get(p) ?? 0) + (at.get(p) ?? r.ms));
    for (const f of r.fell) {
      if (!quickest || f.at < quickest.ms) quickest = { pid: f.pid, ms: f.at };
      const line = r.lines[f.line];
      if (line !== undefined) got.set(line, (got.get(line) ?? 0) + 1);
    }
  }
  let coolest: Awards["coolest"] = null;
  for (const [pid, ms] of held) if (!coolest || ms > coolest.ms) coolest = { pid, ms };
  let funniest: Awards["funniest"] = null;
  for (const [line, n] of got) if (!funniest || n > funniest.n) funniest = { line, n };
  return { coolest, quickest, funniest };
}
