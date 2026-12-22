/** 谁是卧底 · a colour each, out of the 15 of AV_COLORS (account/Avatar.tsx). Only sums, so the tests can check them. */

/** Far apart first: with a few people, nobody's colour is near anybody else's. */
const SPREAD = [0, 2, 8, 4, 5, 6, 3, 12, 10, 1, 7, 9, 13, 14, 11];
/** Colours a glance could mix up: never both at a table small enough to do without. */
const NEAR: Record<number, number[]> = { 0: [7, 10], 1: [13, 5], 2: [12, 9], 3: [11, 8], 4: [14, 6, 10], 5: [1, 12], 6: [9, 4], 7: [0, 11], 8: [13, 3], 9: [6, 2], 10: [0, 4], 11: [3, 7], 12: [2, 5], 13: [1, 8], 14: [4] };

/** Everyone's colour at this table: their own when nobody before them has it (or one like it), otherwise the clearest left. */
export function coloursOf(wanted: (number | null)[]): number[] {
  const out: number[] = [];
  const clash = (c: number) => out.includes(c) || (wanted.length <= 7 && out.some((o) => NEAR[o]?.includes(c)));
  for (const w of wanted) {
    let c = w ?? -1;
    if (c < 0 || clash(c)) c = SPREAD.find((k) => !clash(k)) ?? SPREAD.find((k) => !out.includes(k)) ?? SPREAD[out.length % SPREAD.length];
    out.push(c);
  }
  return out;
}
