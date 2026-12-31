/**
 * 一个人当裁判: which five words, and who says what. The day's five are the same on every phone, with the same people
 * saying the same things, so two friends can compare.
 */
import type { Lang } from "../../i18n";
import { seasonOf, type Season } from "../../shared/season";
import { mulberry32, type Rng } from "../../shared/straightface/rng";
import { WORDS, type Claim, type Hearing, type SoloCard } from "./soloRules";

/** The words there are for one in this language: ten times as much as the rest of this, so they come while somebody reads the first page. */
export const soloCards = async (lang: Lang) => (await (lang === "zh" ? import("../../data/straightfaceSolo/zh.json") : import("../../data/straightfaceSolo/en.json"))).default as SoloCard[];

/** How hard they are, in the order they come: something half-known to start with, something nobody has heard of last. */
const LEVELS = [1, 2, 1, 2, 3] as const;

/**
 * Three people and a word: one says what it means, two make it up. Who always says the most, or the least, would soon
 * be found out: which two ideas come up is decided by how long they are, so that the honest one's answer is as often
 * the shortest of the three as the longest.
 */
export function hearing(card: SoloCard, rng: Rng): Hearing {
  const long = (s: string) => [...s].length;
  const lies = rng.shuffle(card.lies);
  const longer = lies.filter((s) => long(s) > long(card.honest));
  const others = lies.filter((s) => long(s) <= long(card.honest));
  const want = rng.int(3);
  const two = [...longer.slice(0, want), ...others.slice(0, 2 - want)];
  for (const s of lies) if (two.length < 2 && !two.includes(s)) two.push(s);
  const claims: Claim[] = rng.shuffle(two).map((says) => ({ says, honest: false }));
  claims.splice(rng.int(3), 0, { says: card.honest, honest: true });
  return { card, claims: claims as unknown as Hearing["claims"] };
}

/** All the words of a level in the order the days take them: always the same, and never two of a pack one after the other while that can be helped. */
function inOrder(cards: SoloCard[], seed: number): SoloCard[] {
  const left = mulberry32(seed).shuffle(cards);
  const out: SoloCard[] = [];
  while (left.length) {
    const count = new Map<string, number>();
    for (const c of left) count.set(c.pack, (count.get(c.pack) ?? 0) + 1);
    const last = out.at(-1)?.pack;
    // (the pack with the most to go first: kept for the end, it would follow itself there)
    const most = Math.max(...left.filter((c) => c.pack !== last).map((c) => count.get(c.pack)!), 0);
    const at = left.findIndex((c) => c.pack !== last && count.get(c.pack) === most);
    out.push(...left.splice(Math.max(0, at), 1));
  }
  return out;
}

/** Which nights that day is one of: the day at noon in B.C., whatever this phone's own time is. */
const seasonOn = (day: number) => seasonOf(day * 864e5 + 19 * 36e5);
/** The words that are for any day, and those for these: one New Year's wait while it is the other's, or no New Year at all. */
const forTonight = (cards: SoloCard[], season: Season | undefined) => cards.filter((c) => !c.when || c.when === season);

/**
 * The day's five: the same for everyone, and none comes back until all of its level have been. On a New Year's days
 * the first of them is about that. `pack`: the day's five out of one pack, for a link that promises those
 * (changle.ca/cidian, the post about Vancouver's words): a pack has two dozen words at most, so they come round
 * sooner, whatever their level, the easiest first.
 */
export function todays(cards: SoloCard[], lang: Lang, day: number, pack?: string): Hearing[] {
  const season = seasonOn(day);
  const about = season ? cards.filter((c) => c.when === season) : [];
  if (pack) {
    const own = cards.filter((c) => c.pack === pack);
    const line = mulberry32(lang === "zh" ? 11 : 12).shuffle(about.length && own.some((c) => c.when) ? forTonight(own, season) : own);
    const five = Array.from({ length: WORDS }, (_, i) => line[(day * WORDS + i) % line.length]).sort((a, b) => a.level - b.level);
    return five.map((c, i) => hearing(c, mulberry32(day * 37 + i)));
  }
  const taken = new Map<number, number>();
  return LEVELS.map((level, i) => {
    if (!i && about.length) return hearing(mulberry32(lang === "zh" ? 13 : 14).shuffle(about)[day % about.length], mulberry32(day * 31));
    // (never one of those here: with them in it, every other day of the year would have other words)
    const line = inOrder(
      cards.filter((c) => c.level === level && !c.when),
      level * 7919 + (lang === "zh" ? 1 : 2),
    );
    const a_day = LEVELS.filter((l) => l === level).length;
    const k = taken.get(level) ?? 0;
    taken.set(level, k + 1);
    return hearing(line[(day * a_day + k) % line.length], mulberry32(day * 31 + i));
  });
}

/** Which five they are, in three letters. A link says it beside its day, as the cards may have changed since it was sent. */
export function printOf(five: readonly Hearing[]): string {
  let h = 2166136261;
  for (const x of five.map((f) => f.card.id).join()) h = Math.imul(h ^ x.charCodeAt(0), 16777619) >>> 0;
  return (h % 36 ** 3).toString(36).padStart(3, "0");
}

/** Five others: ones this phone hasn't had, from five packs if it can be. `first`: cards to begin with. */
export function fiveMore(cards: SoloCard[], had: readonly string[], rng: Rng, first: readonly string[] = [], season?: Season): Hearing[] {
  const seen = new Set(had);
  const out: SoloCard[] = first.flatMap((id) => cards.find((c) => c.id === id) ?? []).slice(0, WORDS);
  for (const level of LEVELS.slice(out.length)) {
    const all = rng.shuffle(forTonight(cards, season).filter((c) => c.level === level && !out.includes(c)));
    const fresh = all.filter((c) => !seen.has(c.id));
    const from = fresh.length ? fresh : all;
    out.push(from.find((c) => !out.some((o) => o.pack === c.pack)) ?? from[0]);
  }
  return out.map((c) => hearing(c, rng));
}
