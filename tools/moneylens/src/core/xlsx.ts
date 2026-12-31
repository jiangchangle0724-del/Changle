/**
 * An Excel workbook's first sheet as CSV text (24 December 2026): some banks, and WeChat Pay since 2025, hand out their
 * statements as .xlsx, which is a zip of XML files. The text then goes the way any CSV file goes (read.ts), so a sheet's
 * layout is worked out, asked about and kept as a CSV's is.
 *
 * Everything in the file is untrusted: nothing is unpacked past a limit (zip.ts), formulas are never worked out (the
 * value last saved is what is read), and nothing outside the file is looked at.
 */
import { entriesOf, MOST_BYTES, unpacked } from "./zip";

/** How many of its rows and columns are read at most. */
export const MOST_ROWS = 60_000, MOST_COLUMNS = 100;

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };
/** XML's text as it reads. */
export const said = (xml: string): string => xml.replace(/&(#x[\da-f]{1,6}|#\d{1,7}|\w{1,6});/gi, (whole, name: string) => {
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
/** The words in a piece of a sheet, without the reading aids some of them carry (`rPh`: how a Japanese name is said). */
const wordsOf = (xml: string): string => xml.split(/<(?:\w+:)?rPh[\s>]/).flatMap((piece, i) => {
  const [, end = ""] = i ? piece.split(/<\/(?:\w+:)?rPh\s*>/) : ["", piece];
  return [...parts(end, "t")].map(([, text]) => said(text));
}).join("");

/** Does a number shown so read as a day or a time? By the number of a format every Excel has, or by the workbook's own ("yyyy-mm-dd"). */
export const showsDay = (id: number, own: string | undefined): boolean => {
  const format = own?.replace(/"[^"]*"|\[[^\]]*\]|\\./g, "");
  return format !== undefined ? /[ymdhs]/i.test(format) && !/[#0]/.test(format.replace(/s+\.0+/gi, "")) : (id >= 14 && id <= 22) || (id >= 27 && id <= 36) || (id >= 45 && id <= 47) || (id >= 50 && id <= 58);
};
/** Which of the workbook's styles show a number as a day or a time. */
function daysOf(xml: string): boolean[] {
  const own = new Map([...parts(xml, "numFmt")].map(([a]) => [attribute(a, "numFmtId"), said(attribute(a, "formatCode") ?? "")]));
  const [cells] = parts(xml, "cellXfs");
  return cells ? [...parts(cells[1], "xf")].map(([a]) => {
    const id = attribute(a, "numFmtId") ?? "0";
    return showsDay(Number(id), own.get(id));
  }) : [];
}

/** A day (and a time) kept as a number of days, as Excel does. */
export function dayText(days: number, from1904: boolean): string {
  const at = new Date(Math.round((days + (from1904 ? 1_462 : days < 60 ? 1 : 0) - 25_569) * 86_400) * 1000);
  if (Number.isNaN(at.getTime())) return String(days);
  const iso = at.toISOString();
  // (less than a day is a time alone)
  return days < 1 ? iso.slice(11, 19) : days % 1 === 0 ? iso.slice(0, 10) : `${iso.slice(0, 10)} ${iso.slice(11, 19)}`;
}
/** "AB12" as a column's place, from 0. */
const columnOf = (ref: string): number => [.../^[A-Z]{1,3}/.exec(ref)?.[0] ?? ""].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0) - 1;
export const quoted = (text: string): string => (/[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text);

/** A number without what counting in halves leaves behind it (45.10 kept as 45.099999999999994). */
export const plainly = (n: number): string => String(Math.round(n * 1e6) / 1e6);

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
          : days[Number(attribute(a, "s") ?? 0)] ? dayText(n, from1904) : plainly(n);
      }
      rows.push(cells.map(quoted).join(","));
    }
    return rows.length ? { ok: true, text: `${rows.join("\n")}\n` } : { ok: false, why: "no-sheet" };
  } catch {
    return { ok: false, why: "no-sheet" };
  }
}
