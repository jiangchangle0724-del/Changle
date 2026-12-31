import type { T } from "../i18n";

/**
 * King's Game: what an order is made of, without the orders themselves (data/king.ts), so a phone at an online
 * table and the big screen don't download seven hundred of them: the rooms server sends them the ones they need.
 *
 * Three heats: 温和 1 (nobody touches or drinks: a family table can play them all), 辣 2 (teasing, a hand on a
 * shoulder, a sip) and 特辣 3 (for adults: close and bold; how far it goes is written in data/kingHot.ts).
 * Whoever doesn't want to can always say no.
 */
export type Heat = 1 | 2 | 3;
export const HEATS: readonly Heat[] = [1, 2, 3];
export const HEAT_NAMES: Record<Heat, T> = {
  1: { zh: "温和", en: "Mild" },
  2: { zh: "辣", en: "Spicy" },
  3: { zh: "特辣 18+", en: "Extra hot 18+" },
};

/** Nights with orders of their own: Christmas, New Year, Lunar New Year. */
export type Season = "xmas" | "nye" | "cny";
/** Where an order comes from: its place, what it's called there, and the place's flag (public/art/flags/<flag>.svg). */
export type From = { flag: string; place: T; name: T };
/** 天意 (kingFate.ts): what the order turns out to be, with {x} {y} {z} in it, and the reels they come off. */
export type Fate = { order: T; reels: readonly (readonly T[])[] };
/**
 * A turn of another of the site's games (kingPlay.ts): one word of 你画我猜, or three songs of 猜歌名. Its own screens
 * come up over the court, and the court is back when it's over (party/king/play/).
 */
export type Play = {
  game: "draw" | "tune";
  /** draw: nobody but {b} may guess. (Else everybody but the ones called: a second one is busy with the first) */
  only?: true;
  /** who pays when it goes wrong, by itself, and how much: a sip, or two (none: the order says what they do) */
  pay?: 1 | 2;
  /** and only this one of the ones called */
  payer?: "a" | "b";
  /** the king pays this much when it goes right */
  king?: 1 | 2;
  /** something is left to do once it's over: when it went wrong, when it went right, either way */
  then?: "lose" | "win" | "any";
  /** tune: the record (data/records.ts); none: the one everybody at this table knows */
  rec?: string;
};
/**
 * `toy`: the site's 3D toy that stands for it (public/art/v1/thumb). `custom`: the order when the table plays
 * for its own penalty instead of drinks. `season`: only on those nights. `fate`: its own words only tease.
 */
/** `dance`: they dance it, taught on the spot (kingDance.ts); `play`: a turn of another game; `all`: everyone at the table, whatever their number */
export type Command = T & { id: string; people: 1 | 2 | 3; heat: Heat; toy: string; custom?: T; season?: Season; from?: From; fate?: Fate; dance?: string; all?: true; play?: Play };

/**
 * One order as it's written down in kingHot.ts: id, picture, Chinese, English, and both again for a table with
 * its own penalty where the first two have anyone drink.
 */
export type Row = readonly [id: string, toy: string, zh: string, en: string, zhOwn?: string, enOwn?: string];

/** An order in the words of the table's penalty: drinking, or the host's own. */
export function commandText(c: Pick<Command, "zh" | "en" | "custom">, custom: boolean): T {
  return custom && c.custom ? c.custom : { zh: c.zh, en: c.en };
}

/** What the reels made of a 天意 order: `at`, where each of them stopped. */
export function fateText(f: Fate, at: readonly number[]): T {
  const say = (lang: "zh" | "en") => f.reels.reduce((s, reel, i) => s.replace(["{x}", "{y}", "{z}"][i], reel[at[i] ?? 0]?.[lang] ?? reel[0][lang]), f.order[lang]);
  return { zh: say("zh"), en: say("en") };
}

/** The king's own words, at most (nothing typed: he says it out loud). */
export const OWN_MAX = 60;
const BLANKS = ["{a}", "{b}", "{c}"];
/** The king's own order: what he typed after the numbers, or just whose ears should prick up. */
export function ownText(own: string, n: number): T {
  const who = BLANKS.slice(0, Math.max(1, Math.min(3, n)));
  const zh = who.map((x) => `${x}号`).join("、");
  const en = who.length === 1 ? `No. ${who[0]}` : `Nos. ${who.slice(0, -1).join(", ")} and ${who[who.length - 1]}`;
  return own ? { zh: `${zh}：${own}`, en: `${en}: ${own}` } : { zh: `${zh}，听国王的。`, en: `${en}, do as the king says.` };
}
