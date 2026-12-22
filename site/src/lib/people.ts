import { SEAT_COLORS } from "../shared/looks";

/** The gel palette a person without a photo is drawn from. */
export const AV_COLORS = SEAT_COLORS;

/**
 * Tonight's people on this phone each keep one color, by their place in the list: on the home page, in
 * every game's people row, on the bottle's table, on the ballot. No two share one (a color worked out
 * from the name could).
 */
export const personColor = (i: number) => AV_COLORS[((i % AV_COLORS.length) + AV_COLORS.length) % AV_COLORS.length];

/** The number of a seat nobody has put a name to ("3号", "Seat 3"), or undefined. */
export const seatNumber = (name: string) => /^(?:Seat )?(\d{1,2})号?$/.exec(name.trim())?.[1];

/* (a family or a flag is several characters drawn as one: cutting it in half leaves a �) */
const letters = typeof Intl !== "undefined" && "Segmenter" in Intl ? new Intl.Segmenter(undefined, { granularity: "grapheme" }) : null;
const firstOf = (s: string) => (letters ? letters.segment(s)[Symbol.iterator]().next().value?.segment : undefined) ?? [...s][0];

/** What stands for a name on a round face: its first character, or its first letter; for a numbered seat, its number. */
export function initialOf(name: string) {
  const s = name.trim();
  if (!s) return "?";
  return seatNumber(s) ?? firstOf(s).toUpperCase();
}
