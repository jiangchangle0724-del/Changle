/**
 * Draws the 结清图 on a canvas (picture.ts says what is on it): 1080 pixels wide and as tall as it
 * needs, in the page's own night, its own type, the tool's amber and the ledger's face colours,
 * read from the design tokens (src/styles/tokens.css) where the picture is made. Sizes
 * are the page's, three times over: a phone's screen is about 360 wide, a chat app shows the picture
 * about that wide, and the text on it reads at the size it does in 两清.
 *
 * Checked in a browser (scripts/split_check.ts): the picture is saved beside the screens it is shown on.
 */
import { qrPath } from "./invite";
import type { Moment } from "./moment";
import { POSTER_URL, type Picture, type PictureFace } from "./picture";
import type { ReviewPicture } from "./review";
import { W } from "./words";

/** The page's colours and type, as the picture takes them. */
const TOKENS = {
  bg: "--color-bg",
  text: "--color-text",
  text2: "--color-text-2",
  text3: "--color-text-3",
  line: "--color-line-soft",
  amber: "--type-tool",
  success: "--color-success",
  // (the 两清 seal's red ink, on the page as on 两清时刻's picture)
  ink: "--gel-coral",
  seal: "--gel-vermilion",
  paper: "--color-paper",
  initial: "--color-on-accent",
  display: "--font-display",
  body: "--font-text",
};

/** The ledger's palette, in .split-face.is-tone-* order. */
export const FACE_GELS = ["violet", "mint", "amber", "cyan", "pink", "lime", "coral", "periwinkle", "aqua", "tangerine", "orchid", "blue", "lemon", "jade", "rose"];
export type Look = Record<keyof typeof TOKENS, string> & { faces: string[] };

/** The page's look, from its tokens. */
export function lookOf(root: Element = document.documentElement): Look {
  const style = getComputedStyle(root);
  const read = (token: string) => style.getPropertyValue(token).trim();
  const values = Object.fromEntries(Object.entries(TOKENS).map(([k, token]) => [k, read(token)])) as Record<keyof typeof TOKENS, string>;
  return { ...values, faces: FACE_GELS.map((gel) => read(`--gel-${gel}`)) };
}

/** The picture's width; everything else is the page's size times U. */
export const WIDTH = 1080;
const U = 3;
const PAD = 28 * U;
const INNER = WIDTH - 2 * PAD;

const font = (weight: number, size: number, family: string) => `${weight} ${size * U}px ${family}`;

/** Wait (a little) for the page's fonts in the weights the picture uses: a canvas draws in whatever has loaded. */
async function fontsFor(look: Look) {
  const faces = [font(700, 13, look.display), font(800, 30, look.display), font(800, 20, look.display), font(400, 14, look.body), font(500, 17, look.body), font(600, 14, look.body), font(700, 17, look.body), font(800, 14, look.body)];
  const loading = Promise.all(faces.map((f) => document.fonts.load(f, `${W.name.zh} ${W.name.en} $0.`).catch(() => []))).then(() => document.fonts.ready);
  await Promise.race([loading, new Promise((done) => setTimeout(done, 3000))]);
}

/** Text cut to fit a width, ending in … when it had to be cut. */
function fit(ctx: CanvasRenderingContext2D, text: string, width: number): string {
  if (ctx.measureText(text).width <= width) return text;
  let cut = [...text];
  while (cut.length > 1 && ctx.measureText(`${cut.join("").trimEnd()}…`).width > width) cut = cut.slice(0, -1);
  return `${cut.join("").trimEnd()}…`;
}

/** Han characters and Chinese punctuation, where Chinese text can break between any two of them. */
const HAN = String.raw`\p{Script=Han}\u3000-\u303f\uff00-\uffef`;
/** Pieces of text to lay out: 两清 whole, any other Han character or mark alone, a Latin word, a space. */
const PIECES = new RegExp(`${W.name.zh}|[${HAN}]|[^\\s${HAN}]+|\\s+`, "gu");
/** What never starts a line: a comma, a full stop and the like, which stay at the end of the line before. */
const CLOSING = /^[\u3001\u3002\uff0c\uff1b\uff1a\uff1f\uff01\uff09\u300d\u300f\u300b\u3009\u3011\u2026,.;:?!)]$/u;

