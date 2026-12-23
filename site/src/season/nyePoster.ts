import QRCode from "qrcode";
import { type Ctx, guestPics, inks, load, mix, pen, person } from "../games/posterKit";
import { t, type Lang } from "../i18n";
import { ART, art } from "../lib/art";
import type { Person } from "../lib/crowd";
import { nyeNow } from "../router";
import { SEAT_COLORS } from "../shared/looks";
import { newYear } from "./NyeClock";
import { ANYONE } from "./NyeSky";
import { nye } from "./nyeText";

const W = 1080;
const H = 1440;
/** where the water begins */
const SHORE = 1010;
const PALE = "#fff3dc";
const GOLD = "#ffd36b";

/** A firework at its fullest (what sky.ts draws, standing still): sparks thrown out and drawn down a little, each with its tail; its light lies on the water from `shore` down. */
export function burst(ctx: Ctx, x: number, y: number, r: number, color: string, kind: "ball" | "willow" | "ring", seed: number, shore = SHORE) {
  let s = seed;
  const next = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const light = ctx.createRadialGradient(x, y, 0, x, y, r * 1.25);
  light.addColorStop(0, `${color}66`);
  light.addColorStop(0.5, `${color}22`);
  light.addColorStop(1, `${color}00`);
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  ctx.fillStyle = light;
  ctx.fillRect(x - r * 1.3, y - r * 1.3, r * 2.6, r * 2.6);
  ctx.lineCap = "round";
  const n = kind === "willow" ? 64 : kind === "ring" ? 46 : 96;
  const tilt = next() * 3;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + next() * 0.08;
    const far = r * (kind === "ring" ? 1 : i % 5 < 3 ? 0.86 + 0.14 * next() : 0.28 + 0.5 * next());
    const drop = (kind === "willow" ? 0.55 : 0.12) * r;
    const at = (q: number): [number, number] => {
      const [ox, oy] = [Math.cos(a) * far * q, Math.sin(a) * far * q * (kind === "ring" ? 0.36 : 1)];
      const [px, py] = kind === "ring" ? [ox * Math.cos(tilt) - oy * Math.sin(tilt), ox * Math.sin(tilt) + oy * Math.cos(tilt)] : [ox, oy];
      return [x + px, y + py + drop * q * q];
    };
    const from = kind === "willow" ? 0.24 : kind === "ring" ? 0.8 : 0.5;
    const [ax, ay] = at(from);
    const [mx, my] = at((from + 1) / 2);
    const [bx, by] = at(1);
    const own = i % 5 === 3 ? PALE : color;
    const tail = ctx.createLinearGradient(ax, ay, bx, by);
    tail.addColorStop(0, `${own}00`);
    tail.addColorStop(1, own);
    ctx.strokeStyle = tail;
    ctx.lineWidth = r * (0.009 + 0.006 * next());
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.quadraticCurveTo(mx, my, bx, by);
    ctx.stroke();
    ctx.fillStyle = PALE;
    ctx.beginPath();
    ctx.arc(bx, by, r * 0.011, 0, 7);
    ctx.fill();
  }
  // its light on the water, from the far shore towards us
  ctx.beginPath();
  ctx.rect(0, shore, ctx.canvas.width, ctx.canvas.height - shore);
  ctx.clip();
  ctx.translate(x, shore);
  ctx.scale(r * 0.0036, 1);
  const long = ctx.createRadialGradient(0, 0, 0, 0, 0, 220);
  long.addColorStop(0, `${color}66`);
  long.addColorStop(0.4, `${color}30`);
  long.addColorStop(1, `${color}00`);
  ctx.fillStyle = long;
  ctx.fillRect(-220, 0, 440, 220);
  ctx.restore();
}

/** The year in gold, as thick as a cake: its side first, a line at a time, then its face. */
export function goldYear(ctx: Ctx, year: string, y: number, size: number, display: string) {
  const x = ctx.canvas.width / 2;
  ctx.save();
  ctx.textAlign = "center";
  ctx.font = `900 ${size}px ${display}`;
  const deep = Math.round(size * 0.085);
  ctx.shadowColor = "#ffb84a";
  ctx.shadowBlur = 90;
  ctx.fillStyle = "#8a4a12";
  ctx.fillText(year, x, y + deep);
  ctx.shadowBlur = 0;
  for (let i = deep; i > 0; i--) {
    ctx.fillStyle = mix("#d8842a", "#6d3510", i / deep);
    ctx.fillText(year, x, y + i);
  }
  const face = ctx.createLinearGradient(0, y - size * 0.74, 0, y);
  face.addColorStop(0, "#fffbe9");
  face.addColorStop(0.42, "#ffdf87");
  face.addColorStop(0.52, "#ffc14d");
  face.addColorStop(1, "#ff9d3c");
  ctx.fillStyle = face;
  ctx.fillText(year, x, y);
  ctx.restore();
}

