import type { Pack } from "../data/punchline";
import type { T } from "../i18n";

/**
 * Punchline numbers shared by the server's rules and the show on the screens: how long each
 * beat of the presentation lasts (so every phone and the TV land on the same moment) and how
 * votes turn into points.
 */

/** How a table plays it. Everything has a good default (HOW); on one phone it is this phone's, at an online table the host's. */
export type How = {
  /** 开口说: nobody writes, two at a time say it out loud */
  say: boolean;
  /** what the prompts are about; none picked: all of them */
  packs: Pack[];
  /** some are about somebody at the table */
  named: boolean;
  rounds: 2 | 3;
  /** what an answer says in the other language stands under it (missing: a table from before there was a choice, and it does) */
  gloss?: boolean;
};
export const HOW: How = { say: false, packs: [], named: true, rounds: 3, gloss: true };

/** At most this many people write; anyone else at the table is the audience and votes. */
export const MAX_WRITERS = 8;
export const ROUNDS = 3;

/**
 * Who writes a game, in seat order: everyone, up to eight. Past eight, playing again gives the pen
 * first to whoever only watched the last game (`last` is who wrote it), then to those who have
 * written the fewest games (`written`), then by seat; the rest watch and vote. With at most 15 at a
 * table, everyone who watched writes the next game.
 */
export function nextWriters(ids: string[], last: string[] | null, written: Record<string, number>): string[] {
  if (ids.length <= MAX_WRITERS || !last) return ids.slice(0, MAX_WRITERS);
  const wrote = new Set(last);
  const seat = new Map(ids.map((id, i) => [id, i]));
  const pick = new Set(
    ids
      .slice()
      .sort((a, b) => Number(wrote.has(a)) - Number(wrote.has(b)) || (written[a] ?? 0) - (written[b] ?? 0) || seat.get(a)! - seat.get(b)!)
      .slice(0, MAX_WRITERS),
  );
  return ids.filter((id) => pick.has(id));
}

/** Games written so far, counting a new game's writers. */
export function countWriters(written: Record<string, number>, writers: string[]): Record<string, number> {
  const next = { ...written };
  for (const id of writers) next[id] = (next[id] ?? 0) + 1;
  return next;
}

export const WRITE_MS = 90_000;
export const FINAL_WRITE_MS = 75_000;
export const VOTE_MS = 20_000;
export const FINAL_VOTE_MS = 40_000;
export const RESULT_MS = 11_500;
export const FINAL_RESULT_MS = 15_000;
export const SCORES_MS = 9_000;
/** The final round: how many answers each voter may pick. */
export const FINAL_VOTES = 3;
/** The die deals this many stock answers to choose from. */
export const IDEAS = 3;
/** How many of a round's prompts are about somebody at the table: about one in three, always at least one. */
export const namedOf = (prompts: number) => Math.max(1, Math.round(prompts / 3));

const wide = (text: string) => (text.match(/[\u3000-\u9fff\uff00-\uffef]/g) ?? []).length;
/** How long a line takes to say out loud: the host reads everything (show/voice.ts), and so does the room. */
export function readMs(text: string) {
  const zh = wide(text);
  return Math.min(6500, Math.max(700, zh * 185 + (text.length - zh) * 62));
}

/** The prompt lands and is read out, before anybody answers. */
export const askMs = (prompt: T) => 700 + Math.max(readMs(prompt.zh), readMs(prompt.en));
/** 开口说: how long someone has to come up with it. Only the buzzer goes when it's over. */
export const SAY_MS = 15_000;
/** ...and after how long the show goes on without them (online: a phone put down, a line dropped). */
export const SAY_LIMIT_MS = 40_000;
/** ...and how long the round's name stands there first: there is no writing for it to stand in front of. */
export const SAY_TITLE_MS = 3600;

/**
 * The presentation before a vote, in ms after it starts: the prompt lands and is read, then each
 * answer in turn, and a breath before the vote. Worked out from the words alone, so the rooms server,
 * the TV and every phone get the same beats.
 */
