/**
 * Patterns that look behind themselves, (?<!…) and (?<=…). An iPhone before iOS 16.4 (March 2023) can't read one, and a
 * file with one written out in it doesn't run there at all: until 2026-12-26 两清 didn't open on those phones. So none is
 * written out in src/split (tests/split-older.test.ts looks), and the ones a sentence and a purchase's kind are read by
 * are made here: as they are where the browser can read them, and where it can't, without that part, which is then
 * looked at by itself wherever something is found.
 */
const CAN = (() => {
  try {
    return !!new RegExp("(?<!a)b");
  } catch {
    return false;
  }
})();

/** Before a Latin word in a pattern: it begins there, and isn't the end of another (got, not forgot). */
export const WORD_STARTS = CAN ? "(?<![A-Za-z])" : "";

/** `source` as a pattern, found only where nothing that `before` says stands right before it. */
export const pattern = (source: string, flags = "", before = ""): RegExp =>
  CAN ? new RegExp(before ? `(?<!${before})(?:${source})` : source, flags) : new Looked(source, flags, before ? new RegExp(`(?:${before})$`, flags.replace(/[gy]/g, "")) : null);

/**
 * A list of words that count wherever they stand, with (?<=…) and (?<!…) of their own, one character each: where the
 * browser can't, that character is taken along, by itself.
 */
export function anywhere(words: string): string {
  let n = 0;
  return CAN ? words : `(?<anywhere>${words.replace(/\(\?<([=!])((?:\[[^\]]*\]|[^()[\]])+)\)/g, (_, is: string, before: string) => (is === "=" ? `(?<along${n++}>${before})` : `(?:^|(?<along${n++}>(?!${before})[^]))`))})`;
}
/** How long what was found is, without what was only taken along. */
export const lengthOf = (found: RegExpMatchArray): number =>
  Object.entries(found.groups ?? {}).reduce((long, [name, taken]) => long - (name.startsWith("along") && taken ? taken.length : 0), found[0].length);

/** A pattern for a browser that can't look behind: what it finds counts only if what stands before it says so too. */
class Looked extends RegExp {
  /** Finds it, from wherever it is told to begin. */
  private readonly by: RegExp;
  private readonly before: RegExp | null;

  // (matchAll and split make another of the same kind, out of this one and its flags)
  constructor(source: string | RegExp, flags = "", before: RegExp | null = null) {
    super(source, flags);
    this.by = new RegExp(source, /[gy]/.test(flags) ? flags : `${flags}g`);
    this.before = source instanceof Looked ? source.before : before;
  }

  /** Never in the middle of a Latin word, nor right after what mustn't be there. */
  private counts(text: string, { index, groups }: RegExpExecArray) {
    const inside = !groups?.anywhere && [index - 1, index].every((i) => /[A-Za-z]/.test(text.charAt(i)));
    return !inside && !this.before?.test(text.slice(0, index));
  }

  exec(text: string) {
    const goesOn = this.global || this.sticky;
    this.by.lastIndex = goesOn ? this.lastIndex : 0;
    let found = this.by.exec(text);
    while (found && !this.counts(text, found)) {
      this.by.lastIndex = found.index + 1;
      found = this.sticky ? null : this.by.exec(text);
    }
    if (goesOn) this.lastIndex = found ? this.by.lastIndex : 0;
    return found;
  }
}
