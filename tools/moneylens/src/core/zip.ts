/**
 * A zip's list and what is in it (24 December 2026): an Excel workbook is one (xlsx.ts), and the payment apps send a
 * person's own bill in one that asks for a password. The browser has nothing that opens them, and one that unpacks
 * (DecompressionStream) is not on an iPhone before iOS 16.4 and answers later, where the readers answer at once.
 *
 * Everything in the file is untrusted: its own numbers are checked against its bytes, and nothing is unpacked past what
 * it says it is, nor past a limit.
 */
import { MAX_FILE_BYTES } from "./sniff";
import { aesOpened, crcOf, cryptoOpened } from "./zippass";

/** What is unpacked of one zip at most. */
export const MOST_BYTES = 40 * 1024 * 1024;
const MOST_FILES = 2_000;

/** What is wrong with it: `password` when it asks for one, or for another. */
export class ZipError extends Error {
  constructor(readonly why: "damaged" | "password") { super(why); }
}
const bad = (): ZipError => new ZipError("damaged");
const u16 = (b: Uint8Array, at: number): number => b[at]! | (b[at + 1]! << 8);
const u32 = (b: Uint8Array, at: number): number => (u16(b, at) | (u16(b, at + 2) << 16)) >>> 0;

/** `aes`: how the zip locks it, where it is not by the old way: how long the key is, and how it was packed before that. */
export type ZipEntry = { name: string; method: number; locked: boolean; packed: number; size: number; at: number; crc: number; time: number; aes?: { strength: number; method: number } };
/** What a zip says is in it, by the list at its end. */
export function entriesOf(bytes: Uint8Array): ZipEntry[] {
  let end = bytes.length - 22;
  for (const stop = Math.max(0, bytes.length - 65_557); end >= stop && u32(bytes, end) !== 0x06054b50; ) end--;
  if (end < 0 || u32(bytes, end) !== 0x06054b50) throw bad();
  const count = u16(bytes, end + 10), entries: ZipEntry[] = [], text = new TextDecoder("utf-8");
  let at = u32(bytes, end + 16);
  if (count > MOST_FILES) throw bad();
  for (let n = 0; n < count; n++) {
    if (at + 46 > bytes.length || u32(bytes, at) !== 0x02014b50) throw bad();
    const name = u16(bytes, at + 28), more = at + 46 + name, next = more + u16(bytes, at + 30);
    let aes: ZipEntry["aes"];
    for (let one = more; one + 4 <= next; one += 4 + u16(bytes, one + 2)) if (u16(bytes, one) === 0x9901 && one + 11 <= next) aes = { strength: bytes[one + 8]!, method: u16(bytes, one + 9) };
    entries.push({
      name: text.decode(bytes.subarray(at + 46, more)), method: u16(bytes, at + 10), locked: (u16(bytes, at + 8) & 1) === 1, packed: u32(bytes, at + 20), size: u32(bytes, at + 24),
      at: u32(bytes, at + 42), crc: u32(bytes, at + 16), time: u16(bytes, at + 12), ...(aes ? { aes } : {}),
    });
    at = next + u16(bytes, at + 32);
  }
  return entries;
}

/** One file of the zip, unpacked (and opened with the password, where it is locked). */
export function unpacked(bytes: Uint8Array, entry: ZipEntry, password?: string): Uint8Array {
  const { packed, size, at, locked, aes } = entry;
  if (size > MOST_BYTES || at + 30 > bytes.length || u32(bytes, at) !== 0x04034b50) throw bad();
  const from = at + 30 + u16(bytes, at + 26) + u16(bytes, at + 28);
  if (from + packed > bytes.length) throw bad();
  let data = bytes.subarray(from, from + packed), method = entry.method;
  if (locked) {
    if (password === undefined) throw new ZipError("password");
    const word = new TextEncoder().encode(password);
    if (method === 99) {
      if (!aes || aes.strength < 1 || aes.strength > 3) throw bad();
      const open = aesOpened(data, word, aes.strength);
      if (!open) throw new ZipError("password");
      data = open;
      method = aes.method;
    } else {
      const open = cryptoOpened(data, word, [entry.crc >>> 24, entry.time >>> 8]);
      if (!open) throw new ZipError("password");
      data = open;
    }
  }
  if (method !== 0 && method !== 8) throw bad();
  try {
    const plain = method === 0 ? data : inflate(data, size);
    // (one byte of the old way's lock says whether the password is right, and is right by chance once in 256)
    if (locked && !aes && crcOf(plain) !== entry.crc) throw new ZipError("password");
    return plain;
  } catch (e) {
    throw locked && !aes ? new ZipError("password") : e;
  }
}

