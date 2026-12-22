/**
 * 客厅日报, the whole front page (Dec 22): drawn on a canvas in the phone to keep and pass around, nothing
 * sent anywhere until a player shares it. 1080 by 1440 (3:4): the masthead, the headline, a photograph of the
 * whole cast in costume with whoever it's about circled in red (a black bar over a caught suspect's eyes),
 * what the critic thought, the story, and a code to come and play. The puppets have drawn faces, never
 * anyone's photo. Loaded when the first one is asked for.
 */
import { phrases } from "./Words";
import { drawCode, fit, load } from "./poster";
import { svgUrl } from "./puppetArt";

export type BigPage = {
  lang: "zh" | "en";
  name: string;
  /** what day it is, which act, and the line under the masthead */
  date: string;
  act: string;
  motto: string;
  extra: string;
  head: string;
  /** the scene's set: the first of these pictures that loads */
  sets: string[];
  /** everyone on stage, left to right: `about`, whose front page it is; `barred`, a caught suspect */
  cast: { puppet: string; about: boolean; barred: boolean }[];
  /** under the photograph: what it shows, and who took it */
  caption: string;
  credit: string;
  review: { label: string; quote: string; critic: string; stars: number };
  /** `more`: how it went on, if there's room for all of it */
  story: { label: string; title: string; text: string; more?: string; notes: string[] };
  ad: { label: string; text: string };
  scan: string;
  url: string;
  site: string;
  file: string;
};

const W = 1080;
const H = 1440;
const PAD = 56;
const INNER = W - PAD * 2;
const INK = "#15131c";
const GREY = "#5d584f";
const RED = "#c4162c";
const SHEET = "#faf3e3";
/** as the paper on the stage has it (paper.css) */
const PRESS = {
  zh: `"Songti SC", "STSong", "Noto Serif CJK SC", "Noto Serif SC", "SimSun", Georgia, "Times New Roman", serif`,
  en: `Georgia, "Times New Roman", "Songti SC", "Noto Serif CJK SC", serif`,
};

type Ctx = CanvasRenderingContext2D;

/** Where a line may break: between Chinese words, and between English ones but not inside a short quotation. */
function bitsOf(text: string): string[] {
  if (!/[㐀-鿿]/.test(text)) return text.match(/“[^”]{1,16}”\S*\s*|\S+\s*/g) ?? [text];
  // (a name like Anne-Marie is one word to us, if not to the dictionary)
  return phrases(text).reduce<string[]>((out, bit) => {
    const last = out[out.length - 1];
    if (last && /[\w'’-]$/.test(last) && /^[\w'’-]/.test(bit)) out[out.length - 1] += bit;
    else out.push(bit);
    return out;
  }, []);
}

/** `text` in lines no wider than `max` (the size is on `ctx` already), or null if it takes more than `most`. */
function wrap(ctx: Ctx, bits: string[], max: number, most: number): string[] | null {
  const wide = (x: string) => ctx.measureText(x.trimEnd()).width > max;
  const lines: string[] = [];
  let line = "";
  for (const bit of bits) {
    if (line && wide(line + bit)) {
      lines.push(line.trimEnd());
      line = bit.trimStart();
    } else line += bit;
    // (a word wider than the column breaks where it must)
    while (wide(line)) {
      const all = Array.from(line);
      let n = all.length - 1;
      while (n > 1 && wide(all.slice(0, n).join(""))) n--;
      lines.push(all.slice(0, n).join(""));
      line = all.slice(n).join("");
    }
    if (lines.length >= most) return null;
  }
  lines.push(line.trimEnd());
  return lines.length > most ? null : lines;
}

type Block = { lines: string[]; size: number };

/**
 * The largest size from `from` down to `to` at which the text takes `most` lines of `max` or fewer, no taller
 * than `tall` at `lead` lines to the size; cut short if none does. `even`: its lines about as long as each other.
 */
