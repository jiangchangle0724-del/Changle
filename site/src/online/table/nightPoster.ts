import QRCode from "qrcode";
import { SEATS, spot, STEP, FRONT } from "../../home/round";
import type { Lang } from "../../i18n";
import { ART, art } from "../../lib/art";
import { trackShare } from "../../lib/track";
import { fitName, recapDate } from "../../games/recapPoster";
import { SEAT_COLORS } from "../../shared/looks";
import type { NightPerson, NightView, SeatView } from "../../shared/protocol";
import { isSeated } from "../../shared/seat";
import { FACE, TUCKED, type Mood } from "./Guest";
import { seating, type Place } from "./layout";
import { CROWN, drawMood, moodsOf, type Moods } from "./moods";
import { nightAwards, nightLength, served } from "./nightAwards";

/** What the picture's link says: whoever scans it opens a table of their own. */
const LINK = "https://changle.ca/?from=poster";
const W = 1080;
const H = 1440;
/** one px of a 390px phone's table, on the picture */
const U = 1.9;
const HUB = { x: W / 2, y: 600 };

export const load = (src: string) =>
  new Promise<HTMLImageElement>((ok, no) => {
    const img = new Image();
    img.onload = () => ok(img);
    img.onerror = no;
    img.src = src;
  });

type Ctx = CanvasRenderingContext2D;

/** The table's top laid back and seen by the page's eye (table.css: 55 degrees, 420 away), a line at a time. */
function layBack(ctx: Ctx, flat: HTMLCanvasElement, size: number) {
  const far = 420 * U;
  const a = (55 * Math.PI) / 180;
  const half = size / 2;
  const top = (-half * Math.cos(a) * far) / (far + half * Math.sin(a));
  const bottom = (half * Math.cos(a) * far) / (far - half * Math.sin(a));
  const px = flat.width / size;
  const from = (y: number) => (y * far) / (Math.cos(a) * far + y * Math.sin(a));
  for (let y = Math.floor(top); y < bottom; y++) {
    const y0 = from(y);
    const y1 = from(y + 1);
    const k = far / (far - y0 * Math.sin(a));
    const row = Math.max(0, (y0 + half) * px);
    ctx.drawImage(flat, 0, row, flat.width, Math.min(flat.height - row, Math.max(1, (y1 - y0) * px)), HUB.x - half * k, HUB.y + y, size * k, 1.6);
  }
}

/** The 公仔 of everyone at the table who shows one, to draw them as it (`person`). */
export const minisOf = async (seats: readonly SeatView[]) => new Map(await Promise.all(seats.map(async (s) => [s.id, s.uid && isSeated(s.fg) ? await moodsOf(s.uid, s.fg).coming : null] as const)));

/** Someone as they sit at the table (Sitter.tsx: `mini`, their 公仔; else 骰子团子), standing on (x, y), their box `size` wide. */
export function person(ctx: Ctx, pic: (name: string) => HTMLImageElement, who: Pick<NightPerson, "c" | "h">, mini: Moods | null | undefined, mood: Mood, crown: boolean, x: number, y: number, size: number, /** nothing hides what's under the line they stand on: it ends there, or softly, as on the page (guest.css) */ ends?: "line" | "softly") {
  const left = x - size / 2;
  const top = y - size * 0.867;
  const put = (name: string) => ctx.drawImage(pic(name), left, top, size, size);
  if (mini) {
    const own = document.createElement("canvas");
    own.width = own.height = Math.ceil(size);
    const g = own.getContext("2d")!;
    drawMood(g, mini, mood, 0, 0, size);
    if (ends) {
      g.globalCompositeOperation = "destination-in";
      const fade = g.createLinearGradient(0, size * (ends === "line" ? 0.866 : 0.8), 0, size * (ends === "line" ? 0.868 : 0.94));
      fade.addColorStop(0, "black");
      fade.addColorStop(1, "transparent");
      g.fillStyle = fade;
      g.fillRect(0, 0, size, size);
    }
    ctx.drawImage(own, left, top);
    const k = size * CROWN.size;
    if (crown) ctx.drawImage(pic("hat-crown"), x - k / 2, top + size * (mini.top + CROWN.sink) - k * CROWN.head, k, k);
    return;
  }
  const arm = (side: 1 | -1, deg: number) => {
    ctx.save();
    ctx.translate(x + side * size * 0.233, top + size * 0.608);
    ctx.rotate((side * deg * Math.PI) / 180);
    ctx.drawImage(pic(`arm-${who.c}`), -size / 2, -size * 0.608, size, size);
    ctx.restore();
  };
  if (mood === "cheer" || mood === "dizzy" || mood === "wave") {
    const deg = mood === "dizzy" ? 82 : 32;
    if (mood !== "wave") arm(-1, deg);
    arm(1, deg);
  }
  put(`body-${who.c}`);
  put(`face-${FACE[mood]}`);
  if (who.h && !(crown && TUCKED.includes(who.h))) put(`hat-${who.h}`);
  if (crown) put("hat-crown");
}

