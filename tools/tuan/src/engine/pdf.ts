// The words of a PDF and where each stands on its page, and its pictures (T192), for a price list or a menu that's one
// (pdf-rows.ts makes rows of them): pages, and the drawings pages share; what draws text; and what a font's codes stand for.
// A page that's a scan has no words, and a font that doesn't say what its codes are can't be read: those come back as
// nothing, and the page says what to do instead (ui/table-text.ts).
import { Op, PdfFile, Reader, SPACE, Stream, type Dict, type Obj } from "./pdf-file";

/** A piece of text on a page: from `x` to `to`, on the line `y` (more is further down), `high` as its letters are; `font`: which, and how large; `mark`: the picture it's said of. */
export interface Word {
  x: number;
  to: number;
  y: number;
  high: number;
  text: string;
  font: string;
  mark?: string;
}
/** A picture on it: the box where it's seen. */
export interface Shot {
  x: number;
  to: number;
  top: number;
  foot: number;
  picture: Stream;
}
export interface Page {
  words: Word[];
  shots: Shot[];
  /** how much of it there is */
  size: number;
}

const PAGES_MOST = 40;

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

async function fontOf(file: PdfFile, dict: Dict): Promise<Font> {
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

type Box = [number, number, number, number];
const ALL: Box = [-Infinity, -Infinity, Infinity, Infinity];
const NONE: Box = [Infinity, Infinity, -Infinity, -Infinity];
const within = (a: Box, b: Box): Box => [Math.max(a[0], b[0]), Math.max(a[1], b[1]), Math.min(a[2], b[2]), Math.min(a[3], b[3])];
/** Where some points of what's drawn come on the page: the box around them. */
const around = (at: Matrix, points: readonly (readonly [number, number])[], so: Box = NONE): Box =>
  points
    .map(([x, y]) => [at[0] * x + at[2] * y + at[4], at[1] * x + at[3] * y + at[5]])
    .reduce<Box>(([left, foot, right, top], [x, y]) => [Math.min(left, x), Math.min(foot, y), Math.max(right, x), Math.max(top, y)], so);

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
  /** what can be seen of what's drawn now: left, foot, right, top */
  seen: Box;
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

/** Draws a page: its text into `out`, its pictures into `shots`, each with as much of the page as can be seen of it. */
async function draw(file: PdfFile, bytes: Uint8Array, resources: Dict, start: Pen, fonts: Map<Obj, Font>, out: Drawn[], shots: { box: Box; picture: Stream }[], deep = 0): Promise<void> {
  const reader = new Reader(bytes, 0, false);
  let pen = { ...start };
  const kept: Pen[] = [];
  let [text, line]: Matrix[] = [[1, 0, 0, 1, 0, 0], [1, 0, 0, 1, 0, 0]];
  let args: Obj[] = [];
  /** the shape being drawn, and whether it's to be a window: what comes next is seen only inside it */
  let [shape, window]: [Box, boolean] = [NONE, false];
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
      case "m":
      case "l":
      case "c":
      case "v":
      case "y": shape = around(pen.at, Array.from({ length: args.length >> 1 }, (_, n) => [number(n * 2), number(n * 2 + 1)] as const), shape); break;
      case "re": shape = around(pen.at, [[number(0), number(1)], [number(0) + number(2), number(1) + number(3)]], shape); break;
      case "W":
      case "W*": window = true; break;
      case "n":
      case "f":
      case "F":
      case "f*":
      case "S":
      case "s":
      case "B":
      case "B*":
      case "b":
      case "b*":
        if (window) pen.seen = within(pen.seen, shape);
        [shape, window] = [NONE, false];
        break;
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
        if (form instanceof Stream && form.dict.get("Subtype") === "/Image") shots.push({ box: within(pen.seen, around(pen.at, [[0, 0], [1, 0], [0, 1], [1, 1]])), picture: form });
        if (!(form instanceof Stream) || form.dict.get("Subtype") !== "/Form" || deep > 8) break;
        const matrix = file.list(form.dict.get("Matrix")).map((part) => file.number(part));
        await draw(file, await file.data(form), form.dict.has("Resources") ? file.dict(form.dict.get("Resources")) : resources, { ...pen, at: matrix.length === 6 ? times(matrix as Matrix, pen.at) : pen.at }, fonts, out, shots, deep + 1);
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

/** Every page: its words and its pictures, in the measures of the page as it's read. */
export async function pagesOf(file: PdfFile): Promise<Page[]> {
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
  const all: Page[] = [];
  for (const { page, resources, box } of pages) {
    const contents = file.get(page.get("Contents"));
    const parts = (Array.isArray(contents) ? contents.map((one) => file.get(one)) : [contents]).filter((one) => one instanceof Stream);
    const chunks: Uint8Array<ArrayBuffer>[] = [];
    for (const part of parts) chunks.push(await file.data(part), new Uint8Array([10]));
    const whole = new Uint8Array(await new Blob(chunks).arrayBuffer());
    const drawn: Drawn[] = [];
    const shots: { box: Box; picture: Stream }[] = [];
    await draw(file, whole, resources, { at: [1, 0, 0, 1, 0, 0], font: null, face: "", size: 0, apart: 0, gap: 0, wide: 1, down: 0, up: 0, seen: ALL }, fonts, drawn, shots);
    // (a page lying on its side is read the way most of it is written; what goes another way, down its margin or across its middle, isn't part of the list)
    const ways = [0, 1, 2, 3].map((way) => drawn.reduce((n, one) => n + (wayOf(one) === way ? one.text.length : 0), 0));
    const way = ways.indexOf(Math.max(...ways));
    const seen = ([x, y]: [number, number]): [number, number] => (way === 0 ? [x, -y] : way === 1 ? [y, x] : way === 2 ? [-x, y] : [-y, -x]);
    // (nor what's off the page, as it was cut)
    const on = ([x, y]: [number, number]): boolean => box.length !== 4 || (x > Math.min(box[0], box[2]) - 2 && x < Math.max(box[0], box[2]) + 2 && y > Math.min(box[1], box[3]) - 2 && y < Math.max(box[1], box[3]) + 2);
    const words = drawn.filter((one) => wayOf(one) === way && on(one.from)).map(({ from, to, high, text, font }): Word => ({ x: seen(from)[0], to: seen(to)[0], y: seen(from)[1], high, text, font }));
    all.push({
      words,
      size: box.length === 4 ? Math.abs((box[2] - box[0]) * (box[3] - box[1])) : Infinity,
      shots: shots.filter(({ box: [left, foot, right, top] }) => right > left && top > foot).map(({ box: [left, foot, right, top], picture }) => {
        const [one, other] = [seen([left, foot]), seen([right, top])];
        return { x: Math.min(one[0], other[0]), to: Math.max(one[0], other[0]), top: Math.min(one[1], other[1]), foot: Math.max(one[1], other[1]), picture };
      }),
    });
  }
  return all;
}