/** 跨年海报: Vancouver at midnight with the year over it and tonight's people on the shore. Whoever scans it has the games. */
export async function makePoster(lang: Lang, players: readonly Person[]) {
  const { year } = newYear(nyeNow());
  const zh = lang === "zh";
  const { ink, moon, soft, paper, display, body } = inks();
  const named = players.length > 1;
  const crew = (named ? players.slice(0, 9).map((p, i) => ({ c: p.c ?? i, h: p.h })) : ANYONE.slice(0, 7)).map((p) => ({ ...p, mood: "cheer" as const }));
  const [city, bottle, popper, pic, qr] = await Promise.all([
    load(`${ART}/tv/city.webp`),
    load(art("hero", "nye")),
    load(art("hero", "popper")),
    guestPics(crew),
    QRCode.toCanvas("https://changle.ca/nye?from=poster", { margin: 3, scale: 7, errorCorrectionLevel: "M", color: { dark: ink, light: paper } }),
    document.fonts.ready,
  ]);
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;
  ctx.imageSmoothingQuality = "high";
  const { text, fit, glow } = pen(ctx, body);

  /* ---------- the night, the city and its water ---------- */
  const night = ctx.createLinearGradient(0, 0, 0, H);
  night.addColorStop(0, ink);
  night.addColorStop(0.62, mix(ink, SEAT_COLORS[0], 0.34));
  night.addColorStop(0.86, ink);
  ctx.fillStyle = night;
  ctx.fillRect(0, 0, W, H);
  const high = 560;
  const wide = (high * 2160) / 640;
  const far = document.createElement("canvas");
  far.width = W;
  far.height = high;
  const f = far.getContext("2d")!;
  f.drawImage(city, W / 2 - wide * 0.44, 0, wide, high);
  f.globalCompositeOperation = "destination-in";
  const edge = f.createLinearGradient(0, 0, 0, high);
  edge.addColorStop(0, "#00000000");
  edge.addColorStop(0.28, "#000000");
  edge.addColorStop(0.82, "#000000");
  edge.addColorStop(1, "#00000000");
  f.fillStyle = edge;
  f.fillRect(0, 0, W, high);
  ctx.drawImage(far, 0, SHORE - high * 0.735);

  /* ---------- midnight ---------- */
  burst(ctx, 210, 330, 210, SEAT_COLORS[4], "ball", 11);
  burst(ctx, 872, 262, 236, GOLD, "willow", 23);
  burst(ctx, 556, 196, 168, SEAT_COLORS[3], "ball", 37);
  burst(ctx, 148, 640, 150, SEAT_COLORS[1], "ring", 5);
  burst(ctx, 926, 640, 172, SEAT_COLORS[0], "ball", 71);

  /* ---------- the words ---------- */
  goldYear(ctx, String(year), 548, fit(String(year), 330, 940, display, 900), display);
  ctx.textAlign = "center";
  ctx.shadowColor = ink;
  ctx.shadowBlur = 26;
  const together = t(lang, nye.together);
  text(together, W / 2, 694, fit(together, zh ? 92 : 74, 940, display, 900), moon, 940, display, 900);
  // (whose party it is, when they have written their names)
  const names = named && players.some((p) => !/^(?:\d+号|Seat \d+)$/.test(p.name)) ? players.slice(0, 9).map((p) => p.name).join(zh ? "、" : ", ") : "";
  if (names) text(names, W / 2, 750, fit(names, 38, 900), moon, 900, body, 700);
  ctx.shadowBlur = 0;

  /* ---------- everyone on the seawall ---------- */
  const ground = 1236;
  // (between the bottle and the popper)
  const size = Math.min(236, 800 / (crew.length * 0.62));
  const apart = size * 0.62;
  crew
    .map((p, i) => ({ p, x: W / 2 + (i - (crew.length - 1) / 2) * apart, out: Math.abs(i - (crew.length - 1) / 2) }))
    .sort((a, b) => b.out - a.out)
    .forEach(({ p, x }) => {
      glow(x, ground, size * 0.42, ink, 0.75, 0.22);
      person(ctx, pic, p, p.mood, false, x, ground, size);
    });
  ctx.drawImage(bottle, 2, ground - 164, 216, 216);
  ctx.save();
  ctx.translate(W - 6, ground - 152);
  ctx.scale(-1, 1);
  ctx.drawImage(popper, 0, 0, 196, 196);
  ctx.restore();

  /* ---------- where the games are ---------- */
  const q = 144;
  const foot = H - 34 - q;
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(W - 56 - q, foot, q, q, 20);
  ctx.clip();
  ctx.drawImage(qr, W - 56 - q, foot, q, q);
  ctx.restore();
  ctx.textAlign = "left";
  text("changle.ca/nye", 56, foot + 72, 56, moon, 760, display, 900);
  text(t(lang, nye.scan), 58, foot + 122, 31, soft, 760, body, 700);

  const blob = await new Promise<Blob>((ok, no) => canvas.toBlob((b) => (b ? ok(b) : no(new Error("no picture"))), "image/jpeg", 0.92));
  return new File([blob], `changle-${year}.jpg`, { type: "image/jpeg" });
}
