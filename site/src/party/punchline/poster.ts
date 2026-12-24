import QRCode from "qrcode";
import { recapLink } from "../../games/recapPoster";
import type { Lang } from "../../i18n";
import { ART } from "../../lib/art";
import { nudge, wordsOf } from "./show/words";

/**
 * 神回复's poster: the night's best line, as large as it goes, the way it looked on the stage (two bands of
 * color, the prompt in its bubble, the comedian who said it), with whoever wrote it, who took the
 * golden mic, and a code to come and try. Three by four. Drawn on this phone; it goes nowhere until its
 * owner sends it (Keepsake.tsx).
 */
export type Poster = {
  lang: Lang;
  prompt: string;
  line: string;
  /** what it says in the other language, if the table had that */
  gloss?: string;
  /** who wrote it, their color, and how it went down (6/6 票) */
  by: { name: string; color: string; mark: string };
  /** every vote: it wears the sticker */
  sweep: boolean;
  /** who took the golden mic, with the points */
  king: { name: string; score: string } | null;
  /** the day */
  day: string;
  /** which of the two colors it stands on */
  side: 0 | 1;
};

/** How 小红书 and 朋友圈 show a picture whole. */
export const W = 1080;
export const H = 1440;
const EDGE = 64;
const INK = "#0e0c22";
const MOON = "#f5f4fd";
const SIDES = ["#e765f0", "#31b9ff"];
/** The line between the two colors, at the left and the right edge. */
const CUT = [1050, 962];

const HAN = /[\u3000-\u9fff\uff00-\uffef]/;

/** The words on as many lines as they need at this width. */
function wrap(c: CanvasRenderingContext2D, bits: string[], width: number): string[] {
  const out: string[] = [];
  let row = "";
  for (const b of bits) {
    if (row && c.measureText((row + b).trimEnd()).width > width) {
      out.push(row.trimEnd());
      row = b.trimStart();
    } else row += b;
  }
  if (row.trim()) out.push(row.trimEnd());
  return out;
}

/** Set as large as fits the box, with lines of about the same length. */
function set(c: CanvasRenderingContext2D, text: string, font: (px: number) => string, w: number, h: number, max: number, min: number, lead: number) {
  const bits = wordsOf(text);
  let px = max;
  let rows: string[] = [];
  for (; px >= min; px -= 2) {
    c.font = font(px);
    rows = wrap(c, bits, w);
    if (rows.length * px * lead <= h && rows.every((r) => c.measureText(r).width <= w + 1)) break;
  }
  px = Math.max(px, min);
  c.font = font(px);
  // the same number of lines, on the narrowest width that still gives it: no single character left on the last
  let lo = w * 0.4;
  let hi = w;
  for (let i = 0; i < 12; i++) {
    const mid = (lo + hi) / 2;
    if (wrap(c, bits, mid).length <= rows.length) hi = mid;
    else lo = mid;
  }
  return { px, rows: wrap(c, bits, hi), lead: px * lead };
}

const picture = (name: string) =>
  new Promise<HTMLImageElement | null>((done) => {
    const img = new Image();
    img.onload = () => done(img);
    img.onerror = () => done(null);
    img.src = `${ART}/show/${name}.webp`;
  });

/** Words cut to a width, with an ellipsis (whole letters: a name can be an emoji several long). */
function cut(c: CanvasRenderingContext2D, text: string, width: number): string {
  if (c.measureText(text).width <= width) return text;
  const letters = "Segmenter" in Intl ? Array.from(new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(text), (s) => s.segment) : Array.from(text);
  while (letters.length > 1 && c.measureText(letters.join("") + "…").width > width) letters.pop();
  return letters.join("") + "…";
}

