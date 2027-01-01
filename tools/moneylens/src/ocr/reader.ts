/**
 * Reads what is written on a picture, on the device: finds each line of text, then reads it (Steve, 24 December 2026).
 * Two small networks of PaddleOCR's (PP-OCRv4 mobile, Apache-2.0) do the looking; what runs them is handed in (`Run`),
 * so that all of this is the same in the page's worker (web/app/ocr.ts) and in the tests. No picture, and nothing read
 * from one, goes anywhere.
 */
import type { Piece } from "../core/shots";

/** A picture's pixels, four bytes each, as a canvas gives them. */
export type Picture = { data: Uint8ClampedArray | Uint8Array; width: number; height: number };
/** Where a line is. `lean`: how much it falls for every dot across, about its middle; its box is as high as the line itself. */
type Box = { x: number; y: number; x1: number; y1: number; lean?: number };
/** Runs one of the two networks on what is given (dims: 1, 3, height, width). */
export type Run = (network: "find" | "read", input: Float32Array, dims: readonly [number, number, number, number]) => Promise<{ data: Float32Array; dims: readonly number[] }>;

/**
 * The picture is looked over this wide (in dots): text of a phone's smallest size is still ten dots high. One that is less
 * high for its width (a sheet of paper, a computer's screen) has smaller text for its width: it is looked over as much
 * wider as comes to no more dots in all than a phone's screen does, `SCREEN` times 640 by 640.
 */
const LOOK = 640, SCREEN = 2.2;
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

/** The lines on a map of how likely each dot is text: each part that hangs together, grown from its middle to the whole line. One long enough to say comes with how far it leans. */
export function linesOn(map: Float32Array, w: number, h: number): Box[] {
  const seen = new Uint8Array(w * h), next = new Int32Array(w * h), boxes: Box[] = [];
  for (let i = 0; i < w * h; i++) {
    if (seen[i] || map[i]! < DOT) continue;
    let n = 0, top = 1, x0 = w, x1 = 0, y0 = h, y1 = 0, sum = 0, xs = 0, ys = 0, xx = 0, xy = 0;
    next[0] = i;
    seen[i] = 1;
    const go = (k: number): void => { if (!seen[k] && map[k]! >= DOT) (seen[k] = 1, next[top++] = k); };
    while (top) {
      const k = next[--top]!, x = k % w, y = (k - x) / w;
      const by = map[k]!;
      n++;
      sum += by;
      // (how sure it is of a dot says where between two of them the line runs)
      xs += x * by, ys += y * by, xx += x * x * by, xy += x * y * by;
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
      if (x > 0) go(k - 1);
      if (x < w - 1) go(k + 1);
      if (y > 0) go(k - w);
      if (y < h - 1) go(k + w);
    }
    const wide = x1 - x0 + 1, tall = y1 - y0 + 1;
    if (n < 12 || tall < 3 || sum / n < LINE) continue;
    // (a line that leans takes up more of the picture's height than it is high)
    const lean = wide >= Math.max(36, tall * 3) ? (sum * xy - xs * ys) / (sum * xx - xs * xs) : undefined, high = Math.max(3, tall - (lean === undefined || Math.abs(lean) < LEVEL ? 0 : Math.abs(lean) * wide));
    const by = (wide * high * REACH) / (2 * (wide + high)), middle = (y0 + y1 + 1) / 2;
    boxes.push({ x: x0 - by, y: middle - high / 2 - by, x1: x1 + 1 + by, y1: middle + high / 2 + by, ...(lean === undefined ? {} : { lean }) });
  }
  return boxes;
}

/**
 * How far the lines of a page fall for every dot across: `by` at its top, and so much `more` for every width further down.
 * `turn`: instead, that the picture lies on its side or stands on its head, and has to be turned so far clockwise first
 * (once on its feet it can still be on its head).
 */
export type Fall = { by: number; more: number; turn?: 90 | 180 };
/** A page that leans less than this is read as it stands: a fifth of a line, over its whole width. */
const LEVEL = 0.0025;
/**
 * How far a page leans. Its long lines say about how much, the longest best of all; what stands on one row across the page,
 * a day here and an amount there, then says just how much. None, where the lines do not agree: that is writing put on a
 * page at an angle. `lines`: in widths of the page.
 */
