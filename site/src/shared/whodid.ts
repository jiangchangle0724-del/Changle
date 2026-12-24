/*
 * 谁干的, the third way to play 我从来没有 (12-24): everyone hands in something they have really done, and
 * nobody sees whose it is. One at a time they're read out, and everyone points at whoever they think it was.
 * Someone is right: the bag comes off, that player drinks, and tells it. Nobody is: the whole table drinks, and
 * the phone keeps it to itself, unless they own up. One phone (games/WhoDecks.tsx) and the rooms
 * (engine/games/whodid.ts) play by the same rules.
 */

/** With two it's always the other one. */
export const WHO_PLAYERS = 3;
/** One each to begin with; a second or a third keeps anyone from being counted out near the end. */
export const DEEDS_EACH = 3;
/** Things from this many people, at the least, or there is nobody to guess between. */
export const DEEDS_FROM = 2;

/** How one came out. `last`: nobody was right, but there's only one player nobody pointed at, so everyone knows. */
export type How = "caught" | "last" | "cold" | "owned";
export type Verdict = {
  /** who pointed at whom */
  votes: Record<string, string>;
  /** whoever got it right */
  right: string[];
  /** the ones nobody pointed at: with nobody right, it's one of them */
  left: string[];
  /** who it was; null while nobody is told */
  by: string | null;
  how: How;
};

/** Everyone has pointed. (`by` points at someone too, so as not to stand out; that counts for nothing.) */
export function judge(by: string, votes: Readonly<Record<string, string>>, players: readonly string[]): Verdict {
  const cast = Object.entries(votes).filter(([from, to]) => from !== to && players.includes(from) && players.includes(to));
  const right = cast.filter(([from, to]) => to === by && from !== by).map(([from]) => from);
  const left = players.filter((id) => !cast.some(([, to]) => to === id));
  const how: How = right.length ? "caught" : left.length === 1 ? "last" : "cold";
  return { votes: Object.fromEntries(cast), right, left, by: how === "cold" ? null : by, how };
}

/** Who pays for it: whoever was caught; or everyone else; or, with nobody told, everyone, or the phones would give it away. */
export const payers = (v: Pick<Verdict, "how" | "by">, players: readonly string[]): string[] =>
  v.how === "caught" ? (v.by ? [v.by] : []) : v.how === "last" ? players.filter((id) => id !== v.by) : v.how === "cold" ? [...players] : [];

/**
 * For the titles at the end of a round: `r` got it right, `a` was pointed at for something they hadn't done,
 * `s` was seen through (once for each one who did).
 */
export type WhoTally = { r?: number; a?: number; s?: number };
export function whoCounted(tally: Readonly<Record<string, WhoTally>>, v: Verdict, by: string): Record<string, WhoTally> {
  const next: Record<string, WhoTally> = { ...tally };
  const more = (id: string, key: keyof WhoTally) => (next[id] = { ...next[id], [key]: (next[id]?.[key] ?? 0) + 1 });
  for (const [from, to] of Object.entries(v.votes)) {
    if (to !== by) more(to, "a");
    else if (from !== by) {
      more(from, "r");
      more(by, "s");
    }
  }
  return next;
}

export type WhoAward = { key: keyof WhoTally; zh: string; en: string; who: string[]; n: number };
/** 结案: who saw through the most, who was blamed the most, who can't keep a straight face. Only what happened; ties name everyone tied. */
export function whoAwards(people: readonly string[], tally: Readonly<Record<string, WhoTally>>): WhoAward[] {
  const top = (key: keyof WhoTally, zh: string, en: string): WhoAward[] => {
    const n = Math.max(0, ...people.map((id) => tally[id]?.[key] ?? 0));
    return n > 0 ? [{ key, zh, en, n, who: people.filter((id) => tally[id]?.[key] === n) }] : [];
  };
  return [...top("r", "神探", "Detective"), ...top("a", "背锅侠", "Scapegoat"), ...top("s", "藏不住", "Open book")];
}

/** The reveal, in step on every phone and the big screen: once the last face has shown whom it picked, the bag shakes this long before it comes off, or doesn't (ms). */
export const WHO_SHAKE = 1500;
