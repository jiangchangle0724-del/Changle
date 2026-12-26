// The words of a PDF and where each stands on its page (T192), for a price list or a menu that's one (pdf-rows.ts makes
// rows of them). No library: the usual one is half a megabyte, and what's wanted is only the text. So this reads as much of
// the format as that takes: its objects, wherever they are in the file; pages, and the drawings pages share; what draws
// text; and what a font's codes stand for. A page that's a scan has no words, and a font that doesn't say what its codes
// are can't be read: those come back as nothing, and the page says what to do instead (ui/table-text.ts).
import { TableError } from "./office";

/** A name ("/Type") is a string with its slash; words are bytes; a reference is the number of an object. */
type Obj = null | boolean | number | string | Uint8Array | Ref | Op | Obj[] | Dict | Stream;
type Dict = Map<string, Obj>;
class Ref {
  constructor(readonly no: number) {}
}
/** A bare word: what draws something, or "obj", "stream". */
class Op {
  constructor(readonly op: string) {}
}
class Stream {
  constructor(readonly dict: Dict, readonly from: number) {}
}

/** A piece of text on a page: from `x` to `to`, on the line `y` (more is further down), `high` as its letters are; `font`: which, and how large. */
export interface Word {
  x: number;
  to: number;
  y: number;
  high: number;
  text: string;
  font: string;
}

const PAGES_MOST = 40;
const OBJECTS_MOST = 200_000;

// ---------- its marks ----------

const SPACE = new Set([0, 9, 10, 12, 13, 32]);
const ENDS = new Set([0, 9, 10, 12, 13, 32, 40, 41, 60, 62, 91, 93, 123, 125, 47, 37]);
const hexOf = (ch: number): number => (ch >= 48 && ch <= 57 ? ch - 48 : ch >= 65 && ch <= 70 ? ch - 55 : ch >= 97 && ch <= 102 ? ch - 87 : -1);
const ESCAPED: Record<number, number> = { 110: 10, 114: 13, 116: 9, 98: 8, 102: 12 };

