/*
 * 我从来没有 on one phone, as a table (PromptDecks.tsx draws it): the card on top; the one under it,
 * dealt already, so its color shows and it comes up as the top one is pulled away; who has been
 * tapped; and everything counted so far. Each move gives back a new table and leaves the old one
 * alone, so a card thrown by mistake can come back exactly as it was.
 */
import { askFor, CARDS, catAt, DEPTH, isHot, isTonights, LISTED, type Cat, type Fest, type Mode, type Prompt } from "../data/prompts";
import type { T } from "../i18n";
import { shuffle } from "../lib/random";
import type { PromptsTally } from "../shared/protocol";
import { awardsOf, counted, deal, fold, hasWho, joinIn, pickWho, twistFor, WHO_MIN, type Fingers, type Twist } from "../shared/prompts";

/** What lies in the stack. */
export type Dealt = {
  /** its place in tonight's stack: each one that comes up is higher than the last */
  key: number;
  /** a card to read; the deck's cover, before the first one; 中场战报, the titles so far; 全家版's stage, for whoever has no fingers left */
  kind: "card" | "cover" | "titles" | "show";
  card: Prompt | null;
  /** its place in CARDS[mode], when it's the deck's own */
  at: number | null;
  from: "deck" | "own" | "ai";
  /** 点名卡: the player it names */
  who: string | null;
  twist: Twist | null;
};

/** How this table plays (`fest`: 限定, whose cards come up tonight, if any; `custom`: its penalty is one of its own, not a drink). */
export type House = { packs: readonly Cat[]; fest?: Fest | null; fingers: Fingers; twists: boolean; players: readonly string[]; custom?: boolean };

/** What the card that's up came to: who drinks, how many sips, and whether they were the only one or the whole table; 追问: what they're asked. */
export type Paid = { who: string[]; times: number; kind: "some" | "only" | "all"; ask?: T; /** 替罪羊: everyone it was drawn from */ of?: string[] };

export type Table = {
  mode: Mode;
  /** cards read so far, with the one that's up */
  n: number;
  up: Dealt;
  next: Dealt;
  /** who has been tapped on the card that's up */
  picked: string[];
  paid: Paid | null;
  /** sips so far, per player */
  drinks: Record<string, number>;
  /** 数手指: fingers folded, and who has just folded their last one (this game is over until 再来一局) */
  lost: Record<string, number>;
  out: string[];
  /** for the titles */
  tally: Record<string, PromptsTally>;
  /** per game, the places in CARDS not dealt yet (every 分类; dealt from the end) */
  piles: Record<Mode, number[]>;
  /** how long each list was when its pile was laid (none on a table kept from before 12-25: LISTED) */
  listed?: Record<Mode, number>;
  /** the places of the cards this phone had met before tonight: they come once the others have */
  met?: Record<Mode, readonly number[]>;
  /** the table's own cards and the AI's, waiting their turn */
  own: Record<Mode, Prompt[]>;
  ai: Record<Mode, Prompt[]>;
  /** as of the card that's up: the player the last 点名卡 named, how long ago the last 加料卡 was and which, and the last 战报 */
  lastWho: string | null;
  twistAgo: number;
  lastTwist: Twist | null;
  titlesAgo: number;
  /** 追问: what has been asked tonight */
  asked?: readonly string[];
};

/** 中场战报: a gold card with the titles so far, once this many cards have gone by. */
export const TITLES_EVERY = 15;

type Dice = () => number;

/** The card after `t.up`. Whatever it's drawn from comes back one card shorter; `t` itself isn't touched. */
function dealt(t: Omit<Table, "next">, key: number, house: House, random: Dice): Pick<Table, "next" | "piles" | "own" | "ai"> {
  const { mode } = t;
  const rest = { piles: t.piles, own: t.own, ai: t.ai };
  const blank: Dealt = { key, kind: "card", card: null, at: null, from: "deck", who: null, twist: null };
  if (!house.fingers && t.titlesAgo >= TITLES_EVERY && awardsOf(house.players, t.tally).length > 1) return { ...rest, next: { ...blank, kind: "titles" } };
  const n = t.n + 1;
  const twist = house.twists && !house.fingers ? twistFor(n, t.twistAgo + 1, t.lastTwist, { mode, players: house.players.length, hot: isHot(house.packs), custom: house.custom }, random) : null;
  // what the AI wrote for tonight comes first; the table's own cards take turns with the deck's, so nobody can tell which is coming
  if (t.ai[mode].length) {
    const [card, ...ai] = t.ai[mode];
    return { ...rest, ai: { ...t.ai, [mode]: ai }, next: { ...blank, card, from: "ai", twist } };
  }
  if (t.own[mode].length && t.up.from !== "own") {
    const [card, ...own] = t.own[mode];
    return { ...rest, own: { ...t.own, [mode]: own }, next: { ...blank, card, from: "own", twist } };
  }
  const cards = CARDS[mode];
  const pile = [...t.piles[mode]];
  // 点名卡 only with three or more players: the one named sits the card out
  const named = house.players.length >= WHO_MIN;
  const cat = (i: number) => catAt(cards[i], house.packs);
  const met = new Set(t.met?.[mode]);
  const at = deal(pile, cards, house.packs, shuffle, t.up.at, (i) => named || !hasWho(cards[i]), { n, depth: (i) => DEPTH[cat(i)], random, met: (i) => (met.has(i) ? 1 : 0), tonight: (i) => isTonights(cards[i], house.packs, house.fest ?? null) });
  const who = hasWho(cards[at]) ? pickWho(house.players, t.lastWho, random) : null;
  const card = cat(at) === cards[at].cat ? cards[at] : { ...cards[at], cat: cat(at) };
  return { ...rest, piles: { ...t.piles, [mode]: pile }, next: { ...blank, card, at, who, twist: who ? null : twist } };
}

