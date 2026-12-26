/**
 * 猜歌名's poster (Dec 21): the game pressed into a record, a stretch of groove for every song in the
 * colour of whoever got it, and a code that plays the very same songs. It doesn't say which songs they
 * were: that's for whoever scans it to find out. Drawn on this phone; nothing goes anywhere till its
 * owner sends it.
 */
import QRCode from "qrcode";
import { sleeveArt, type Rec } from "../../data/records";
import { art } from "../../lib/art";
import { FACE, TUCKED, type Mood } from "../../online/table/Guest";
import type { Look } from "./looks";
import { bandsOf, type Cut } from "./ScoreDisc";

/** three by four: how 小红书 and 朋友圈 show a picture whole */
export const POSTER_W = 1080;
export const POSTER_H = 1440;
export const DISPLAY = '"Unbounded Variable", "PingFang SC", "Noto Sans SC", "Noto Sans CJK SC", "Microsoft YaHei", sans-serif';
export const TEXT = '"Figtree Variable", "PingFang SC", "Noto Sans SC", "Noto Sans CJK SC", "Microsoft YaHei", sans-serif';
export const NIGHT = "#0e0c22";
export const MOON = "#f5f4fd";
export const HAZE = "#b6b4d0";

export type PosterGuest = { name: string; score: number; look: Look };
export type PosterOf = {
  zh: boolean;
  rec: Rec;
  /** the record's name, or the singer's */
  title: string;
  /** what the top line says after the game's name: the date, 今日唱片 */
  when: string;
  cuts: Cut[];
  /** the big line: 小美赢了, KTV 麦霸 */
  line: string;
  /** one alone: the score and what it's out of */
  score: number;
  most: number;
  /** two or more: everyone, the best first */
  guests: PosterGuest[];
  link: string;
  /** what scanning it brings: the same songs, or the game */
  same: boolean;
};

export const alpha = (hex: string, a: number) => {
  const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex);
  return m ? `rgba(${parseInt(m[1], 16)}, ${parseInt(m[2], 16)}, ${parseInt(m[3], 16)}, ${a})` : hex;
};
export async function picture(src: string, far = false): Promise<HTMLImageElement | null> {
  const img = new Image();
  // (from another site: only with its leave, or the poster couldn't be read back)
  if (far) img.crossOrigin = "anonymous";
  img.src = src;
  try {
    await img.decode();
    return img;
  } catch {
    return null;
  }
}
/** Someone as they look in the game (Guest.tsx's layers, laid over one another), 360 square, feet 86.7% down. */
export async function figure(look: Look, mood: Mood) {
  const up = mood === "cheer";
  const hat = look.hat && !(look.crown && TUCKED.includes(look.hat)) ? `hat-${look.hat}` : null;
  const [arm, body, face, on, crown] = await Promise.all([up ? `arm-${look.c}` : null, `body-${look.c}`, `face-${FACE[mood]}`, hat, look.crown ? "hat-crown" : null].map((n) => (n ? picture(art("guest", n)) : null)));
  if (!body) return null;
  const cv = document.createElement("canvas");
  cv.width = cv.height = 360;
  const c = cv.getContext("2d")!;
  if (arm)
    for (const side of [-1, 1]) {
      c.save();
      c.translate(180 + side * 0.233 * 360, 0.608 * 360);
      c.rotate((side * 38 * Math.PI) / 180);
      c.drawImage(arm, -180, -0.608 * 360, 360, 360);
      c.restore();
    }
  for (const layer of [body, face, on, crown]) if (layer) c.drawImage(layer, 0, 0, 360, 360);
  return cv;
}

