/**
 * How someone looks at a table: 骰子团子 in a colour nobody else there has, wearing something. The
 * pictures are public/art/v1/guest (docs/ART.md); the rooms server hands out the colours.
 */

/**
 * The gel palette, by number: a seat's colour, an account's avatar colour. As many as seats at a table. The last five
 * (pearl, caramel, grass, silver blue, deep teal) are for a table past fifteen: a smaller one keeps to the first.
 */
export const SEAT_COLORS = ["#b072ff", "#4be38f", "#ffb82e", "#31b9ff", "#ff5fa2", "#b6e83a", "#ff6b5e", "#8c86ff", "#2ed3d9", "#ff8c42", "#e765f0", "#5b9bff", "#f5df3b", "#22d3a6", "#ff9cc5", "#f6f2ff", "#c07a3a", "#2fb53c", "#b9c6f6", "#2a9797"];
/** How many of them anybody may be given before a table runs out of them. */
export const FIRST_COLORS = 15;

/** What a guest can wear (guest/hat-<name>). The host's crown is not one of them: it comes with the table. */
export const HATS = ["party", "chef", "steamer", "egg", "phones", "shades", "bow", "bunny", "cat", "sprout", "flower", "beanie", "halo", "horns", "santa", "ram"] as const;
export type Hat = (typeof HATS)[number];
export const isHat = (h: unknown): h is Hat => (HATS as readonly unknown[]).includes(h);

/** A colour in OKLab, where the distance between two is how different they look. */
function lab(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
}
const LABS = SEAT_COLORS.map(lab);
const apart = (a: number, b: number) => Math.hypot(...LABS[a].map((v, i) => v - LABS[b][i]));

/**
 * The colour for a new seat: the one asked for when nobody else has it, else the one that looks
 * least like any at the table (so three people are never two pinks and a rose).
 */
export function freeColor(taken: readonly number[], like: number): number {
  const all = SEAT_COLORS.length;
  const want = ((Math.trunc(like) % all) + all) % all;
  if (!taken.length || !taken.includes(want)) return want;
  // (all of the first ones gone: then the last five)
  const n = SEAT_COLORS.slice(0, FIRST_COLORS).some((_, i) => !taken.includes(i)) ? FIRST_COLORS : all;
  let best = want;
  let far = -1;
  for (let k = 0; k < n; k++) {
    const c = (want + k) % n;
    if (taken.includes(c)) continue;
    const d = Math.min(...taken.map((t) => apart(c, t)));
    if (d > far) [best, far] = [c, d];
  }
  return best;
}

/** A steady number for a phone that has never picked a colour. */
export function seedColor(seed: string) {
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
  return h % FIRST_COLORS;
}