function block(ctx: Ctx, text: string, font: (size: number) => string, o: { max: number; most: number; from: number; to: number; tall?: number; lead?: number; even?: boolean }): Block {
  const { max, most, from, to, tall = Infinity, lead = 1.3, even } = o;
  const bits = bitsOf(text);
  for (let size = from; size >= to; size -= 2) {
    ctx.font = font(size);
    const lines = wrap(ctx, bits, max, Math.min(most, Math.floor(tall / (size * lead))));
    if (!lines) continue;
    if (even && lines.length > 1) {
      let lo = max * 0.45;
      let hi = max;
      for (let i = 0; i < 9; i++) {
        const mid = (lo + hi) / 2;
        if ((wrap(ctx, bits, mid, lines.length)?.length ?? 99) <= lines.length) hi = mid;
        else lo = mid;
      }
      return { size, lines: wrap(ctx, bits, hi, lines.length) ?? lines };
    }
    return { size, lines };
  }
  ctx.font = font(to);
  const keep = Math.max(1, Math.min(most, Math.floor(tall / (to * lead))));
  const all = wrap(ctx, bits, max, 99)!.slice(0, keep);
  let last = Array.from(all[keep - 1]);
  while (last.length > 1 && ctx.measureText(last.join("") + "…").width > max) last = last.slice(0, -1);
  all[keep - 1] = last.join("").replace(/[，、,;：:\s]+$/, "") + "…";
  return { size: to, lines: all };
}

/**
 * A headline in one line if it's short, else in two about as long as each other, after a comma or a full stop
 * if there's one near the middle (for which it may be a little smaller).
 */
function headline(ctx: Ctx, text: string, font: (size: number) => string, o: { max: number; tall: number; lead: number; from: number; to: number }): Block {
  const bits = bitsOf(text);
  let best: Block | null = null;
  for (let size = o.from; size >= o.to; size -= 2) {
    if (best && size < best.size * 0.84) break;
    ctx.font = font(size);
    const wide = (x: string) => ctx.measureText(x.trim()).width;
    if (!best && wide(text) <= o.max) return { size, lines: [text] };
    if (size * o.lead * 2 > o.tall) continue;
    let score = Infinity;
    let cut = 0;
    for (let i = 1; i < bits.length; i++) {
      const a = wide(bits.slice(0, i).join(""));
      const b = wide(bits.slice(i).join(""));
      if (a > o.max || b > o.max) continue;
      const stop = /[，。！？：；,.!?:;”」]\s*$/.test(bits[i - 1]);
      const s = Math.abs(a - b) / o.max + (stop ? 0 : 1);
      if (s < score) [score, cut] = [s, i];
    }
    if (!cut) continue;
    const lines = [bits.slice(0, cut).join("").trim(), bits.slice(cut).join("").trim()];
    // (a break at a stop, and not too lopsided: that's the one)
    if (score < 0.55) return { size, lines };
    best ??= { size, lines };
  }
  return best ?? block(ctx, text, font, { max: o.max, most: 2, from: o.to, to: o.to, tall: o.tall, lead: o.lead });
}

/** Ink on newsprint: greys, more contrast, and the dots it was printed with. */
function printed(g: Ctx, w: number, h: number) {
  const shot = g.getImageData(0, 0, w, h);
  const d = shot.data;
  // (a screen turned 45 degrees, as newspapers have it)
  const k = Math.PI / 4.2;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const grey = (d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11) / 255;
      const dot = (Math.cos((x + y) * k * 0.5) * Math.cos((x - y) * k * 0.5)) * 0.5;
      const lit = Math.max(0, Math.min(1, (grey - 0.5) * 1.28 + 0.54));
      const v = Math.max(0, Math.min(1, lit + dot * 0.34 * (1 - Math.abs(lit * 2 - 1) * 0.75)));
      // black ink on cream paper
      d[i] = 21 + v * (250 - 21);
      d[i + 1] = 19 + v * (243 - 19);
      d[i + 2] = 28 + v * (227 - 28);
    }
  }
  g.putImageData(shot, 0, 0);
}

/** a puppet's picture is 208 by 294 (puppetArt.ts) */
const FIG_W = 208 / 294;

