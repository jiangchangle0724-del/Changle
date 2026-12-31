/**
 * 国王游戏 · an edict as one picture to send to the group chat: the court as it stood when it was
 * asked for (photographed by the stage, or painted where there's no 3D), or a photo somebody has
 * just taken of it being done; over it the gold silk with everyone's names in the order and the red
 * seal, and at its foot the day and a code to come and play. Painted on this phone, and it goes
 * nowhere until its owner sends it (Keep.tsx).
 */
import QRCode from "qrcode";
import { recapDate, recapLink } from "../../games/recapPoster";
import type { Lang, T } from "../../i18n";
import type { KingFrom } from "../../shared/protocol";
import crownPic from "./art/crown.webp";
import litTall from "./art/lit-tall.webp";
import { PICTURE, type Guest, type Still, type Summoned } from "./Court";
import { hatSheet, paintGuest, paintHat, tallOf } from "./guestArt";
import { crownPath, SLIP_FACE } from "./slipArt";
import { bitsOf, linesOf, type Named } from "./words";
import type { Mood } from "./faceArt";

export type EdictPicture = {
  lang: Lang;
  /** the order's words, and who's in them (their own names, whoever holds the phone) */
  words: T;
  /** the country the order comes from */
  from?: KingFrom;
  people: (Named | undefined)[];
  king: { id: string; name: string };
  /** the court: photographed, or (null) who's in it, to be painted */
  still: Still | null;
  guests: Guest[];
  called: Summoned[];
  /** everyone was: no numbers over their heads */
  all?: boolean;
  /** a photo of it being done, instead of the court */
  photo?: CanvasImageSource & { width: number; height: number };
};

const { w: W, h: H } = PICTURE;
const NIGHT = "#0e0c22";
const MOON = "#f5f4fd";
const HAZE = "#b9b3d9";
const GOLD = "#ffc24a";
const SEAL = "#c8102f";
const LACQUER = "#a30f2c";
const INK = "#2a1322";
const CREAM = "#fff0c9";
const TEXT = "'PingFang SC', 'Hiragino Sans GB', 'Noto Sans SC', 'Noto Sans CJK SC', 'Microsoft YaHei', system-ui, sans-serif";

/** the silk, between its two rollers; its foot stays put and it grows upward with its words */
const SILK = { x: 92, w: 896, foot: 1220 };
type Pen = CanvasRenderingContext2D;

const sheet = (w: number, h: number) => {
  const cv = document.createElement("canvas");
  cv.width = w;
  cv.height = h;
  return [cv, cv.getContext("2d")!] as const;
};
const load = (src: string) =>
  new Promise<HTMLImageElement>((done, fail) => {
    const i = new Image();
    i.onload = () => done(i);
    i.onerror = () => fail(new Error("no picture"));
    i.src = src;
  });
/** `src` filling a box, cut where it's too long; `at`: which part of what's too long stays, 0 the start */
function cover(c: Pen, src: CanvasImageSource & { width: number; height: number }, x: number, y: number, w: number, h: number, at = 0.5) {
  const k = Math.max(w / src.width, h / src.height);
  const sw = w / k;
  const sh = h / k;
  c.drawImage(src, (src.width - sw) / 2, (src.height - sh) * at, sw, sh, x, y, w, h);
}
/** a name cut to a width (an emoji can be several letters long: whole ones only) */
function fit(c: Pen, s: string, w: number) {
  if (c.measureText(s).width <= w) return s;
  const S = (Intl as unknown as { Segmenter?: new (l: undefined, o: { granularity: "grapheme" }) => { segment(s: string): Iterable<{ segment: string }> } }).Segmenter;
  const letters = S ? [...new S(undefined, { granularity: "grapheme" }).segment(s)].map((x) => x.segment) : [...s];
  while (letters.length > 1 && c.measureText(letters.join("") + "…").width > w) letters.pop();
  return letters.join("") + "…";
}
/** a line of words, its middle at (x, y) or its start there */
function say(c: Pen, s: string, x: number, y: number, font: string, color: string, align: CanvasTextAlign = "left") {
  c.font = font;
  c.fillStyle = color;
  c.textAlign = align;
  c.textBaseline = "alphabetic";
  const m = c.measureText("国H");
  c.fillText(s, x, y + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2);
}

