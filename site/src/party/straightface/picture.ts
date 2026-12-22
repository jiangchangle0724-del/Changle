/**
 * Tonight's dictionary, drawn on a canvas: a page of it in its cover, everyone at the table an entry, the
 * words the table learned under them, and a code to come and play. 1080 wide, as tall as it needs and never
 * shorter than 3:4 (the shape Xiaohongshu shows whole). Drawn in the phone; nothing is sent anywhere until
 * the player shares it. Loaded only when asked for (it brings the QR code maker with it).
 */
import QRCode from "qrcode";
import { art } from "../../lib/art";
import { THING } from "./things";

export type NightPage = {
  lang: "zh" | "en";
  game: string;
  title: string;
  date: string;
  people: { name: string; kind: string; means: string; use: string; score: string; color: string; first: boolean }[];
  words: { main: string; sub: string; means: string }[];
  wordsHeading: string;
  scan: string;
  /** the game in one line, for whoever sees the picture and wasn't there */
  about: string;
  url: string;
  site: string;
  gel: string;
};

type Ctx = CanvasRenderingContext2D;
const W = 1080;
const EDGE = 44; // the cover's border round the page
const PAD = 84; // the page's margin, to its red line's right
const RIGHT = 60;
const SERIF = '"Iowan Old Style", "Palatino Linotype", Georgia, "Songti SC", STSong, "Noto Serif SC", "Noto Serif CJK SC", "Source Han Serif SC", SimSun, serif';
const INK = "#2b2140";
const INK2 = "#6d6183";
const RED = "#c8302f";
const RULE = "#d8c59b";
const PAPER = "#fdf3dc";
const GOLD = "#ffd479";

function load(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`picture: ${src}`));
    img.src = src;
  });
}

/** Chinese punctuation that may not start a line: it stays at the end of the one before. */
const NO_START = /^[，。、；：！？）」』”’》〉…,.;:!?)\]]/;

/** Lines of text no wider than `max`: Chinese breaks between characters, English between words. */
export function wrap(ctx: Ctx, text: string, max: number): string[] {
  const tokens = text.match(/[⺀-鿿豈-﫿　-〿＀-￯]|[^\s⺀-鿿豈-﫿　-〿＀-￯]+|\s+/g) ?? [];
  const lines: string[] = [];
  let line = "";
  for (const tk of tokens) {
    const next = line + tk;
    if (!line.trim() || ctx.measureText(next).width <= max || NO_START.test(tk)) {
      line = next;
      continue;
    }
    lines.push(line.trimEnd());
    line = tk.trimStart();
  }
  if (line.trim()) lines.push(line.trimEnd());
  // a single word wider than the line (a long English word): cut it by letters
  return lines.flatMap((l) => {
    if (ctx.measureText(l).width <= max) return [l];
    const out: string[] = [];
    let part = "";
    for (const ch of l) {
      if (part && ctx.measureText(part + ch).width > max) {
        out.push(part);
        part = "";
      }
      part += ch;
    }
    return part ? [...out, part] : out;
  });
}

function fit(ctx: Ctx, text: string, font: (px: number) => string, max: number, start: number, min: number) {
  let px = start;
  for (; px > min; px -= 2) {
    ctx.font = font(px);
    if (ctx.measureText(text).width <= max) break;
  }
  ctx.font = font(px);
  return px;
}

