// How a person looks at the table: a color that is theirs on every screen, and the one character
// on their head.

/** Head and shoulders, for the first eight people and round again. Ink reads on every head (10:1 and more). */
export const TONES: readonly { head: string; body: string }[] = [
  { head: "#ffd98f", body: "#ffab3d" },
  { head: "#ffc9e0", body: "#ff8dba" },
  { head: "#c5e9ff", body: "#6cc2ff" },
  { head: "#c9f5da", body: "#5cd99a" },
  { head: "#e2dcff", body: "#a898ff" },
  { head: "#ffd8c9", body: "#ff9674" },
  { head: "#fff0a6", body: "#eed031" },
  { head: "#c9f3f1", body: "#57cdca" },
];
/** By the order people joined in, so the first eight all differ. */
export const toneOf = (index: number): { head: string; body: string } => TONES[((index % TONES.length) + TONES.length) % TONES.length];

/** Their mouth, on a head 21 across the middle: whoever can come smiles, whoever will try is making up their mind. The eyes are two dots at ±6. */
export const MOUTH = { yes: "M-5 4.500q5 5.500 10 0", maybe: "M-4.500 7h9" } as const;

const HAN = /\p{Script=Han}/u;
/** What stands for a name on its head: 小李 is 李, 王小明 is 明, May is M, 阿May is M, 👩‍🍳 is itself. */
export function initialOf(name: string): string {
  const chars = [...name.trim()];
  if (chars.length === 0) return "?";
  const last = chars[chars.length - 1];
  if (HAN.test(last)) return last;
  const latin = chars.find((ch) => /[\p{L}\p{N}]/u.test(ch) && !HAN.test(ch));
  return (latin ?? chars[0]).toUpperCase();
}

/** A name short enough for under a seat: about eight letters, or four Chinese characters, wide. */
export function shortName(name: string, wide = 8): string {
  const widthOf = (ch: string) => ((ch.codePointAt(0) ?? 0) >= 0x2e80 ? 2 : 1);
  const chars = [...name];
  if (chars.reduce((sum, ch) => sum + widthOf(ch), 0) <= wide) return name;
  let used = 0;
  let out = "";
  for (const ch of chars) {
    if (used + widthOf(ch) > wide - 1) break;
    used += widthOf(ch);
    out += ch;
  }
  return `${out.trimEnd()}…`;
}
