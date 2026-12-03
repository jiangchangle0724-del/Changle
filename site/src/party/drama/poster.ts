/**
 * 戏精大赏's poster of the night (Steve on Dec 2: 战报海报): the curtains, the night in numbers,
 * the best actor with the trophy, every award, the top of the scores, and a code to come and play.
 * Drawn on a canvas in the phone (or on the big screen), nothing sent anywhere until a player
 * shares it: 1080 wide, as tall as the awards need and never shorter than 3:4. Colours and fonts
 * are the site's own, read off its tokens. Loaded only when the poster is asked for (it brings the
 * QR code maker with it).
 */
import QRCode from "qrcode";
import { ROSE, standalone, TOMATO } from "./props";

export type Poster = {
  lang: "zh" | "en";
  title: string;
  subtitle: string;
  date: string;
  /** the night in numbers: acts, actors, roses, tomatoes */
  numbers: string;
  /** best actor, when there was one: their initial on their colour, the award, the line under it */
  star: { name: string; initial: string; color: string; label: string; note: string } | null;
  awards: { icon: "trophy" | "rose" | "tomato" | "culprit" | "innocent"; label: string; names: string; note: string }[];
  board: { place: number; name: string; score: string }[];
  boardHead: string;
  scan: string;
  /** where the code leads, and the address printed beside it */
  url: string;
  site: string;
  art: { stage: string; curtain: string; trophy: string; culprit: string; innocent: string };
  /** the game's own light */
  gel: string;
  file: string;
};

const W = 1080;
const PAD = 72;
/** 3:4 */
const MIN_H = 1440;
const INNER = W - PAD * 2;

type Ctx = CanvasRenderingContext2D;

