import { tipsFor } from "../../../data/ucTips";
import { BANKS, fitWord, isWords, type Bank, type WordPair, type Words } from "../../../data/undercover";
import type { UcRole, UndercoverView } from "../../protocol";
import type { T } from "../../../i18n";
import { clean, intIn, range, t, type Api, type GameDef } from "../api";

type Phase = UndercoverView["phase"];

/**
 * How long a game goes on. full: a round at a time, one out each round, until one side has won;
 * with twelve at the table that's a quarter of an hour, most of it for whoever is already out.
 * quick (快局, 2026-12-25): one lap, everyone points once, as many are arrested as there are
 * undercovers, and that's the game. Nobody sits out. Unless it is chosen, the table's size decides.
 */
export type Pace = "quick" | "full";
export const isPace = (x: unknown): x is Pace => x === "quick" || x === "full";
/** from this many players on, a game is a quick one unless the host says otherwise */
export const QUICK_FROM = 8;
export const paceOf = (chosen: Pace | null | undefined, n: number): Pace => chosen ?? (n >= QUICK_FROM ? "quick" : "full");
/** 快局: how many of the undercovers' side have to be caught for the civilians to win: half of them, or more. */
export const toCatch = (side: number) => Math.ceil(side / 2);
type S = {
  phase: Phase;
  uc: number;
  /** the host set the number of undercovers by hand; until then it follows the table's size */
  touched?: boolean;
  blank: boolean;
  round: number;
  pair: number | null;
  /** the pairs this table has had since the game was opened, so a night deals each once before any comes round again */
  used?: number[];
  /** where the next deal's words come from (a table from before 2026-12-22 only says whether it's 成人档) */
  words?: Words;
  adult?: boolean;
  /** which bank `pair` points into (none said: the everyday one); "own": the pair is `mine` */
  bank?: Bank | "own";
  /** the other banks' pairs this table has had tonight, each kept apart */
  usedAdult?: number[];
  usedVan?: number[];
  /** 自己出题: a pair from whoever at the table has written one, by writer. Only the writer's own phone is sent it */
  own?: Record<string, OwnPair>;
  /** 自己出题: whose words this game is played with. They know everything, so they are the judge and not in it */
  judge?: string;
  mine?: OwnPair;
  /** who has judged tonight, in turn: everyone's words get their go before anyone's second pair */
  judged?: string[];
  flip: boolean;
  roles: Record<string, UcRole>;
  alive: string[];
  ready: string[];
  order: string[];
  speaker: number;
  endsAt: number;
  desc: Record<string, string>;
  /**
   * every round already voted on, oldest first (pk: a run-off): the typed lines, so the table can
   * look back at who said what, and once counted who voted for whom and who went (复盘 at the end)
   */
  said?: Said[];
  votes: Record<string, string>;
  lastVotes: Record<string, string> | null;
  out: { pid: string; role: UcRole } | null;
  tie: boolean;
  /**
   * 平票加赛: the players tied at the top of a vote. From that reveal to the end of their run-off they
   * describe once more and everyone else votes between them; a second tie and nobody goes this round.
   */
  pk?: string[];
  /** the blank was voted out and had one guess at the civilians' word (the Undercover app's Mr. White) */
  guess?: { text: string; right: boolean } | null;
  /** 换一组词: how many times the host has dealt a fresh pair before anyone spoke */
  redeals?: number;
  winner: "civ" | "uc" | "blank" | null;
  /** what the host chose; none, and the table's size decides */
  pace?: Pace;
  /** the game under way is a quick one */
  quick?: boolean;
  /** 快局: arrested together, and waiting for their turn under the lamp; how many have had it */
  held?: string[];
  nth?: number;
  /** 快局: everyone writes their line at the same time. Who has handed theirs in */
  wrote?: string[];
};

type Said = UndercoverView["said"][number];
type OwnPair = { civ: string; uc: string };

