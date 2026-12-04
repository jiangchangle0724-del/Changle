// The result poster (Steve, 2026-12-02: 最惊艳的): one picture of where the table is eating, to save
// or send to the group chat. Drawn on a canvas in the page's own tokens and fonts; the place's photo
// comes through /api/photo, from this site, so the canvas can still be saved.
import qrcode from "qrcode-generator";
import { AVATAR_GELS } from "./ui/colors";

export interface PosterInput {
  /** "今天就吃这家！", or the planned day and time. */
  title: string;
  /** "第 5446 桌". */
  table: string;
  /** "随便 · changle.ca/eat". */
  brand: string;
  name: string;
  /** The cuisine's emoji, drawn big when there's no photo. */
  emoji: string;
  /** "🍜 日料 · $$ · ★ 4.6 · 🚶 约 6 分钟". */
  info: string;
  address?: string;
  /** Who's eating: names, the first letter of each drawn in a dot. */
  members: string[];
  /** "小王、小李一起". */
  together: string;
  /** The photo, from this site (/api/photo?u=…). */
  photo?: string;
  /** "照片：…" (Google asks for the author to be shown with the photo). */
  photoBy?: string;
  /** "数据来自 Google Maps". */
  credit: string;
  /** What the code opens (the place on Google Maps). */
  qr?: string;
  qrLabel: string;
  /** "就它了！". */
  stamp: string;
}

const W = 1080;
const H = 1440;
const PAD = 72;

/** A token's value as the page has it (colors, fonts): the poster wears the same colors as the screens. */
function tokens() {
  const css = getComputedStyle(document.body);
  const get = (name: string, other = "") => css.getPropertyValue(name).trim() || other;
  const color = (name: string, other: string) => solid(get(name), other);
  return {
    bg: color("--color-bg", "white"),
    surface: color("--color-surface", "white"),
    text: color("--color-text", "black"),
    text2: color("--color-text-2", "gray"),
    gel: color("--gel", "orange"),
    onGel: color("--color-on-accent", "black"),
    seal: color("--color-seal", "red"),
    // Each face as the lobby and the result color it (Codex's review, 2026-12-03).
    faces: AVATAR_GELS.map((g) => color(g.slice(4, -1), "orange")),
    display: get("--font-display", "sans-serif"),
    body: get("--font-text", "sans-serif"),
  };
}

type Rgba = [number, number, number, number];

function rgba(c: string): Rgba | null {
  const v = c.trim().toLowerCase();
  if (v === "transparent") return [0, 0, 0, 0];
  let hex = v.match(/^#([0-9a-f]{3,8})$/)?.[1];
  if (hex) {
    if (hex.length <= 4) hex = Array.from(hex, (x) => x + x).join("");
    const n = (i: number) => parseInt(hex!.slice(i, i + 2), 16);
    return [n(0), n(2), n(4), hex.length === 8 ? n(6) / 255 : 1];
  }
  const parts = v.match(/^rgba?\(([^)]*)\)$/)?.[1].split(/[\s,/]+/).filter(Boolean).map(Number);
  return parts && parts.length >= 3 && parts.every(Number.isFinite) ? [parts[0], parts[1], parts[2], parts[3] ?? 1] : null;
}

const linear = (u: number) => ((u /= 255) <= 0.04045 ? u / 12.92 : ((u + 0.055) / 1.055) ** 2.4);
const encoded = (u: number) => Math.round(Math.min(255, Math.max(0, 255 * (u <= 0.0031308 ? 12.92 * u : 1.055 * u ** (1 / 2.4) - 0.055))));

function oklab([r, g, b]: Rgba): number[] {
  const [R, G, B] = [linear(r), linear(g), linear(b)];
  const l = Math.cbrt(0.4122214708 * R + 0.5363325363 * G + 0.0514459929 * B);
  const m = Math.cbrt(0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B);
  const s = Math.cbrt(0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
}

function srgb([L, A, B]: number[]): number[] {
  const l = (L + 0.3963377774 * A + 0.2158037573 * B) ** 3;
  const m = (L - 0.1055613458 * A - 0.0638541728 * B) ** 3;
  const s = (L - 0.0894841775 * A - 1.291485548 * B) ** 3;
  return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s].map(encoded);
}

/**
 * A color the canvas can paint. The bright page (2026-12-02) mixes its colors with color-mix in
 * oklab, which not every phone's canvas reads, so such a mix is worked out here (alpha premultiplied,
 * as CSS does); anything else goes as it is.
 */
