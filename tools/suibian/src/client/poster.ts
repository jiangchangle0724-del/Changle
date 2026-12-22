// The result poster (Steve, 2026-12-02: 最惊艳的): one picture of where the table is eating, to save
// or send to the group chat. Since 2026-12-21 it's the table itself, seen from above as on every screen:
// the place on the plate in the middle, everyone around it, 骰子团子 at the head, and a code that opens
// 随便 for whoever sees it. Drawn on a canvas in the page's own tokens and fonts; the place's photo
// comes through /api/photo, from this site, so the canvas can still be saved.
import qrcode from "qrcode-generator";
import type { ComponentChild } from "preact";
import type { DishId } from "./art/dishes";
import { HEAD, MINE, seating } from "./seats";
import { AVATAR_GELS } from "./ui/colors";

export interface PosterInput {
  /** "今天就吃这家！", or the planned day and time. */
  title: string;
  /** 「吃什么？」「随便。」 over it, when nobody else is at the table. */
  ask: string;
  /** "随便 · changle.ca/eat". */
  brand: string;
  name: string;
  /** Its dish, on the plate when there's no photo. */
  dish: DishId;
  /** "日料 · $$ · ★ 4.6 · 走路约 6 分钟". */
  info: string;
  address?: string;
  /** Who's eating: names, the first letter of each on a seat. */
  members: string[];
  /** "小王、小李 一起吃"; empty for one. */
  together: string;
  /** The photo, from this site (/api/photo?u=…). */
  photo?: string;
  /** "照片：…" (Google asks for the author to be shown with the photo). */
  photoBy?: string;
  /** "数据来自 Google Maps". */
  credit: string;
  /** What the code opens. */
  qr: string;
  qrLabel: string;
  /** "就它了！". */
  stamp: string;
}

/** 3:4, as 小红书 and a phone's photo have it. */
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
    sun: color("--color-sun", "moccasin"),
    text: color("--color-text", "black"),
    text2: color("--color-text-2", "gray"),
    wood: color("--color-wood", "moccasin"),
    woodDeep: color("--color-wood-deep", "burlywood"),
    woodLine: color("--color-wood-line", "peru"),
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