/** Text in lines of a width: Chinese breaks between any two characters (not inside 两清, not before a comma or full stop), Latin at spaces; past `most` lines, the last ends in …. */
function wrap(ctx: CanvasRenderingContext2D, text: string, width: number, most: number): string[] {
  const parts = text.match(PIECES) ?? [];
  const lines: string[] = [];
  let line = "";
  for (const part of parts) {
    if (!line.trim() || CLOSING.test(part) || ctx.measureText(line + part).width <= width) {
      line = line.trim() ? line + part : part.trimStart();
      continue;
    }
    lines.push(line.trimEnd());
    line = part.trimStart();
  }
  if (line.trim()) lines.push(line.trimEnd());
  const kept = lines.slice(0, most).map((l) => fit(ctx, l, width + (CLOSING.test(l.slice(-1)) ? ctx.measureText(l.slice(-1)).width : 0)));
  if (lines.length > most) kept[most - 1] = fit(ctx, `${kept[most - 1]}…`, width);
  return kept;
}

const SEAL = 86 * U;
const CODE = 74 * U;

/** Keep the whole amount or caption, down to 30px at the poster's native size. */
function sized(ctx: CanvasRenderingContext2D, text: string, family: string, size: number, width: number) {
  ctx.font = font(800, size, family);
  while (size > 10 && ctx.measureText(text).width > width) ctx.font = font(800, --size, family);
}

/** The ledger list's tilted seal, clear of even a two-line title. */
function stamp(ctx: CanvasRenderingContext2D, look: Look) {
  ctx.save();
  ctx.translate(WIDTH - PAD - SEAL / 2, PAD + SEAL / 2);
  ctx.rotate(-Math.PI / 15);
  ctx.strokeStyle = ctx.fillStyle = look.seal;
  ctx.lineWidth = 3 * U;
  ctx.beginPath();
  ctx.arc(0, 0, (SEAL - ctx.lineWidth) / 2, 0, Math.PI * 2);
  ctx.stroke();
  ctx.font = font(800, 32, look.display);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(W.name.zh, 0, 0);
  ctx.restore();
}

const PAIR = { radius: 14 * U, gap: 6 * U, arrow: 20 * U, inset: 9 * U };

/** Who pays and who gets, as two columns measured once for the whole plan (U8 #17): the arrow stands in
 *  the same place on every line, and a name cut short is cut the same way each time it comes back. Short
 *  names are never cut; when the two widest don't fit side by side, the payers get at most half. */
function pairColumns(ctx: CanvasRenderingContext2D, look: Look, rows: { from: PictureFace; to: PictureFace }[], width: number) {
  const { radius, gap, arrow, inset } = PAIR;
  const room = width - 2 * (2 * radius + gap + inset) - arrow;
  ctx.font = font(700, 17, look.body);
  const widest = (names: string[]) => Math.max(0, ...names.map((n) => ctx.measureText(n).width));
  const from = widest(rows.map((r) => r.from.name));
  const to = widest(rows.map((r) => r.to.name));
  if (from + to <= room) return { from, to };
  const payers = Math.min(from, Math.max(room / 2, room - to));
  return { from: payers, to: room - payers };
}