/** Reads one thing after another. `refs`: "12 0 R" is a reference (not where things are drawn). */
class Reader {
  constructor(readonly bytes: Uint8Array, public at = 0, readonly refs = true) {}
  private skip(): void {
    for (; this.at < this.bytes.length; this.at++) {
      const ch = this.bytes[this.at];
      if (ch === 37) while (this.at < this.bytes.length && this.bytes[this.at] !== 10 && this.bytes[this.at] !== 13) this.at++;
      else if (!SPACE.has(ch)) return;
    }
  }
  private bare(): string {
    const from = this.at;
    while (this.at < this.bytes.length && !ENDS.has(this.bytes[this.at])) this.at++;
    let text = "";
    for (let at = from; at < this.at; at++) text += String.fromCharCode(this.bytes[at]);
    return text;
  }
  /** The next thing, or undefined at the end; `]` and `>>` come back as words. */
  next(): Obj | undefined {
    this.skip();
    const ch = this.bytes[this.at];
    if (ch === undefined) return undefined;
    if (ch === 47) {
      this.at++;
      return `/${this.bare().replace(/#([\da-f]{2})/gi, (_, hex: string) => String.fromCharCode(parseInt(hex, 16)))}`;
    }
    if (ch === 40) return this.words();
    if (ch === 60 && this.bytes[this.at + 1] === 60) return this.dict();
    if (ch === 60) return this.hex();
    if (ch === 91) {
      this.at++;
      const list: Obj[] = [];
      for (let one = this.next(); one !== undefined && !(one instanceof Op && one.op === "]"); one = this.next()) list.push(one);
      return list;
    }
    if (ch === 93 || ch === 123 || ch === 125 || ch === 41) {
      this.at++;
      return new Op(String.fromCharCode(ch));
    }
    if (ch === 62) {
      this.at += this.bytes[this.at + 1] === 62 ? 2 : 1;
      return new Op(">>");
    }
    const word = this.bare();
    if (/^[+-]?(?:\d+\.?\d*|\.\d+)(?:-\d*)?$/.test(word)) {
      if (this.refs && /^\d+$/.test(word)) {
        const back = this.at;
        this.skip();
        if (/^\d+$/.test(this.bare())) {
          this.skip();
          if (this.bytes[this.at] === 82 && (this.at + 1 >= this.bytes.length || ENDS.has(this.bytes[this.at + 1]))) {
            this.at++;
            return new Ref(Number(word));
          }
        }
        this.at = back;
      }
      return parseFloat(word);
    }
    return word === "true" ? true : word === "false" ? false : word === "null" ? null : new Op(word);
  }
  private words(): Uint8Array {
    const out: number[] = [];
    let deep = 0;
    for (this.at++; this.at < this.bytes.length; this.at++) {
      let ch = this.bytes[this.at];
      if (ch === 41 && deep-- === 0) {
        this.at++;
        break;
      }
      if (ch === 40) deep++;
      if (ch === 92) {
        ch = this.bytes[++this.at];
        if (ch >= 48 && ch <= 55) {
          let n = 0;
          for (let i = 0; i < 3 && this.bytes[this.at] >= 48 && this.bytes[this.at] <= 55; i++) n = n * 8 + this.bytes[this.at++] - 48;
          this.at--;
          out.push(n & 255);
          continue;
        }
        // (a line that goes on)
        if (ch === 13 || ch === 10) {
          if (ch === 13 && this.bytes[this.at + 1] === 10) this.at++;
          continue;
        }
        ch = ESCAPED[ch] ?? ch;
      }
      out.push(ch);
    }
    return new Uint8Array(out);
  }
  private hex(): Uint8Array {
    const out: number[] = [];
    let half = -1;
    for (this.at++; this.at < this.bytes.length && this.bytes[this.at] !== 62; this.at++) {
      const n = hexOf(this.bytes[this.at]);
      if (n < 0) continue;
      if (half < 0) half = n;
      else {
        out.push(half * 16 + n);
        half = -1;
      }
    }
    this.at++;
    if (half >= 0) out.push(half * 16);
    return new Uint8Array(out);
  }
  private dict(): Dict | Stream {
    this.at += 2;
    const dict: Dict = new Map();
    for (let key = this.next(); typeof key === "string"; key = this.next()) {
      const value = this.next();
      if (value === undefined || value instanceof Op) break;
      dict.set(key.slice(1), value);
    }
    const back = this.at;
    this.skip();
    if (this.refs && this.bare() === "stream") {
      if (this.bytes[this.at] === 13) this.at++;
      if (this.bytes[this.at] === 10) this.at++;
      return new Stream(dict, this.at);
    }
    this.at = back;
    return dict;
  }
}

// ---------- what's in the file ----------

async function inflated(packed: Uint8Array<ArrayBuffer>): Promise<Uint8Array<ArrayBuffer>> {
  if (typeof DecompressionStream === "undefined") throw new TableError("browser");
  const reader = new Blob([packed]).stream().pipeThrough(new DecompressionStream("deflate")).getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    for (let next = await reader.read(); !next.done && size < 60_000_000; next = await reader.read()) {
      chunks.push(next.value);
      size += next.value.length;
    }
  } catch {
    // (it says more after its end, or it's cut short: what came of it counts)
  }
  const whole = new Uint8Array(size);
  let at = 0;
  for (const chunk of chunks) {
    whole.set(chunk, at);
    at += chunk.length;
  }
  return whole;
}
/** Five letters for four bytes. */
function from85(text: Uint8Array): Uint8Array<ArrayBuffer> {
  const out: number[] = [];
  let [n, count] = [0, 0];
  const put = (many: number) => {
    for (let i = 0; i < many; i++) out.push(Math.floor(n / 256 ** (3 - i)) % 256);
    [n, count] = [0, 0];
  };
  for (const ch of text) {
    if (ch === 126) break;
    if (ch === 122 && !count) out.push(0, 0, 0, 0);
    else if (ch >= 33 && ch <= 117) {
      n = n * 85 + ch - 33;
      if (++count === 5) put(4);
    }
  }
  if (count > 1) {
    const many = count - 1;
    for (; count < 5; count++) n = n * 85 + 84;
    put(many);
  }
  return new Uint8Array(out);
}
/** Rows written as what changed from the row before (how the lists of objects often are). */
function unpredicted(bytes: Uint8Array<ArrayBuffer>, across: number, each: number): Uint8Array<ArrayBuffer> {
  const out = new Uint8Array(Math.floor(bytes.length / (across + 1)) * across);
  for (let row = 0; row * across < out.length; row++) {
    const how = bytes[row * (across + 1)];
    for (let i = 0; i < across; i++) {
      const at = row * across + i;
      const left = i >= each ? out[at - each] : 0;
      const up = row ? out[at - across] : 0;
      const corner = row && i >= each ? out[at - across - each] : 0;
      const near = left + up - corner;
      const [a, b, c] = [Math.abs(near - left), Math.abs(near - up), Math.abs(near - corner)];
      out[at] = bytes[row * (across + 1) + 1 + i] + (how === 1 ? left : how === 2 ? up : how === 3 ? (left + up) >> 1 : how === 4 ? (a <= b && a <= c ? left : b <= c ? up : corner) : 0);
    }
  }
  return out;
}

