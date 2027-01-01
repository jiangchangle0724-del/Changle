/**
 * The first sheet of an old Excel workbook (.xls, up to Excel 2003) as CSV text: some banks and card companies hand out
 * nothing newer under "Excel". And of what goes by that name and is none: a web page's table, or Excel 2003's XML.
 * The text then goes the way any CSV file goes, as a new workbook's does (xlsx.ts).
 *
 * The file is a small file system of its own (sectors in chains, a directory), with the workbook a stream in it: one
 * record after another, each with its number and its length. Everything in it is untrusted: every place is checked
 * against the bytes there are, a chain that goes round is let go, and formulas are never worked out.
 */
import { dayText, MOST_COLUMNS, MOST_ROWS, plainly, quoted, said, type SheetRead, showsDay } from "./xlsx";

/** Past the last sector of a chain, a number that is none. */
const END = 0xfffffffa;
const viewOf = (bytes: Uint8Array): DataView => new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);

/** The bytes of a stream by its name, of the first name there is; and whether the file is a workbook under a password. */
function streamOf(bytes: Uint8Array, ...names: string[]): { stream: Uint8Array | null; sealed: boolean } {
  const view = viewOf(bytes), size = 1 << view.getUint16(30, true), small = 1 << view.getUint16(32, true), most = Math.ceil(bytes.length / size);
  if ((size !== 512 && size !== 4096) || small !== 64) return { stream: null, sealed: false };
  const at = (sector: number): number => (sector + 1) * size;
  /** The numbers in a chain of sectors, or in the sectors named. */
  const numbers = (sectors: readonly number[]): number[] => sectors.flatMap((sector) => (at(sector) + size > bytes.length ? [] : Array.from({ length: size / 4 }, (_, i) => view.getUint32(at(sector) + i * 4, true))));
  // the table of what follows each sector: its own sectors are listed in the header, and where they are many in more of them
  const listed = Array.from({ length: 109 }, (_, i) => view.getUint32(76 + i * 4, true));
  for (let next = view.getUint32(68, true), n = 0; next < END && n < most && at(next) + size <= bytes.length; n++) { const more = numbers([next]); next = more.pop()!; listed.push(...more); }
  const follows = numbers(listed.filter((sector) => sector < END).slice(0, most));
  const chain = (start: number, after: readonly number[]): number[] => { const all: number[] = []; for (let n = start; n < END && n < after.length && all.length <= after.length; n = after[n]!) all.push(n); return all; };
  const joined = (pieces: readonly Uint8Array[], length: number): Uint8Array => { const whole = new Uint8Array(Math.min(length, pieces.reduce((n, piece) => n + piece.length, 0))); let to = 0; for (const piece of pieces) { whole.set(piece.subarray(0, whole.length - to), to); to += Math.min(piece.length, whole.length - to); } return whole; };
  const read = (start: number, length = Infinity): Uint8Array => joined(chain(start, follows).map((sector) => bytes.subarray(at(sector), at(sector) + size)), length);
  const directory = read(view.getUint32(48, true)), list = viewOf(directory), entries: { name: string; start: number; length: number }[] = [];
  for (let to = 0; to + 128 <= directory.length; to += 128) entries.push({ name: new TextDecoder("utf-16le").decode(directory.subarray(to, to + Math.max(0, Math.min(64, list.getUint16(to + 64, true)) - 2))), start: list.getUint32(to + 116, true), length: list.getUint32(to + 120, true) });
  const found = names.map((name) => entries.find((entry) => entry.name === name)).find((entry) => entry), sealed = entries.some(({ name }) => name === "EncryptedPackage");
  if (!found) return { stream: null, sealed };
  if (found.length >= view.getUint32(56, true)) return { stream: read(found.start, found.length), sealed };
  // (a small one is in small sectors, inside the stream of the directory's first entry)
  const holds = read(entries[0]!.start), after = numbers(chain(view.getUint32(60, true), follows));
  return { stream: joined(chain(found.start, after).map((n) => holds.subarray(n * small, (n + 1) * small)), found.length), sealed };
}

