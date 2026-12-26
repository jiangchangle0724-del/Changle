// 价目表文件 (T190): a merchant's price list as the file it is (Excel's .xlsx, Word's .docx, a .csv), read on their own phone
// into the text its rows would be if they were copied and pasted: a line a row, tabs between the cells (src/engine/paste.ts
// reads those). Nothing is sent anywhere. What's hidden in the sheet stays hidden: a column of what things cost the shop
// must not turn up as a price. No library: both kinds are a few XML files in a zip, and a browser can open one.

import { bareRows } from "./paste";

/** Why a file can't be read: Excel's or Word's from before 2007; one with a password; Apple's Numbers; a PDF; a picture; another kind; too large; nothing in it; a browser too old to open one. */
export type TableTrouble = "old" | "locked" | "numbers" | "pdf" | "picture" | "kind" | "large" | "empty" | "browser";
export class TableError extends Error {
  constructor(readonly why: TableTrouble) {
    super(why);
  }
}

/** The largest file taken, and the most any one part of it may unfold to. */
export const FILE_MAX = 40_000_000;
const PART_MAX = 40_000_000;
const ROWS_MAX = 2_000;
const CELL_MAX = 400;

/** The rows of a file as text. */
export async function tableText(file: ArrayBuffer): Promise<string> {
  const bytes = new Uint8Array(file);
  if (bytes.length > FILE_MAX) throw new TableError("large");
  const starts = (...head: number[]) => head.every((byte, at) => bytes[at] === byte);
  // (a new one with a password is kept inside an old one)
  if (starts(0xd0, 0xcf, 0x11, 0xe0)) throw new TableError(new TextDecoder("utf-16le").decode(bytes).includes("EncryptedPackage") ? "locked" : "old");
  if (starts(0x25, 0x50, 0x44, 0x46)) throw new TableError("pdf");
  if (starts(0xff, 0xd8, 0xff) || starts(0x89, 0x50, 0x4e, 0x47) || starts(0x47, 0x49, 0x46) || new TextDecoder("latin1").decode(bytes.subarray(4, 12)).startsWith("ftyp") || (starts(0x52, 0x49, 0x46, 0x46) && bytes[8] === 0x57)) throw new TableError("picture");
  const rows = starts(0x50, 0x4b, 3, 4) ? await inZip(bytes) : bareRows(inText(bytes));
  const text = rows
    .slice(0, ROWS_MAX)
    .map((row) => row.map(plainly).join("\t").replace(/\t+$/, ""))
    .filter((line) => line.trim())
    .join("\n");
  if (!text) throw new TableError("empty");
  return text;
}
/** A cell on one line; a description that's a piece of a web page (Shopify's, Square's) as its words. */
const plainly = (cell: string): string => {
  const said = unescaped(cell.replace(/<\/?[a-z][^>]*>/gi, " ").replace(/&nbsp;/g, " "));
  return said.replace(/\\n/g, " ").replace(/\s+/g, " ").trim().slice(0, CELL_MAX);
};

// ---------- a .csv, or any text ----------

function inText(bytes: Uint8Array): string[][] {
  const wide = bytes[0] === 0xff && bytes[1] === 0xfe ? "utf-16le" : bytes[0] === 0xfe && bytes[1] === 0xff ? "utf-16be" : null;
  // (not text at all)
  if (!wide && bytes.subarray(0, 4_000).includes(0)) throw new TableError("kind");
  let text: string;
  try {
    text = new TextDecoder(wide ?? "utf-8", { fatal: !wide, ignoreBOM: false }).decode(bytes);
  } catch {
    // (Excel in Chinese writes its .csv in the characters of before)
    text = new TextDecoder("gb18030").decode(bytes);
  }
  text = text.replace(/^\ufeff/, "");
  // (what many a system calls .xls is a web page with a table in it, or a workbook in one XML file)
  const head = text.slice(0, 2_000);
  if (/<Workbook[\s>]/.test(head)) return [...every(text, "Row")].map(({ inside }) => inPlace([...every(inside, "Cell")].map(({ tag, inside: cell }) => ({ at: said(tag, "Index"), text: [...every(cell, "Data")].map((one) => unescaped(one.inside)).join("") }))));
  if (/<(?:!doctype html|html|table|meta)[\s>]/i.test(head)) return [...text.matchAll(/<tr[\s>][\s\S]*?(?=<tr[\s>]|<\/table|$)/gi)].map(([row]) => [...row.matchAll(/<t[dh](?:\s[^>]*)?>([\s\S]*?)(?=<t[dh][\s>]|<\/tr|$)/gi)].map(([, cell]) => cell));
  // which mark it's kept with: the one most of its rows have equally often; a list somebody typed has none
  let best = { mark: "", share: 0.6 };
  for (const mark of [",", "\t", ";"]) {
    const counts = fields(text.slice(0, 20_000), mark).map((row) => (row.some((cell) => cell.trim()) ? row.length : 0)).filter(Boolean);
    const share = Math.max(...counts.filter((n) => n > 1).map((n) => counts.filter((one) => one === n).length / counts.length), 0);
    if (share > best.share) best = { mark, share };
  }
  return best.mark ? fields(text, best.mark) : text.split(/\r\n?|\n/).map((line) => [line]);
}
/** Cells where they say they stand, from 1; the others one after another. */
function inPlace(cells: readonly { at: string | null; text: string }[]): string[] {
  const row: string[] = [];
  for (const { at, text } of cells) row[at && Number(at) <= 200 ? Number(at) - 1 : row.length] = text;
  return Array.from(row, (cell) => cell ?? "");
}

