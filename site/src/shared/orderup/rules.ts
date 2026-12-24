/**
 * 暗号上菜 · Order Up: the rules, the same for one phone in the middle of the table and for the rooms server
 * (engine/games/orderup.ts). Twenty-five covered dishes; only the two 传菜员 (callers) know whose each one is.
 * Pure: everything that happens comes in as an argument, chance too (`rand`, 0 to 1).
 */
import type { Lang } from "../../i18n";

export type Team = "red" | "clear";
/** whose dish is under a lid: a team's, a passer-by's, or 魔鬼椒 */
export type Owner = Team | "plain" | "chili";
export const TEAMS: Team[] = ["red", "clear"];
export const other = (t: Team): Team => (t === "red" ? "clear" : "red");

export const DISHES = 25;
export const FIRST = 9;
export const SECOND = 8;
/** playing together (two or three people): this many rounds to serve the nine */
export const COOP_ROUNDS = 9;
export const CALL_MS = 90_000;
export const PICK_MS = 60_000;
/** the most a caller can say */
export const MOST = 9;

/** One clue and what came of it. `foul`: the other side called it against the rules. */
export type Turn = { team: Team; word: string; n: number; hits: number[]; miss?: number; foul?: number; quiet?: true };

export type Table = {
  lang: Lang;
  coop: boolean;
  words: string[];
  key: Owner[];
  up: boolean[];
  first: Team;
  team: Team;
  phase: "call" | "pick" | "end";
  /** lids this team may still lift for the clue it has */
  left: number;
  turns: Turn[];
  winner: Team | null;
  why: "served" | "chili" | "rounds" | null;
  /** counts every change, so a tap names the table it was made on */
  step: number;
};

