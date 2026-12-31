/**
 * An old Excel workbook (.xls) made up for a test, record by record: no bank's file is in the repository (SEC-12). Each
 * cell is a text, a number, a number shown as a day (`days`), or what a formula came to (`came`).
 */
export type OldCell = string | number | { days: number; own?: boolean } | { came: string | number } | null;
export type OldSheet = { hidden?: boolean; chart?: boolean; rows: readonly (readonly OldCell[])[] };

const u16 = (n: number): number[] => [n & 255, (n >>> 8) & 255], u32 = (n: number): number[] => [...u16(n & 0xffff), ...u16(n >>> 16)], f64 = (n: number): number[] => [...new Uint8Array(new Float64Array([n]).buffer)];
const record = (kind: number, ...parts: readonly number[][]): number[] => { const data = parts.flat(); return [...u16(kind), ...u16(data.length), ...data]; };
const isWide = (text: string): boolean => /[^\u0000-\u00ff]/.test(text), lettersOf = (text: string, wide: boolean): number[] => [...Array(text.length).keys()].flatMap((i) => (wide ? u16(text.charCodeAt(i)) : [text.charCodeAt(i) & 255]));
const inBook = (text: string): number[] => [...u16(text.length), isWide(text) ? 1 : 0, ...lettersOf(text, isWide(text))];

/** The workbook's texts, in as many records as they take: one may run on from a record into the next, and change there how wide its letters are. */
function textsOf(texts: readonly string[], most: number): number[] {
  const pieces: number[][] = [[...u32(texts.length), ...u32(texts.length)]];
  for (const text of texts) {
    let piece = pieces.at(-1)!, wide = isWide(text), left = text;
    if (piece.length + 5 > most) pieces.push((piece = []));
    piece.push(...u16(text.length), wide ? 1 : 0);
    while (left) {
      const fits = Math.floor((most - piece.length) / (wide ? 2 : 1));
      piece.push(...lettersOf(left.slice(0, fits), wide));
      left = left.slice(fits);
      if (left) wide = isWide(left), pieces.push((piece = [wide ? 1 : 0]));
    }
  }
  return pieces.flatMap((piece, i) => record(i ? 0x3c : 0xfc, piece));
}

/** `old`: as Excel 95 wrote it, its texts one byte a letter. `password`: it says it is locked. `most`: how long a record gets. */
export function oldWorkbook(sheets: readonly OldSheet[], { old = false, from1904 = false, password = false, most = 8_224 }: { old?: boolean; from1904?: boolean; password?: boolean; most?: number } = {}): Uint8Array {
  const start = (kind: number): number[] => record(0x809, u16(old ? 0x500 : 0x600), u16(kind), u16(0), u16(1996), ...(old ? [] : [u32(0), u32(0)]));
  const texts = [...new Set(sheets.flatMap(({ rows }) => rows.flat().filter((cell): cell is string => typeof cell === "string" && cell !== "")))], named = (text: string): number[] => (old ? [...u16(text.length), ...lettersOf(text, false)] : inBook(text));
  const style = (format: number): number[] => record(0xe0, u16(0), u16(format), Array(old ? 12 : 16).fill(0)), form = "yyyy\\-mm\\-dd";
  const places = sheets.map(() => 0), head = (): number[] => [
    ...start(5), ...(password ? record(0x2f, u16(0), u16(0)) : []), ...record(0x22, u16(from1904 ? 1 : 0)), ...record(0x41e, u16(164), old ? [form.length] : [], old ? lettersOf(form, false) : inBook(form)), ...style(0), ...style(14), ...style(164),
    ...sheets.flatMap(({ hidden, chart }, i) => record(0x85, u32(places[i]!), [hidden ? 1 : 0, chart ? 2 : 0], [6, ...(old ? [] : [0]), ...lettersOf(`Sheet${i}`, false)])), ...(old ? [] : textsOf(texts, most)), ...record(0x0a),
  ];
  const bodies = sheets.map(({ rows }) => [...start(0x10), ...rows.flatMap((row, r) => row.flatMap((cell, c): number[] => {
    const at = [...u16(r), ...u16(c)];
    if (cell === null || cell === "") return [];
    if (typeof cell === "string") return old ? record(0x204, at, u16(0), named(cell)) : record(0xfd, at, u16(0), u32(texts.indexOf(cell)));
    // (a whole number, or one of cents, in four bytes, as Excel does)
    if (typeof cell === "number") return Number.isInteger(cell * 100) && Math.abs(cell) < 1e6 ? record(0x27e, at, u16(0), u32(((Math.round(cell * 100) << 2) | 3) >>> 0)) : record(0x203, at, u16(0), f64(cell));
    if ("days" in cell) return record(0x203, at, u16(cell.own ? 2 : 1), f64(cell.days));
    return typeof cell.came === "number" ? record(0x06, at, u16(0), f64(cell.came), Array(8).fill(0)) : [...record(0x06, at, u16(0), [0, 0, 0, 0, 0, 0, 255, 255], Array(8).fill(0)), ...record(0x207, named(cell.came))];
  })), ...record(0x0a)]);
  let to = head().length;
  bodies.forEach((body, i) => { places[i] = to; to += body.length; });
  return inSectors("Workbook", Uint8Array.from([...head(), ...bodies.flat()]));
}

