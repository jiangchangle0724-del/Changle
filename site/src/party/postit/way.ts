import type { T } from "../../i18n";
import { NIGHT_MS } from "./words";

/**
 * Three ways to play a pad on one phone. clue: it goes on a forehead and everybody gives clues. mime: the same
 * for sides, whose people may only act it out. face: two people face to face, yes or no questions (duel.ts).
 */
export type Way = "clue" | "mime" | "face";
export const WAYS: { id: Way; name: T; pitch: T; /** the deck it's best with: where the shelf stands until somebody has picked one */ deck?: string }[] = [
  { id: "clue", name: { zh: "给提示", en: "Clues" }, pitch: { zh: "手机举到额头上，大家给提示，你来猜", en: "Phone to forehead. They give clues, you guess" } },
  { id: "mime", name: { zh: "只比划", en: "Charades" }, pitch: { zh: "分队比。队友只能比划，说话就作废", en: "Act it out for your side. No talking" }, deck: "act" },
  { id: "face", name: { zh: "面对面", en: "Face off" }, pitch: { zh: "两个人轮流问，只能答是或不是", en: "Yes or no questions. First to get theirs wins" }, deck: "people" },
];
export const isWay = (w: unknown): w is Way => WAYS.some((x) => x.id === w);

/** 面对面: one phone lies between the two, or each has one on their forehead. */
export type Phones = 1 | 2;

/** What a side may pass in a turn, when it may only act: after that they have to get it. */
export const PASSES = 3;

const LAST = "changle.postit.way";
/** How they played it last, tonight. */
export function lastWay(): { way: Way; phones: Phones } {
  try {
    const [way, at, phones] = (localStorage.getItem(LAST) ?? "").split("|");
    if (isWay(way) && Date.now() - Number(at) < NIGHT_MS) return { way, phones: phones === "2" ? 2 : 1 };
  } catch {
    // private browsing: it starts with the first way next time
  }
  return { way: "clue", phones: 1 };
}
export function keepWay(way: Way, phones: Phones) {
  try {
    localStorage.setItem(LAST, `${way}|${Date.now()}|${phones}`);
  } catch {
    // (as above)
  }
}
