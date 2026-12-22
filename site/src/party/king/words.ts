/** 国王游戏 · an order's words, with its blanks, its numbers or its people in them (tests/king.test.ts). */
import type { Lang, T } from "../../i18n";

export type Named = { n: number; name: string; color: string };

/** The words with no 号 or No. round the blanks (names go in them), and no full stop: an edict isn't a sentence in a letter. */
export function wordsOf(text: T, lang: Lang, named: boolean) {
  const t = named ? (lang === "zh" ? text.zh.replace(/(\{[abc]\})号/g, "$1") : text.en.replace(/\bNos?\. (?=\{)/g, "")) : text[lang];
  return t.replace(/[。.]$/, "");
}

/** What's said out loud by a screen reader: the plain sentence. */
export function plainWords(text: T, lang: Lang, nums: (number | undefined)[], who: (Named | undefined)[] = []) {
  return wordsOf(text, lang, who.some(Boolean)).replace(/\{([abc])\}/g, (_, x: string) => {
    const k = "abc".indexOf(x);
    return who[k] ? who[k]!.name : nums[k] !== undefined ? String(nums[k]) : lang === "zh" ? "几" : "blank";
  });
}