export function fallOf(lines: readonly Box[]): Fall {
  const long = lines.flatMap((b) => (b.lean === undefined ? [] : [{ lean: b.lean, by: (b.x1 - b.x) ** 2 }])).sort((a, b) => a.lean - b.lean), all = long.reduce((sum, { by }) => sum + by, 0), fall: Fall = { by: 0, more: 0 };
  let gone = 0;
  if (long.length < 4) return fall;
  const most = long.find(({ by }) => (gone += by) >= all / 2)!.lean, agreed = long.filter(({ lean }) => Math.abs(lean - most) < 0.025), said = agreed.reduce((sum, { by }) => sum + by, 0);
  fall.by = agreed.reduce((sum, { lean, by }) => sum + lean * by, 0) / said;
  if (said < all * 0.6 || Math.abs(fall.by) < LEVEL) return { by: 0, more: 0 };
  const high = lines.map((b) => b.y1 - b.y).sort((a, b) => a - b)[lines.length >> 1]!;
  for (let time = 0; time < 4; time++) {
    const level = lines.map((b) => { const x = (b.x + b.x1) / 2, y = (b.y + b.y1) / 2; return { x, y: y - (fall.by + fall.more * y) * (x - 0.5) }; }).sort((a, b) => a.y - b.y);
    // (what the rows still lean by, and how that changes down the page: the line through all of them that misses least)
    let rows = 0, uu = 0, ut = 0, tt = 0, uv = 0, tv = 0;
    for (let from = 0, to = 0; from < level.length; from = to) {
      while (to < level.length && level[to]!.y - level[from]!.y < high * 0.5) to++;
      const row = level.slice(from, to), x = row.reduce((sum, p) => sum + p.x, 0) / row.length, y = row.reduce((sum, p) => sum + p.y, 0) / row.length;
      if (Math.max(...row.map((p) => p.x)) - Math.min(...row.map((p) => p.x)) < 0.3) continue;
      rows++;
      for (const p of row) { const u = p.x - x, v = p.y - y; uu += u * u, ut += u * u * y, tt += u * u * y * y, uv += u * v, tv += u * v * y; }
    }
    if (!rows) break;
    const apart = uu * tt - ut * ut, both = rows >= 8 && apart > 1e-9;
    fall.by += both ? (uv * tt - tv * ut) / apart : uv / uu;
    if (both) fall.more += (uu * tv - ut * uv) / apart;
  }
  return fall;
}

/** What is in a box that leans, stood level: every column of it moved by how far the line has fallen there. */
function straight({ data, width, height }: Picture, box: Box): Picture {
  const w = Math.max(2, Math.ceil(box.x1 - box.x)), h = Math.max(2, Math.ceil(box.y1 - box.y)), out = new Uint8ClampedArray(w * h * 4);
  for (let x = 0; x < w; x++) {
    const sx = Math.min(width - 1, Math.max(0, Math.round(box.x + x))), down = box.y + (x - w / 2) * (box.lean ?? 0);
    for (let y = 0; y < h; y++) {
      const sy = Math.min(height - 1, Math.max(0, down + y)), top = Math.min(height - 2, sy | 0), b = sy - top, p = (top * width + sx) * 4, q = p + width * 4, o = (y * w + x) * 4;
      for (let c = 0; c < 3; c++) out[o + c] = data[p + c]! * (1 - b) + data[q + c]! * b;
      out[o + 3] = 255;
    }
  }
  return { data: out, width: w, height: h };
}

/**
 * Lines that begin at one place, as a list's do: one that seems to begin a little after the others is taken from there,
 * where something stands in between (`marked`): what is missing is a thin first character ("一碗…") the first network
 * passed over. (In a table of columns nothing does: the others are the column before's.)
 */
