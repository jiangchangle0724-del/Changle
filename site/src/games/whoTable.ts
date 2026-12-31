/*
 * 谁干的 on one phone, as a table (WhoDecks.tsx draws it; shared/whodid.ts has what both ways of playing it share).
 * The phone goes round: each in turn hands in something they've done, for nobody else to see. Then it lies in the
 * middle: one is read out, everyone points at once, and whoever was pointed at is tapped. Each move gives back a
 * new table and leaves the old one alone.
 */
import { CARDS, catAt, type Cat, type Fest } from "../data/prompts";
import { payers, type How, type WhoTally } from "../shared/whodid";

export type Deed = { id: number; by: string; zh: string; en: string; at?: number; cat?: Cat; /** one of 限定's: it's read out with words of its own */ season?: Fest };
export type Told = { how: How; by: string | null; /** nobody pointed at these */ left: string[] };
export type WhoTable = {
  /** `pass`: on its way to whoever is next; `pick`: in their hands; `middle`: everyone is in, and it goes on the table */
  phase: "cover" | "pass" | "pick" | "middle" | "guess" | "told" | "over";
  /** whose turn it is to hand something in: their place among the players */
  turn: number;
  pile: Deed[];
  up: Deed | null;
  /** how many have been read out this round */
  n: number;
  /** everyone somebody pointed at */
  pointed: string[];
  told: Told | null;
  cold: Deed[];
  tally: Record<string, WhoTally>;
  /** sips so far, per player */
  drinks: Record<string, number>;
  /** the deck's own that have been handed in tonight, by their place: they don't come by again */
  used: number[];
  seq: number;
};

type Dice = () => number;

export const newTable = (was?: WhoTable): WhoTable => ({ phase: "cover", turn: 0, pile: [], up: null, n: 0, pointed: [], told: null, cold: [], tally: {}, drinks: was?.drinks ?? {}, used: was?.used ?? [], seq: was?.seq ?? 0 });

export const begin = (t: WhoTable): WhoTable => ({ ...t, phase: "pass", turn: 0 });
/** It's in their hands. */
export const mine = (t: WhoTable): WhoTable => (t.phase === "pass" ? { ...t, phase: "pick" } : t);
const round = (t: WhoTable, players: readonly string[]): WhoTable => ({ ...t, turn: t.turn + 1, phase: t.turn + 1 < players.length ? "pass" : "middle" });
/** Not them, this round: the phone goes on. */
export const skip = (t: WhoTable, players: readonly string[]): WhoTable => (t.phase === "pass" || t.phase === "pick" ? round(t, players) : t);
/** They hand in one of the deck's own, or something in their own words; and the phone goes on. */
export function handIn(t: WhoTable, players: readonly string[], what: { at: number } | { text: string }, packs: readonly Cat[]): WhoTable {
  const by = players[t.turn];
  if (t.phase !== "pick" || !by) return t;
  const card = "at" in what ? CARDS.never[what.at] : null;
  if (!card && !("text" in what && what.text)) return t;
  const deed: Deed = { id: t.seq + 1, by, ...(card ? { zh: card.zh, en: card.en, at: (what as { at: number }).at, cat: catAt(card, packs), ...(card.season && { season: card.season }) } : { zh: (what as { text: string }).text, en: (what as { text: string }).text }) };
  return round({ ...t, pile: [...t.pile, deed], used: card ? [...t.used, deed.at!] : t.used, seq: deed.id }, players);
}
/** Whoever has just handed something in still has the phone: nobody has said they've got it. */
export const canTakeBack = (t: WhoTable, players: readonly string[]) => (t.phase === "pass" || t.phase === "middle") && t.turn > 0 && t.pile.at(-1)?.by === players[t.turn - 1];
/** Thrown the wrong way, or on second thoughts: it comes back, and they look again. */
export function takeBack(t: WhoTable, players: readonly string[]): WhoTable {
  if (!canTakeBack(t, players)) return t;
  const { at } = t.pile.at(-1)!;
  return { ...t, phase: "pick", turn: t.turn - 1, pile: t.pile.slice(0, -1), used: t.used.filter((x) => x !== at) };
}
/** How many different people there is something from: fewer than two, and there's nobody to guess between. */
export const givers = (t: WhoTable) => new Set(t.pile.map((d) => d.by)).size;

/** The next one is read out, or that was all of them. */
export function read(t: WhoTable, random: Dice = Math.random): WhoTable {
  if (!t.pile.length) return { ...t, phase: "over", up: null, told: null, pointed: [] };
  const i = Math.min(t.pile.length - 1, Math.floor(random() * t.pile.length));
  return { ...t, phase: "guess", up: t.pile[i], pile: t.pile.filter((_, k) => k !== i), n: t.n + 1, pointed: [], told: null };
}
/** Tapped, because somebody is pointing at them. */
export const point = (t: WhoTable, id: string): WhoTable => (t.phase !== "guess" ? t : { ...t, pointed: t.pointed.includes(id) ? t.pointed.filter((x) => x !== id) : [...t.pointed, id] });

/** Everyone has pointed: is it one of them? `sips`: the table drinks, so whoever has to is counted. */
export function tell(t: WhoTable, players: readonly string[], sips: boolean): WhoTable {
  if (t.phase !== "guess" || !t.up || !t.pointed.length) return t;
  const { by } = t.up;
  const left = players.filter((id) => !t.pointed.includes(id));
  const how: How = t.pointed.includes(by) ? "caught" : left.length === 1 ? "last" : "cold";
  const tally = { ...t.tally };
  for (const id of t.pointed) {
    const key = id === by ? "s" : "a";
    tally[id] = { ...tally[id], [key]: (tally[id]?.[key] ?? 0) + 1 };
  }
  const told: Told = { how, by: how === "cold" ? null : by, left };
  const drinks = { ...t.drinks };
  if (sips) for (const id of payers(told, players)) drinks[id] = (drinks[id] ?? 0) + 1;
  return { ...t, phase: "told", told, tally, drinks, cold: how === "cold" ? [...t.cold, t.up] : t.cold };
}

/** 再来一轮: the phone goes round again, straight away. */
export const again = (t: WhoTable): WhoTable => begin(newTable(t));
