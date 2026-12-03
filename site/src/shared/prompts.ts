/*
 * 我从来没有's rules that one phone (games/PromptDecks.tsx) and the online rooms
 * (engine/games/prompts.ts) share: 数手指, the classic way to play it (everyone starts with five or
 * ten fingers and folds one each time they're caught; the first to run out loses), and the titles
 * at the end of a game.
 */
import type { PromptsTally } from "./protocol";

/** 数手指: how many fingers each player starts with; 0 is not counting. */
export const FINGERS = [0, 5, 10] as const;
export type Fingers = (typeof FINGERS)[number];
export const asFingers = (n: unknown): Fingers => (n === 5 || n === 10 ? n : 0);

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
 * 分类: the next card for the categories in `packs`. `pile` holds the places (in `cards`) not dealt
 * yet, of every category, dealt from the end; the card comes out of it. Once it holds none of
 * `packs`, those cards are shuffled back in first (all but `current`, unless that's the only one).
 */
export function deal(pile: number[], cards: readonly { cat: string }[], packs: readonly string[], shuffle: <X>(a: readonly X[]) => X[], current: number | null = null): number {
  const fits = (i: number) => packs.includes(cards[i]?.cat ?? "");
  let at = pile.length - 1;
  while (at >= 0 && !fits(pile[at])) at--;
  if (at < 0) {
    const all = cards.map((_, i) => i).filter((i) => fits(i) && !pile.includes(i));
    const back = all.filter((i) => i !== current);
    pile.push(...shuffle(back.length ? back : all));
    at = pile.length - 1;
  }
  return pile.splice(at, 1)[0];
}

/** How many of `packs`' cards are still in `pile`. */
export const leftIn = (pile: readonly number[], cards: readonly { cat: string }[], packs: readonly string[]) => pile.filter((i) => packs.includes(cards[i]?.cat ?? "")).length;
