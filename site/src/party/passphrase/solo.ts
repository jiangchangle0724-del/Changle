/**
 * 今晚的案子 · Tonight's case: 接头暗号 for one. Headquarters is the captain and wires its clues, written beforehand
 * (cases.zh.ts, cases.en.ts); whoever holds the phone does the knocking, by the same rules as a table that plays together
 * (shared/passphrase/rules.ts, `coop`): after every telegram one of the blue team gets away too. Everybody has the same case
 * on the same night. Nothing in here has a screen, and nothing of it goes to a server.
 */
import type { Lang } from "../../i18n";
import { call, cover, type Owner, type Table } from "../../shared/passphrase/rules";
import { dice, mixed } from "./who";

/** One of them: what headquarters is going to wire and whom it means, and in which order the blue team gets away. */
export type Case = { lang: Lang; id: number; wires: { word: string; means: number[] }[]; words: string[]; key: Owner[]; leave: number[] };

/** The list of a language (`telegram:window,window|…#blue…#neighbours…#assassin`, a line each), every window in the place it has for everybody. */
export function readCases(text: string, lang: Lang): Case[] {
  return text
    .trim()
    .split("\n")
    .map((line, id) => {
      const [sent, blue, civil, killer] = line.split("#");
      const wires = sent.split("|").map((w) => w.split(":") as [string, string]);
      const red = wires.flatMap(([, means]) => means.split(","));
      const who = new Map<string, Owner>([...red.map((w) => [w, "red"] as const), ...blue.split(",").map((w) => [w, "blue"] as const), ...civil.split(",").map((w) => [w, "civil"] as const), [killer, "killer"]]);
      const words = mixed([...who.keys()], dice(id * 7919 + (lang === "zh" ? 20270101 : 20270102)));
      return { lang, id, words, key: words.map((w) => who.get(w)!), wires: wires.map(([word, means]) => ({ word, means: means.split(",").map((w) => words.indexOf(w)) })), leave: blue.split(",").map((w) => words.indexOf(w)) };
    });
}
/** They come with the page that needs them, one language at a time. */
export const fetchCases = async (lang: Lang) => readCases((await (lang === "zh" ? import("./cases.zh") : import("./cases.en"))).CASES, lang);

export const tableOf = (c: Case): Table => ({ lang: c.lang, coop: true, words: c.words, key: c.key, up: Array(c.words.length).fill(false), first: "red", team: "red", phase: "call", left: 0, gift: false, turns: [], winner: null, why: null, step: 0 });

/* ------------------------------------------------------------------ headquarters */

const sent = (t: Table, word: string) => t.turns.filter((x) => x.word === word).length;
/** Behind which blinds the people of a telegram still are. */
const inside = (t: Table, means: readonly number[]) => means.filter((i) => !t.up[i]);

export type Wire = { word: string; n: number; means: number[]; /** it has been sent before, and somebody is still inside */ again: boolean; /** the last new one */ last: boolean };
/** What headquarters wires next: its telegrams as they were written, then whichever still has somebody in it once more. The number is how many of them are left. */
export function nextWire(t: Table, c: Case): Wire | null {
  const open = c.wires.filter((w) => inside(t, w.means).length);
  const w = [...open].sort((a, b) => sent(t, a.word) - sent(t, b.word))[0];
  if (!w) return null;
  const means = inside(t, w.means);
  return { word: w.word, n: means.length, means, again: sent(t, w.word) > 0, last: !sent(t, w.word) && open.filter((x) => !sent(t, x.word)).length === 1 };
}
/** How many people of the telegrams so far are still inside; `now`: of the one that is out now. */
export function owed(t: Table, c: Case): { now: number; before: number } {
  const word = t.turns[t.turns.length - 1]?.word;
  const all = c.wires.filter((w) => sent(t, w.word)).map((w) => ({ now: w.word === word, n: inside(t, w.means).length }));
  return { now: all.filter((x) => x.now).reduce((s, x) => s + x.n, 0), before: all.filter((x) => !x.now).reduce((s, x) => s + x.n, 0) };
}

/** What happens by itself, when it isn't the player's move: one of the blue team gets away, or a telegram comes in. */
export const due = (t: Table): "leave" | "wire" | null => (t.phase === "cover" ? "leave" : t.phase === "call" ? "wire" : null);
export function goOn(t: Table, c: Case): boolean {
  const what = due(t);
  if (what === "leave") return cover(t, c.leave.find((i) => !t.up[i]) ?? -1);
  const w = what && nextWire(t, c);
  return !!w && call(t, w.word, w.n, null, w.means);
}

