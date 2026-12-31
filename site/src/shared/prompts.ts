/*
 * 我从来没有's rules that one phone (games/PromptDecks.tsx) and the online rooms
 * (engine/games/prompts.ts) share: 数手指, the classic way to play it (everyone starts with five or
 * ten fingers and folds one each time they're caught; the first to run out loses), and the titles
 * at the end of a game. A family table (data/prompts.ts, `isFamily`) always counts them: a finger is
 * all a card costs there.
 */
import type { PromptsTally } from "./protocol";

/** 数手指: how many fingers each player starts with; 0 is not counting. */
export const FINGERS = [0, 5, 10] as const;
export type Fingers = (typeof FINGERS)[number];
export const asFingers = (n: unknown): Fingers => (n === 5 || n === 10 ? n : 0);
/** What a family table starts with, and what it can pick (few enough that a game is over before anyone small is bored). */
export const FAMILY_FINGERS: Fingers = 5;
export const familyFingers = FINGERS.filter((f) => f > 0);

/** Each of `who` folds a finger; `out` is who of them has none left. */
export function fold(lost: Readonly<Record<string, number>>, who: readonly string[], fingers: number): { lost: Record<string, number>; out: string[] } {
  const next = { ...lost };
  for (const id of who) next[id] = (next[id] ?? 0) + 1;
  return { lost: next, out: fingers > 0 ? who.filter((id) => next[id] >= fingers) : [] };
}

export const fingersLeft = (fingers: number, lost: Readonly<Record<string, number>>, id: string) => Math.max(0, fingers - (lost[id] ?? 0));

/** One more of `key` for each of `ids`. */
export function counted(tally: Readonly<Record<string, PromptsTally>>, ids: readonly string[], key: keyof PromptsTally): Record<string, PromptsTally> {
  const next = { ...tally };
  for (const id of ids) next[id] = { ...next[id], [key]: (next[id]?.[key] ?? 0) + 1 };
  return next;
}

export type PromptsAward = { key: string; zh: string; en: string; who: string[]; n: number };

/**
 * 这局小结: who had done the most, who was most often the only one, the cleanest record (once a few
 * cards have caught people), the table's favorite pick in 谁最有可能, who ran out of fingers. Only
 * what happened shows; ties name everyone tied.
 */
export function awardsOf(people: readonly string[], tally: Readonly<Record<string, PromptsTally>>): PromptsAward[] {
  const of = (k: keyof PromptsTally) => (id: string) => tally[id]?.[k] ?? 0;
  const top = (key: keyof PromptsTally, zh: string, en: string): PromptsAward[] => {
    const n = Math.max(0, ...people.map(of(key)));
    return n > 0 ? [{ key, zh, en, n, who: people.filter((id) => of(key)(id) === n) }] : [];
  };
  const y = of("y");
  const most = Math.max(0, ...people.map(y));
  const least = Math.min(...people.map(y));
  const caught = people.reduce((sum, id) => sum + y(id), 0);
  const clean: PromptsAward[] =
    people.length > 1 && caught >= 3 && least < most ? [{ key: "clean", zh: "最清白", en: "Cleanest record", n: least, who: people.filter((id) => y(id) === least) }] : [];
  return [
    ...top("y", "最有故事的人", "Most stories to tell"),
    ...top("o", "独一份", "The only one who had"),
    ...clean,
    ...top("v", "众望所归", "The table's top pick"),
    ...top("x", "手指最先弯完", "Out of fingers first"),
  ];
}

/**
 * 越玩越深: how deep the `n`th card of a game wants to be (DEPTH in data/prompts.ts: 1 is 日常, 4 is
 * 辣, 5 is 特辣). It starts in the shallows, gets to the bottom by the twentieth or so, and every fourth
 * card comes up for air. A table that asked for 辣 (`hot` 1) starts a step further down, one that asked
 * for 特辣 (2) two steps, and goes all the way.
 */
export const depthAt = (n: number, hot: 0 | 1 | 2 = 0) => (n % 4 === 3 ? 1.5 : Math.min(hot === 2 ? 5 : 4, 1 + hot + n / 6));
const heatOf = (packs: readonly string[]): 0 | 1 | 2 => (packs.includes("extreme") ? 2 : packs.includes("spicy") ? 1 : 0);
/** How many of the next cards that fit are looked at for one of the right depth (a few would soon be only those passed over). */
const LOOK = 40;
/**
 * How a game picks among them: how many cards it has dealt, how deep each place in the list goes, and its dice. `met`: how
 * many here have met the card there on another night. `tonight`: whether it's one of 限定's that comes at this table tonight.
 */