class File {
  /** the file a character a byte, to look for things in */
  private readonly text: string;
  private readonly places = new Map<number, number>();
  private readonly known = new Map<number, Obj>();
  constructor(private readonly bytes: Uint8Array<ArrayBuffer>) {
    this.text = new TextDecoder("latin1").decode(bytes);
  }
  /** Where every object is: looked for, not taken from the file's own table, which is often wrong. The later of two stands. */
  async open(): Promise<void> {
    if (/\/Encrypt\s*(?:\d+\s+\d+\s+R|<<)/.test(this.text)) throw new TableError("locked");
    const lists: number[] = [];
    for (const m of this.text.matchAll(/(?<!\d)(\d{1,7})\s+\d{1,5}\s+obj(?![a-z])/g)) {
      const no = Number(m[1]);
      this.places.set(no, m.index + m[0].length);
      if (/^[^>]{0,400}\/ObjStm/.test(this.text.slice(m.index + m[0].length, m.index + m[0].length + 420).split("stream")[0])) lists.push(no);
      if (this.places.size > OBJECTS_MOST) throw new TableError("large");
    }
    for (const no of lists) {
      const list = this.get(new Ref(no));
      if (!(list instanceof Stream)) continue;
      const bytes = await this.data(list);
      const [many, first] = [this.get(list.dict.get("N")), this.get(list.dict.get("First"))];
      if (typeof many !== "number" || typeof first !== "number") continue;
      const head = new Reader(bytes, 0, false);
      const at = Array.from({ length: Math.min(many, 20_000) }, () => [head.next(), head.next()]);
      for (const [one, from] of at) {
        // (an object that stands by itself later in the file is newer than one in a list)
        if (typeof one !== "number" || typeof from !== "number" || (this.places.get(one) ?? -1) > (this.places.get(no) ?? 0)) continue;
        this.places.delete(one);
        this.known.set(one, new Reader(bytes, first + from).next() ?? null);
      }
    }
  }
  /** The thing itself, where this is a reference to it. */
  get(one: Obj | undefined): Obj {
    for (let hops = 0; one instanceof Ref && hops < 20; hops++) {
      const { no } = one;
      const at = this.places.get(no);
      if (!this.known.has(no) && at !== undefined) this.known.set(no, new Reader(this.bytes, at).next() ?? null);
      one = this.known.get(no) ?? null;
    }
    return one ?? null;
  }
  dict(one: Obj | undefined): Dict {
    const got = this.get(one);
    return got instanceof Map ? got : got instanceof Stream ? got.dict : new Map();
  }
  list(one: Obj | undefined): Obj[] {
    const got = this.get(one);
    return Array.isArray(got) ? got : [];
  }
  number(one: Obj | undefined, or = 0): number {
    const got = this.get(one);
    return typeof got === "number" ? got : or;
  }
  root(): Dict {
    const all = [...this.text.matchAll(/\/Root\s+(\d+)\s+\d+\s+R/g)].map((m) => this.dict(new Ref(Number(m[1])))).filter((root) => root.has("Pages"));
    return all[all.length - 1] ?? this.dict([...this.places.keys(), ...this.known.keys()].map((no) => new Ref(no)).find((ref) => this.dict(ref).get("Type") === "/Catalog"));
  }
  /** What a stream holds, unpacked; nothing for a picture. */
  async data(stream: Stream): Promise<Uint8Array<ArrayBuffer>> {
    // (its length is often wrong too: then it goes on to where it says it ends. One in a list of objects has no place here)
    const said = this.number(stream.dict.get("Length"), -1);
    const ends = said >= 0 && /^\s*endstream/.test(this.text.slice(stream.from + said, stream.from + said + 20)) ? stream.from + said : this.text.indexOf("endstream", stream.from);
    let bytes = this.bytes.slice(stream.from, ends < 0 ? undefined : ends);
    const filter = this.get(stream.dict.get("Filter") ?? stream.dict.get("F"));
    const filters = Array.isArray(filter) ? filter.map((one) => this.get(one)) : filter ? [filter] : [];
    const parms = this.get(stream.dict.get("DecodeParms") ?? stream.dict.get("DP"));
    for (const [at, how] of filters.entries()) {
      if (how === "/FlateDecode" || how === "/Fl") bytes = await inflated(bytes);
      else if (how === "/ASCII85Decode" || how === "/A85") bytes = from85(bytes);
      else if (how === "/ASCIIHexDecode" || how === "/AHx") {
        const pairs = new TextDecoder("latin1").decode(bytes).replace(/>[^]*$|[^\da-f]/gi, "").match(/../g) ?? [];
        bytes = new Uint8Array(pairs.map((one) => parseInt(one, 16)));
      } else return new Uint8Array();
      const more = this.dict(Array.isArray(parms) ? parms[at] : parms);
      if (this.number(more.get("Predictor")) >= 10) {
        const each = Math.max(1, (this.number(more.get("Colors"), 1) * this.number(more.get("BitsPerComponent"), 8)) >> 3);
        bytes = unpredicted(bytes, Math.ceil((this.number(more.get("Columns"), 1) * this.number(more.get("Colors"), 1) * this.number(more.get("BitsPerComponent"), 8)) / 8), each);
      }
    }
    return bytes;
  }
}