/** `seats`: who is still at the table, to show the ones who have a 公仔 as it */
type PosterOf = { lang: Lang; custom: boolean; seats?: readonly SeatView[] };

/** 今晚战绩 as a picture: the evening's table with everyone at it, what was served, who got what. */
export async function drawNight(night: NightView, { lang, custom, seats = [] }: PosterOf) {
  const zh = lang === "zh";
  const style = getComputedStyle(document.documentElement);
  const token = (key: string) => style.getPropertyValue(`--${key}`).trim();
  const ink = token("color-bg");
  const moon = token("color-text");
  const soft = token("color-text-2");
  const display = token("font-display");
  const body = token("font-text");

  const awards = nightAwards(night, custom).slice(0, 4);
  const played = night.people.filter((p) => p.games > 0);
  const won = [...played].sort((a, b) => b.won - a.won || a.pens - b.pens);
  const best = won[0]?.won ? won[0] : undefined;
  const worst = awards.find((a) => a.key === "worst")?.who.map((p) => p.id) ?? [];
  const { order, at } = seating(played.length ? (best ? won : played) : night.people, best?.id ?? "", false);
  const moodOf = (p: NightPerson): Mood => (best && p.won === best.won ? "cheer" : worst.includes(p.id) ? "dizzy" : "happy");
  const games = served(night);

  /* ---------- the pictures ---------- */
  const names = new Set<string>(["hat-crown"]);
  for (const p of [...order, ...awards.map((a) => a.who[0])]) {
    names.add(`body-${p.c}`).add(`arm-${p.c}`).add(`face-${FACE[moodOf(p)]}`);
    if (p.h) names.add(`hat-${p.h}`);
  }
  for (const a of awards) names.add(`face-${FACE[a.mood]}`);
  const [base, inlay, bulbs, sign, lid, dishes, guests, qr, minis] = await Promise.all([
    load(`${ART}/table/base.webp`),
    load(`${ART}/table/inlay.svg`),
    load(`${ART}/table/bulbs.svg`),
    load(`${ART}/table/sign.webp`),
    load(`${ART}/table/cloche.webp`),
    Promise.all(games.map((g) => load(art("dish", g)))),
    Promise.all([...names].map(async (n) => [n, await load(art("guest", n))] as const)),
    QRCode.toCanvas(LINK, { margin: 3, scale: 6, errorCorrectionLevel: "M", color: { dark: ink, light: token("color-paper") } }),
    minisOf(seats),
    document.fonts.ready,
  ]);
  const pics = new Map(guests);
  const pic = (n: string) => pics.get(n)!;

  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;
  ctx.imageSmoothingQuality = "high";
  ctx.textBaseline = "alphabetic";
  const text = (value: string, x: number, y: number, size: number, color: string, width: number, font = body, weight = 800) => {
    ctx.font = `${weight} ${size}px ${font}`;
    ctx.fillStyle = color;
    ctx.fillText(fitName(value, width, (v) => ctx.measureText(v).width), x, y);
    return Math.min(width, ctx.measureText(value).width);
  };
  const box = (x: number, y: number, w: number, h: number, r: number, color: string) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    ctx.fill();
  };

  /* ---------- the room ---------- */
  ctx.fillStyle = ink;
  ctx.fillRect(0, 0, W, H);
  const glow = (x: number, y: number, r: number, color: string, alpha: number) => {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color);
    g.addColorStop(1, `${color}00`);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    ctx.globalAlpha = 1;
  };
  glow(300, 420, 720, SEAT_COLORS[4], 0.42);
  glow(860, 480, 640, SEAT_COLORS[0], 0.4);

  /* ---------- the words over it ---------- */
  text(zh ? "今晚战绩" : "Tonight", 64, 138, zh ? 92 : 88, moon, 700, display, 900);
  const n = night.games.length;
  text(zh ? `${order.length} 个人，${n} 局，${nightLength(night, lang)}` : `${order.length} people, ${n} ${n === 1 ? "game" : "games"}, ${nightLength(night, lang)}`, 66, 190, 32, moon, 720, body, 700);
  ctx.textAlign = "right";
  text(recapDate(Date.now()).replaceAll("-", "."), W - 64, 118, 34, soft, 260, display);
  ctx.textAlign = "left";

  /* ---------- everyone, behind the table ---------- */
  const px = (p: Place) => ({ x: HUB.x + p.x * U, y: HUB.y + p.y * U });
  for (const p of [...order].sort((a, b) => at.get(a.id)!.z - at.get(b.id)!.z)) {
    const place = at.get(p.id)!;
    const { x, y } = px(place);
    person(ctx, pic, p, minis.get(p.id), moodOf(p), p.id === best?.id, x, y, 190 * U * place.k);
  }

  /* ---------- the table ---------- */
  const bw = 486 * U;
  const bh = (bw * 2.46) / 3.24;
  ctx.drawImage(base, HUB.x - bw / 2, HUB.y + 69 * U - bh / 2, bw, bh);
  const flat = document.createElement("canvas");
  flat.width = flat.height = 1278;
  const fc = flat.getContext("2d")!;
  fc.drawImage(inlay, 0, 0, 1278, 1278);
  fc.drawImage(bulbs, 0, 0, 1278, 1278);
  layBack(ctx, flat, 426 * U);

  // the dishes, the far ones first and a little in the dark; a lid on what nobody got to
  const one = document.createElement("canvas");
  one.width = one.height = 480;
  const oc = one.getContext("2d")!;
  const seat = (i: number) => (i % 2 ? (i + 1) / 2 : -i / 2);
  Array.from({ length: SEATS }, (_, i) => ({ i, a: seat(i) * STEP }))
    .sort((p, q) => Math.cos(p.a) - Math.cos(q.a))
    .forEach(({ i, a }) => {
      const s = spot(a);
      const size = (207 * U * s.k) / FRONT;
      oc.globalCompositeOperation = "source-over";
      oc.clearRect(0, 0, 480, 480);
      oc.drawImage(dishes[i] ?? lid, 0, 0, 480, 480);
      oc.globalCompositeOperation = "source-atop";
      oc.globalAlpha = 0.5 * (1 - Math.pow((Math.cos(a) + 1) / 2, 0.8));
      oc.fillStyle = ink;
      oc.fillRect(0, 0, 480, 480);
      oc.globalAlpha = 1;
      ctx.drawImage(one, HUB.x + s.x * U - size / 2, HUB.y + s.y * U - size * 0.641, size, size);
    });

  const sw = 122 * U;
  ctx.drawImage(sign, HUB.x - sw / 2, HUB.y - sw * 0.76, sw, sw);
  ctx.textAlign = "center";
  const count = zh ? `${n} 局` : `${n} ${n === 1 ? "game" : "games"}`;
  ctx.font = `900 56px ${display}`;
  const big = Math.min(56, (56 * sw * 0.72) / ctx.measureText(count).width);
  text(count, HUB.x, HUB.y - sw * 0.76 + sw * 0.474 + big * 0.36, big, ink, sw, display, 900);

  // everyone's name on the rim in front of them
  for (const p of order) {
    const place = at.get(p.id)!;
    const { x, y } = px(place);
    ctx.font = `800 26px ${body}`;
    const name = fitName(p.name, Math.max(64, place.w * U - 34), (v) => ctx.measureText(v).width);
    const w = ctx.measureText(name).width + 28;
    const top = place.back ? y - 128 * place.k * U : y + 3 * U;
    ctx.globalAlpha = 0.82;
    box(x - w / 2, top, w, 38, 19, ink);
    ctx.globalAlpha = 1;
    text(name, x, top + 28, 26, moon, w, body);
  }
  ctx.textAlign = "left";

  /* ---------- who got what ---------- */
  const rows = Math.ceil(awards.length / 2);
  const high = 126;
  const start = 1238 - rows * (high + 18);
  awards.forEach((a, i) => {
    const wide = awards.length % 2 === 1 && i === awards.length - 1;
    const w = wide ? W - 128 : (W - 128 - 18) / 2;
    const x = 64 + (wide ? 0 : (i % 2) * (w + 18));
    const y = start + Math.floor(i / 2) * (high + 18);
    const p = a.who[0];
    box(x, y, w, high, 34, SEAT_COLORS[p.c]);
    // (in a window of night: their own colour on their own colour would be nobody)
    box(x + 9, y + 9, 150, high - 18, 26, ink);
    person(ctx, pic, p, minis.get(p.id), a.mood, a.key === "winner", x + 84, y + high - 1, 196, "line");
    const tx = x + 182;
    const tw = w - 182 - 24;
    const more = a.who.length > 1 ? (zh ? ` 等 ${a.who.length} 人` : ` +${a.who.length - 1}`) : "";
    text(a.title[lang], tx, y + 44, 26, ink, tw);
    ctx.font = `900 42px ${body}`;
    const room = tw - ctx.measureText(more).width;
    text(fitName(p.name, room, (v) => ctx.measureText(v).width) + more, tx, y + 88, 42, ink, tw + 20, body, 900);
    text(a.line[lang], tx, y + 115, 22, ink, tw, body, 700);
  });

  /* ---------- where to do this again ---------- */
  const q = 148;
  const foot = H - 40 - q;
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(W - 64 - q, foot, q, q, 22);
  ctx.clip();
  ctx.drawImage(qr, W - 64 - q, foot, q, q);
  ctx.restore();
  const dot = text("changle", 64, foot + 78, 66, moon, 600, display, 900);
  text(".", 64 + dot, foot + 78, 66, SEAT_COLORS[4], 60, display, 900);
  text(zh ? "扫码开一桌，手机就能玩" : "Scan to open a table. Phones are all you need", 66, foot + 124, 30, soft, 740, body, 700);

  const blob = await new Promise<Blob>((ok, no) => canvas.toBlob((b) => (b ? ok(b) : no(new Error("no picture"))), "image/png"));
  return new File([blob], `changle-${recapDate(Date.now())}.png`, { type: "image/png" });
}

export const shareNight = async (night: NightView, o: PosterOf) => sharePicture(await drawNight(night, o), o.lang === "zh" ? "今晚战绩" : "Tonight", "night");

/** Into the phone's own share sheet, or saved where there is none. `as`: what the back office counts it as. */
export async function sharePicture(file: File, title: string, as: string) {
  const files = [file];
  try {
    if (navigator.share && navigator.canShare?.({ files })) {
      await navigator.share({ files, title });
      trackShare(as);
      return;
    }
  } catch (error) {
    // closing the share sheet must not start a download (or count as a share)
    if (error instanceof DOMException && error.name === "AbortError") return;
  }
  const link = document.createElement("a");
  link.href = URL.createObjectURL(file);
  link.download = file.name;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  trackShare(as);
}