export function squared(boxes: Box[], width: number, marked: (box: Box, from: number) => boolean): void {
  const near = width * 0.006;
  for (const b of boxes) {
    const before = boxes.filter((o) => o !== b && b.x - o.x > width * 0.01 && b.x - o.x < width * 0.07);
    const left = before.find((o) => before.filter((p) => Math.abs(p.x - o.x) <= near).length >= 3);
    if (left && !boxes.some((o) => o !== b && o.x1 > left.x && o.x < b.x && Math.min(o.y1, b.y1) - Math.max(o.y, b.y) > (b.y1 - b.y) * 0.3) && marked(b, left.x)) b.x = left.x;
  }
}

/**
 * How much room is a word's, on one line: where what stands between its letters and what stands between its words part.
 * The letters of a narrow type stand close, and so do its words; in one as wide as a typewriter's a thin letter has more
 * about it than a word has there. Where nothing parts them there is one word, or none can be told: only a wide gap is one.
 */
function roomOf(rooms: number[]): number {
  rooms.sort((a, b) => a - b);
  let least = 12, most = 2;
  for (let i = 1; i < rooms.length; i++) {
    const [under, over] = [rooms[i - 1]!, rooms[i]!];
    if (over >= 6 && under < 12 && over - under > most) (most = over - under), (least = Math.min(12, Math.ceil((under + over) / 2)));
  }
  return least;
}

/**
 * A typewriter's type, as a till's and many a statement's is: each letter as far from the next, however thin it is, so that
 * a thin one has as much room about it as a word has elsewhere. How many letters' room each stands after the one before it;
 * nothing where they stand as in any other type. `gaps`: what is empty before each, from where to where; and after the last.
 */
function typedOf(gaps: readonly (readonly [number, number] | undefined)[]): number[] | undefined {
  const middles = gaps.slice(1).map((after, i) => { const before = gaps[i]; return before && after ? (before[1] + after[0]) / 2 : NaN; }), n = middles.length;
  if (n < 5 || middles.some(Number.isNaN)) return undefined;
  const apart = middles.slice(1).map((m, i) => m - middles[i]!), pitch = [...apart].sort((a, b) => a - b)[apart.length >> 1]!, steps = [0, ...apart.map((d) => Math.round(d / pitch))];
  if (steps.slice(1).some((step) => step < 1)) return undefined;
  // (where they would stand were it so, and how far they are from there)
  let at = 0;
  const cells = steps.map((step) => (at += step)), mean = (v: readonly number[]): number => v.reduce((a, b) => a + b, 0) / n, [x, y] = [mean(cells), mean(middles)];
  const by = cells.reduce((sum, c, i) => sum + (c - x) * (middles[i]! - y), 0) / cells.reduce((sum, c) => sum + (c - x) ** 2, 0), off = middles.map((m, i) => Math.abs(m - y - by * (cells[i]! - x)) / by);
  return Math.max(...off) < 0.26 && Math.sqrt(mean(off.map((o) => o * o))) < 0.095 ? steps : undefined;
}

