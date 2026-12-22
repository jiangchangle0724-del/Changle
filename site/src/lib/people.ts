import { SEAT_COLORS } from "../shared/looks";

/** The gel palette a person without a photo is drawn from. */
export const AV_COLORS = SEAT_COLORS;

/**
 * Tonight's people on this phone each keep one color, by their place in the list: on the home page, in
 * every game's people row, on the bottle's table, on the ballot. No two share one (a color worked out
 * from the name could).
 */
export const personColor = (i: number) => AV_COLORS[((i % AV_COLORS.length) + AV_COLORS.length) % AV_COLORS.length];

/** What stands for a name on a round face: its first character (a whole emoji, not half of one), or its first letter. */
export function initialOf(name: string) {
  const first = [...name.trim()][0];
  if (!first) return "?";
  return /[㐀-鿿]/.test(first) ? first : first.toUpperCase();
}
