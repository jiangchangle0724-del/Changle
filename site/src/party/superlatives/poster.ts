/**
 * The night in one picture to send (PosterSheet shows it and hands it over): the group photo, everyone
 * with their title, or one person's own card on the podium. 1080×1440, the 3:4 小红书 and WeChat keep whole,
 * with a code to come and play. Drawn in the phone from the game's own pictures; nothing is sent anywhere.
 * Loaded only when it is asked for (it brings the QR code maker with it).
 */
import QRCode from "qrcode";
import { isHotTitle } from "../../data/superlatives";
import type { T } from "../../i18n";
import { AV_COLORS } from "../../lib/people";
import { recapDate, recapLink } from "../../games/recapPoster";
import { art } from "../../lib/art";
import type { Hat } from "../../shared/looks";
import { armArt, piece, seatArt, winArt } from "./art";
import type { LastTitle, Won } from "./last";
import { hatArt } from "./night/Hat";
import { BREAK } from "../../shared/awardsAi";
import { partsOf } from "./words";

export type NightPoster = {
  lang: "zh" | "en";
  people: { id: string; name: string; color: number; hat?: Hat | null }[];
  titles: Record<string, LastTitle>;
  awards: Record<string, Won[]>;
  /** whoever took the most */
  best: string[];
  /** 年终盘点 was in play: these are the year's */
  year?: boolean;
  /** 打码: the 18+ titles are pixelated. A picture goes to the family chat with a name on it */
  cover?: boolean;
};

export const WIDTH = 1080;
export const HEIGHT = 1440;
/** the band at the foot: the game's name and the code */
const FOOT = 214;
const PAD = 56;

type Ctx = CanvasRenderingContext2D;
type Pic = HTMLImageElement | null;

const load = (src: string): Promise<Pic> =>
  new Promise((done) => {
    const img = new Image();
    img.onload = () => done(img);
    // a picture that won't load is left out; the rest is still drawn
    img.onerror = () => done(null);
    img.src = src;
  });

/** The largest of these sizes at which the words fit on one line; cut short with … at the smallest. */
function fit(ctx: Ctx, words: string, face: (px: number) => string, width: number, from: number, to: number): string {
  for (let px = from; px >= to; px -= 2) {
    ctx.font = face(px);
    if (ctx.measureText(words).width <= width) return words;
  }
  let cut = Array.from(words);
  while (cut.length > 1 && ctx.measureText(cut.join("") + "…").width > width) cut = cut.slice(0, -1);
  return cut.join("") + "…";
}

/** Two lines at most, broken between words, and evenly (no last character alone on a line). */
export function twoLines(words: string, width: number, measure: (s: string) => number): string[] {
  if (measure(words) <= width) return [words.replace(BREAK, "")];
  const parts = partsOf(words) ?? (words.includes(" ") ? words.split(" ") : Array.from(words));
  const glue = !partsOf(words) && words.includes(" ") ? " " : "";
  let best: string[] | null = null;
  let least = Infinity;
  for (let i = 1; i < parts.length; i++) {
    const two = [parts.slice(0, i).join(glue).trim(), parts.slice(i).join(glue).trim()];
    const wide = Math.max(...two.map(measure));
    if (wide < least) {
      least = wide;
      best = two;
    }
  }
  return best ?? [words];
}

/** a steady 0..1 for the paper in the air, so the same night draws the same picture */
const dice = (n: number) => {
  const x = Math.sin(n * 127.1 + 11.7) * 43758.5453;
  return x - Math.floor(x);
};

