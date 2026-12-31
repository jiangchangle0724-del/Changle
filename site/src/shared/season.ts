/** Nights a party keeps: Christmas, New Year's, Lunar New Year. */
export type Season = "xmas" | "nye" | "cny";

const dateOf = (here: Date) => (here.getUTCMonth() + 1) * 100 + here.getUTCDate();

/** Lunar New Year's Day, as a number of days. */
export const CNY = ["2027-02-06", "2028-01-26", "2029-02-13", "2030-02-03", "2031-01-23", "2032-02-11"].map((d) => Date.parse(d) / 864e5);

/**
 * What the site wears, and what its music plays, by the same date (Steve, 2026-12-24): its Christmas skin from
 * December 17 to the 29th, the New Year's from the 30th to January 20, the Lunar New Year's from the 21st to the
 * lanterns, two weeks after the day. The games have days of their own for what they ask and say (`seasonOf`): after
 * Boxing Day they are on their way to New Year's Eve. index.html works out the same before anything is painted
 * (tests/feasts.test.ts holds the two together).
 */
export type Skin = "xmas" | "newyear" | "cny";
export function skinOf(ms: number): Skin | undefined {
  const here = new Date(ms - 7 * 3600e3);
  if (here.getTime() < Date.UTC(2026, 11, 17)) return undefined;
  const date = dateOf(here);
  if (date >= 1230 || date <= 120) return "newyear";
  if (date >= 1217) return "xmas";
  const day = Math.floor(here.getTime() / 864e5);
  // (it falls between January 21 and February 20)
  return CNY.some((d) => day > d - 40 && day <= d + 14) ? "cny" : undefined;
}

/**
 * Which of them it is, by the date in B.C. (UTC-7 all year: AGENTS.md), the same on every phone and on
 * the rooms server: Christmas from December 17 to Boxing Day, New Year's from the 27th to January 3,
 * Lunar New Year from ten days before it to the lanterns, two weeks after. A clock nobody has set says none.
 */
export function seasonOf(ms: number): Season | undefined {
  const here = new Date(ms - 7 * 3600e3);
  if (here.getUTCFullYear() < 2026) return undefined;
  const date = dateOf(here);
  if (date >= 1217 && date <= 1226) return "xmas";
  if (date >= 1227 || date <= 103) return "nye";
  const day = Math.floor(here.getTime() / 864e5);
  return CNY.some((d) => day >= d - 10 && day <= d + 14) ? "cny" : undefined;
}
