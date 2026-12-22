/**
 * 戏精大赏's poster of the night (Steve on Dec 2: 战报海报): the whole cast on the stage in the costume
 * of their best part, the first three on the blocks (Dec 22); the best actor, every award, and a code
 * to come and play. Drawn on a canvas in the phone (or on the big screen), nothing sent anywhere until
 * a player shares it: 1080 wide, as tall as the night needs and never shorter than 3:4. The puppets
 * have drawn faces, never anyone's photo: a poster gets passed around. Colours and fonts are the
 * site's own, read off its tokens. Loaded only when the poster is asked for (it brings the QR code
 * maker with it).
 */
import QRCode from "qrcode";
import { svgUrl } from "./puppetArt";

export type Poster = {
  lang: "zh" | "en";
  title: string;
  subtitle: string;
  date: string;
  /** the night in numbers: acts, actors, roses, tomatoes */
  numbers: string;
  /** everyone tonight, most points first: who they are, their place, their points, their puppet (puppetArt.ts, 208 by 294) */
  cast: { name: string; place: number; score: string; puppet: string }[];
  /** best actor, when there was one: the award, who, the line under it */
  star: { name: string; label: string; note: string } | null;
  /** the other awards: a picture's address, what it is, who has it, the line under it */
  awards: { prize: string; label: string; names: string; note: string }[];
  scan: string;
  /** where the code leads, and the address printed beside it */
  url: string;
  site: string;
  art: { stage: string; curtain: string; trophy: string };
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

export function load(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    // a picture that won't load is left out, the rest is still drawn
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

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
export function fit(ctx: Ctx, text: string, weight: number, family: string, max: number, start: number, min: number): string {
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

/** A code to scan, in a square of `size` at (x, y). */
export function drawCode(ctx: Ctx, url: string, x: number, y: number, size: number, ink: string) {
  const qr = QRCode.create(url, { errorCorrectionLevel: "M" });
  const n = qr.modules.size;
  const cell = Math.floor(size / n);
  const x0 = x + Math.round((size - cell * n) / 2);
  const y0 = y + Math.round((size - cell * n) / 2);
  ctx.fillStyle = ink;
  for (let row = 0; row < n; row++) {
    for (let col = 0; col < n; col++) if (qr.modules.get(row, col)) ctx.fillRect(x0 + col * cell, y0 + row * cell, cell, cell);
  }
}

/** The three blocks: how wide, how far apart, and for each place how high it is and how tall its puppet. */
const BLOCK_W = 220;
const BLOCK_GAP = 10;
const BLOCKS = [
  { h: 206, fig: 352 },
  { h: 168, fig: 312 },
  { h: 146, fig: 296 },
];
/** where they stand, on the stage's boards */
const FLOOR = 916;
/** one either side of the blocks; the rest in rows in front */
const SIDE_FIG = 236;
const ROW_FIG = 216;
const PER_ROW = 6;
/** a puppet's picture is 208 by 294 (puppetArt.ts) */
const FIG_W = 208 / 294;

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
    cream: "#fffaf0",
    velvet: "#8e1a2e",
    wine: "#3a0913",
  };
  const display = tok("--font-display", "sans-serif");
  const body = tok("--font-text", "sans-serif");
  const all = [p.title, p.subtitle, p.numbers, p.star?.name ?? "", ...p.awards.map((a) => a.label + a.names + a.note), ...p.cast.map((c) => c.name + c.score)].join("");
  // the fonts first, or the first poster of the night comes out in the fallback
  try {
    await Promise.all([document.fonts.load(`700 80px ${display}`, all), document.fonts.load(`700 40px ${body}`, all), document.fonts.load(`400 30px ${body}`, all)]);
  } catch {
    /* the fallback fonts draw too */
  }
  const [stage, curtain, trophy] = await Promise.all([load(p.art.stage), load(p.art.curtain), load(p.art.trophy)]);
  const figs = await Promise.all(p.cast.map((c) => load(svgUrl(c.puppet))));
  const prizes = await Promise.all(p.awards.map((a) => load(a.prize)));

  const sides = p.cast.length <= 5 ? p.cast.slice(3) : p.cast.slice(3, 5);
  const front = p.cast.slice(3 + sides.length);
  const rows = Math.ceil(front.length / PER_ROW);
  const ROW_H = ROW_FIG + 96;
  const STAR_H = p.star ? 188 : 0;
  const CELL = 132;
  const awardsH = Math.ceil(p.awards.length / 2) * CELL;
  const FOOT = 232;
  // (under the boards: the plaques of whoever stands beside the blocks)
  const afterStage = FLOOR + (sides.length ? 108 : 48);
  const H = Math.max(MIN_H, Math.ceil(afterStage + rows * ROW_H + (STAR_H ? STAR_H + 28 : 0) + (awardsH ? awardsH + 20 : 0) + 60 + FOOT + PAD));

  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;
  ctx.textBaseline = "alphabetic";

  // the house: the stage, its boards where the blocks stand, dark towards the seats
  ctx.fillStyle = C.night;
  ctx.fillRect(0, 0, W, H);
  if (stage) {
    // (the picture's boards end 64% of the way down)
    const sh = (FLOOR + 26) / 0.64;
    const sw = (stage.naturalWidth / stage.naturalHeight) * sh;
    ctx.drawImage(stage, (W - sw) / 2, 0, sw, sh);
  }
  const top = ctx.createLinearGradient(0, 0, 0, 470);
  top.addColorStop(0, "rgba(14,12,34,0.55)");
  top.addColorStop(0.6, "rgba(14,12,34,0.6)");
  top.addColorStop(1, "rgba(14,12,34,0)");
  ctx.fillStyle = top;
  ctx.fillRect(0, 0, W, 470);
  const fade = ctx.createLinearGradient(0, FLOOR - 40, 0, FLOOR + 90);
  fade.addColorStop(0, "rgba(14,12,34,0)");
  fade.addColorStop(1, C.night);
  ctx.fillStyle = fade;
  ctx.fillRect(0, FLOOR - 40, W, 130);
  ctx.fillStyle = C.night;
  ctx.fillRect(0, FLOOR + 90, W, H - FLOOR - 90);
  if (curtain) {
    const ch = 1240;
    const cw = (curtain.naturalWidth / curtain.naturalHeight) * ch;
    const off = -cw * 0.62;
    ctx.drawImage(curtain, off, -30, cw, ch);
    ctx.save();
    ctx.scale(-1, 1);
    ctx.drawImage(curtain, -W + off, -30, cw, ch);
    ctx.restore();
  }

  // the name in the marquee's gold, the night, the numbers
  ctx.textAlign = "center";
  const name = fit(ctx, p.title, 900, display, INNER - 220, p.lang === "zh" ? 128 : 92, 48);
  const gold = ctx.createLinearGradient(0, 74, 0, 200);
  gold.addColorStop(0, C.cream);
  gold.addColorStop(0.65, C.gold);
  gold.addColorStop(1, "#d08a24");
  ctx.save();
  ctx.shadowColor = "rgba(14,12,34,0.9)";
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 5;
  ctx.fillStyle = gold;
  ctx.fillText(name, W / 2, 188);
  ctx.restore();
  ctx.fillStyle = C.text;
  ctx.fillText(fit(ctx, `${p.subtitle} · ${p.date}`, 700, body, INNER - 160, 38, 26), W / 2, 254);
  ctx.fillStyle = C.gold;
  ctx.fillText(fit(ctx, p.numbers, 700, body, INNER - 160, 34, 24), W / 2, 306);

  /** A puppet standing at (cx, foot), `h` tall, in a pool of light. */
  const stand = (i: number, cx: number, foot: number, h: number) => {
    const pool = ctx.createRadialGradient(cx, foot, 0, cx, foot, h * 0.42);
    pool.addColorStop(0, "rgba(255,241,201,0.5)");
    pool.addColorStop(1, "rgba(255,241,201,0)");
    ctx.save();
    ctx.translate(0, foot * 0.84);
    ctx.scale(1, 0.16);
    ctx.fillStyle = pool;
    ctx.fillRect(cx - h * 0.5, foot - h * 0.5, h, h);
    ctx.restore();
    const img = figs[i];
    if (img) ctx.drawImage(img, cx - (h * FIG_W) / 2, foot - h, h * FIG_W, h);
  };
  /** Who that is, under them: their name, the part, their points. */
  const under = (c: Poster["cast"][number], cx: number, y: number, w: number) => {
    ctx.fillStyle = C.text;
    ctx.fillText(fit(ctx, c.name, 700, body, w, 32, 20), cx, y + 34);
    ctx.fillStyle = C.gold;
    ctx.fillText(fit(ctx, c.score, 700, body, w, 26, 20), cx, y + 68);
  };

  // the blocks: second, first, third
  const slots = p.cast.length === 1 ? [0] : p.cast.length === 2 ? [1, 0] : [1, 0, 2];
  const span = slots.length * BLOCK_W + (slots.length - 1) * BLOCK_GAP;
  slots.forEach((i, k) => {
    const c = p.cast[i];
    const b = BLOCKS[i];
    const x = (W - span) / 2 + k * (BLOCK_W + BLOCK_GAP);
    const y = FLOOR - b.h;
    const cx = x + BLOCK_W / 2;
    const face = ctx.createLinearGradient(0, y, 0, FLOOR);
    face.addColorStop(0, C.velvet);
    face.addColorStop(1, C.wine);
    ctx.fillStyle = face;
    rounded(ctx, x, y, BLOCK_W, b.h, 14);
    ctx.fill();
    ctx.strokeStyle = C.gold;
    ctx.lineWidth = 3;
    rounded(ctx, x + 1.5, y + 1.5, BLOCK_W - 3, b.h - 3, 13);
    ctx.stroke();
    ctx.fillStyle = C.gold;
    ctx.font = `900 ${i === 0 ? 60 : 48}px ${display}`;
    ctx.fillText(String(c.place), cx, y + (i === 0 ? 64 : 52));
    ctx.fillStyle = C.text;
    ctx.fillText(fit(ctx, c.name, 700, body, BLOCK_W - 24, i === 0 ? 40 : 34, 20), cx, y + (i === 0 ? 112 : 92));
    ctx.fillStyle = C.gold;
    ctx.fillText(fit(ctx, c.score, 700, body, BLOCK_W - 24, 28, 20), cx, y + (i === 0 ? 150 : 126));
    // the trophy stands on the block beside whoever won it
    if (c.place === 1 && trophy) ctx.drawImage(trophy, cx + 84 - 92, y + 8 - 184, 184, 184);
    stand(i, cx - (c.place === 1 ? 14 : 0), y + 6, b.fig);
  });
  // four at the table: the trophy has the other side, or the picture leans
  if (sides.length === 1 && trophy) ctx.drawImage(trophy, W - 92 - 120, FLOOR + 10 - 240, 240, 240);
  sides.forEach((c, k) => {
    const cx = k ? W - 92 : 92;
    stand(3 + k, cx, FLOOR + 6, SIDE_FIG);
    under(c, cx, FLOOR + 14, 170);
  });

  let y = afterStage;
  // everyone else, in front
  for (let r = 0; r < rows; r++) {
    const line = front.slice(r * PER_ROW, (r + 1) * PER_ROW);
    const w = INNER / PER_ROW;
    line.forEach((c, k) => {
      const cx = W / 2 + (k - (line.length - 1) / 2) * w;
      stand(3 + sides.length + r * PER_ROW + k, cx, y + ROW_FIG, ROW_FIG);
      under(c, cx, y + ROW_FIG + 6, w - 12);
    });
    y += ROW_H;
  }

  ctx.textAlign = "left";
  // the best actor, across the page, with the trophy
  if (p.star) {
    ctx.fillStyle = C.card;
    rounded(ctx, PAD, y, INNER, STAR_H, 28);
    ctx.fill();
    ctx.strokeStyle = C.gold;
    ctx.lineWidth = 3;
    rounded(ctx, PAD + 1.5, y + 1.5, INNER - 3, STAR_H - 3, 27);
    ctx.stroke();
    if (trophy) ctx.drawImage(trophy, PAD + 26, y + 18, 152, 152);
    const tx = PAD + 208;
    const tw = W - PAD - 32 - tx;
    ctx.fillStyle = C.gold;
    ctx.fillText(fit(ctx, p.star.label, 700, display, tw, 32, 24), tx, y + 58);
    ctx.fillStyle = C.text;
    ctx.fillText(fit(ctx, p.star.name, 700, body, tw, 56, 32), tx, y + 116);
    ctx.fillStyle = C.text2;
    ctx.fillText(fit(ctx, p.star.note, 400, body, tw, 30, 22), tx, y + 158);
    y += STAR_H + 28;
  }

  // the other awards, two to a line
  if (p.awards.length) {
    const cw = (INNER - 24) / 2;
    p.awards.forEach((a, i) => {
      const x = PAD + (i % 2) * (cw + 24);
      const cy = y + Math.floor(i / 2) * CELL + CELL / 2;
      const img = prizes[i];
      if (img) {
        // (the culprit's mask is dark, on a dark page)
        ctx.save();
        ctx.shadowColor = C.gold;
        ctx.shadowBlur = 16;
        ctx.drawImage(img, x, cy - 46, 92, 92);
        ctx.restore();
      }
      const tx = x + 92 + 22;
      const tw = cw - 92 - 22;
      ctx.fillStyle = p.gel;
      ctx.fillText(fit(ctx, a.label, 700, display, tw, 27, 20), tx, cy - 26);
      ctx.fillStyle = C.text;
      ctx.fillText(fit(ctx, a.names, 700, body, tw, 38, 24), tx, cy + 16);
      ctx.fillStyle = C.text2;
      ctx.fillText(fit(ctx, a.note, 400, body, tw, 26, 20), tx, cy + 50);
    });
  }

  // the way in: a code to scan, and the address
  const fy = H - PAD - FOOT;
  ctx.strokeStyle = C.line;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(PAD, fy - 36);
  ctx.lineTo(W - PAD, fy - 36);
  ctx.stroke();
  ctx.fillStyle = C.text;
  rounded(ctx, PAD, fy, FOOT, FOOT, 24);
  ctx.fill();
  drawCode(ctx, p.url, PAD + (FOOT - 200) / 2, fy + (FOOT - 200) / 2, 200, C.night);
  const fx = PAD + FOOT + 44;
  ctx.fillStyle = C.text;
  ctx.fillText(fit(ctx, p.scan, 700, display, W - PAD - fx, 48, 30), fx, fy + 104);
  ctx.fillStyle = p.gel;
  ctx.font = `600 34px ${body}`;
  ctx.fillText(p.site, fx, fy + 160);
  return canvas;
}