/** Rows of cells, those in quotes with their commas and line ends in them. */
function fields(text: string, mark: string): string[][] {
  const rows: string[][] = [[]];
  let cell = "";
  let quoted = false;
  const put = () => {
    rows[rows.length - 1].push(cell);
    cell = "";
  };
  for (let at = 0; at < text.length; at++) {
    const ch = text[at];
    if (quoted) {
      if (ch !== '"') cell += ch;
      else if (text[at + 1] === '"') cell += text[++at];
      else quoted = false;
    } else if (ch === '"' && !cell) quoted = true;
    else if (ch === mark) put();
    else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[at + 1] === "\n") at++;
      put();
      rows.push([]);
    } else cell += ch;
  }
  put();
  return rows;
}

// ---------- a zip ----------

interface Part {
  method: number;
  packed: number;
  size: number;
  at: number;
}

/** What's in a zip, by name (its list is at its end). */
function partsOf(bytes: Uint8Array): Map<string, Part> {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let end = bytes.length - 22;
  while (end >= 0 && view.getUint32(end, true) !== 0x06054b50) end--;
  if (end < 0) throw new TableError("kind");
  const parts = new Map<string, Part>();
  let at = view.getUint32(end + 16, true);
  for (let n = view.getUint16(end + 10, true); n > 0 && at + 46 <= bytes.length && view.getUint32(at, true) === 0x02014b50; n--) {
    const [name, extra, note] = [28, 30, 32].map((place) => view.getUint16(at + place, true));
    parts.set(new TextDecoder().decode(bytes.subarray(at + 46, at + 46 + name)), { method: view.getUint16(at + 10, true), packed: view.getUint32(at + 20, true), size: view.getUint32(at + 24, true), at: view.getUint32(at + 42, true) });
    at += 46 + name + extra + note;
  }
  return parts;
}

/** One of them, unfolded, as text; "" where there's none by that name. */
async function open(bytes: Uint8Array, parts: ReadonlyMap<string, Part>, name: string): Promise<string> {
  const part = parts.get(name);
  if (!part) return "";
  if (part.size > PART_MAX) throw new TableError("kind");
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const from = part.at + 30 + view.getUint16(part.at + 26, true) + view.getUint16(part.at + 28, true);
  const packed = bytes.slice(from, from + part.packed);
  if (part.method === 0) return new TextDecoder().decode(packed);
  if (part.method !== 8) throw new TableError("kind");
  if (typeof DecompressionStream === "undefined") throw new TableError("browser");
  const reader = new Blob([packed]).stream().pipeThrough(new DecompressionStream("deflate-raw")).getReader();
  const words = new TextDecoder();
  let text = "";
  let size = 0;
  for (let next = await reader.read(); !next.done; next = await reader.read()) {
    // (it said it was smaller)
    if ((size += next.value.length) > PART_MAX) throw new TableError("kind");
    text += words.decode(next.value, { stream: true });
  }
  return text + words.decode();
}