export type Unzipped =
  /** The files in it that may be statements. */
  | { is: "files"; files: { name: string; bytes: Uint8Array }[] }
  /** It asks for a password; `wrong`: the one given is not it. */
  | { is: "locked"; wrong: boolean }
  /** There is nothing in it to read, or it is damaged. */
  | { is: "none" };
/** The kinds of file that are taken out of a zip, by name: their bytes say what they are when they are read (sniff.ts). */
const TAKEN = /\.(?:csv|tsv|xlsx|xls|ofx|qfx|qbo|aso|qif|pdf|txt)$/i;
/** Opens a zip a person chose, for the statements in it. */
export function unzip(bytes: Uint8Array, password?: string): Unzipped {
  try {
    const entries = entriesOf(bytes).filter(({ name }) => TAKEN.test(name) && !/(?:^|\/)(?:\.|__MACOSX\/)/.test(name)).slice(0, 50);
    if (!entries.length || entries.reduce((all, { size }) => all + size, 0) > MOST_BYTES || entries.some(({ size }) => size > MAX_FILE_BYTES)) return { is: "none" };
    return { is: "files", files: entries.map((entry) => ({ name: entry.name.replace(/^.*[\\/]/, ""), bytes: unpacked(bytes, entry, password) })) };
  } catch (e) {
    return e instanceof ZipError && e.why === "password" ? { is: "locked", wrong: password !== undefined } : { is: "none" };
  }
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

/** Unpacks "deflate" (RFC 1951) into exactly `size` bytes. */
export function inflate(data: Uint8Array, size: number): Uint8Array {
  const out = new Uint8Array(size);
  let at = 0, held = 0, left = 0, n = 0;
  const bits = (need: number): number => {
    while (left < need) {
      if (at >= data.length) throw bad();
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
    throw bad();
  };
  for (let last = 0; !last; ) {
    last = bits(1);
    const kind = bits(2);
    if (kind === 0) {
      held = left = 0;
      const run = u16(data, at);
      if (at + 4 + run > data.length || n + run > size) throw bad();
      out.set(data.subarray(at + 4, at + 4 + run), n);
      at += 4 + run;
      n += run;
      continue;
    }
    if (kind === 3) throw bad();
    let codes: readonly [Codes, Codes] = FIXED;
    if (kind === 2) {
      const words = bits(5) + 257, spans = bits(5) + 1, given = bits(4) + 4, lengths = new Uint8Array(19);
      for (let i = 0; i < given; i++) lengths[ORDER[i]!] = bits(3);
      const by = codesOf(lengths), all = new Uint8Array(words + spans);
      for (let i = 0; i < all.length; ) {
        const code = next(by);
        if (code < 16) { all[i++] = code; continue; }
        const same = code === 16 ? all[i - 1] ?? 0 : 0, run = code === 16 ? 3 + bits(2) : code === 17 ? 3 + bits(3) : 11 + bits(7);
        if (i + run > all.length) throw bad();
        all.fill(same, i, (i += run));
      }
      codes = [codesOf(all.subarray(0, words)), codesOf(all.subarray(words))];
    }
    for (;;) {
      const word = next(codes[0]);
      if (word === 256) break;
      if (word < 256) {
        if (n >= size) throw bad();
        out[n++] = word;
        continue;
      }
      const run = LENGTH[word - 257]! + bits(LENGTH_BITS[word - 257]!), span = next(codes[1]), back = DISTANCE[span]! + bits(span < 2 ? 0 : (span >> 1) - 1);
      if (!(run >= 3) || !(back <= n) || n + run > size) throw bad();
      for (let i = 0; i < run; i++, n++) out[n] = out[n - back]!;
    }
  }
  if (n !== size) throw bad();
  return out;
}
