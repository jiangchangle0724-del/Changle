/** Files the readers are given in tests: an Excel workbook, a zip (locked or not), a text in GB 18030. All made here, none of anyone's. */
import { createCipheriv, createHmac, pbkdf2Sync } from "node:crypto";
import { crc32, deflateRawSync } from "node:zlib";

const bytesOf = (from: string | Uint8Array): Uint8Array => (typeof from === "string" ? new TextEncoder().encode(from) : from);

/** Locked the old way (ZipCrypto): 12 bytes first, the last of them the CRC's top byte. */
function oldLock(data: Uint8Array, password: string, crc: number): Buffer {
  const one = (before: number, byte: number): number => { let c = (before ^ byte) & 255; for (let i = 0; i < 8; i++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return (c ^ (before >>> 8)) >>> 0; };
  const keys: [number, number, number] = [0x12345678, 0x23456789, 0x34567890];
  const turn = (byte: number): void => { keys[0] = one(keys[0], byte); keys[1] = Number((BigInt(keys[1] + (keys[0] & 255)) * 134775813n + 1n) & 0xffffffffn); keys[2] = one(keys[2], keys[1] >>> 24); };
  for (const byte of bytesOf(password)) turn(byte);
  return Buffer.from([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, crc >>> 24, ...data].map((byte) => { const t = (keys[2] | 2) & 0xffff, out = byte ^ (((t * (t ^ 1)) >>> 8) & 255); turn(byte); return out; }));
}
/** Locked with AES as WinZip does it. */
function aesLock(data: Uint8Array, password: string, bits: 128 | 192 | 256): Buffer {
  const length = bits / 8, salt = Buffer.from(Array.from({ length: length / 2 }, (_, i) => i * 7 + 3)), keys = pbkdf2Sync(password, salt, 1000, length * 2 + 2, "sha1");
  const counts = Buffer.alloc(Math.ceil(data.length / 16) * 16);
  for (let n = 1; (n - 1) * 16 < data.length; n++) counts.writeUInt32LE(n, (n - 1) * 16);
  const stream = createCipheriv(`aes-${bits}-ecb`, keys.subarray(0, length), null).setAutoPadding(false).update(counts), inside = Buffer.from(data.map((byte, i) => byte ^ stream[i]!));
  return Buffer.concat([salt, keys.subarray(length * 2), inside, createHmac("sha1", keys.subarray(length, length * 2)).update(inside).digest().subarray(0, 10)]);
}

export type Packed = { name: string; from: string | Uint8Array; stored?: boolean; level?: number; size?: number; /** its password, and AES's bits where it is not the old way */ lock?: { password: string; bits?: 128 | 192 | 256 } };
/** A zip of these files. `size` is what the zip says one is unpacked, when it is not to be true. */
export function zipOf(files: readonly Packed[]): Uint8Array {
  const parts: Buffer[] = [], list: Buffer[] = [];
  let at = 0;
  for (const { name, from, stored, lock, level, size } of files) {
    const plain = bytesOf(from), packed = stored ? Buffer.from(plain) : deflateRawSync(plain, { level: level ?? 6 }), crc = crc32(plain), called = Buffer.from(name), method = stored ? 0 : 8;
    const data = !lock ? packed : lock.bits ? aesLock(packed, lock.password, lock.bits) : oldLock(packed, lock.password, crc);
    const more = lock?.bits ? Buffer.from([0x01, 0x99, 7, 0, 2, 0, 0x41, 0x45, lock.bits / 64 - 1, method, 0]) : Buffer.alloc(0);
    const head = Buffer.alloc(26);
    head.writeUInt16LE(20, 0);
    head.writeUInt16LE(lock ? 1 : 0, 2);
    head.writeUInt16LE(lock?.bits ? 99 : method, 4);
    // (AES keeps no CRC: the ten bytes at the end say it is whole)
    head.writeUInt32LE(lock?.bits ? 0 : crc, 10);
    head.writeUInt32LE(data.length, 14);
    head.writeUInt32LE(size ?? plain.length, 18);
    head.writeUInt16LE(called.length, 22);
    head.writeUInt16LE(more.length, 24);
    const local = Buffer.concat([Buffer.from("PK\x03\x04", "latin1"), head, called, more, data]);
    const tail = Buffer.alloc(14);
    tail.writeUInt32LE(at, 10);
    list.push(Buffer.concat([Buffer.from("PK\x01\x02\x14\x00", "latin1"), head, tail, called, more]));
    parts.push(local);
    at += local.length;
  }
  const end = Buffer.alloc(22), all = Buffer.concat(list);
  end.write("PK\x05\x06", 0, "latin1");
  end.writeUInt16LE(files.length, 8);
  end.writeUInt16LE(files.length, 10);
  end.writeUInt32LE(all.length, 12);
  end.writeUInt32LE(at, 16);
  return new Uint8Array(Buffer.concat([...parts, all, end]));
}

/** A cell: words, a number, or a day and time kept as Excel keeps them (a number with a style that says so). */
export type Cell = string | number | { days: number; style?: number } | null;
const xml = (text: string): string => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
export const column = (n: number): string => (n >= 26 ? column(Math.floor(n / 26) - 1) : "") + String.fromCharCode(65 + (n % 26));
/** Excel's number for a day (and a time). */
export const excelDay = (iso: string): number => Date.parse(`${iso.replace(" ", "T")}${iso.length > 10 ? "Z" : "T00:00:00Z"}`) / 86_400_000 + 25_569;
/** The styles a cell can have here: 1 is a day (14), 2 a day and a time (22), 3 "yyyy-mm-dd hh:mm:ss", 4 money, 5 a time. */
const STYLES = `<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="2"><numFmt numFmtId="164" formatCode="yyyy\\-mm\\-dd\\ hh:mm:ss"/><numFmt numFmtId="165" formatCode="&quot;¥&quot;#,##0.00;[Red]\\-#,##0.00"/></numFmts><cellStyleXfs count="1"><xf numFmtId="22"/></cellStyleXfs><cellXfs count="6"><xf numFmtId="0"/><xf numFmtId="14" applyNumberFormat="1"/><xf numFmtId="22"/><xf numFmtId="164"><alignment horizontal="left"/></xf><xf numFmtId="165"/><xf numFmtId="21"/></cellXfs></styleSheet>`;

/** A workbook of these sheets, the way Excel writes one. The first is named in the workbook and kept in a file of any number. */
export function workbook(sheets: readonly (readonly Cell[])[][], { inline = false, from1904 = false, prefix = "", first = 1 }: { inline?: boolean; from1904?: boolean; prefix?: string; first?: number } = {}): Uint8Array {
  const strings: string[] = [], p = prefix ? `${prefix}:` : "";
  const one = (rows: readonly (readonly Cell[])[]): string => `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<${p}worksheet xmlns${prefix ? `:${prefix}` : ""}="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><${p}sheetData>${rows.map((row, r) => `<${p}row r="${r + 1}" spans="1:9">${row.map((cell, c) => {
    const at = `r="${column(c)}${r + 1}"`;
    if (cell === null || cell === "") return cell === null ? "" : `<${p}c ${at} s="1"/>`;
    if (typeof cell === "number") return `<${p}c ${at} s="4"><${p}v>${cell}</${p}v></${p}c>`;
    if (typeof cell === "object") return `<${p}c ${at} s="${cell.style ?? 3}"><${p}v>${cell.days}</${p}v></${p}c>`;
    if (inline) return `<${p}c ${at} t="inlineStr"><${p}is><${p}t xml:space="preserve">${xml(cell)}</${p}t></${p}is></${p}c>`;
    let place = strings.indexOf(cell);
    if (place < 0) place = strings.push(cell) - 1;
    return `<${p}c ${at} t="s"><${p}v>${place}</${p}v></${p}c>`;
  }).join("")}</${p}row>`).join("")}</${p}sheetData></${p}worksheet>`;
  const files = sheets.map((rows, i) => ({ name: `xl/worksheets/sheet${i ? i + first + 10 : first}.xml`, from: one(rows) }));
  return zipOf([
    { name: "[Content_Types].xml", from: "<Types/>" },
    { name: "_rels/.rels", from: "<Relationships/>" },
    { name: "xl/workbook.xml", from: `<workbook xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><workbookPr${from1904 ? ' date1904="1"' : ""}/><sheets>${files.map((_, i) => `<sheet name="S${i}" sheetId="${i + 1}" r:id="rId${i + 7}"/>`).join("")}</sheets></workbook>` },
    { name: "xl/_rels/workbook.xml.rels", from: `<Relationships>${[...files].reverse().map(({ name }) => `<Relationship Id="rId${files.findIndex((f) => f.name === name) + 7}" Type="…/worksheet" Target="${name.slice(3)}"/>`).join("")}</Relationships>` },
    { name: "xl/styles.xml", from: STYLES },
    ...[...files].reverse(),
    ...(strings.length ? [{ name: "xl/sharedStrings.xml", from: `<sst count="${strings.length}">${strings.map((s) => `<si><t xml:space="preserve">${xml(s)}</t></si>`).join("")}</sst>` }] : []),
  ]);
}

let chinese: Map<string, [number, number]> | null = null;
/** A text's bytes in GB 18030 (the two-byte part of it, which is GBK), as Chinese apps write their files. */
export function gbk(text: string): Uint8Array {
  if (!chinese) {
    chinese = new Map();
    const decoder = new TextDecoder("gb18030");
    for (let a = 0x81; a < 0xff; a++) for (let b = 0x40; b < 0xff; b++) {
      if (b === 0x7f) continue;
      const char = decoder.decode(new Uint8Array([a, b]));
      if ([...char].length === 1 && char !== "\ufffd" && !chinese.has(char)) chinese.set(char, [a, b]);
    }
  }
  return new Uint8Array([...text].flatMap((char) => {
    if (char < "\x80") return [char.charCodeAt(0)];
    const pair = chinese!.get(char);
    if (!pair) throw new Error(`no GBK for ${char}`);
    return pair;
  }));
}
