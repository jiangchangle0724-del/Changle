// 连着打的中文 (T230): Chinese runs its words together, so somebody after 手工猪肉白菜水饺 types 猪肉水饺, and no name holds that as it
// stands. A name has what was typed when it can be taken apart into pieces that are all in it, near each other. Pure rules: the
// server's searches use them (src/server/worker.ts), and a phone's (src/client/alike.ts).

/** How much may stand between them: 猪肉[白菜]水饺, 草莓[奶油夹心]蛋糕. */
const BETWEEN = 8;
/** What's typed is looked for so from three characters (two are one word) to ten (more is a sentence). */
const RUN = /^[\u3400-\u9fff]{3,10}$/;

/** Whether all of it is in this stretch of a text, in pieces of two characters or more, in whatever order. */
function inStretch(run: string, near: string): boolean {
  const upTo = [true, false];
  for (let end = 2; end <= run.length; end++) {
    upTo[end] = false;
    for (let at = 0; at <= end - 2 && !upTo[end]; at++) upTo[end] = upTo[at] && near.includes(run.slice(at, end));
  }
  return upTo[run.length];
}

/**
 * Whether a text has this in pieces of two characters or more (韭菜猪肉水饺 has 猪肉韭菜水饺); the last may be one, what it's made
 * into, after the rest (牛肉|面, 海鲜|粥). Null for what isn't looked for so. Both as they're compared: plainOf. (A stretch of the
 * text at a time, and each but once: what's typed is anybody's, and may be one character over and over.)
 */
export function inPieces(typed: string): ((text: string) => boolean) | null {
  if (!RUN.test(typed)) return null;
  const chars = [...new Set(typed)];
  const [rest, last] = [typed.slice(0, -1), typed.slice(-1)];
  return (text) => {
    if (!chars.every((char) => text.includes(char))) return false;
    for (let from = 0; from < text.length; from++) {
      if (!typed.includes(text[from])) continue;
      const near = text.slice(from, from + typed.length + BETWEEN);
      if (inStretch(typed, near) || inStretch(rest, near.slice(0, Math.max(0, near.lastIndexOf(last))))) return true;
    }
    return false;
  };
}

/** What's typed as it's looked for so: without the 子 or 儿 that names leave out (猪肉饺子, 猪肉水饺). */
export const withoutEnd = (typed: string): string => (/^[\u3400-\u9fff]{2,}[子儿]$/.test(typed) ? typed.slice(0, -1) : typed);

/** One of them, in English: cookies finds Cookie box, berries Blueberry jam, tomatoes Tomato soup. (The other way round it's found as it is.) */
export function singles(word: string): string[] {
  if (!/^[a-z]{2,}[a-rt-z]s$/.test(word)) return [];
  const less = [word.slice(0, -1)];
  if (word.endsWith("ies")) less.push(`${word.slice(0, -3)}y`);
  if (/(?:[sc]h|[xoz])es$/.test(word)) less.push(word.slice(0, -2));
  return less;
}