/** Keep both names visible, each in its column. */
function pair(ctx: CanvasRenderingContext2D, look: Look, from: PictureFace, to: PictureFace, y: number, cols: { from: number; to: number }, paid = false) {
  const { radius, gap, arrow, inset } = PAIR;
  const nameFont = font(700, 17, look.body);
  ctx.font = nameFont;
  const first = fit(ctx, from.name, cols.from);
  const second = fit(ctx, to.name, cols.to);
  const face = (person: PictureFace, name: string, x: number) => {
    ctx.fillStyle = look.faces[person.tone];
    ctx.beginPath();
    ctx.arc(x + radius, y, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.font = font(800, 14, look.body);
    ctx.textAlign = "center";
    ctx.fillStyle = look.initial;
    ctx.fillText(person.mark, x + radius, y);
    ctx.font = nameFont;
    ctx.textAlign = "left";
    ctx.fillStyle = look.text;
    ctx.fillText(name, x + 2 * radius + gap, y);
    return x + 2 * radius + gap + ctx.measureText(name).width;
  };
  face(from, first, PAD);
  const x = PAD + 2 * radius + gap + cols.from + inset;
  // (the arrow in the colour of whoever pays, as their curve is on the page; a paid one quiet)
  ctx.strokeStyle = paid ? look.text2 : look.faces[from.tone];
  ctx.lineWidth = 1.5 * U;
  ctx.lineJoin = ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + arrow, y);
  ctx.moveTo(x + arrow - 5 * U, y - 5 * U);
  ctx.lineTo(x + arrow, y);
  ctx.lineTo(x + arrow - 5 * U, y + 5 * U);
  ctx.stroke();
  face(to, second, x + arrow + inset);
}

/** Four modules of paper on every side. Whole pixels keep the code crisp when a chat resizes it. */
function scanBand(ctx: CanvasRenderingContext2D, p: Picture, look: Look, y: number) {
  const qr = qrPath(POSTER_URL);
  ctx.save();
  ctx.strokeStyle = look.text3;
  ctx.lineWidth = U;
  ctx.setLineDash([5 * U, 5 * U]);
  ctx.beginPath();
  ctx.moveTo(PAD, y);
  ctx.lineTo(WIDTH - PAD, y);
  ctx.stroke();
  const top = Math.round(y + 20 * U);
  let x = PAD;
  if (qr && typeof Path2D !== "undefined") {
    const unit = Math.round(CODE / (qr.size + 8));
    const side = (qr.size + 8) * unit;
    ctx.fillStyle = look.paper;
    ctx.fillRect(x, top, side, side);
    ctx.save();
    ctx.translate(x + 4 * unit, top + 4 * unit);
    ctx.scale(unit, unit);
    ctx.fillStyle = look.bg;
    ctx.fill(new Path2D(qr.d));
    ctx.restore();
    x += side + 18 * U;
  }
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  sized(ctx, p.scan, look.body, 17, WIDTH - PAD - x);
  ctx.fillStyle = look.text;
  ctx.fillText(p.scan, x, top + 25 * U);
  ctx.font = font(700, 13, look.display);
  ctx.fillStyle = look.amber;
  ctx.fillText(p.site, x, top + 49 * U);
  ctx.restore();
}

/**
 * The picture laid out from the top: drawn on `ctx` when `draw`, otherwise only measured. Returns
 * how tall it is. (Measured first on a scratch canvas, then drawn on one that tall: setting a
 * canvas's size clears it.)
 */