export type Pace = { n: number; depth: (i: number) => number; random?: () => number; met?: (i: number) => number; tonight?: (i: number) => boolean };

/** What `deal` needs to know of a card. */
type Listed = { cat: string; fam?: string; off?: boolean; season?: string };
/** Dealt at this table: by its own 分类, or as what it counts as at a family one (data/prompts.ts, `fam`). (限定's have a rule of their own there, `isTonights`.) */
export const suits = (card: Listed, packs: readonly string[]) => !card.season && (packs.includes(card.cat) || (!!card.fam && packs.includes(card.fam)));
/** 限定: one card in this many is the feast's, from the first of either way to play. */
export const FEST_EVERY = 3;
/** The same for cards in a row (谁干的's, to look through): one of `theirs` and then the others, for as long as there are any of theirs. */
export function woven<X>(theirs: readonly X[], others: readonly X[]): X[] {
  const row: X[] = [];
  const [a, b] = [[...theirs].reverse(), [...others].reverse()];
  while (a.length || b.length) row.push(((row.length % FEST_EVERY === 0 && a.length) || !b.length ? a : b).pop()!);
  return row;
}

/**
 * 分类: the next card for the categories in `packs`. `pile` holds the places (in `cards`) not dealt
 * yet, of every category, dealt from the end; the card comes out of it. Once it holds none of
 * `packs`, those cards are shuffled back in first (all but `current`, unless that's the only one).
 * `allow` can rule cards out for now (点名卡 with too few players): they stay in the pile. A card
 * that's been put away (`off`) is never dealt. With `pace` it's one of the next few, the likelier
 * the nearer it is to how deep the game is by now; and never one somebody here has met while there's
 * one nobody has. On a feast's nights every third to leave the pile is one of its own, from the first, as long as
 * there's one nobody here has met.
 */
export function deal(
  pile: number[],
  cards: readonly Listed[],
  packs: readonly string[],
  shuffle: <X>(a: readonly X[]) => X[],
  current: number | null = null,
  allow: (i: number) => boolean = () => true,
  pace?: Pace,
): number {
  const festive = (i: number) => !!cards[i] && !!pace?.tonight?.(i) && allow(i);
  const dealt = () => {
    const left = new Set(pile);
    return cards.filter((c, i) => !c.off && !left.has(i)).length;
  };
  const fest = !!pace?.tonight && dealt() % FEST_EVERY === 0 && pile.some((i) => festive(i) && !pace.met?.(i));
  const fits = (i: number) => (fest ? festive(i) : !!cards[i] && !cards[i].off && suits(cards[i], packs) && allow(i));
  const coming = () => {
    let at: number[] = [];
    let least = Infinity;
    for (let k = pile.length - 1; k >= 0 && (least > 0 || at.length < (pace ? LOOK : 1)); k--) {
      if (!fits(pile[k])) continue;
      const met = pace?.met?.(pile[k]) ?? 0;
      if (met < least) {
        least = met;
        at = [];
      }
      if (met === least && at.length < (pace ? LOOK : 1)) at.push(k);
    }
    return at;
  };
  let next = coming();
  if (!next.length) {
    const all = cards.map((_, i) => i).filter((i) => fits(i) && !pile.includes(i));
    const back = all.filter((i) => i !== current);
    pile.push(...shuffle(back.length ? back : all));
    next = coming();
  }
  let pick = next[0];
  if (pace && next.length > 1) {
    const want = depthAt(pace.n, heatOf(packs));
    // (far too deep for now isn't dealt at all, while there's anything else)
    const weight = next.map((k) => (pace.depth(pile[k]) - want > 2 ? 0 : Math.exp(-0.7 * Math.abs(pace.depth(pile[k]) - want))));
    let roll = (pace.random ?? Math.random)() * weight.reduce((sum, w) => sum + w, 0);
    pick = next.find((_, j) => (roll -= weight[j]) < 0) ?? pick;
  }
  return pile.splice(pick, 1)[0];
}

