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
/** Tall pictures are read in parts this many widths high, each this much over the next: a phone's own screen is one. */
const TALL = 2.4, OVER = 0.16;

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

/**
 * Lines that begin at one place, as a list's do: one that seems to begin a little after the others is taken from there,
 * since what is missing is a thin first character ("一碗…") the first network passed over.
 */
export function squared(boxes: Box[], width: number): void {
  const near = width * 0.006;
  for (const b of boxes) {
    const before = boxes.filter((o) => o !== b && b.x - o.x > width * 0.01 && b.x - o.x < width * 0.07);
    const left = before.find((o) => before.filter((p) => Math.abs(p.x - o.x) <= near).length >= 3);
    if (left) b.x = left.x;
  }
}

const LATIN = /[\p{Script=Latin}\d&'’.,)]/u, OPENS = /[\p{Script=Latin}\d&(]/u;
/**
 * The characters the second network saw along a line (each column says which, or none; one that goes on is said once), with
 * the spaces it leaves out between English words put back where the line has room for one. `ink`: which columns of the
 * line have anything on them. `sure`: how sure it was of its characters together; `low`: of the digit it was least sure of.
 */
export function wordsOf(map: Float32Array, steps: number, kinds: number, characters: readonly string[], wide: number, ink: Uint8Array): { text: string; sure: number; low: number } {
  let text = "", last = 0, sum = 0, n = 0, at = 0, low = 1;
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
      if (/\d/.test(said)) low = Math.min(low, by);
      n++;
      at = here;
    }
    last = best;
  }
  return { text: text.trim(), sure: n ? sum / n : 0, low };
}

/** Which columns of a line as `taken` have anything on them: what differs from the colour most of it is. */
function inkOf(line: Float32Array, w: number, h: number, wide: number): Uint8Array {
  const count = new Int32Array(33), green = h * wide, bucket = (v: number): number => Math.min(32, Math.max(0, Math.round((v + 1) * 16)));
  for (let y = 0; y < h; y += 2) for (let x = 0; x < w; x += 2) count[bucket(line[green + y * wide + x]!)]!++;
  const ground = count.indexOf(Math.max(...count)) / 16 - 1, ink = new Uint8Array(w);
  for (let x = 0; x < w; x++) for (let y = 5; y < h - 5 && !ink[x]; y++) if (Math.abs(line[green + y * wide + x]! - ground) > 0.3) ink[x] = 1;
  return ink;
}

/** A line with a gap in it as wide as this (of its height) is two: a name that runs up to its amount is found as one with it. */
const GAP = Math.round(HIGH * 0.42);
/** The parts of a line, from their first column with something on it to their last. */
export function partsOf(ink: Uint8Array): [number, number][] {
  const parts: [number, number][] = [];
  for (let x = 0; x < ink.length; x++) {
    if (!ink[x]) continue;
    const last = parts.at(-1);
    if (last && x - last[1] <= GAP) last[1] = x;
    else parts.push([x, x]);
  }
  // (a speck is no part)
  return parts.filter(([from, to]) => to - from >= 3);
}

/** Less sure than this of a digit, a line is looked at again. */
const DOUBT = 0.9;
/** A box with so many dots more on every side of it, or fewer. */
const grown = (box: Box, by: number, { width, height }: Picture): Box => ({ x: Math.max(0, box.x - by), y: Math.max(0, box.y - by), x1: Math.min(width, box.x1 + by), y1: Math.min(height, box.y1 + by) });

/** A long picture (a list sent on as one) in parts, each a little over the next: from which row to which, and the rows whose lines it is the one to read. */
export function slicesOf(width: number, height: number): { from: number; to: number; keep: [number, number] }[] {
  const tall = Math.round(width * TALL), over = Math.round(width * OVER);
  if (height <= tall * 1.25) return [{ from: 0, to: height, keep: [0, height] }];
  const slices: { from: number; to: number; keep: [number, number] }[] = [];
  for (let from = 0; ; from += tall - over) {
    const to = Math.min(height, from + tall), last = to === height;
    slices.push({ from, to, keep: [from ? from + over / 2 : 0, last ? height : to - over / 2] });
    if (last) return slices;
  }
}

