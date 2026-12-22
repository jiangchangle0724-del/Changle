/** The gel palette a person without a photo is drawn from. */
export const AV_COLORS = ["#b072ff", "#4be38f", "#ffb82e", "#31b9ff", "#ff5fa2", "#b6e83a", "#ff6b5e", "#8c86ff", "#2ed3d9", "#ff8c42", "#e765f0", "#5b9bff", "#f5df3b", "#22d3a6", "#ff9cc5"];

/**
 * Tonight's people on this phone each keep one color, by their place in the list: on the home page, in
 * every game's people row, on the bottle's table, on the ballot. No two share one (a color worked out
 * from the name could).
 */
export const personColor = (i: number) => AV_COLORS[((i % AV_COLORS.length) + AV_COLORS.length) % AV_COLORS.length];

/** What stands for a name on a round face: its first character, or its first letter. */
export function initialOf(name: string) {
  const s = name.trim();
  if (!s) return "?";
  return /[㐀-鿿]/.test(s[0]) ? s[0] : s[0].toUpperCase();
}
