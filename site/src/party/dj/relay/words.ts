/** 禁词接歌 (Dec 24): what the phones and the TV both say. */
import type { RelayView, Side } from "../../../shared/dj/relay";

export const L = (zh: boolean, a: string, b: string) => (zh ? a : b);
export const RELAY_NAME = { zh: "禁词接歌", en: "Don't Sing It" };
export const sideName = (side: Side, zh: boolean) => (side === "a" ? L(zh, "红队", "Red") : L(zh, "蓝队", "Blue"));
/** The words of the round, as they stand in a sentence. */
export const quoted = (w: string, zh: boolean) => (zh ? `「${w}」` : `“${w}”`);
/** What to sing: a line with the word in it, or with one of a kind of thing. */
export const askOf = (r: Pick<RelayView, "say" | "about">, zh: boolean) => (r.about ? (zh ? r.about.zh : r.about.en) : zh ? `唱一句带「${r.say}」的歌` : `Sing a line with “${r.say}” in it`);

/**
 * The word as it's set on the sign, a sign one wide: one line or two, and how tall its letters are. A Chinese
 * character is as wide as it's tall, one of the display face's letters a little less.
 */
export function setWord(text: string): { lines: string[]; k: number } {
  const wide = (s: string) => Array.from(s).reduce((n, c) => n + (/[\u2e80-\u9fff\uf900-\ufaff\uff00-\uffef]/.test(c) ? 1 : c === " " ? 0.34 : /[mwMW]/.test(c) ? 1.18 : /[iljtfrI1'.]/.test(c) ? 0.52 : 0.84), 0);
  const words = text.split(" ");
  let lines = [text];
  if (words.length > 1 && wide(text) > 4) {
    // (broken where the two halves come out nearest to even)
    let best = 1;
    for (let i = 1; i < words.length; i++) if (Math.abs(wide(words.slice(0, i).join(" ")) - wide(words.slice(i).join(" "))) < Math.abs(wide(words.slice(0, best).join(" ")) - wide(words.slice(best).join(" ")))) best = i;
    lines = [words.slice(0, best).join(" "), words.slice(best).join(" ")];
  }
  const most = Math.max(...lines.map(wide), 1);
  return { lines, k: Math.min(lines.length > 1 ? 0.2 : 0.42, 0.68 / most) };
}
