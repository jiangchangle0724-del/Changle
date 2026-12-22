import type { Ring } from "../../shared/wheelSpin";

/**
 * 命运转盘 · the disc's face, painted once on a canvas whenever the slices change: the 3D wheel wears
 * it as its texture and the flat one turns it as it is, so both say exactly the same. Under the
 * flapper, at the top, a slice reads the right way up: its words along the rim, its toy under them.
 */

export type FaceSlice = { label: string; color: string; toy: CanvasImageSource | null };

/** Where a slice's toy sits: how far out from the middle, and how big (radii). */
export type Spot = { y: number; d: number };

const DEG = Math.PI / 180;
const NIGHT = "#0e0c22";
/** the words' ring and the toy's, in radii */
const WORDS = 0.805;
const LINE = 1.08;
/** nothing is written past this */
const RIM = 0.945;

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
  const list = words ? Array.from(words.segment(text), (x) => x.segment) : Array.from(text);
  // no line starts with a full stop or a closing bracket
  return list.reduce<string[]>((all, x) => (all.length && /^[\p{P}\s]+$/u.test(x) ? [...all.slice(0, -1), all[all.length - 1] + x] : [...all, x]), []);
}

/** The biggest the label can be on a slice this wide, and how it breaks. Sizes are in radii. */
export function fit(text: string, wide: number, measure: (s: string) => number): { size: number; lines: string[] } {
  const half = Math.min(wide, 120) / 2;
  const room = (r: number) => 2 * r * Math.tan(half * DEG) - 0.075;
  const top = wide > 60 ? 0.15 : 0.135;
  let best = { size: 0, lines: [text] };
  for (const lines of linesOf(text, 3)) {
    let size = lines.length === 1 ? top : lines.length === 2 ? top * 0.86 : top * 0.7;
    lines.forEach((l, i) => {
      // the lower lines have less room: the slice narrows toward the middle
      const at = WORDS - i * size * LINE;
      const w = Math.max(0.001, measure(l));
      size = Math.min(size, room(at - size * 0.45) / w);
      // and a long word on a wide slice stays clear of the rim at both its ends
      while (size > 0.02 && Math.hypot((w * size) / 2, at + size * 0.38) > RIM) size *= 0.96;
    });
    // one more line only when it buys clearly bigger words
    if (size > best.size * (lines.length > best.lines.length ? (lines.length > 2 ? 1.3 : 1.12) : 1)) best = { size, lines };
  }
  return best;
}

const mix = (a: string, b: string, k: number) => {
  const p = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const [x, y] = [p(a), p(b)];
  return `rgb(${x.map((v, i) => Math.round(v + (y[i] - v) * k)).join(",")})`;
};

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
  slices.forEach((s, i) => {
    const wide = ring.wide[i];
    // canvas angles start at three o'clock; the disc's zero is at the top
    const a0 = (ring.mid[i] - wide / 2 - 90) * DEG;
    const a1 = (ring.mid[i] + wide / 2 - 90) * DEG;
    const paint = g.createRadialGradient(0, 0, R * 0.12, 0, 0, R);
    paint.addColorStop(0, mix(s.color, NIGHT, 0.42));
    paint.addColorStop(0.36, mix(s.color, NIGHT, 0.1));
    paint.addColorStop(0.6, s.color);
    paint.addColorStop(0.93, mix(s.color, "#ffffff", 0.16));
    paint.addColorStop(1, mix(s.color, NIGHT, 0.12));
    g.beginPath();
    g.moveTo(0, 0);
    g.arc(0, 0, R, a0, a1);
    g.closePath();
    g.fillStyle = paint;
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
    g.save();
    g.rotate(ring.mid[i] * DEG);
    const { size: em, lines } = fit(s.label, wide, measure);
    g.fillStyle = NIGHT;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.font = `800 ${em * R}px ${font}`;
    lines.forEach((l, k) => g.fillText(l, 0, -(WORDS - k * em * LINE) * R));
    spots.push({ y: 0.5, d: 0 });
    if (s.toy) {
      const foot = WORDS - (lines.length - 1) * em * LINE - em * 0.62;
      const half = Math.min(wide, 120) / 2;
      // as big as it goes between the words and the hub, inside the slice's two edges
      let d = Math.min(0.52, (foot - 0.2) * 1.12);
      for (let k = 0; k < 8; k++) d = Math.min(d, 2 * (foot - d * 0.62) * Math.tan(half * DEG) * 1.4);
      const y = foot - d / 2 - 0.004;
      spots[i] = { y, d };
      g.shadowColor = "rgba(10,6,30,.42)";
      g.shadowBlur = R * 0.028;
      g.shadowOffsetY = R * 0.012;
      g.drawImage(s.toy, -(d / 2) * R, -(y + d / 2) * R, d * R, d * R);
    }
    g.restore();
  });
  g.restore();
  return spots;
}