/** Text that runs on from one record into the next: there its letters start with a byte that says again how wide they are. */
function* textsOf(pieces: readonly Uint8Array[]): Generator<string> {
  let [piece, at] = [0, 0];
  const byte = (): number => { while (piece < pieces.length && at >= pieces[piece]!.length) piece++, at = 0; return piece < pieces.length ? pieces[piece]![at++]! : 0; }, two = (): number => byte() | (byte() << 8), four = (): number => two() + two() * 0x10000;
  four();
  for (let left = Math.min(four(), 1_000_000); left > 0 && (piece < pieces.length - 1 || at < pieces[piece]!.length); left--) {
    const letters = two(), flags = byte(), runs = flags & 8 ? two() : 0, more = flags & 4 ? four() : 0;
    let text = "", wide = (flags & 1) === 1;
    for (let n = 0; n < letters && piece < pieces.length; n++) {
      if (at >= pieces[piece]!.length) wide = (byte() & 1) === 1;
      text += String.fromCharCode(wide ? two() : byte());
    }
    for (let n = Math.min(runs * 4 + more, 1_000_000); n > 0 && piece < pieces.length; n--) byte();
    yield text;
  }
}

/** The first sheet as CSV text. `locked`: the workbook has a password. `no-sheet`: something else, or a damaged one. */
export function oldSheetText(bytes: Uint8Array): SheetRead {
  try {
    const { stream, sealed } = streamOf(bytes, "Workbook", "Book");
    if (!stream) return { ok: false, why: sealed ? "locked" : "no-sheet" };
    const view = viewOf(stream), u16 = (at: number): number => view.getUint16(at, true), own = new Map<number, string>(), styles: number[] = [], strings: string[] = [], rows: string[][] = [];
    /** `old`: Excel 95's, whose texts are bytes in the alphabet of the computer it was made on. */
    let old = false, letters = new TextDecoder("windows-1252"), from1904 = false, sheet = 0;
    const textAt = (at: number, count: number): string => {
      if (old) return letters.decode(stream.subarray(at, at + count));
      const wide = stream[at]! & 1, skip = 1 + (stream[at]! & 8 ? 2 : 0) + (stream[at]! & 4 ? 4 : 0);
      return new TextDecoder(wide ? "utf-16le" : "windows-1252").decode(stream.subarray(at + skip, at + skip + count * (wide ? 2 : 1)));
    };
    const put = (row: number, column: number, text: string): void => { if (row < MOST_ROWS && column < MOST_COLUMNS) { const cells = (rows[row] ??= []); while (cells.length < column) cells.push(""); cells[column] = text; } };
    const number = (row: number, column: number, style: number, n: number): void => put(row, column, !Number.isFinite(n) ? "" : showsDay(styles[style] ?? 0, own.get(styles[style] ?? 0)) ? dayText(n, from1904) : plainly(n));
    const short = (rk: number): number => { const f = new DataView(new ArrayBuffer(8)); f.setInt32(4, rk & ~3, true); return (rk & 2 ? rk >> 2 : f.getFloat64(0, true)) / (rk & 1 ? 100 : 1); };
    // the workbook's own records first (its styles, its texts, where its sheets are), then the first sheet's
    for (let part = 0; part < 2; part++) {
      let waits: [number, number] | null = null;
      for (let at = part ? sheet : 0; at + 4 <= stream.length; ) {
        const [kind, length] = [u16(at), u16(at + 2)], to = at + 4, next = to + length;
        if (next > stream.length || kind === 0x0a) break;
        if (kind === 0x809 && !part) { old = u16(to) < 0x600; if (u16(to) !== 0x600 && u16(to) !== 0x500) return { ok: false, why: "no-sheet" }; }
        else if (kind === 0x2f) return { ok: false, why: "locked" };
        else if (kind === 0x42 && old && u16(to) === 936) letters = new TextDecoder("gb18030");
        else if (kind === 0x22) from1904 = u16(to) === 1;
        else if (kind === 0x41e) own.set(u16(to), old ? textAt(to + 3, stream[to + 2]!) : textAt(to + 4, u16(to + 2)));
        else if (kind === 0xe0) styles.push(u16(to + 2));
        // (a sheet that is shown, and no chart)
        else if (kind === 0x85 && !sheet && stream[to + 5] === 0 && !(stream[to + 4]! & 3)) sheet = view.getUint32(to, true);
        else if (kind === 0xfc) {
          const pieces = [stream.subarray(to, next)];
          for (let on = next; on + 4 <= stream.length && u16(on) === 0x3c; on += 4 + u16(on + 2)) pieces.push(stream.subarray(on + 4, on + 4 + u16(on + 2)));
          strings.push(...textsOf(pieces));
        } else if (part && length >= 6) {
          const [row, column, style] = [u16(to), u16(to + 2), u16(to + 4)];
          if (kind === 0xfd) put(row, column, strings[view.getUint32(to + 6, true)] ?? "");
          else if (kind === 0x204 || kind === 0xd6) put(row, column, textAt(to + 8, u16(to + 6)));
          else if (kind === 0x203) number(row, column, style, view.getFloat64(to + 6, true));
          else if (kind === 0x27e) number(row, column, style, short(view.getInt32(to + 6, true)));
          else if (kind === 0xbd) for (let i = to + 4, n = column; i + 6 <= next - 2; i += 6, n++) number(row, n, u16(i), short(view.getInt32(i + 2, true)));
          // (what a formula came to when it was saved: a number, or a text in the record after it)
          else if (kind === 0x06 && length >= 14) { if (u16(to + 12) !== 0xffff) number(row, column, style, view.getFloat64(to + 6, true)); else if (stream[to + 6] === 0) waits = [row, column]; }
        }
        if (part && kind === 0x207 && waits) put(...waits, textAt(to + 2, u16(to))), waits = null;
        at = next;
      }
      if (!part && !sheet) return { ok: false, why: "no-sheet" };
    }
    return rows.some((row) => row) ? { ok: true, text: csvOf(rows) } : { ok: false, why: "no-sheet" };
  } catch {
    return { ok: false, why: "no-sheet" };
  }
}
export const csvOf = (rows: readonly (readonly string[] | undefined)[]): string => `${Array.from(rows, (row) => (row ?? []).map((cell) => quoted(cell.trim())).join(",")).join("\n")}\n`;