/** One of the page's own drawings (a dish, 骰子团子) as a picture the canvas can take. */
async function drawing(what: ComponentChild): Promise<HTMLImageElement | null> {
  const { render } = await import("preact");
  const box = document.createElement("div");
  render(what, box);
  const svg = box.querySelector("svg");
  if (!svg) return null;
  svg.setAttribute("xmlns", "http://www.w3.org/2000/svg");
  svg.setAttribute("width", "600");
  svg.setAttribute("height", "600");
  const src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(svg))}`;
  render(null, box);
  return loadImage(src);
}

export async function drawPoster(input: PosterInput): Promise<HTMLCanvasElement> {
  const k = tokens();
  await document.fonts?.ready;
  const { h } = await import("preact");
  const { Dish } = await import("./art/dishes");
  const { Mascot } = await import("./art/mascot");
  const [photo, dish, host] = await Promise.all([input.photo ? loadImage(input.photo) : null, drawing(h(Dish, { id: input.dish })), drawing(h(Mascot, { face: "yum", arms: false }))]);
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
  const lines = (weight: number, size: number, s: string, width: number, max: number) => (font(weight, size), wrap((x) => ctx.measureText(x).width, s, width, max));
  const circle = (x: number, y: number, r: number) => {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
  };
  const lifted = (blur: number, down: number, dark: number, draw: () => void) => {
    ctx.save();
    ctx.shadowColor = `rgba(14, 12, 34, ${dark})`;
    ctx.shadowBlur = blur;
    ctx.shadowOffsetY = down;
    draw();
    ctx.restore();
  };

  // The page, with the morning sun on it.
  ctx.fillStyle = k.bg;
  ctx.fillRect(0, 0, W, H);
  const sun = ctx.createRadialGradient(W / 2, 0, 0, W / 2, 0, H * 0.8);
  sun.addColorStop(0, k.sun);
  sun.addColorStop(1, k.bg);
  ctx.fillStyle = sun;
  ctx.fillRect(0, 0, W, H);
  ctx.textBaseline = "alphabetic";

  // Who, and what it says.
  const width = W - PAD * 2;
  const who = lines(600, 32, input.together || input.ask, width, 1);
  who.forEach((l) => text(l, W / 2, 84, k.text2, "center"));
  const title = lines(900, 64, input.title, width, 1);
  title.forEach((l) => text(l, W / 2, 164, k.text, "center"));

  // The words at the foot first, so the table takes the rest of the picture and nothing is left empty.
  const foot = { x: PAD, y: H - PAD - 212, w: width, h: 212 };
  const name = lines(900, 78, input.name, width, 2);
  const info = lines(600, 34, input.info, width, 1);
  const address = input.address ? lines(500, 30, input.address, width, 1) : [];
  const words = name.length * 88 + info.length * 56 + address.length * 46;
  let y = foot.y - 44 - words;

  // The table, as big as what's left allows: wood, the white turntable, the place on its plate.
  const top = 196;
  const room = y - 18 - top;
  const seat = 46;
  const R = Math.min(400, (room - seat * 2 - 12) / 2);
  const cx = W / 2;
  const cy = top + seat + 12 + R;
  const wood = ctx.createLinearGradient(cx - R, cy - R, cx + R, cy + R);
  wood.addColorStop(0, k.wood);
  wood.addColorStop(1, k.woodDeep);
  lifted(70, 26, 0.26, () => {
    ctx.fillStyle = wood;
    circle(cx, cy, R);
    ctx.fill();
  });
  ctx.strokeStyle = k.woodLine;
  ctx.lineWidth = 2;
  circle(cx, cy, R * 0.955);
  ctx.stroke();
  lifted(30, 10, 0.2, () => {
    ctx.fillStyle = k.bg;
    circle(cx, cy, R * 0.86);
    ctx.fill();
  });
  ctx.save();
  ctx.setLineDash([1, 13]);
  ctx.lineCap = "round";
  ctx.lineWidth = 5;
  circle(cx, cy, R * 0.815);
  ctx.stroke();
  ctx.restore();
  const plate = R * 0.755;
  if (photo) {
    ctx.save();
    circle(cx, cy, plate);
    ctx.clip();
    const scale = Math.max((plate * 2) / photo.width, (plate * 2) / photo.height);
    ctx.drawImage(photo, cx - (photo.width * scale) / 2, cy - (photo.height * scale) / 2, photo.width * scale, photo.height * scale);
    ctx.restore();
  } else if (dish) {
    ctx.drawImage(dish, cx - plate, cy - plate, plate * 2, plate * 2);
  }

  // Everyone around it, as they sat: 骰子团子 at the head.
  const at = (deg: number) => ({ x: cx + R * Math.cos((deg * Math.PI) / 180), y: cy + R * Math.sin((deg * Math.PI) / 180) });
  if (host) {
    const p = at(HEAD);
    ctx.drawImage(host, p.x - 66, p.y - 70, 132, 132);
  }
  const people = input.members.length > 1 ? input.members.slice(0, 11) : [];
  const seats = [MINE, ...seating(Math.max(0, people.length - 1)).taken];
  people.forEach((m, i) => {
    const p = at(seats[i]);
    lifted(20, 8, 0.24, () => {
      ctx.fillStyle = k.faces[i % k.faces.length];
      circle(p.x, p.y, seat);
      ctx.fill();
    });
    ctx.lineWidth = 6;
    ctx.strokeStyle = k.bg;
    circle(p.x, p.y, seat - 3);
    ctx.stroke();
    font(800, 38);
    ctx.textBaseline = "middle";
    text(Array.from(m)[0] ?? "", p.x, p.y + 2, k.onGel, "center");
    ctx.textBaseline = "alphabetic";
  });

  // The seal, tilted over the plate's foot, clear of every face.
  ctx.save();
  ctx.translate(cx, cy + plate * 0.62);
  ctx.rotate((-7 * Math.PI) / 180);
  font(900, 62, k.display);
  const sw = ctx.measureText(input.stamp).width + 60;
  ctx.globalAlpha = 0.92;
  ctx.fillStyle = k.bg;
  roundRect(ctx, -sw / 2, -58, sw, 106, 24);
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.lineWidth = 7;
  ctx.strokeStyle = k.seal;
  roundRect(ctx, -sw / 2, -58, sw, 106, 24);
  ctx.stroke();
  text(input.stamp, 0, 19, k.seal, "center");
  ctx.restore();

  // The place: its name big, what it is, where.
  font(900, 78, k.display);
  for (const l of name) text(l, W / 2, (y += 88) - 14, k.text, "center");
  font(600, 34);
  for (const l of info) text(l, W / 2, (y += 56) - 12, k.text2, "center");
  font(500, 30);
  for (const l of address) text(l, W / 2, (y += 46) - 12, k.text2, "center");

  // The foot: a code that opens 随便, and what it is.
  ctx.fillStyle = k.sun;
  roundRect(ctx, foot.x, foot.y, foot.w, foot.h, 44);
  ctx.fill();
  const qr = qrcode(0, "M");
  qr.addData(input.qr);
  qr.make();
  const n = qr.getModuleCount();
  const size = foot.h - 48;
  const qx = foot.x + foot.w - size - 24;
  const qy = foot.y + 24;
  ctx.fillStyle = k.bg;
  roundRect(ctx, qx, qy, size, size, 24);
  ctx.fill();
  const cell = (size - 28) / n;
  ctx.fillStyle = k.text;
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c)) ctx.fillRect(qx + 14 + c * cell, qy + 14 + r * cell, Math.ceil(cell), Math.ceil(cell));
  const left = foot.x + 36;
  const wide = qx - left - 28;
  const says = lines(800, 40, input.qrLabel, wide, 2);
  const from = foot.y + (foot.h - says.length * 50 - 74) / 2;
  says.forEach((l, i) => text(l, left, from + 40 + i * 50, k.text));
  lines(700, 28, input.brand, wide, 1).forEach((l) => text(l, left, from + says.length * 50 + 36, k.text2));
  // (Google asks for the photo's author and its own name on the same picture.)
  lines(500, 22, [photo && input.photoBy, input.credit].filter(Boolean).join(" · "), wide, 1).forEach((l) => text(l, left, from + says.length * 50 + 70, k.text2));
  return canvas;
}

export function posterBlob(canvas: HTMLCanvasElement): Promise<Blob | null> {
  return new Promise((done) => canvas.toBlob((b) => done(b), "image/png"));
}
