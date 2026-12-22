/**
 * 流氓十三张's 战报 (Steve, 12-02; made over Dec 22): one tall picture of a finished deck, made on the
 * phone with a canvas, for the table to keep and to send round (WeChat moments and stories are 9:16).
 * It is the table itself as the deck left it: everyone in their seat, looking the way the evening made
 * them look, the king in front in the crown; under it a title for each, and a code to scan to play at
 * changle.ca. Nothing is sent anywhere: the picture is bytes in this phone until the share sheet or a
 * download takes it.
 */
import encodeQR from "qr";
import { AV_COLORS } from "../account/Avatar";
import { ROGUE_ART, seatArt, type Mood } from "./rogueArt";
import type { Person } from "./rogueLog";
import type { Award } from "./rogueTitles";

export type ReportInput = {
  lang: "zh" | "en";
  /** everyone, in the order they sit, with how often it landed on them */
  people: Person[];
  awards: Map<string, Award>;
  /** which deck of the night this was, from 1 */
  deck: number;
  /** the table plays for its own penalty, not drinks */
  custom: boolean;
  when?: Date;
};

const W = 1080;
const H = 1920;
/** (posters and pictures say where a visit came from: AGENTS.md, Counting what people do) */
const URL_PLAY = "https://changle.ca/g/rogue-thirteen?from=poster";

const NIGHT = "#0e0c22";
const NIGHT_UP = "#241338";
const GEL = "#ff6b5e";
const MOON = "#f5f4fd";
const HAZE = "#b5b2cf";
const GOLD = "#ffd678";

const ZH = '"PingFang SC", "Hiragino Sans GB", "Noto Sans SC", "Noto Sans CJK SC", "Source Han Sans SC", "Microsoft YaHei", sans-serif';
const DISPLAY = `"Unbounded Variable", "Unbounded", ${ZH}`;
const TEXT = `"Figtree Variable", "Figtree", -apple-system, ${ZH}`;
const font = (weight: number, px: number, family: string) => `${weight} ${px}px ${family}`;

/** Draw `text` no wider than `max`, shrinking the size until it fits (names can be anything). */
function fit(ctx: CanvasRenderingContext2D, text: string, weight: number, px: number, family: string, max: number) {
  let size = px;
  ctx.font = font(weight, size, family);
  while (size > 18 && ctx.measureText(text).width > max) {
    size -= 2;
    ctx.font = font(weight, size, family);
  }
  return size;
}

function pill(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r = h / 2) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** The fonts the picture uses, loaded before it is drawn (a canvas falls back silently otherwise). */
async function fontsReady() {
  try {
    await Promise.all([document.fonts.load(`800 100px "Unbounded Variable"`), document.fonts.load(`700 40px "Figtree Variable"`)]);
    await document.fonts.ready;
  } catch {
    /* the fallbacks will do */
  }
}

const load = (src: string) =>
  new Promise<HTMLImageElement | null>((done) => {
    const img = new Image();
    img.onload = () => done(img);
    img.onerror = () => done(null);
    img.src = src;
  });

/* the table's own arithmetic (games/rogueTable.tsx): the eye 4.2 rims away, 47 degrees up */
const EYE = 4.2;
const SIN = Math.sin((47 * Math.PI) / 180);
const COS = Math.cos((47 * Math.PI) / 180);
function place(a: number, r = 1.21, z = -0.3) {
  const f = r * Math.cos(a);
  const k = EYE / (EYE - (f * COS + z * SIN));
  return { x: k * r * Math.sin(a), y: k * (f * SIN - z * COS), k };
}

