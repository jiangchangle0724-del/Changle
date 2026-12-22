/**
 * 合照: one evening as a picture. Everyone with an account stands there as their own 公仔, each in a
 * pose of their own, drawn on this phone; a drawn figure where that's the face they show; anyone else as a
 * 骰子团子 in a colour. Under them, what was played, and a code to the site.
 */
import QRCode from "qrcode";
import { API } from "../../config";
import { GAME_BY_ID, isGameId } from "../../games/registry";
import type { Lang } from "../../i18n";
import { art } from "../../lib/art";
import type { MoveId, Toy } from "../../shared/toy";
import type { SelfUser } from "../AccountContext";
import { AV_COLORS } from "../Avatar";
import { howLong, nightName, type Night } from "./nights";
import { trimmed } from "./trim";

/** someone at the table with an account, as /me/history gives them */
export type There = { id: string; name: string; av: number; ac: number; fg: number; toy?: Toy };
export const PHOTO = { w: 1080, h: 1440 };
/** the most that fit without standing on each other */
const MOST = 9;

type Someone = { name: string; color: string; toy?: Toy; pictures: string[] };
type Standing = { pic: CanvasImageSource; w: number; h: number; /** a dumpling: as big as a toy's head */ small?: boolean } | null;

const poses: MoveId[] = ["cheer", "cheers", "heart", "wave", "dance", "photo", "kungfu", "laugh", "bless"];

/** you in the middle, then whoever has a face, then the guests with a name */
export function lineup(me: SelfUser, crew: readonly There[], guests: readonly string[]): Someone[] {
  const mine: Someone = { name: me.name, color: AV_COLORS[me.ac % AV_COLORS.length], toy: me.face === "toy" ? me.toy : undefined, pictures: [...(me.figure ? [`${API}/figure/${me.id}/cut?v=${me.av}`] : []), ...(me.av > 0 ? [`${API}/avatar/${me.id}?v=${me.av}`] : [])] };
  const rest: Someone[] = crew.map((p) => ({ name: p.name, color: AV_COLORS[p.ac % AV_COLORS.length], toy: p.toy, pictures: [...(p.fg ? [`${API}/figure/${p.id}/cut?v=${p.fg}`] : []), ...(p.av > 0 ? [`${API}/avatar/${p.id}?v=${p.av}`] : [])] }));
  const known = new Set(rest.map((p) => p.name));
  const extra: Someone[] = guests.filter((n) => !known.has(n)).map((name, i) => ({ name, color: AV_COLORS[(me.ac + 3 + i * 2) % AV_COLORS.length], pictures: [] }));
  return [mine, ...rest, ...extra].slice(0, MOST);
}

const load = async (url: string) => {
  try {
    const r = await fetch(url);
    return r.ok ? await createImageBitmap(await r.blob()) : null;
  } catch {
    return null;
  }
};

/** Everyone's toy in a pose, by one small stage nobody sees. Nothing for who has none, or where there's no 3D. */
async function pose(people: Someone[], drinks: boolean): Promise<(HTMLCanvasElement | null)[]> {
  const out: (HTMLCanvasElement | null)[] = people.map(() => null);
  if (!people.some((p) => p.toy)) return out;
  const [{ inStudio }, { MOVE }, { glOf }] = await Promise.all([import("../toy/studio"), import("../toy/moves"), import("../../party/dj/robot3d")]);
  if (glOf() === "none") return out;
  let n = drinks ? 1 : 0;
  for (const [i, p] of people.entries()) {
    if (!p.toy) continue;
    const move = poses[n++ % poses.length];
    // (one that doesn't come out leaves its saved picture)
    out[i] = await inStudio(p.toy, (s) => trimmed(s.shot({ w: 720, h: 760, view: "full", yaw: i === 0 ? 6 : i % 2 ? -18 : 18, move, at: s.stillOf(move) * MOVE[move].loop }))).catch(() => null);
  }
  return out;
}

