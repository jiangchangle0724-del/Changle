import { DRAW_WORDS } from "../../../data/drawGuess";
import { KIND_NAMES, kindOf } from "../../../data/drawKinds";
import { toSimplified } from "../../../data/t2s";
import { DRAW_GUESS_MAX, DRAW_ROUND_MS, type DrawView } from "../../protocol";
import { clean, intIn, range, t, type Api, type GameDef } from "../api";

type D = 1 | 2 | 3;
type S = {
  phase: "pick" | "draw" | "result";
  drawer: string;
  d: D;
  word: number | null;
  endsAt: number;
  /** `n`: the guess's own number in the game, so a screen can tell guesses apart as the list changes. */
  guesses: { pid: string; text: string; ok: boolean; n?: number; near?: boolean }[];
  solved: string[];
  scores: Record<string, number>;
  round: number;
  decks: Record<D, number[]>;
  /** The players in seat order, as last seen: by the time `leave` hears of someone, their seat is gone. */
  order?: string[];
  /** The drawer who left before their round was over; `drawer` already holds who draws next. */
  left?: string | null;
  /** Guesses the drawer counted as right this round (时钟 for 钟表): typed again, they're right too. */
  close?: string[];
  /** This round ended with nobody left to guess: nobody got it, and nobody is penalized for that. */
  alone?: boolean;
  /** The last number a guess was given (they count up all game, never again from 1). */
  seq?: number;
  /** The drawer's three words to choose from this turn, one of each difficulty (places in DRAW_WORDS). */
  choices?: number[];
  /** Three other words already asked for this turn (once a turn). */
  rerolled?: boolean;
  /** What the hint will show of the word as the round runs down, chosen when it's picked: the place of one
   * Chinese character (none for a word of one), and the places of up to two English letters. */
  reveal?: { zh: number | null; en: number[] };
  /** How much of the hint is up: 0 at first, 1 from halfway (the kind, and a letter of a long English
   * word), 2 for the last quarter (a Chinese character, and another letter). */
  hints?: number;
};

const ROUND_MS = DRAW_ROUND_MS;
/** The game's clocks: the round's, and the two hints'. */
const CLOCKS = ["draw", "hint1", "hint2"];
const NOBODY = (w: { zh: string; en: string }) => t(`你画我猜：没人猜中「${w.zh}」`, `Draw & Guess: nobody got "${w.en}"`);

/** Case, width, spaces and punctuation aside, with Traditional characters read as Simplified (汽車 is 汽车). */
function norm(x: string) {
  return toSimplified(x.normalize("NFKC").toLowerCase()).replace(/[\s\p{P}\p{S}]/gu, "");
}

/** English without an a, an or the in front ("a clock", "the cold"), unless that's all there is. */
function bare(x: string) {
  const s = x.normalize("NFKC").toLowerCase().trim();
  return norm(s.replace(/^(?:a|an|the)\s+/, "") || s);
}

/** One is the other with an s, es or ies on the end: "cars", "glass" for glasses, "butterflies". */
function plural(a: string, b: string) {
  const [one, many] = a.length < b.length ? [a, b] : [b, a];
  if (one.length < 3 || !/^[a-z]+$/.test(many)) return false;
  if (many === `${one}s`) return true;
  if (/(?:s|x|z|ch|sh|o)$/.test(one) && many === `${one}es`) return true;
  return /[^aeiou]y$/.test(one) && many === `${one.slice(0, -1)}ies`;
}

/** The same answer, however it's typed: case, width, spaces, punctuation, Traditional, a/an/the or a plural aside. */
function same(a: string, b: string) {
  const x = norm(a);
  if (!x) return false;
  if (x === norm(b)) return true;
  const p = bare(a);
  const q = bare(b);
  return p === q || plural(p, q);
}

/** Does a guess name the word, in either language? */
export function drawMatches(text: string, w: { zh: string; en: string }) {
  return same(text, w.zh) || same(text, w.en);
}

/** How many letters apart two words are (added, dropped or changed), counted up to `most` + 1. */
function edits(a: string, b: string, most: number) {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    if (Math.min(...next) > most) return most + 1;
    row = next;
  }
  return row[b.length];
}

/** Characters too common to say a guess is close (杯子 isn't close to 帽子). */
const CHAFF = new Set([..."子儿的了个一"]);
/** Little English words that don't make a guess close ("the" for Walking the dog). */
const LITTLE = new Set(["a", "an", "the", "of", "to", "in", "on", "and", "with", "for", "at", "up", "out", "off", "by", "your", "someone"]);

/**
 * A wrong guess that's nearly right, which only the one who typed it is told (and the drawer, who can
 * count it): a letter or two off ("elefant"), part of the word ("plane" for Airplane, "dog" for Walking
 * the dog), or a Chinese character of it (鲨鱼 for 鲸鱼, 猫 for 熊猫).
 */