function layout(ctx: CanvasRenderingContext2D, p: Picture, look: Look, draw: boolean): number {
  let y = PAD;
  const text = (s: string, x: number, at: number, colour: string, align: CanvasTextAlign = "left") => {
    if (!draw) return;
    ctx.fillStyle = colour;
    ctx.textAlign = align;
    ctx.fillText(s, x, at);
  };
  ctx.textBaseline = "top";

  // the mark, in the tool's light
  if (p.clear && draw) stamp(ctx, look);
  const heading = p.clear ? INNER - SEAL - 14 * U : INNER;
  ctx.font = font(700, 13, look.display);
  text(p.mark, PAD, y, look.amber);
  y += 13 * U * 1.2 + 16 * U;

  // the ledger's name, in two lines at most, and how many transfers settle it
  ctx.font = font(800, 30, look.display);
  for (const line of wrap(ctx, p.name, heading, 2)) {
    text(line, PAD, y, look.text);
    y += 30 * U * 1.15;
  }
  y += 8 * U;
  ctx.font = font(500, 17, look.body);
  for (const line of wrap(ctx, p.head, heading, 3)) {
    text(line, PAD, y, look.text2);
    y += 17 * U * 1.4;
  }
  y += 18 * U;

  // the transfers: who pays whom, how much, and whether it is paid
  const rule = (at: number) => {
    if (!draw) return;
    ctx.fillStyle = look.line;
    ctx.fillRect(PAD, at, INNER, U);
  };
  const cols = pairColumns(ctx, look, p.rows, INNER);
  for (const row of p.rows) {
    rule(y);
    ctx.save();
    ctx.textBaseline = "middle";
    if (row.paid) ctx.globalAlpha = 0.7;
    // Names and money never compete: the amount has the whole second line after the status.
    if (draw) pair(ctx, look, row.from, row.to, y + 28 * U, cols, !!row.paid);
    y += 62 * U;
    ctx.font = font(600, 14, look.body);
    const available = INNER - ctx.measureText(row.status).width - 32 * U;
    sized(ctx, row.amount, look.display, 20, available);
    text(row.amount, WIDTH - PAD, y, look.text, "right");
    ctx.globalAlpha = 1;
    ctx.font = font(600, 14, look.body);
    if (row.paid) {
      const h = 14 * U;
      if (draw) {
        ctx.strokeStyle = look.success;
        ctx.lineWidth = 2.5 * U;
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        ctx.beginPath();
        ctx.moveTo(PAD + 0.1 * h, y);
        ctx.lineTo(PAD + 0.4 * h, y + 0.3 * h);
        ctx.lineTo(PAD + 0.95 * h, y - 0.35 * h);
        ctx.stroke();
      }
      text(row.status, PAD + h + 6 * U, y, look.success);
    } else {
      text(row.status, PAD, y, look.text2);
    }
    ctx.restore();
    y += 26 * U;
  }
  rule(y);

  // 总结: what the ledger came to, a line each, its name on the left and its sum on the right
  if (p.summary.length) {
    y += 22 * U;
    ctx.font = font(600, 14, look.body);
    text(p.summaryHead, PAD, y, look.text2);
    y += 14 * U * 1.5 + 4 * U;
    for (const line of p.summary) {
      rule(y);
      y += 12 * U;
      // A long sum can take its own line. Never cut digits to fit the label beside it.
      const value = `${line.value} · ${line.more}`;
      let size = 17;
      ctx.font = font(700, size, look.body);
      while (size > 14 && ctx.measureText(line.term + value).width + 12 * U > INNER) ctx.font = font(700, --size, look.body);
      const stacked = ctx.measureText(line.term + value).width + 12 * U > INNER;
      ctx.font = font(500, size, look.body);
      text(line.term, PAD, y, look.text2);
      if (stacked) y += 20 * U;
      ctx.font = font(700, size, look.body);
      if (ctx.measureText(value).width > INNER) {
        text(fit(ctx, line.value, INNER), WIDTH - PAD, y, look.text, "right");
        y += 20 * U;
        text(line.more, WIDTH - PAD, y, look.text, "right");
      } else {
        text(value, WIDTH - PAD, y, look.text, "right");
      }
      y += size * U * 1.3 + 12 * U;
    }
    rule(y);
  }

  // when it was made, and what to go by after that; and where 两清 lives
  y += 22 * U;
  ctx.font = font(400, 14, look.body);
  for (const line of wrap(ctx, p.asOf, INNER, 4)) {
    text(line, PAD, y, look.text2);
    y += 14 * U * 1.5;
  }
  y += 16 * U;
  if (draw) scanBand(ctx, p, look, y);
  return Math.ceil(y + 20 * U + CODE + PAD);
}

