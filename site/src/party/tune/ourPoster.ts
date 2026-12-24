/**
 * 一人一首's poster (Dec 23): the record a table made, every song with whoever brought it. It's the thing to
 * send to the group afterwards, so the songs are all named (unlike the other posters, which keep them for
 * whoever scans the code to guess). Drawn on this phone, from Apple's covers and the figures the game has.
 */
import QRCode from "qrcode";
import type { OurTheme } from "../../data/ourThemes";
import { REC, sleeveArt } from "../../data/records";
import { linesOf } from "./ourWords";
import { alpha, DISPLAY, figure, HAZE, MOON, NIGHT, picture, POSTER_H, POSTER_W, TEXT } from "./poster";
import type { Finisher, PlayedSong } from "./result";
import { bandsOf } from "./ScoreDisc";

export type OurPosterOf = {
  zh: boolean;
  /** the question everyone answered: the poster's title */
  theme: OurTheme;
  when: string;
  songs: PlayedSong[];
  people: Finisher[];
  link: string;
};

const L = 60;
const TOP = 372;
const FOOT = 1196;

export async function drawOurPoster(o: OurPosterOf): Promise<Blob | null> {
  const { zh, songs } = o;
  await Promise.all([document.fonts.load(`900 100px ${DISPLAY}`, "changle 0123456789"), document.fonts.load(`700 40px ${TEXT}`, "changle")]).catch(() => undefined);
  const cv = document.createElement("canvas");
  cv.width = POSTER_W;
  cv.height = POSTER_H;
  const c = cv.getContext("2d");
  if (!c) return null;
  const rec = REC.ours;
  const by = new Map(o.people.map((p) => [p.id, p]));
  const dolls = new Map<string, HTMLCanvasElement | null>();
  const [wax, toy, covers] = await Promise.all([
    picture("/art/v1/deck/vinyl.webp"),
    picture(sleeveArt(rec)),
    Promise.all(songs.map((s) => (s.art ? picture(s.art.replace("300x300bb", "400x400bb"), true) : null))),
    ...o.people.map(async (p) => void dolls.set(p.id, await figure(p.look, "happy"))),
  ]);

  c.fillStyle = NIGHT;
  c.fillRect(0, 0, POSTER_W, POSTER_H);
  const pool = (x: number, y: number, r: number, color: string, a: number) => {
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, alpha(color, a));
    g.addColorStop(1, alpha(color, 0));
    c.fillStyle = g;
    c.fillRect(0, 0, POSTER_W, POSTER_H);
  };
  pool(60, 0, 900, rec.gel, 0.4);
  pool(1040, 1060, 980, rec.deep, 0.62);

  /* their record, in from the corner: a stretch of it for every song, in whoever's colour */
  const X = 978;
  const Y = 116;
  const R = 226;
  c.save();
  c.shadowColor = "rgba(4, 3, 12, 0.8)";
  c.shadowBlur = 60;
  c.shadowOffsetY = 20;
  c.beginPath();
  c.arc(X, Y, R, 0, Math.PI * 2);
  c.fillStyle = "#0b0a13";
  c.fill();
  c.restore();
  if (wax) c.drawImage(wax, X - R * 1.28, Y - R * 1.28, R * 2.56, R * 2.56);
  const n = Math.max(1, songs.length);
  songs.forEach((s, i) => {
    const colors = (s.from ?? []).map((id) => by.get(id)?.look.color).filter((x): x is string => !!x);
    const a0 = (i / n) * 2 * Math.PI - Math.PI / 2 + 0.025;
    const a1 = ((i + 1) / n) * 2 * Math.PI - Math.PI / 2 - 0.025;
    for (const b of bandsOf({ pts: 3, colors })) {
      c.beginPath();
      c.arc(X, Y, R * 0.9 * b.r, a0, a1);
      c.lineWidth = R * 0.9 * b.w;
      c.strokeStyle = b.color;
      c.stroke();
    }
  });
  c.beginPath();
  c.arc(X, Y, R * 0.42, 0, Math.PI * 2);
  c.fillStyle = rec.gel;
  c.fill();
  if (toy) c.drawImage(toy, X - R * 0.4, Y - R * 0.4, R * 0.8, R * 0.8);

  c.textBaseline = "alphabetic";
  const fit = (text: string, want: number, width: number, font: string, weight: number) => {
    c.font = `${weight} ${want}px ${font}`;
    const w = c.measureText(text).width;
    return w > width ? Math.floor((want * width) / w) : want;
  };
  const cut = (text: string, width: number) => {
    if (c.measureText(text).width <= width) return text;
    let s = [...text];
    while (s.length > 1 && c.measureText(`${s.join("")}…`).width > width) s = s.slice(0, -1);
    return `${s.join("")}…`;
  };
  const say = (text: string, x: number, y: number, want: number, color: string, width: number, font = TEXT, weight = 800, least = want) => {
    const px = Math.max(least, fit(text, want, width, font, weight));
    c.font = `${weight} ${px}px ${font}`;
    c.fillStyle = color;
    c.fillText(cut(text, width), x, y);
  };

  say(`${zh ? "一人一首" : "Our Mixtape"} · ${o.when}`, L, 104, 34, rec.gel, 640, DISPLAY);
  const lines = linesOf(o.theme, zh);
  lines.forEach((t, i) => say(t, L - 4, (lines.length > 1 ? 202 : 230) + i * 102, zh ? 92 : 68, MOON, i || !zh ? 640 : 660, DISPLAY, 900, 40));

  /* the songs */
  const two = songs.length > 8;
  const rows = two ? Math.ceil(songs.length / 2) : songs.length;
  const high = Math.min(196, (FOOT - 40 - TOP) / Math.max(1, rows));
  const wide = two ? (POSTER_W - 2 * L - 36) / 2 : POSTER_W - 2 * L;
  const y0 = TOP + Math.max(0, (FOOT - 40 - TOP - high * rows) / 2);
  songs.forEach((s, i) => {
    const x = L + (two && i >= rows ? wide + 36 : 0);
    const y = y0 + (i % rows) * high;
    const side = high - 26;
    const who = (s.from ?? []).map((id) => by.get(id)).filter((p): p is Finisher => !!p);
    const color = who[0]?.look.color ?? rec.gel;
    // its plate, in whoever's colour
    c.save();
    c.beginPath();
    c.roundRect(x, y, wide, high - 14, 26);
    const g = c.createLinearGradient(x, y, x + wide, y);
    g.addColorStop(0, alpha(color, 0.12));
    g.addColorStop(1, alpha(color, 0.42));
    c.fillStyle = g;
    c.fill();
    c.restore();
    // its cover
    const cy = y + 6;
    c.save();
    c.beginPath();
    c.roundRect(x + 6, cy, side, side, 20);
    c.clip();
    const pic = covers[i];
    if (pic) c.drawImage(pic, x + 6, cy, side, side);
    else {
      c.fillStyle = rec.deep;
      c.fillRect(x + 6, cy, side, side);
      if (toy) c.drawImage(toy, x + 6 + side * 0.08, cy + side * 0.08, side * 0.84, side * 0.84);
    }
    c.restore();
    // whoever brought it, standing at the end of the row
    const doll = high * (two ? 0.98 : 1.12);
    who.slice(0, 2).forEach((p, k) => {
      const d = dolls.get(p.id);
      if (d) c.drawImage(d, x + wide - doll * (0.9 + 0.52 * k), y + high - 20 - doll * 0.867, doll, doll);
    });
    const tx = x + side + (two ? 20 : 32);
    const tw = wide - side - 40 - doll * (who.length > 1 ? 1.3 : 0.78) - (two ? 8 : 24);
    const big = Math.min(50, high * 0.3);
    const small = Math.max(22, Math.min(31, high * 0.19));
    const mid = y + (high - 14) / 2;
    say(s.t, tx, mid - (two ? 2 : 6), big, MOON, tw, TEXT, 900, Math.min(big, 26));
    say(two ? who.map((p) => p.name).join(zh ? "和" : " & ") : s.by, tx, mid + small + (two ? 6 : 12), small, two ? color : HAZE, tw, TEXT, 700, small);
  });
  // who is who: their names in a row at the foot (beside each song they would crowd the titles)
  const row = o.people.slice(0, 6);
  const each = Math.min(124, 690 / Math.max(1, row.length));
  c.textAlign = "center";
  row.forEach((p, i) => {
    const d = dolls.get(p.id);
    const w = each * 1.3;
    const cx = L + each * (i + 0.42);
    if (d) c.drawImage(d, cx - w / 2, 1326 - w * 0.867, w, w);
    say(p.name, cx, 1362, 28, p.look.color, each - 6, TEXT, 800, 18);
  });
  if (o.people.length > row.length) say(`+${o.people.length - row.length}`, L + each * row.length + 22, 1300, 28, HAZE, 80);

  /* the code */
  const code = QRCode.create(o.link, { errorCorrectionLevel: "L" }).modules;
  const box = 172;
  const qx = POSTER_W - 60 - box;
  const qy = 1196;
  c.fillStyle = "#ffffff";
  c.beginPath();
  c.roundRect(qx - 14, qy - 14, box + 28, box + 28, 22);
  c.fill();
  c.fillStyle = NIGHT;
  const unit = box / code.size;
  for (let r = 0; r < code.size; r++) for (let k = 0; k < code.size; k++) if (code.data[r * code.size + k]) c.fillRect(qx + k * unit, qy + r * unit, unit + 0.4, unit + 0.4);
  say(zh ? "你们放什么？" : "What's yours?", qx + box / 2, 1418, 27, MOON, box + 50);
  c.textAlign = "left";
  say("changle.ca", L, 1418, 27, rec.gel, 400, DISPLAY, 900);
  return new Promise((ok) => cv.toBlob(ok, "image/jpeg", 0.93));
}