export async function drawPoster(o: PosterOf): Promise<Blob | null> {
  const { zh, rec, cuts, guests } = o;
  await Promise.all([document.fonts.load(`900 100px ${DISPLAY}`, "changle 0123456789"), document.fonts.load(`700 40px ${TEXT}`, "changle")]).catch(() => undefined);
  const cv = document.createElement("canvas");
  cv.width = POSTER_W;
  cv.height = POSTER_H;
  const c = cv.getContext("2d");
  if (!c) return null;
  const [wax, toy, ...dolls] = await Promise.all([picture("/art/v1/deck/vinyl.webp"), picture(sleeveArt(rec)), ...guests.slice(0, 5).map((g, i) => figure(g.look, i === 0 ? "cheer" : "happy"))]);

  c.fillStyle = NIGHT;
  c.fillRect(0, 0, POSTER_W, POSTER_H);
  const pool = (x: number, y: number, r: number, color: string, a: number) => {
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, alpha(color, a));
    g.addColorStop(1, alpha(color, 0));
    c.fillStyle = g;
    c.fillRect(0, 0, POSTER_W, POSTER_H);
  };
  pool(120, 60, 980, rec.gel, 0.46);
  pool(1000, 980, 900, rec.deep, 0.5);

  c.textBaseline = "alphabetic";
  const size = (text: string, want: number, width: number, font: string, weight = 800) => {
    c.font = `${weight} ${want}px ${font}`;
    const w = c.measureText(text).width;
    return w > width ? Math.floor((want * width) / w) : want;
  };
  const say = (text: string, x: number, y: number, want: number, color: string, width: number, font = TEXT, weight = 800) => {
    c.font = `${weight} ${size(text, want, width, font, weight)}px ${font}`;
    c.fillStyle = color;
    c.fillText(text, x, y);
    return c.measureText(text).width;
  };

  /* the game and the record it was */
  say(`${zh ? "猜歌名" : "Name That Tune"} · ${o.when}`, 64, 104, 34, rec.gel, 680, DISPLAY);
  say(o.title, 60, zh ? 226 : 206, zh ? 108 : 82, MOON, 700, DISPLAY, 900);
  // its sleeve, up in the corner
  c.save();
  c.translate(900, 168);
  c.rotate(0.09);
  c.shadowColor = "rgba(4, 3, 12, 0.7)";
  c.shadowBlur = 40;
  c.shadowOffsetY = 14;
  const face = c.createLinearGradient(-110, -110, 110, 110);
  face.addColorStop(0, rec.gel);
  face.addColorStop(1, rec.deep);
  c.fillStyle = face;
  c.beginPath();
  c.roundRect(-112, -112, 224, 224, 16);
  c.fill();
  c.shadowColor = "transparent";
  if (toy) c.drawImage(toy, -100, -100, 204, 204);
  c.restore();

  /* tonight's record */
  const X = POSTER_W / 2;
  const Y = 632;
  const R = 344;
  c.save();
  c.shadowColor = "rgba(4, 3, 12, 0.85)";
  c.shadowBlur = 80;
  c.shadowOffsetY = 34;
  c.beginPath();
  c.arc(X, Y, R, 0, Math.PI * 2);
  c.fillStyle = "#0b0a13";
  c.fill();
  c.restore();
  if (wax) c.drawImage(wax, X - R * 1.28, Y - R * 1.28, R * 2.56, R * 2.56);
  const n = Math.max(1, cuts.length);
  const gap = n > 1 ? 0.05 : 0;
  c.lineCap = "butt";
  cuts.forEach((k, i) => {
    const a0 = (i / n) * 2 * Math.PI - Math.PI / 2 + gap / 2;
    const a1 = ((i + 1) / n) * 2 * Math.PI - Math.PI / 2 - gap / 2;
    for (const b of bandsOf(k)) {
      c.beginPath();
      c.arc(X, Y, R * 0.9 * b.r, a0, a1);
      c.lineWidth = R * 0.9 * b.w;
      c.strokeStyle = b.color;
      c.stroke();
    }
  });
  const L = R * 0.46;
  const label = c.createRadialGradient(X - L * 0.34, Y - L * 0.44, 0, X, Y, L * 1.2);
  label.addColorStop(0, "#ffffff");
  label.addColorStop(0.18, rec.gel);
  label.addColorStop(0.6, rec.gel);
  label.addColorStop(1, rec.deep);
  c.beginPath();
  c.arc(X, Y, L, 0, Math.PI * 2);
  c.fillStyle = label;
  c.fill();
  c.textAlign = "center";
  if (guests.length) {
    const d = dolls[0];
    if (d) c.drawImage(d, X - L * 1.08, Y - L * 1.24, L * 2.16, L * 2.16);
  } else {
    say(String(o.score), X, Y + 44, 150, NIGHT, L * 1.7, DISPLAY, 900);
    say(zh ? `满分 ${o.most}` : `out of ${o.most}`, X, Y + 96, 38, NIGHT, L * 1.5);
  }
  say(o.line, X, 1076, 78, MOON, 950, DISPLAY, 900);

  /* everyone, or what they'd say of a score like that */
  c.textAlign = "left";
  const floor = 1150;
  if (guests.length) {
    const row = guests.slice(0, 5);
    const each = Math.min(136, 640 / row.length);
    row.forEach((g, i) => {
      const x = 64 + each * i;
      const d = dolls[i];
      // (standing on one line, whatever they have on)
      const w = each * 1.34;
      if (d) c.drawImage(d, x + each * 0.4 - w / 2, floor + each - w * 0.867, w, w);
      c.textAlign = "center";
      say(g.name, x + each * 0.4, floor + each * 1.02 + 34, 28, MOON, each - 8);
      say(String(g.score), x + each * 0.4, floor + each * 1.02 + 78, 40, g.look.color, each - 8, DISPLAY, 900);
      c.textAlign = "left";
    });
    if (guests.length > row.length) say(zh ? `还有 ${guests.length - row.length} 人` : `+${guests.length - row.length}`, 64 + each * row.length, floor + 80, 26, HAZE, 120);
  } else {
    say(o.same ? (zh ? "同一张唱片，你能拿几分？" : "Same record. Your score?") : zh ? "你也来猜几首" : "Your turn", 64, floor + 78, 46, MOON, 620, DISPLAY);
    say(zh ? "扫码就开始，不用下载" : "Scan and play. Nothing to install", 66, floor + 134, 32, HAZE, 620, TEXT, 700);
    say("changle.ca", 64, floor + 214, 44, rec.gel, 620, DISPLAY, 900);
  }

  /* the code: the very same songs */
  const code = QRCode.create(o.link, { errorCorrectionLevel: "L" }).modules;
  const side = 240;
  const qx = POSTER_W - 66 - side;
  const qy = guests.length ? 1112 : 1144;
  c.fillStyle = "#ffffff";
  c.beginPath();
  c.roundRect(qx - 18, qy - 18, side + 36, side + 36, 26);
  c.fill();
  c.fillStyle = NIGHT;
  const unit = side / code.size;
  for (let row = 0; row < code.size; row++) for (let col = 0; col < code.size; col++) if (code.data[row * code.size + col]) c.fillRect(qx + col * unit, qy + row * unit, unit + 0.4, unit + 0.4);
  if (guests.length) {
    c.textAlign = "center";
    say(o.same ? (zh ? "扫码猜同一张唱片" : "Scan: the same songs") : zh ? "扫码一起玩" : "Scan to play", qx + side / 2, 1402, 27, MOON, side + 30);
    c.textAlign = "left";
  }
  return new Promise((ok) => cv.toBlob(ok, "image/jpeg", 0.93));
}