const LATIN = /[\p{Script=Latin}\d&'’.,)]/u, OPENS = /[\p{Script=Latin}\d&(]/u, DASH = /^[-–—]$/;
/**
 * The characters the second network saw along a line (each column says which, or none; one that goes on is said once), with
 * the spaces it leaves out between English words put back where the line has room for one: a good deal more than between
 * the letters of its words, which a narrow type sets closer than a wide one. `ink`: which columns of the line have anything
 * on them. `sure`: how sure it was of its characters together; `low`: of the digit it was least sure of.
 */
export function wordsOf(map: Float32Array, steps: number, kinds: number, characters: readonly string[], wide: number, ink: Uint8Array): { text: string; sure: number; low: number } {
  const seen: { said: string; room: number; gap?: [number, number] }[] = [];
  let last = 0, sum = 0, at = 0, low = 1;
  for (let step = 0; step < steps; step++) {
    let best = 0, by = 0;
    for (let k = 0, p = step * kinds; k < kinds; k++, p++) if (map[p]! > by) (by = map[p]!, best = k);
    if (best !== 0 && best !== last) {
      const said = characters[best] ?? "", here = ((step + 0.5) * wide) / steps, before = seen.at(-1)?.said.at(-1);
      let run = 0, most = -1, gap: [number, number] | undefined;
      // (what is empty between the one before and this one, whatever they are)
      for (let x = Math.floor(at), end = Math.min(here, ink.length), from = -1; x <= end; x++) {
        if (x < end && !ink[x]) { if (from < 0) from = x; continue; }
        if (from >= 0 && (!gap || x - from > gap[1] - gap[0])) gap = [from, x];
        from = -1;
      }
      if (before && ((LATIN.test(before) && (OPENS.test(said) || said === "#" || DASH.test(said))) || (DASH.test(before) && OPENS.test(said)))) for (let x = Math.floor(at), end = Math.min(here, ink.length); x < end; x++) (run = ink[x] ? 0 : run + 1), (most = Math.max(most, run));
      seen.push({ said, room: most, ...(gap ? { gap } : {}) });
      sum += by;
      if (/\d/.test(said)) low = Math.min(low, by);
      at = here;
    }
    last = best;
  }
  // (within a number there is never a word's: a 1, or a point, has as much room about it in some types; nor about the strokes
  // of a day. A stroke or a "#" has a room of its own, which says nothing of the letters')
  const digit = (i: number): boolean => /\d/.test(seen[i]?.said ?? ""), within = (i: number): boolean => digit(i) && /[\d.,]$/.test(seen[i - 1]!.said), dash = (i: number): boolean => DASH.test(seen[i]?.said ?? "");
  const inDay = (i: number): boolean => (dash(i) && digit(i - 1) && digit(i + 1)) || (dash(i - 1) && digit(i - 2) && digit(i)), marked = (i: number): boolean => dash(i) || dash(i - 1) || seen[i]!.said === "#";
  const least = Math.max(roomOf(seen.flatMap(({ room }, i) => (room < 0 || within(i) || marked(i) ? [] : [room]))), seen.filter(({ said }) => said === " ").length > 1 ? 10 : 0);
  // (a typewriter's: a word's room is as wide as a letter's, and less is none)
  const letters: typeof seen = [];
  let open: [number, number] | undefined;
  for (const one of seen) {
    // (a space it saw is no letter: what is empty goes on over it)
    if (one.said === " ") { open ??= one.gap; continue; }
    letters.push(open && one.gap ? { ...one, gap: [open[0], one.gap[1]] } : one);
    open = undefined;
  }
  const typed = /\p{Script=Han}|[ぁ-ヿ]/u.test(letters.map(({ said }) => said).join("")) ? undefined : typedOf([[0, ink.indexOf(1)], ...letters.slice(1).map(({ gap }) => gap), [ink.lastIndexOf(1) + 1, ink.length]]);
  if (typed) return { text: letters.map(({ said }, i) => (typed[i]! > 1 ? ` ${said}` : said)).join(""), sure: seen.length ? sum / seen.length : 0, low };
  let text = "";
  for (const [i, { said, room }] of seen.entries()) {
    // (after a stroke only where there is one before it: "-45.10", "E-transfer")
    const apart = room >= 0 && !inDay(i) && room >= (within(i) ? 14 : least) && !(dash(i - 1) && !/ .$/u.test(text));
    text += apart ? ` ${said}` : said;
  }
  return { text: text.trim(), sure: seen.length ? sum / seen.length : 0, low };
}

/** Which columns of a line as `taken` have anything on them: what differs from the colour most of it is. The line a table is ruled with, which goes on under all of it, is nothing. */
function inkOf(line: Float32Array, w: number, h: number, wide: number): Uint8Array {
  const count = new Int32Array(33), green = h * wide, bucket = (v: number): number => Math.min(32, Math.max(0, Math.round((v + 1) * 16)));
  for (let y = 0; y < h; y += 2) for (let x = 0; x < w; x += 2) count[bucket(line[green + y * wide + x]!)]!++;
  const ground = count.indexOf(Math.max(...count)) / 16 - 1, ink = new Uint8Array(w), on = (x: number, y: number): boolean => Math.abs(line[green + y * wide + x]! - ground) > 0.3;
  const ruled = new Uint8Array(w * h);
  for (const [from, to] of [[5, h / 2], [h / 2, h - 5]] as const) {
    let at = -1, least = Infinity;
    for (let top = from; top + RULE <= to; top++) {
      let [across, dots] = [0, 0];
      for (let x = 0; x < w; x++) { let n = 0; for (let y = top; y < top + RULE; y++) if (on(x, y)) n++; if (n) across++; dots += n; }
      // (no line of text is without a gap all along; where the ruled line is near the tops of its letters, it is what has the least on it)
      if (across > w * 0.97 && dots < least) (at = top), (least = dots);
    }
    // (what goes on up or down from it is a letter's)
    if (at >= 0) for (let x = 0; x < w; x++) for (let y = at; y < at + RULE; y++) {
      if (!on(x, y)) continue;
      let [first, last] = [y, y];
      while (first > 0 && on(x, first - 1)) first--;
      while (last < h - 1 && on(x, last + 1)) last++;
      if (last - first <= RULE) for (let k = first; k <= last; k++) ruled[k * w + x] = 1;
      y = last;
    }
  }
  for (let x = 0; x < w; x++) for (let y = 5; y < h - 5 && !ink[x]; y++) if (!ruled[y * w + x] && on(x, y)) ink[x] = 1;
  return ink;
}
/** So many rows a ruled line can take, falling a little as it goes. */
const RULE = 4;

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

/** Less sure than this of a digit, a line is looked at again; or of all its characters, a long one. */
const DOUBT = 0.9, UNSURE = 0.92;
/** A line as `taken`, the other way up. */
function onHead<T extends { w: number; wide: number; dots: Float32Array<ArrayBuffer>; ink: Uint8Array }>(line: T): T {
  const { w, wide } = line, dots = new Float32Array(line.dots.length);
  for (let c = 0; c < 3; c++) for (let y = 0; y < HIGH; y++) for (let x = 0; x < w; x++) dots[(c * HIGH + HIGH - 1 - y) * wide + w - 1 - x] = line.dots[(c * HIGH + y) * wide + x]!;
  return { ...line, dots, ink: line.ink.slice().reverse() };
}

/** A box with so many dots more on every side of it, or fewer. */
const grown = (box: Box, by: number, { width, height }: Picture): Box => ({ ...box, x: Math.max(0, box.x - by), y: Math.max(0, box.y - by), x1: Math.min(width, box.x1 + by), y1: Math.min(height, box.y1 + by) });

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
 * between these rows. `went`: how far along it is, from 0 to 1, and what was just read. `leans`: told how far the page
 * leans, before any of it is read: each piece then stands where its middle is, as high as it is itself; or that it has
 * to be turned first, and then none of it is read.
 */
export async function readPicture(picture: Picture, run: Run, characters: readonly string[], { keep = [0, picture.height], went = () => undefined, leans = () => undefined }: { keep?: readonly [number, number]; went?: (part: number, piece?: Piece) => void; leans?: (fall: Fall) => void } = {}): Promise<Piece[]> {
  const { width, height } = picture, across = Math.min(width, 2 * LOOK, LOOK * Math.max(1, Math.sqrt((SCREEN * width) / height))), w = Math.max(32, Math.round(across / 32) * 32), h = Math.max(32, Math.round((height * w) / width / 32) * 32);
  const { data: map } = await run("find", taken(picture, { x: 0, y: 0, x1: width, y1: height }, w, h, [0.485, 0.456, 0.406], [0.229, 0.224, 0.225]), [1, 3, h, w]);
  const sx = width / w, sy = height / h;
  const boxes = linesOn(map, w, h).map((b): Box => ({ x: Math.max(0, b.x * sx), y: Math.max(0, b.y * sy), x1: Math.min(width, b.x1 * sx), y1: Math.min(height, b.y1 * sy), ...(b.lean === undefined ? {} : { lean: (b.lean * sy) / sx }) }))
    .filter((b) => (b.y + b.y1) / 2 >= keep[0] && (b.y + b.y1) / 2 < keep[1]).sort((a, b) => a.y - b.y || a.x - b.x);
  // (one that lies on its side: nearly all its lines run down it. It is for the page to turn it, and to ask again)
  const whole = keep[0] <= 0 && keep[1] >= height, long = boxes.filter((b) => Math.max(b.x1 - b.x, b.y1 - b.y) > 3 * Math.min(b.x1 - b.x, b.y1 - b.y));
  if (whole && long.length > 4 && long.filter((b) => b.y1 - b.y > b.x1 - b.x).length > long.length * 0.7) return leans({ by: 0, more: 0, turn: 90 }), [];
  const fall = fallOf(boxes.map((b) => ({ ...b, x: b.x / width, y: b.y / width, x1: b.x1 / width, y1: b.y1 / width })));
  // (a long line knows its own lean best; a short one leans as the page does there)
  for (const b of boxes) {
    const at = fall.by + (fall.more * (b.y + b.y1)) / 2 / width;
    if (!fall.by && !fall.more) delete b.lean;
    else if (b.lean === undefined || Math.abs(b.lean - at) > 0.01) b.lean = at;
  }
  const pieces: Piece[] = [];
  /** One line as the second network takes it: dots of its height, and which of its columns have anything on them. */
  const lineOf = (box: Box, by = 1) => {
    const w = Math.max(16, Math.min(WIDEST, Math.round((by * HIGH * (box.x1 - box.x)) / (box.y1 - box.y)))), wide = Math.max(HIGH, Math.ceil(w / 8) * 8);
    const from = box.lean ? straight(picture, box) : picture, dots = taken(from, from === picture ? box : { x: 0, y: 0, x1: from.width, y1: from.height }, w, HIGH, [0.5, 0.5, 0.5], [0.5, 0.5, 0.5], wide);
    return { box, w, wide, dots, ink: inkOf(dots, w, HIGH, wide) };
  };
  squared(boxes, width, (box, from) => {
    const { ink } = lineOf({ ...box, x: from }), upTo = Math.floor((ink.length * (box.x - from)) / (box.x1 - from)) - 2;
    return ink.subarray(2, Math.max(2, upTo)).some((one) => one);
  });
  const said = async (one: ReturnType<typeof lineOf>) => {
    const { data, dims } = await run("read", one.dots, [1, 3, HIGH, one.wide]);
    return wordsOf(data, dims[1]!, dims[2]!, characters, one.wide, one.ink);
  };
  // (and one that stands on its head: its longest lines are read badly, and a good deal better the other way up)
  if (whole) {
    const widest = boxes.filter((b) => b.x1 - b.x > 4 * (b.y1 - b.y)).sort((a, b) => b.x1 - b.x - (a.x1 - a.x)).slice(0, 6).map((b) => lineOf(b));
    const sureOf = async (lines: ReturnType<typeof lineOf>[]): Promise<number> => { let sum = 0; for (const line of lines) sum += (await said(line)).sure; return sum / lines.length; };
    const sure = widest.length > 3 ? await sureOf(widest) : 1;
    if (sure < 0.8 && (await sureOf(widest.map(onHead))) > sure + 0.1) return leans({ by: 0, more: 0, turn: 180 }), [];
  }
  leans(fall);
  went(0.35);
  for (const [i, whole] of boxes.entries()) {
    const had = pieces.length;
    // (only a line that runs across: in a short one, the space before a time can be as wide)
    const line = lineOf(whole), parts = whole.x1 - whole.x > width * 0.6 ? partsOf(line.ink) : [], by = (whole.x1 - whole.x) / line.w;
    const part = ([from, to]: [number, number]): Box => {
      const x = Math.max(whole.x, whole.x + (from - 5) * by), x1 = Math.min(whole.x1, whole.x + (to + 5) * by), down = ((x + x1 - whole.x - whole.x1) / 2) * (whole.lean ?? 0);
      return { ...whole, x, x1, y: whole.y + down, y1: whole.y1 + down };
    };
    for (const one of parts.length > 1 ? parts.map((at) => lineOf(part(at))) : [line]) {
      let { text, sure, low } = await said(one);
      // (a long line set close, or in a narrow type, is more than it can tell apart: it is given again, drawn wider, and then closer)
      if (sure < UNSURE && one.w >= HIGH * 4) for (const again of [() => lineOf(one.box, 1.25), () => lineOf(grown(one.box, -0.1 * (one.box.y1 - one.box.y), picture))]) {
        const look = await said(again());
        if (look.sure > sure) ({ text, sure, low } = look);
      }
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