// ---------- what a font's codes stand for ----------

/** The names fonts give their letters, as far as they aren't the letters themselves or "uni4E2D". */
const NAMES: Record<string, string> = Object.fromEntries(
  ("space  |exclam !|quotedbl \"|numbersign #|dollar $|percent %|ampersand &|quotesingle '|parenleft (|parenright )|asterisk *|plus +|comma ,|hyphen -|minus -|period .|slash /|zero 0|one 1|two 2|three 3|four 4|five 5|six 6|seven 7|eight 8|nine 9|colon :|semicolon ;|less <|equal =|greater >|question ?|at @" +
    "|bracketleft [|backslash \\|bracketright ]|underscore _|grave `|braceleft {|bar ||braceright }|asciitilde ~|quoteleft ‘|quoteright ’|quotedblleft “|quotedblright ”|endash –|emdash —|bullet •|ellipsis …|periodcentered ·|degree °|multiply ×|divide ÷|onehalf ½|onequarter ¼|threequarters ¾|cent ¢|sterling £|yen ¥|Euro €" +
    "|registered ®|copyright ©|trademark ™|fi fi|fl fl|ff ff|ffi ffi|ffl ffl|eacute é|egrave è|ecircumflex ê|agrave à|aacute á|acircumflex â|ccedilla ç|ntilde ñ|oacute ó|ocircumflex ô|iacute í|icircumflex î|uacute ú|udieresis ü|odieresis ö|adieresis ä|Eacute É|nbspace  |nonbreakingspace  |sfthyphen -")
    .split("|").flatMap((pair) => (pair ? [[pair.slice(0, pair.indexOf(" ")), pair.slice(pair.indexOf(" ") + 1)]] : [])),
);
NAMES.bar = "|";
const named = (name: string): string => {
  const plain = name.replace(/\..*$/, "");
  const code = /^(?:uni([\dA-F]{4})|u([\dA-F]{4,6}))/.exec(plain);
  // ("a73", "g73": letters numbered by their codes, where nothing better's said; or by nothing anybody could know)
  const number = /^[a-zA-Z](3[3-9]|[4-9]\d|1[01]\d|12[0-6])$/.exec(plain)?.[1];
  return code ? String.fromCodePoint(Math.min(0x10ffff, parseInt(code[1] ?? code[2], 16))) : (NAMES[plain] ?? (plain.length === 1 ? plain : number ? String.fromCharCode(Number(number)) : ""));
};
/** Codes that are the characters of a country's own: which the browser knows. */
const OWN: [RegExp, string][] = [
  [/^\/(?:Uni(?:GB|CNS|JIS|KS)|Identity-UTF16)/, "utf-16be"],
  [/^\/(?:GB|GBK|GBpc)/, "gb18030"],
  [/^\/(?:B5|ETen|ETenms|HK)/, "big5"],
  [/^\/(?:83pv|90ms|90pv|Add|Ext|RKSJ)/, "shift_jis"],
  [/^\/KSC/, "euc-kr"],
];

