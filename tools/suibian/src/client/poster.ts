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
    // The pass's far end, as the result's Wallet pass mixes it (styles.css .place.win).
    passEnd: solid(`color-mix(in oklab, ${get("--gel", "orange")} 70%, ${get("--gel-tangerine", "orangered")})`, "orange"),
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

  // The page, with the room's light from above.
  ctx.fillStyle = k.bg;
  ctx.fillRect(0, 0, W, H);
  const glow = ctx.createRadialGradient(W / 2, -H * 0.1, 0, W / 2, -H * 0.1, H * 0.8);
  glow.addColorStop(0, k.gel);
  glow.addColorStop(1, k.bg);
  ctx.globalAlpha = 0.22;
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);
  ctx.globalAlpha = 1;
  ctx.textBaseline = "alphabetic";

  // Where it's from.
  font(700, 30);
  text(input.brand, PAD, PAD + 30, k.text2);
  text(input.table, W - PAD, PAD + 30, k.text2, "right");

  // A ticket, as the result's Wallet pass (Codex's review, 2026-12-03: an invitation, not a screen):
  // the photo on top, the place on the pass's amber, and under a torn line the stub with who's
  // coming and the code to the map.
  const T = { x: PAD, y: PAD + 72, w: W - PAD * 2, h: H - PAD * 2 - 72, r: 44 };
  const STUB = 270;
  const perf = T.y + T.h - STUB;
  const inset = 56;
  ctx.save();
  ctx.shadowColor = "rgba(0, 0, 0, 0.16)";
  ctx.shadowBlur = 48;
  ctx.shadowOffsetY = 18;
  const pass = ctx.createLinearGradient(T.x, T.y, T.x + T.w * 0.4, T.y + T.h);
  pass.addColorStop(0, k.gel);
  pass.addColorStop(1, k.passEnd);
  ctx.fillStyle = pass;
  roundRect(ctx, T.x, T.y, T.w, T.h, T.r);
  ctx.fill();
  ctx.restore();

  // The words first, so the photo takes the rest of the pass and nothing is left empty.
  const left = T.x + inset;
  const width = T.w - inset * 2;
  font(800, 76, k.display);
  const nameLines = wrap((s) => ctx.measureText(s).width, input.name, width, 2);
  font(500, 28);
  const addressLines = input.address ? wrap((s) => ctx.measureText(s).width, `📍 ${input.address}`, width, nameLines.length > 1 ? 1 : 2) : [];
  const words = 76 + 96 + (nameLines.length - 1) * 88 + 70 + addressLines.length * 46 + 72;

  // The photo, or the cuisine's emoji on white, across the ticket's top.
  const box = { x: T.x, y: T.y, w: T.w, h: Math.max(380, Math.min(640, perf - T.y - words)) };
  ctx.save();
  roundRect(ctx, T.x, T.y, T.w, T.h, T.r);
  ctx.clip();
  ctx.beginPath();
  ctx.rect(box.x, box.y, box.w, box.h);
  ctx.clip();
  if (photo) {
    const scale = Math.max(box.w / photo.width, box.h / photo.height);
    const w = photo.width * scale;
    const h = photo.height * scale;
    ctx.drawImage(photo, box.x + (box.w - w) / 2, box.y + (box.h - h) / 2, w, h);
    if (input.photoBy) {
      // Google asks for the photo's author with it: white on a soft shade at its foot.
      const shade = ctx.createLinearGradient(0, box.y + box.h - 110, 0, box.y + box.h);
      shade.addColorStop(0, "rgba(0, 0, 0, 0)");
      shade.addColorStop(1, "rgba(0, 0, 0, 0.5)");
      ctx.fillStyle = shade;
      ctx.fillRect(box.x, box.y + box.h - 110, box.w, 110);
      font(600, 24);
      text(input.photoBy, box.x + box.w - 32, box.y + box.h - 26, "#ffffff", "right");
    }
  } else {
    ctx.fillStyle = k.surface;
    ctx.fillRect(box.x, box.y, box.w, box.h);
    ctx.globalAlpha = 0.3;
    ctx.fillStyle = k.gel;
    ctx.beginPath();
    ctx.arc(box.x + box.w / 2, box.y + box.h / 2, 180, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.font = `190px ${k.body}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(input.emoji, box.x + box.w / 2, box.y + box.h / 2 + 10);
    ctx.textBaseline = "alphabetic";
  }
  ctx.restore();

  // The stamp, tilted on the photo's corner.
  ctx.save();
  ctx.translate(box.x + box.w - 160, box.y + 96);
  ctx.rotate((-12 * Math.PI) / 180);
  font(900, 54, k.display);
  const sw = ctx.measureText(input.stamp).width + 56;
  ctx.fillStyle = k.surface;
  ctx.globalAlpha = 0.86;
  roundRect(ctx, -sw / 2, -50, sw, 92, 22);
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.lineWidth = 6;
  ctx.strokeStyle = k.seal;
  roundRect(ctx, -sw / 2, -50, sw, 92, 22);
  ctx.stroke();
  text(input.stamp, 0, 18, k.seal, "center");
  ctx.restore();

  // The place, in ink on the amber: when, the name big, then what it is and where.
  let y = box.y + box.h + 76;
  font(800, 38);
  ctx.globalAlpha = 0.7;
  for (const l of wrap((s) => ctx.measureText(s).width, input.title, width, 1)) text(l, left, y, k.text);
  ctx.globalAlpha = 1;
  y += 96;
  font(800, 76, k.display);
  nameLines.forEach((l, i) => text(l, left, y + i * 88, k.text));
  y += (nameLines.length - 1) * 88 + 70;
  font(600, 32);
  ctx.globalAlpha = 0.78;
  for (const l of wrap((s) => ctx.measureText(s).width, input.info, width, 1)) text(l, left, y, k.text);
  font(500, 28);
  for (const l of addressLines) {
    y += 46;
    text(l, left, y, k.text);
  }
  ctx.globalAlpha = 1;

  // The torn line: a dashed rule, and a bite out of each side in the page's color.
  ctx.save();
  ctx.setLineDash([16, 14]);
  ctx.lineWidth = 4;
  ctx.strokeStyle = k.text;
  ctx.globalAlpha = 0.28;
  ctx.beginPath();
  ctx.moveTo(T.x + 44, perf);
  ctx.lineTo(T.x + T.w - 44, perf);
  ctx.stroke();
  ctx.restore();
  ctx.fillStyle = k.bg;
  for (const x of [T.x, T.x + T.w]) {
    ctx.beginPath();
    ctx.arc(x, perf, 26, 0, Math.PI * 2);
    ctx.fill();
  }

  // The stub: who's coming on the left, the code to the map on the right.
  const qrSize = input.qr ? 198 : 0;
  const stubLeft = left;
  const stubWidth = width - (qrSize ? qrSize + 40 : 0);
  const people = input.members.slice(0, 7);
  people.forEach((m, i) => {
    const cx = stubLeft + 32 + i * 54;
    const cy = perf + 78;
    ctx.fillStyle = k.faces[i % k.faces.length];
    ctx.beginPath();
    ctx.arc(cx, cy, 32, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 5;
    ctx.strokeStyle = k.surface;
    ctx.stroke();
    font(800, 28);
    ctx.textBaseline = "middle";
    text(Array.from(m)[0] ?? "", cx, cy + 1, k.onGel, "center");
    ctx.textBaseline = "alphabetic";
  });
  font(700, 30);
  const togetherLines = wrap((s) => ctx.measureText(s).width, input.together, stubWidth, 2);
  togetherLines.forEach((l, i) => text(l, stubLeft, perf + 162 + i * 40, k.text));
  font(500, 24);
  ctx.globalAlpha = 0.7;
  const foot = input.qr ? `${input.qrLabel} · ${input.credit}` : input.credit;
  const footLines = wrap((s) => ctx.measureText(s).width, foot, stubWidth, togetherLines.length > 1 ? 1 : 2);
  footLines.forEach((l, i) => text(l, stubLeft, T.y + T.h - 34 - (footLines.length - 1 - i) * 32, k.text));
  ctx.globalAlpha = 1;
  if (input.qr) {
    const qr = qrcode(0, "M");
    qr.addData(input.qr);
    qr.make();
    const n = qr.getModuleCount();
    const qx = T.x + T.w - inset - qrSize;
    const qy = perf + (STUB - qrSize) / 2;
    ctx.fillStyle = k.surface;
    roundRect(ctx, qx, qy, qrSize, qrSize, 22);
    ctx.fill();
    const cell = (qrSize - 28) / n;
    ctx.fillStyle = k.text;
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c)) ctx.fillRect(qx + 14 + c * cell, qy + 14 + r * cell, Math.ceil(cell), Math.ceil(cell));
  }
  return canvas;
}

export function posterBlob(canvas: HTMLCanvasElement): Promise<Blob | null> {
  return new Promise((done) => canvas.toBlob((b) => done(b), "image/png"));
}
