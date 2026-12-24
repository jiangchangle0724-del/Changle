/**
 * Reads what is written on a picture, on the device: finds each line of text, then reads it (Steve, 24 December 2026).
 * Two small networks of PaddleOCR's (PP-OCRv4 mobile, Apache-2.0) do the looking; what runs them is handed in (`Run`),
 * so that all of this is the same in the page's worker (web/app/ocr.ts) and in the tests. No picture, and nothing read
 * from one, goes anywhere.
 */
import type { Piece } from "../core/shots";

/** A picture's pixels, four bytes each, as a canvas gives them. */
export type Picture = { data: Uint8ClampedArray | Uint8Array; width: number; height: number };
type Box = { x: number; y: number; x1: number; y1: number };
/** Runs one of the two networks on what is given (dims: 1, 3, height, width). */
export type Run = (network: "find" | "read", input: Float32Array, dims: readonly [number, number, number, number]) => Promise<{ data: Float32Array; dims: readonly number[] }>;

/** The picture is looked over this wide (in dots): text of a phone's smallest size is still ten dots high. */
const LOOK = 640;
/** A line is read this high, and no wider than this. */
const HIGH = 48, WIDEST = 1600;
/** How sure the first network has to be of a dot, and of a whole line; and how far a line reaches past its middle, which is what it finds. */
const DOT = 0.3, LINE = 0.5, REACH = 1.6;
/** Tall pictures (a list sent on as one long picture) are looked at in pieces this many widths high, one a little over the next. */
const TALL = 2.4, OVER = 0.12;

/** Part of a picture as a network takes it: `w` by `h` dots, each the mean of what it covers, blue first, set about `mean` and by `dev`. Past `w` there is nothing. */
export function taken({ data, width, height }: Picture, box: Box, w: number, h: number, mean: readonly number[], dev: readonly number[], wide = w): Float32Array<ArrayBuffer> {
  const out = new Float32Array(3 * h * wide), sx = (box.x1 - box.x) / w, sy = (box.y1 - box.y) / h, nx = Math.max(1, Math.round(sx)), ny = Math.max(1, Math.round(sy)), n = nx * ny * 255;
  // (where each sample falls between two dots, worked out once for a column and once for a row)
  const col = new Int32Array(w * nx), colBy = new Float32Array(w * nx);
  for (let i = 0; i < w * nx; i++) {
    const at = Math.min(width - 1, Math.max(0, box.x + ((i + 0.5) / nx) * sx - 0.5));
    col[i] = Math.min(width - 2, Math.floor(at)) * 4;
    colBy[i] = at - col[i]! / 4;
  }
  for (let y = 0; y < h; y++) {
    for (let j = 0; j < ny; j++) {
      const at = Math.min(height - 1, Math.max(0, box.y + (y + (j + 0.5) / ny) * sy - 0.5)), row = Math.min(height - 2, Math.floor(at)), by = at - row, top = row * width * 4, under = top + width * 4;
      for (let x = 0, i = 0; x < w; x++) {
        let r = 0, g = 0, b = 0;
        for (const end = i + nx; i < end; i++) {
          const p = top + col[i]!, q = under + col[i]!, a = colBy[i]!;
          const lt = (1 - a) * (1 - by), rt = a * (1 - by), lb = (1 - a) * by, rb = a * by;
          r += data[p]! * lt + data[p + 4]! * rt + data[q]! * lb + data[q + 4]! * rb;
          g += data[p + 1]! * lt + data[p + 5]! * rt + data[q + 1]! * lb + data[q + 5]! * rb;
          b += data[p + 2]! * lt + data[p + 6]! * rt + data[q + 2]! * lb + data[q + 6]! * rb;
        }
        const k = y * wide + x;
        out[k]! += b; out[k + h * wide]! += g; out[k + 2 * h * wide]! += r;
      }
    }
    for (let c = 0; c < 3; c++) for (let x = 0, k = (c * h + y) * wide; x < w; x++, k++) out[k] = (out[k]! / n - mean[c]!) / dev[c]!;
  }
  return out;
}

/** The lines on a map of how likely each dot is text: each part that hangs together, grown from its middle to the whole line. */
export function linesOn(map: Float32Array, w: number, h: number): Box[] {
  const seen = new Uint8Array(w * h), next = new Int32Array(w * h), boxes: Box[] = [];
  for (let i = 0; i < w * h; i++) {
    if (seen[i] || map[i]! < DOT) continue;
    let n = 0, top = 1, x0 = w, x1 = 0, y0 = h, y1 = 0, sum = 0;
    next[0] = i;
    seen[i] = 1;
    const go = (k: number): void => { if (!seen[k] && map[k]! >= DOT) (seen[k] = 1, next[top++] = k); };
    while (top) {
      const k = next[--top]!, x = k % w, y = (k - x) / w;
      n++;
      sum += map[k]!;
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
      if (x > 0) go(k - 1);
      if (x < w - 1) go(k + 1);
      if (y > 0) go(k - w);
      if (y < h - 1) go(k + w);
    }
    const wide = x1 - x0 + 1, high = y1 - y0 + 1, by = (wide * high * REACH) / (2 * (wide + high));
    if (n >= 12 && high >= 3 && sum / n >= LINE) boxes.push({ x: x0 - by, y: y0 - by, x1: x1 + 1 + by, y1: y1 + 1 + by });
  }
  return boxes;
}

