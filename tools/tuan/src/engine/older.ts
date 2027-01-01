// A pattern that looks behind itself, (?<=…) or (?<!…), on a phone that can't read one (T219). An iPhone before iOS 16.4
// (an iPhone 7 stays at 15.8) stops at the first it meets, and everything in the same script with it: the whole sheet never
// opens. So scripts/build.mjs has each of them made here. A phone that can read it gets it as it's written. For one that
// can't, the text is marked first: a mark at every place that has what the pattern looks for behind it, in characters nobody
// writes. The pattern, made over to step across the marks, asks for a mark ahead of it instead. The phone does all the
// finding itself, so what's found is the same, down to what it tries again (tests/older.test.mjs has both read the same lists).

const BEHIND = /\(\?<[=!]/;
/** The marks: one at every place a letter begins, then one for each thing the pattern looks behind itself for. */
const PLACE = 0xed00;
const MOST = 62;
const MARK = `[\\u${PLACE.toString(16)}-\\u${(PLACE + MOST + 1).toString(16)}]`;
const MARKS = new RegExp(MARK, "g");
/** One thing of a pattern after another: a class, a group's beginning, how many, a letter. */
const TOKEN = /\\[pP]\{[^}]*\}|\\u\{[\da-fA-F]+\}|\\u[\da-fA-F]{4}|\\x[\da-fA-F]{2}|\\k<\w+>|\\[^]|\[(?:\\[^]|[^\]\\])*\]|\(\?<\w+>|\(\?<?[:=!]|[*+?]\??|\{\d+(?:,\d*)?\}\??|[^]/y;
const MANY = /^(?:[*+?]|\{\d+(?:,\d*)?\})/;

const tokenAt = (source: string, at: number): string => {
  TOKEN.lastIndex = at;
  return TOKEN.exec(source)?.[0] ?? source[at];
};
/** Where the group that begins at `from` ends: its closing bracket. */
function endOf(source: string, from: number): number {
  let open = 0;
  for (let at = from; at < source.length; ) {
    const one = tokenAt(source, at);
    if (one[0] === "(") open++;
    else if (one === ")" && --open === 0) return at;
    at += one.length;
  }
  throw new SyntaxError(`no end: ${source}`);
}

interface MadeOver {
  /** The pattern, asking for marks. */
  over: string;
  /** The pattern without what it looks behind for: where even this finds nothing, nor would the pattern. (None when that isn't sure.) */
  loose: string | null;
  /** What's marked: what has to be behind a place, or "" for the edge of a word. */
  marked: string[];
}
function makeOver(source: string, wide: boolean, dotAll: boolean): MadeOver {
  const marked: string[] = [];
  const ahead = (what: string, not: boolean): string => {
    let at = marked.indexOf(what);
    if (at < 0) at = marked.push(what) - 1;
    if (at >= MOST) throw new SyntaxError(`too much to mark: ${source}`);
    return `(?${not ? "!" : "="}${MARK}*\\u${(PLACE + 1 + at).toString(16)})`;
  };
  let [over, loose, sure] = ["", "", true];
  const open: boolean[] = [];
  for (let at = 0; at < source.length; ) {
    let one = tokenAt(source, at);
    if (one === "(?<=" || one === "(?<!") {
      const end = endOf(source, at), what = source.slice(at + 4, end);
      // (what's behind is looked at without what comes after it)
      if (/\(\?[=!]|\\[bB]$|\((?!\?)/.test(what.replace(/\[(?:\\[^]|[^\]\\])*\]|\\[^bB]/g, ""))) throw new SyntaxError(`looks ahead from behind: ${source}`);
      over += ahead(what, one === "(?<!");
      if (open.includes(true)) sure = false;
      at = end + 1;
      continue;
    }
    // (a letter of two halves is one only to a pattern that says so)
    if (wide && /^[\ud800-\udbff]$/.test(one) && /^[\udc00-\udfff]/.test(source.slice(at + 1))) one += source[at + 1];
    at += one.length;
    if (/^\\(?:[1-9]|k<)/.test(one)) throw new SyntaxError(`what was found, again: ${source}`);
    if (one[0] === "(") open.push(one === "(?!");
    else if (one === ")") open.pop();
    if (one === "\\b" || one === "\\B") over += ahead("", one === "\\B");
    else if (one === "$") over += `(?=${MARK}*$)`;
    else if (one[0] === "(" || one === ")" || one === "|" || one === "^" || MANY.test(one)) over += one;
    else {
      // one letter of the text: past the marks before it, and never one of them
      const letter = one === "." && !dotAll ? "[^\\n\\r\\u2028\\u2029]" : one === "." ? "[^]" : /^[\]{}]$/.test(one) ? `\\${one}` : one;
      const step = `${MARK}*${/^(?:\[|\\[SDWP])/.test(letter) ? `(?!${MARK})` : ""}${letter}`;
      over += MANY.test(source.slice(at)) ? `(?:${step})` : step;
    }
    loose += one;
  }
  return { over: `(?=\\u${PLACE.toString(16)})(?:${over})`, loose: sure ? loose : null, marked };
}

/** Of the last text, the places that have a thing behind them: a line is read by many patterns, and half of them look for the same. */
let of = "";
const known = new Map<string, readonly boolean[]>();
const ONE = /^(?:\[(?:\\[^]|[^\]\\])*\]|\\[pP]\{[^}]*\}|\\[^bBkpPux\d]|[^\\()[\]|*+?{}^$.])$/u;
const WORD = /\w/;
/** One letter in two halves (an emoji, a rare character). */
const HALVES = /^[\ud800-\udbff][\udc00-\udfff]$/;
function behind(what: string, text: string, flags: string): readonly boolean[] {
  if (of !== text) {
    of = text;
    known.clear();
  }
  const key = `${flags}/${what}`;
  const had = known.get(key);
  if (had) return had;
  const places: boolean[] = [false];
  if (!what) for (let at = 0; at <= text.length; at++) places[at] = WORD.test(text[at - 1] ?? " ") !== WORD.test(text[at] ?? " ");
  else if (ONE.test(what)) {
    const last = new RegExp(`^${what}$`, flags);
    for (let at = 1; at <= text.length; at++) places[at] = last.test(flags.includes("u") && HALVES.test(text.slice(at - 2 > 0 ? at - 2 : 0, at)) ? text.slice(at - 2, at) : text[at - 1]);
  } else {
    const before = older(`(?:${what})$`, flags);
    for (let at = 0; at <= text.length; at++) places[at] = before.test(text.slice(0, at));
    // (it may have read the text's beginnings with the same words)
    if (of !== text) {
      of = text;
      known.clear();
    }
  }
  known.set(key, places);
  return places;
}