/** The picture, as a PNG. */
export async function renderReport(input: ReportInput): Promise<Blob> {
  const { lang, custom, deck, people, awards } = input;
  const zh = lang === "zh";
  const when = input.when ?? new Date();
  const top = Math.max(0, ...people.map((p) => p.n));
  const total = people.reduce((a, p) => a + p.n, 0);
  const kings = top > 0 ? people.filter((p) => p.n === top) : [];
  const faceOf = (p: Person): Mood => (top > 0 && p.n === top ? (custom ? "wow" : "drunk") : p.n === 0 ? "cheer" : !custom && p.n >= 4 ? "tipsy" : "idle");
  const [table, crown, ...faces] = await Promise.all([load(`${ROGUE_ART}/round-table.webp`), load(`${ROGUE_ART}/crown.webp`), ...people.map((p) => load(seatArt(p.color, faceOf(p)))), fontsReady().then(() => null)]);

  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("no canvas");

  /* the room: night, with the table's light in the middle and rays behind the headline */
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, NIGHT_UP);
  sky.addColorStop(0.62, NIGHT);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);
  const cx = W / 2;
  const cy = 800;
  ctx.save();
  ctx.translate(cx, cy);
  for (let i = 0; i < 15; i++) {
    ctx.rotate((2 * Math.PI) / 15);
    const ray = ctx.createLinearGradient(0, 0, 0, -1150);
    ray.addColorStop(0, "rgba(255, 107, 94, 0.20)");
    ray.addColorStop(1, "rgba(255, 107, 94, 0)");
    ctx.fillStyle = ray;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-95, -1150);
    ctx.lineTo(95, -1150);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  const pool = ctx.createRadialGradient(cx, cy, 60, cx, cy, 640);
  pool.addColorStop(0, "rgba(255, 107, 94, 0.42)");
  pool.addColorStop(1, "rgba(255, 107, 94, 0)");
  ctx.fillStyle = pool;
  ctx.fillRect(0, 0, W, H);

  /* the headline */
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = GEL;
  ctx.font = font(800, 38, DISPLAY);
  ctx.fillText(zh ? "流氓十三张" : "ROGUE THIRTEEN", cx, 112);
  if (kings.length) {
    const title = awards.get(kings[0].id)?.title[lang] ?? "";
    ctx.fillStyle = GOLD;
    ctx.font = font(800, zh ? 92 : 72, DISPLAY);
    ctx.fillText(title, cx, zh ? 232 : 216);
    const names = kings.map((p) => p.name).join(zh ? "、" : " & ");
    const size = fit(ctx, names, 800, 104, DISPLAY, W - 140);
    ctx.fillStyle = MOON;
    ctx.font = font(800, size, DISPLAY);
    ctx.fillText(names, cx, 350);
  } else {
    ctx.fillStyle = MOON;
    ctx.font = font(800, zh ? 92 : 72, DISPLAY);
    ctx.fillText(zh ? "谁也没中" : "It hit nobody", cx, 290);
  }

  /* the table, everyone at it, the king in front */
  const R = 292;
  const n = people.length;
  const front = kings.length ? people.indexOf(kings[0]) : 0;
  const body = Math.min(0.86, Math.max(0.6, 7.2 / Math.max(1, n))) * R;
  const seats = people.map((p, i) => ({ p, face: faces[i], a: ((i - front) * 2 * Math.PI) / n })).map((s) => ({ ...s, ...place(s.a), far: Math.cos(s.a) < -0.12 }));
  const drawBody = (s: (typeof seats)[number]) => {
    const w = body * s.k;
    const x = cx + s.x * R - w / 2;
    const y = cy + s.y * R - w * 0.8;
    const shade = ctx.createRadialGradient(cx + s.x * R, cy + s.y * R, 0, cx + s.x * R, cy + s.y * R, w * 0.42);
    shade.addColorStop(0, "rgba(0, 0, 0, 0.55)");
    shade.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.save();
    ctx.translate(0, (cy + s.y * R) * 0.74);
    ctx.scale(1, 0.26);
    ctx.fillStyle = shade;
    ctx.fillRect(x, (cy + s.y * R) - w, w, w * 2);
    ctx.restore();
    if (s.face) ctx.drawImage(s.face, x, y, w, w);
    if (crown && top > 0 && s.p.n === top) ctx.drawImage(crown, x, y - w * 0.256, w, w);
  };
  const order = [...seats].sort((a, b) => Math.cos(a.a) - Math.cos(b.a));
  order.filter((s) => s.far).forEach(drawBody);
  if (table) {
    const w = R * 2.24;
    const h = (w * table.height) / table.width;
    ctx.drawImage(table, cx - w / 2, cy - h / 2 + R * 0.1, w, h);
  }
  // how many times, on the velvet
  ctx.save();
  ctx.translate(cx, cy + 12);
  ctx.scale(1, 0.8);
  ctx.fillStyle = GOLD;
  ctx.font = font(800, 150, DISPLAY);
  ctx.fillText(String(total), 0, 38);
  ctx.font = font(800, 38, TEXT);
  ctx.fillText(zh ? (custom ? "次受罚" : "次开喝") : custom ? "penalties" : "drinks", 0, 100);
  ctx.restore();
  order.filter((s) => !s.far).forEach(drawBody);
  // names: over the heads of the far side, under the feet of the near
  for (const s of order) {
    const size = n > 9 ? 24 : 30;
    ctx.font = font(800, size, TEXT);
    let name = s.p.name;
    while (name.length > 1 && ctx.measureText(name).width > (n > 9 ? 130 : 220)) name = name.slice(0, -1);
    const w = ctx.measureText(name).width + size;
    const x = cx + s.x * R;
    const h = size * 1.6;
    const y = s.far ? cy + s.y * R - 0.57 * body * s.k - h - 4 - (top > 0 && s.p.n === top ? body * s.k * 0.3 : 0) : cy + s.y * R + R * 0.06;
    ctx.fillStyle = "rgba(14, 12, 34, 0.84)";
    pill(ctx, x - w / 2, y, w, h);
    ctx.fill();
    ctx.fillStyle = AV_COLORS[s.p.color];
    ctx.fillText(name, x, y + h * 0.72);
  }

  /* a title for everyone, in two columns */
  const list = [...people].sort((a, b) => b.n - a.n);
  const rows = Math.ceil(list.length / 2);
  const y0 = 1262;
  const step = Math.min(92, 390 / rows);
  const px = Math.min(34, step * 0.44);
  const cols = list.length > 1 ? 2 : 1;
  const colW = (W - 128) / cols;
  for (const [i, p] of list.entries()) {
    const col = Math.floor(i / rows);
    const x = 64 + col * (colW + (cols > 1 ? 16 : 0));
    const w = colW - (cols > 1 ? 16 : 0);
    const y = y0 + (i % rows) * step;
    ctx.fillStyle = p.n === top && top > 0 ? "rgba(255, 214, 120, 0.18)" : "rgba(245, 244, 253, 0.07)";
    pill(ctx, x, y, w, step - 10, Math.min(24, step * 0.3));
    ctx.fill();
    const face = faces[people.indexOf(p)];
    const f = step * 1.02;
    if (face) ctx.drawImage(face, x + 4, y - step * 0.08, f, f);
    ctx.textAlign = "right";
    ctx.fillStyle = GOLD;
    ctx.font = font(800, px * 1.05, DISPLAY);
    ctx.fillText(String(p.n), x + w - 20, y + step * 0.56);
    const room = w - f - 28 - ctx.measureText(String(p.n)).width - 26;
    ctx.textAlign = "left";
    ctx.fillStyle = AV_COLORS[p.color];
    const nameW = room * 0.46;
    ctx.font = font(800, fit(ctx, p.name, 800, px, TEXT, nameW), TEXT);
    ctx.fillText(p.name, x + f + 6, y + step * 0.56);
    const after = Math.min(nameW, ctx.measureText(p.name).width) + 14;
    const title = awards.get(p.id)?.title[lang] ?? "";
    ctx.fillStyle = MOON;
    ctx.font = font(700, fit(ctx, title, 700, px * 0.92, TEXT, room - after), TEXT);
    ctx.fillText(title, x + f + 6 + after, y + step * 0.56);
  }

  /* the foot: the code to scan, and where */
  const qr = encodeQR(URL_PLAY, "raw", { border: 1, ecc: "medium" });
  const tile = 190;
  const tx = 64;
  const ty = H - tile - 58;
  ctx.fillStyle = "#ffffff";
  pill(ctx, tx, ty, tile, tile, 22);
  ctx.fill();
  const cell = (tile - 24) / qr.length;
  ctx.fillStyle = NIGHT;
  for (let r = 0; r < qr.length; r++) for (let c = 0; c < qr.length; c++) if (qr[r][c]) ctx.fillRect(tx + 12 + c * cell, ty + 12 + r * cell, cell + 0.5, cell + 0.5);
  ctx.textAlign = "left";
  ctx.fillStyle = MOON;
  ctx.font = font(800, 42, DISPLAY);
  ctx.fillText(zh ? "扫码开一桌" : "Scan to start a table", tx + tile + 34, ty + 72);
  ctx.fillStyle = HAZE;
  ctx.font = font(700, 32, TEXT);
  ctx.fillText(zh ? "不用下载，一部手机就能玩" : "Nothing to install. One phone is enough", tx + tile + 34, ty + 122);
  const days = zh ? ["周日", "周一", "周二", "周三", "周四", "周五", "周六"] : ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const date = zh ? `${when.getMonth() + 1}月${when.getDate()}日 ${days[when.getDay()]}，第 ${deck} 副牌` : `${days[when.getDay()]}, ${months[when.getMonth()]} ${when.getDate()}. Deck ${deck}`;
  ctx.fillStyle = GEL;
  ctx.font = font(800, 34, DISPLAY);
  ctx.fillText("changle.ca", tx + tile + 34, ty + 176);
  const at = ctx.measureText("changle.ca").width;
  ctx.fillStyle = HAZE;
  ctx.font = font(700, 28, TEXT);
  ctx.fillText(date, tx + tile + 34 + at + 24, ty + 175);

  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/png"));
  if (!blob) throw new Error("no picture");
  return blob;
}

/** Hand the picture on: the phone's share sheet where there is one (WeChat is in it), a download otherwise. */
export async function sharePicture(blob: Blob, name: string) {
  const file = new File([blob], `${name}.png`, { type: "image/png" });
  const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
  if (nav.share && nav.canShare?.({ files: [file] })) {
    try {
      await nav.share({ files: [file] });
    } catch {
      /* the sheet was closed */
    }
    return;
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = file.name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