/** A row that has a day and an amount: a page to sign in on has tables too, and none of these. */
export const isPaid = (row: readonly string[]): boolean => row.some((cell) => /\d{1,4}[-/.]\d{1,2}[-/.]\d{1,4}|\b[a-z]{3,9}\.? ?\d{1,2}\b|\b\d{1,2}[ -]?[a-z]{3}/i.test(cell)) && row.some((cell) => /^[-+$(\s]*\d[\d,\s]*(?:[.,]\d+)?\)?(?: ?(?:CR|DR|CAD|USD))?$/i.test(cell));
/**
 * The rows of a web page's tables, or of a workbook in Excel 2003's XML, as CSV text: both are given out under the name
 * ".xls". Null where the text is neither, or has no row with a day and an amount.
 */
export function markupText(text: string): string | null {
  const xml = /<(?:\w+:)?Workbook[\s>]/.test(text.slice(0, 2_000));
  if (!xml && !/<table[\s>]/i.test(text)) return null;
  const [ofRow, ofCell] = xml ? [/<(?:\w+:)?Row(?=[\s>/])/, /<(?:\w+:)?Cell(?=[\s>/])/] : [/<tr(?=[\s>])/i, /<t[dh](?=[\s>])/i], rows: string[][] = [];
  for (const piece of text.replace(/<!--[\s\S]*?-->|<(script|style)[\s>][\s\S]*?<\/\1\s*>/gi, "").split(ofRow).slice(1, MOST_ROWS)) {
    const row: string[] = [];
    for (const cell of piece.split(xml ? /<\/(?:\w+:)?Row>/ : /<\/(?:tr|table)\s*>/i)[0]!.split(ofCell).slice(1)) {
      const open = /^[^>]*/.exec(cell)![0], skips = xml ? Number(/(?:^|\s)(?:\w+:)?Index="(\d{1,3})"/.exec(open)?.[1] ?? row.length + 1) - 1 : row.length;
      while (row.length < skips && row.length < MOST_COLUMNS) row.push("");
      if (row.length >= MOST_COLUMNS) break;
      const words = said(cell.slice(open.length + 1).replace(/<br\s*\/?>/gi, " ").replace(/<[^>]*>/g, "").replace(/&nbsp;/gi, " ")).replace(/\s+/g, " ").trim();
      row.push(words.replace(/^(\d{4}-\d\d-\d\d)T00:00:00(?:\.0+)?$/, "$1"));
      for (let n = Math.min(Number(/colspan\s*=\s*["']?(\d{1,2})/i.exec(open)?.[1] ?? 1), MOST_COLUMNS); n > 1; n--) row.push("");
    }
    if (row.length) rows.push(row);
  }
  return rows.some(isPaid) ? csvOf(rows) : null;
}
