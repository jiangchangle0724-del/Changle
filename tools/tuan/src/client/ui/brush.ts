// What every picture this tool draws is drawn with: the page's own colours and fonts as plain values, lines of words that
// fit, a photo in its box, a code to scan. The posters (poster.ts), one good's (goodposter.ts), receipts (bill.ts) and
// labels (labels.ts) use it; none of it is in a page's own script.
import { encode } from "uqr";
import { piecesOf } from "../../engine/breaks";
import { photoUrl } from "../api";

/** The page's own colours and fonts (tokens.css), as the canvas needs them: plain values. */
export function look() {
  const app = document.getElementById("app") ?? document.documentElement;
  const css = getComputedStyle(app);
  const v = (name: string) => css.getPropertyValue(name).trim();
  return { bg: v("--color-bg"), sheet: v("--color-sheet"), raised: v("--color-raised"), line: v("--color-line"), text: v("--color-text"), text2: v("--color-text-2"), gel: v("--gel"), paper: v("--color-paper"), night: v("--night"), success: v("--color-success"), display: v("--font-display"), body: v("--font-text") || v("--font-zh") };
}

const rgb = (hex: string) => (/^#[0-9a-f]{6}$/i.test(hex) ? [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16)) : null);
/** `color` taken `share` of the way to `toward` (both "#rrggbb", as the tokens are): a colour's deep
    shade, for words in it on paper, or its pale one. Anything else, and it's `toward` itself. */
export function deepen(color: string, toward: string, share: number): string {
  const [a, b] = [rgb(color), rgb(toward)];
  if (!a || !b) return toward;
  return `rgb(${a.map((part, at) => Math.round(part + (b[at] - part) * share)).join(" ")})`;
}
/** "#rrggbb" seen through, `alpha` of it. */
export function through(color: string, alpha: number): string {
  const a = rgb(color);
  return a ? `rgb(${a.join(" ")} / ${alpha})` : color;
}

/** Lines that fit `width`, broken where they may be (src/engine/breaks.ts); past `most` lines the last ends in "…". */
export function lines(ctx: CanvasRenderingContext2D, text: string, width: number, most: number): string[] {
  const out: string[] = [];
  let line = "";
  for (const piece of piecesOf(text)) {
    if (line && ctx.measureText((line + piece).trimEnd()).width > width) {
      out.push(line.trimEnd());
      line = piece.trimStart();
    } else line += piece;
    // (a word longer than the line is cut where it runs out)
    while (ctx.measureText(line.trimEnd()).width > width && line.length > 1) {
      let fit = line.length - 1;
      while (fit > 1 && ctx.measureText(line.slice(0, fit)).width > width) fit -= 1;
      out.push(line.slice(0, fit));
      line = line.slice(fit);
    }
  }
  if (line.trim()) out.push(line.trimEnd());
  if (out.length <= most) return out;
  const kept = out.slice(0, most);
  let last = kept[most - 1];
  while (last && ctx.measureText(`${last}…`).width > width) last = last.slice(0, -1);
  kept[most - 1] = `${last}…`;
  return kept;
}

/** As large as `most`, or as fits `width`. */
export function fit(ctx: CanvasRenderingContext2D, words: string, font: (size: number) => string, most: number, width: number) {
  ctx.font = font(most);
  const wide = ctx.measureText(words).width;
  if (wide > width) ctx.font = font(Math.floor((most * width) / wide));
}

/** A row of round dots. */
export function dotted(ctx: CanvasRenderingContext2D, from: number, to: number, y: number, ink: string) {
  ctx.strokeStyle = ink;
  ctx.lineWidth = 5;
  ctx.lineCap = "round";
  ctx.setLineDash([1, 17]);
  ctx.beginPath();
  ctx.moveTo(from, y);
  ctx.lineTo(to, y);
  ctx.stroke();
  ctx.setLineDash([]);
}

export function rounded(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  // (an iPhone before iOS 16 has no roundRect)
  if (ctx.roundRect) return ctx.roundRect(x, y, w, h, r);
  const by = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.moveTo(x + by, y);
  ctx.arcTo(x + w, y, x + w, y + h, by);
  ctx.arcTo(x + w, y + h, x, y + h, by);
  ctx.arcTo(x, y + h, x, y, by);
  ctx.arcTo(x, y, x + w, y, by);
  ctx.closePath();
}

export function picture(id: string): Promise<HTMLImageElement | null> {
  return new Promise((done) => {
    const img = new Image();
    img.decoding = "async";
    img.onload = () => done(img);
    img.onerror = () => done(null);
    // (the large copy: the small one is a square for the list, too small for a card this size)
    img.src = photoUrl(id, false);
  });
}

/**
 * The address the code holds: the poster's, saying where it was found (`from=poster`, which the
 * site counts as where a visit came from; a code on a table is `qr`, one a buyer sends a friend `friend`);
 * the foot shows it plain.
 */
export function scanned(link: string, from: "poster" | "qr" | "friend" = "poster"): string {
  try {
    const url = new URL(link);
    // (an invitation's says whose it is already: 拼单, Order.tsx)
    if (!url.searchParams.has("from")) url.searchParams.set("from", from);
    return url.toString();
  } catch {
    return link;
  }
}

/** A picture, filling its box and cut to it, from its middle. */
export function fill(ctx: CanvasRenderingContext2D, img: HTMLImageElement, x: number, y: number, w: number, h: number) {
  const scale = Math.max(w / img.naturalWidth, h / img.naturalHeight);
  const sw = w / scale;
  const sh = h / scale;
  ctx.drawImage(img, (img.naturalWidth - sw) / 2, (img.naturalHeight - sh) / 2, sw, sh, x, y, w, h);
}

export type Box = readonly [x: number, y: number, w: number, h: number];
/** Room for so many photos, four at the most, `gap` between them: one, two beside each other, a large one and two, or two by two. */
export function boxes(many: number, [x, y, w, h]: Box, gap = 8): Box[] {
  const [half, mid] = [(w - gap) / 2, (h - gap) / 2];
  if (many < 3) return many < 2 ? [[x, y, w, h]] : [[x, y, half, h], [x + half + gap, y, half, h]];
  const big = many === 3 ? Math.round((w - gap) * 0.58) : half;
  const [beyond, rest] = [x + big + gap, w - big - gap];
  const right: Box[] = [[beyond, y, rest, mid], [beyond, y + mid + gap, rest, mid]];
  return many === 3 ? [[x, y, big, h], ...right] : [[x, y, big, mid], right[0], [x, y + mid + gap, big, mid], right[1]];
}

/** A picture cut to a round, `r` its radius: a shop's logo. */
export function inRound(ctx: CanvasRenderingContext2D, img: HTMLImageElement, cx: number, cy: number, r: number) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.clip();
  fill(ctx, img, cx - r, cy - r, r * 2, r * 2);
  ctx.restore();
}

/** A code to scan, `side` across at the most: each of its dots so many whole pixels, so its edges are sharp. */
export function codeOn(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, side: number, ink: string) {
  const { size, data } = encode(text, { ecc: "M", border: 0 });
  const dot = Math.floor(side / size);
  const inset = Math.floor((side - dot * size) / 2);
  ctx.fillStyle = ink;
  data.forEach((row, r) => row.forEach((dark, col) => dark && ctx.fillRect(x + inset + col * dot, y + inset + r * dot, dot, dot)));
}
