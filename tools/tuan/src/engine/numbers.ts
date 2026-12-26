// A number as people write one in a list: "50", "两", "十二", "half a". (Shared by what reads a list of goods, paste.ts, and
// what reads who wants how many, chain-read.ts.)
export const DIGITS: Record<string, number> = { 一: 1, 二: 2, 两: 2, 兩: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9, 十: 10, 半: 0.5, a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, six: 6, twelve: 12, "half a": 0.5, "half an": 0.5 };

/** What number it is, or null. */
export function numberOf(text: string): number | null {
  const said = text.trim().toLowerCase();
  if (/^\d+(?:\.\d+)?$/.test(said)) return Number(said);
  if (Object.hasOwn(DIGITS, said)) return DIGITS[said];
  const m = /^([一二两三四五六七八九])?十([一二三四五六七八九])?$/.exec(said);
  return m ? (m[1] ? DIGITS[m[1]] : 1) * 10 + (m[2] ? DIGITS[m[2]] : 0) : null;
}