/** Who's who, under their feet (the page's own name tags: .kg-tag), with the number they hold where nothing else shows it. */
function tag(c: Pen, name: string, color: string, x: number, y: number, most: number, n?: number) {
  c.font = `800 31px ${TEXT}`;
  const coin = n === undefined ? 0 : 38;
  const s = fit(c, name, most - 52 - coin);
  const w = c.measureText(s).width + 52 + coin;
  const left = Math.max(16, Math.min(W - 16 - w, x - w / 2));
  c.fillStyle = "rgba(14, 12, 34, 0.84)";
  c.strokeStyle = color;
  c.lineWidth = 4;
  c.beginPath();
  c.roundRect(left, y, w, 56, 28);
  c.fill();
  c.stroke();
  say(c, s, left + (w + coin) / 2, y + 28, c.font, MOON, "center");
  if (n === undefined) return;
  c.fillStyle = SEAL;
  c.beginPath();
  c.arc(left + 30, y + 28, 20, 0, Math.PI * 2);
  c.fill();
  say(c, String(n), left + 30, y + 28, `900 ${n > 9 ? 20 : 25}px ${SLIP_FACE}`, CREAM, "center");
}

/** The court for a phone without a 3D one: the drawn court's picture and people (Flat.tsx), stood for this shape. */
async function paintCourt(c: Pen, p: EdictPicture) {
  const [room, all, crown] = await Promise.all([load(litTall), hatSheet(), load(crownPic)]);
  // (three out front, and the king sits higher: the middle one would hide them)
  const seat = p.called.length > 2 ? 546 : 594;
  const w = W * 1.22;
  const h = w * (room.height / room.width);
  c.drawImage(room, (W - w) / 2, seat - 0.5076 * h, w, h);
  const one = (id: string, x: number, y: number, size: number, mood: Mood, crowned: boolean) => {
    const g = p.guests.find((x) => x.id === id);
    if (!g) return;
    const [cv, pen] = sheet(Math.round(size * 1.5), Math.round(size * tallOf(g)));
    paintGuest(pen, size, g, mood);
    if (!crowned) paintHat(pen, size, all, g);
    c.drawImage(cv, x - cv.width / 2, y - cv.height);
    if (crowned) c.drawImage(crown, x - size * 0.43, y - size * 0.97 - size * 0.86 * (crown.height / crown.width), size * 0.86, size * 0.86 * (crown.height / crown.width));
  };
  const on = p.called.some((x) => x.id === p.king.id);
  if (!on) one(p.king.id, W / 2, seat, 0.1063 * h, "giggle", true);
  if (p.all) {
    // (in rows of five, the back ones first, and the king out in front of them)
    const them = p.called.filter((x) => x.id !== p.king.id).map((x) => x.id);
    for (let row = Math.ceil(them.length / 5) - 1; row >= 0; row--) {
      const here = them.slice(row * 5, row * 5 + 5);
      here.forEach((id, i) => one(id, W / 2 + (i - (here.length - 1) / 2) * 184, 664 - row * 100, 164, "happy", false));
    }
    one(p.king.id, W / 2, 752, 178, "happy", true);
    return;
  }
  const n = p.called.length;
  const gap = n > 3 ? 960 / n : n > 2 ? 318 : 400;
  const size = n > 3 ? Math.min(236, gap * 0.86) : n > 2 ? 236 : 262;
  p.called.forEach((x, i) => {
    const at = W / 2 + (i - (n - 1) / 2) * gap - (n === 1 ? 210 : 0);
    const king = x.id === p.king.id;
    one(x.id, at, 704, size, king ? "dizzy" : i ? "sad" : "worried", king);
    const g = p.guests.find((y) => y.id === x.id);
    if (g) tag(c, g.name, g.color, at, 712, gap - 12, x.n);
  });
}