async function inZip(bytes: Uint8Array): Promise<string[][]> {
  const parts = partsOf(bytes);
  if (parts.has("xl/workbook.xml")) return inWorkbook((name) => open(bytes, parts, name));
  if (parts.has("word/document.xml")) return inDocument(await open(bytes, parts, "word/document.xml"));
  throw new TableError(parts.has("Index/Document.iwa") || parts.has("Index.zip") ? "numbers" : "kind");
}

// ---------- its XML ----------

const NAMED: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };
const unescaped = (text: string): string => text.replace(/&(?:#x([\da-f]+)|#(\d+)|(\w+));/gi, (all, hex: string, dec: string, name: string) => (hex || dec ? String.fromCodePoint(Math.min(0x10ffff, parseInt(hex ?? dec, hex ? 16 : 10))) : (NAMED[name] ?? all)));
/** Every <name …>…</name> in it, or <name …/>: what its tag says, and what's inside. (Some programs write every name with a prefix: <x:row>.) */
function* every(xml: string, name: string): Generator<{ tag: string; inside: string }> {
  const find = new RegExp(`<(?:\\w+:)?${name}(\\s[^>]*?)?(?:/>|>([\\s\\S]*?)</(?:\\w+:)?${name}>)`, "g");
  for (let m = find.exec(xml); m; m = find.exec(xml)) yield { tag: m[1] ?? "", inside: m[2] ?? "" };
}
const said = (tag: string, name: string): string | null => {
  const m = new RegExp(`(?:^|\\s)(?:\\w+:)?${name}="([^"]*)"`).exec(tag);
  return m ? unescaped(m[1]) : null;
};
const on = (tag: string, name: string): boolean => /^(?:1|true)$/.test(said(tag, name) ?? "");
/** The words in it, run after run (how a character is read aloud isn't one of them). */
const words = (xml: string): string => unescaped([...every(xml.replace(/<(?:\w+:)?rPh[\s\S]*?<\/(?:\w+:)?rPh>/g, ""), "t")].map(({ inside }) => inside).join(""));

// ---------- Excel ----------

/** "AB12": the column, from 0, and the row. */
function placeOf(ref: string): { col: number; row: number } {
  const [, letters = "A", digits = "1"] = /^([A-Z]+)(\d+)$/.exec(ref) ?? [];
  return { col: [...letters].reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0) - 1, row: Number(digits) };
}

/** How a number is shown, as far as a price list needs: with a dollar sign, with words after it ("/lb"), as a day. */
interface Shown {
  money: boolean;
  after: string;
  day: boolean;
}
const MONEY_IDS = [5, 6, 7, 8, 42, 44];
function shownBy(styles: string): Shown[] {
  const codes = new Map([...every(styles, "numFmt")].map(({ tag }) => [Number(said(tag, "numFmtId")), said(tag, "formatCode") ?? ""]));
  const [cells] = every(styles, "cellXfs");
  return [...every(cells?.inside ?? "", "xf")].map(({ tag }) => {
    const id = Number(said(tag, "numFmtId") ?? 0);
    // (what a number above nothing looks like comes first)
    const code = (codes.get(id) ?? "").split(";")[0];
    const bare = code.replace(/"[^"]*"|\\.|\[[^\]]*\]/g, "");
    const after = /[0#?]([^0#?]*)$/.exec(code)?.[1].replace(/[\\"]|_.|\*./g, "").trim() ?? "";
    return { money: MONEY_IDS.includes(id) || /\[\$[^\]-]/.test(code) || /[$¥￥]/.test(code.replace(/\[[^\]]*\]/g, "")), after: /^\/|^[\p{L}]/u.test(after) && !/^E[+-]/.test(after) ? after : "", day: (id >= 14 && id <= 17) || id === 22 || (!MONEY_IDS.includes(id) && /[ymd]/i.test(bare) && !/[0#?]/.test(bare)) };
  });
}
const numbered = (value: string, how: Shown | undefined): string => {
  const n = Number(value);
  if (value.trim() === "" || !Number.isFinite(n)) return value;
  // (the days Excel counts start at the end of 1899)
  if (how?.day && n > 20_000 && n < 80_000) return new Date(Math.round((n - 25_569) * 86_400) * 1000).toISOString().slice(0, 10);
  // (12.990000000000001 is what 12.99 is kept as)
  return `${how?.money ? "$" : ""}${Math.round(n * 10_000) / 10_000}${how?.after ?? ""}`;
};

async function inWorkbook(open: (name: string) => Promise<string>): Promise<string[][]> {
  const [book, links, shared, styles] = await Promise.all(["xl/workbook.xml", "xl/_rels/workbook.xml.rels", "xl/sharedStrings.xml", "xl/styles.xml"].map(open));
  const at = new Map([...every(links, "Relationship")].map(({ tag }) => [said(tag, "Id"), said(tag, "Target") ?? ""]));
  const strings = [...every(shared, "si")].map(({ inside }) => words(inside));
  const shown = shownBy(styles);
  const sheets: { name: string; rows: string[][] }[] = [];
  for (const { tag } of every(book, "sheet")) {
    if (/hidden/i.test(said(tag, "state") ?? "")) continue;
    const target = at.get(said(tag, "id")) ?? "";
    const rows = bareRows(inSheet(await open(target.startsWith("/") ? target.slice(1) : `xl/${target}`), strings, shown));
    if (rows.length) sheets.push({ name: said(tag, "name") ?? "", rows });
  }
  // (each sheet a part of the list, by the name it was given)
  return sheets.flatMap(({ name, rows }) => (sheets.length > 1 && !/^(?:sheet|工作表|表) ?\d*$/i.test(name) ? [[`== ${name} ==`], ...rows] : rows));
}

function inSheet(xml: string, strings: readonly string[], shown: readonly Shown[]): string[][] {
  const hidden = new Set<number>();
  for (const { tag } of every(xml, "col")) if (on(tag, "hidden")) for (let n = Number(said(tag, "min")); n <= Math.min(500, Number(said(tag, "max"))); n++) hidden.add(n - 1);
  const rows = new Map<number, string[]>();
  let last = 0;
  for (const row of every(xml, "row")) {
    const no = Number(said(row.tag, "r") ?? last + 1);
    last = no;
    if (on(row.tag, "hidden")) continue;
    const cells: string[] = [];
    let next = 0;
    for (const { tag, inside } of every(row.inside, "c")) {
      const ref = said(tag, "r");
      const col = ref ? placeOf(ref).col : next;
      next = col + 1;
      if (col > 200) continue;
      const kind = said(tag, "t") ?? "n";
      const [{ inside: value = "" } = {}] = every(inside, "v");
      cells[col] = kind === "s" ? (strings[Number(value)] ?? "") : kind === "inlineStr" ? words(inside) : kind === "n" ? numbered(value, shown[Number(said(tag, "s") ?? 0)]) : kind === "str" ? unescaped(value) : "";
    }
    rows.set(no, cells);
    if (rows.size >= ROWS_MAX) break;
  }
  // a cell that goes down over several rows (what kind they all are) is said on each of them
  for (const { tag } of every(xml, "mergeCell")) {
    const [from, to] = (said(tag, "ref") ?? "").split(":").map(placeOf);
    if (!to || from.col !== to.col) continue;
    const value = rows.get(from.row)?.[from.col];
    for (let no = from.row + 1; value && no <= Math.min(to.row, from.row + ROWS_MAX); no++) {
      const row = rows.get(no);
      if (row) row[from.col] = value;
    }
  }
  return [...rows.values()].map((row) => Array.from(row, (cell) => cell ?? "").filter((_, col) => !hidden.has(col))).filter((row) => row.some((cell) => cell.trim()));
}

// ---------- Word ----------

/** A document's lines, a table's rows with tabs between their cells. (A table in a cell is read as that cell's words.) */
function inDocument(xml: string): string[][] {
  const rows: string[][] = [];
  const line = (part: string) => words(part.replace(/<(?:\w+:)?(?:tab|br)\b[^>]*\/>/g, "<w:t> </w:t>"));
  const find = /<(?:\w+:)?tr[\s>][\s\S]*?<\/(?:\w+:)?tr>|<(?:\w+:)?p(?:\s[^>]*)?>[\s\S]*?<\/(?:\w+:)?p>/g;
  for (let m = find.exec(xml); m; m = find.exec(xml)) {
    if (/^<(?:\w+:)?tr/.test(m[0])) rows.push([...every(m[0], "tc")].map(({ inside }) => [...every(inside, "p")].map((one) => line(one.inside)).filter(Boolean).join(" ")));
    else rows.push([line(m[0])]);
  }
  return rows;
}