function shuffled<X>(list: readonly X[], rand: () => number): X[] {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/* ------------------------------------------------------------------ the words */

const plainOf = (w: string) => w.normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
/** (nearly enough of an English word's root to catch "cooks", "cooking", "cooked" for "cook") */
const root = (w: string) => {
  const s = plainOf(w);
  for (const end of ["ing", "ers", "er", "ed", "es", "s"]) if (s.endsWith(end) && s.length - end.length >= 3) return s.slice(0, -end.length);
  return s;
};

/** Two words too close to be on one table: a character in common, or one inside the other. */
export function tooClose(a: string, b: string, lang: Lang): boolean {
  const x = plainOf(a);
  const y = plainOf(b);
  if (lang === "zh" && [...x].some((c) => y.includes(c))) return true;
  return x.includes(y) || y.includes(x);
}

/** Twenty-five of the list: none too close to another, and none of the last few tables' while there are others. */
export function dealWords(list: readonly string[], recent: readonly string[], lang: Lang, rand: () => number): string[] {
  const fresh = shuffled(list.filter((w) => !recent.includes(w)), rand);
  // (what came up lately goes last, the longest ago first)
  const line = [...fresh, ...recent.filter((w) => list.includes(w))];
  const out: string[] = [];
  for (const w of line) if (out.length < DISHES && !out.some((o) => tooClose(o, w, lang))) out.push(w);
  for (const w of line) if (out.length < DISHES && !out.includes(w)) out.push(w);
  return shuffled(out, rand);
}

export type Trouble = "empty" | "words" | "same" | "inside" | "letter";

/** What is wrong with a clue, as far as a phone can tell, and the covered word it is about. */
export function troubleWith(clue: string, table: Pick<Table, "words" | "up" | "lang">): { what: Trouble; word?: string } | null {
  const said = clue.trim();
  if (!plainOf(said)) return { what: "empty" };
  if (/[\s,，、。.;；/|+&]/.test(said)) return { what: "words" };
  // (a long run of Chinese is a sentence, however it is written)
  if (/\p{Script=Han}/u.test(said) && [...said].length > 6) return { what: "words" };
  const c = plainOf(said);
  for (let i = 0; i < table.words.length; i++) {
    if (table.up[i]) continue;
    const word = table.words[i];
    const w = plainOf(word);
    if (c === w) return { what: "same", word };
    if ([...c].some((x) => /\p{Script=Han}/u.test(x) && w.includes(x))) return { what: "letter", word };
    // (two letters inside a word are chance: "at" is a fair clue beside "hat")
    if (c.includes(w) || (c.length > 2 && w.includes(c)) || root(c) === root(w)) return { what: "inside", word };
  }
  return null;
}

/* ------------------------------------------------------------------ the game */

export function newTable(o: { words: string[]; lang: Lang; coop: boolean; first?: Team; rand: () => number }): Table {
  const first = o.coop ? "red" : (o.first ?? (o.rand() < 0.5 ? "red" : "clear"));
  const pile: Owner[] = Array.from({ length: DISHES }, (_, i) => (i < FIRST ? first : i < FIRST + SECOND ? (o.coop ? "plain" : other(first)) : i < DISHES - 1 ? "plain" : "chili"));
  return { lang: o.lang, coop: o.coop, words: o.words, key: shuffled(pile, o.rand), up: Array(DISHES).fill(false), first, team: first, phase: "call", left: 0, turns: [], winner: null, why: null, step: 0 };
}

/** How many of a team's dishes are still covered. */
export const waiting = (t: Pick<Table, "key" | "up">, team: Team) => t.key.filter((k, i) => k === team && !t.up[i]).length;
export const totalOf = (t: Pick<Table, "first">, team: Team) => (team === t.first ? FIRST : SECOND);
export const roundsLeft = (t: Pick<Table, "turns" | "phase">) => COOP_ROUNDS - t.turns.length + (t.phase === "pick" ? 1 : 0);

function over(t: Table, winner: Team | null, why: Table["why"]) {
  t.phase = "end";
  t.winner = winner;
  t.why = why;
  t.left = 0;
}

/** Somebody has everything on the table? Then that's the game. */
function served(t: Table): boolean {
  for (const team of t.coop ? (["red"] as Team[]) : [t.team, other(t.team)])
    if (waiting(t, team) === 0) {
      over(t, team, "served");
      return true;
    }
  return false;
}

function pass(t: Table) {
  t.left = 0;
  t.phase = "call";
  if (!t.coop) t.team = other(t.team);
  else if (t.turns.length >= COOP_ROUNDS) over(t, null, "rounds");
}

/** The caller's word and number. `word` may be "" when it was said out loud. */
export function call(t: Table, word: string, n: number): boolean {
  if (t.phase !== "call" || !Number.isInteger(n) || n < 1 || n > MOST) return false;
  t.turns.push({ team: t.team, word: word.trim().slice(0, 24), n, hits: [] });
  t.left = n + 1;
  t.phase = "pick";
  t.step++;
  return true;
}

/** A lid comes off. */
export function lift(t: Table, i: number): Owner | null {
  if (t.phase !== "pick" || !Number.isInteger(i) || i < 0 || i >= DISHES || t.up[i]) return null;
  const turn = t.turns[t.turns.length - 1];
  const what = t.key[i];
  t.up[i] = true;
  t.step++;
  if (what === t.team) {
    turn.hits.push(i);
    t.left--;
    if (!served(t) && t.left <= 0) pass(t);
    return what;
  }
  turn.miss = i;
  if (what === "chili") over(t, t.coop ? null : other(t.team), "chili");
  else if (!served(t)) pass(t);
  return what;
}

/** "That'll do": once at least one lid has been lifted for this clue. */
export function stop(t: Table): boolean {
  if (t.phase !== "pick" || !t.turns[t.turns.length - 1].hits.length) return false;
  t.step++;
  pass(t);
  return true;
}

/** The time is up: nothing said, or nobody made up their mind. The turn goes over. */
export function timeUp(t: Table): boolean {
  if (t.phase === "end") return false;
  // (a caller who said nothing has used a turn too: together, it's one of the nine)
  if (t.phase === "call") t.turns.push({ team: t.team, word: "", n: 0, hits: [], quiet: true });
  t.step++;
  pass(t);
  return true;
}

/** Against the rules: the turn goes over, and one of the other side's dishes is served for them. */
export function foul(t: Table, rand: () => number): number | null {
  if (t.phase !== "pick" || t.coop) return null;
  const theirs = t.key.flatMap((k, i) => (k === other(t.team) && !t.up[i] ? [i] : []));
  const i = theirs[Math.floor(rand() * theirs.length)];
  t.up[i] = true;
  t.turns[t.turns.length - 1].foul = i;
  t.step++;
  if (!served(t)) pass(t);
  return i;
}

/** 最神暗号: the clue that brought out the most, the first of them when it's a tie. */
export function bestCall(turns: readonly Turn[]): Turn | null {
  let best: Turn | null = null;
  for (const c of turns) if (c.foul === undefined && c.hits.length > (best?.hits.length ?? 0)) best = c;
  return best;
}

/** People into two teams, as even as they come; the bigger one is the red. `order` is a shuffle of them. */
export function split(order: readonly string[]): Record<Team, string[]> {
  return { red: order.filter((_, i) => i % 2 === 0), clear: order.filter((_, i) => i % 2 === 1) };
}
