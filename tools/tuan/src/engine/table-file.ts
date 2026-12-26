// 价目表文件 (T190): a merchant's price list as the file it is (Excel's .xlsx, Word's .docx, a .csv, a PDF), read on their own
// phone into the text its rows would be if they were copied and pasted: a line a row, tabs between the cells
// (src/engine/paste.ts reads those). Nothing is sent anywhere. What's hidden in the sheet stays hidden: a column of what
// things cost the shop must not turn up as a price. No library: both of Office's are a few XML files in a zip, and a browser
// can open one; a PDF has a reader of its own (pdf-rows.ts, T192), which comes when one is chosen.

import { every, first, on, opened, said, TableError, unescaped, words, type Office } from "./office";
import { bareRows, picturesOf, readList, remarked } from "./paste";
import { floating, inCells, Pictures, type Placed } from "./table-pictures";

export { TableError, type TableTrouble } from "./office";

/** The largest file taken. */
export const FILE_MAX = 40_000_000;
const ROWS_MAX = 2_000;
const CELL_MAX = 400;

/** The rows of a file as text, and the pictures in it: 〔3〕 in a row is the third of them. `pdf`: how the reader of PDFs is fetched. */
export async function tableOf(file: ArrayBuffer, pdf = () => import("./pdf-rows")): Promise<{ text: string; pictures: Blob[] }> {
  const bytes = new Uint8Array(file);
  if (bytes.length > FILE_MAX) throw new TableError("large");
  const starts = (...head: number[]) => head.every((byte, at) => bytes[at] === byte);
  // (a new one with a password is kept inside an old one)
  if (starts(0xd0, 0xcf, 0x11, 0xe0)) throw new TableError(new TextDecoder("utf-16le").decode(bytes).includes("EncryptedPackage") ? "locked" : "old");
  // (a PDF: "%PDF" at its start, or a little after it)
  if (new TextDecoder("latin1").decode(bytes.subarray(0, 1_024)).includes("%PDF-")) {
    const list = await (await pdf()).pdfList(bytes);
    // (nothing written in it: pages that are pictures)
    if (!list.text) throw new TableError("pdf");
    return { ...list, text: list.text.split("\n").slice(0, ROWS_MAX).join("\n") };
  }
  if (starts(0xff, 0xd8, 0xff) || starts(0x89, 0x50, 0x4e, 0x47) || starts(0x47, 0x49, 0x46) || new TextDecoder("latin1").decode(bytes.subarray(4, 12)).startsWith("ftyp") || (starts(0x52, 0x49, 0x46, 0x46) && bytes[8] === 0x57)) throw new TableError("picture");
  const { rows, pictures } = starts(0x50, 0x4b, 3, 4) ? await inZip(bytes) : { rows: bareRows(inText(bytes)), pictures: [] };
  const text = rows
    .slice(0, ROWS_MAX)
    .map((row) => row.map(plainly).join("\t").replace(/\t+$/, ""))
    .filter((line) => line.trim())
    .join("\n");
  if (!text) throw new TableError("empty");
  const own = pictures.length > 0 ? picturesOf(readList(text).goods) : [];
  return own.length ? { text: remarked(text, own), pictures: own.map((n) => pictures[n - 1]) } : { text, pictures };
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

async function inZip(bytes: Uint8Array<ArrayBuffer>): Promise<{ rows: string[][]; pictures: Blob[] }> {
  const office = opened(bytes);
  const pictures = new Pictures(office);
  if (office.has("xl/workbook.xml")) return { rows: await inWorkbook(office, pictures), pictures: pictures.all };
  if (office.has("word/document.xml")) return { rows: await inDocument(office, pictures), pictures: pictures.all };
  throw new TableError(office.has("Index/Document.iwa") || office.has("Index.zip") ? "numbers" : "kind");
}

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

async function inWorkbook(office: Office, pictures: Pictures): Promise<string[][]> {
  const book = "xl/workbook.xml";
  const [xml, links, shared, styles, held] = await Promise.all([office.text(book), office.links(book), office.text("xl/sharedStrings.xml"), office.text("xl/styles.xml"), inCells(office)]);
  const strings = [...every(shared, "si")].map(({ inside }) => words(inside));
  const shown = shownBy(styles);
  const sheets: { name: string; rows: string[][] }[] = [];
  for (const { tag } of every(xml, "sheet")) {
    if (/hidden/i.test(said(tag, "state") ?? "")) continue;
    const path = links.get(said(tag, "id") ?? "") ?? "";
    const sheet = await office.text(path);
    const over = await floating(office, path, sheet);
    const rows = bareRows(await inSheet(sheet, strings, shown, over, held, pictures));
    if (rows.length) sheets.push({ name: said(tag, "name") ?? "", rows });
  }
  // (each sheet a part of the list, by the name it was given)
  return sheets.flatMap(({ name, rows }) => (sheets.length > 1 && !/^(?:sheet|工作表|表) ?\d*$/i.test(name) ? [[`== ${name} ==`], ...rows] : rows));
}

/** One sheet's rows. `over`: the pictures that float over it; `held`: those in the cells of the whole workbook. */
async function inSheet(xml: string, strings: readonly string[], shown: readonly Shown[], over: readonly Placed[], held: Awaited<ReturnType<typeof inCells>>, pictures: Pictures): Promise<string[][]> {
  const hidden = new Set<number>();
  for (const { tag } of every(xml, "col")) if (on(tag, "hidden")) for (let n = Number(said(tag, "min")); n <= Math.min(500, Number(said(tag, "max"))); n++) hidden.add(n - 1);
  const rows = new Map<number, string[]>();
  const placed = [...over];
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
      const path = held.kept[Number(said(tag, "vm") ?? 0) - 1] ?? held.named.get(/DISPIMG\((?:"|&quot;)([^"&]+)/.exec(inside)?.[1] ?? "");
      if (path) {
        placed.push({ row: no, col, path });
        continue;
      }
      const kind = said(tag, "t") ?? "n";
      const value = first(inside, "v").inside;
      cells[col] = kind === "s" ? (strings[Number(value)] ?? "") : kind === "inlineStr" ? words(inside) : kind === "n" ? numbered(value, shown[Number(said(tag, "s") ?? 0)]) : kind === "str" ? unescaped(value) : "";
    }
    rows.set(no, cells);
    if (rows.size >= ROWS_MAX) break;
  }
  // a cell that goes down over several rows (what kind they all are) is said on each of them; a picture in one, on the first
  const down = [...every(xml, "mergeCell")].flatMap(({ tag }) => {
    const [from, to] = (said(tag, "ref") ?? "").split(":").map(placeOf);
    return to ? [{ from, to }] : [];
  });
  for (const { from, to } of down) {
    if (from.col !== to.col) continue;
    const value = rows.get(from.row)?.[from.col];
    for (let no = from.row + 1; value && no <= Math.min(to.row, from.row + ROWS_MAX); no++) {
      const row = rows.get(no);
      if (row) row[from.col] = value;
    }
  }
  for (const { row: no, col, path } of placed) {
    const whole = down.find(({ from, to }) => no >= from.row && no <= to.row && col >= from.col && col <= to.col);
    const row = hidden.has(col) ? undefined : rows.get(whole?.from.row ?? no);
    if (row && col <= 200) row[col] = (row[col] ?? "") + (await pictures.mark(path));
  }
  return [...rows.values()].map((row) => Array.from(row, (cell) => cell ?? "").filter((_, col) => !hidden.has(col))).filter((row) => row.some((cell) => cell.trim()));
}

