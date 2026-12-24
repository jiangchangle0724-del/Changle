import { SEAT_COLORS } from "../shared/looks";

/** The gel palette a person without a photo is drawn from. */
export const AV_COLORS = SEAT_COLORS;

let hues: readonly number[] = [];
/** The store says which color whoever sits at each place has (lib/crowd.ts). */
export const keepHues = (list: readonly number[]) => {
  hues = list;
};

/**
 * Tonight's people on this phone each keep one color: on the home page, in every game's people row, on the
 * bottle's table, on the ballot. No two share one. It goes with them when they change places; asked for by
 * the place they have in the list now. `personHue` is its number (shared/looks.ts, and the pictures of 团子).
 */
export const personHue = (i: number) => hues[i] ?? ((i % AV_COLORS.length) + AV_COLORS.length) % AV_COLORS.length;
export const personColor = (i: number) => AV_COLORS[personHue(i)];

/** The number of a seat nobody has put a name to ("3号", "Seat 3"), or undefined. */
export const seatNumber = (name: string) => {
  const m = /^(?:Seat (\d{1,2})|(\d{1,2})号)$/.exec(name.trim());
  return m?.[1] ?? m?.[2];
};

/** What stands for a name on a round face: its first character (a whole emoji, not half of one), or its first letter; for a numbered seat, its number. */
export function initialOf(name: string) {
  const n = seatNumber(name);
  if (n) return n;
  const first = [...name.trim()][0];
  if (!first) return "?";
  return /[㐀-鿿]/.test(first) ? first : first.toUpperCase();
}