const TALK_MS = 40_000;
/** 快局: for everyone to write their line, all at once; and then to read all of them and vote */
export const WRITE_MS = 60_000;
export const READ_MS = 90_000;
const VOTE_MS = 60_000;
/** (the phones spend the first few seconds of it on the votes and the lamp going out) */
const GUESS_MS = 50_000;
/** how long the end has the screen to itself (who was what, the two words) before the losing side's penalty lands on it */
export const PAY_MS = 6_000;
/** 换一组词 at most this many times a game (someone doesn't know the word, or the table had it lately) */
export const MAX_REDEALS = 3;

const flat = (x: string) => x.toLowerCase().replace(/[\s\p{P}\p{S}]/gu, "");
/** A word by itself: one that is nothing but signs (somebody wrote an emoji, 🍑) is still a word. */
const keyOf = (x: string) => flat(x) || x.toLowerCase().replace(/\s+/g, "");
const CHINESE = /\p{Script=Han}/u;

/**
 * Whether a typed line gives the word away: the word itself, in Chinese or English (忌爆字, the
 * table's oldest rule). The phone checks before sending and the rules check again. A word in
 * letters, whichever language it stands for (大统华 is T&T, but TD is TD in both), counts only as a
 * whole word: there is a td in outdoors.
 */
export function saysWord(text: string, w: T | null | undefined): boolean {
  if (!w) return false;
  return [w.zh, w.en].some((x) => {
    const word = x.trim().toLowerCase();
    if (!word) return false;
    if (!flat(word)) return text.includes(word);
    if (CHINESE.test(word)) return flat(text).includes(flat(word));
    const pat = word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\s+/g, "[\\s-]*");
    return new RegExp(`(^|[^a-z0-9])${pat}(e?s)?($|[^a-z0-9])`, "iu").test(text);
  });
}

/** 自己出题: two words, and not the same one twice. */
export const isPair = (p: { civ: string; uc: string }) => !!keyOf(p.civ) && !!keyOf(p.uc) && keyOf(p.civ) !== keyOf(p.uc);

/** Whether a line was already typed this game, give or take spaces and marks (忌跟描: say something new). */
export function saidBefore(text: string, lines: string[]): boolean {
  const x = flat(text);
  return !!x && lines.some((l) => flat(l) === x);
}

/** Every line typed this game so far, but the speaker's own line this turn (they can retype it). */
function linesSoFar(s: S, pid: string) {
  return [...(s.said ?? []).flatMap((r) => Object.values(r.desc)), ...Object.entries(s.desc).filter(([id]) => id !== pid).map(([, l]) => l)];
}

/** The blank's guess is right when it is the civilians' word in either language, give or take spaces, marks and a plural. */
export function sameWord(guess: string, w: T): boolean {
  const g = keyOf(guess);
  if (!g) return false;
  const en = keyOf(w.en);
  return g === keyOf(w.zh) || g === en || g === `${en}s` || g === `${en}es` || `${g}s` === en;
}

/** How many players may sit on the undercover side (undercovers and the blank) at a table of n. */
export function maxSide(n: number) {
  return Math.max(1, Math.floor((n - 1) / 3));
}

/** The most undercovers there are where this many may sit on their side: three, and four from sixteen at the table. */
export const mostUc = (side: number) => Math.min(side >= 5 ? 4 : 3, side);

/** The most undercovers a table of n takes: the top of the + button, one phone or online. */
export function maxUc(n: number) {
  return mostUc(maxSide(n));
}

/** Undercovers dealt unless the host says otherwise: one up to six at the table, two up to nine, three from ten, four from sixteen. */
export function defaultUc(n: number) {
  return Math.min(n >= 16 ? 4 : n >= 10 ? 3 : n >= 7 ? 2 : 1, maxUc(n));
}

/** The same for a quick game: two from eight players on and three from sixteen (half of them caught is enough), and a blank takes the place of one. */
export function quickUc(n: number, blank = false) {
  return Math.min(Math.max(1, (n >= 16 ? 3 : n >= QUICK_FROM ? 2 : 1) - (blank ? 1 : 0)), maxUc(n));
}

/** How many undercovers a table has while nobody has set it by hand. */
export const usualUc = (n: number, pace: Pace, blank = false) => (pace === "quick" ? quickUc(n, blank) : defaultUc(n));

function fit(s: S, n: number) {
  const side = maxSide(n);
  s.uc = Math.max(1, Math.min(s.uc, mostUc(side)));
  if (s.blank && s.uc + 1 > side) s.blank = false;
}

