import { DRAW_WORDS } from "../../../data/drawGuess";

/**
 * 你画我猜 online, from halfway through a round: pieces of the answer among pieces of other words, to tap
 * in order instead of typing. For whoever can't type Chinese, or can't type fast enough: a tap is a
 * tap. In Chinese the pieces are characters; in English the letters of a short word, or two to four
 * letters at a time of a longer one (whole words when they're short).
 */
export type DrawBank = {
  /** the pieces, shuffled */
  zh: string[];
  en: string[];
  /** how many of them make the answer */
  zhN: number;
  enN: number;
};

type Dice = { int(n: number): number; shuffle<T>(a: T[]): T[] };

/** A Chinese word in pieces: its characters (and letters, 深夜emo). */
export const zhPieces = (zh: string) => [...zh].filter((c) => /[\p{L}\p{N}]/u.test(c));

/** An English word or phrase in pieces: its letters while there are eight or fewer, then chunks. */
export function enPieces(en: string): string[] {
  const words = en
    .toLowerCase()
    .split(/[\s-]+/)
    .map((w) => w.replace(/[^\p{L}\p{N}]/gu, ""))
    .filter(Boolean);
  const letters = words.join("");
  if (letters.length <= 8) return [...letters];
  return words.flatMap((w) => {
    if (w.length <= 4) return [w];
    const n = Math.ceil(w.length / 3);
    return Array.from({ length: n }, (_, i) => w.slice(Math.floor((i * w.length) / n), Math.floor(((i + 1) * w.length) / n)));
  });
}

export function bankOf(w: { zh: string; en: string }, dice: Dice): DrawBank {
  const other = () => DRAW_WORDS[dice.int(DRAW_WORDS.length)];
  const fill = (mine: string[], total: number, from: () => string[]) => {
    const all = [...mine];
    // (a word list this long runs out of patience long before it runs out of pieces)
    for (let tries = 0; all.length < total && tries < 400; tries++) {
      const some = from();
      const p = some[dice.int(Math.max(1, some.length))];
      if (p && !all.includes(p)) all.push(p);
    }
    return dice.shuffle(all);
  };
  const zh = zhPieces(w.zh);
  const en = enPieces(w.en);
  const single = en.every((p) => p.length === 1);
  return {
    zhN: zh.length,
    enN: en.length,
    zh: fill(zh, zh.length <= 4 ? 10 : zh.length + 6, () => zhPieces(other().zh).filter((c) => /\p{Script=Han}/u.test(c))),
    en: single
      ? // (letters may come twice, as they do in words: any letter of any word will do)
        fill(en, 12, () => [...other().en.toLowerCase()].filter((c) => /[a-z]/.test(c)))
      : fill(en, Math.max(10, en.length + 4), () => enPieces(other().en).filter((p) => p.length > 1)),
  };
}
