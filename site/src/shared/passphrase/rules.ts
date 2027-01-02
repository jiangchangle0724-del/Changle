/**
 * 接头暗号 · Passphrase: the rules, the same for one phone in the middle of the table and for the rooms server
 * (engine/games/passphrase.ts). Twenty-five words, and behind each somebody: an agent of the red team or the blue,
 * a civilian, or the assassin. Only the captains (队长) know who.
 * Pure: everything that happens comes in as an argument, chance too (`rand`, 0 to 1).
 */
import { EXTRAS, MORE_SOUNDS, PASS_WORDS, SAME, type Extra } from "../../data/passphrase";
import { waysOf } from "../../data/pinyin";
import type { Lang } from "../../i18n";

export type Team = "red" | "blue";
export type Owner = Team | "civil" | "killer";
/** the words' language; `mix`: half the cards in each */
export type WordLang = Lang | "mix";
export const TEAMS: Team[] = ["red", "blue"];
export const other = (t: Team): Team => (t === "red" ? "blue" : "red");

export const CARDS = 25;
export const FIRST = 9;
export const SECOND = 8;
export const CALL_MS = 120_000;
export const PICK_MS = 90_000;
/** With no sand-glass on, whoever has to wait may turn one over, and then there is this much left. */
export const GLASS_MS = 60_000;
/** the most a captain can say; then there is 0 (none of ours) and ANY (as many as you like) */
export const MOST = 9;
export const ANY = -1;
/** the numbers in the order the buttons go through them */
export const NUMBERS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, ANY];

export type Trouble = "empty" | "words" | "same" | "inside" | "letter" | "talk" | "sound" | "long";
/** What is the matter with a clue, and the word it is about. `sure`: against the rules, no question; otherwise the other captain decides. */
export type Problem = { what: Trouble; word?: string; sure: boolean };

/**
 * One clue and what came of it. `foul`: against the rules, so the turn went over. `given`: the agent of their own
 * the other side's captain covered for it. `sham`: with one team only, the enemy agent the captain covered after it.
 * `aim`: the cards the captain had in mind, for the end of the game and nobody's eyes before it.
 */
export type Turn = { team: Team; word: string; n: number; hits: number[]; miss?: number; foul?: true; given?: number; sham?: number; quiet?: true; doubt?: Problem; aim?: number[] };