/** The seal, pressed by hand: the ink takes unevenly. */
function seal(c: Pen, x: number, y: number, s: number) {
  const [cv, g] = sheet(s * 2, s * 2);
  g.scale((s * 2) / 100, (s * 2) / 100);
  g.fillStyle = SEAL;
  g.beginPath();
  g.roundRect(4, 4, 92, 92, 13);
  g.fill();
  g.strokeStyle = g.fillStyle = "#ffe4b0";
  g.lineWidth = 2.6;
  g.beginPath();
  g.roundRect(11.5, 11.5, 77, 77, 8);
  g.stroke();
  g.beginPath();
  crownPath(g, 50, 40, 27);
  g.fill();
  g.font = `900 25px ${TEXT}`;
  g.textAlign = "center";
  g.textBaseline = "alphabetic";
  g.fillText("常乐", 50, 83);
  g.globalCompositeOperation = "destination-out";
  let seed = 23;
  const next = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  for (let i = 0; i < 150; i++) {
    g.globalAlpha = 0.25 + next() * 0.6;
    g.beginPath();
    g.arc(next() * 100, next() * 100, 0.2 + next() ** 5 * 1.7, 0, Math.PI * 2);
    g.fill();
  }
  c.save();
  c.translate(x, y);
  c.rotate(-0.12);
  c.globalAlpha = 0.94;
  c.globalCompositeOperation = "multiply";
  c.drawImage(cv, -s / 2, -s / 2, s, s);
  c.restore();
}