/** A stream in the small file system such a file is: in sectors, or, a short one, in small sectors inside the directory's first entry. */
export function inSectors(name: string, stream: Uint8Array): Uint8Array {
  const small = stream.length < 4_096, count = (length: number, size: number): number => Math.ceil(length / size), data = count(small ? count(stream.length, 64) * 64 : stream.length, 512), minis = small ? count(count(stream.length, 64) * 4, 512) : 0;
  let tables = 1;
  while (tables * 128 < tables + 1 + minis + data) tables++;
  const [directory, mini, first] = [tables, tables + 1, tables + 1 + minis], bytes = new Uint8Array((1 + first + data) * 512), view = new DataView(bytes.buffer), END = 0xfffffffe, FREE = 0xffffffff;
  bytes.set([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]);
  for (const [at, n] of [[24, 0x3e], [26, 3], [28, 0xfffe], [30, 9], [32, 6]] as const) view.setUint16(at, n, true);
  for (const [at, n] of [[44, tables], [48, directory], [56, 4_096], [60, minis ? mini : END], [64, minis], [68, END], [72, 0]] as const) view.setUint32(at, n, true);
  for (let i = 0; i < 109; i++) view.setUint32(76 + i * 4, i < tables ? i : FREE, true);
  const follow = (sector: number, next: number): void => view.setUint32(512 + sector * 4, next, true);
  for (let i = 0; i < tables * 128; i++) follow(i, FREE);
  for (let i = 0; i < tables; i++) follow(i, 0xfffffffd);
  follow(directory, END);
  for (let i = 0; i < minis; i++) follow(mini + i, i < minis - 1 ? mini + i + 1 : END);
  for (let i = 0; i < data; i++) follow(first + i, i < data - 1 ? first + i + 1 : END);
  const entry = (n: number, called: string, kind: number, start: number, length: number): void => {
    const at = (1 + directory) * 512 + n * 128;
    [...called].forEach((c, i) => view.setUint16(at + i * 2, c.charCodeAt(0), true));
    view.setUint16(at + 64, called.length * 2 + 2, true), (bytes[at + 66] = kind), (bytes[at + 67] = 1), view.setUint32(at + 116, start, true), view.setUint32(at + 120, length, true);
    // (the directory is a tree: none beside it, and under the first the one there is)
    view.setUint32(at + 68, FREE, true), view.setUint32(at + 72, FREE, true), view.setUint32(at + 76, n ? FREE : 1, true);
  };
  entry(0, "Root Entry", 5, small ? first : END, small ? data * 512 : 0);
  entry(1, name, 2, small ? 0 : first, stream.length);
  if (small) { const n = count(stream.length, 64); for (let i = 0; i < minis * 128; i++) view.setUint32((1 + mini) * 512 + i * 4, i < n - 1 ? i + 1 : i === n - 1 ? END : FREE, true); }
  bytes.set(stream, (1 + first) * 512);
  return bytes;
}