export type Table = {
  lang: WordLang;
  /** one team against nobody: the captain covers an enemy agent after every turn */
  coop: boolean;
  /** 午夜场: the grown-ups' words (the building is a motel then) */
  night?: true;
  words: string[];
  key: Owner[];
  up: boolean[];
  first: Team;
  team: Team;
  /** rule: the other captain says whether the clue is allowed. cover: see `coop` */
  phase: "call" | "rule" | "pick" | "cover" | "end";
  /** guesses this team still has for the clue */
  left: number;
  /** the other side's clue broke the rules: before calling, this team's captain may cover one of their own */
  gift: boolean;
  turns: Turn[];
  winner: Team | null;
  why: "found" | "killer" | null;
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

const HAN = /\p{Script=Han}/u;
export const isZh = (w: string) => HAN.test(w);
const plainOf = (w: string) => w.normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
/** (nearly enough of an English word's root to catch "cooks", "cooking", "cooked" for "cook") */
const root = (s: string) => {
  for (const end of ["ing", "ers", "er", "ed", "es", "s"]) if (s.endsWith(end) && s.length - end.length >= 3) return s.slice(0, -end.length).replace(/(.)\1$/, "$1");
  return s.replace(/(.)\1$/, "$1").replace(/e$/, "");
};
/** the forms no ending gives away, each line one word */
const FORMS = "foot feet|goose geese|mouse mice|tooth teeth|man men|woman women|child children|leaf leaves|knight knights|draw drew drawn|drive drove driven|fly flew flown flight|freeze freezer froze frozen|strike struck striking|swing swung|spring sprang sprung|spell spelt|speak speaker spoke spoken|wake woke woken|hide hid hidden|ring rang rung|run ran|stick stuck|steal stole stolen|break broke broken|catch caught|deal dealt|lead led|light lit|win won|wear wore worn|write wrote written|ride rode ridden|sing sang sung song|sink sank sunk|swim swam swum|throw threw thrown|bite bit bitten|shake shook shaken|sweep swept|hang hung|wing winged|thief thieves|knife knives|wolf wolves|witch witches|judge judging|dice die"
  .split("|")
  .map((l) => l.split(" "));
const kin = (a: string, b: string) => root(a) === root(b) || FORMS.some((f) => f.includes(a) && f.includes(b));
const sameThing = (a: string, b: string) => SAME.has(`${a}|${b.toLowerCase()}`) || SAME.has(`${b}|${a.toLowerCase()}`);
/** the readings data/pinyin.ts hasn't got, by character */
let more: Map<string, string[]> | null = null;
function readings(c: string): readonly string[] {
  if (!more) {
    more = new Map();
    for (const [, syllable, chars] of MORE_SOUNDS.matchAll(/([a-z]+)([^a-z]+)/g)) for (const x of chars) more.set(x, [...(more.get(x) ?? []), syllable]);
  }
  const known = waysOf(c);
  const rest = more.get(c);
  return rest ? [...known, ...rest] : known;
}
/** Read out, one is in the other: 平锅 for 苹果. Only for two characters or more (one syllable is shared by half the language). */
function soundsIn(word: string, clue: string): boolean {
  const w = [...word];
  const c = [...clue];
  if (w.length < 2 || c.length < w.length) return false;
  for (let at = 0; at + w.length <= c.length; at++) if (w.every((x, i) => readings(x).some((s) => readings(c[at + i]).includes(s)))) return true;
  return false;
}

/** Two words too close to be on one table: a character in common, one inside the other, or the same thing in both languages. */
export function tooClose(a: string, b: string): boolean {
  const x = plainOf(a);
  const y = plainOf(b);
  if (isZh(a) && isZh(b)) return [...x].some((c) => y.includes(c)) || soundsIn(a, b) || soundsIn(b, a);
  if (isZh(a) || isZh(b)) return sameThing(a, b);
  return x.includes(y) || y.includes(x) || kin(x, y);
}

/** How many of the 25 come from the packs somebody asked for: eight for one, three more for each other, never more than 16. */
export const mixedIn = (packs: number) => (packs ? Math.min(16, 5 + 3 * packs) : 0);
/** Only packs there are, each once (from a phone, or from a table opened before there were any). */
export const extrasOf = (x: unknown): Extra[] => (Array.isArray(x) ? EXTRAS.filter((e) => x.includes(e)) : []);

/**
 * Twenty-five words: none too close to another, and none of the last few tables' while there are others. `extras`: the packs
 * mixed in with the everyday words. `night`: the grown-ups' pack, and nothing but that.
 */
export function dealWords(o: { lang: WordLang; extras?: readonly Extra[]; night?: boolean; recent: readonly string[]; rand: () => number }): string[] {
  const out: string[] = [];
  const take = (list: readonly string[], n: number) => {
    const until = out.length + n;
    // (what came up lately goes last, the longest ago first)
    const line = [...shuffled(list.filter((w) => !o.recent.includes(w)), o.rand), ...o.recent.filter((w) => list.includes(w))];
    for (const w of line) if (out.length < until && !out.some((x) => tooClose(x, w))) out.push(w);
  };
  const flip = o.rand() < 0.5;
  const share: [Lang, number][] = o.lang === "mix" ? [["zh", flip ? 13 : 12], ["en", flip ? 12 : 13]] : [[o.lang, CARDS]];
  for (const [lang, n] of share) {
    const all = out.length + n;
    if (o.night) take(PASS_WORDS[lang].night, n);
    else {
      const packs = shuffled(extrasOf(o.extras), o.rand);
      const some = Math.round((mixedIn(packs.length) * n) / CARDS);
      packs.forEach((p, k) => take(PASS_WORDS[lang][p], Math.floor((some + k) / packs.length)));
      take(PASS_WORDS[lang].all, all - out.length);
    }
  }
  return shuffled(out, o.rand);
}

/**
 * What is wrong with a clue, as far as a phone can tell, about the words that are still open. Each language has its
 * own rules, and the clue's own language says which: Chinese goes by its characters, English by the word and its forms.
 */
export function troubleWith(clue: string, table: Pick<Table, "words" | "up">): Problem | null {
  const said = clue.trim();
  const c = plainOf(said);
  if (!c) return { what: "empty", sure: true };
  if (/[\s,，、。.;；/|+&]/.test(said)) return { what: "words", sure: true };
  const zh = isZh(said);
  // (a long run of Chinese is a sentence, however it is written)
  if (zh && [...said].length > 7) return { what: "words", sure: true };
  let doubt: Problem | null = null;
  for (let i = 0; i < table.words.length; i++) {
    if (table.up[i]) continue;
    const word = table.words[i];
    const w = plainOf(word);
    if (c === w) return { what: "same", word, sure: true };
    if (sameThing(said, word)) return { what: "talk", word, sure: true };
    if (zh !== isZh(word)) continue;
    if (zh) {
      if ([...c].some((x) => w.includes(x))) return { what: "letter", word, sure: true };
      if (soundsIn(word, said)) doubt ??= { what: "sound", word, sure: false };
      continue;
    }
    if (kin(c, w)) return { what: "inside", word, sure: true };
    // (a short word inside a longer one may be chance: "bar" in "embark" is the other captain's to judge)
    if (c.startsWith(w) || c.endsWith(w) || (c.length > 2 && (w.startsWith(c) || w.endsWith(c)))) {
      if (w.length > 3 && c.length > 3) return { what: "inside", word, sure: true };
      doubt ??= { what: "inside", word, sure: false };
    }
  }
  return doubt ?? (zh && [...said].length > 4 ? { what: "long", sure: false } : null);
}

/* ------------------------------------------------------------------ the game */

export function newTable(o: { words: string[]; lang: WordLang; coop: boolean; night?: boolean; first?: Team; rand: () => number }): Table {
  const first = o.coop ? "red" : (o.first ?? (o.rand() < 0.5 ? "red" : "blue"));
  const pile: Owner[] = Array.from({ length: CARDS }, (_, i) => (i < FIRST ? first : i < FIRST + SECOND ? other(first) : i < CARDS - 1 ? "civil" : "killer"));
  return { lang: o.lang, coop: o.coop, ...(o.night && { night: true as const }), words: o.words, key: shuffled(pile, o.rand), up: Array(CARDS).fill(false), first, team: first, phase: "call", left: 0, gift: false, turns: [], winner: null, why: null, step: 0 };
}

/** How many of a team's agents nobody has found yet. */
export const waiting = (t: Pick<Table, "key" | "up">, team: Team) => t.key.filter((k, i) => k === team && !t.up[i]).length;
export const totalOf = (t: Pick<Table, "first">, team: Team) => (team === t.first ? FIRST : SECOND);

function over(t: Table, winner: Team, why: Table["why"]) {
  t.phase = "end";
  t.winner = winner;
  t.why = why;
  t.left = 0;
  t.gift = false;
}

/** All of somebody's agents are out? Then that's the game. */
function found(t: Table): boolean {
  for (const team of [t.team, other(t.team)])
    if (waiting(t, team) === 0) {
      over(t, team, "found");
      return true;
    }
  return false;
}

function pass(t: Table) {
  t.left = 0;
  t.gift = false;
  t.phase = t.coop ? "cover" : "call";
  if (!t.coop) t.team = other(t.team);
}

const lastTurn = (t: Table) => t.turns[t.turns.length - 1];
const open = (t: Table, i: number) => Number.isInteger(i) && i >= 0 && i < CARDS && !t.up[i];

function play(t: Table) {
  const { n } = lastTurn(t);
  t.left = n > 0 ? n + 1 : CARDS;
  t.phase = "pick";
}

/**
 * The captain's word and number. `word` may be "" when it was said out loud. With a `doubt` the other captain rules on it
 * first. `aim`: which of their own cards they mean by it.
 */
export function call(t: Table, word: string, n: number, doubt?: Problem | null, aim: readonly number[] = []): boolean {
  if (t.phase !== "call" || !NUMBERS.includes(n)) return false;
  const meant = [...new Set(aim)].filter((i) => open(t, i) && t.key[i] === t.team);
  t.turns.push({ team: t.team, word: word.trim().slice(0, 24), n, hits: [], ...(doubt && !t.coop && { doubt }), ...(meant.length > 0 && { aim: meant }) });
  t.gift = false;
  if (doubt && !t.coop) t.phase = "rule";
  else play(t);
  t.step++;
  return true;
}

/** The other captain: that one is fine. */
export function allow(t: Table): boolean {
  if (t.phase !== "rule") return false;
  play(t);
  t.step++;
  return true;
}

/** Against the rules: the turn goes over, and the other side's captain may cover one of their own (`cover`). */
export function foul(t: Table): boolean {
  if ((t.phase !== "pick" && t.phase !== "rule") || t.coop) return false;
  lastTurn(t).foul = true;
  t.step++;
  pass(t);
  t.gift = true;
  return true;
}

/** Whose agents a captain may cover right now. */
export const covers = (t: Pick<Table, "phase" | "gift" | "team">): Team | null => (t.phase === "cover" ? other(t.team) : t.phase === "call" && t.gift ? t.team : null);

/** A captain covers a card: one of their own after a foul, one of the enemy's when they play against nobody. */
export function cover(t: Table, i: number): boolean {
  const whose = covers(t);
  if (!whose || !open(t, i) || t.key[i] !== whose) return false;
  t.up[i] = true;
  t.step++;
  if (t.phase === "cover") lastTurn(t).sham = i;
  else lastTurn(t).given = i;
  t.gift = false;
  if (!found(t)) t.phase = "call";
  return true;
}

/** A card is turned over. */
export function flip(t: Table, i: number): Owner | null {
  if (t.phase !== "pick" || !open(t, i)) return null;
  const turn = lastTurn(t);
  const what = t.key[i];
  t.up[i] = true;
  t.step++;
  if (what === t.team) {
    turn.hits.push(i);
    t.left--;
    if (!found(t) && t.left <= 0) pass(t);
    return what;
  }
  turn.miss = i;
  if (what === "killer") over(t, other(t.team), "killer");
  else if (!found(t)) pass(t);
  return what;
}

/** "That'll do": once at least one card has been guessed for this clue. */
export function stop(t: Table): boolean {
  if (t.phase !== "pick" || !lastTurn(t).hits.length) return false;
  t.step++;
  pass(t);
  return true;
}

/** The time is up, or somebody is skipped: nothing said, nobody made up their mind, no ruling (then the clue stands). */
export function timeUp(t: Table, rand: () => number): boolean {
  if (t.phase === "end") return false;
  if (t.phase === "rule") return allow(t);
  if (t.phase === "cover") {
    const theirs = t.key.flatMap((k, i) => (k === covers(t) && !t.up[i] ? [i] : []));
    return cover(t, theirs[Math.floor(rand() * theirs.length)]);
  }
  if (t.phase === "call") t.turns.push({ team: t.team, word: "", n: 0, hits: [], quiet: true });
  t.step++;
  pass(t);
  return true;
}

/** What a captain had in mind and nobody turned over for that clue: said once the game is over. */
export const unheard = (c: Pick<Turn, "aim" | "hits">): number[] => (c.aim ?? []).filter((i) => !c.hits.includes(i));

/** 最神暗号: the clue that brought out the most, the first of them when it's a tie. */
export function bestCall(turns: readonly Turn[]): Turn | null {
  let best: Turn | null = null;
  for (const c of turns) if (!c.foul && c.hits.length > (best?.hits.length ?? 0)) best = c;
  return best;
}

/** What somebody has done with their finger, over a game: turned over one of ours, or somebody else's door, or the assassin's. */
export type Knocks = { hit: number; miss: number; killer?: true };
/** What people get at the end (`n`: how many): the captain of the best clue, the sharpest ears, the most wrong doors, whoever knocked at the assassin's. */
export type Medal = { what: "caller" | "ears" | "doors" | "killer"; who: string[]; n: number };
/** The medals of a game that is over, never more than one of a kind. A tie: all of them, unless that is half the room. */
export function medals(o: { turns: readonly Turn[]; callers: Record<Team, string | null>; knocks: Record<string, Knocks> }): Medal[] {
  const out: Medal[] = [];
  const best = bestCall(o.turns);
  const caller = best && o.callers[best.team];
  if (best && caller && best.hits.length >= 2) out.push({ what: "caller", who: [caller], n: best.hits.length });
  const most = (of: "hit" | "miss", least: number) => {
    const n = Math.max(0, ...Object.values(o.knocks).map((k) => k[of]));
    const who = Object.keys(o.knocks).filter((p) => o.knocks[p][of] === n);
    return n >= least && who.length <= 2 ? { who, n } : null;
  };
  const ears = most("hit", 2);
  if (ears) out.push({ what: "ears", ...ears });
  const killer = Object.keys(o.knocks).filter((p) => o.knocks[p].killer);
  if (killer.length) out.push({ what: "killer", who: killer, n: killer.length });
  const doors = most("miss", 2);
  if (doors) out.push({ what: "doors", ...doors });
  return out;
}

/** People into two teams, as even as they come. `order` is a shuffle of them. */
export function split(order: readonly string[]): Record<Team, string[]> {
  return { red: order.filter((_, i) => i % 2 === 0), blue: order.filter((_, i) => i % 2 === 1) };
}

/** Two people are a team against nobody. Three may be too, or two captains with one agent between them (`duel`). */
export type Three = "together" | "duel";
export const modeOf = (people: number, three: Three): "teams" | "duel" | "coop" => (people >= 4 ? "teams" : people === 3 && three === "duel" ? "duel" : "coop");