/** The table changed size before the deal: the count follows it until the host has set one. */
function fitTable(s: S, n: number) {
  if (!s.touched) s.uc = usualUc(n, paceOf(s.pace, n), s.blank);
  fit(s, n);
}

const wordsOf = (s: S): Words => s.words ?? (s.adult ? "adult" : "daily");

/** How many will be dealt a word: everyone, but whoever's words they are (自己出题) sits this one out. */
const inIt = (s: S, api: Api) => api.ids().length - (wordsOf(s) === "own" ? 1 : 0);

/** Everyone at the table with a pair written and not yet played. */
const wrote = (s: S, api: Api) => api.ids().filter((id) => s.own?.[id]);

const USED = { daily: "used", van: "usedVan", adult: "usedAdult" } as const;

/** A pair the table hasn't had tonight; once every pair has been dealt, the bank starts over. */
function dealPair(s: S, from: Bank, api: Api) {
  const bank = BANKS[from];
  const used = (s[USED[from]] ?? []).filter((i) => i >= 0 && i < bank.length);
  const fresh = range(bank.length).filter((i) => !used.includes(i));
  const pool = fresh.length ? fresh : range(bank.length);
  const pair = pool[api.int(pool.length)];
  s[USED[from]] = [...(fresh.length ? used : []), pair];
  s.bank = from === "daily" ? undefined : from;
  return pair;
}

/** 自己出题: whose words are played next, one of those who have judged least tonight. */
function drawJudge(s: S, api: Api): string | null {
  const who = wrote(s, api);
  const times = (id: string) => (s.judged ?? []).filter((x) => x === id).length;
  const least = Math.min(...who.map(times));
  const can = who.filter((id) => times(id) === least);
  return can.length ? can[api.int(can.length)] : null;
}

/** The pair dealt this game, from whichever bank it came from. */
function dealtPair(s: S): WordPair | null {
  if (s.bank === "own") return s.mine ? { a: { zh: s.mine.civ, en: s.mine.civ }, b: { zh: s.mine.uc, en: s.mine.uc } } : null;
  if (s.pair === null) return null;
  return BANKS[s.bank ?? "daily"][s.pair] ?? null;
}

/** Who votes: everyone still in, except the players in a run-off when anyone else is left to judge them. */
function voters(s: S) {
  const rest = s.pk?.length ? s.alive.filter((id) => !s.pk!.includes(id)) : [];
  return rest.length ? rest : s.alive;
}

/** Who can be voted for: the run-off's players during one, otherwise everyone still in. */
function candidates(s: S) {
  return s.pk?.length ? s.alive.filter((id) => s.pk!.includes(id)) : s.alive;
}

function startTalk(s: S, api: Api) {
  const who = candidates(s);
  if (s.quick) {
    // everyone writes at once, and nobody sees a line before they're all in
    s.order = who;
    s.speaker = 0;
    s.desc = {};
    s.wrote = [];
    s.endsAt = api.now + WRITE_MS;
    s.phase = "talk";
    api.timer("talk", s.endsAt);
    return;
  }
  // anyone may open the round but the blank, who has no word to start from (the Undercover app's rule)
  const can = range(who.length).filter((i) => s.roles[who[i]] !== "blank");
  const pool = can.length ? can : range(Math.max(1, who.length));
  const start = pool[api.int(pool.length)];
  s.order = [...who.slice(start), ...who.slice(0, start)];
  s.speaker = 0;
  s.desc = {};
  s.endsAt = api.now + TALK_MS;
  s.phase = "talk";
  api.timer("talk", s.endsAt);
}

function startVote(s: S, api: Api) {
  // the round's lines are kept for the rest of the game (the talk screen shows them under each name)
  (s.said ??= []).push({ round: s.round, ...(s.pk?.length ? { pk: true } : {}), desc: { ...s.desc } });
  s.phase = "vote";
  s.votes = {};
  s.endsAt = api.now + (s.quick ? READ_MS : VOTE_MS);
  api.clear("talk");
  api.timer("vote", s.endsAt);
}