export async function drawPhoto(n: Night, me: SelfUser, crew: readonly There[], lang: Lang): Promise<HTMLCanvasElement> {
  const { w, h } = PHOTO;
  const zh = lang === "zh";
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const g = c.getContext("2d")!;
  g.imageSmoothingQuality = "high";
  const style = getComputedStyle(document.documentElement);
  const token = (k: string) => style.getPropertyValue(`--${k}`).trim();
  const [night, moon, haze, display, body] = ["color-bg", "color-text", "color-text-2", "font-display", "font-text"].map(token);
  const gel = isGameId(n.games[0].id) ? GAME_BY_ID[n.games[0].id].gel : token("gel-periwinkle");
  const people = lineup(me, crew, n.people);
  const [toys, thumbs] = await Promise.all([pose(people, n.drinks > 0), Promise.all(n.games.slice(0, 6).map((x) => (isGameId(x.id) ? load(art("thumb", x.id)) : null))), document.fonts.ready]);
  const stand: Standing[] = await Promise.all(
    people.map(async (p, i) => {
      if (toys[i]) return { pic: toys[i]!, w: toys[i]!.width, h: toys[i]!.height };
      const cut = p.pictures.find((u) => u.includes("/figure/"));
      const b = cut ? await load(cut) : null;
      if (b) return { pic: b, w: b.width, h: b.height };
      const face = p.pictures.find((u) => u.includes("/avatar/"));
      return dumpling(p, face ? await load(face) : null, i, night);
    }),
  );

  // ---- the room ----
  g.fillStyle = night;
  g.fillRect(0, 0, w, h);
  const glow = (x: number, y: number, r: number, color: string, a: number, squash = 1) => {
    g.save();
    g.translate(x, y);
    g.scale(1, squash);
    const l = g.createRadialGradient(0, 0, 0, 0, 0, r);
    l.addColorStop(0, color);
    l.addColorStop(1, "rgba(14,12,34,0)");
    g.globalAlpha = a;
    g.fillStyle = l;
    g.fillRect(-r, -r, r * 2, r * 2);
    g.restore();
  };
  glow(w / 2, 560, 760, gel, 0.72);
  glow(150, 260, 420, token("gel-violet"), 0.34);
  glow(930, 300, 420, token("gel-cyan"), 0.24);
  // two beams from above, soft at the edges
  for (const side of [-1, 1])
    for (let k = 0; k < 6; k++) {
      const beam = g.createLinearGradient(w / 2 + side * 330, 0, w / 2 - side * 60, 960);
      beam.addColorStop(0, "rgba(255,255,255,.045)");
      beam.addColorStop(1, "rgba(255,255,255,0)");
      g.fillStyle = beam;
      const wide = 1 - k * 0.13;
      g.beginPath();
      g.moveTo(w / 2 + side * 340 - 46 * wide, 0);
      g.lineTo(w / 2 + side * 340 + 46 * wide, 0);
      g.lineTo(w / 2 - side * 30 + 340 * wide, 1000);
      g.lineTo(w / 2 - side * 30 - 340 * wide, 1000);
      g.fill();
    }
  // paper in the air: always the same for the same evening, and never over the words
  let seed = (n.key * 7919) % 2147483647 || 1;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const bits = ["gel-pink", "gel-amber", "gel-cyan", "gel-mint", "gel-violet", "color-text"].map(token);
  for (let i = 0; i < 96; i++) {
    const x = rnd() * w;
    const y = rnd() * 900;
    const s = 7 + rnd() * 9;
    const [turn, hue, kind, long] = [rnd() * 6.3, rnd(), rnd(), rnd()];
    if (y > 40 && y < 290 && x > 110 && x < w - 110) continue;
    g.save();
    g.translate(x, y);
    g.rotate(turn);
    g.globalAlpha = 0.95 - y / 1500;
    g.fillStyle = bits[Math.floor(hue * bits.length)];
    g.beginPath();
    if (kind < 0.3) g.arc(0, 0, s * 0.6, 0, 7);
    else g.roundRect(-s / 2, -s, s, s * (1.2 + long), 3);
    g.fill();
    g.restore();
  }

  // ---- when ----
  const { date, when } = nightName(n, lang);
  g.textAlign = "center";
  g.textBaseline = "alphabetic";
  const fit = (text: string, y: number, px: number, color: string, font: string, weight: number, room = w - 120, x = w / 2) => {
    g.font = `${weight} ${px}px ${font}`;
    const m = g.measureText(text).width;
    if (m > room) g.font = `${weight} ${(px * room) / m}px ${font}`;
    g.fillStyle = color;
    g.fillText(text, x, y);
  };
  fit(when, 196, 148, moon, display, 900);
  fit([date, zh ? `${n.rows.length} 局` : `${n.rows.length} ${n.rows.length === 1 ? "game" : "games"}`, howLong(n, lang), n.drinks ? (zh ? `喝了 ${n.drinks} 次` : `${n.drinks} ${n.drinks === 1 ? "drink" : "drinks"}`) : ""].filter(Boolean).join(" · "), 262, 42, haze, body, 700);

  // ---- the floor, a round stage with a ring of light ----
  const floor = 1012;
  glow(w / 2, floor + 20, 620, gel, 0.6, 0.2);
  g.save();
  g.translate(w / 2, floor);
  g.scale(1, 0.17);
  g.beginPath();
  g.arc(0, 60, 480, 0, 7);
  g.fillStyle = token("color-surface");
  g.fill();
  g.beginPath();
  g.arc(0, 0, 480, 0, 7);
  g.fillStyle = token("color-raised");
  g.fill();
  g.restore();
  g.save();
  g.translate(w / 2, floor);
  g.beginPath();
  g.ellipse(0, 0, 480, 81.6, 0, 0, 7);
  g.lineWidth = 9;
  g.strokeStyle = gel;
  g.shadowColor = gel;
  g.shadowBlur = 40;
  g.stroke();
  g.restore();

  // ---- everyone: you in the middle in front, the rest of a big table on a step behind ----
  const all = people.length;
  const front = all <= 3 ? all : all <= 5 ? 3 : all <= 7 ? 4 : 5;
  const tall = [620, 620, 580, 500, 430, 385][front];
  const gap = Math.min(tall * 0.62, 850 / front);
  const step_ = floor - 36 - tall * 0.44;
  // (the short ones go in front, and one who can't stands on a box)
  const order = [0, ...people.map((_, i) => i).slice(1).sort((a, b) => Number(!!stand[b]?.small) - Number(!!stand[a]?.small))];
  const rows: { y: number; tall: number; who: { i: number; x: number }[] }[] = [];
  if (all > front) {
    // between the heads in front of them, evenly to both sides
    const behind = order.slice(front);
    let slots = Array.from({ length: front - 1 }, (_, j) => (j - (front - 2) / 2) * gap).sort((a, b) => Math.abs(a) - Math.abs(b));
    if (behind.length % 2 === 0) slots = slots.filter((x) => x !== 0);
    rows.push({ y: step_, tall: tall * 0.88, who: behind.map((i, j) => ({ i, x: w / 2 + slots[j] })) });
  }
  rows.push({ y: floor + 30, tall, who: order.slice(0, front).map((i, j) => ({ i, x: w / 2 + (front % 2 ? spot(j) : spot(j) - 0.5) * gap })) });
  if (all > front) {
    // the step itself
    const [rx, ry] = [360, 50];
    const side = g.createLinearGradient(0, step_, 0, floor);
    side.addColorStop(0, token("color-raised"));
    side.addColorStop(1, night);
    g.fillStyle = side;
    g.beginPath();
    g.ellipse(w / 2, step_ + 8, rx, ry, 0, 0, Math.PI);
    g.lineTo(w / 2 - rx, step_ + 8);
    g.lineTo(w / 2 - rx, floor - 30);
    g.ellipse(w / 2, floor - 30, rx, ry * 0.8, 0, Math.PI, 0, true);
    g.lineTo(w / 2 + rx, step_ + 8);
    g.fill();
    g.fillStyle = token("color-raised");
    g.beginPath();
    g.ellipse(w / 2, step_ + 8, rx, ry, 0, 0, 7);
    g.fill();
    g.lineWidth = 6;
    g.strokeStyle = gel;
    g.globalAlpha = 0.8;
    g.stroke();
    g.globalAlpha = 1;
  }
  for (const row of rows) {
    // whoever is at the ends stands a little behind
    for (const { i, x } of [...row.who].sort((a, b) => Math.abs(b.x - w / 2) - Math.abs(a.x - w / 2))) {
      const p = stand[i];
      if (!p) continue;
      // (a tall hat doesn't make the rest of it small)
      const size = p.small ? row.tall * 0.56 : row.tall * Math.min(1.16, Math.max(0.9, p.h / p.w / 1.72));
      const wide = (size * p.w) / p.h;
      let y = row.y - Math.abs(x - w / 2) * 0.05;
      if (p.small && row.y === step_) {
        const box = size * 0.62;
        g.fillStyle = token("color-surface");
        g.beginPath();
        g.roundRect(x - size * 0.42, y - box, size * 0.84, box + 14, 16);
        g.fill();
        g.fillStyle = gel;
        g.globalAlpha = 0.75;
        g.beginPath();
        g.roundRect(x - size * 0.42, y - box, size * 0.84, 9, 5);
        g.fill();
        g.globalAlpha = 1;
        y -= box - 8;
      }
      glow(x, y - 6, row.tall * 0.3, "rgba(6,5,18,1)", 0.62, 0.16);
      g.drawImage(p.pic, x - wide / 2, y - size, wide, size);
    }
  }

  // ---- what was played, and the way in ----
  const box = { x: 40, y: 1124, w: w - 80, h: 276 };
  g.fillStyle = "rgba(24,22,51,.92)";
  g.beginPath();
  g.roundRect(box.x, box.y, box.w, box.h, 60);
  g.fill();
  const side = 216;
  const qx = box.x + box.w - side - 30;
  const qy = box.y + (box.h - side) / 2;
  g.fillStyle = token("color-paper") || "#fff";
  g.beginPath();
  g.roundRect(qx, qy, side, side, 32);
  g.fill();
  const qr = document.createElement("canvas");
  await QRCode.toCanvas(qr, "https://changle.ca/?from=poster", { margin: 0, width: side - 40, errorCorrectionLevel: "M", color: { dark: night, light: "#0000" } });
  g.imageSmoothingEnabled = false;
  g.drawImage(qr, qx + 20, qy + 20, side - 40, side - 40);
  g.imageSmoothingEnabled = true;
  const room = qx - box.x - 70;
  const step = Math.min(116, room / Math.max(1, thumbs.length));
  thumbs.forEach((t, i) => t && g.drawImage(t, box.x + 40 + i * step, box.y + 24, 122, 122));
  g.textAlign = "left";
  // (a big table's names take two lines rather than small letters)
  const sep = zh ? "、" : ", ";
  const names = people.map((p) => p.name);
  g.font = `800 36px ${body}`;
  const long = g.measureText(names.join(sep)).width > room * 1.18;
  const half = long ? names.findIndex((_, i) => g.measureText(names.slice(0, i + 1).join(sep)).width > g.measureText(names.join(sep)).width / 2) : names.length;
  if (long) {
    fit(names.slice(0, half).join(sep) + sep.trimEnd(), box.y + 180, 32, moon, body, 800, room, box.x + 46);
    fit(names.slice(half).join(sep), box.y + 217, 32, moon, body, 800, room, box.x + 46);
  } else fit(names.join(sep), box.y + 194, 36, moon, body, 800, room, box.x + 46);
  fit(zh ? "changle.ca · 扫码也开一桌" : "changle.ca · scan to start a table", box.y + (long ? 252 : 240), long ? 27 : 30, haze, body, 700, room, box.x + 46);
  return c;
}
/** 0, 1, -1, 2, -2…: the first in the middle */
const spot = (i: number) => (i % 2 ? (i + 1) / 2 : -i / 2);