interface Font {
  /** a string's characters: what each says ("" where that isn't known), and how wide it is, in thousandths */
  read: (bytes: Uint8Array) => { text: string; wide: number; space: boolean }[];
}

/** What a font says its codes stand for (its ToUnicode). `long`: how many bytes a code has. */
function codesIn(text: string): { of: Map<number, string>; long: number } {
  const of = new Map<number, string>();
  let long = 0;
  const said = (hex: string): string => {
    const units = hex.replace(/\s/g, "").match(/.{4}/g) ?? [];
    return units.length ? String.fromCharCode(...units.map((one) => parseInt(one, 16))) : hex ? String.fromCharCode(parseInt(hex, 16)) : "";
  };
  for (const [, part] of text.matchAll(/begincodespacerange([^]*?)endcodespacerange/g)) for (const [, from] of part.matchAll(/<([\da-f\s]+)>\s*<[\da-f\s]+>/gi)) long = Math.max(long, from.replace(/\s/g, "").length / 2);
  for (const [, part] of text.matchAll(/beginbfchar([^]*?)endbfchar/g)) for (const [, from, to] of part.matchAll(/<([\da-f\s]+)>\s*<([\da-f\s]*)>/gi)) of.set(parseInt(from.replace(/\s/g, ""), 16), said(to));
  for (const [, part] of text.matchAll(/beginbfrange([^]*?)endbfrange/g))
    for (const [, a, b, first, many] of part.matchAll(/<([\da-f\s]+)>\s*<([\da-f\s]+)>\s*(?:<([\da-f\s]*)>|\[([^\]]*)\])/gi)) {
      const [from, to] = [parseInt(a.replace(/\s/g, ""), 16), parseInt(b.replace(/\s/g, ""), 16)];
      const list = many === undefined ? null : [...many.matchAll(/<([\da-f\s]*)>/gi)].map((m) => said(m[1]));
      const start = first === undefined ? "" : said(first);
      for (let code = from; code <= Math.min(to, from + 65_535); code++) {
        const last = start.charCodeAt(start.length - 1) + code - from;
        of.set(code, list ? (list[code - from] ?? "") : start.slice(0, -1) + String.fromCharCode(last));
      }
    }
  return { of, long };
}