export function drawNear(text: string, w: { zh: string; en: string }) {
  const g = bare(text);
  const e = bare(w.en);
  if (g.length >= 3 && /^[a-z0-9]+$/.test(g)) {
    const [short, long] = g.length < e.length ? [g, e] : [e, g];
    if (short.length >= 4 && long.includes(short)) return true;
    const words = w.en.toLowerCase().split(/[\s-]+/).map(bare).filter((x) => x.length >= 3 && !LITTLE.has(x));
    if (words.length > 1 && words.some((x) => x === g || plural(x, g))) return true;
    const most = e.length >= 8 ? 2 : e.length >= 4 ? 1 : 0;
    if (most && Math.abs(g.length - e.length) <= most && edits(g, e, most) <= most) return true;
  }
  const han = (x: string) => [...norm(x)].filter((c) => /\p{Script=Han}/u.test(c) && !CHAFF.has(c));
  const mine = han(text);
  return mine.length > 0 && han(w.zh).some((c) => mine.includes(c));
}

/** What the hint will show of a word as the round runs down: one of its Chinese characters, unless it
 * has only one, and up to two English letters (none for a word of two letters, one for three or four). */
function reveals(w: { zh: string; en: string }, api: Api): NonNullable<S["reveal"]> {
  const han = [...w.zh].flatMap((c, i) => (/\p{Script=Han}/u.test(c) ? [i] : []));
  const letters = [...w.en].flatMap((c, i) => (/[\p{L}\p{N}]/u.test(c) ? [i] : []));
  const n = Math.min(2, Math.max(0, Math.floor((letters.length - 1) / 2)));
  return { zh: han.length > 1 ? han[api.int(han.length)] : null, en: api.shuffle(letters).slice(0, n) };
}

/** The word with only what's been shown of it: the rest of its letters (or characters) as blanks. */
function blanks(word: string, shown: number[]) {
  return [...word].map((c, i) => (shown.includes(i) || !/[\p{L}\p{N}]/u.test(c) ? c : "_")).join("");
}

/** `pid` got it: the first one scores twice the round's points, the drawer scores with every one. */
function solve(s: S, pid: string, api: Api) {
  s.solved.push(pid);
  const first = s.solved.length === 1;
  s.scores[pid] = (s.scores[pid] ?? 0) + (first ? 2 * s.d : s.d);
  s.scores[s.drawer] = (s.scores[s.drawer] ?? 0) + (first ? s.d : 1);
  api.fx("correct", pid);
  const guessers = api.ids().filter((id) => id !== s.drawer);
  if (guessers.every((id) => s.solved.includes(id))) endRound(s, api, false);
}

function deckOf(d: D, api: Api) {
  return api.shuffle(range(DRAW_WORDS.length).filter((i) => DRAW_WORDS[i].d === d));
}

/** The words dealt but not chosen go back under their decks, to come round again much later. */
function putBack(s: S, chosen?: number) {
  for (const i of s.choices ?? []) if (i !== chosen && DRAW_WORDS[i]) s.decks[DRAW_WORDS[i].d as D].unshift(i);
  s.choices = [];
}

/** Three words for the drawer to choose from: an easy one, a medium one and a hard one. */
function deal(s: S, api: Api) {
  putBack(s);
  s.choices = ([1, 2, 3] as D[]).map((d) => {
    if (!s.decks[d].length) s.decks[d] = deckOf(d, api);
    return s.decks[d].pop() ?? 0;
  });
}

/** Who comes after `pid` round the table among the players still here (`pid`'s seat may be gone already). */
function after(s: S, pid: string, api: Api) {
  const was = s.order?.length ? s.order : api.ids();
  const at = was.indexOf(pid);
  if (at < 0 || api.has(pid)) return api.next(pid);
  const round = [...was.slice(at + 1), ...was.slice(0, at), ...api.ids().filter((id) => !was.includes(id))].filter((id) => api.has(id));
  // (turns pass over phones that are away, as api.next does)
  return round.find((id) => api.online(id)) ?? round[0] ?? api.ids()[0] ?? "";
}

/** On to the next round: `drawer` picks a difficulty. */
function nextRound(s: S, drawer: string, api: Api) {
  s.drawer = drawer;
  s.phase = "pick";
  s.word = null;
  s.round += 1;
  s.guesses = [];
  s.solved = [];
  s.left = null;
  s.close = [];
  s.alone = false;
  s.rerolled = false;
  api.resetStrokes();
  deal(s, api);
}