/** The gold silk with the order on it. Its top. */
function edict(c: Pen, p: EdictPicture, flag: HTMLImageElement | null) {
  const zh = p.lang === "zh";
  const bits = bitsOf(p.words, p.lang, p.people.some(Boolean));
  const most = SILK.w - 124;
  // as big as fits: the words, how wide each is, and their lines
  const set = (size: number) => {
    const font = `900 ${size}px ${TEXT}`;
    c.font = font;
    const names = p.people.map((x) => x && fit(c, x.name, size * 6.2));
    const wide = bits.map((b) => (b.k === undefined ? c.measureText(b.s).width : names[b.k] === undefined ? size * 1.3 : c.measureText(names[b.k]!).width + size * 1.72));
    const lines = linesOf(bits, wide, size * 0.3, most);
    const line = (l: number[]) => l.reduce((x, i, at) => x + wide[i] + (at && bits[i].gap ? size * 0.3 : 0), 0);
    return { size, font, names, wide, lines, line, tall: lines.length * size * 1.5, fits: Math.max(...lines.map(line)) <= most && lines.length * size * 1.5 <= 204 };
  };
  let t = set(68);
  for (const size of [62, 56, 50, 45, 40, 36, 33, 30]) if (!t.fits) t = set(size);
  // (where it comes from goes between the king's name and his words)
  const label = p.from ? 50 : 0;
  const h = 66 + 46 + label + 10 + t.tall + 112;
  const { x, w } = SILK;
  const y = SILK.foot - h;

  // its shadow, the silk, and the lacquer at its edges
  c.save();
  c.shadowColor = "rgba(0, 0, 0, 0.62)";
  c.shadowBlur = 70;
  c.shadowOffsetY = 34;
  c.fillStyle = CREAM;
  c.fillRect(x, y, w, h);
  c.restore();
  const silk = c.createLinearGradient(0, y, 0, y + h);
  silk.addColorStop(0, CREAM);
  silk.addColorStop(0.62, "#ffd98a");
  silk.addColorStop(1, "#f5b843");
  c.fillStyle = silk;
  c.fillRect(x, y, w, h);
  c.fillStyle = "rgba(168, 92, 12, 0.055)";
  for (let i = x; i < x + w; i += 10) c.fillRect(i, y, 3, h);
  const glow = c.createRadialGradient(W / 2, y - 30, 0, W / 2, y - 30, w * 0.62);
  glow.addColorStop(0, "rgba(255, 255, 255, 0.72)");
  glow.addColorStop(1, "rgba(255, 255, 255, 0)");
  c.fillStyle = glow;
  c.fillRect(x, y, w, h);
  for (const [at, tall, color] of [[0, 11, LACQUER], [11, 9, "#ffe9b0"], [h - 20, 9, "#ffe9b0"], [h - 11, 11, LACQUER]] as const) {
    c.fillStyle = color;
    c.fillRect(x, y + at, w, tall);
  }
  // the cloth falls away into the rollers
  for (const s of [-1, 1]) {
    const edge = s < 0 ? x : x + w;
    const dark = c.createLinearGradient(edge, 0, edge - s * 58, 0);
    dark.addColorStop(0, "rgba(120, 52, 6, 0.42)");
    dark.addColorStop(1, "rgba(120, 52, 6, 0)");
    c.fillStyle = dark;
    c.fillRect(s < 0 ? x : x + w - 58, y, 58, h);
  }
  for (const s of [-1, 1]) {
    const mid = s < 0 ? x - 6 : x + w + 6;
    c.save();
    c.shadowColor = "rgba(0, 0, 0, 0.55)";
    c.shadowBlur = 26;
    c.shadowOffsetY = 12;
    const red = c.createLinearGradient(mid - 21, 0, mid + 21, 0);
    for (const [k, col] of [[0, "#5e0a1e"], [0.38, "#d81f45"], [0.5, "#ff7d92"], [0.66, "#b51234"], [1, "#5e0a1e"]] as const) red.addColorStop(k, col);
    c.fillStyle = red;
    c.beginPath();
    c.roundRect(mid - 21, y - 20, 42, h + 40, 20);
    c.fill();
    c.restore();
    const cap = c.createLinearGradient(mid - 27, 0, mid + 27, 0);
    for (const [k, col] of [[0, "#a56308"], [0.42, "#ffd676"], [0.52, "#fff1c4"], [0.7, "#e09a20"], [1, "#8a4f04"]] as const) cap.addColorStop(k, col);
    c.fillStyle = cap;
    for (const at of [y - 34, y + h + 4]) {
      c.beginPath();
      c.roundRect(mid - 27, at, 54, 30, 15);
      c.fill();
    }
  }

  // the words
  const pad = /^[\x20-\x7e]/.test(p.king.name) ? " " : "";
  const red = "#a81430";
  c.font = `800 34px ${TEXT}`;
  const lord = fit(c, p.king.name, 300);
  say(c, zh ? `奉天承运，国王${pad}${lord}${pad}诏曰` : `By order of King ${lord}`, W / 2, y + 66 + 20, c.font, red, "center");
  if (p.from) {
    const mid = y + 66 + 46 + 28;
    const [place, name] = [p.from.place[p.lang], p.from.name[p.lang]];
    const bold = `900 30px ${TEXT}`;
    const plain = `700 30px ${TEXT}`;
    c.font = bold;
    const first = c.measureText(place).width;
    c.font = plain;
    const rest = c.measureText(name).width;
    const mark = flag ? 48 : 0;
    let at = W / 2 - (mark + first + 14 + rest) / 2;
    if (flag) c.drawImage(flag, at, mid - 18, 36, 36);
    at += mark;
    say(c, place, at, mid, bold, INK);
    say(c, name, at + first + 14, mid, plain, INK);
  }
  const top = y + 66 + 46 + label + 10;
  t.lines.forEach((l, n) => {
    const mid = top + (n + 0.5) * t.size * 1.5;
    let at = W / 2 - t.line(l) / 2;
    l.forEach((i, first) => {
      const b = bits[i];
      if (first && b.gap) at += t.size * 0.3;
      if (b.k === undefined) say(c, b.s, at, mid, t.font, INK);
      else {
        const who = p.people[b.k];
        const wide = t.wide[i] - t.size * 0.16;
        const left = at + t.size * 0.08;
        if (who) {
          c.fillStyle = who.color;
          c.beginPath();
          c.roundRect(left, mid - t.size * 0.67, wide, t.size * 1.34, t.size * 0.6);
          c.fill();
        }
        c.fillStyle = SEAL;
        c.beginPath();
        c.arc(left + t.size * 0.66, mid, t.size * 0.47, 0, Math.PI * 2);
        c.fill();
        say(c, String(who?.n ?? "?"), left + t.size * 0.66, mid, `900 ${t.size * (who && who.n > 9 ? 0.48 : 0.58)}px ${SLIP_FACE}`, CREAM, "center");
        if (who) say(c, t.names[b.k]!, left + t.size * 1.26, mid, t.font, NIGHT);
      }
      at += t.wide[i];
    });
  });
  say(c, zh ? "钦此" : "So be it", x + 58, SILK.foot - 66, `800 34px ${TEXT}`, red);
  seal(c, x + w - 86, SILK.foot - 70, 102);
  return y;
}