function load(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    // a picture that won't load is left out, the rest is still drawn
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

const svgUrl = (markup: string) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(markup)}`;

/** A rounded rectangle's path. */
function rounded(ctx: Ctx, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** The largest size from `start` down to `min` at which the text fits on one line (cut short below that). */
function fit(ctx: Ctx, text: string, weight: number, family: string, max: number, start: number, min: number): string {
  let size = start;
  for (; size > min; size -= 2) {
    ctx.font = `${weight} ${size}px ${family}`;
    if (ctx.measureText(text).width <= max) return text;
  }
  ctx.font = `${weight} ${min}px ${family}`;
  if (ctx.measureText(text).width <= max) return text;
  let cut = Array.from(text);
  while (cut.length > 1 && ctx.measureText(cut.join("") + "…").width > max) cut = cut.slice(0, -1);
  return cut.join("") + "…";
}

export async function drawPoster(p: Poster): Promise<HTMLCanvasElement> {
  const css = getComputedStyle(document.documentElement);
  const tok = (name: string, fallback: string) => css.getPropertyValue(name).trim() || fallback;
  const C = {
    night: tok("--night", "#0e0c22"),
    card: tok("--dusk-2", "#221f44"),
    text: tok("--color-text", "#f5f4fd"),
    text2: tok("--color-text-2", "#b6b4d0"),
    line: tok("--color-line-soft", "rgba(255,255,255,0.1)"),
    gold: tok("--gel-honey", "#ffcf6b"),
  };
  const display = tok("--font-display", "sans-serif");
  const body = tok("--font-text", "sans-serif");
  const all = [p.title, p.subtitle, p.numbers, p.star?.name ?? "", ...p.awards.map((a) => a.label + a.names + a.note), ...p.board.map((b) => b.name)].join("");
  // the fonts first, or the first poster of the night comes out in the fallback
  try {
    await Promise.all([document.fonts.load(`700 80px ${display}`, all), document.fonts.load(`700 40px ${body}`, all), document.fonts.load(`400 30px ${body}`, all)]);
  } catch {
    /* the fallback fonts draw too */
  }
  const [stage, curtain, trophy, culprit, innocent, rose, tomato] = await Promise.all([
    load(p.art.stage),
    load(p.art.curtain),
    load(p.art.trophy),
    load(p.art.culprit),
    load(p.art.innocent),
    load(svgUrl(standalone(ROSE))),
    load(svgUrl(standalone(TOMATO))),
  ]);
  const icons = { trophy, culprit, innocent, rose, tomato };

  const TOP = 380;
  const STAR_H = p.star ? 300 : 0;
  const ROW = 150;
  const awardsH = p.awards.length ? 70 + p.awards.length * ROW : 0;
  const BROW = 64;
  const boardH = p.board.length ? 70 + p.board.length * BROW : 0;
  const FOOT = 330;
  const H = Math.max(MIN_H, Math.ceil(TOP + STAR_H + (STAR_H ? 48 : 0) + awardsH + (boardH ? 40 + boardH : 0) + FOOT + PAD));

  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;
  ctx.textBaseline = "alphabetic";

  // the house: night, the empty stage behind, the velvet curtains drawn back on either side
  ctx.fillStyle = C.night;
  ctx.fillRect(0, 0, W, H);
  if (stage) {
    ctx.globalAlpha = 0.5;
    ctx.drawImage(stage, 0, 0, W, (stage.naturalHeight / stage.naturalWidth) * W);
    ctx.globalAlpha = 1;
  }
  const FADE = 860;
  const fade = ctx.createLinearGradient(0, 0, 0, FADE);
  fade.addColorStop(0, "rgba(0,0,0,0)");
  fade.addColorStop(0.45, "rgba(0,0,0,0)");
  fade.addColorStop(1, C.night);
  ctx.fillStyle = fade;
  ctx.fillRect(0, 0, W, FADE);
  ctx.fillStyle = C.night;
  ctx.fillRect(0, FADE, W, H - FADE);
  if (curtain) {
    const ch = 1100;
    const cw = (curtain.naturalWidth / curtain.naturalHeight) * ch;
    ctx.drawImage(curtain, -cw * 0.42, -40, cw, ch);
    ctx.save();
    ctx.scale(-1, 1);
    ctx.drawImage(curtain, -W - cw * 0.42, -40, cw, ch);
    ctx.restore();
    // the drapes fade into the night as the awards begin
    const under = ctx.createLinearGradient(0, ch - 420, 0, ch - 40);
    under.addColorStop(0, "rgba(0,0,0,0)");
    under.addColorStop(1, C.night);
    ctx.fillStyle = under;
    ctx.fillRect(0, ch - 420, W, 380);
  }
  const glow = ctx.createRadialGradient(W / 2, 0, 0, W / 2, 0, W * 0.7);
  glow.addColorStop(0, p.gel + "55");
  glow.addColorStop(1, p.gel + "00");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, W);

  // the name, the night, the date
  ctx.textAlign = "center";
  ctx.fillStyle = p.gel;
  ctx.fillText(fit(ctx, p.title, 700, display, INNER - 200, p.lang === "zh" ? 104 : 80, 48), W / 2, 158);
  ctx.fillStyle = C.text;
  ctx.font = `700 46px ${body}`;
  ctx.fillText(p.subtitle, W / 2, 232);
  ctx.fillStyle = C.text2;
  ctx.font = `400 30px ${body}`;
  ctx.fillText(p.date, W / 2, 284);
  ctx.fillStyle = C.gold;
  ctx.fillText(fit(ctx, p.numbers, 600, body, INNER - 120, 32, 24), W / 2, 334);
  ctx.textAlign = "left";

  let y = TOP;
  // the best actor, with the trophy
  if (p.star) {
    ctx.fillStyle = C.card;
    ctx.globalAlpha = 0.94;
    rounded(ctx, PAD, y, INNER, STAR_H, 32);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = C.gold;
    ctx.lineWidth = 4;
    rounded(ctx, PAD, y, INNER, STAR_H, 32);
    ctx.stroke();
    const r = 92;
    const cx = PAD + 48 + r;
    const cy = y + STAR_H / 2;
    ctx.fillStyle = p.star.color;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = C.gold;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(cx, cy, r + 8, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = C.night;
    ctx.textAlign = "center";
    ctx.font = `700 ${Math.round(r * 0.95)}px ${display}`;
    ctx.fillText(p.star.initial, cx, cy + r * 0.34);
    ctx.textAlign = "left";
    const tx = cx + r + 48;
    const tw = W - PAD - 40 - 170 - tx;
    if (trophy) ctx.drawImage(trophy, W - PAD - 28 - 170, y + (STAR_H - 170) / 2, 170, 170);
    ctx.fillStyle = C.gold;
    ctx.font = `700 32px ${display}`;
    ctx.fillText(p.star.label, tx, y + 100);
    ctx.fillStyle = C.text;
    ctx.fillText(fit(ctx, p.star.name, 700, body, tw, 64, 34), tx, y + 178);
    ctx.fillStyle = C.text2;
    ctx.font = `400 32px ${body}`;
    ctx.fillText(fit(ctx, p.star.note, 400, body, tw, 32, 24), tx, y + 232);
    y += STAR_H + 48;
  }

  // the other awards
  if (p.awards.length) {
    p.awards.forEach((a) => {
      const cy = y + ROW / 2;
      const img = icons[a.icon];
      if (img) ctx.drawImage(img, PAD, cy - 52, 104, 104);
      const tx = PAD + 104 + 36;
      const tw = W - PAD - tx;
      ctx.fillStyle = p.gel;
      ctx.font = `700 28px ${display}`;
      ctx.fillText(a.label, tx, cy - 30);
      ctx.fillStyle = C.text;
      ctx.fillText(fit(ctx, a.names, 700, body, tw, 42, 26), tx, cy + 18);
      ctx.fillStyle = C.text2;
      ctx.font = `400 28px ${body}`;
      ctx.fillText(a.note, tx, cy + 58);
      y += ROW;
    });
    y += 70;
  }

  // the top of the scores
  if (p.board.length) {
    ctx.fillStyle = C.text2;
    ctx.font = `600 30px ${body}`;
    ctx.fillText(p.boardHead, PAD, y);
    y += 30;
    p.board.forEach((b) => {
      const cy = y + BROW / 2;
      ctx.fillStyle = b.place === 1 ? C.gold : C.text2;
      ctx.font = `700 36px ${display}`;
      ctx.fillText(String(b.place), PAD, cy + 14);
      ctx.fillStyle = C.text;
      ctx.fillText(fit(ctx, b.name, 700, body, INNER - 280, 38, 26), PAD + 64, cy + 14);
      ctx.textAlign = "right";
      ctx.fillStyle = b.place === 1 ? C.gold : C.text;
      ctx.font = `700 36px ${body}`;
      ctx.fillText(b.score, W - PAD, cy + 14);
      ctx.textAlign = "left";
      y += BROW;
    });
  }

  // the way in: a code to scan, and the address
  const fy = H - PAD - 232;
  ctx.strokeStyle = C.line;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(PAD, fy - 48);
  ctx.lineTo(W - PAD, fy - 48);
  ctx.stroke();
  ctx.fillStyle = C.text;
  rounded(ctx, PAD, fy, 232, 232, 24);
  ctx.fill();
  const qr = QRCode.create(p.url, { errorCorrectionLevel: "M" });
  const n = qr.modules.size;
  const cell = Math.floor(200 / n);
  const q0 = PAD + (232 - cell * n) / 2;
  const q1 = fy + (232 - cell * n) / 2;
  ctx.fillStyle = C.night;
  for (let row = 0; row < n; row++) {
    for (let col = 0; col < n; col++) if (qr.modules.get(row, col)) ctx.fillRect(q0 + col * cell, q1 + row * cell, cell, cell);
  }
  const fx = PAD + 232 + 44;
  ctx.fillStyle = C.text;
  ctx.fillText(fit(ctx, p.scan, 700, display, W - PAD - fx, 48, 30), fx, fy + 104);
  ctx.fillStyle = p.gel;
  ctx.font = `600 34px ${body}`;
  ctx.fillText(p.site, fx, fy + 160);
  return canvas;
}
