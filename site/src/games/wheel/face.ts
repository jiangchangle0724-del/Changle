import { near, type Ring } from "../../shared/wheelSpin";

/**
 * 命运转盘 · the disc's face, painted once on a canvas whenever the slices change: the 3D wheel wears
 * it as its texture and the flat one turns it as it is, so both say exactly the same. Under the
 * flapper, at the top, a slice reads the right way up: its words along the rim, its toy under them.
 */

export type FaceSlice = { label: string; color: string; toy: CanvasImageSource | null; /** a few letters on a plate at the toy's feet */ plate?: string };

/** Where a slice's toy sits: how far out from the middle, and how big (radii). Its words: half as wide as they are, how far out (radii), and how far along the slice from its middle they stand (degrees; a wide slice says them more than once). */
export type Spot = { y: number; d: number; w: number; r?: number; off: readonly number[] };
export const NO_SPOT: Spot = { y: 0.5, d: 0.4, w: 0, off: [0] };
/** The picture on the disc, and what is where on it. */
export type Face = { canvas: HTMLCanvasElement; ring: Ring; colors: string[]; spots: Spot[] };

const DEG = Math.PI / 180;
export const NIGHT = "#0e0c22";
/** the words' ring, in radii; with many slices they move out toward the rim, where a slice is widest, and a little nearer its edges */
const WORDS = 0.805;
const PAD = 0.075;
const MANY = { from: 13, words: 0.838, pad: 0.05 };
const LINE = 1.08;
/** nothing is written past this */
const RIM = 0.945;
/** a slice wider than this (only two or three of them) says its words again, evenly along it: wherever it stops, some are by the flapper */
const WIDEST = 75;
/** Where along a slice this wide its words stand, from its middle (degrees). */
export function along(wide: number): number[] {
  const times = Math.max(1, Math.ceil(wide / WIDEST));
  return Array.from({ length: times }, (_, k) => ((k + 0.5) / times - 0.5) * wide);
}

/** The angle on the disc of a slice's words, the ones closest to the flapper as it stands now. */
export function wordsAt(mid: number, spot: Spot, turned: number): number {
  let best = spot.off[0];
  for (const o of spot.off) if (Math.abs(near(mid + o + turned)) < Math.abs(near(mid + best + turned))) best = o;
  return mid + best;
}

/**
 * Up close, how far sideways the eye goes so that the landed slice's words are all on the screen
 * (radii, right is more). `room`: from the flapper to the screen's edge, in radii. Mostly nowhere:
 * only a few wide slices stop with their words that far off, on a phone.
 */
export function towardWords(mid: number, spot: Spot, turned: number, room: number): number {
  const a = near(wordsAt(mid, spot, turned) + turned) * DEG;
  const x = (spot.r ?? WORDS) * Math.sin(a);
  const over = Math.abs(x) + spot.w * Math.cos(a) + 0.03 - room;
  return over > 0 ? Math.sign(x) * Math.min(over, 0.32) : 0;
}

/** A full-width character: Chinese, Japanese, Korean, full-width punctuation. */
const WIDE = /[ᄀ-ᅟ⺀-〿ぁ-㏿㐀-䶿一-鿿ꀀ-꓏가-힣豈-﫿︰-﹏＀-｠￠-￦]/;

/** Break a label in up to `max` lines: Latin at its spaces, Chinese anywhere, as even as it goes. */
export function linesOf(text: string, max: number): string[][] {
  const out: string[][] = [[text]];
  if (max < 2) return out;
  const latin = text.split(/\s+/).filter(Boolean);
  if (latin.length > 1) {
    for (let n = 2; n <= Math.min(max, latin.length); n++) out.push(...cuts(latin, n, " "));
  } else if (!WIDE.test(text)) {
    // one long word: with a hyphen, as near the middle as it can
    const k = Math.ceil(text.length / 2);
    if (text.length > 8) out.push([`${text.slice(0, k)}-`, text.slice(k)]);
  } else if (Array.from(text).length > 3) {
    const parts = bits(text);
    for (let n = 2; n <= Math.min(max, parts.length); n++) out.push(...cuts(parts, n, ""));
  }
  return out;
}

