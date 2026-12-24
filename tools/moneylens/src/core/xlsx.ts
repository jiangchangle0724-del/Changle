/**
 * An Excel workbook's first sheet as CSV text (24 December 2026): some banks, and WeChat Pay since 2025, hand out their
 * statements as .xlsx, which is a zip of XML files. The text then goes the way any CSV file goes (read.ts), so a sheet's
 * layout is worked out, asked about and kept as a CSV's is.
 *
 * Everything in the file is untrusted: the zip's own numbers are checked against its bytes, nothing is unpacked past a
 * limit, formulas are never worked out (the value last saved is what is read), and nothing outside the file is looked at.
 */

/** What is unpacked of one workbook at most, and of its rows and columns. */
const MOST_BYTES = 40 * 1024 * 1024, MOST_FILES = 2_000, MOST_ROWS = 60_000, MOST_COLUMNS = 100;

class Bad extends Error {}
const u16 = (b: Uint8Array, at: number): number => b[at]! | (b[at + 1]! << 8);
const u32 = (b: Uint8Array, at: number): number => (u16(b, at) | (u16(b, at + 2) << 16)) >>> 0;

type Entry = { name: string; method: number; locked: boolean; packed: number; size: number; at: number };
/** What a zip says is in it, by the list at its end. */
function entriesOf(bytes: Uint8Array): Entry[] {
  let end = bytes.length - 22;
  for (const stop = Math.max(0, bytes.length - 65_557); end >= stop && u32(bytes, end) !== 0x06054b50; ) end--;
  if (end < 0 || u32(bytes, end) !== 0x06054b50) throw new Bad("no list");
  const count = u16(bytes, end + 10), entries: Entry[] = [], text = new TextDecoder("utf-8");
  let at = u32(bytes, end + 16);
  if (count > MOST_FILES) throw new Bad("too many");
  for (let n = 0; n < count; n++) {
    if (at + 46 > bytes.length || u32(bytes, at) !== 0x02014b50) throw new Bad("list");
    const name = u16(bytes, at + 28);
    entries.push({ name: text.decode(bytes.subarray(at + 46, at + 46 + name)), method: u16(bytes, at + 10), locked: (u16(bytes, at + 8) & 1) === 1, packed: u32(bytes, at + 20), size: u32(bytes, at + 24), at: u32(bytes, at + 42) });
    at += 46 + name + u16(bytes, at + 30) + u16(bytes, at + 32);
  }
  return entries;
}

/** One file of the zip, unpacked. */
function unpacked(bytes: Uint8Array, { method, packed, size, at }: Entry): Uint8Array {
  if (size > MOST_BYTES || at + 30 > bytes.length || u32(bytes, at) !== 0x04034b50) throw new Bad("file");
  const from = at + 30 + u16(bytes, at + 26) + u16(bytes, at + 28);
  if (from + packed > bytes.length) throw new Bad("short");
  const data = bytes.subarray(from, from + packed);
  if (method === 0) return data;
  if (method !== 8) throw new Bad("method");
  return inflate(data, size);
}

/** The codes of one Huffman table: how many there are of each length, and what they stand for, in order. */
type Codes = { count: Uint16Array; symbol: Uint16Array };
function codesOf(lengths: ArrayLike<number>): Codes {
  const count = new Uint16Array(16), symbol = new Uint16Array(lengths.length), offset = new Uint16Array(16);
  for (let i = 0; i < lengths.length; i++) count[lengths[i]!]!++;
  count[0] = 0;
  for (let i = 1; i < 15; i++) offset[i + 1] = offset[i]! + count[i]!;
  for (let i = 0; i < lengths.length; i++) if (lengths[i]) symbol[offset[lengths[i]!]!++] = i;
  return { count, symbol };
}
const LENGTH = [3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258], LENGTH_BITS = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0];
const DISTANCE = [1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577];
const ORDER = [16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15];
const FIXED = [codesOf(Array.from({ length: 288 }, (_, i) => (i < 144 ? 8 : i < 256 ? 9 : i < 280 ? 7 : 8))), codesOf(new Array(30).fill(5))] as const;

