// Every player is a 团子 (changle.ca's mascot, a soft rounded die), in a flavour of their own: a
// colour, and one thing it wears. The room gives each phone one nobody else has (server/session.ts);
// the TV puts that 团子 on the stage and the phone shows it. The first eight are 木头人 / hide-crowd's
// flavours, so somebody who's the matcha one there can be the matcha one here.
import type { Lang } from "./protocol";

/** What a 团子 wears on its head (client/stage/dress.ts builds them). */
export type Hat = "leaf" | "cap" | "shades" | "beanie" | "bunny" | "sprout" | "flower" | "bear" | "headband" | "frog" | "phones" | "crown" | "bow" | "cowboy" | "party" | "cat";

export interface Look {
  zh: string;
  en: string;
  color: string;
  hat: Hat;
}

/**
 * One more than a full room (party-base's 20 players), so there's always a free one to change to. Past the first
 * sixteen a hat comes round again, on a colour none of the others has.
 */
export const LOOKS: readonly Look[] = [
  { zh: "草莓", en: "Strawberry", color: "#ff5fa2", hat: "leaf" },
  { zh: "汽水", en: "Soda", color: "#31b9ff", hat: "cap" },
  { zh: "芒果", en: "Mango", color: "#f5df3b", hat: "shades" },
  { zh: "抹茶", en: "Matcha", color: "#4be38f", hat: "beanie" },
  { zh: "香芋", en: "Taro", color: "#b072ff", hat: "bunny" },
  { zh: "橘子", en: "Orange", color: "#ff8c42", hat: "sprout" },
  { zh: "椰蓉", en: "Coconut", color: "#f5f4fd", hat: "flower" },
  { zh: "巧克力", en: "Cocoa", color: "#b5784a", hat: "bear" },
  { zh: "西瓜", en: "Watermelon", color: "#ff4d6d", hat: "headband" },
  { zh: "青柠", en: "Lime", color: "#b6e83a", hat: "frog" },
  { zh: "薄荷", en: "Mint", color: "#2ed3d9", hat: "phones" },
  { zh: "蓝莓", en: "Blueberry", color: "#5b7bff", hat: "crown" },
  { zh: "桃子", en: "Peach", color: "#ff9cc5", hat: "bow" },
  { zh: "焦糖", en: "Caramel", color: "#ffb82e", hat: "cowboy" },
  { zh: "葡萄", en: "Grape", color: "#e765f0", hat: "party" },
  { zh: "芝麻", en: "Sesame", color: "#a7a3cf", hat: "cat" },
  { zh: "牛油果", en: "Avocado", color: "#2fb53c", hat: "cap" },
  { zh: "海苔", en: "Seaweed", color: "#2a9797", hat: "bow" },
  { zh: "红豆", en: "Red bean", color: "#c23b4e", hat: "bunny" },
  { zh: "蜜瓜", en: "Melon", color: "#a5f0c8", hat: "party" },
  { zh: "海盐", en: "Sea salt", color: "#b9d2ff", hat: "beanie" },
];

export const lookAt = (k: number | undefined): Look => LOOKS[(((k ?? 0) % LOOKS.length) + LOOKS.length) % LOOKS.length]!;

/** 「葡萄团子」: the name of somebody who didn't type one. */
export function lookName(k: number, lang: Lang): string {
  const l = lookAt(k);
  if (lang === "zh") return `${l.zh}团子`;
  // (a name is 16 letters at most: the long flavours go by the flavour)
  const whole = `${l.en} Dumpling`;
  return whole.length > 16 ? l.en : whole;
}

/** The look asked for, or the next one round that nobody has (`taken`); any, once they're all gone. */
export function freeLook(wish: number, taken: ReadonlySet<number>): number {
  const n = LOOKS.length;
  const from = ((Math.floor(wish) % n) + n) % n;
  for (let k = 0; k < n; k++) if (!taken.has((from + k) % n)) return (from + k) % n;
  return from;
}