// ---------- Word ----------

/** A document's lines, a table's rows with tabs between their cells, and the pictures in either. (A table in a cell is read as that cell's words.) */
async function inDocument(office: Office, pictures: Pictures): Promise<string[][]> {
  const path = "word/document.xml";
  const [xml, links] = await Promise.all([office.text(path), office.links(path)]);
  const marks = new Map<string, string>();
  for (const { tag } of every(xml, "blip")) marks.set(said(tag, "embed") ?? "", await pictures.mark(links.get(said(tag, "embed") ?? "")));
  const rows: string[][] = [];
  const line = (part: string) => words(part.replace(/<(?:\w+:)?(?:tab|br)\b[^>]*\/>/g, "<w:t> </w:t>"));
  /** (a picture is somewhere in a run of its own: its mark goes before the words it stands with) */
  const seen = (part: string) => [...every(part, "blip")].map(({ tag }) => marks.get(said(tag, "embed") ?? "") ?? "").join("");
  const cell = (part: string) => seen(part) + [...every(part, "p")].map((one) => line(one.inside)).filter(Boolean).join(" ");
  const find = /<(?:\w+:)?tr[\s>][\s\S]*?<\/(?:\w+:)?tr>|<(?:\w+:)?p(?:\s[^>]*)?>[\s\S]*?<\/(?:\w+:)?p>/g;
  for (let m = find.exec(xml); m; m = find.exec(xml)) {
    if (/^<(?:\w+:)?tr/.test(m[0])) rows.push([...every(m[0], "tc")].map(({ inside }) => cell(inside)));
    else rows.push([seen(m[0]) + line(m[0])]);
  }
  return rows;
}