/**
 * A pile knows the cards its list had when it was laid, and a table can go on for days: the ones written since
 * (places `from` up to `to`) join it, anywhere among those left. `int(n)`: a number under n.
 */
export function joinIn(pile: number[], from: number, to: number, int: (n: number) => number) {
  for (let i = from; i < to; i++) if (!pile.includes(i)) pile.splice(int(pile.length + 1), 0, i);
}

/*
 * 没见过的先来: a phone remembers the cards it has met (games/promptsRules.ts), on whichever night and at
 * whichever table. At an online one everybody's phone says which, once a game and by place only, and the
 * deal goes to the cards the fewest people here have met (`met` above).
 */
/** Places in a list of `size`, a bit each: some 160 letters for the longest list. */
export function packPlaces(places: readonly number[], size: number): string {
  const bits = new Uint8Array(Math.ceil(size / 8));
  for (const i of places) if (i >= 0 && i < size) bits[i >> 3] |= 1 << (i & 7);
  return btoa(String.fromCharCode(...bits));
}
/** The places in it; none when it isn't one of those (it comes from a phone). */
export function placesIn(packed: unknown, size: number): number[] {
  if (typeof packed !== "string" || packed.length > 2000) return [];
  let bits = "";
  try {
    bits = atob(packed);
  } catch {
    return [];
  }
  const places: number[] = [];
  for (let i = 0; i < size && i >> 3 < bits.length; i++) if ((bits.charCodeAt(i >> 3) >> (i & 7)) & 1) places.push(i);
  return places;
}
/** How many here have met each card, a digit a place (nine is nine or more), with one more for each of `places`. */
export function metBy(met: string | undefined, places: readonly number[], size: number): string {
  const many = [...(met ?? "").padEnd(size, "0")].map(Number);
  for (const i of places) many[i] = Math.min(9, many[i] + 1);
  return many.join("");
}

/** How many of `packs`' cards are still in `pile`. */
export const leftIn = (pile: readonly number[], cards: readonly Listed[], packs: readonly string[], allow: (i: number) => boolean = () => true) =>
  pile.filter((i) => !!cards[i] && !cards[i].off && suits(cards[i], packs) && allow(i)).length;

/*
 * 加料卡: now and then a card comes with a twist (its words are in games/PromptTwist.tsx). Some change who drinks.
 * 双倍: two sips. 反转: the other way round, whoever hasn't (谁最有可能: point at who's least likely). 连坐: whoever has
 * takes someone down with them. 替罪羊: one of them, by lot, drinks two for all of them. 最慢: the last to choose drinks
 * too. The others give whoever it lands on something to do as well. 追问: a question (data/prompts.ts, ASKS), or
 * another sip. 三个词: the story in three words. 对视: ten seconds of looking at somebody, and whoever laughs first drinks
 * again. 交杯: with somebody, arms linked. 换座: they swap seats with somebody.
 */
export const TWISTS = ["double", "flip", "pair", "one", "last", "ask", "words", "eyes", "arms", "seat"] as const;
export type Twist = (typeof TWISTS)[number];
/** A table, as far as a twist cares: `hot` with 辣 or 特辣 on, `online` with a phone each, `custom` with a penalty of its own instead of a drink. */
export type TwistAt = { mode: "never" | "likely"; players: number; hot?: boolean; online?: boolean; custom?: boolean };
/** Where some of them can't come: connecting two people takes three, one phone can't tell who was slow, and phones answering in secret can't drag anybody in. */
const COMES: Partial<Record<Twist, (at: TwistAt) => boolean>> = {
  pair: (at) => at.players >= 3 && !at.online,
  one: (at) => at.players >= 3 && at.mode === "never",
  last: (at) => at.players >= 3 && !!at.online,
  eyes: (at) => at.players >= 3,
  arms: (at) => at.players >= 3 && !!at.hot && !at.custom,
  seat: (at) => at.players >= 4,
};
/** Those with more to it than drinking: there's a line to read once it's known who. */
export const hasMore = (t: Twist | null) => !!t && !["double", "flip", "pair", "last"].includes(t);
/** 追问 is never the same twice, so it comes twice as often as the others. */
const OFTEN: readonly Twist[] = ["ask"];
/** None in the first few cards, and a few plain ones between two of them: about one card in five. */
const TWIST_FROM = 4;
const TWIST_GAP = 3;
const TWIST_ODDS = 0.36;