function endRound(s: S, api: Api, timedOut: boolean) {
  if (s.phase !== "draw") return;
  s.phase = "result";
  for (const key of CLOCKS) api.clear(key);
  if (timedOut) api.fx("timeup");
  if (s.solved.length || s.word === null) return;
  // nobody got it: the drawer drinks, unless nobody was left to guess (the others all left the table)
  if (api.ids().some((id) => id !== s.drawer)) api.penalty([s.drawer], "sip", NOBODY(DRAW_WORDS[s.word]), { delay: 600 });
  else s.alone = true;
}

/** How long the word is, in Chinese: its characters, and the letters among them (深夜emo: 2 and 3). */
function zhLength(zh: string) {
  const chars = [...zh];
  return { zh: chars.filter((c) => /\p{Script=Han}/u.test(c)).length, latin: chars.filter((c) => /\p{Script=Latin}/u.test(c)).length };
}

/**
 * The hint, as the round runs down: from the start how long the word is (its characters, the English
 * as blanks, spaces and hyphens as they are: "___-_______" for All-nighter); from halfway its kind
 * (动物) and, in a long English word, a letter; for the last quarter a Chinese character too (unless
 * the word has only one) and another letter. A short English word shows its one letter only then.
 */
function hintOf(s: S, w: { zh: string; en: string }): NonNullable<DrawView["hint"]> {
  const step = s.phase === "draw" ? (s.hints ?? 0) : 0;
  const r = s.reveal ?? { zh: null, en: [] };
  const letters = r.en.length === 2 ? r.en.slice(0, step) : step >= 2 ? r.en : [];
  return {
    ...zhLength(w.zh),
    en: blanks(w.en, letters),
    step,
    kind: step >= 1 ? KIND_NAMES[kindOf(w.zh)] : null,
    zhShown: step >= 2 && r.zh !== null ? blanks(w.zh, [r.zh]) : null,
  };
}