function advanceSpeaker(s: S, api: Api) {
  s.speaker += 1;
  while (s.speaker < s.order.length && !s.alive.includes(s.order[s.speaker])) s.speaker += 1;
  if (s.speaker >= s.order.length) {
    startVote(s, api);
    return;
  }
  s.endsAt = api.now + TALK_MS;
  api.timer("talk", s.endsAt);
}

/** 快局: one more line is in; the last one opens the vote. */
function handIn(s: S, pid: string, api: Api) {
  if (!s.wrote?.includes(pid)) s.wrote = [...(s.wrote ?? []), pid];
  if (s.alive.every((id) => s.wrote!.includes(id))) startVote(s, api);
}

/** 快局: how many were on the undercovers' side at the deal (whoever has left the table isn't there to be caught). */
const sideOf = (s: S) => Object.values(s.roles).filter((r) => r !== "civ").length;

/** 快局: the next of the arrested goes under the lamp. With the last of them, the game is decided. */
function nextHeld(s: S, api: Api) {
  const [pid, ...rest] = s.held ?? [];
  if (!pid) return;
  s.held = rest;
  s.nth = (s.nth ?? 0) + 1;
  s.out = { pid, role: s.roles[pid] ?? "civ" };
  s.alive = s.alive.filter((id) => id !== pid);
  s.guess = null;
  if (s.out.role === "blank") {
    s.phase = "guess";
    s.endsAt = api.now + GUESS_MS;
    api.timer("guess", s.endsAt);
    return;
  }
  if (!rest.length) decideQuick(s);
  s.phase = "reveal";
}

const caughtOf = (s: S) => sideOf(s) - s.alive.filter((id) => s.roles[id] && s.roles[id] !== "civ").length;

function decideQuick(s: S) {
  s.winner = caughtOf(s) >= toCatch(sideOf(s)) ? "civ" : "uc";
}

function checkWinner(s: S) {
  const side = s.alive.filter((id) => s.roles[id] && s.roles[id] !== "civ").length;
  const civ = s.alive.filter((id) => s.roles[id] === "civ").length;
  if (side === 0) s.winner = "civ";
  else if (side >= civ) s.winner = "uc";
}

function tally(s: S, api: Api) {
  api.clear("vote");
  const who = voters(s);
  const can = candidates(s);
  const counts: Record<string, number> = {};
  for (const [voter, target] of Object.entries(s.votes)) if (who.includes(voter) && can.includes(target)) counts[target] = (counts[target] ?? 0) + 1;
  if (s.quick) {
    // as many as there are to catch go together, the most votes first (the lamp's spin settles a tie)
    const spin = new Map(api.shuffle(can).map((id, i) => [id, i]));
    const caught = can
      .filter((id) => counts[id])
      .sort((a, b) => counts[b] - counts[a] || spin.get(a)! - spin.get(b)!)
      .slice(0, Math.max(1, s.alive.filter((id) => s.roles[id] !== "civ").length));
    s.lastVotes = { ...s.votes };
    s.tie = false;
    s.out = null;
    s.guess = null;
    const entry = s.said?.at(-1);
    if (entry) {
      entry.votes = Object.fromEntries(Object.entries(s.votes).filter(([voter, target]) => who.includes(voter) && can.includes(target)));
      entry.outs = [...caught];
    }
    // under the lamp the ones who had nothing to do with it come first, and a blank, who still has a guess, last
    const rank = { civ: 0, uc: 1, blank: 2 };
    s.held = caught.sort((a, b) => rank[s.roles[a] ?? "civ"] - rank[s.roles[b] ?? "civ"]);
    s.nth = 0;
    if (s.held.length) return nextHeld(s, api);
    // nobody voted at all: they got away
    s.winner = "uc";
    s.phase = "reveal";
    return;
  }
  const max = Math.max(0, ...Object.values(counts));
  const top = max > 0 ? can.filter((id) => counts[id] === max) : [];
  const runoff = !!s.pk?.length;
  s.lastVotes = { ...s.votes };
  s.tie = top.length !== 1;
  s.out = null;
  s.guess = null;
  // the round's entry in the record gets its votes and who went
  const entry = s.said?.at(-1);
  if (entry && entry.round === s.round && !!entry.pk === runoff) {
    entry.votes = Object.fromEntries(Object.entries(s.votes).filter(([voter, target]) => who.includes(voter) && can.includes(target)));
    entry.out = top.length === 1 ? top[0] : null;
  }
  // a tie at the top goes to a run-off, once (卧底法官助手's rule); a second tie, or no votes at all, and nobody goes
  s.pk = s.tie && !runoff && top.length > 1 ? top : undefined;
  if (!s.tie) {
    const pid = top[0];
    s.out = { pid, role: s.roles[pid] ?? "civ" };
    s.alive = s.alive.filter((id) => id !== pid);
    if (s.out.role === "blank") {
      // one last chance before the role is read out in full: the blank guesses the civilians' word
      s.phase = "guess";
      s.endsAt = api.now + GUESS_MS;
      api.timer("guess", s.endsAt);
      return;
    }
    checkWinner(s);
  }
  // (no sound from here: each screen plays the count, the lamp going out and who it was in its own time)
  s.phase = "reveal";
}

