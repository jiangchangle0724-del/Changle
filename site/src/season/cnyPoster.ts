import QRCode from "qrcode";
import { type Ctx, guestPics, inks, load, mix, pen, person } from "../games/posterKit";
import { fill, t, type Lang } from "../i18n";
import { ART } from "../lib/art";
import type { Person } from "../lib/crowd";
import { nyeNow } from "../router";
import { SEAT_COLORS } from "../shared/looks";
import { cny, cnyClock, cnyLink, LUCK } from "./cnyText";
import { ANYONE } from "./NyeSky";
import { burst, goldYear } from "./nyePoster";

const W = 1080;
const H = 1440;
/** where the picture of the street ends, and where people stand on it */
const ROAD = 1236;
const GROUND = 1204;
const PAPER = ["#e0192f", "#c1142a", "#f0374a", "#a90f22", "#ffc24a"];

/** the same everywhere, every time */
const dice = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

/** A string of firecrackers from the top edge down, `long` of them two by two. (The share picture has them too: scripts/cny_og.mjs.) */
export function string(ctx: Ctx, pic: HTMLImageElement, x: number, long: number, lean: number, seed: number) {
  const next = dice(seed);
  const each = pic.naturalWidth / 4;
  const step = 46;
  const at = (i: number): [number, number] => [x + Math.sin(i / 5) * lean, i * step - 20];
  ctx.strokeStyle = "#e8c98a";
  ctx.lineWidth = 4;
  ctx.beginPath();
  for (let i = 0; i <= long; i++) ctx.lineTo(...at(i));
  ctx.stroke();
  for (let i = 1; i <= long; i++)
    for (const side of i === long ? [-1, 1, 0] : [-1, 1]) {
      const [kx, ky] = at(i);
      ctx.save();
      ctx.translate(kx, ky);
      ctx.rotate(-side * (0.66 + next() * 0.16));
      ctx.drawImage(pic, Math.floor(next() * 4) * each, 0, each, pic.naturalHeight, -25, -4, 50, 100);
      ctx.restore();
    }
}

/** Red paper lying on the road, seen from standing height. */
export function paper(ctx: Ctx, n: number, from: number, to: number, seed: number) {
  const next = dice(seed);
  for (let i = 0; i < n; i++) {
    const y = from + (to - from) * next();
    const near = 0.7 + (0.9 * (y - from)) / (to - from);
    ctx.save();
    ctx.translate(W * next(), y);
    ctx.rotate((next() - 0.5) * 0.7);
    ctx.fillStyle = PAPER[Math.floor(next() ** 1.6 * PAPER.length)];
    ctx.fillRect(0, 0, (7 + 12 * next()) * near, (3 + 3 * next()) * near);
    ctx.restore();
  }
}

/** 拜年卡: Chinatown's gate at midnight, the wish somebody drew over it in gold (`luck`), and tonight's people in front of it, wishing whoever gets this a happy new year. */
export async function makePoster(lang: Lang, players: readonly Person[], luck?: number) {
  const { year, animal } = cnyClock(nyeNow());
  const zh = lang === "zh";
  const { ink, moon, soft, paper: light, display, body, token } = inks();
  const red = token("cny-red");
  const named = players.length > 1;
  const crew = (named ? players.slice(0, 9).map((p, i) => ({ c: p.c ?? i, h: p.h })) : ANYONE.slice(0, 6)).map((p) => ({ ...p, mood: "cheer" as const }));
  const [street, cracker, pic, qr] = await Promise.all([
    load(`${ART}/cny/street.webp`),
    load(`${ART}/cny/cracker.webp`),
    guestPics(crew),
    QRCode.toCanvas(cnyLink + "poster", { margin: 3, scale: 7, errorCorrectionLevel: "M", color: { dark: ink, light } }),
    document.fonts.ready,
  ]);
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;
  ctx.imageSmoothingQuality = "high";
  const { text, fit, glow } = pen(ctx, body);

  /* ---------- the night, and midnight behind the roofs ---------- */
  const night = ctx.createLinearGradient(0, 0, 0, H);
  night.addColorStop(0, ink);
  night.addColorStop(0.36, mix(ink, SEAT_COLORS[0], 0.32));
  night.addColorStop(0.7, mix(ink, red, 0.6));
  night.addColorStop(0.88, ink);
  ctx.fillStyle = night;
  ctx.fillRect(0, 0, W, H);
  burst(ctx, 236, 520, 214, "#ff5a4a", "ball", 11, H);
  burst(ctx, 862, 486, 240, "#ffd36b", "willow", 23, H);
  burst(ctx, 548, 250, 150, "#ff8fb0", "ball", 37, H);

  /* ---------- the gate ---------- */
  const near = document.createElement("canvas");
  near.width = W;
  near.height = street.naturalHeight;
  const n = near.getContext("2d")!;
  n.drawImage(street, (W - street.naturalWidth) / 2, 0);
  n.globalCompositeOperation = "destination-in";
  const edge = n.createLinearGradient(0, near.height * 0.9, 0, near.height);
  edge.addColorStop(0, "#000000");
  edge.addColorStop(1, "#00000000");
  n.fillStyle = edge;
  n.fillRect(0, 0, W, near.height);
  ctx.drawImage(near, 0, ROAD - near.height);

  /* ---------- the wish ---------- */
  const wish = luck === undefined ? t(lang, cny.greeting) : LUCK[luck].wish;
  goldYear(ctx, wish, 316, fit(wish, 208, 780, display, 900), display);
  ctx.textAlign = "center";
  ctx.shadowColor = ink;
  ctx.shadowBlur = 26;
  // (whose card it is, when they have written their names)
  const names = named && players.some((p) => !/^(?:\d+号|Seat \d+)$/.test(p.name)) ? players.slice(0, 9).map((p) => p.name).join(zh ? "、" : ", ") : "";
  const year_ = `${year} · ${fill(t(lang, cny.happy), { animal: t(lang, animal) })}`;
  text(year_, W / 2, 412, fit(year_, zh ? 54 : 48, 760, display, 900), moon, 760, display, 900);
  const from = fill(t(lang, cny.from), { names });
  if (names) text(from, W / 2, 470, fit(from, 36, 740), moon, 740, body, 700);
  ctx.shadowBlur = 0;

  /* ---------- the firecrackers, and everyone on what is left of the last ones ---------- */
  string(ctx, cracker, 74, 17, 10, 5);
  string(ctx, cracker, W - 74, 17, -10, 9);
  paper(ctx, 260, GROUND - 74, ROAD + 6, 3);
  const size = Math.min(236, 900 / (crew.length * 0.62));
  const apart = size * 0.62;
  crew
    .map((p, i) => ({ p, x: W / 2 + (i - (crew.length - 1) / 2) * apart, out: Math.abs(i - (crew.length - 1) / 2) }))
    .sort((a, b) => b.out - a.out)
    .forEach(({ p, x }) => {
      glow(x, GROUND, size * 0.42, ink, 0.75, 0.22);
      person(ctx, pic, p, p.mood, false, x, GROUND, size);
    });
  paper(ctx, 90, GROUND + 4, ROAD + 34, 17);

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
  text("changle.ca/cny", 56, foot + 72, 56, moon, 760, display, 900);
  text(t(lang, cny.scan), 58, foot + 122, 31, soft, 760, body, 700);

  const blob = await new Promise<Blob>((ok, no) => canvas.toBlob((b) => (b ? ok(b) : no(new Error("no picture"))), "image/jpeg", 0.92));
  return new File([blob], `changle-cny-${year}.jpg`, { type: "image/jpeg" });
}
