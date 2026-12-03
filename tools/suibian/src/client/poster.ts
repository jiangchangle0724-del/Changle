// The result poster (Steve, 2026-12-02: 最惊艳的): one picture of where the table is eating, to save
// or send to the group chat. Drawn on a canvas in the page's own tokens and fonts; the place's photo
// comes through /api/photo, from this site, so the canvas can still be saved.
import qrcode from "qrcode-generator";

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

/** A token's value as the page has it (colors, fonts): the poster wears the same night as the screens. */
function tokens() {
  const css = getComputedStyle(document.body);
  const get = (name: string, other = "") => css.getPropertyValue(name).trim() || other;
  return {
    bg: get("--color-bg", "black"),
    surface: get("--color-surface", "black"),
    text: get("--color-text", "white"),
    text2: get("--color-text-2", "gray"),
    gel: get("--gel", "orange"),
    onGel: get("--color-on-accent", "black"),
    danger: get("--color-danger", "red"),
    display: get("--font-display", "sans-serif"),
    body: get("--font-text", "sans-serif"),
  };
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
  ctx.strokeStyle = k.danger;
  roundRect(ctx, -sw / 2, -50, sw, 92, 22);
  ctx.stroke();
  text(input.stamp, 0, 18, k.danger, "center");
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
    ctx.fillStyle = i % 2 ? k.surface : k.gel;
    ctx.beginPath();
    ctx.arc(cx, cy, 30, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = k.bg;
    ctx.stroke();
    font(800, 28);
    ctx.textBaseline = "middle";
    text(Array.from(m)[0] ?? "", cx, cy + 1, i % 2 ? k.text : k.onGel, "center");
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