export class Older extends RegExp {
  private readonly made: MadeOver;
  private readonly finds: RegExp;
  private readonly quick: RegExp | null;
  private readonly how: string;
  private last: { text: string; over: string; places: number[] } | null = null;

  constructor(from: string, flags: string) {
    super("", flags);
    Object.defineProperty(this, "source", { value: from });
    const made = makeOver(from, flags.includes("u"), flags.includes("s"));
    this.made = made;
    this.finds = new RegExp(made.over, flags);
    this.quick = made.loose === null ? null : new RegExp(made.loose, flags);
    this.how = flags.replace(/[gy]/g, "");
  }
  /** (split and matchAll make a copy of it: that's made here as well) */
  static get [Symbol.species](): RegExpConstructor {
    return older as unknown as RegExpConstructor;
  }

  private mark(text: string): { text: string; over: string; places: number[] } {
    if (this.last?.text === text) return this.last;
    const has = this.made.marked.map((what) => behind(what, text, this.how));
    const wide = this.how.includes("u");
    const places: number[] = [];
    let over = "";
    for (let at = 0; at <= text.length; at++) {
      places.push(over.length);
      if (!wide || !at || !HALVES.test(text.slice(at - 1, at + 1))) {
        over += String.fromCharCode(PLACE);
        for (let n = 0; n < has.length; n++) if (has[n][at]) over += String.fromCharCode(PLACE + 1 + n);
      }
      over += text[at] ?? "";
    }
    return (this.last = { text, over, places });
  }

  exec(said: string): RegExpExecArray | null {
    const text = String(said);
    const on = this.global || this.sticky;
    const from = on ? this.lastIndex : 0;
    const none = (): null => {
      if (on) this.lastIndex = 0;
      return null;
    };
    if (from > text.length) return none();
    if (this.quick) {
      this.quick.lastIndex = from;
      if (!this.quick.test(text)) return none();
    }
    const { over, places } = this.mark(text);
    this.finds.lastIndex = places[from];
    const found = this.finds.exec(over);
    if (!found) return none();
    const bare = (one: string | undefined): string | undefined => one?.replace(MARKS, "");
    const result = found.map(bare) as unknown as RegExpExecArray;
    result.index = places.indexOf(found.index);
    result.input = text;
    result.groups = found.groups && Object.fromEntries(Object.entries(found.groups).map(([name, one]) => [name, bare(one) as string]));
    if (on) this.lastIndex = result.index + result[0].length;
    return result;
  }
}

const CAN = ((): boolean => {
  try {
    return new RegExp("(?<=a)b").test("ab");
  } catch {
    return false;
  }
})();

/** new RegExp(…), on any phone. */
export function older(pattern: string | RegExp, flags?: string): RegExp {
  const how = flags ?? (typeof pattern === "string" ? "" : pattern.flags);
  const from = typeof pattern === "string" ? pattern : pattern.source;
  return CAN || !BEHIND.test(from) ? new RegExp(from, how) : new Older(from, how);
}