/** The blank's guess is in (or time ran out): right, and the blank wins alone; wrong, and the game goes on without them. */
function endGuess(s: S, api: Api, text: string) {
  api.clear("guess");
  const civ = words(s)?.civ;
  const right = !!civ && sameWord(text, civ);
  s.guess = { text, right };
  if (right) s.winner = "blank";
  else if (s.quick) {
    if (!s.held?.length) decideQuick(s);
  } else checkWinner(s);
  s.phase = "reveal";
  api.fx(right ? "win" : "wrong", s.out?.pid);
}

/** Roles and a pair for everyone at the table: the start of a game, or 换一组词 before anyone spoke. */
function deal(s: S, api: Api) {
  const from = wordsOf(s);
  const judge = from === "own" ? drawJudge(s, api) : null;
  const table = api.ids().filter((id) => id !== judge);
  const ids = api.shuffle(table);
  s.roles = {};
  ids.forEach((id, i) => {
    s.roles[id] = i < s.uc ? "uc" : i < s.uc + (s.blank ? 1 : 0) ? "blank" : "civ";
  });
  if (judge) {
    s.judge = judge;
    s.judged = [...(s.judged ?? []), judge];
    s.mine = s.own![judge];
    const { [judge]: _played, ...rest } = s.own!;
    s.own = rest;
    s.bank = "own";
    s.pair = null;
    // (which word is the undercover's is the writer's to say)
    s.flip = false;
  } else {
    s.judge = s.mine = undefined;
    s.pair = dealPair(s, from === "own" ? "daily" : from, api);
    s.flip = api.rand() < 0.5;
  }
  s.quick = paceOf(s.pace, table.length) === "quick";
  s.held = [];
  s.nth = 0;
  s.wrote = [];
  s.alive = table;
  s.ready = [];
  s.round = 1;
  s.votes = {};
  s.lastVotes = null;
  s.out = null;
  s.tie = false;
  s.pk = undefined;
  s.guess = null;
  s.redeals = 0;
  s.winner = null;
  s.desc = {};
  s.said = [];
  s.phase = "word";
  api.fx("card");
}

/** The word a player was dealt: none for the blank or someone who sat down after the deal. */
function wordOf(s: S, pid: string): T | null {
  const w = words(s);
  const role = s.roles[pid];
  if (!w || !role || role === "blank") return null;
  return role === "uc" ? w.uc : w.civ;
}

function words(s: S) {
  const p = dealtPair(s);
  if (!p) return null;
  return s.flip ? { civ: p.b, uc: p.a } : { civ: p.a, uc: p.b };
}

const WIN_CIV = t("谁是卧底：卧底被揪出来了", "Undercover: the undercover was caught");
const WIN_UC = t("谁是卧底：卧底赢了", "Undercover: the undercover side wins");
const WIN_BLANK = t("谁是卧底：白板猜中了平民的词", "Undercover: the blank guessed the civilians' word");

