/** How big a word may be on its card, and where a long one breaks. */

const letter = (c: string) => (c.length > 1 ? 1.3 : /[ᄀ-￿]/.test(c) ? 1 : /[A-Z0-9mwMW]/.test(c) ? 0.94 : /[iljtfr' -]/.test(c) ? 0.5 : 0.78);
/** How many letters' width a text takes on a single line, in ems. */
export const lineEms = (text: string) => [...text].reduce((n, c) => n + letter(c), 0);

/** Words of ours a dictionary would break in the wrong place (names, mostly); without a stroke they stay on one line. */
export const BY_HAND = [
  "泰式/炒河粉",
  "格兰维尔岛",
  "格兰维尔街",
  "基斯兰奴/海滩",
  "史蒂夫斯顿",
  "卡皮拉诺/吊桥",
  "奥运/圣火台",
  "海滨/木栈道",
  "番茄酱味/薯片",
  "卡夫/芝士面",
  "大鹅/羽绒服",
  "诺德斯特龙",
  "骄傲/大游行",
  "维多利亚日",
  "下车/谢司机",
  "深夜/发消息",
];
const byHand = new Map(BY_HAND.map((w) => [w.replace("/", ""), w.split("/")]));
let words: Intl.Segmenter | null | undefined;

/**
 * The lines of a Chinese word too long for one: broken between the words in it, as even as can be
 * (早上九点 / 才天亮, 办公室 / 恋情), never wherever the line happens to be full. Null: nothing to say
 * about this one (it fits on a line, has letters in it, or the browser knows no words).
 */
export function cut(text: string): string[] | null {
  if (!/^[ᄀ-￿]+$/.test(text) || lineEms(text) <= 4.2) return null;
  const ours = byHand.get(text);
  if (ours) return ours;
  if (words === undefined) words = typeof Intl !== "undefined" && "Segmenter" in Intl ? new Intl.Segmenter("zh", { granularity: "word" }) : null;
  if (!words) return null;
  let best: string[] | null = null;
  let least = Math.ceil(text.length / 2) + 1.01;
  let at = 0;
  for (const s of words.segment(text)) {
    at = s.index;
    const longer = Math.max(at, text.length - at);
    // of two as good, the longer line first
    if (at > 0 && longer <= least) {
      best = [text.slice(0, at), text.slice(at)];
      least = longer;
    }
  }
  return best;
}

/**
 * How many letters' width a word takes set on its card, in ems: up to four Chinese characters go on
 * one line and more on two; an English word is never broken, so the longest one says how big
 * (and a very short one, My ex, isn't blown up to fill the card).
 */
export function wordEms(text: string): number {
  if (/[ᄀ-￿]/.test(text)) {
    const all = lineEms(text);
    if (all <= 4.2) return all;
    const lines = cut(text);
    if (lines) return Math.max(3, ...lines.map(lineEms));
    // letters among the characters (Grouse Grind 步道) aren't broken either
    return Math.max(3, all / 2 + 0.3, ...(text.match(/[^\sᄀ-￿]+/g) ?? []).map((w) => lineEms(w) * 1.05));
  }
  const parts = text.split(/[\s/]+/).filter(Boolean);
  // one word in several parts goes on two lines, broken after a hyphen: Save-On- / Foods
  const bits = parts.length === 1 ? (text.match(/[^-]+-?|-/g) ?? []) : [];
  const half = bits.slice(1).map((_, i) => Math.max(lineEms(bits.slice(0, i + 1).join("")), lineEms(bits.slice(i + 1).join(""))));
  return Math.max(2.6, half.length ? Math.min(...half) : Math.max(...parts.map(lineEms), lineEms(text) / 3)) * 1.05;
}