/** The picture on a canvas of its own, once the page's fonts have loaded (or a few seconds have passed). */
export async function paint(p: Picture, look: Look): Promise<HTMLCanvasElement> {
  await fontsFor(look);
  const scratch = document.createElement("canvas").getContext("2d");
  if (!scratch) throw new Error("no canvas");
  const height = layout(scratch, p, look, false);
  const canvas = document.createElement("canvas");
  canvas.width = WIDTH;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("no canvas");
  ctx.fillStyle = look.bg;
  ctx.fillRect(0, 0, WIDTH, height);
  // the room's light, from the top, as the page has it
  const glow = ctx.createRadialGradient(WIDTH / 2, -WIDTH * 0.2, 0, WIDTH / 2, -WIDTH * 0.2, WIDTH * 0.9);
  glow.addColorStop(0, look.amber);
  glow.addColorStop(1, look.bg);
  ctx.globalAlpha = 0.14;
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, WIDTH, Math.min(height, WIDTH));
  ctx.globalAlpha = 1;
  layout(ctx, p, look, true);
  return canvas;
}

/** The canvas as a PNG. */
export const pngOf = (canvas: HTMLCanvasElement): Promise<Blob> => new Promise((done, fail) => canvas.toBlob((b) => (b ? done(b) : fail(new Error("no picture"))), "image/png"));

/** 两清时刻's picture: a poster, 4 by 5, the size a chat shows a photo at its best. */
export const MOMENT_HEIGHT = 1350;

/**
 * 两清时刻's picture (moment.ts says what is on it), on a canvas of its own: the room's night and
 * light as on 结清图, the 两清 seal in the middle in red ink, tilted as a hand stamps it, the ink
 * uneven the way a seal leaves it (the grain from the ledger's id, so a ledger's seal is always the
 * same), then the ledger's name, what it came to, the days it ran, and where 两清 lives.
 */
