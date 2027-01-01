/**
 * A PDF made up for a test: pages of text placed where the test says. Every statement a test reads
 * is written this way (SEC-12, IMP-9): no bank's real statement is in the repository.
 */
import { createHash } from "node:crypto";

export type MadeRun = { text: string; x: number; y: number; size?: number; /** degrees it is turned to the left: 90 reads up the page */ turn?: number };
export type MadePage = { width?: number; height?: number; runs: MadeRun[]; /** quarter turns, in degrees, the file says to show the page at */ rotate?: number; /** what the page draws before its runs, in PDF's own operators */ draws?: string; /** a picture `draws` can put on the page as /X1: what its dictionary says of it, and its bytes */ picture?: { says: string; bytes: Uint8Array } };

const bytesOf = (text: string): Uint8Array => Uint8Array.from(text, (c) => c.charCodeAt(0) & 0xff);

/** The text matrix that turns a run: its first four numbers. */
const turned = (degrees = 0): string => {
  const [cos, sin] = [Math.cos((degrees * Math.PI) / 180), Math.sin((degrees * Math.PI) / 180)].map((n) => Math.round(n * 1e4) / 1e4);
  return `${cos} ${sin} ${-sin! || 0} ${cos}`;
};

const md5 = (...parts: Uint8Array[]): Uint8Array => { const hash = createHash("md5"); for (const part of parts) hash.update(part); return new Uint8Array(hash.digest()); };
function rc4(key: Uint8Array, data: Uint8Array): Uint8Array {
  const s = Uint8Array.from({ length: 256 }, (_, i) => i);
  for (let i = 0, j = 0; i < 256; i++) { j = (j + s[i]! + key[i % key.length]!) & 255; [s[i], s[j]] = [s[j]!, s[i]!]; }
  let i = 0, j = 0;
  return data.map((byte) => { i = (i + 1) & 255; j = (j + s[i]!) & 255; [s[i], s[j]] = [s[j]!, s[i]!]; return byte ^ s[(s[i]! + s[j]!) & 255]!; });
}
/** The lock of a PDF that asks for a password before it opens (the standard one, 128 bits): its dictionary, and what a stream of object `n` becomes. */
function lockOf(password: string): { dictionary: string; id: string; seal: (n: number, stream: string) => string } {
  const hex = (bytes: Uint8Array): string => `<${Buffer.from(bytes).toString("hex")}>`, id = md5(bytesOf("an invented statement")), rights = Uint8Array.of(0xfc, 0xff, 0xff, 0xff);
  const pad = Uint8Array.from(Buffer.from("28bf4e5e4e758a4164004e56fffa01082e2e00b6d0683e802f0ca9fe6453697a", "hex")), padded = Uint8Array.of(...bytesOf(password), ...pad).slice(0, 32);
  const often = (hash: Uint8Array): Uint8Array => { for (let i = 0; i < 50; i++) hash = md5(hash); return hash; }, rounds = (key: Uint8Array, data: Uint8Array): Uint8Array => { for (let i = 0; i < 20; i++) data = rc4(key.map((byte) => byte ^ i), data); return data; };
  const owner = rounds(often(md5(padded)), padded), key = often(md5(padded, owner, rights, id)), user = Uint8Array.of(...rounds(key, md5(pad, id)), ...new Uint8Array(16));
  return {
    id: hex(id), dictionary: `<< /Filter /Standard /V 2 /R 3 /Length 128 /P -4 /O ${hex(owner)} /U ${hex(user)} >>`,
    seal: (n, stream) => String.fromCharCode(...rc4(md5(key, Uint8Array.of(n & 255, (n >> 8) & 255, (n >> 16) & 255, 0, 0)), bytesOf(stream))),
  };
}

/** The file's bytes. Text is set in Helvetica; `x` is from the left and `y` from the top, in points. Letters past Latin-1 are not supported here. With a `password`, it is locked with it. */
export function makePdf(pages: readonly MadePage[], password?: string): Uint8Array {
  const lock = password === undefined ? null : lockOf(password);
  const objects: string[] = [];
  const kids = pages.map((_, i) => `${4 + 2 * i} 0 R`).join(" ");
  objects[1] = "<< /Type /Catalog /Pages 2 0 R >>";
  objects[2] = `<< /Type /Pages /Kids [${kids}] /Count ${pages.length} >>`;
  objects[3] = "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>";
  pages.forEach((page, i) => {
    const [w, h] = [page.width ?? 612, page.height ?? 792];
    const plain = (page.draws ? `${page.draws}\n` : "") + page.runs.map((run) => `BT /F1 ${run.size ?? 9} Tf ${turned(run.turn)} ${run.x} ${h - run.y} Tm (${run.text.replace(/[\\()]/g, "\\$&")}) Tj ET`).join("\n");
    const stream = lock ? lock.seal(5 + 2 * i, plain) : plain;
    objects[4 + 2 * i] = `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${w} ${h}]${page.rotate ? ` /Rotate ${page.rotate}` : ""} /Resources << /Font << /F1 3 0 R >>${page.picture ? ` /XObject << /X1 ${4 + 2 * pages.length + i} 0 R >>` : ""} >> /Contents ${5 + 2 * i} 0 R >>`;
    objects[5 + 2 * i] = `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`;
  });
  // (every page's place is kept, so that each is where it says)
  if (pages.some((page) => page.picture)) pages.forEach(({ picture }, i) => {
    const data = picture ? String.fromCharCode(...picture.bytes) : "";
    objects[4 + 2 * pages.length + i] = picture ? `<< /Type /XObject /Subtype /Image ${picture.says} /Length ${data.length} >>\nstream\n${data}\nendstream` : "null";
  });
  if (lock) objects.push(lock.dictionary);
  let file = "%PDF-1.4\n";
  const offsets: number[] = [];
  for (let n = 1; n < objects.length; n++) {
    offsets[n] = file.length;
    file += `${n} 0 obj\n${objects[n]}\nendobj\n`;
  }
  const xref = file.length;
  file += `xref\n0 ${objects.length}\n0000000000 65535 f \n${offsets.slice(1).map((o) => `${String(o).padStart(10, "0")} 00000 n \n`).join("")}`;
  file += `trailer\n<< /Size ${objects.length} /Root 1 0 R${lock ? ` /Encrypt ${objects.length - 1} 0 R /ID [${lock.id} ${lock.id}]` : ""} >>\nstartxref\n${xref}\n%%EOF\n`;
  return bytesOf(file);
}