export async function drawNight(p: NightPage): Promise<HTMLCanvasElement> {
  const css = getComputedStyle(document.documentElement);
  const body = css.getPropertyValue("--font-text").trim() || "sans-serif";
  const display = css.getPropertyValue("--font-display").trim() || "sans-serif";
  const [paper, cap, toy] = await Promise.all([load(THING.page), load(THING.mortar), load(art("hero", "straightface"))]);

  const X = EDGE + PAD;
  const inner = W - EDGE - RIGHT - X;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = 10;
  let ctx = canvas.getContext("2d")!;

  // measured and drawn by the same steps: once without ink to learn how tall it is, then for real
  const page = (ink: boolean): number => {
    const put = (s: string, x: number, y: number) => ink && ctx.fillText(s, x, y);
    const line = (y: number, w = 2, color = RULE) => {
      if (!ink) return;
      ctx.fillStyle = color;
      ctx.fillRect(X, y, inner, w);
    };
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
    let y = EDGE + 118;
    ctx.fillStyle = INK;
    // (a curly apostrophe out of a Chinese font is as wide as a character)
    const title = p.title.replace("’", "'");
    fit(ctx, title, (px) => `900 ${px}px ${SERIF}`, inner - 250, 92, 54);
    put(title, X, y);
    // 骰子团子 with its book, sitting on the line under the title
    if (ink) ctx.drawImage(toy, X + inner - 232, y - 142, 250, 250);
    y += 54;
    ctx.fillStyle = INK2;
    ctx.font = `600 30px ${body}`;
    put(`${p.game} · ${p.date}`, X, y);
    y += 34;
    line(y, 4);
    line(y + 9, 2);
    y += 26;

    p.people.forEach((x, i) => {
      const top = y;
      y += 78;
      // their colour, as a bookmark at the page's edge
      if (ink) {
        ctx.fillStyle = x.color;
        ctx.beginPath();
        ctx.moveTo(W - EDGE + 6, y - 44);
        ctx.lineTo(W - EDGE - 40, y - 44);
        ctx.lineTo(W - EDGE - 26, y - 22);
        ctx.lineTo(W - EDGE - 40, y);
        ctx.lineTo(W - EDGE + 6, y);
        ctx.closePath();
        ctx.fill();
      }
      ctx.font = `700 30px ${body}`;
      const sw = ctx.measureText(x.score).width;
      ctx.fillStyle = INK;
      fit(ctx, x.name, (px) => `900 ${px}px ${SERIF}`, inner - sw - 180, 58, 30);
      put(x.name, X, y);
      const nw = ctx.measureText(x.name).width;
      if (x.first && ink) ctx.drawImage(cap, X - 34, y - 104, 84, 84 * (cap.naturalHeight / cap.naturalWidth));
      ctx.fillStyle = INK2;
      ctx.font = `italic 500 30px ${SERIF}`;
      put(p.lang === "zh" ? `〔${x.kind}〕` : x.kind, X + nw + 16, y);
      ctx.fillStyle = RED;
      ctx.font = `700 30px ${body}`;
      put(x.score, X + inner - sw - 24, y);
      y += 54;
      ctx.fillStyle = INK;
      ctx.font = `600 34px ${body}`;
      for (const l of wrap(ctx, x.means, inner - 10)) {
        put(l, X, y);
        y += 48;
      }
      ctx.fillStyle = INK2;
      ctx.font = `400 30px ${body}`;
      for (const l of wrap(ctx, x.use, inner - 10)) {
        put(l, X, y);
        y += 44;
      }
      y += 6;
      if (i < p.people.length - 1) line(y);
      void top;
    });

    // the words
    y += 40;
    if (ink) {
      ctx.fillStyle = INK;
      ctx.fillRect(X, y, inner, 58);
      ctx.fillStyle = PAPER;
      ctx.font = `700 30px ${body}`;
      ctx.fillText(p.wordsHeading, X + 22, y + 40);
    }
    y += 58 + 14;
    for (const w of p.words) {
      y += 50;
      ctx.fillStyle = INK;
      const px = fit(ctx, w.main, (k) => `900 ${k}px ${SERIF}`, inner, 40, 24);
      put(w.main, X, y);
      const mw = ctx.measureText(w.main).width;
      ctx.fillStyle = INK2;
      ctx.font = `italic 400 ${Math.min(28, px)}px ${SERIF}`;
      if (w.sub && mw + 18 + ctx.measureText(w.sub).width <= inner) put(w.sub, X + mw + 18, y);
      y += 44;
      ctx.fillStyle = INK2;
      ctx.font = `400 28px ${body}`;
      for (const l of wrap(ctx, w.means, inner)) {
        put(l, X, y);
        y += 41;
      }
      y += 4;
    }
    return y;
  };

  const FOOT = 300;
  const need = page(false) + 30 + FOOT;
  const H = Math.max(1440, Math.ceil(need));
  canvas.height = H;
  ctx = canvas.getContext("2d")!;

  // the cover, and the page in it
  ctx.fillStyle = p.gel;
  ctx.fillRect(0, 0, W, H);
  const sheen = ctx.createLinearGradient(0, 0, W, H);
  sheen.addColorStop(0, "rgba(255,255,255,0.28)");
  sheen.addColorStop(0.35, "rgba(255,255,255,0)");
  sheen.addColorStop(1, "rgba(20,8,60,0.5)");
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 4;
  ctx.strokeRect(16, 16, W - 32, H - 32);
  ctx.save();
  ctx.shadowColor = "rgba(12,6,34,0.55)";
  ctx.shadowBlur = 30;
  ctx.shadowOffsetY = 10;
  ctx.fillStyle = PAPER;
  ctx.fillRect(EDGE, EDGE, W - EDGE * 2, H - EDGE * 2);
  ctx.restore();
  ctx.globalCompositeOperation = "multiply";
  ctx.drawImage(paper, EDGE, EDGE, W - EDGE * 2, H - EDGE * 2);
  ctx.globalCompositeOperation = "source-over";
  ctx.fillStyle = "rgba(200,48,47,0.4)";
  ctx.fillRect(X - 34, EDGE, 3, H - EDGE * 2);

  page(true);

  // the way in: a code to scan, and the address
  const fy = H - EDGE - 236;
  ctx.fillStyle = RULE;
  ctx.fillRect(X, fy - 34, inner, 4);
  ctx.fillRect(X, fy - 25, inner, 2);
  const qr = QRCode.create(p.url, { errorCorrectionLevel: "M" });
  const n = qr.modules.size;
  const cell = Math.floor(196 / n);
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(X, fy, cell * n + 24, cell * n + 24);
  ctx.fillStyle = INK;
  for (let row = 0; row < n; row++) for (let col = 0; col < n; col++) if (qr.modules.get(row, col)) ctx.fillRect(X + 12 + col * cell, fy + 12 + row * cell, cell, cell);
  const fx = X + cell * n + 24 + 40;
  ctx.fillStyle = INK;
  const room = X + inner - fx;
  fit(ctx, p.scan, (px) => `800 ${px}px ${display}`, room, 46, 28);
  ctx.fillText(p.scan, fx, fy + 50);
  ctx.fillStyle = INK2;
  ctx.font = `500 28px ${body}`;
  let ly = fy + 98;
  for (const l of wrap(ctx, p.about, room).slice(0, 2)) {
    ctx.fillText(l, fx, ly);
    ly += 40;
  }
  ctx.fillStyle = INK;
  ctx.font = `700 32px ${body}`;
  ctx.fillText(p.site, fx, Math.max(ly + 10, fy + 170));
  return canvas;
}