export async function paintMoment(m: Moment, look: Look): Promise<HTMLCanvasElement> {
  const faces = [font(700, 13, look.display), font(800, 26, look.display), font(800, 76, look.display), font(700, 19, look.display), font(700, 18, look.body), font(500, 16, look.body), font(600, 13, look.body)];
  const loading = Promise.all(faces.map((f) => document.fonts.load(f, `${m.seal.zh} ${m.seal.en} ${m.name} $0.`).catch(() => []))).then(() => document.fonts.ready);
  await Promise.race([loading, new Promise((done) => setTimeout(done, 3000))]);
  const canvas = document.createElement("canvas");
  canvas.width = WIDTH;
  canvas.height = MOMENT_HEIGHT;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("no canvas");
  ctx.fillStyle = look.bg;
  ctx.fillRect(0, 0, WIDTH, MOMENT_HEIGHT);
  const glow = ctx.createRadialGradient(WIDTH / 2, -WIDTH * 0.2, 0, WIDTH / 2, -WIDTH * 0.2, WIDTH * 1.1);
  glow.addColorStop(0, look.amber);
  glow.addColorStop(1, look.bg);
  ctx.globalAlpha = 0.16;
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, WIDTH, MOMENT_HEIGHT);
  ctx.globalAlpha = 1;
  ctx.textBaseline = "middle";
  ctx.textAlign = "center";
  const mid = WIDTH / 2;

  // the mark, in the tool's light
  ctx.font = font(700, 13, look.display);
  ctx.fillStyle = look.amber;
  ctx.fillText(m.mark, mid, PAD + 8 * U);

  // the seal, on a canvas of its own so its ink can be made uneven, then set down tilted
  const R = 88 * U;
  const seal = document.createElement("canvas");
  seal.width = seal.height = 2 * R + 8 * U;
  const s = seal.getContext("2d");
  if (!s) throw new Error("no canvas");
  const c = seal.width / 2;
  s.strokeStyle = look.ink;
  s.fillStyle = look.ink;
  s.lineWidth = 5 * U;
  s.beginPath();
  s.arc(c, c, R - 2.5 * U, 0, Math.PI * 2);
  s.stroke();
  s.lineWidth = 1.5 * U;
  s.beginPath();
  s.arc(c, c, R - 11 * U, 0, Math.PI * 2);
  s.stroke();
  s.textAlign = "center";
  s.textBaseline = "middle";
  // (两清 as big as the inner ring takes, whatever face the phone draws Chinese in)
  let size = 70;
  s.font = font(800, size, look.display);
  while (size > 30 && s.measureText(m.seal.zh).width > 1.45 * R) s.font = font(800, (size -= 2), look.display);
  s.fillText(m.seal.zh, c, c - 10 * U);
  s.font = font(700, 17, look.display);
  s.fillText(fit(s, m.seal.en, 1.3 * R), c, c + 46 * U);
  // (the grain: specks the ink didn't reach, more of them toward the edge, as a seal pressed by hand)
  let seed = m.grain || 1;
  const next = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32);
  s.globalCompositeOperation = "destination-out";
  for (let i = 0; i < 420; i++) {
    const a = next() * Math.PI * 2;
    const r = Math.sqrt(next()) * R;
    s.globalAlpha = 0.12 + next() * 0.5 * (r / R) ** 2;
    s.beginPath();
    s.arc(c + Math.cos(a) * r, c + Math.sin(a) * r, (0.25 + next() * 0.75) * U, 0, Math.PI * 2);
    s.fill();
  }
  s.globalAlpha = 1;
  s.globalCompositeOperation = "source-over";
  const sealY = PAD + 30 * U + R;
  ctx.save();
  ctx.translate(mid, sealY);
  ctx.rotate((-9 * Math.PI) / 180);
  ctx.globalAlpha = 0.94;
  ctx.drawImage(seal, -c, -c);
  ctx.restore();

  // the ledger's name, and what it came to
  let y = sealY + R + 30 * U;
  ctx.font = font(800, 26, look.display);
  ctx.fillStyle = look.text;
  ctx.fillText(fit(ctx, m.name, INNER), mid, y);
  y += 36 * U;
  ctx.font = font(700, 18, look.body);
  ctx.fillText(fit(ctx, m.lines[0], INNER), mid, y);
  y += 28 * U;
  ctx.font = font(500, 16, look.body);
  ctx.fillStyle = look.text2;
  for (const line of m.lines.slice(1)) {
    ctx.fillText(fit(ctx, line, INNER), mid, y);
    y += 24 * U;
  }
  if (m.days) {
    ctx.fillStyle = look.text3;
    ctx.fillText(fit(ctx, m.days, INNER), mid, y);
  }

  // where 两清 lives, at the foot
  ctx.font = font(600, 13, look.body);
  ctx.fillStyle = look.text3;
  ctx.fillText(m.site, mid, MOMENT_HEIGHT - PAD);
  return canvas;
}

/** 账本回顾's picture: 3 by 4, a little taller than 两清时刻's, for its four lines. */
export const REVIEW_HEIGHT = 1440;

/**
 * 账本回顾's picture (review.ts, reviewPicture, says what is on it): the room's night with the tool's
 * light at the top, as on 两清时刻's; the ledger's name and its days, what it all came to and each
 * one's part, then four lines (where it went, the dearest day, the dearest thing, who paid most),
 * each under a rule, how few transfers square it (in the seal's red ink once they are all made),
 * and where 两清 lives.
 */