/** Every way to put a list on `n` lines, in order. (There are never many words on a slice.) */
function cuts(parts: readonly string[], n: number, glue: string, from = 0): string[][] {
  if (n === 1) return [[parts.slice(from).join(glue)]];
  const all: string[][] = [];
  for (let k = from + 1; k <= parts.length - n + 1; k++) for (const rest of cuts(parts, n - 1, glue, k)) all.push([parts.slice(from, k).join(glue), ...rest]);
  return all;
}

/** Chinese in words where the browser knows them (指定 · 一人 · 喝), else in single characters. */
let words: { segment(s: string): Iterable<{ segment: string }> } | null | undefined;
function bits(text: string): string[] {
  if (words === undefined) {
    try {
      words = new Intl.Segmenter("zh", { granularity: "word" });
    } catch {
      words = null;
    }
  }
  // (从来没有 is two words to whoever reads it: a long one can go on two lines)
  const list = words ? Array.from(words.segment(text), (x) => (x.segment.length > 3 && WIDE.test(x.segment) ? [x.segment.slice(0, x.segment.length >> 1), x.segment.slice(x.segment.length >> 1)] : [x.segment])).flat() : Array.from(text);
  // no line starts with a full stop or a closing bracket, and none ends with an opening one
  return list.reduce<string[]>((all, x) => {
    const last = all[all.length - 1];
    return last !== undefined && (/[\p{Ps}\p{Pi}]$/u.test(last) || /^(?![\p{Ps}\p{Pi}])[\p{P}\s]+$/u.test(x)) ? [...all.slice(0, -1), last + x] : [...all, x];
  }, []);
}

/** The biggest the label can be on a slice this wide, and how it breaks. Sizes are in radii; `words`: how far out its first line stands, `pad`: what stays free beside it. */
export function fit(text: string, wide: number, measure: (s: string) => number, words = WORDS, pad = PAD): { size: number; lines: string[] } {
  const half = Math.min(wide, 120) / 2;
  const room = (r: number) => 2 * r * Math.tan(half * DEG) - pad;
  const top = wide > 60 ? 0.15 : 0.135;
  let best = { size: 0, lines: [text] };
  for (const lines of linesOf(text, 3)) {
    let size = lines.length === 1 ? top : lines.length === 2 ? top * 0.86 : top * 0.7;
    lines.forEach((l, i) => {
      // the lower lines have less room: the slice narrows toward the middle
      const at = words - i * size * LINE;
      const w = Math.max(0.001, measure(l));
      size = Math.min(size, room(at - size * 0.45) / w);
      // and a long word on a wide slice stays clear of the rim at both its ends
      while (size > 0.02 && Math.hypot((w * size) / 2, at + size * 0.38) > RIM) size *= 0.96;
    });
    // one more line only when it buys clearly bigger words, and a word (somebody's name) is cut in two only when it's tiny whole
    const cut = lines.length === 2 && !text.includes(lines[0]);
    if (size > best.size * (cut ? 1.5 : lines.length > best.lines.length ? (lines.length > 2 ? 1.3 : 1.12) : 1)) best = { size, lines };
  }
  return best;
}

const mix = (a: string, b: string, k: number) => {
  const p = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const [x, y] = [p(a), p(b)];
  return `rgb(${x.map((v, i) => Math.round(v + (y[i] - v) * k)).join(",")})`;
};

/** A slice's enamel, from the hub out to the rim: how far out (radii), and how much toward the night (less than 0) or toward white. */
export const ENAMEL: readonly (readonly [number, number])[] = [[0.12, -0.42], [0.437, -0.1], [0.648, 0], [0.938, 0.16], [1, -0.12]];
/** That, as something to fill with, round the canvas's middle. */
export function enamel(g: CanvasRenderingContext2D, color: string, R = 1): CanvasGradient {
  const paint = g.createRadialGradient(0, 0, 0, 0, 0, R);
  for (const [r, k] of ENAMEL) paint.addColorStop(r, mix(color, k < 0 ? NIGHT : "#ffffff", Math.abs(k)));
  return paint;
}

