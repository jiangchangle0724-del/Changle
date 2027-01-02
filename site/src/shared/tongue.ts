/**
 * What people type at a table, in both languages: which one it is in, and how it goes to the AI that puts it into the
 * other (worker/aiGloss.ts; src/lib/tongues.ts asks). Nothing of the page in here: the rooms server and the tests read it too.
 */
import type { T } from "../i18n";

/** 神回复: which way an answer goes, Chinese into English and anything else in letters into Chinese (null: numbers, a face, nothing to put into words). */
export function otherTongue(text: string): "zh" | "en" | null {
  return /[\u3040-\u30ff\u3400-\u9fff]/.test(text) ? "en" : /\p{L}/u.test(text) ? "zh" : null;
}

export type Tongue = "zh" | "en";
/**
 * The language a card was typed in (null: nothing to put into words). One in English may have a name in Chinese in it, or
 * have somebody say 我爱你; one in Chinese may ask for a line of Let It Go. `names`: everybody at the table.
 */
export function tongueOf(text: string, names: readonly string[] = []): Tongue | null {
  const says = unnamed(text, names).text.replace(/[PQ]\d+/g, " ");
  const han = says.match(/[\u3040-\u30ff\u3400-\u9fff]/g)?.length ?? 0;
  if (!han) return /\p{L}/u.test(says) ? "en" : null;
  return /^[^\p{L}]*[a-z\u00c0-\u024f]/iu.test(says) && (says.match(/[a-z\u00c0-\u024f][a-z\u00c0-\u024f'’-]*/gi)?.length ?? 0) > han ? "en" : "zh";
}

/** Whether it says something in that language at all (a name keeps its own letters: "Where did 老王 go" is English). */
export const says = (text: string, lang: Tongue): boolean => (lang === "en" ? /[a-z]{2}/i : /[\u3400-\u9fff]/).test(text);

/** Something typed in one language as both have it. `too`: its other half; until that has come both say it as it was typed. */
export const inBoth = (text: string, lang: Tongue | null, too?: string): T => (lang === "en" ? { zh: too || text, en: text } : { zh: text, en: too || text });

/** How long a card somebody writes may be: the same thing takes twice the letters in English. */
export const cardRoom = (text: string): number => (tongueOf(text) === "zh" ? 60 : 120);

const HAN = /[\u3400-\u9fff]/;
/** (a letter of a word, as far as the edge of a name goes: 和Jay吃饭 has Jay in it, and Jaywalking hasn't) */
const LATIN = "A-Za-z0-9\u00c0-\u024f";

/**
 * A text as it is sent: P1, P2… for whoever at the table it names, so that nobody's name leaves the phone; and the way
 * back (null when the other half has lost one of them, or made one up).
 */
export function unnamed(text: string, names: readonly string[]): { text: string; back: (said: string) => string | null } {
  // (somebody did write P1: another letter then)
  const letter = /p\d/i.test(text) ? "Q" : "P";
  const used: string[] = [];
  let sent = text;
  // (the longest first: 小明明 before 小明. One letter is no name anybody would know somebody by, and is in half of all words)
  for (const name of [...new Set(names.map((n) => n.trim()))].filter((n) => Array.from(n).length > 1).sort((a, b) => b.length - a.length)) {
    const word = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const as = `${letter}${used.length + 1}`;
    const now = HAN.test(name) ? sent.split(name).join(as) : sent.replace(new RegExp(`(^|[^${LATIN}])${word}(?![${LATIN}])`, "gi"), (_, before: string) => before + as);
    if (now === sent) continue;
    used.push(name);
    sent = now;
  }
  const tag = new RegExp(`${letter}(\\d+)`, "g");
  return {
    text: sent,
    back: (said) => {
      const has = new Set<number>();
      let lost = false;
      const out = said.replace(tag, (_, n: string) => {
        const name = used[Number(n) - 1];
        if (!name) lost = true;
        has.add(Number(n));
        return name ?? "";
      });
      if (lost || has.size < used.length) return null;
      // (Chinese has no spaces between its words: none round a Chinese name that has taken the place of a P1)
      return used.length && tongueOf(said) === "zh" ? out.replace(/([\u3400-\u9fff])\s+(?=[\u3400-\u9fff])/g, "$1") : out;
    },
  };
}
