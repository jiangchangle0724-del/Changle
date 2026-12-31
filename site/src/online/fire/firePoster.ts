import QRCode from "qrcode";
import { recapDate } from "../../games/recapPoster";
import type { Lang } from "../../i18n";
import { ART, art } from "../../lib/art";
import { SEAT_COLORS } from "../../shared/looks";
import type { SeatView } from "../../shared/protocol";
import { seatColor } from "../../account/Avatar";
import { TUCKED, type Mood } from "../table/Guest";
import { load } from "../../games/posterKit";
import { sharePicture } from "../table/nightPoster";
import { minisOf, sitter } from "../table/sitterPicture";

/** Whoever scans it opens a table of their own. */
const LINK = "https://changle.ca/?from=poster";
const W = 1080;
const H = 1440;
/** where the water begins */
const SHORE = 1000;

/** The moment the sky was fullest, kept (FireShow.tsx): `water`, where its water begins, as a share of its height. */
export type Kept = { pic: HTMLCanvasElement; water: number };

/** This table's fireworks as a picture: their own sky, over the city, with everyone under it. */
export async function drawFire({ kept, place, row, back, one, middle, host, top, year, words, toy: held, crowd, lang }: {
  kept: Kept | null;
  /** the picture of where it was (says.ts), if it wasn't over the city */
  place?: string;
  /** as they stood on the phone */
  row: SeatView[];
  back: { left: SeatView[]; right: SeatView[] };
  one?: SeatView;
  /** who has what it's for in front of them: `one`, or whoever is in the middle */
  middle?: SeatView;
  host: string;
  /** over the words: their name, or the year */
  top?: string;
  /** it's the year, and it's the news */
  year?: boolean;
  words: string;
  /** what stands with them */
  toy: string;
  /** what everyone is doing (says.ts, crowdDoes) */
  crowd: Mood;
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
    load(place ?? `${ART}/tv/city.webp`),
    load(art("hero", held)),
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

  if (place) {
    // the place itself, all of the picture, dimmed where the words are and at the foot; what flew about in it over that
    const cover = (pic: CanvasImageSource, w: number, h: number, low = 0.5) => {
      const k = Math.max(W / w, H / h);
      c.drawImage(pic, (W - w * k) / 2, (H - h * k) * low, w * k, h * k);
    };
    cover(city, city.width, city.height, 0.72);
    const dim = c.createLinearGradient(0, 0, 0, H);
    for (const [at, a] of [[0, 0.62], [0.3, 0.12], [0.62, 0], [0.86, 0.5], [1, 0.86]] as const) dim.addColorStop(at, `rgba(10,7,20,${a})`);
    c.fillStyle = dim;
    c.fillRect(0, 0, W, H);
    if (kept) cover(kept.pic, kept.pic.width, kept.pic.height);
  } else {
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
  if (year) {
    line(top!, 196, 168, 900);
    line(words, 330, zh ? 118 : 92, 960, pink);
  } else {
    if (top) line(top, 134, 72, 820);
    line(words, top ? 292 : 236, zh ? 148 : 116, 960, pink);
  }

  /* ---------- everyone on the shore, a big table in two rows ---------- */
  const big = 330;
  const mid = one ? big * 0.62 : 0;
  const pic = (n: string) => pics.get(n)!;
  const ground = 1236;
  // where each of a row stands, left to right, and whoever it is for between them
  const places = (left: number, right: number, size: number) => {
    const step = Math.min(size * 0.64, (W - 80 - mid) / Math.max(1, left + right));
    const from = W / 2 - ((left + right) * step + mid) / 2;
    return { xs: Array.from({ length: left + right }, (_, i) => from + (i + 0.5) * step + (i >= left ? mid : 0)), between: from + left * step + mid / 2 };
  };
  const at = one ? row.findIndex((s) => s.id === one.id) : row.length;
  const front = row.filter((s) => s.id !== one?.id);
  const size = behind.length ? 206 : 230;
  const fore = places(at, front.length - at, size);
  const stand = (s: SeatView, x: number, y: number, wide = size) => sitter(c, pic, { c: seatColor(s), h: s.h }, minis.get(s.id), crowd, s.id === host, x, y, wide, "softly");
  const farther = places(back.left.length, back.right.length, size).xs;
  behind.forEach((s, i) => stand(s, farther[i], ground - size * 0.56));
  front.forEach((s, i) => s.id !== middle?.id && stand(s, fore.xs[i], ground));
  // whoever it's for (or stands in the middle), up behind what it's for
  const x = one ? fore.between : (fore.xs[front.findIndex((s) => s.id === middle?.id)] ?? W / 2);
  if (middle) stand(middle, x, ground - (one ? 84 : 74), one ? big : size);
  const t = one ? 208 : 186;
  c.drawImage(toy, x - t / 2, ground - t * 0.62, t, t);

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
  c.fillText(zh ? `${when}，${people} 部手机一起${place ? "庆祝" : "放"}的` : `${when}. ${place ? "Celebrated on" : "Set off from"} ${people} ${people === 1 ? "phone" : "phones"}`, 58, foot + 110);

  const blob = await new Promise<Blob>((ok, no) => canvas.toBlob((b) => (b ? ok(b) : no(new Error("no picture"))), "image/png"));
  return new File([blob], `changle-${recapDate(Date.now())}.png`, { type: "image/png" });
}

export const shareFire = async (o: Parameters<typeof drawFire>[0]) => sharePicture(await drawFire(o), o.words, "fire", o.lang);