async function fontOf(file: File, dict: Dict): Promise<Font> {
  const said = file.get(dict.get("ToUnicode"));
  const codes = said instanceof Stream ? codesIn(new TextDecoder("latin1").decode(await file.data(said))) : null;
  // (its codes are the characters themselves)
  const same = typeof said === "string" && said.startsWith("/Identity");
  const encoding = file.get(dict.get("Encoding"));
  if (dict.get("Subtype") === "/Type0") {
    const under = file.dict(file.list(dict.get("DescendantFonts"))[0]);
    const usual = file.number(under.get("DW"), 1000);
    const wide = new Map<number, number>();
    const widths = file.list(under.get("W"));
    for (let at = 0; at < widths.length; ) {
      const from = file.number(widths[at]);
      const next = file.get(widths[at + 1]);
      if (Array.isArray(next)) {
        next.forEach((one, n) => wide.set(from + n, file.number(one)));
        at += 2;
      } else {
        for (let code = from; code <= Math.min(file.number(next), from + 65_535); code++) wide.set(code, file.number(widths[at + 2]));
        at += 3;
      }
    }
    const own = same ? "utf-16be" : typeof encoding === "string" ? OWN.find(([is]) => is.test(encoding))?.[1] : undefined;
    const words = own ? new TextDecoder(own) : null;
    return {
      read(bytes) {
        const out: { text: string; wide: number; space: boolean }[] = [];
        for (let at = 0; at < bytes.length; ) {
          // (one byte or two, in the characters of a country's own)
          const long = own && own !== "utf-16be" ? (bytes[at] < 0x81 ? 1 : 2) : codes?.long === 1 ? 1 : 2;
          const code = long === 1 ? bytes[at] : bytes[at] * 256 + (bytes[at + 1] ?? 0);
          out.push({ text: codes?.of.get(code) ?? (words ? words.decode(bytes.subarray(at, at + long)) : ""), wide: (own ? undefined : wide.get(code)) ?? (long === 1 && own ? usual / 2 : usual), space: long === 1 && code === 32 });
          at += long;
        }
        return out;
      },
    };
  }
  const first = file.number(dict.get("FirstChar"));
  const widths = file.list(dict.get("Widths")).map((one) => file.number(one));
  // (one drawn by hand measures in its own units)
  const scale = dict.get("Subtype") === "/Type3" ? file.number(file.list(dict.get("FontMatrix"))[0], 0.001) * 1000 : 1;
  const base = encoding instanceof Map ? file.get(encoding.get("BaseEncoding")) : encoding;
  const table = [...new TextDecoder(base === "/MacRomanEncoding" ? "macintosh" : "windows-1252").decode(Uint8Array.from({ length: 256 }, (_, n) => n))];
  if (encoding instanceof Map) {
    let at = 0;
    for (const one of file.list(encoding.get("Differences"))) {
      const got = file.get(one);
      if (typeof got === "number") at = got;
      else if (typeof got === "string") table[at++] = named(got.slice(1));
    }
  }
  // (an old Chinese one, whose letters are two codes each: 宋体 by its name, written in them too)
  const twos = !codes && !(encoding instanceof Map) && /[\x81-\xfe]{2}|Sim(?:Sun|Hei)|FangSong|KaiTi|STSong|STHeiti/i.test(String(file.get(dict.get("BaseFont")))) ? new TextDecoder("gb18030") : null;
  const wide = (code: number): number => (widths[code - first] ?? 500) * scale;
  return {
    read(bytes) {
      if (twos && bytes.some((code) => code > 0x80)) {
        const out: ReturnType<Font["read"]> = [];
        for (let at = 0; at < bytes.length; at++) {
          const two = bytes[at] > 0x80 && at + 1 < bytes.length;
          out.push({ text: twos.decode(bytes.subarray(at, at + (two ? 2 : 1))), wide: wide(bytes[at]) + (two ? wide(bytes[at + 1]) : 0), space: !two && bytes[at] === 32 });
          if (two) at++;
        }
        return out;
      }
      return [...bytes].map((code) => ({ text: codes?.of.get(code) ?? table[code] ?? "", wide: wide(code), space: code === 32 }));
    },
  };
}

// ---------- what's drawn ----------

type Matrix = [number, number, number, number, number, number];
const times = (a: Matrix, b: Matrix): Matrix => [a[0] * b[0] + a[1] * b[2], a[0] * b[1] + a[1] * b[3], a[2] * b[0] + a[3] * b[2], a[2] * b[1] + a[3] * b[3], a[4] * b[0] + a[5] * b[2] + b[4], a[4] * b[1] + a[5] * b[3] + b[5]];

interface Pen {
  at: Matrix;
  font: Font | null;
  /** which font it is, by the name of its letters' shapes */
  face: string;
  size: number;
  apart: number;
  gap: number;
  wide: number;
  down: number;
  up: number;
}

/** A piece of text where the page's own measures have it: where it begins, where it ends. */
interface Drawn {
  from: [number, number];
  to: [number, number];
  high: number;
  text: string;
  font: string;
}
/** Which way it's written: 0 across, 1 up the page, 2 upside down, 3 down it; -1 for aslant. */
const wayOf = ({ from, to }: Drawn): number => {
  const [x, y] = [to[0] - from[0], to[1] - from[1]];
  return Math.abs(y) <= Math.abs(x) * 0.1 ? (x >= 0 ? 0 : 2) : Math.abs(x) <= Math.abs(y) * 0.1 ? (y > 0 ? 1 : 3) : -1;
};