export async function paintPoster(p: Poster): Promise<HTMLCanvasElement> {
  const zh = p.lang === "zh";
  const css = getComputedStyle(document.documentElement);
  const display = css.getPropertyValue("--font-display").trim() || "sans-serif";
  const body = css.getPropertyValue("--font-text").trim() || "sans-serif";
  const all = `${p.prompt}${p.line}${p.gloss ?? ""}${p.by.name}${p.by.mark}0123456789/`;
  await Promise.all([document.fonts.load(`900 100px ${display}`, all), document.fonts.load(`900 100px ${body}`, all), document.fonts.load(`700 40px ${body}`, all)]).catch(() => undefined);
  const [comic, word, mic] = await Promise.all([picture(p.side ? "b-win" : "a-win"), picture(`word-${p.lang}`), picture("mic")]);

  const cv = document.createElement("canvas");
  cv.width = W;
  cv.height = H;
  const c = cv.getContext("2d")!;
  const heavy = (px: number) => `900 ${px}px ${body}`;
  // (Apple's Chinese face stops at semibold: a thin outline in the same color makes up the weight, as in show.css)
  const apple = typeof CSS !== "undefined" && CSS.supports("font", "-apple-system-body");
  const say = (text: string, x: number, y: number, px: number) => {
    c.fillText(text, x, y);
    if (!apple || !HAN.test(text)) return;
    c.lineWidth = px * 0.014;
    c.lineJoin = "round";
    c.strokeStyle = c.fillStyle;
    c.strokeText(text, x, y);
  };

  // the two colors, and the light on them
  c.fillStyle = SIDES[p.side];
  c.fillRect(0, 0, W, H);
  const glow = c.createRadialGradient(200, 0, 60, 200, 0, 1000);
  glow.addColorStop(0, "rgba(255, 255, 255, 0.3)");
  glow.addColorStop(1, "rgba(255, 255, 255, 0)");
  c.fillStyle = glow;
  c.fillRect(0, 0, W, CUT[0]);
  const band = (dy: number, fill: string) => {
    c.fillStyle = fill;
    c.beginPath();
    c.moveTo(0, CUT[0] + dy);
    c.lineTo(W, CUT[1] + dy);
    c.lineTo(W, H);
    c.lineTo(0, H);
    c.fill();
  };
  band(-14, INK);
  band(0, SIDES[1 - p.side]);

  // the game and the day, across the top
  c.textBaseline = "alphabetic";
  c.fillStyle = INK;
  c.textAlign = "left";
  c.font = `900 40px ${display}`;
  const game = zh ? "神回复" : "PUNCHLINE";
  say(game, EDGE, 96, 40);
  const after = EDGE + c.measureText(game).width + 22;
  c.font = `800 30px ${body}`;
  c.fillText("changle.ca", after, 94);
  c.textAlign = "right";
  c.font = `800 30px ${body}`;
  c.fillText(p.day, W - EDGE, 94);

  // the prompt, in its bubble
  c.textAlign = "center";
  const ask = set(c, p.prompt, heavy, W - 2 * EDGE - 90, 150, 50, 32, 1.24);
  const widest = Math.max(...ask.rows.map((r) => c.measureText(r).width));
  const bw = Math.min(W - 2 * EDGE, widest + 90);
  const bh = ask.rows.length * ask.lead + 52;
  const by = 138;
  c.fillStyle = MOON;
  c.beginPath();
  c.roundRect((W - bw) / 2, by, bw, bh, 40);
  c.fill();
  c.beginPath();
  c.moveTo((W - bw) / 2 + 60, by + bh - 4);
  c.lineTo((W - bw) / 2 + 112, by + bh - 4);
  c.lineTo((W - bw) / 2 + 66, by + bh + 38);
  c.fill();
  c.fillStyle = INK;
  ask.rows.forEach((r, i) => say(r, W / 2 + nudge(r) * ask.px, by + 26 + ask.lead * (i + 0.5) + ask.px * 0.35, ask.px));

  // the line itself
  const top = by + bh + 44;
  const foot = CUT[1] - 226;
  const small = (px: number) => `700 ${px}px ${body}`;
  const under = p.gloss ? set(c, p.gloss, small, W - 2 * EDGE - 40, 116, 44, 34, 1.28) : null;
  const below = under ? under.rows.length * under.lead + 26 : 0;
  const line = set(c, p.line, heavy, W - 2 * EDGE, foot - top - below, 190, 44, 1.2);
  const start = top + (foot - top - below - line.rows.length * line.lead) / 2;
  line.rows.forEach((r, i) => say(r, W / 2 + nudge(r) * line.px, start + line.lead * (i + 0.5) + line.px * 0.35, line.px));
  if (under) {
    c.font = small(under.px);
    under.rows.forEach((r, i) => c.fillText(r, W / 2 + nudge(r) * under.px, start + line.rows.length * line.lead + 26 + under.lead * (i + 0.5) + under.px * 0.35));
  }

  // who said it: the comedian on the line, and their name beside
  if (comic) c.drawImage(comic, EDGE - 26, CUT[0] - 268, 262, 262);
  const nx = EDGE + 250;
  c.textAlign = "left";
  c.font = heavy(46);
  const name = cut(c, p.by.name, 380);
  const nw = c.measureText(name).width + 60;
  c.fillStyle = INK;
  c.beginPath();
  c.roundRect(nx, CUT[0] - 212, nw, 76, 38);
  c.fill();
  c.fillStyle = MOON;
  say(name, nx + 30, CUT[0] - 157, 46);
  c.fillStyle = INK;
  c.font = `800 34px ${body}`;
  c.fillText(p.by.mark, nx + 30, CUT[0] - 92);

  // below: tonight's golden mic, and the way in
  const qr = QRCode.create(recapLink("punchline"), { errorCorrectionLevel: "M" });
  const n = qr.modules.size;
  // (whole pixels to a dot, so no hairlines run through it)
  const u = Math.round(226 / n);
  const side = u * n;
  const qx = W - EDGE - side;
  const qy = H - EDGE - side - 44;
  c.fillStyle = "#ffffff";
  c.beginPath();
  c.roundRect(qx - 18, qy - 18, side + 36, side + 36, 26);
  c.fill();
  c.fillStyle = INK;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (qr.modules.get(y, x)) c.fillRect(qx + x * u, qy + y * u, u, u);
  c.textAlign = "center";
  c.font = `800 28px ${body}`;
  c.fillText(zh ? "扫码，你也来一句" : "Scan. Your turn.", qx + side / 2, qy + side + 58);

  if (p.king) {
    if (mic) c.drawImage(mic, EDGE, H - EDGE - 262, 148, 262);
    c.textAlign = "left";
    const kx = EDGE + 172;
    const kw = qx - 40 - kx;
    c.font = `800 32px ${body}`;
    c.fillText(zh ? "今晚的金话筒" : "Tonight's golden mic", kx, H - EDGE - 176);
    let px = 74;
    do c.font = heavy(px);
    while (c.measureText(p.king.name).width > kw && (px -= 2) > 40);
    say(cut(c, p.king.name, kw), kx, H - EDGE - 92, px);
    c.font = `900 40px ${display}`;
    c.fillText(p.king.score, kx, H - EDGE - 34);
  }

  // every single vote: the sticker, across the line
  if (p.sweep && word) {
    c.save();
    const w = zh ? 400 : 440;
    const h = (word.height / word.width) * w;
    c.translate(W - EDGE - w / 2 + 20, CUT[1] - 36);
    c.rotate(-0.09);
    c.shadowColor = "rgba(14, 12, 34, 0.45)";
    c.shadowBlur = 26;
    c.shadowOffsetY = 12;
    c.drawImage(word, -w / 2, -h / 2, w, h);
    c.restore();
  }
  return cv;
}

export const pictureOf = (cv: HTMLCanvasElement) => new Promise<Blob>((done, fail) => cv.toBlob((b) => (b ? done(b) : fail(new Error("no picture"))), "image/jpeg", 0.93));