export function solid(value: string, other: string): string {
  const mix = value.match(/^color-mix\(\s*in\s+oklab\s*,\s*(.+?)\s+([\d.]+)%\s*,\s*(.+?)\s*\)$/i);
  if (!mix) return value || other;
  const a = rgba(mix[1]);
  const b = rgba(mix[3]);
  if (!a || !b) return other;
  const p = Number(mix[2]) / 100;
  const alpha = a[3] * p + b[3] * (1 - p);
  if (alpha <= 0) return "rgba(0, 0, 0, 0)";
  const [la, lb] = [oklab(a), oklab(b)];
  const [r, g, bl] = srgb(la.map((x, i) => (x * a[3] * p + lb[i] * b[3] * (1 - p)) / alpha));
  return alpha >= 1 ? `rgb(${r}, ${g}, ${bl})` : `rgba(${r}, ${g}, ${bl}, ${Math.round(alpha * 1000) / 1000})`;
}

/**
 * Breaks text into at most `max` lines that fit: Chinese anywhere, other words at spaces. A line
 * that can't fit (a long word), or the last one when text is left over, ends in "…".
 */
export function wrap(measure: (s: string) => number, text: string, width: number, max: number): string[] {
  const parts = text.match(/[\u2e80-\u9fff\uf900-\ufaff\uff00-\uffef]|[^\s\u2e80-\u9fff\uf900-\ufaff\uff00-\uffef]+|\s+/g) ?? [];
  const lines: string[] = [];
  let line = "";
  let rest = false;
  for (const part of parts) {
    const next = line + part;
    if (!line.trim() || measure(next.trimEnd()) <= width) {
      line = next;
      continue;
    }
    lines.push(line.trimEnd());
    line = part.trimStart();
    if (lines.length === max) {
      rest = true;
      break;
    }
  }
  if (!rest && line.trim()) lines.push(line.trimEnd());
  const fit = (s: string, more: boolean) => {
    if (!more && measure(s) <= width) return s;
    let cut = Array.from(s);
    while (cut.length && measure(`${cut.join("")}…`) > width) cut = cut.slice(0, -1);
    return `${cut.join("")}…`;
  };
  return lines.map((l, i) => fit(l, rest && i === lines.length - 1));
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function loadImage(src: string, ms = 6000): Promise<HTMLImageElement | null> {
  return new Promise((done) => {
    const img = new Image();
    const timer = setTimeout(() => done(null), ms);
    img.onload = () => (clearTimeout(timer), done(img));
    img.onerror = () => (clearTimeout(timer), done(null));
    img.src = src;
  });
}

export async function drawPoster(input: PosterInput): Promise<HTMLCanvasElement> {
  const k = tokens();
  await document.fonts?.ready;
  const photo = input.photo ? await loadImage(input.photo) : null;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;
  const font = (weight: number, size: number, family = k.body) => (ctx.font = `${weight} ${size}px ${family}`);
  const text = (s: string, x: number, y: number, color: string, align: CanvasTextAlign = "left") => {
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.fillText(s, x, y);
  };

  // The night, the room's light from above, and radar rings in the corner.
  ctx.fillStyle = k.bg;
  ctx.fillRect(0, 0, W, H);
  const glow = ctx.createRadialGradient(W / 2, -H * 0.1, 0, W / 2, -H * 0.1, H * 0.8);
  glow.addColorStop(0, k.gel);
  glow.addColorStop(1, k.bg);
  ctx.globalAlpha = 0.28;
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);
  ctx.globalAlpha = 0.12;
  ctx.strokeStyle = k.gel;
  ctx.lineWidth = 3;
  for (const r of [160, 290, 420]) {
    ctx.beginPath();
    ctx.arc(W - 40, H - 40, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.textBaseline = "alphabetic";

  // Who and where.
  font(700, 32);
  text(input.brand, PAD, PAD + 32, k.text2);
  text(input.table, W - PAD, PAD + 32, k.text2, "right");
  font(800, 76, k.display);
  const titleLines = wrap((s) => ctx.measureText(s).width, input.title, W - PAD * 2, 2);
  titleLines.forEach((l, i) => text(l, PAD, PAD + 140 + i * 92, k.text));
  let y = PAD + 140 + (titleLines.length - 1) * 92 + 48;

  // The photo, or the cuisine's emoji on the room's light.
  const box = { x: PAD, y, w: W - PAD * 2, h: 560 };
  ctx.save();
  roundRect(ctx, box.x, box.y, box.w, box.h, 44);
  ctx.clip();
  if (photo) {
    const scale = Math.max(box.w / photo.width, box.h / photo.height);
    const w = photo.width * scale;
    const h = photo.height * scale;
    ctx.drawImage(photo, box.x + (box.w - w) / 2, box.y + (box.h - h) / 2, w, h);
  } else {
    ctx.fillStyle = k.surface;
    ctx.fillRect(box.x, box.y, box.w, box.h);
    ctx.globalAlpha = 0.35;
    ctx.fillStyle = k.gel;
    ctx.beginPath();
    ctx.arc(box.x + box.w / 2, box.y + box.h / 2, 210, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.font = `220px ${k.body}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(input.emoji, box.x + box.w / 2, box.y + box.h / 2 + 12);
    ctx.textBaseline = "alphabetic";
  }
  ctx.restore();
  ctx.lineWidth = 4;
  ctx.strokeStyle = k.gel;
  roundRect(ctx, box.x, box.y, box.w, box.h, 44);
  ctx.stroke();
  if (photo && input.photoBy) {
    font(600, 24);
    ctx.globalAlpha = 0.85;
    text(input.photoBy, box.x + box.w - 24, box.y + box.h - 22, k.text, "right");
    ctx.globalAlpha = 1;
  }

  // The stamp, tilted on the photo's corner.
  ctx.save();
  ctx.translate(box.x + box.w - 150, box.y + 92);
  ctx.rotate((-12 * Math.PI) / 180);
  font(900, 54, k.display);
  const sw = ctx.measureText(input.stamp).width + 56;
  ctx.fillStyle = k.bg;
  ctx.globalAlpha = 0.72;
  roundRect(ctx, -sw / 2, -50, sw, 92, 22);
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.lineWidth = 6;
  ctx.strokeStyle = k.seal;
  roundRect(ctx, -sw / 2, -50, sw, 92, 22);
  ctx.stroke();
  text(input.stamp, 0, 18, k.seal, "center");
  ctx.restore();

  // The place.
  y = box.y + box.h + 104;
  font(800, 64, k.display);
  const nameLines = wrap((s) => ctx.measureText(s).width, input.name, W - PAD * 2, 2);
  nameLines.forEach((l, i) => text(l, PAD, y + i * 78, k.text));
  y += (nameLines.length - 1) * 78 + 62;
  font(600, 34);
  for (const l of wrap((s) => ctx.measureText(s).width, input.info, W - PAD * 2, 1)) text(l, PAD, y, k.text2);
  if (input.address) {
    y += 54;
    font(500, 30);
    for (const l of wrap((s) => ctx.measureText(s).width, `📍 ${input.address}`, W - PAD * 2, 2)) {
      text(l, PAD, y, k.text2);
      y += 42;
    }
    y -= 42;
  }

  // Who's coming: a dot with each one's first letter.
  const foot = H - PAD - 170;
  const people = input.members.slice(0, 8);
  people.forEach((m, i) => {
    const cx = PAD + 34 + i * 58;
    const cy = foot - 70;
    ctx.fillStyle = k.faces[i % k.faces.length];
    ctx.beginPath();
    ctx.arc(cx, cy, 30, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = k.bg;
    ctx.stroke();
    font(800, 28);
    ctx.textBaseline = "middle";
    text(Array.from(m)[0] ?? "", cx, cy + 1, k.onGel, "center");
    ctx.textBaseline = "alphabetic";
  });
  font(600, 30);
  const after = PAD + (people.length ? people.length * 58 + 20 : 0);
  for (const l of wrap((s) => ctx.measureText(s).width, input.together, W - after - PAD, 1)) text(l, after, foot - 60, k.text2);

  // The code to the map, and the site.
  if (input.qr) {
    const qr = qrcode(0, "M");
    qr.addData(input.qr);
    qr.make();
    const n = qr.getModuleCount();
    const size = 170;
    const cell = size / (n + 4);
    const qx = PAD;
    const qy = H - PAD - size;
    ctx.fillStyle = k.text;
    roundRect(ctx, qx, qy, size, size, 18);
    ctx.fill();
    ctx.fillStyle = k.bg;
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c)) ctx.fillRect(qx + (c + 2) * cell, qy + (r + 2) * cell, Math.ceil(cell), Math.ceil(cell));
    font(800, 34);
    text(input.qrLabel, qx + size + 32, qy + 70, k.text);
    font(500, 26);
    text(input.credit, qx + size + 32, qy + 120, k.text2);
  } else {
    font(500, 26);
    text(input.credit, PAD, H - PAD, k.text2);
  }
  return canvas;
}

export function posterBlob(canvas: HTMLCanvasElement): Promise<Blob | null> {
  return new Promise((done) => canvas.toBlob((b) => done(b), "image/png"));
}