export const draw: GameDef<S> = {
  id: "draw",
  min: 2,
  init(api) {
    const s: S = {
      phase: "pick",
      drawer: api.ids()[0],
      d: 1,
      word: null,
      endsAt: 0,
      guesses: [],
      solved: [],
      scores: {},
      round: 1,
      decks: { 1: deckOf(1, api), 2: deckOf(2, api), 3: deckOf(3, api) },
      order: api.ids(),
      left: null,
      rerolled: false,
    };
    deal(s, api);
    return s;
  },

  act(s, pid, g, api) {
    const host = api.isHost(pid);
    switch (g.x) {
      case "pick": {
        if (s.phase !== "pick" || (pid !== s.drawer && !host)) return;
        const choices = s.choices ?? [];
        // (one of the three, or nothing: a number out of range isn't rounded into one)
        const k = typeof g.k === "number" && Number.isInteger(g.k) && g.k >= 0 && g.k < choices.length ? g.k : null;
        const d = intIn(g.d, 1, 3) as D | null;
        let word: number | null = null;
        // the drawer's choice of the three; the host, for a drawer who's away, takes any of them
        // unseen; a phone from before the three words picks a difficulty, as it used to
        if (k !== null && pid === s.drawer && choices[k] !== undefined) word = choices[k];
        else if (g.any === true && choices.length) word = choices[api.int(choices.length)];
        else if (d !== null) {
          word = choices.find((i) => DRAW_WORDS[i]?.d === d) ?? null;
          if (word === null) {
            if (!s.decks[d].length) s.decks[d] = deckOf(d, api);
            word = s.decks[d].pop() ?? null;
          }
        }
        if (word === null || !DRAW_WORDS[word]) return;
        putBack(s, word);
        s.word = word;
        s.d = DRAW_WORDS[word].d as D;
        s.phase = "draw";
        s.endsAt = api.now + ROUND_MS;
        s.guesses = [];
        s.solved = [];
        s.left = null;
        s.close = [];
        s.alone = false;
        s.reveal = reveals(DRAW_WORDS[word], api);
        s.hints = 0;
        api.resetStrokes();
        api.timer("draw", s.endsAt);
        api.timer("hint1", s.endsAt - ROUND_MS / 2);
        api.timer("hint2", s.endsAt - ROUND_MS / 4);
        return;
      }
      case "guess": {
        // (players only: someone just watching, host or not, doesn't guess or score)
        if (s.phase !== "draw" || pid === s.drawer || s.solved.includes(pid) || s.word === null || !api.has(pid)) return;
        const text = clean(g.text, DRAW_GUESS_MAX);
        if (!text) return;
        const w = DRAW_WORDS[s.word];
        const n = (s.seq ?? 0) + 1;
        s.seq = n;
        if (drawMatches(text, w) || (s.close ?? []).some((c) => same(text, c))) {
          // (a right guess says who, never what)
          s.guesses.push({ pid, text: "", ok: true, n });
          solve(s, pid, api);
        } else {
          s.guesses.push({ pid, text, ok: false, n, ...(drawNear(text, w) ? { near: true } : {}) });
        }
        if (s.guesses.length > 40) s.guesses = s.guesses.slice(-40);
        return;
      }
      case "accept": {
        // the drawer counts a guess that's close enough (时钟 for 钟表, plane for Airplane): everyone who
        // typed it got it, in the order they typed it, and so does anyone who types it from now on
        if (s.phase !== "draw" || pid !== s.drawer) return;
        const text = clean(g.text, DRAW_GUESS_MAX);
        if (!text || !s.guesses.some((x) => !x.ok && x.text === text)) return;
        s.close = [...(s.close ?? []), text];
        const now: string[] = [];
        const kept: S["guesses"] = [];
        for (const x of s.guesses) {
          if (x.ok || !same(x.text, text)) kept.push(x);
          // (it's now a right answer, so it no longer shows: typed again by someone who has it, or by
          // someone who has left or is just watching, it goes)
          else if (x.pid !== s.drawer && api.has(x.pid) && !s.solved.includes(x.pid) && !now.includes(x.pid)) {
            // (the same guess, now a right one: it keeps its number)
            kept.push({ pid: x.pid, text: "", ok: true, n: x.n });
            now.push(x.pid);
          }
        }
        s.guesses = kept;
        for (const who of now) if (s.phase === "draw") solve(s, who, api);
        return;
      }
      case "reroll": {
        // three other words, once a turn
        if (s.phase !== "pick" || pid !== s.drawer || s.rerolled) return;
        deal(s, api);
        s.rerolled = true;
        return;
      }
      case "giveup": {
        if (s.phase !== "draw" || (pid !== s.drawer && !host)) return;
        endRound(s, api, false);
        return;
      }
      case "next": {
        if (s.phase !== "result" || (pid !== s.drawer && !host)) return;
        // (when the drawer left mid-round, `drawer` already holds whoever draws next)
        nextRound(s, s.left ? s.drawer : api.next(s.drawer), api);
        return;
      }
    }
  },

  timer(s, key, _d, api) {
    if (key === "draw") endRound(s, api, true);
    else if ((key === "hint1" || key === "hint2") && s.phase === "draw") {
      // more of the hint goes up: the kind halfway, a character with a quarter to go
      s.hints = key === "hint1" ? 1 : 2;
      api.fx("reveal");
    }
  },

  join(s, _pid, api) {
    s.order = api.ids();
  },

  leave(s, pid, api) {
    // (the seat is already gone, or just watching now: api.ids() no longer has pid)
    if (s.drawer === pid) {
      const next = after(s, pid, api);
      if (s.phase === "draw") {
        // the round ends without a penalty: the word goes up, then it's the next one's turn
        s.phase = "result";
        for (const key of CLOCKS) api.clear(key);
        s.left = pid;
        s.drawer = next;
      } else if (s.phase === "result" && !s.left) {
        // their round was over (and its penalty given): the one who'd move the game on is gone, so move on
        nextRound(s, next, api);
      } else {
        // choosing a word, or the one due to draw next after a drawer left: the turn passes on,
        // with three words of their own
        s.drawer = next;
        if (s.phase === "pick") {
          deal(s, api);
          s.rerolled = false;
        }
      }
    } else if (s.phase === "draw") {
      // a guesser left: if everyone still guessing has got it, or nobody is left to guess, the round
      // is done (with nobody to guess, the drawer isn't penalized for nobody getting it)
      const guessers = api.ids().filter((id) => id !== s.drawer);
      if (guessers.every((id) => s.solved.includes(id))) endRound(s, api, false);
    }
    s.order = api.ids();
  },

  canStroke(s, pid) {
    return s.phase === "draw" && pid === s.drawer;
  },

  view(s, pid): DrawView {
    const w = s.word !== null ? DRAW_WORDS[s.word] : null;
    const showWord = !!w && (s.phase === "result" || (s.phase === "draw" && pid === s.drawer));
    return {
      id: "draw",
      phase: s.phase,
      drawer: s.drawer,
      d: s.d,
      endsAt: s.endsAt,
      hint: w ? hintOf(s, w) : null,
      word: showWord && w ? { zh: w.zh, en: w.en } : null,
      // "nearly right" is for the one who typed it, and the drawer (who can count it); the others would
      // learn too much from it
      guesses: s.guesses.map(({ near, ...x }) => (near && (x.pid === pid || pid === s.drawer) ? { ...x, near } : x)),
      solved: s.solved,
      scores: s.scores,
      round: s.round,
      left: s.left ?? null,
      alone: !!s.alone,
      choices:
        s.phase === "pick" && pid === s.drawer
          ? (s.choices ?? []).flatMap((i) => (DRAW_WORDS[i] ? [{ zh: DRAW_WORDS[i].zh, en: DRAW_WORDS[i].en, d: DRAW_WORDS[i].d }] : []))
          : null,
      rerolled: !!s.rerolled,
    };
  },
};