/** The photograph: the set, a flash, everyone in it; and where whoever it's about has their head. */
async function photograph(p: BigPage, w: number, h: number): Promise<{ shot: HTMLCanvasElement; head: { x: number; y: number; r: number } | null }> {
  const shot = document.createElement("canvas");
  shot.width = w;
  shot.height = h;
  const g = shot.getContext("2d", { willReadFrequently: true })!;
  g.fillStyle = "#17151f";
  g.fillRect(0, 0, w, h);
  let set: HTMLImageElement | null = null;
  for (const src of p.sets) if ((set = await load(src))) break;
  if (set) {
    const s = Math.max(w / set.naturalWidth, h / set.naturalHeight) * 1.04;
    g.globalAlpha = 0.72;
    g.drawImage(set, (w - set.naturalWidth * s) / 2, (h - set.naturalHeight * s) * 0.55, set.naturalWidth * s, set.naturalHeight * s);
    g.globalAlpha = 1;
  }
  // the photographer's flash, and the dark beyond it
  const flash = g.createRadialGradient(w / 2, h * 0.62, 40, w / 2, h * 0.62, w * 0.6);
  flash.addColorStop(0, "rgba(255,255,255,0.3)");
  flash.addColorStop(0.5, "rgba(255,255,255,0.08)");
  flash.addColorStop(1, "rgba(0,0,0,0.45)");
  g.fillStyle = flash;
  g.fillRect(0, 0, w, h);
  const floor = g.createLinearGradient(0, h * 0.72, 0, h);
  floor.addColorStop(0, "rgba(0,0,0,0)");
  floor.addColorStop(1, "rgba(0,0,0,0.6)");
  g.fillStyle = floor;
  g.fillRect(0, h * 0.72, w, h * 0.28);

  const figs = await Promise.all(p.cast.map((c) => load(svgUrl(c.puppet))));
  // up to five in a row; more than that in two, the back one looking over the front one's shoulders
  const n = p.cast.length;
  const back = n > 5 ? Math.floor(n / 2) : 0;
  let head: { x: number; y: number; r: number } | null = null;
  p.cast.forEach((c, i) => {
    const img = figs[i];
    const behind = i < back;
    const row = behind ? back : n - back;
    const gap = Math.min(behind ? 230 : 270, (w - 70) / Math.max(1, row));
    const tall = Math.min(h * (back ? 0.66 : 0.93), gap * 1.85);
    const x = w / 2 + ((behind ? i : i - back) - (row - 1) / 2) * gap;
    const y = h - 14 - tall - (behind ? h * 0.31 : 0) + (!back && n > 4 ? (i % 2) * 10 : 0);
    g.save();
    g.shadowColor = "rgba(0,0,0,0.75)";
    g.shadowBlur = 26;
    g.shadowOffsetX = 12;
    g.shadowOffsetY = 6;
    if (img) g.drawImage(img, x - (tall * FIG_W) / 2, y, tall * FIG_W, tall);
    g.restore();
    // (the eyes are 43% of the way down a puppet's picture, the head from about a fifth to a bit over a half)
    if (c.barred) {
      g.fillStyle = "#000";
      g.fillRect(x - tall * 0.19, y + tall * 0.385, tall * 0.38, tall * 0.092);
    }
    if (c.about) head = { x, y: y + tall * 0.385, r: tall * 0.262 };
  });
  printed(g, w, h);
  return { shot, head };
}

/** A ring drawn round somebody with a fat red pen: it doesn't quite close. */
function ring(ctx: Ctx, x: number, y: number, r: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.12);
  ctx.strokeStyle = RED;
  ctx.lineCap = "round";
  ctx.lineWidth = 9;
  ctx.beginPath();
  for (let i = 0; i <= 60; i++) {
    const a = -2.1 + (i / 60) * (Math.PI * 2 + 0.42);
    const k = 1 + 0.045 * Math.sin(a * 2.3) + (i / 60) * 0.06;
    const px = Math.cos(a) * r * 1.02 * k;
    const py = Math.sin(a) * r * 0.98 * k;
    if (i) ctx.lineTo(px, py);
    else ctx.moveTo(px, py);
  }
  ctx.stroke();
  ctx.restore();
}