/** Draws a page's text into `out`. */
async function draw(file: File, bytes: Uint8Array, resources: Dict, start: Pen, fonts: Map<Obj, Font>, out: Drawn[], deep = 0): Promise<void> {
  const reader = new Reader(bytes, 0, false);
  let pen = { ...start };
  const kept: Pen[] = [];
  let [text, line]: Matrix[] = [[1, 0, 0, 1, 0, 0], [1, 0, 0, 1, 0, 0]];
  let args: Obj[] = [];
  const number = (at: number): number => (typeof args[at] === "number" ? (args[at] as number) : 0);
  const newLine = (x: number, y: number) => {
    line = times([1, 0, 0, 1, x, y], line);
    text = line;
  };
  const show = (parts: Obj[]) => {
    if (!pen.font || !pen.size) return;
    let said = "";
    let from: Matrix | null = null;
    const put = () => {
      if (said.trim() && from) {
        const to = times([1, 0, 0, 1, 0, pen.up], times(text, pen.at));
        const high = Math.abs(Math.hypot(from[2], from[3]) * pen.size);
        out.push({ from: [from[4], from[5]], to: [to[4], to[5]], high, text: said, font: `${pen.face} ${Math.round(high * 2)}` });
      }
      [said, from] = ["", null];
    };
    for (const part of parts) {
      if (typeof part === "number") {
        const move = (-part / 1000) * pen.size * pen.wide;
        // (letters set closer or wider; a word's space; or on to another column)
        if (move > pen.size * pen.wide * 0.9) put();
        else if (move > pen.size * pen.wide * 0.18 && said && !said.endsWith(" ")) said += " ";
        text = times([1, 0, 0, 1, move, 0], text);
        continue;
      }
      if (!(part instanceof Uint8Array)) continue;
      for (const { text: ch, wide, space } of pen.font.read(part)) {
        from ??= times([1, 0, 0, 1, 0, pen.up], times(text, pen.at));
        said += ch;
        text = times([1, 0, 0, 1, ((wide / 1000) * pen.size + pen.apart + (space ? pen.gap : 0)) * pen.wide, 0], text);
      }
    }
    put();
  };
  for (let one = reader.next(); one !== undefined; one = reader.next()) {
    if (!(one instanceof Op)) {
      args.push(one);
      if (args.length > 400) args = args.slice(-40);
      continue;
    }
    switch (one.op) {
      case "q": kept.push({ ...pen }); break;
      case "Q": pen = kept.pop() ?? pen; break;
      case "cm": pen.at = times(args.slice(0, 6).map(Number) as Matrix, pen.at); break;
      case "BT": [text, line] = [[1, 0, 0, 1, 0, 0], [1, 0, 0, 1, 0, 0]]; break;
      case "Tf": {
        const [name] = args;
        const dict = typeof name === "string" ? file.dict(file.dict(resources.get("Font")).get(name.slice(1))) : new Map<string, Obj>();
        if (!fonts.has(dict)) fonts.set(dict, await fontOf(file, dict));
        [pen.font, pen.face, pen.size] = [fonts.get(dict)!, String(file.get(dict.get("BaseFont")) ?? ""), number(1)];
        break;
      }
      case "Tc": pen.apart = number(0); break;
      case "Tw": pen.gap = number(0); break;
      case "Tz": pen.wide = number(0) / 100; break;
      case "TL": pen.down = number(0); break;
      case "Ts": pen.up = number(0); break;
      case "Td": newLine(number(0), number(1)); break;
      case "TD": pen.down = -number(1); newLine(number(0), number(1)); break;
      case "Tm": text = line = args.slice(0, 6).map(Number) as Matrix; break;
      case "T*": newLine(0, -pen.down); break;
      case "Tj": show(args); break;
      case "TJ": show(Array.isArray(args[0]) ? args[0] : []); break;
      case "'": newLine(0, -pen.down); show(args); break;
      case '"': [pen.gap, pen.apart] = [number(0), number(1)]; newLine(0, -pen.down); show(args.slice(2)); break;
      case "Do": {
        const [name] = args;
        const form = typeof name === "string" ? file.get(file.dict(resources.get("XObject")).get(name.slice(1))) : null;
        if (!(form instanceof Stream) || form.dict.get("Subtype") !== "/Form" || deep > 8) break;
        const matrix = file.list(form.dict.get("Matrix")).map((part) => file.number(part));
        await draw(file, await file.data(form), form.dict.has("Resources") ? file.dict(form.dict.get("Resources")) : resources, { ...pen, at: matrix.length === 6 ? times(matrix as Matrix, pen.at) : pen.at }, fonts, out, deep + 1);
        break;
      }
      case "BI": {
        // (a small picture in the middle of it all: on to where it ends)
        const { bytes: all } = reader;
        while (reader.at < all.length && !(all[reader.at] === 69 && all[reader.at + 1] === 73 && SPACE.has(all[reader.at - 1]) && (reader.at + 2 >= all.length || SPACE.has(all[reader.at + 2])))) reader.at++;
        reader.at += 2;
        break;
      }
    }
    args = [];
  }
}