/**
 * Everything written on a picture, or on a part of one, from the top down, where it stands in widths of the picture.
 * `characters`: what the second network's answers stand for (the first is none). `keep`: only the lines whose middle is
 * between these rows. `went`: how far along it is, from 0 to 1, and what was just read.
 */
export async function readPicture(picture: Picture, run: Run, characters: readonly string[], { keep = [0, picture.height], went = () => undefined }: { keep?: readonly [number, number]; went?: (part: number, piece?: Piece) => void } = {}): Promise<Piece[]> {
  const { width, height } = picture, w = Math.max(32, Math.round(Math.min(LOOK, width) / 32) * 32), h = Math.max(32, Math.round((height * w) / width / 32) * 32);
  const { data: map } = await run("find", taken(picture, { x: 0, y: 0, x1: width, y1: height }, w, h, [0.485, 0.456, 0.406], [0.229, 0.224, 0.225]), [1, 3, h, w]);
  const sx = width / w, sy = height / h;
  const boxes = linesOn(map, w, h).map((b) => ({ x: Math.max(0, b.x * sx), y: Math.max(0, b.y * sy), x1: Math.min(width, b.x1 * sx), y1: Math.min(height, b.y1 * sy) }))
    .filter((b) => (b.y + b.y1) / 2 >= keep[0] && (b.y + b.y1) / 2 < keep[1]).sort((a, b) => a.y - b.y || a.x - b.x);
  squared(boxes, width);
  went(0.35);
  const pieces: Piece[] = [];
  /** One line as the second network takes it: dots of its height, and which of its columns have anything on them. */
  const lineOf = (box: Box) => {
    const w = Math.max(16, Math.min(WIDEST, Math.round((HIGH * (box.x1 - box.x)) / (box.y1 - box.y)))), wide = Math.max(HIGH, Math.ceil(w / 8) * 8);
    const dots = taken(picture, box, w, HIGH, [0.5, 0.5, 0.5], [0.5, 0.5, 0.5], wide);
    return { box, w, wide, dots, ink: inkOf(dots, w, HIGH, wide) };
  };
  const said = async (one: ReturnType<typeof lineOf>) => {
    const { data, dims } = await run("read", one.dots, [1, 3, HIGH, one.wide]);
    return wordsOf(data, dims[1]!, dims[2]!, characters, one.wide, one.ink);
  };
  for (const [i, whole] of boxes.entries()) {
    const had = pieces.length;
    // (only a line that runs across: in a short one, the space before a time can be as wide)
    const line = lineOf(whole), parts = whole.x1 - whole.x > width * 0.6 ? partsOf(line.ink) : [], by = (whole.x1 - whole.x) / line.w;
    for (const one of parts.length > 1 ? parts.map(([from, to]) => lineOf({ ...whole, x: Math.max(whole.x, whole.x + (from - 5) * by), x1: Math.min(whole.x1, whole.x + (to + 5) * by) })) : [line]) {
      let { text, sure, low } = await said(one);
      if (low < DOUBT) {
        // (a 1 can pass for a 7: a line with such a digit is looked at twice more, a little closer and from a little further, and is what two of the three say)
        const looks = [text];
        for (const by of [-0.05, 0.08]) looks.push((await said(lineOf(grown(one.box, by * (one.box.y1 - one.box.y), picture)))).text);
        const agreed = looks.find((look, i) => looks.indexOf(look) !== i);
        if (agreed) text = agreed;
        else sure = low;
      }
      if (text) pieces.push({ x: one.box.x / width, y: one.box.y / width, x1: one.box.x1 / width, y1: one.box.y1 / width, text, sure });
    }
    went(0.35 + (0.65 * (i + 1)) / boxes.length, pieces[had]);
  }
  return pieces;
}