/** Unpacks "deflate" (RFC 1951) into exactly `size` bytes. (The browser's own is not on an iPhone before iOS 16.4, and answers later, where the readers answer at once.) */
export function inflate(data: Uint8Array, size: number): Uint8Array {
  const out = new Uint8Array(size);
  let at = 0, held = 0, left = 0, n = 0;
  const bits = (need: number): number => {
    while (left < need) {
      if (at >= data.length) throw new Bad("short");
      held |= data[at++]! << left;
      left += 8;
    }
    const value = held & ((1 << need) - 1);
    held >>>= need;
    left -= need;
    return value;
  };
  const next = ({ count, symbol }: Codes): number => {
    for (let code = 0, first = 0, index = 0, length = 1; length < 16; length++) {
      code |= bits(1);
      if (code - count[length]! < first) return symbol[index + code - first]!;
      index += count[length]!;
      first = (first + count[length]!) << 1;
      code <<= 1;
    }
    throw new Bad("code");
  };
  for (let last = 0; !last; ) {
    last = bits(1);
    const kind = bits(2);
    if (kind === 0) {
      held = left = 0;
      const run = u16(data, at);
      if (at + 4 + run > data.length || n + run > size) throw new Bad("stored");
      out.set(data.subarray(at + 4, at + 4 + run), n);
      at += 4 + run;
      n += run;
      continue;
    }
    if (kind === 3) throw new Bad("kind");
    let codes: readonly [Codes, Codes] = FIXED;
    if (kind === 2) {
      const words = bits(5) + 257, spans = bits(5) + 1, given = bits(4) + 4, lengths = new Uint8Array(19);
      for (let i = 0; i < given; i++) lengths[ORDER[i]!] = bits(3);
      const by = codesOf(lengths), all = new Uint8Array(words + spans);
      for (let i = 0; i < all.length; ) {
        const code = next(by);
        if (code < 16) { all[i++] = code; continue; }
        const same = code === 16 ? all[i - 1] ?? 0 : 0, run = code === 16 ? 3 + bits(2) : code === 17 ? 3 + bits(3) : 11 + bits(7);
        if (i + run > all.length) throw new Bad("lengths");
        all.fill(same, i, (i += run));
      }
      codes = [codesOf(all.subarray(0, words)), codesOf(all.subarray(words))];
    }
    for (;;) {
      const word = next(codes[0]);
      if (word === 256) break;
      if (word < 256) {
        if (n >= size) throw new Bad("long");
        out[n++] = word;
        continue;
      }
      const run = LENGTH[word - 257]! + bits(LENGTH_BITS[word - 257]!), span = next(codes[1]), back = DISTANCE[span]! + bits(span < 2 ? 0 : (span >> 1) - 1);
      if (!(run >= 3) || !(back <= n) || n + run > size) throw new Bad("span");
      for (let i = 0; i < run; i++, n++) out[n] = out[n - back]!;
    }
  }
  if (n !== size) throw new Bad("size");
  return out;
}

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };
/** XML's text as it reads. */
const said = (xml: string): string => xml.replace(/&(#x[\da-f]{1,6}|#\d{1,7}|\w{1,6});/gi, (whole, name: string) => {
  if (name[0] !== "#") return ENTITIES[name] ?? whole;
  const code = name[1] === "x" || name[1] === "X" ? parseInt(name.slice(2), 16) : Number(name.slice(1));
  return code > 0 && code < 0x110000 ? String.fromCodePoint(code) : "";
});
/** Each `<name …>…</name>` (or `<name …/>`) of an XML text, one after the other: its attributes and what is in it. A prefix ("x:c") is passed over. */
function* parts(xml: string, name: string): Generator<[attributes: string, inside: string]> {
  const open = new RegExp(`<(?:\\w+:)?${name}(?=[\\s/>])([^>]*)>`, "g");
  for (let m = open.exec(xml); m; m = open.exec(xml)) {
    if (m[1]!.endsWith("/")) { yield [m[1]!, ""]; continue; }
    const close = new RegExp(`</(?:\\w+:)?${name}\\s*>`, "g");
    close.lastIndex = open.lastIndex;
    const end = close.exec(xml);
    if (!end) return;
    yield [m[1]!, xml.slice(open.lastIndex, end.index)];
    open.lastIndex = close.lastIndex;
  }
}
const attribute = (attributes: string, name: string): string | undefined => new RegExp(`(?:^|\\s)${name}="([^"]*)"`).exec(attributes)?.[1];
/** The words in a piece of a sheet, without the reading aids some of them carry. */
const wordsOf = (xml: string): string => [...parts(xml.replace(/<(?:\w+:)?rPh[\s>][\s\S]*?<\/(?:\w+:)?rPh>/g, ""), "t")].map(([, text]) => said(text)).join("");