const LATIN = /[\p{Script=Latin}\d&'’.,)]/u, OPENS = /[\p{Script=Latin}\d&(]/u;
/**
 * The characters the second network saw along a line (each column says which, or none; one that goes on is said once), with
 * the spaces it leaves out between English words put back where the line has room for one. `ink`: which columns of the
 * line have anything on them.
 */
export function wordsOf(map: Float32Array, steps: number, kinds: number, characters: readonly string[], wide: number, ink: Uint8Array): { text: string; sure: number } {
  let text = "", last = 0, sum = 0, n = 0, at = 0;
  for (let step = 0; step < steps; step++) {
    let best = 0, by = 0;
    for (let k = 0, p = step * kinds; k < kinds; k++, p++) if (map[p]! > by) (by = map[p]!, best = k);
    if (best !== 0 && best !== last) {
      const said = characters[best] ?? "", here = ((step + 0.5) * wide) / steps, before = text.at(-1);
      if (before && LATIN.test(before) && OPENS.test(said)) {
        let run = 0, most = 0;
        for (let x = Math.floor(at); x < here && x < ink.length; x++) (run = ink[x] ? 0 : run + 1), (most = Math.max(most, run));
        if (most >= (/\d/.test(before + said) ? 14 : 12)) text += " ";
      }
      text += said;
      sum += by;
      n++;
      at = here;
    }
    last = best;
  }
  return { text: text.trim(), sure: n ? sum / n : 0 };
}

/** Which columns of a line as `taken` have anything on them: what differs from the colour most of it is. */
function inkOf(line: Float32Array, w: number, h: number, wide: number): Uint8Array {
  const count = new Int32Array(33), green = h * wide, bucket = (v: number): number => Math.min(32, Math.max(0, Math.round((v + 1) * 16)));
  for (let y = 0; y < h; y += 2) for (let x = 0; x < w; x += 2) count[bucket(line[green + y * wide + x]!)]!++;
  const ground = count.indexOf(Math.max(...count)) / 16 - 1, ink = new Uint8Array(w);
  for (let x = 0; x < w; x++) for (let y = 5; y < h - 5 && !ink[x]; y++) if (Math.abs(line[green + y * wide + x]! - ground) > 0.3) ink[x] = 1;
  return ink;
}

/**
 * Everything written on a picture, from the top down, where it stands in widths of the picture. `characters`: what the
 * second network's answers stand for (the first is none). `went`: how far along it is, from 0 to 1.
 */
export async function readPicture(picture: Picture, run: Run, characters: readonly string[], went: (part: number) => void = () => undefined): Promise<{ pieces: Piece[]; height: number }> {
  const { width, height } = picture, boxes: Box[] = [], tall = Math.round(width * TALL), over = Math.round(width * OVER);
  const starts = height <= tall * 1.25 ? [0] : Array.from({ length: Math.ceil((height - over) / (tall - over)) }, (_, i) => i * (tall - over));
  for (const [i, start] of starts.entries()) {
    const end = starts.length === 1 ? height : Math.min(height, start + tall), w = Math.max(32, Math.round(Math.min(LOOK, width) / 32) * 32), h = Math.max(32, Math.round(((end - start) * w) / width / 32) * 32);
    const { data } = await run("find", taken(picture, { x: 0, y: start, x1: width, y1: end }, w, h, [0.485, 0.456, 0.406], [0.229, 0.224, 0.225]), [1, 3, h, w]);
    const sx = width / w, sy = (end - start) / h;
    for (const b of linesOn(data, w, h)) {
      const box = { x: Math.max(0, b.x * sx), y: Math.max(0, start + b.y * sy), x1: Math.min(width, b.x1 * sx), y1: Math.min(height, start + b.y1 * sy) }, mid = (box.y + box.y1) / 2;
      // (a line where two parts meet is taken from the one that has it whole)
      if (starts.length > 1 && ((i > 0 && mid < start + over / 2) || (end < height && mid >= end - over / 2))) continue;
      boxes.push(box);
    }
    went((0.35 * (i + 1)) / starts.length);
  }
  boxes.sort((a, b) => a.y - b.y || a.x - b.x);
  const pieces: Piece[] = [];
  for (const [i, box] of boxes.entries()) {
    const w = Math.max(16, Math.min(WIDEST, Math.round((HIGH * (box.x1 - box.x)) / (box.y1 - box.y)))), wide = Math.max(HIGH, Math.ceil(w / 8) * 8);
    const line = taken(picture, box, w, HIGH, [0.5, 0.5, 0.5], [0.5, 0.5, 0.5], wide);
    const { data, dims } = await run("read", line, [1, 3, HIGH, wide]);
    const { text, sure } = wordsOf(data, dims[1]!, dims[2]!, characters, wide, inkOf(line, w, HIGH, wide));
    if (text) pieces.push({ x: box.x / width, y: box.y / width, x1: box.x1 / width, y1: box.y1 / width, text, sure });
    went(0.35 + (0.65 * (i + 1)) / boxes.length);
  }
  return { pieces, height: height / width };
}