/** Every page's words. */
export async function wordsOf(bytes: Uint8Array<ArrayBuffer>): Promise<Word[][]> {
  const file = new File(bytes);
  await file.open();
  const pages: { page: Dict; resources: Dict; box: number[] }[] = [];
  const walk = (one: Obj | undefined, resources: Dict, box: number[], seen: ReadonlySet<Dict>) => {
    const node = file.dict(one);
    if (seen.has(node) || pages.length >= PAGES_MOST) return;
    if (node.has("Resources")) resources = file.dict(node.get("Resources"));
    for (const name of ["MediaBox", "CropBox"]) if (node.has(name)) box = file.list(node.get(name)).map((part) => file.number(part));
    if (node.has("Kids")) for (const kid of file.list(node.get("Kids"))) walk(kid, resources, box, new Set([...seen, node]));
    else if (node.has("Contents")) pages.push({ page: node, resources, box });
  };
  walk(file.root().get("Pages"), new Map(), [], new Set());
  const fonts = new Map<Obj, Font>();
  const all: Word[][] = [];
  for (const { page, resources, box } of pages) {
    const contents = file.get(page.get("Contents"));
    const parts = (Array.isArray(contents) ? contents.map((one) => file.get(one)) : [contents]).filter((one) => one instanceof Stream);
    const chunks: Uint8Array<ArrayBuffer>[] = [];
    for (const part of parts) chunks.push(await file.data(part), new Uint8Array([10]));
    const whole = new Uint8Array(await new Blob(chunks).arrayBuffer());
    const drawn: Drawn[] = [];
    await draw(file, whole, resources, { at: [1, 0, 0, 1, 0, 0], font: null, face: "", size: 0, apart: 0, gap: 0, wide: 1, down: 0, up: 0 }, fonts, drawn);
    // (a page lying on its side is read the way most of it is written; what goes another way, down its margin or across its middle, isn't part of the list)
    const ways = [0, 1, 2, 3].map((way) => drawn.reduce((n, one) => n + (wayOf(one) === way ? one.text.length : 0), 0));
    const way = ways.indexOf(Math.max(...ways));
    const seen = ([x, y]: [number, number]): [number, number] => (way === 0 ? [x, -y] : way === 1 ? [y, x] : way === 2 ? [-x, y] : [-y, -x]);
    // (nor what's off the page, as it was cut)
    const on = ([x, y]: [number, number]): boolean => box.length !== 4 || (x > Math.min(box[0], box[2]) - 2 && x < Math.max(box[0], box[2]) + 2 && y > Math.min(box[1], box[3]) - 2 && y < Math.max(box[1], box[3]) + 2);
    const words = drawn.filter((one) => wayOf(one) === way && on(one.from)).map(({ from, to, high, text, font }): Word => ({ x: seen(from)[0], to: seen(to)[0], y: seen(from)[1], high, text, font }));
    all.push(words);
  }
  return all;
}