/** Which of the workbook's styles show a number as a day or a time. */
function daysOf(xml: string): boolean[] {
  const own = new Map([...parts(xml, "numFmt")].map(([a]) => [attribute(a, "numFmtId"), said(attribute(a, "formatCode") ?? "").replace(/"[^"]*"|\[[^\]]*\]|\\./g, "")]));
  const [cells] = parts(xml, "cellXfs");
  return cells ? [...parts(cells[1], "xf")].map(([a]) => {
    const id = attribute(a, "numFmtId") ?? "0", n = Number(id), format = own.get(id);
    return format !== undefined ? /[ymdhs]/i.test(format) && !/[#0]/.test(format.replace(/s+\.0+/gi, "")) : (n >= 14 && n <= 22) || (n >= 27 && n <= 36) || (n >= 45 && n <= 47) || (n >= 50 && n <= 58);
  }) : [];
}

/** A day (and a time) kept as a number of days, as Excel does. */
function dayText(days: number, from1904: boolean): string {
  const at = new Date(Math.round((days + (from1904 ? 24_107 : days < 60 ? 1 : 0) - 25_569) * 86_400) * 1000);
  if (Number.isNaN(at.getTime())) return String(days);
  const iso = at.toISOString();
  // (less than a day is a time alone)
  return days < 1 ? iso.slice(11, 19) : days % 1 === 0 ? iso.slice(0, 10) : `${iso.slice(0, 10)} ${iso.slice(11, 19)}`;
}
/** "AB12" as a column's place, from 0. */
const columnOf = (ref: string): number => [.../^[A-Z]{1,3}/.exec(ref)?.[0] ?? ""].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0) - 1;
const quoted = (text: string): string => (/[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text);

export type SheetRead = { ok: true; text: string } | { ok: false; why: "locked" | "no-sheet" };

/** The first sheet as CSV text. `locked`: the zip asks for a password. `no-sheet`: a zip of something else, or a damaged one. */
export function sheetText(bytes: Uint8Array): SheetRead {
  try {
    const entries = entriesOf(bytes), text = (name: string): string => {
      const entry = entries.find((e) => e.name === name);
      return entry ? new TextDecoder("utf-8").decode(unpacked(bytes, entry)) : "";
    };
    if (entries.some((e) => e.locked)) return { ok: false, why: "locked" };
    if (entries.reduce((all, e) => all + (/^xl\/(?:worksheets\/|sharedStrings|styles|workbook)/.test(e.name) ? e.size : 0), 0) > MOST_BYTES) return { ok: false, why: "no-sheet" };
    // (the first sheet of the workbook, by the file its list names; most have one)
    const book = text("xl/workbook.xml"), [first] = parts(book, "sheet"), id = first && attribute(first[0], "(?:\\w+:)?id");
    const target = id && [...parts(text("xl/_rels/workbook.xml.rels"), "Relationship")].map(([a]) => a).find((a) => attribute(a, "Id") === id), path = target && attribute(target, "Target");
    const sheet = text(path ? (path.startsWith("/") ? path.slice(1) : `xl/${path}`) : "xl/worksheets/sheet1.xml") || text("xl/worksheets/sheet1.xml");
    if (!sheet) return { ok: false, why: "no-sheet" };
    const strings = [...parts(text("xl/sharedStrings.xml"), "si")].map(([, inside]) => wordsOf(inside)), days = daysOf(text("xl/styles.xml")), from1904 = /<(?:\w+:)?workbookPr[^>]*date1904="(?:1|true)"/.test(book);
    const rows: string[] = [];
    for (const [, row] of parts(sheet, "row")) {
      if (rows.length >= MOST_ROWS) break;
      const cells: string[] = [];
      for (const [a, inside] of parts(row, "c")) {
        const ref = attribute(a, "r"), column = ref ? columnOf(ref) : cells.length, kind = attribute(a, "t") ?? "n", [value] = parts(inside, "v"), raw = value ? said(value[1]) : "";
        if (column < 0 || column >= MOST_COLUMNS) continue;
        while (cells.length < column) cells.push("");
        const n = Number(raw);
        cells[column] = kind === "s" ? strings[n] ?? "" : kind === "inlineStr" ? wordsOf(inside) : kind !== "n" || raw === "" || !Number.isFinite(n) ? raw
          : days[Number(attribute(a, "s") ?? 0)] ? dayText(n, from1904) : String(Math.round(n * 1e6) / 1e6);
      }
      rows.push(cells.map(quoted).join(","));
    }
    return rows.length ? { ok: true, text: `${rows.join("\n")}\n` } : { ok: false, why: "no-sheet" };
  } catch {
    return { ok: false, why: "no-sheet" };
  }
}
