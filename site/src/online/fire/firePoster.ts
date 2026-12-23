import QRCode from "qrcode";
import { recapDate } from "../../games/recapPoster";
import type { Lang } from "../../i18n";
import { ART, art } from "../../lib/art";
import { SEAT_COLORS } from "../../shared/looks";
import type { FireSay, SeatView } from "../../shared/protocol";
import { seatColor } from "../../account/Avatar";
import { TUCKED } from "../table/Guest";
import { load } from "../../games/posterKit";
import { sharePicture } from "../table/nightPoster";
import { minisOf, sitter } from "../table/sitterPicture";
import { crowdDoes, SAYS } from "./says";

/** Whoever scans it opens a table of their own. */
const LINK = "https://changle.ca/?from=poster";
const W = 1080;
const H = 1440;
/** where the water begins */
const SHORE = 1000;

/** The moment the sky was fullest, kept (FireShow.tsx): `water`, where its water begins, as a share of its height. */
export type Kept = { pic: HTMLCanvasElement; water: number };

/** This table's fireworks as a picture: their own sky, over the city, with everyone under it. */
export async function drawFire({ kept, row, back, one, host, say, lang }: {
  kept: Kept | null;
  /** as they stood on the phone */
  row: SeatView[];
  back: { left: SeatView[]; right: SeatView[] };
  one?: SeatView;
  host: string;
  say: FireSay;
  lang: Lang;
}) {
  const behind = [...back.left, ...back.right];
  const people = row.length + behind.length;
  const zh = lang === "zh";
  const style = getComputedStyle(document.documentElement);
  const token = (key: string) => style.getPropertyValue(`--${key}`).trim();
  const [ink, moon, soft, violet, pink, display, body] = ["color-bg", "color-text", "color-text-2", "gel-violet", "gel-pink", "font-display", "font-text"].map(token);
  const names = new Set<string>(["hat-crown", "face-happy"]);
  for (const s of [...row, ...behind]) {
    names.add(`body-${seatColor(s)}`).add(`arm-${seatColor(s)}`);
    if (s.h && !(s.id === host && TUCKED.includes(s.h))) names.add(`hat-${s.h}`);
  }
  const [city, toy, guests, qr, minis] = await Promise.all([
    load(`${ART}/tv/city.webp`),
    load(art("hero", SAYS[say].art)),
    Promise.all([...names].map(async (n) => [n, await load(art("guest", n))] as const)),
    QRCode.toCanvas(LINK, { margin: 3, scale: 6, errorCorrectionLevel: "M", color: { dark: ink, light: token("color-paper") } }),
    minisOf([...row, ...behind]),
    document.fonts.ready,
  ]);
  const pics = new Map(guests);

  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const c = canvas.getContext("2d")!;
  c.imageSmoothingQuality = "high";
  const night = c.createLinearGradient(0, 0, 0, H);
  night.addColorStop(0, ink);
  night.addColorStop(0.58, `color-mix(in oklab, ${ink} 70%, ${violet})`);
  night.addColorStop(0.8, ink);
  c.fillStyle = night;
  c.fillRect(0, 0, W, H);

  // the city, its water starting on the shore (73.5% down its picture), melting into the night above and below
  const high = 520;
  const wide = (high * 2160) / 640;
  const far = document.createElement("canvas");
  far.width = W;
  far.height = high;
  const f = far.getContext("2d")!;
  f.drawImage(city, W / 2 - wide * 0.46, 0, wide, high);
  f.globalCompositeOperation = "destination-in";
  const edge = f.createLinearGradient(0, 0, 0, high);
  edge.addColorStop(0, "transparent");
  edge.addColorStop(0.26, "black");
  edge.addColorStop(0.8, "black");
  edge.addColorStop(1, "transparent");
  f.fillStyle = edge;
  f.fillRect(0, 0, W, high);
  c.drawImage(far, 0, SHORE - high * 0.735);

  // their own sky, laid so that its water meets this one; further down were the rockets still leaving their hands
  if (kept) {
    const { pic, water } = kept;
    const k = Math.max(W / pic.width, SHORE / (pic.height * water));
    const sky = document.createElement("canvas");
    sky.width = W;
    sky.height = SHORE + 160;
    const s = sky.getContext("2d")!;
    s.drawImage(pic, (W - pic.width * k) / 2, SHORE - pic.height * water * k, pic.width * k, pic.height * k);
    s.globalCompositeOperation = "destination-in";
    const shore = s.createLinearGradient(0, SHORE + 10, 0, SHORE + 160);
    shore.addColorStop(0, "black");
    shore.addColorStop(1, "transparent");
    s.fillStyle = shore;
    s.fillRect(0, 0, W, SHORE + 160);
    c.globalCompositeOperation = "lighter";
    c.drawImage(sky, 0, 0);
    c.globalCompositeOperation = "source-over";
  }

  /* ---------- what it says ---------- */
  c.textAlign = "center";
  const line = (value: string, y: number, size: number, max: number, glow = "") => {
    c.font = `900 ${size}px ${display}`;
    const fit = Math.min(size, (size * max) / c.measureText(value).width);
    c.font = `900 ${fit}px ${display}`;
    c.fillStyle = moon;
    c.shadowColor = glow || "transparent";
    c.shadowBlur = glow ? 46 : 0;
    c.fillText(value, W / 2, y);
    c.shadowBlur = 0;
    return fit;
  };
  if (one) line(one.name, 158, 72, 820);
  line(SAYS[say].say[lang], one ? 292 : 236, zh ? 148 : 116, 960, pink);

  /* ---------- everyone on the shore, a big table in two rows ---------- */
  const big = 330;
  const mid = one ? big * 0.62 : 0;
  const pic = (n: string) => pics.get(n)!;
  const ground = 1236;
  // where each of a row stands, left to right, with room in the middle for whoever it is for
  const places = (left: number, right: number, size: number) => {
    const step = Math.min(size * 0.64, (W - 80 - mid) / Math.max(1, left + right));
    const from = W / 2 - ((left + right) * step + mid) / 2;
    return Array.from({ length: left + right }, (_, i) => from + (i + 0.5) * step + (i >= left ? mid : 0));
  };
  const at = one ? row.findIndex((s) => s.id === one.id) : row.length;
  const front = row.filter((s) => s.id !== one?.id);
  const size = behind.length ? 206 : 230;
  const stand = (list: SeatView[], xs: number[], y: number) => list.forEach((s, i) => sitter(c, pic, { c: seatColor(s), h: s.h }, minis.get(s.id), crowdDoes(say), s.id === host, xs[i], y, size, "softly"));
  const fore = places(at, front.length - at, size);
  stand(behind, places(back.left.length, back.right.length, size), ground - size * 0.56);
  stand(front, fore, ground);
  // (between the two halves of the front row)
  const middle = one && front.length ? ((fore[at - 1] ?? fore[at] - mid) + (fore[at] ?? fore[at - 1] + mid)) / 2 : W / 2;
  if (one) sitter(c, pic, { c: seatColor(one), h: one.h }, minis.get(one.id), crowdDoes(say), one.id === host, middle, ground - 84, big, "softly");
  const t = one ? 208 : 190;
  c.drawImage(toy, middle - t / 2, ground - t * 0.62, t, t);

  /* ---------- when, and where to do it again ---------- */
  const q = 132;
  const foot = H - 34 - q;
  c.save();
  c.beginPath();
  c.roundRect(W - 56 - q, foot, q, q, 20);
  c.clip();
  c.drawImage(qr, W - 56 - q, foot, q, q);
  c.restore();
  c.textAlign = "left";
  c.fillStyle = moon;
  c.font = `900 58px ${display}`;
  c.fillText("changle", 56, foot + 62);
  const dot = c.measureText("changle").width;
  c.fillStyle = SEAT_COLORS[4];
  c.fillText(".", 56 + dot, foot + 62);
  c.fillStyle = soft;
  c.font = `700 29px ${body}`;
  const when = recapDate(Date.now()).replaceAll("-", ".");
  c.fillText(zh ? `${when}，${people} 部手机一起放的` : `${when}. Set off from ${people} ${people === 1 ? "phone" : "phones"}`, 58, foot + 110);

  const blob = await new Promise<Blob>((ok, no) => canvas.toBlob((b) => (b ? ok(b) : no(new Error("no picture"))), "image/png"));
  return new File([blob], `changle-${recapDate(Date.now())}.png`, { type: "image/png" });
}

export const shareFire = async (o: Parameters<typeof drawFire>[0]) => sharePicture(await drawFire(o), SAYS[o.say].say[o.lang], "fire", o.lang);