/** The twist card number `n` comes with, if any. `since`: how many cards ago the last one was; `last`: which it was. */
export function twistFor(n: number, since: number, last: Twist | null, at: TwistAt, random: () => number = Math.random): Twist | null {
  if (n < TWIST_FROM || since < TWIST_GAP || random() >= TWIST_ODDS) return null;
  const pool = [...TWISTS, ...OFTEN].filter((t) => t !== last && (COMES[t]?.(at) ?? true));
  return pool[Math.min(pool.length - 1, Math.floor(random() * pool.length))];
}
/** A phone still on the page from before 12-25 knows these two (online). */
export const oldTwist = (t: Twist | null | undefined): "double" | "flip" | null => (t === "double" || t === "flip" ? t : null);

/** Online the answers flip one by one: when the last of `n` players' has (ms; the phones and the big screen count the same). */
export const PROMPTS_FLIP = 110;
export const promptsFlips = (n: number) => 260 + PROMPTS_FLIP * n;
/** 替罪羊: the light takes this long to find whoever it is (ms; the phones, the big screen and the stamp count the same). */
export const PROMPTS_LOT = 2000;
/** How many it stops at on the way, and how long it stays on the last. */
const LOT_STEPS = 13;
const LOT_HOLD = 450;
/** Its way round `among`, from `at` to `till` on each, slower and slower, the last of them `it`. */
export function lotRun(among: readonly string[], it: string): { id: string; at: number; till: number }[] {
  const from = Math.max(0, among.indexOf(it)) + LOT_STEPS * among.length;
  const long = Array.from({ length: LOT_STEPS - 1 }, (_, k) => 1 + 3 * (k / LOT_STEPS) ** 2);
  const unit = (PROMPTS_LOT - LOT_HOLD) / long.reduce((sum, x) => sum + x, 0);
  let at = 0;
  return Array.from({ length: LOT_STEPS }, (_, k) => {
    const step = { id: among[(from - (LOT_STEPS - 1 - k)) % among.length], at, till: at + (long[k] === undefined ? LOT_HOLD : long[k] * unit) };
    at = step.till;
    return step;
  });
}
/** 全家版 online: so long after the last face has turned, whoever folded their last finger is called on stage (ms). */
export const PROMPTS_STAGE = 2000;

/** How much a card people write themselves holds: forty Chinese characters, or eighty letters (the longest of the deck's own). */
export const CARD_ROOM = 40;
const takes = (c: string) => (/[⺀-￯“”…—]/.test(c) || c > "\uffff" ? 1 : 0.5);
export const roomTaken = (text: string) => Math.ceil([...text].reduce((n, c) => n + takes(c), 0));
/** As much of it as a card holds. */
export function fitCard(text: string): string {
  let room = CARD_ROOM;
  let kept = "";
  for (const c of text) {
    room -= takes(c);
    if (room < 0) break;
    kept += c;
  }
  return kept.trim();
}

/*
 * 点名卡: a card with {who} names a player at the table, picked when it's dealt. That player sits
 * the card out (they don't answer 我从来没有, and nobody can pick them in 谁最有可能), so these
 * cards are dealt only with three or more players.
 */
export const WHO = "{who}";
export const hasWho = (c: { zh: string } | undefined | null) => !!c && c.zh.includes(WHO);
export const WHO_MIN = 3;

/** The named player's name in a card's line; in Chinese a Latin name gets a space each side. */
export function fillWho(text: string, name: string, lang: "zh" | "en"): string {
  if (!text.includes(WHO)) return text;
  const spaced = lang === "zh" && /^[\x20-\x7e]/.test(name) && /[\x20-\x7e]$/.test(name);
  return text
    .replace(WHO, spaced ? ` ${name} ` : name)
    .replace(/^ | $/g, "")
    .replace(/ {2,}/g, " ");
}

/** A player to name, not the one named last time if anyone else will do. */
export function pickWho(ids: readonly string[], last: string | null, random: () => number = Math.random): string | null {
  const pool = ids.length > 1 ? ids.filter((id) => id !== last) : [...ids];
  return pool.length ? pool[Math.floor(random() * pool.length)] : null;
}