export async function paintReview(p: ReviewPicture, look: Look): Promise<HTMLCanvasElement> {
  const faces = [font(700, 13, look.display), font(800, 26, look.display), font(800, 60, look.display), font(700, 20, look.display), font(500, 15, look.body), font(600, 12, look.body), font(700, 17, look.body), font(600, 13, look.body)];
  const loading = Promise.all(faces.map((f) => document.fonts.load(f, `${p.name} ${p.spent} ${p.mark}`).catch(() => []))).then(() => document.fonts.ready);
  await Promise.race([loading, new Promise((done) => setTimeout(done, 3000))]);
  const canvas = document.createElement("canvas");
  canvas.width = WIDTH;
  canvas.height = REVIEW_HEIGHT;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("no canvas");
  ctx.fillStyle = look.bg;
  ctx.fillRect(0, 0, WIDTH, REVIEW_HEIGHT);
  const glow = ctx.createRadialGradient(WIDTH / 2, -WIDTH * 0.2, 0, WIDTH / 2, -WIDTH * 0.2, WIDTH * 1.1);
  glow.addColorStop(0, look.amber);
  glow.addColorStop(1, look.bg);
  ctx.globalAlpha = 0.16;
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, WIDTH, REVIEW_HEIGHT);
  ctx.globalAlpha = 1;
  ctx.textBaseline = "middle";
  ctx.textAlign = "center";
  const mid = WIDTH / 2;

  // the mark, the ledger's name and its days
  ctx.font = font(700, 13, look.display);
  ctx.fillStyle = look.amber;
  ctx.fillText(fit(ctx, p.mark, INNER), mid, PAD + 8 * U);
  ctx.font = font(800, 26, look.display);
  ctx.fillStyle = look.text;
  ctx.fillText(fit(ctx, p.name, INNER), mid, PAD + 44 * U);
  ctx.font = font(500, 15, look.body);
  ctx.fillStyle = look.text2;
  ctx.fillText(fit(ctx, p.days, INNER), mid, PAD + 72 * U);

  // what it all came to (as big as fits), and each one's part
  let size = 60;
  ctx.font = font(800, size, look.display);
  while (size > 30 && ctx.measureText(p.spent).width > INNER) ctx.font = font(800, (size -= 2), look.display);
  ctx.fillStyle = look.text;
  ctx.fillText(p.spent, mid, PAD + 126 * U);
  ctx.font = font(500, 15, look.body);
  ctx.fillStyle = look.text2;
  ctx.fillText(fit(ctx, p.each, INNER), mid, PAD + 166 * U);

  // four lines, each under a rule: what it is, small; then what it came to
  ctx.textAlign = "left";
  let y = PAD + 198 * U;
  for (const row of p.rows) {
    ctx.fillStyle = look.line;
    ctx.fillRect(PAD, y, INNER, U);
    ctx.font = font(600, 12, look.body);
    ctx.fillStyle = look.text3;
    ctx.fillText(fit(ctx, row.label, INNER), PAD, y + 14 * U);
    ctx.fillStyle = look.text;
    if (row.parts) {
      // where it went: each kind and its share whole (U8 #18): smaller rather than cut, and down to 12
      // (36px, over the poster's 30px floor); still too long, a whole kind is left out, never half of one
      let shown = row.parts;
      let size = 17;
      const line = () => shown.join(" · ");
      ctx.font = font(700, size, look.body);
      while (ctx.measureText(line()).width > INNER && size > 12) ctx.font = font(700, --size, look.body);
      while (ctx.measureText(line()).width > INNER && shown.length > 1) shown = shown.slice(0, -1);
      ctx.fillText(fit(ctx, line(), INNER), PAD, y + 32 * U);
    } else {
      ctx.font = font(700, 17, look.body);
      ctx.fillText(fit(ctx, row.value, INNER), PAD, y + 32 * U);
    }
    y += 46 * U;
  }

  // how few transfers square it, in the seal's ink once they are all made; and where 两清 lives
  ctx.textAlign = "center";
  ctx.font = font(700, 20, look.display);
  ctx.fillStyle = p.square ? look.ink : look.text;
  ctx.fillText(fit(ctx, p.end, INNER), mid, y + 26 * U);
  ctx.font = font(600, 13, look.body);
  ctx.fillStyle = look.text3;
  ctx.fillText(p.site, mid, REVIEW_HEIGHT - 18 * U);
  return canvas;
}
