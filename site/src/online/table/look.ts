/** This phone's 团子: the colour and the hat it last wore, and a name to go by when nobody types one. */
import type { Lang } from "../../i18n";
import { HATS, isHat, type Hat } from "../../shared/looks";
import { read, write } from "../phone";
import { inSeason } from "./season";

export { inSeason };
const KEY = "changle.look";
export type Look = { c?: number; h?: Hat | null };

export function savedLook(): Look {
  try {
    const l = JSON.parse(read(globalThis.localStorage, KEY) ?? "{}") as { c?: unknown; h?: unknown };
    return { ...(typeof l.c === "number" ? { c: l.c } : {}), ...(l.h === null || isHat(l.h) ? { h: l.h } : {}) };
  } catch {
    return {};
  }
}
export const saveLook = (l: Look) => write(globalThis.localStorage, KEY, JSON.stringify({ ...savedLook(), ...l }));

export const wardrobe = (now = new Date()): Hat[] => [...HATS.filter((h) => inSeason(h, now)), ...HATS.filter((h) => inSeason(h, now) === null), ...HATS.filter((h) => inSeason(h, now) === false)];

/** What this phone says hello as: the first time, a hat picked for it, so nobody arrives bare-headed. */
export function helloLook(): Look {
  const l = savedLook();
  if (l.h !== undefined) return l;
  const pool = HATS.filter((h) => inSeason(h) !== false);
  const h = pool[Math.floor(Math.random() * pool.length)];
  saveLook({ h });
  return { ...l, h };
}

const NAMES: Record<Lang, string[]> = {
  zh: ["小笼包", "叉烧包", "虾饺", "烧卖", "奶黄包", "麻薯", "汤圆", "锅贴", "蛋挞", "糯米糍", "豆沙包", "菠萝包", "肠粉", "云吞", "生煎", "糖葫芦", "春卷", "葱油饼", "珍珠奶茶", "驴打滚"],
  en: ["Mochi", "Dumpling", "Bao Bun", "Egg Tart", "Spring Roll", "Taro", "Boba", "Lychee", "Waffle", "Pretzel", "Pickle", "Noodle", "Wonton", "Churro", "Donut", "Nacho", "Sesame", "Biscuit", "Popcorn", "Mango"],
};
/** A name off the menu, for whoever doesn't type one (and never the same one twice running). */
export function nameIdea(lang: Lang, not = "") {
  const list = NAMES[lang].filter((n) => n !== not);
  return list[Math.floor(Math.random() * list.length)];
}
/** Whether a name is one of those: then it's nobody's own, and the table may suggest writing one. */
export const isIdea = (name: string) => NAMES.zh.includes(name) || NAMES.en.includes(name);