export async function drawPage(p: BigPage): Promise<HTMLCanvasElement> {
  const zh = p.lang === "zh";
  const press = PRESS[p.lang];
  const bold = (size: number) => `900 ${size}px ${press}`;
  const plain = (size: number) => `400 ${size}px ${press}`;
  const semi = (size: number) => `700 ${size}px ${press}`;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;
  ctx.textBaseline = "alphabetic";

  // the sheet, a little uneven, folded once each way
  ctx.fillStyle = SHEET;
  ctx.fillRect(0, 0, W, H);
  const rule = (y: number, h = 2) => {
    ctx.fillStyle = INK;
    ctx.fillRect(PAD, y, INNER, h);
  };

  // the day, the act; the masthead; the price
  ctx.fillStyle = GREY;
  ctx.textAlign = "left";
  ctx.font = plain(25);
  ctx.fillText(p.date, PAD, 66);
  ctx.textAlign = "right";
  ctx.fillText(p.act, W - PAD, 66);
  rule(82);
  // 号外, on a red stamp
  ctx.font = bold(zh ? 40 : 30);
  const ew = ctx.measureText(p.extra).width + 34;
  ctx.fillStyle = RED;
  ctx.fillRect(PAD, 112, ew, 62);
  ctx.fillStyle = SHEET;
  ctx.textAlign = "center";
  ctx.fillText(p.extra, PAD + ew / 2, zh ? 157 : 153);
  // (the masthead has the middle of the page, whatever is beside it)
  ctx.fillStyle = INK;
  const room = W - (PAD + ew + 28) * 2;
  const letters = Array.from(p.name);
  if (zh) {
    const size = Math.min(124, room / (letters.length * 1.14));
    ctx.font = bold(size);
    letters.forEach((c, i) => ctx.fillText(c, W / 2 + (i - (letters.length - 1) / 2) * size * 1.14, 145 + size * 0.36));
  } else {
    fit(ctx, p.name, 900, press, room, 84, 40);
    ctx.fillText(p.name, W / 2, 172);
  }
  ctx.font = plain(23);
  ctx.fillStyle = GREY;
  ctx.textAlign = "right";
  const motto = block(ctx, p.motto, plain, { max: ew + 24, most: 2, from: 23, to: 19 });
  motto.lines.forEach((l, i) => ctx.fillText(l, W - PAD, 140 + i * 30));
  rule(216, 5);
  rule(225);

  // the headline
  const TOP = 236;
  const HEAD_H = 206;
  const lead = zh ? 1.16 : 1.1;
  const h = headline(ctx, p.head, bold, { max: INNER, tall: HEAD_H - 12, lead, from: 118, to: 50 });
  ctx.fillStyle = INK;
  ctx.textAlign = "center";
  ctx.font = bold(h.size);
  const lh = h.size * lead;
  const y0 = TOP + (HEAD_H - lh * h.lines.length) / 2 + lh * (zh ? 0.85 : 0.8);
  h.lines.forEach((l, i) => ctx.fillText(l, W / 2, y0 + i * lh));

  // the photograph
  const PHOTO_Y = TOP + HEAD_H;
  const PHOTO_H = 456;
  const { shot, head } = await photograph(p, INNER, PHOTO_H);
  ctx.drawImage(shot, PAD, PHOTO_Y);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.strokeRect(PAD, PHOTO_Y, INNER, PHOTO_H);
  if (head) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(PAD, PHOTO_Y, INNER, PHOTO_H);
    ctx.clip();
    ring(ctx, PAD + head.x, PHOTO_Y + head.y, head.r);
    ctx.restore();
  }
  ctx.textAlign = "left";
  ctx.fillStyle = GREY;
  // (on one line with whoever took it if it can be, a little smaller if need be)
  let cap = block(ctx, `${p.caption} ${p.credit}`, plain, { max: INNER, most: 1, from: 25, to: 21 });
  let credit = cap.lines[0].endsWith("…") ? p.credit : "";
  if (credit) cap = block(ctx, p.caption, plain, { max: INNER, most: 2, from: 25, to: 21 });
  ctx.font = plain(cap.size);
  const end = cap.lines.length - 1;
  if (credit && ctx.measureText(`${cap.lines[end]} ${credit}`).width <= INNER) {
    cap.lines[end] += ` ${credit}`;
    credit = "";
  }
  if (credit && end === 0) cap.lines.push(credit);
  let y = PHOTO_Y + PHOTO_H + 34;
  cap.lines.forEach((l, i) => ctx.fillText(l, PAD, y + i * (cap.size + 7)));
  y += (cap.lines.length - 1) * (cap.size + 7) + 20;
  rule(y);

  // the two columns: what the critic thought, and what it was all about
  const BOTTOM = H - 178;
  const colTop = y + 18;
  const left = Math.round(INNER * 0.47);
  const rx = PAD + left + 30;
  const rw = W - PAD - rx;
  ctx.fillRect(PAD + left + 14, colTop, 1.5, BOTTOM - 18 - colTop);
  const label = (text: string, x: number) => {
    ctx.font = semi(23);
    const w = ctx.measureText(text).width + 22;
    ctx.fillStyle = INK;
    ctx.fillRect(x, colTop, w, 34);
    ctx.fillStyle = SHEET;
    ctx.fillText(text, x + 11, colTop + 25);
    ctx.fillStyle = INK;
    return w;
  };
  label(p.review.label, PAD);
  const space = BOTTOM - 18 - colTop - 34;
  const q = block(ctx, p.review.quote, semi, { max: left - 10, most: 6, from: 44, to: 22, tall: space - 62, lead: 1.32 });
  ctx.font = semi(q.size);
  ctx.fillStyle = INK;
  q.lines.forEach((l, i) => ctx.fillText(l, PAD, colTop + 46 + q.size * 0.96 + i * q.size * 1.32));
  const starsY = BOTTOM - 34;
  ctx.font = `400 34px ${press}`;
  ctx.fillStyle = RED;
  const full = Math.round(p.review.stars);
  const stars = p.review.stars > 0 ? "★".repeat(full) + "☆".repeat(5 - full) : "";
  ctx.fillText(stars, PAD, starsY);
  const sw = stars ? ctx.measureText(stars).width + 16 : 0;
  ctx.fillStyle = GREY;
  ctx.fillText(fit(ctx, p.review.critic, 400, press, left - 20 - sw, 25, 19), PAD + sw, starsY - 3);

  const lw = label(p.story.label, rx);
  ctx.fillText(fit(ctx, p.story.title, 900, press, rw - lw - 14, 30, 21), rx + lw + 12, colTop + 27);
  const notesH = p.story.notes.length * 32;
  const told = (text: string) => block(ctx, text, plain, { max: rw, most: 7, from: 33, to: 22, tall: space - 18 - notesH, lead: 1.32 });
  let s = told(p.story.text + (p.story.more ?? ""));
  if (p.story.more && s.lines[s.lines.length - 1].endsWith("…")) s = told(p.story.text);
  ctx.font = plain(s.size);
  s.lines.forEach((l, i) => ctx.fillText(l, rx, colTop + 46 + s.size * 0.92 + i * s.size * 1.32));
  p.story.notes.forEach((note, i) => {
    ctx.fillStyle = GREY;
    ctx.fillText(fit(ctx, note, 700, press, rw, 23, 17), rx, BOTTOM - 38 - (p.story.notes.length - 1 - i) * 32);
  });

  // the way in, among the small ads
  rule(BOTTOM);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.fillStyle = "#fffdf6";
  ctx.fillRect(PAD, BOTTOM + 18, 118, 118);
  drawCode(ctx, p.url, PAD + 2, BOTTOM + 20, 114, INK);
  ctx.fillStyle = INK;
  ctx.fillText(fit(ctx, p.scan, 900, press, 400, 38, 24), PAD + 140, BOTTOM + 66);
  ctx.fillStyle = RED;
  ctx.fillText(fit(ctx, p.site, 700, press, 400, 27, 20), PAD + 140, BOTTOM + 108);
  const ax = rx + 60;
  const aw = W - PAD - ax;
  ctx.strokeRect(ax, BOTTOM + 19, aw, 116);
  ctx.fillStyle = INK;
  ctx.font = semi(22);
  ctx.textAlign = "center";
  ctx.fillText(p.ad.label, ax + aw / 2, BOTTOM + 48);
  const ad = block(ctx, p.ad.text, plain, { max: aw - 36, most: 2, from: 25, to: 19, even: true });
  ctx.font = plain(ad.size);
  ad.lines.forEach((l, i) => ctx.fillText(l, ax + aw / 2, BOTTOM + (ad.lines.length > 1 ? 82 : 96) + i * (ad.size + 7)));

  // it has been folded, and left on a table
  for (const [x0, y00, x1, y1] of [[0, H / 2 - 26, 0, H / 2 + 26], [W / 2 - 26, 0, W / 2 + 26, 0]]) {
    const f = ctx.createLinearGradient(x0, y00, x1, y1);
    f.addColorStop(0, "rgba(60,45,20,0)");
    f.addColorStop(0.48, "rgba(60,45,20,0.1)");
    f.addColorStop(0.5, "rgba(255,255,255,0.16)");
    f.addColorStop(0.56, "rgba(60,45,20,0.04)");
    f.addColorStop(1, "rgba(60,45,20,0)");
    ctx.fillStyle = f;
    if (y00 === y1) ctx.fillRect(x0, 0, x1 - x0, H);
    else ctx.fillRect(0, y00, W, y1 - y00);
  }
  return canvas;
}
