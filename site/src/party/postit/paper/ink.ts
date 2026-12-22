import type { T } from "../../../i18n";
import { Ink } from "./engine";
import { INK, marker, NIB } from "./marker";

/**
 * Words written on a note with a marker pen: laid out as big as the note allows, on as few lines as
 * that takes, each letter a touch off true. The reader's language is the big one; the other goes under it.
 */
export type Box = { w: number; h: number };

/** Where a line may break: between English words, and where a longer Chinese word falls into parts (`｜` in the decks, data/postit.ts). */
export type Piece = { text: string; space: boolean };

const HAN = /[㐀-鿿豈-﫿]/;
export const LINE = 1.12;

/** The pieces of a word: English at its spaces, Chinese at its marks (or by itself when it has none). */
export function pieces(text: string, marked?: string): Piece[] {
  if (marked?.includes("｜")) return marked.split("｜").map((t) => ({ text: t, space: false }));
  return text.split(/\s+/).filter(Boolean).map((t) => ({ text: t, space: true }));
}

export type Layout = { lines: string[]; size: number };

/** The biggest the pieces can be written in a box: every way of breaking them into lines, or near enough. */
export function fit(ctx: CanvasRenderingContext2D, ps: Piece[], box: Box, max: number, lineMax = 4): Layout {
  ctx.font = marker(100);
  const join = (a: Piece[]) => a.map((p, i) => (i && p.space ? " " : "") + p.text).join("");
  const width = (t: string) => ctx.measureText(t).width / 100 + NIB * 2;
  let best: Layout = { lines: [join(ps)], size: 0 };
  let good = 0;
  const n = ps.length;
  const cuts = n > 1 && n <= 9 ? 1 << (n - 1) : 1;
  for (let m = 0; m < cuts; m++) {
    const lines: Piece[][] = [[ps[0]]];
    for (let i = 1; i < n; i++) (m >> (i - 1)) & 1 ? lines.push([ps[i]]) : lines[lines.length - 1].push(ps[i]);
    if (lines.length > lineMax) continue;
    const text = lines.map(join);
    const wide = text.map(width);
    const most = Math.max(...wide);
    const size = Math.min(max, box.w / most, box.h / (text.length * LINE));
    // another line has to earn its keep, and lines of one length beat a word left by itself
    const worth = size * (1 - 0.06 * (text.length - 1)) * (1 - 0.05 * (1 - Math.min(...wide) / most));
    if (worth > good + 0.01) {
      good = worth;
      best = { lines: text, size };
    }
  }
  return best;
}

/** A steady little randomness for a text: the same word is always written the same way. */
function hand(text: string) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507) ^ Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h >>> 0) % 10007) / 10007 - 0.5;
  };
}

/** One line of marker pen, centred on x, its middle at y. */
export function line(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, size: number, color = INK) {
  const r = hand(text);
  ctx.save();
  ctx.font = marker(size);
  ctx.textBaseline = "middle";
  ctx.textAlign = "left";
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.lineWidth = size * NIB;
  ctx.fillStyle = ctx.strokeStyle = color;
  ctx.translate(x - ctx.measureText(text).width / 2, y);
  // Chinese a character at a time, English a word at a time (its letters keep their spacing)
  for (const bit of text.match(/[㐀-鿿豈-﫿]|[^㐀-鿿豈-﫿]+/g) ?? []) {
    const w = ctx.measureText(bit).width;
    const one = HAN.test(bit);
    ctx.save();
    ctx.translate(w / 2, r() * size * (one ? 0.035 : 0.012));
    ctx.rotate(r() * (one ? 0.05 : 0.014));
    ctx.fillText(bit, -w / 2, 0);
    ctx.strokeText(bit, -w / 2, 0);
    ctx.restore();
    ctx.translate(w, 0);
  }
  ctx.restore();
}

/** A sheet's picture, w by h CSS pixels, drawn on by `paint`. */
export function sheetInk(w: number, h: number, dpr: number, paint: (ctx: CanvasRenderingContext2D) => void): Ink {
  const c = document.createElement("canvas");
  c.width = Math.max(2, Math.round(w * dpr));
  c.height = Math.max(2, Math.round(h * dpr));
  const ctx = c.getContext("2d")!;
  ctx.scale(c.width / w, c.height / h);
  paint(ctx);
  return new Ink(c);
}

/** A word on a note: the big one in the reader's language, the other under it. `marked`: the Chinese with its break marks. */
export function writeWord(ctx: CanvasRenderingContext2D, box: Box & { x: number; y: number }, word: T, zh: boolean, marked?: string) {
  const main = zh ? word.zh : word.en;
  const other = zh ? word.en : word.zh;
  const two = other && other !== main;
  // the second language first gets its room, then the big one takes what is left
  const share = two ? 0.24 : 0;
  const big = fit(ctx, pieces(main, zh ? marked : undefined), { w: box.w, h: box.h * (1 - share) }, box.h);
  const small = two ? fit(ctx, pieces(other, zh ? undefined : marked), { w: box.w * 0.94, h: Math.max(box.h * share, 40) * 0.92 }, Math.min(big.size * (HAN.test(other) ? 0.78 : 0.44), box.h * 0.16), 2) : null;
  const bigH = big.lines.length * big.size * LINE;
  const gap = small ? Math.min(big.size * 0.22, box.h * 0.05) : 0;
  const all = bigH + (small ? gap + small.lines.length * small.size * LINE : 0);
  let y = box.y + (box.h - all) / 2;
  const x = box.x + box.w / 2;
  for (const l of big.lines) {
    line(ctx, l, x, y + (big.size * LINE) / 2, big.size);
    y += big.size * LINE;
  }
  y += gap;
  if (!small) return;
  // (fainter as a whole: written solid on a sheet of its own first, so strokes that cross don't show
  // twice; laid down where the paper is, which on the poster is neither at the corner nor straight)
  const m = ctx.getTransform();
  const k = Math.hypot(m.a, m.b);
  const pad = small.size * 0.2;
  const side = document.createElement("canvas");
  side.width = Math.max(1, Math.ceil(box.w * k));
  side.height = Math.max(1, Math.ceil((small.lines.length * small.size * LINE + pad * 2) * k));
  const sc = side.getContext("2d")!;
  sc.scale(k, k);
  small.lines.forEach((l, i) => line(sc, l, box.w / 2, pad + (i + 0.5) * small.size * LINE, small.size));
  ctx.save();
  ctx.globalAlpha = 0.74;
  // (on whole pixels, so it stays as sharp as the big word)
  ctx.drawImage(side, Math.round(box.x * k) / k, Math.round((y - pad) * k) / k, side.width / k, side.height / k);
  ctx.restore();
}