export function presentBeats(prompt: T, answers: string[], final: boolean) {
  const answersAt: number[] = [];
  let at = askMs(prompt);
  for (const a of answers) {
    answersAt.push(at);
    at += (final ? 450 : 750) + readMs(a);
  }
  return { answersAt, end: at + (final ? 700 : 500) };
}
/** How long all of that takes: the vote opens then. */
export const presentMs = (prompt: T, answers: string[], final: boolean) => presentBeats(prompt, answers, final).end;

/**
 * The result, beat by beat (ms after it starts): the drums, the votes one by one (each pushes the line
 * between the two), what it comes to, who wrote them, the points. The loser's stamp waits for all of it.
 */
export const RESULT_BEATS = { roll: 0, votes: 1100, voteGap: 300, votesMax: 2100, decide: 3500, names: 4300, points: 5000, stamp: 7200 };

/** On one phone the whole table has just counted the hands: straight to who wrote them. */
export const HANDS_BEATS = { decide: 900, names: 1700, points: 2400, stamp: 4700 };

/** When vote number `i` of `n` lands. */
export const voteAt = (i: number, n: number) => RESULT_BEATS.votes + i * Math.min(RESULT_BEATS.voteGap, RESULT_BEATS.votesMax / Math.max(1, n));

/** One of the two left it blank: the prompt, the only answer, and it wins without a vote (no presentation came before it). */
export function forfeitBeats(prompt: T, answer: string) {
  const { answersAt, end } = presentBeats(prompt, [answer], false);
  return { answerAt: answersAt[0], names: end, points: end + 700, stamp: end + 2600, end: end + 5200 };
}

/** The ending: the drums, who takes the golden mic, the night's best line (what was asked, long enough to be read out, then the line), what everyone goes home with. */
export const END_BEATS = { mic: 500, winner: 1900, best: 5200, line: 7600, titles: 10_400, stamp: 13_400 };

/** The final's result: the hands go up together, the answers line up by them, then the names. */
export const FINAL_BEATS = { votes: 1000, gap: 230, sort: 700, names: 1500 };
export const finalSortAt = (most: number) => FINAL_BEATS.votes + most * FINAL_BEATS.gap + FINAL_BEATS.sort;

/**
 * Points for one head-to-head: a share of 1000 by votes, 100 for winning it, 250 more for
 * taking every vote; doubled in round two. A safety quip earns half.
 */
export function headToHeadPoints(counts: number[], round: number, safety: boolean[]) {
  const mult = round;
  const total = counts.reduce((a, b) => a + b, 0);
  const top = Math.max(...counts);
  const winner = total > 0 && counts.filter((c) => c === top).length === 1 ? counts.indexOf(top) : -1;
  const sweep = winner >= 0 && total >= 2 && counts.every((c, i) => i === winner || c === 0) ? winner : -1;
  const points = counts.map((c, i) => {
    let p = total ? Math.round((1000 * c) / total) : 0;
    if (i === winner) p += 100;
    if (i === sweep) p += 250;
    p *= mult;
    if (safety[i]) p = Math.round(p / 20) * 10;
    return p;
  });
  return { points, winner, sweep };
}

/** The last round: a share of 4000 by votes. */
export function finalPoints(counts: number[], safety: boolean[]) {
  const total = counts.reduce((a, b) => a + b, 0);
  return counts.map((c, i) => {
    const p = total ? Math.round((4000 * c) / total) : 0;
    return safety[i] ? Math.round(p / 20) * 10 : p;
  });
}

/* ------------------------------------------------------------------ the night, looked back on */

/** One prompt as it was played, kept to the end of the game. */
export type Played = {
  round: number;
  final: boolean;
  prompt: T;
  authors: string[];
  answers: string[];
  safety: boolean[];
  counts: number[];
  /** how many could vote on it */
  voters: number;
  forfeit: boolean;
  /** said out loud, and written down nowhere */
  said?: boolean;
};

/** A line worth keeping: what was asked, what they said, and how it went down. */
export type BestLine = { round: number; final: boolean; prompt: T; text: string; by: string; votes: number; of: number; sweep: boolean; /** nobody wrote it down (no text): the table remembers how it went */ said?: boolean; /** what it says in the other language */ gloss?: string };

/**
 * The night's best lines, best first: the biggest share of its votes, a clean sweep over anything, more
 * hands over fewer. One from each writer before anybody's second; never a stock answer.
 */