export async function paintNight(p: NightPoster, who: string | null, at = Date.now()): Promise<HTMLCanvasElement> {
  const css = getComputedStyle(document.documentElement);
  const token = (name: string) => css.getPropertyValue(name).trim();
  const night = token("--color-bg") || "#0e0c22";
  const moon = token("--color-text") || "#f5f4fd";
  const display = token("--font-display") || "sans-serif";
  const body = token("--font-text") || "sans-serif";
  // (this game's own paint, as in night/night.css)
  const gold = "#ffcf5a";
  const lamp = "#ffe9b8";
  const goldLo = "#b9761d";
  const ink = "#1f1030";
  const zh = p.lang === "zh";
  const say = (t: T) => (zh ? t.zh : t.en);
  const one = who ? p.people.find((x) => x.id === who) : undefined;
  const cast = one ? [one] : p.people;
  const n = cast.length;
  // how they stand: side by side, and in how many rows
  const wide = n === 4 ? 2 : n <= 3 ? n : n <= 6 || n === 9 ? 3 : n <= 12 ? 4 : 5;
  const rows = Math.ceil(n / wide);

  const canvas = document.createElement("canvas");
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("no canvas");

  const won = (id: string) => (p.awards[id]?.length ?? 0) > 0;
  const [stage, sign, bulbs, halo, podium, trophy, qr, ...dolls] = await Promise.all([
    load(piece("stage-tall")),
    load(piece("sign")),
    load(piece("sign-0")),
    one ? load(piece("halo-0")) : null,
    one ? load(piece("podium")) : null,
    one ? null : load(art("hero", "superlatives")),
    QRCode.toCanvas(recapLink("superlatives"), { margin: 2, scale: 6, errorCorrectionLevel: "M", color: { dark: "#0e0c22", light: "#ffffff" } }),
    // on their own card a winner holds the trophy up; in the group photo theirs stand at their feet
    ...cast.map(async (s) => {
      const cup = !!one && won(s.id);
      const [arm, body, hat] = await Promise.all([cup ? load(armArt(s.color)) : null, load(cup ? winArt(s.color) : seatArt(s.color, "cheer")), s.hat ? load(hatArt(s.hat)) : null]);
      return { arm, body, hat };
    }),
  ]);
  await document.fonts?.ready;

  /** a lamp's light, from (x0, y0) down to (x1, y1): many thin ones inside each other, so that it has no edge. `at`: how bright, along the way */
  const light = (x0: number, y0: number, x1: number, y1: number, narrow: number, broad: number, at: [number, number][]) => {
    const LAYERS = 12;
    ctx.save();
    // (light adds to what it falls on)
    ctx.globalCompositeOperation = "screen";
    for (let k = 0; k < LAYERS; k++) {
      const s = 1 - (k / LAYERS) * 0.72;
      const g = ctx.createLinearGradient(0, y0, 0, y1);
      for (const [stop, bright] of at) g.addColorStop(stop, `rgba(255, 233, 184, ${(bright / LAYERS) * 1.5})`);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(x0 - narrow * s, y0);
      ctx.lineTo(x0 + narrow * s, y0);
      ctx.lineTo(x1 + broad * s, y1);
      ctx.lineTo(x1 - broad * s, y1);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  };
  const pill = (x: number, y: number, w: number, h: number, r = h / 2) => {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    ctx.fill();
  };
  const words = (s: string, x: number, y: number, color: string) => {
    ctx.fillStyle = color;
    ctx.fillText(s, x, y);
  };
  const covered = (t: T) => !!p.cover && isHotTitle(t);
  /** What is there now, in squares of `cell`: small, and large again without smoothing. */
  const pixelate = (x: number, y: number, w: number, h: number, cell: number) => {
    const small = document.createElement("canvas");
    small.width = Math.max(1, Math.round(w / cell));
    small.height = Math.max(1, Math.round(h / cell));
    const c = small.getContext("2d");
    if (!c) return;
    c.imageSmoothingQuality = "high";
    c.drawImage(canvas, x, y, w, h, 0, 0, small.width, small.height);
    ctx.save();
    ctx.shadowBlur = 0;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(small, x, y, w, h);
    ctx.restore();
  };

  /* ---- the theatre, its front edge just over the band at the foot */
  ctx.fillStyle = night;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  const lip = HEIGHT - FOOT + 6;
  if (stage) {
    const h = (stage.naturalHeight / stage.naturalWidth) * WIDTH;
    ctx.drawImage(stage, 0, lip + h * 0.155 - h, WIDTH, h);
  }
  // the light on the middle of it, and dark round the edges
  const glow = ctx.createRadialGradient(540, 760, 80, 540, 760, 760);
  glow.addColorStop(0, "rgba(255, 233, 184, 0.20)");
  glow.addColorStop(0.5, "rgba(255, 233, 184, 0.04)");
  glow.addColorStop(1, "rgba(14, 12, 34, 0.5)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  // two lamps from over the curtain, crossing
  light(130, -30, 700, 1120, 16, 270, [[0, 0.34], [0.6, 0.12], [1, 0]]);
  light(950, -30, 380, 1120, 16, 270, [[0, 0.34], [0.6, 0.12], [1, 0]]);

  // paper in the air, behind everything
  const colors = [gold, lamp, "#ffb82e", moon, ...cast.map((s) => AV_COLORS[s.color])];
  for (let i = 0; i < 84; i++) {
    ctx.save();
    ctx.translate(dice(i) * WIDTH, 40 + dice(i + 90) * (one ? 900 : rows === 1 ? 700 : 480));
    ctx.rotate(dice(i + 180) * Math.PI);
    ctx.globalAlpha = 0.65 + dice(i + 270) * 0.35;
    ctx.fillStyle = colors[Math.floor(dice(i + 360) * colors.length)];
    ctx.fillRect(-7, -11, 9 + dice(i + 450) * 8, (14 + dice(i + 540) * 14) * (0.35 + dice(i + 630) * 0.65));
    ctx.restore();
  }

  /* ---- the sign over it */
  const sw = one ? 470 : rows === 1 ? 660 : rows === 2 ? 480 : 420;
  const sh = (sw * 826) / 1200;
  const sx = (WIDTH - sw) / 2;
  const sy = 26;
  for (const x of [0.16, 0.84]) {
    const rope = ctx.createLinearGradient(sx + sw * x - 4, 0, sx + sw * x + 4, 0);
    rope.addColorStop(0, goldLo);
    rope.addColorStop(0.5, gold);
    rope.addColorStop(1, goldLo);
    ctx.fillStyle = rope;
    ctx.fillRect(sx + sw * x - 3.5, 0, 7, sy + sh * 0.14);
  }
  if (sign) ctx.drawImage(sign, sx, sy, sw, sh);
  if (bulbs) ctx.drawImage(bulbs, sx, sy, sw, sh);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const mid = sy + sh * 0.56;
  const heading = p.year ? (zh ? "年度颁奖夜" : "Best of the Year") : zh ? "颁奖夜" : "Awards Night";
  const day = recapDate(at).replaceAll("-", ".");
  const headed = fit(ctx, heading, (px) => `800 ${px}px ${display}`, sw * 0.66, Math.round(sw * 0.16), 30);
  words(headed, 540, mid - sh * 0.075, ink);
  ctx.font = `800 ${Math.round(sw * 0.052)}px ${body}`;
  words(day, 540, mid + sh * 0.13, "#75424e");

  /* ---- the people */
  const paint = (i: number, x: number, floor: number, d: number) => {
    // d: head to foot. In the winners' pictures the body is 38.6% of the width and the feet are at 42.8%, 81.2%;
    // in the others 58%, 50%, 82%
    const pic = dolls[i];
    const cup = !!pic.arm;
    const size = cup ? d * 2.62 : d / 0.58;
    const left = x - size * (cup ? 0.428 : 0.5);
    const top = floor - size * (cup ? 0.812 : 0.82);
    ctx.fillStyle = "rgba(14, 12, 34, 0.42)";
    ctx.beginPath();
    ctx.ellipse(x, floor - d * 0.02, d * 0.46, d * 0.075, 0, 0, Math.PI * 2);
    ctx.fill();
    if (pic.arm) ctx.drawImage(pic.arm, left, top, size, size);
    if (pic.body) ctx.drawImage(pic.body, left, top, size, size);
    // (the same places as .aw-hat in night/night.css)
    if (pic.hat && cup) ctx.drawImage(pic.hat, left + size * 0.078, top + size * 0.196, size * 0.701, size * 0.701);
    else if (pic.hat) ctx.drawImage(pic.hat, left, top - size * 0.0985, size, size);
  };

  if (one) {
    const last = p.titles[one.id];
    const mine = p.awards[one.id] ?? [];
    if (halo) ctx.drawImage(halo, 540 - 330, 352, 660, 660);
    if (podium) ctx.drawImage(podium, 540 - 330, 838, 660, 308);
    // (standing on the podium's upper step)
    paint(0, 540, 912, 352);
    // the name on a band of their colour, over the podium's front
    const nameFace = (px: number) => `800 ${px}px ${display}`;
    const name = fit(ctx, one.name, nameFace, 720, 92, 40);
    const nw = ctx.measureText(name).width + 84;
    ctx.fillStyle = AV_COLORS[one.color];
    pill(540 - nw / 2, 936, nw, 116, 34);
    words(name, 540, 998, ink);
    // the title, on gold
    const titleFace = (px: number) => `800 ${px}px ${display}`;
    const title = fit(ctx, say(last.title), titleFace, 880, 60, 32);
    const tw = Math.max(420, ctx.measureText(title).width + 96);
    const ribbon = ctx.createLinearGradient(540 - tw / 2, 0, 540 + tw / 2, 0);
    for (const [k, c] of [[0, goldLo], [0.22, gold], [0.5, lamp], [0.78, gold], [1, goldLo]] as const) ribbon.addColorStop(k, c);
    ctx.fillStyle = ribbon;
    pill(540 - tw / 2, 1072, tw, 96, 20);
    words(title, 540, 1122, ink);
    if (covered(last.title)) pixelate(540 - tw / 2 + 34, 1084, tw - 68, 72, 24);
    // why, or what else they took home (the covered ones by number)
    const others = mine.filter((x) => say(x) !== say(last.title));
    const told = others.filter((x) => !covered(x)).map(say);
    const untold = others.length - told.length;
    const more = told.length
      ? (zh ? `还拿了：${told.slice(0, 3).join("、")}` : `Also: ${told.slice(0, 3).join(", ")}`) + (told.length > 3 ? " …" : "") + (untold ? (zh ? `，和 ${untold} 个不能说的` : `, and ${untold} we can't print`) : "")
      : untold
        ? zh
          ? `还有 ${untold} 个奖不能说`
          : `And ${untold} more we can't print`
        : say(last.why);
    ctx.shadowColor = night;
    ctx.shadowBlur = 14;
    words(fit(ctx, more, (px) => `700 ${px}px ${body}`, 900, 32, 24), 540, 1199, moon);
    ctx.shadowBlur = 0;
  } else {
    const top = sy + sh * 0.94;
    const tall = lip - 22 - top;
    const cell = Math.min((WIDTH - PAD) / wide, 440);
    // under each: the name on their colour, the title in one or two lines, and why while there is room
    const small = Math.min(1, (cell / 330) * 0.5 + 0.5, (tall / rows / 330) * 0.5 + 0.5);
    const nameH = 44 * small;
    const titlePx = Math.round(38 * small);
    const whyPx = Math.round(25 * small);
    const showWhy = rows < 3;
    ctx.font = `800 ${titlePx}px ${display}`;
    const titled = cast.map((s) => twoLines(say(p.titles[s.id].title), cell - 18, (w) => ctx.measureText(w).width));
    // (a row whose titles all fit on one line is that much lower)
    const under = Array.from({ length: rows }, (_, r) => nameH + 14 + titlePx * 1.18 * Math.max(...titled.slice(r * wide, (r + 1) * wide).map((l) => l.length)) + (showWhy ? whyPx * 1.5 : 0));
    const words2 = under.reduce((a, b) => a + b, 0);
    // as large as there is room for (the arms are up a tenth over the head, a hat two fifths; the trophies are a third under the feet), arm in arm
    const over = cast.some((s) => s.hat) ? 1.42 : 1.1;
    const d = Math.min(cell * 0.72, (tall - words2) / ((over + 0.36) * rows), 262);
    const spare = tall - words2 - d * (over + 0.32) * rows;
    let y0 = top + (rows === 1 ? spare * 0.7 : spare / (rows + 1));
    const floors = under.map((u) => {
      const floor = y0 + d * over;
      y0 += d * (over + 0.32) + u + spare / (rows + 1);
      return floor;
    });
    const spot = cast.map((_, i) => {
      const row = Math.floor(i / wide);
      const inRow = row === rows - 1 ? n - row * wide : wide;
      return { x: WIDTH / 2 + (i - row * wide - (inRow - 1) / 2) * cell, floor: floors[row] };
    });
    // whoever took the most stands in a light of their own, with a pool of it round their feet
    cast.forEach((s, i) => {
      if (!p.best.includes(s.id) || !won(s.id)) return;
      const { x, floor } = spot[i];
      light(x, floor - d * 2.1, x, floor + d * 0.1, d * 0.2, d * 0.98, [[0, 0], [0.8, 0.5], [1, 0.1]]);
      ctx.save();
      ctx.globalCompositeOperation = "screen";
      ctx.translate(x, floor + d * 0.02);
      ctx.scale(1, 0.2);
      const pool = ctx.createRadialGradient(0, 0, 0, 0, 0, d);
      pool.addColorStop(0, "rgba(255, 233, 184, 0.62)");
      pool.addColorStop(1, "rgba(255, 233, 184, 0)");
      ctx.fillStyle = pool;
      ctx.fillRect(-d, -d, d * 2, d * 2);
      ctx.restore();
    });
    cast.forEach((s, i) => {
      const { x, floor } = spot[i];
      paint(i, x, floor, d);
      // what they won, standing at their feet, under the smile; more than four are one of them and a number
      const cups = p.awards[s.id]?.length ?? 0;
      const row4 = cups > 4 ? 1 : cups;
      const cup = d * (row4 > 3 ? 0.58 : 0.64);
      const apart = cup * 0.64;
      // (an eighth of the picture under the cup is empty)
      if (trophy) for (let c = 0; c < row4; c++) ctx.drawImage(trophy, x + (c - (row4 - 1) / 2) * apart - cup / 2, floor + d * 0.32 - cup * 0.875, cup, cup);
      let y = floor + d * 0.32 + 5;
      const name = fit(ctx, s.name, (px) => `800 ${px}px ${body}`, cell - 50, Math.round(30 * small), 18);
      const nw = ctx.measureText(name).width + 34 * small;
      ctx.fillStyle = AV_COLORS[s.color];
      pill(x - nw / 2, y, nw, nameH);
      words(name, x, y + nameH / 2 + 1, ink);
      if (cups > row4) {
        // (at its shoulder)
        ctx.font = `800 ${Math.round(30 * small)}px ${display}`;
        const mark = `×${cups}`;
        const mw = ctx.measureText(mark).width + 26 * small;
        const mh = 42 * small;
        const mx = x + d * 0.2 + mw / 2;
        const my = floor + d * 0.32 - cup * 0.62;
        ctx.fillStyle = gold;
        pill(mx - mw / 2, my - mh / 2, mw, mh);
        words(mark, mx, my + 1, ink);
      }
      y += nameH + 10 + titlePx / 2;
      const last = p.titles[s.id];
      ctx.shadowColor = night;
      ctx.shadowBlur = 12;
      ctx.font = `800 ${titlePx}px ${display}`;
      const lines = titled[i];
      const widest = Math.max(...lines.map((l) => ctx.measureText(l).width));
      if (widest > cell - 12) ctx.font = `800 ${Math.max(18, Math.floor((titlePx * (cell - 12)) / widest))}px ${display}`;
      const from = y - titlePx * 0.56;
      for (const line of lines) {
        words(line, x, y, last.won ? gold : moon);
        y += titlePx * 1.18;
      }
      if (covered(last.title)) {
        const w = Math.min(cell - 8, widest + titlePx * 0.5);
        pixelate(x - w / 2, from, w, titlePx * 1.18 * lines.length - titlePx * 0.06, titlePx * 0.44);
      }
      if (showWhy) {
        const why = fit(ctx, say(last.why), (px) => `600 ${px}px ${body}`, cell - 16, whyPx, 16);
        words(why, x, y + 2, "rgba(245, 244, 253, 0.82)");
      }
      ctx.shadowBlur = 0;
    });
  }

  /* ---- the foot: whose game it is, and the code */
  ctx.fillStyle = night;
  ctx.fillRect(0, HEIGHT - FOOT + 34, WIDTH, FOOT);
  const fade = ctx.createLinearGradient(0, HEIGHT - FOOT - 14, 0, HEIGHT - FOOT + 36);
  fade.addColorStop(0, "rgba(14, 12, 34, 0)");
  fade.addColorStop(1, night);
  ctx.fillStyle = fade;
  ctx.fillRect(0, HEIGHT - FOOT - 14, WIDTH, 50);
  const code = 158;
  const cx = WIDTH - PAD - code;
  const cyTop = HEIGHT - 28 - code;
  ctx.fillStyle = "#ffffff";
  pill(cx - 6, cyTop - 6, code + 12, code + 12, 18);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(qr, cx, cyTop, code, code);
  ctx.imageSmoothingEnabled = true;
  ctx.textAlign = "left";
  ctx.font = `800 50px ${display}`;
  words(zh ? "最佳称号" : "Superlatives", PAD, cyTop + 34, moon);
  const nameW = ctx.measureText(zh ? "最佳称号" : "Superlatives").width;
  ctx.font = `800 38px ${display}`;
  words("changle.ca", PAD + nameW + 24, cyTop + 36, gold);
  ctx.font = `700 30px ${body}`;
  words(zh ? "扫码，给你们那桌也颁个奖" : "Scan it, and hand out your own", PAD, cyTop + 98, moon);
  ctx.font = `600 25px ${body}`;
  words(zh ? "不用下载，手机打开就玩" : "Nothing to install: it opens in the browser", PAD, cyTop + 138, "rgba(245, 244, 253, 0.7)");
  return canvas;
}

export const pngOf = (canvas: HTMLCanvasElement): Promise<Blob> => new Promise((done, fail) => canvas.toBlob((b) => (b ? done(b) : fail(new Error("no picture"))), "image/png"));

/** The file's name, in plain letters with the day. */
export const posterName = (at: number): string => `superlatives-${recapDate(at)}.png`;