export function paintFace(canvas: HTMLCanvasElement, ring: Ring, slices: readonly FaceSlice[], font: string, size = 2048): Spot[] {
  const spots: Spot[] = [];
  canvas.width = canvas.height = size;
  const g = canvas.getContext("2d")!;
  const R = size / 2;
  g.clearRect(0, 0, size, size);
  g.save();
  g.translate(R, R);
  g.font = `800 100px ${font}`;
  const measure = (s: string) => g.measureText(s).width / 100;
  const many = slices.length >= MANY.from;
  const words = many ? MANY.words : WORDS;
  slices.forEach((s, i) => {
    const wide = ring.wide[i];
    // canvas angles start at three o'clock; the disc's zero is at the top
    const a0 = (ring.mid[i] - wide / 2 - 90) * DEG;
    const a1 = (ring.mid[i] + wide / 2 - 90) * DEG;
    g.beginPath();
    g.moveTo(0, 0);
    g.arc(0, 0, R, a0, a1);
    g.closePath();
    g.fillStyle = enamel(g, s.color, R);
    g.fill();
    // an inlaid line just inside the edge, like enamel in its cell
    if (slices.length > 1) {
      const inset = 0.022 * R;
      const half = (wide / 2) * DEG;
      const tip = inset / Math.sin(Math.min(half, Math.PI / 2));
      g.save();
      g.rotate(ring.mid[i] * DEG);
      g.beginPath();
      const r1 = R * 0.962;
      const turn = Math.asin(Math.min(1, inset / r1));
      g.moveTo(0, -tip);
      g.arc(0, 0, r1, -Math.PI / 2 - half + turn, -Math.PI / 2 + half - turn);
      g.closePath();
      g.strokeStyle = mix(s.color, "#ffffff", 0.45);
      g.globalAlpha = 0.5;
      g.lineWidth = R * 0.0055;
      g.lineJoin = "round";
      g.stroke();
      g.restore();
    }
    const off = along(wide);
    const own = wide / off.length;
    g.font = `800 100px ${font}`;
    const { size: em, lines } = fit(s.label, own, measure, words, many ? MANY.pad : PAD);
    const spot = { y: 0.5, d: 0, w: (Math.max(...lines.map(measure)) * em) / 2, r: words, off };
    if (s.toy) {
      const foot = words - (lines.length - 1) * em * LINE - em * 0.62;
      const half = Math.min(own, 120) / 2;
      // as big as it goes between the words and the hub, inside the slice's two edges
      let d = Math.min(0.52, (foot - 0.2) * 1.12);
      for (let k = 0; k < 8; k++) d = Math.min(d, 2 * (foot - d * 0.62) * Math.tan(half * DEG) * 1.4);
      spot.y = foot - d / 2 - 0.004;
      spot.d = d;
    }
    spots.push(spot);
    for (const o of off) {
      g.save();
      g.rotate((ring.mid[i] + o) * DEG);
      g.fillStyle = NIGHT;
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.font = `800 ${em * R}px ${font}`;
      lines.forEach((l, k) => g.fillText(l, 0, -(words - k * em * LINE) * R));
      if (s.toy) {
        g.shadowColor = "rgba(10,6,30,.42)";
        g.shadowBlur = R * 0.028;
        g.shadowOffsetY = R * 0.012;
        g.drawImage(s.toy, -(spot.d / 2) * R, -(spot.y + spot.d / 2) * R, spot.d * R, spot.d * R);
      }
      if (s.toy && s.plate) {
        const em = Math.max(0.052, spot.d * 0.2) * R;
        const y = -(spot.y - spot.d * 0.4) * R;
        g.shadowColor = "transparent";
        g.font = `800 ${em}px ${font}`;
        const w = g.measureText(s.plate).width + em * 0.95;
        g.fillStyle = NIGHT;
        g.beginPath();
        // (a browser without round corners gets a plate with square ones)
        if (typeof g.roundRect === "function") g.roundRect(-w / 2, y - em * 0.74, w, em * 1.48, em * 0.74);
        else g.rect(-w / 2, y - em * 0.74, w, em * 1.48);
        g.fill();
        g.fillStyle = "#ffffff";
        g.fillText(s.plate, 0, y + em * 0.03);
      }
      g.restore();
    }
  });
  g.restore();
  return spots;
}