/** The night under it: what this is, the day, and a code to come and play. */
async function foot(c: Pen, p: EdictPicture) {
  const zh = p.lang === "zh";
  say(c, zh ? "国王游戏" : "King's Game", 72, 1322, `900 46px ${SLIP_FACE}`, MOON);
  say(c, `changle.ca · ${recapDate(Date.now())}`, 73, 1380, `800 30px ${SLIP_FACE}`, GOLD);
  const s = 158;
  const x = W - 62 - s;
  const y = 1266;
  const code = await QRCode.toCanvas(recapLink("kings-game"), { margin: 2, scale: 10, errorCorrectionLevel: "L", color: { dark: NIGHT, light: "#fff8e6" } });
  c.save();
  c.beginPath();
  c.roundRect(x, y, s, s, 18);
  c.clip();
  c.imageSmoothingEnabled = false;
  c.drawImage(code, x, y, s, s);
  c.restore();
  say(c, zh ? "扫一扫" : "Scan it", x - 22, 1330, `800 30px ${TEXT}`, MOON, "right");
  say(c, zh ? "你也来当国王" : "Be the king", x - 22, 1373, `700 26px ${TEXT}`, HAZE, "right");
}

export async function paintEdict(p: EdictPicture): Promise<HTMLCanvasElement> {
  await document.fonts.ready;
  const [cv, c] = sheet(W, H);
  c.imageSmoothingQuality = "high";
  c.fillStyle = NIGHT;
  c.fillRect(0, 0, W, H);
  if (p.photo) cover(c, p.photo, 0, 0, W, 1200, 0.38);
  else if (p.still) c.drawImage(p.still.canvas, 0, 0, W, H);
  else await paintCourt(c, p);
  // night comes up from the foot
  const dusk = c.createLinearGradient(0, p.photo ? 640 : 820, 0, p.photo ? 1200 : 1290);
  dusk.addColorStop(0, "rgba(14, 12, 34, 0)");
  dusk.addColorStop(0.62, "rgba(14, 12, 34, 0.7)");
  dusk.addColorStop(1, NIGHT);
  c.fillStyle = dusk;
  c.fillRect(0, 0, W, H);
  if (p.still && !p.photo) for (const t of p.still.tags) tag(c, t.name, t.color, t.x, t.y, p.still.tags.length > 1 ? 300 : 460);
  edict(c, p, p.from ? await load(`/art/flags/${p.from.flag}.svg`).catch(() => null) : null);
  if (p.photo) {
    // it was the king's idea: the crown hangs on the corner of the photo
    const crown = await load(crownPic);
    c.save();
    c.translate(148, 128);
    c.rotate(-0.24);
    c.shadowColor = "rgba(0, 0, 0, 0.5)";
    c.shadowBlur = 34;
    c.shadowOffsetY = 14;
    c.drawImage(crown, -104, -104 * (crown.height / crown.width), 208, 208 * (crown.height / crown.width));
    c.restore();
  }
  await foot(c, p);
  return cv;
}

export const fileOf = async (cv: HTMLCanvasElement) => {
  const blob = await new Promise<Blob>((done, fail) => cv.toBlob((b) => (b ? done(b) : fail(new Error("no picture"))), "image/jpeg", 0.92));
  return new File([blob], `changle-king-${recapDate(Date.now())}.jpg`, { type: "image/jpeg" });
};

/** A photo somebody took, small enough to paint with. */
export async function photoOf(file: File): Promise<HTMLCanvasElement> {
  const url = URL.createObjectURL(file);
  try {
    const i = await load(url);
    const k = Math.min(1, 1620 / Math.min(i.naturalWidth, i.naturalHeight));
    const [cv, c] = sheet(Math.max(1, Math.round(i.naturalWidth * k)), Math.max(1, Math.round(i.naturalHeight * k)));
    c.imageSmoothingQuality = "high";
    c.drawImage(i, 0, 0, cv.width, cv.height);
    return cv;
  } finally {
    URL.revokeObjectURL(url);
  }
}