/** The game is decided: the end screen, and the losing side's penalty (whoever of them is still at the table). */
function finish(s: S, api: Api) {
  s.phase = "end";
  // a blank who guessed the word wins alone: everyone else loses, the undercovers too
  const losers = Object.keys(s.roles).filter((id) => (s.winner === "civ" ? s.roles[id] !== "civ" : s.winner === "blank" ? s.roles[id] !== "blank" : s.roles[id] === "civ"));
  api.penalty(losers, "sip", s.winner === "civ" ? WIN_CIV : s.winner === "blank" ? WIN_BLANK : WIN_UC, { delay: PAY_MS });
  api.fx("win");
  api.won(Object.keys(s.roles).filter((id) => !losers.includes(id)));
}

export const undercover: GameDef<S> = {
  id: "undercover",
  min: 4,
  init(api) {
    const n = api.ids().length;
    const s: S = {
      phase: "setup",
      uc: usualUc(n, paceOf(null, n)),
      blank: false,
      round: 0,
      pair: null,
      flip: false,
      roles: {},
      alive: [],
      ready: [],
      order: [],
      speaker: 0,
      endsAt: 0,
      desc: {},
      votes: {},
      lastVotes: null,
      out: null,
      tie: false,
      winner: null,
    };
    fit(s, n);
    return s;
  },

  act(s, pid, g, api) {
    const host = api.isHost(pid);
    switch (g.x) {
      case "config": {
        if (!host || s.phase !== "setup") return;
        const uc = intIn(g.uc, 1, 4);
        if (uc !== null) {
          s.uc = uc;
          s.touched = true;
        }
        if (typeof g.blank === "boolean") s.blank = g.blank;
        if (isPace(g.pace)) {
          s.pace = g.pace;
          // how many undercovers goes with it, until the host says otherwise again
          if (typeof g.uc !== "number") s.touched = false;
        }
        if (isWords(g.words)) s.words = g.words;
        // (a phone still on the site from before 2026-12-22 only knows 成人档, on or off)
        else if (typeof g.adult === "boolean") s.words = g.adult ? "adult" : wordsOf(s) === "adult" ? "daily" : wordsOf(s);
        fitTable(s, inIt(s, api));
        return;
      }
      case "own": {
        // 自己出题: someone at the table hands in a pair, writes it again, or takes it back (both empty)
        if (s.phase !== "setup" || wordsOf(s) !== "own" || !api.ids().includes(pid)) return;
        const mine = { civ: fitWord(clean(g.civ, 60)).trim(), uc: fitWord(clean(g.uc, 60)).trim() };
        const { [pid]: _before, ...rest } = s.own ?? {};
        if (!mine.civ && !mine.uc) s.own = rest;
        else if (isPair(mine)) s.own = { ...rest, [pid]: mine };
        return;
      }
      case "redeal": {
        // 换一组词: before anyone has spoken, the host can deal a fresh pair (and fresh roles) a few
        // times; the tap carries the count it saw, so one arriving twice deals once
        if (!host || s.phase !== "word" || (s.redeals ?? 0) >= MAX_REDEALS || g.n !== (s.redeals ?? 0)) return;
        // 自己出题: only while somebody else's pair is waiting
        if (wordsOf(s) === "own" && !wrote(s, api).length) return;
        const redeals = (s.redeals ?? 0) + 1;
        deal(s, api);
        s.redeals = redeals;
        return;
      }
      case "deal": {
        if (!host || (s.phase !== "setup" && s.phase !== "end") || inIt(s, api) < 4) return;
        if (wordsOf(s) === "own" && !wrote(s, api).length) return;
        fitTable(s, inIt(s, api));
        deal(s, api);
        return;
      }
      case "ready": {
        if (s.phase !== "word" || !s.alive.includes(pid) || s.ready.includes(pid)) return;
        s.ready.push(pid);
        if (s.alive.every((id) => s.ready.includes(id))) startTalk(s, api);
        return;
      }
      case "force": {
        if (!host) return;
        // the tap says which screen it was made on: the same tap arriving twice (a double tap, or
        // taps queued while the host's line was down) moves the table on once, not three times
        if (typeof g.phase === "string" && g.phase !== s.phase) return;
        if (s.phase === "word") startTalk(s, api);
        else if (s.phase === "talk") startVote(s, api);
        else if (s.phase === "vote") tally(s, api);
        else if (s.phase === "guess") endGuess(s, api, "");
        return;
      }
      case "desc": {
        if (s.phase === "talk" && s.quick) {
          // 快局: everyone's line at once. Two alike can't be helped: neither has seen the other's
          const line = clean(g.text, 30);
          if (!s.alive.includes(pid) || s.wrote?.includes(pid) || !line || saysWord(line, wordOf(s, pid))) return;
          s.desc[pid] = line;
          handIn(s, pid, api);
          return;
        }
        if (s.phase !== "talk" || s.order[s.speaker] !== pid) return;
        const text = clean(g.text, 30);
        if (text && !saysWord(text, wordOf(s, pid)) && !saidBefore(text, linesSoFar(s, pid))) s.desc[pid] = text;
        return;
      }
      case "done": {
        if (s.phase === "talk" && s.quick) {
          // (they'd rather say it out loud)
          if (s.alive.includes(pid)) handIn(s, pid, api);
          return;
        }
        if (s.phase !== "talk" || (s.order[s.speaker] !== pid && !host)) return;
        // the tap names the speaker it was for: a second one for the same speaker skips nobody
        if (typeof g.speaker === "number" && g.speaker !== s.speaker) return;
        if (typeof g.round === "number" && g.round !== s.round) return;
        advanceSpeaker(s, api);
        return;
      }
      case "vote": {
        const target = String(g.target ?? "");
        if (s.phase !== "vote" || !voters(s).includes(pid) || !candidates(s).includes(target) || target === pid) return;
        s.votes[pid] = target;
        if (voters(s).every((id) => s.votes[id])) tally(s, api);
        return;
      }
      case "guess": {
        if (s.phase !== "guess" || s.out?.pid !== pid) return;
        const text = clean(g.text, 20);
        if (text) endGuess(s, api, text);
        return;
      }
      case "guessOk": {
        // the phone only takes the exact word; the table can count a near miss (土豆 for 马铃薯), and
        // whoever wrote the word knows best
        if ((!host && pid !== s.judge) || s.phase !== "reveal" || !s.guess?.text || s.guess.right) return;
        s.guess.right = true;
        s.winner = "blank";
        api.fx("win");
        return;
      }
      case "next": {
        if (!host || s.phase !== "reveal") return;
        // 快局: the next of the arrested (the tap says which of them it saw, so that one arriving twice skips nobody)
        if (s.quick && typeof g.nth === "number" && g.nth !== s.nth) return;
        if (s.quick && s.held?.length) return nextHeld(s, api);
        if (s.winner) {
          finish(s, api);
          return;
        }
        // a run-off is the same round once more, between the tied players
        if (!s.pk?.length) s.round += 1;
        startTalk(s, api);
        return;
      }
      case "again": {
        if (!host || s.phase !== "end") return;
        s.phase = "setup";
        fitTable(s, inIt(s, api));
        return;
      }
    }
  },

  timer(s, key, _d, api) {
    if (key === "talk" && s.phase === "talk") {
      if (s.quick) startVote(s, api);
      else advanceSpeaker(s, api);
    }
    if (key === "vote" && s.phase === "vote") tally(s, api);
    if (key === "guess" && s.phase === "guess") endGuess(s, api, "");
  },

  join(s, _pid, api) {
    // before the deal, the number of undercovers follows the table's size
    if (s.phase === "setup" || s.phase === "end") fitTable(s, inIt(s, api));
  },

  leave(s, pid, api) {
    if (s.phase === "setup" || s.phase === "end") {
      fitTable(s, inIt(s, api));
      return;
    }
    s.alive = s.alive.filter((id) => id !== pid);
    s.ready = s.ready.filter((id) => id !== pid);
    s.held = s.held?.filter((id) => id !== pid);
    delete s.votes[pid];
    for (const [v, target] of Object.entries(s.votes)) if (target === pid) delete s.votes[v];
    // a run-off that loses a player down to one is no run-off: everyone votes as usual
    if (s.pk) {
      s.pk = s.pk.filter((id) => id !== pid && s.alive.includes(id));
      if (s.pk.length < 2) s.pk = undefined;
    }
    // the guess decides first; whoever else left is counted when it is in
    if (s.phase === "guess") {
      if (s.out?.pid === pid) endGuess(s, api, "");
      return;
    }
    if (s.phase === "talk" && s.quick) {
      if (s.alive.length && s.alive.every((id) => s.wrote?.includes(id))) startVote(s, api);
    } else if (s.phase === "talk" && s.order[s.speaker] === pid) advanceSpeaker(s, api);
    if (s.phase === "word" && s.alive.length && s.alive.every((id) => s.ready.includes(id))) startTalk(s, api);
    if (s.phase === "vote" && s.alive.length && voters(s).every((id) => s.votes[id])) tally(s, api);
    if (s.winner) return;
    if (s.quick && s.phase === "reveal") {
      // the last of the arrested walked off before their turn under the lamp: it's decided without them
      if (!s.held?.length) decideQuick(s);
      return;
    }
    checkWinner(s);
    // the leaving decided it (the only undercover walked off, or the civilians are down to as many
    // as the other side): nothing left to describe or vote on, so the end screen comes now, with
    // nobody voted out this time; a leave during a reveal waits for the host's tap as usual
    if (s.winner && s.phase !== "reveal") {
      api.clear("talk");
      api.clear("vote");
      s.votes = {};
      s.lastVotes = null;
      s.out = null;
      s.tie = false;
      s.pk = undefined;
      finish(s, api);
    }
  },

  view(s, pid, api): UndercoverView {
    const w = words(s);
    const role = s.roles[pid];
    const inPlay = s.phase !== "setup" && !!role;
    const ended = s.phase === "end";
    const revealing = s.phase === "reveal" || s.phase === "guess" || ended;
    const n = inIt(s, api);
    const pair = dealtPair(s);
    const seat = Object.keys(s.roles).sort().indexOf(pid);
    // (a blank's hints would say what kind of thing the others' word is: with one in the game they're the same for all)
    const kind = s.blank || !pair?.k ? "any" : pair.k;
    return {
      id: "undercover",
      phase: s.phase,
      uc: s.uc,
      blank: s.blank,
      words: wordsOf(s),
      adult: wordsOf(s) === "adult",
      own: wordsOf(s) === "own" ? { wrote: wrote(s, api), mine: s.own?.[pid] ?? null } : null,
      judge: s.phase === "setup" ? null : (s.judge ?? null),
      secret: s.phase !== "setup" && s.judge === pid && w ? { roles: s.roles, ...w } : null,
      maxSide: maxSide(n),
      pace: paceOf(s.pace, n),
      quick: s.phase === "setup" ? paceOf(s.pace, n) === "quick" : !!s.quick,
      held: revealing ? (s.held?.length ?? 0) : 0,
      nth: s.nth ?? 0,
      wrote: s.phase === "talk" && s.quick ? (s.wrote ?? []) : [],
      side: s.quick && s.phase !== "setup" ? sideOf(s) : 0,
      caught: s.quick && revealing ? caughtOf(s) : 0,
      tips: inPlay && !ended && pair ? tipsFor(kind, `${pair.a.zh}|${pair.b.zh}`, seat) : [],
      round: s.round,
      inGame: Object.keys(s.roles),
      alive: s.alive,
      ready: s.ready,
      order: s.order,
      speaker: s.speaker,
      endsAt: s.endsAt,
      // 快局: nobody sees a line before they're all in
      desc: s.quick && s.phase === "talk" ? (s.desc[pid] ? { [pid]: s.desc[pid] } : {}) : s.desc,
      said: s.said ?? [],
      pk: s.pk ?? [],
      voters: voters(s),
      guess: revealing ? (s.guess ?? null) : null,
      redeals: s.redeals ?? 0,
      voted: Object.keys(s.votes),
      myVote: s.votes[pid] ?? null,
      votes: revealing ? s.lastVotes : null,
      out: revealing ? s.out : null,
      tie: s.tie,
      winner: revealing ? s.winner : null,
      myWord: inPlay ? wordOf(s, pid) : null,
      isBlank: inPlay && role === "blank",
      roles: ended ? s.roles : null,
      pair: ended ? w : null,
    };
  },
};
