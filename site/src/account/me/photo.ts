/**
 * 合照: one evening as a picture. Everyone with an account stands there as their own 公仔, each in a
 * pose of their own, drawn on this phone; a drawn figure or a photo where that's the face they show; a
 * guest as a little figure in a colour. Under them, what was played, and a code to the site.
 */
import QRCode from "qrcode";
import { API } from "../../config";
import { GAME_BY_ID, isGameId } from "../../games/registry";
import type { Lang } from "../../i18n";
import { art } from "../../lib/art";
import { initialOf } from "../../lib/people";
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
type Standing = { pic: CanvasImageSource; w: number; h: number } | null;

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
  try {
    const [{ ToyStage }, { MOVE }, { glOf }] = await Promise.all([import("../toy/stage"), import("../toy/moves"), import("../../party/dj/robot3d")]);
    if (glOf() === "none") return out;
    const first = people.find((p) => p.toy)!;
    const s = new ToyStage({ canvas: document.createElement("canvas"), toy: first.toy!, color: first.color, still: true });
    try {
      await s.ready;
      s.stop();
      await s.readyProps();
      let n = drinks ? 1 : 0;
      for (const [i, p] of people.entries()) {
        if (!p.toy) continue;
        await s.dress(p.toy);
        const move = poses[n++ % poses.length];
        const pic = s.shot({ w: 720, h: 760, view: "full", yaw: i === 0 ? 6 : i % 2 ? -18 : 18, move, at: s.stillOf(move) * MOVE[move].loop });
        out[i] = trimmed(pic);
      }
    } finally {
      s.dispose();
    }
  } catch {
    /* their saved pictures will do */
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
      return token_(p, face ? await load(face) : null, night, display);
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
  const step_ = floor - 36 - tall * 0.44;
  const rows = [
    { who: Array.from({ length: all - front }, (_, i) => front + i), y: step_, tall: tall * 0.88 },
    { who: Array.from({ length: front }, (_, i) => i), y: floor + 30, tall },
  ];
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
    const k = row.who.length;
    if (!k) continue;
    // (0 in the middle, then one to each side)
    const order = [...row.who].sort((a, b) => spot(row.who.indexOf(a)) - spot(row.who.indexOf(b)));
    const gap = Math.min(row.tall * 0.62, 850 / k);
    // whoever is at the ends stands a little behind
    const draw = order.map((i, at) => ({ i, x: w / 2 + (at - (k - 1) / 2) * gap })).sort((a, b) => Math.abs(b.x - w / 2) - Math.abs(a.x - w / 2));
    for (const { i, x } of draw) {
      const p = stand[i];
      if (!p) continue;
      // (a tall hat doesn't make the rest of it small)
      const size = row.tall * Math.min(1.16, Math.max(0.9, p.h / p.w / 1.72));
      const wide = (size * p.w) / p.h;
      const y = row.y - Math.abs(x - w / 2) * 0.05;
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
  fit(people.map((p) => p.name).join(zh ? "、" : ", "), box.y + 194, 36, moon, body, 800, room, box.x + 46);
  fit(zh ? "changle.ca · 扫码也开一桌" : "changle.ca · scan to start a table", box.y + 240, 30, haze, body, 700, room, box.x + 46);
  return c;
}
/** 0, 1, -1, 2, -2…: the first in the middle */
const spot = (i: number) => (i % 2 ? (i + 1) / 2 : -i / 2);

/** no figure: a round face (or a letter) on a little body in their colour, as the tables show it */
function token_(p: Someone, face: ImageBitmap | null, night: string, display: string): Standing {
  const c = document.createElement("canvas");
  c.width = 300;
  c.height = 480;
  const g = c.getContext("2d")!;
  g.fillStyle = p.color;
  for (const x of [46, 226]) (g.beginPath(), g.roundRect(x - 18, 258, 46, 128, 23), g.fill());
  g.beginPath();
  g.roundRect(70, 226, 160, 214, 74);
  g.fill();
  g.fillStyle = "#f5f4fd";
  for (const x of [112, 188]) (g.beginPath(), g.ellipse(x, 456, 36, 22, 0, 0, 7), g.fill());
  g.save();
  g.beginPath();
  g.arc(150, 142, 128, 0, 7);
  g.fillStyle = p.color;
  g.fill();
  g.clip();
  if (face) g.drawImage(face, 22, 14, 256, 256);
  else {
    g.fillStyle = night;
    g.font = `900 132px ${display}`;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText(initialOf(p.name), 150, 150);
  }
  g.restore();
  g.lineWidth = 8;
  g.strokeStyle = "rgba(245,244,253,.85)";
  g.beginPath();
  g.arc(150, 142, 128, 0, 7);
  g.stroke();
  return { pic: c, w: 300, h: 480 };
}