const lengths = (): Record<Mode, number> => ({ never: CARDS.never.length, likely: CARDS.likely.length });
/** A table this phone kept from before: the cards written since join its piles. */
export function kept(t: Table, random: Dice = Math.random): Table {
  const now = lengths();
  const was = t.listed ?? LISTED;
  if (was.never === now.never && was.likely === now.likely) return t;
  const more = (m: Mode) => {
    const pile = [...t.piles[m]];
    joinIn(pile, was[m], now[m], (n) => Math.min(n - 1, Math.floor(random() * n)));
    return pile;
  };
  return { ...t, listed: now, piles: { never: more("never"), likely: more("likely") } };
}

const cover = (key: number): Dealt => ({ key, kind: "cover", card: null, at: null, from: "deck", who: null, twist: null });

/** A new night: the deck's cover up, the first card under it. `met`: what this phone has met on others. */
export function lay(mode: Mode, house: House, piles: Record<Mode, number[]>, own: Record<Mode, Prompt[]>, random: Dice = Math.random, met?: Table["met"]): Table {
  const t: Omit<Table, "next"> = {
    mode,
    n: 0,
    up: cover(0),
    picked: [],
    paid: null,
    drinks: {},
    lost: {},
    out: [],
    tally: {},
    piles,
    listed: lengths(),
    ...(met && { met }),
    own,
    ai: { never: [], likely: [] },
    lastWho: null,
    twistAgo: 0,
    lastTwist: null,
    titlesAgo: 0,
  };
  return { ...t, ...dealt(t, 1, house, random) };
}

/** The top card goes, the one under it comes up, and another is dealt under that. */
export function turn(t: Table, house: House, random: Dice = Math.random): Table {
  const up = t.next;
  const after = {
    ...t,
    up,
    n: t.n + (up.kind === "card" ? 1 : 0),
    picked: [],
    paid: null,
    lastWho: up.who ?? t.lastWho,
    twistAgo: up.kind !== "card" ? t.twistAgo : up.twist ? 0 : t.twistAgo + 1,
    lastTwist: up.twist ?? t.lastTwist,
    titlesAgo: up.kind === "titles" ? 0 : t.titlesAgo + 1,
  };
  return { ...after, ...dealt(after, up.key + 1, house, random) };
}

/** Tap someone in or out. Never whoever a 点名卡 names, and nobody once the card has been paid for. */
export function tap(t: Table, id: string): Table {
  if (t.up.kind !== "card" || t.paid || id === t.up.who) return t;
  return { ...t, picked: t.picked.includes(id) ? t.picked.filter((x) => x !== id) : [...t.picked, id] };
}

/** Whoever has been tapped drinks: the sips, the titles and the fingers are counted. */
export function pay(t: Table, house: House, random: Dice = Math.random): Table {
  const { up } = t;
  if (up.kind !== "card" || t.paid) return t;
  const playing = house.players.filter((id) => id !== up.who);
  const tapped = playing.filter((id) => t.picked.includes(id));
  if (!tapped.length) return t;
  // 替罪羊: one of them, by lot, drinks for all (the titles still count everyone who has)
  const who = up.twist === "one" ? [tapped[Math.min(tapped.length - 1, Math.floor(random() * tapped.length))]] : tapped;
  const never = t.mode === "never";
  const times = up.twist === "double" || up.twist === "one" ? 2 : 1;
  const ask = up.twist === "ask" ? askFor(t.mode, up.card?.cat, t.asked ?? [], random) : undefined;
  const drinks = { ...t.drinks };
  for (const id of who) drinks[id] = (drinks[id] ?? 0) + times;
  // for the titles: 反转 taps whoever hasn't, and 连坐 taps whoever they dragged along too
  const did = up.twist === "pair" ? [] : up.twist === "flip" ? (never ? playing.filter((id) => !tapped.includes(id)) : []) : tapped;
  let tally = counted(t.tally, did, never ? "y" : "v");
  if (never && did.length === 1 && playing.length >= 3) tally = counted(tally, did, "o");
  let { lost } = t;
  let out: string[] = [];
  if (house.fingers) {
    ({ lost, out } = fold(t.lost, who, house.fingers));
    if (out.length) tally = counted(tally, out, "x");
  }
  const table = never && up.twist !== "pair" && up.twist !== "one" && playing.length >= 3;
  const kind = table && who.length === 1 ? "only" : table && who.length === playing.length ? "all" : "some";
  return { ...t, drinks, tally, lost, out, paid: { who, times, kind, ...(ask && { ask }), ...(up.twist === "one" && { of: tapped }) }, ...(ask && { asked: [...(t.asked ?? []), ask.zh] }) };
}