/* ------------------------------------------------------------------ how it went */

/** `home`: everybody is out. `late`: the blue team was quicker. */
export type End = { how: "home" | "killer" | "late"; misses: number; rounds: number };
export const endOf = (t: Table): End => ({
  how: t.winner === "red" ? "home" : t.why === "killer" ? "killer" : "late",
  misses: t.turns.filter((c) => c.miss !== undefined && t.key[c.miss] !== "killer").length,
  rounds: t.turns.length,
});
/** What was behind the windows somebody knocked at, a row for each telegram. */
export const rowsOf = (t: Table): number[][] => t.turns.map((c) => [...c.hits, ...(c.miss === undefined ? [] : [c.miss])]);

/** The less the better: who made it out at all, then wrong doors, then telegrams. */
const worth = (e: End) => (e.how === "home" ? 0 : 1000) + e.misses * 20 + e.rounds;
/** Against a friend's: above nothing, better; below, worse. */
export const against = (mine: End, theirs: End) => Math.sign(worth(theirs) - worth(mine));

/* ------------------------------------------------------------------ which night it is */

/** A night is the evening and the small hours after it: the next one begins at four in the morning, on this phone's own clock. */
export const nightOf = (now: Date) => {
  const d = new Date(now.getTime() - 4 * 3600e3);
  return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5);
};
/** the night of the first one: January 1, 2027 */
const FIRST_NIGHT = 20819;
const round = (n: number, of: number) => ((n % of) + of) % of;
export const caseOf = (night: number, many: number) => round(night - FIRST_NIGHT, many);
/** For whoever wants another one: back through the nights before, to one that hasn't been done here (all of them have: the one that is longest ago). */
export function anotherOf(night: number, many: number, done: (id: number) => boolean): number {
  for (let k = 1; k < many; k++) {
    const id = caseOf(night - k, many);
    if (!done(id)) return id;
  }
  return caseOf(night + 1, many);
}

/** Nights in a row: the last of them, and how many it makes. */
export type Run = { day: number; days: number };
export const runAfter = (was: Run | null, day: number): Run => (was && was.day === day ? was : { day, days: was && was.day === day - 1 ? was.days + 1 : 1 });
/** How many it would make tonight (0: nothing to keep up, or tonight's is done). */
export const runDue = (was: Run | null, day: number) => (was && was.day === day - 1 ? was.days + 1 : 0);

/* ------------------------------------------------------------------ a friend's */

/** A case by its number, and how a friend did: z12-1-5 is the twelfth in Chinese, one wrong door, five telegrams (k: the assassin; b: the blue team was quicker). */
export const codeOf = (lang: Lang, id: number, e?: End) => `${lang === "zh" ? "z" : "e"}${id + 1}${e ? `-${{ home: "", killer: "k", late: "b" }[e.how]}${e.misses}-${e.rounds}` : ""}`;
export function readCode(code: string): { lang: Lang; id: number; end: End | null } | null {
  const m = /^([ze])([1-9]\d{0,2})(?:-([kb]?)(\d)-(\d{1,2}))?$/.exec(code);
  if (!m) return null;
  return { lang: m[1] === "z" ? "zh" : "en", id: Number(m[2]) - 1, end: m[5] ? { how: m[3] === "k" ? "killer" : m[3] === "b" ? "late" : "home", misses: Number(m[4]), rounds: Number(m[5]) } : null };
}
/** (public/_redirects sends it on to the game) */
export const addressOf = (code: string, on: "link" | "picture" = "link") => `https://changle.ca/case/${on === "picture" ? "p/" : ""}${code}`;

/* ------------------------------------------------------------------ what this phone keeps */

type Kept = { done: Partial<Record<string, string>>; run: Run | null; open: { id: number; lang: Lang; table: Table } | null };
const KEPT = "changle.passphrase.solo";
export function kept(): Kept {
  try {
    const k = JSON.parse(localStorage.getItem(KEPT) ?? "null") as Partial<Kept> | null;
    return { done: k?.done ?? {}, run: k?.run ?? null, open: k?.open ?? null };
  } catch {
    return { done: {}, run: null, open: null };
  }
}
export function keep(what: Partial<Kept>) {
  try {
    localStorage.setItem(KEPT, JSON.stringify({ ...kept(), ...what }));
  } catch {
    // (private browsing: tonight's is done twice, then)
  }
}
/** How a case went the first time here. */
export const wentHere = (k: Kept, lang: Lang, id: number): End | null => readCode(k.done[codeOf(lang, id)] ?? "")?.end ?? null;
