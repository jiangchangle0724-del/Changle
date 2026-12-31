/**
 * What there is to say when the year is over (Steve, 2026-12-30: 「帮我再写一段中英文的结语要励志温暖感人」): one thought at a time,
 * both languages together, on the big screen at the end of the film or by itself. `s`: how long a line stays.
 */
export const WORDS: readonly { zh: string; en: string; s: number }[] = [
  { zh: "2026 年过完了。", en: "2026 is behind us now.", s: 3.8 },
  { zh: "这一年，有人搬了家，有人从头来过，\n有人熬过了很难的晚上，谁也没告诉。", en: "Some of us moved. Some of us started over.\nSome of us got through a hard night and never told anyone.", s: 7.6 },
  { zh: "可是今晚，大家都到了。", en: "And tonight, everyone is here.", s: 4.2 },
  { zh: "谢谢你们，在离家这么远的地方，\n让这里像个家。", en: "Thank you for making a place this far from home\nfeel like home.", s: 6 },
  { zh: "新的一年，不会事事都顺。", en: "The new year won't always go our way.", s: 4.4 },
  { zh: "但我们已经知道，再难的路，\n有人陪着，就走得过去。", en: "But we know this much by now: a hard road gets shorter\nwhen someone walks it with you.", s: 6.6 },
  { zh: "想做的事，就去开始吧。", en: "So go and start the thing you keep putting off.", s: 4.6 },
  { zh: "累了的时候，愿有人为你留一盏灯。", en: "And when you're tired, may someone leave a light on for you.", s: 5.4 },
  { zh: "2027，我们还坐这张桌子。", en: "2027. Same table, same people.", s: 5 },
  { zh: "新年快乐。", en: "Happy New Year.", s: 6 },
];
/** the first line comes this long after the scene does, s */
export const WORDS_IN_S = 1.6;
export const WORDS_S = WORDS_IN_S + WORDS.reduce((n, w) => n + w.s, 0);
/** Which line is up `s` seconds in (-1: none yet, or no more). */
export function lineAt(s: number): number {
  let from = WORDS_IN_S;
  if (s < from) return -1;
  for (let i = 0; i < WORDS.length; i++) {
    from += WORDS[i].s;
    if (s < from) return i;
  }
  return -1;
}