/** The card under the top one goes back, and another is dealt under these rules. */
function redealt(t: Table, house: House, random: Dice): Table {
  const { mode, next } = t;
  const back = { ...t };
  if (next.from === "deck" && next.at !== null) back.piles = { ...t.piles, [mode]: [...t.piles[mode], next.at] };
  if (next.from !== "deck" && next.card) back[next.from] = { ...t[next.from], [mode]: [next.card, ...t[next.from][mode]] };
  return { ...back, ...dealt(back, next.key, house, random) };
}

/** The rules changed: the card that's up stays, and the one under it too unless it no longer fits. */
export function fit(t: Table, house: House, random: Dice = Math.random): Table {
  const { next } = t;
  const comes = (card: Prompt) => (card.season ? isTonights(card, house.packs, house.fest ?? null) : house.packs.includes(card.cat));
  const stale = (next.from === "deck" && !!next.card && !comes(next.card)) || (!!next.twist && (!house.twists || !!house.fingers)) || (next.kind === "titles" && !!house.fingers);
  return stale ? redealt(t, house, random) : t;
}

/** New cards from the table or the AI: they come up right after this one. */
export function slip(t: Table, from: "own" | "ai", mode: Mode, cards: readonly Prompt[], house: House, random: Dice = Math.random): Table {
  const with_ = { ...t, [from]: { ...t[from], [mode]: [...t[from][mode], ...cards] } };
  return mode === t.mode && t.next.from === "deck" ? redealt(with_, house, random) : with_;
}

/** One of the table's own cards has been torn up: it doesn't come any more (if it's up, it stays till it's read). */
export function tear(t: Table, mode: Mode, text: string, house: House, random: Dice = Math.random): Table {
  const own = { ...t.own, [mode]: t.own[mode].filter((c) => c.zh !== text) };
  if (mode === t.mode && t.next.from === "own" && t.next.card?.zh === text) return { ...t, ...dealt({ ...t, own }, t.next.key, house, random) };
  return { ...t, own };
}

/** The other game, from its cover. The sips and the titles carry on. */
export function swap(t: Table, mode: Mode, house: House, random: Dice = Math.random): Table {
  const { next } = t;
  const back = next.from === "deck" && next.at !== null ? { ...t.piles, [t.mode]: [...t.piles[t.mode], next.at] } : t.piles;
  const kept = next.from !== "deck" && next.card ? { [next.from]: { ...t[next.from], [t.mode]: [next.card, ...t[next.from][t.mode]] } } : {};
  // someone had run out of fingers: the other way to play is a new game, with everyone's back up
  const fresh = t.out.length ? { lost: {}, out: [], tally: {} } : {};
  const after = { ...t, ...kept, ...fresh, mode, piles: back, up: cover(next.key + 1), picked: [], paid: null };
  return { ...after, ...dealt(after, next.key + 2, house, random) };
}

/** A card for the end of a game, over whatever comes next. */
function closing(t: Table, kind: "titles" | "show", card: Prompt | null = null): Table {
  const key = t.next.key;
  return { ...t, up: { ...cover(key + 1), kind, card }, next: { ...t.next, key: key + 2 }, picked: [], paid: null };
}
/** 数手指 is over: the card makes way for the gold one, with who's out and everyone's titles. */
export const crown = (t: Table) => closing(t, "titles");
/** At a family table whoever is out is called on stage first, with a little act to do (data/prompts.ts, SHOWS). */
export const stage = (t: Table, act: T) => closing(t, "show", { zh: act.zh, en: act.en, cat: "home" });

/** 再来一局, after someone ran out of fingers: everyone's come back up and the titles start over. */
export function again(t: Table, house: House, random: Dice = Math.random): Table {
  return turn({ ...t, lost: {}, out: [], tally: {} }, house, random);
}