export function bestLines(log: Played[], n = 3): BestLine[] {
  const all = log.flatMap((m) =>
    m.answers.map((text, i): BestLine => ({
      round: m.round,
      final: m.final,
      prompt: m.prompt,
      text: m.safety[i] || m.forfeit || m.said ? "" : text,
      ...(m.said && !m.safety[i] ? { said: true } : {}),
      by: m.authors[i],
      votes: m.counts[i],
      of: m.voters,
      sweep: !m.final && m.counts[i] >= 2 && m.counts.every((c, j) => j === i || c === 0),
    })),
  );
  const worth = (l: BestLine) => (l.of ? l.votes / l.of : 0) + (l.sweep ? 0.35 : 0) + Math.min(l.votes, 12) * 0.03;
  const good = all.filter((l) => (l.text || l.said) && l.votes > 0).sort((a, b) => worth(b) - worth(a));
  const picked: BestLine[] = [];
  for (const l of good) if (picked.length < n && !picked.some((p) => p.by === l.by)) picked.push(l);
  for (const l of good) if (picked.length < n && !picked.includes(l)) picked.push(l);
  return picked.sort((a, b) => worth(b) - worth(a));
}

/** What each writer goes home with (the words are in data/punchline.ts). */
export type TitleId = "king" | "sweep" | "crowd" | "short" | "crickets" | "stock" | "brief" | "novel" | "even" | "support" | Filler;
/** For whoever nothing in particular happened to: something kind, and no two people the same. */
const FILLERS = ["steady", "vibes", "watch", "deadpan", "horse"] as const;
type Filler = (typeof FILLERS)[number];

/** A title for everyone who wrote, no two alike while there are enough to go round. */
export function titlesOf(log: Played[], players: string[], scores: Record<string, number>): Record<string, TitleId> {
  const zero = () => Object.fromEntries(players.map((p) => [p, 0])) as Record<string, number>;
  const votes = zero(), sweeps = zero(), silent = zero(), stock = zero(), letters = zero(), lines = zero(), ties = zero(), close = zero();
  for (const m of log) {
    const total = m.counts.reduce((a, b) => a + b, 0);
    m.authors.forEach((pid, i) => {
      if (!(pid in votes) || (!m.answers[i] && !m.said)) return;
      const c = m.counts[i];
      const other = Math.max(0, ...m.counts.filter((_, j) => j !== i));
      votes[pid] += c;
      if (m.safety[i]) stock[pid] += 1;
      else if (!m.said) {
        lines[pid] += 1;
        letters[pid] += wide(m.answers[i]) + (m.answers[i].length - wide(m.answers[i])) / 2.4;
      }
      if (m.forfeit || !total) return;
      if (c === 0) silent[pid] += 1;
      if (!m.final && c >= 2 && other === 0) sweeps[pid] += 1;
      if (!m.final && c === other) ties[pid] += 1;
      if (!m.final && c + 1 === other) close[pid] += 1;
    });
  }
  const long = Object.fromEntries(players.map((p) => [p, lines[p] ? letters[p] / lines[p] : 0]));
  const out: Record<string, TitleId> = {};
  const rank = (by: Record<string, number>, low = false, among = players) => among.filter((p) => !out[p]).sort((a, b) => (low ? by[a] - by[b] : by[b] - by[a]));
  const give = (id: TitleId, by: Record<string, number>, least: number, low = false, among = players) => {
    const [first, second] = rank(by, low, among);
    // (only to someone who stands out: a title two people have earned alike says nothing)
    if (first && by[first] >= least && (second === undefined || by[first] !== by[second])) out[first] = id;
  };
  const [top] = rank(scores);
  if (top && (scores[top] ?? 0) > 0) out[top] = "king";
  give("sweep", sweeps, 1);
  give("crickets", silent, 2);
  give("stock", stock, 2);
  give("short", close, 1);
  give("even", ties, 1);
  give("crowd", votes, 2);
  give("novel", long, 12);
  give("brief", long, 0.1, true, players.filter((p) => lines[p]));
  const left = rank(scores, true);
  if (left.length && players.length > 2) out[left[0]] = "support";
  players.filter((p) => !out[p]).forEach((p, i) => (out[p] = FILLERS[i % FILLERS.length]));
  return out;
}