/**
 * No toy and no figure: 骰子团子 in their colour (the pictures 真心话大冒险 puts round its table, which come
 * without a face), with a photo for a face where there is one, and a smile where there isn't.
 */
async function dumpling(p: Someone, face: ImageBitmap | null, i: number, night: string): Promise<Standing> {
  const c = document.createElement("canvas");
  c.width = c.height = 400;
  const g = c.getContext("2d")!;
  const n = AV_COLORS.indexOf(p.color);
  const body = await load(`/art/v1/truth/${n < 0 ? "m" : n}-${face ? "rest" : ["up", "wow"][i % 2]}.webp`);
  if (body) g.drawImage(body, 0, 0, 400, 400);
  else {
    g.fillStyle = p.color;
    g.beginPath();
    g.roundRect(91, 95, 218, 225, 74);
    g.fill();
  }
  if (face) {
    g.save();
    g.beginPath();
    g.arc(200, 208, 94, 0, 7);
    g.clip();
    g.drawImage(face, 106, 114, 188, 188);
    g.restore();
    g.lineWidth = 8;
    g.strokeStyle = "rgba(245,244,253,.92)";
    g.beginPath();
    g.arc(200, 208, 94, 0, 7);
    g.stroke();
  } else {
    // (its eyes and mouth, in the picture's own measure)
    const at = (x: number, y: number): [number, number] => [61 + x * 4.95, 70 + y * 4.95];
    g.fillStyle = night;
    for (const x of [18.2, 37.8]) (g.beginPath(), g.ellipse(...at(x, 34.6), 16, 19, 0, 0, 7), g.fill());
    g.beginPath();
    g.moveTo(...at(23.4, 38.6));
    g.quadraticCurveTo(...at(28, 40.2), ...at(32.6, 38.6));
    g.quadraticCurveTo(...at(28, 49), ...at(23.4, 38.6));
    g.fill();
    g.fillStyle = "#fff";
    for (const x of [17.2, 36.8]) (g.beginPath(), g.arc(...at(x, 33.1), 6, 0, 7), g.fill());
  }
  const pic = trimmed(c);
  return { pic, w: pic.width, h: pic.height, small: true };
}
