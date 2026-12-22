import encodeQR from "qr";
import { MARKED } from "../../data/postit";
import { seatArt } from "../../games/rogueArt";
import type { T } from "../../i18n";
import { noteArt, paperHex, POSTIT_ART, type PaperColor } from "./art";
import { fit, line, LINE, pieces } from "./paper/ink";
import { INK, markerReady } from "./paper/marker";
import type { Standing } from "./Podium";

/**
 * 战报: a finished round as one picture (3:4, what 小红书 and WeChat show whole), made on the phone and
 * sent nowhere: whoever has the tallest pile in the middle, everyone else beside them, the words that
 * were got stuck underneath, and a code to scan to play.
 */
export type PosterInput = { lang: "zh" | "en"; rows: Standing[]; words: T[]; paper: PaperColor; deck: T; when?: Date };

const W = 1080;
const H = 1440;
/** (posters say where a visit came from: AGENTS.md, Counting what people do) */
const URL_PLAY = "https://changle.ca/g/post-it?from=poster";
const NIGHT = "#0e0c22";
const MOON = "#f5f4fd";
const HAZE = "#b6b4d0";
const ZH = '"PingFang SC", "Hiragino Sans GB", "Noto Sans SC", "Noto Sans CJK SC", "Microsoft YaHei", sans-serif';
const TEXT = `"Figtree Variable", "Figtree", -apple-system, ${ZH}`;
const DISPLAY = `"Unbounded Variable", "Unbounded", ${ZH}`;

const load = (src: string) =>
  new Promise<HTMLImageElement | null>((done) => {
    const img = new Image();
    img.onload = () => done(img);
    img.onerror = () => done(null);
    img.src = src;
  });

/** Text no wider than `max`, smaller until it fits. */
function shrink(ctx: CanvasRenderingContext2D, text: string, weight: number, px: number, family: string, max: number) {
  let size = px;
  do ctx.font = `${weight} ${size}px ${family}`;
  while (ctx.measureText(text).width > max && (size -= 2) > 16);
  return size;
}

function box(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill();
}

export async function paintPoster({ lang, rows, words, paper, deck, when = new Date() }: PosterInput): Promise<HTMLCanvasElement> {
  const zh = lang === "zh";
  const order = rows.slice().sort((a, b) => b.score - a.score);
  const top = Math.max(0, order[0]?.score ?? 0);
  const winners = order.filter((r) => r.score === top && top > 0);
  const [note, crown, ...faces] = await Promise.all([
    load(noteArt(paper)),
    load("/art/v1/rogue/crown.webp"),
    ...order.map((r) => load(r.score === top && top > 0 ? seatArt(r.color, "cheer") : `${POSTIT_ART}/who-${r.color % 15}.webp`)),
    markerReady().then(() => null),
    document.fonts?.load(`800 60px "Unbounded Variable"`).then(() => null, () => null),
  ]);
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("no canvas");
  ctx.imageSmoothingQuality = "high";

  /* the room, with a lamp the colour of the paper over the middle */
  ctx.fillStyle = NIGHT;
  ctx.fillRect(0, 0, W, H);
  const hex = paperHex(paper);
  const lamp = ctx.createRadialGradient(W / 2, 470, 40, W / 2, 470, 760);
  lamp.addColorStop(0, `${hex}66`);
  lamp.addColorStop(0.55, `${hex}18`);
  lamp.addColorStop(1, `${hex}00`);
  ctx.fillStyle = lamp;
  ctx.fillRect(0, 0, W, H);

  /* the headline, in the same pen as the notes */
  const names = winners.map((r) => r.name);
  const who = names.length > 2 ? (zh ? `${names.slice(0, 2).join("、")}等 ${names.length} 人` : `${names.slice(0, 2).join(", ")} +${names.length - 2}`) : names.join(zh ? "、" : " & ");
  const head = !top ? (zh ? "一张都没撕下来" : "Not one note got") : zh ? `${who} 猜对 ${top} 个` : `${who}: ${top} right`;
  const lay = fit(ctx, [{ text: head, space: false }], { w: W - 130, h: 130 }, 104, 1);
  line(ctx, head, W / 2, 118, lay.size, hex);
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = HAZE;
  ctx.font = `700 34px ${TEXT}`;
  const days = zh ? ["周日", "周一", "周二", "周三", "周四", "周五", "周六"] : ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const date = zh ? `${when.getMonth() + 1}月${when.getDate()}日 ${days[when.getDay()]}` : `${days[when.getDay()]}, ${months[when.getMonth()]} ${when.getDate()}`;
  ctx.fillText(`${zh ? "额头便利贴" : "Post-it Note"} · ${deck[lang]} · ${date}`, W / 2, 218);

  /* everyone, the winner in the middle and biggest, a pile of notes on each head */
  const many = order.length;
  const floor = 826;
  const most = Math.max(1, Math.ceil((many - 1) / 2));
  const hero = many > 7 ? 310 : 356;
  const other = Math.min(250, (W * 0.92 - 250) / (2 * most) + 46);
  // the first beside the winner stands just clear of them, the last just inside the edge
  const near = many <= 3 ? 330 : hero * 0.4 + other * 0.42;
  const apart = most > 1 ? (W / 2 - 22 - other * 0.44 - near) / (most - 1) : 0;
  const seats = order.map((r, i) => {
    // the winner, then left and right of them in turn
    const k = Math.ceil(i / 2);
    const x = i ? W / 2 + (i % 2 ? -1 : 1) * (near + (k - 1) * apart) : W / 2;
    return { r, i, size: i ? other : hero, x, y: floor - (i ? 26 + k * 4 : 0) };
  });
  const flat = (x: number, y: number, w: number, turn: number) => {
    if (!note) return;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1, 0.42);
    ctx.rotate((turn * Math.PI) / 180);
    ctx.drawImage(note, -w / 2, -w / 2, w, w);
    ctx.restore();
  };
  // (from the edges in, so the winner is in front)
  for (const s of seats.slice().reverse()) {
    const { r, size, x, y } = s;
    const face = faces[s.i];
    const headTop = y - size * 0.735;
    if (face) ctx.drawImage(face, x - size / 2, y - size, size, size);
    const room = s.i === 0 ? headTop - 300 : headTop - 330;
    const step = Math.min(size * 0.052, room / Math.max(1, top));
    for (let n = 0; n < r.score; n++) flat(x, headTop - n * step, size * 0.58, ((n * 47) % 19) - 9);
    if (crown && r.score === top && top > 0) {
      const c = size * 0.66;
      ctx.drawImage(crown, x - c / 2, headTop - r.score * step - c * 0.69, c, c);
    }
    ctx.textAlign = "center";
    ctx.fillStyle = r.score === top && top > 0 ? hex : MOON;
    ctx.font = `800 ${Math.round(size * 0.2)}px ${DISPLAY}`;
    ctx.fillText(String(r.score), x, y + size * 0.12);
    ctx.fillStyle = MOON;
    shrink(ctx, r.name, 700, Math.min(34, size * 0.13), TEXT, Math.max(90, size * 0.8));
    ctx.fillText(r.name, x, y + size * 0.12 + 42);
  }

  /* what was got, stuck underneath */
  const list = words.slice(0, 8);
  const cols = Math.min(4, Math.max(1, list.length <= 4 ? list.length : Math.ceil(list.length / 2)));
  const cell = Math.min(236, (W - 110) / cols);
  const lines = Math.ceil(list.length / cols);
  const noteW = lines > 1 ? 150 : 210;
  const y0 = lines > 1 ? 1010 : 1050;
  list.forEach((w, i) => {
    const inRow = Math.floor(i / cols) === lines - 1 ? list.length - cols * (lines - 1) : cols;
    const x = W / 2 + ((i % cols) - (inRow - 1) / 2) * cell;
    const y = y0 + Math.floor(i / cols) * 128;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(((((w.zh.charCodeAt(0) * 7 + i * 13) % 11) - 5) * Math.PI) / 180);
    const p = noteW * 1.22;
    if (note) ctx.drawImage(note, -p / 2, -p / 2, p, p);
    const text = zh ? w.zh : w.en;
    const l = fit(ctx, pieces(text, zh ? MARKED.get(w.zh) : undefined), { w: noteW * 0.82, h: noteW * 0.62 }, noteW * 0.34, 3);
    l.lines.forEach((t, k) => line(ctx, t, 0, -noteW * 0.03 + (k - (l.lines.length - 1) / 2) * l.size * LINE, l.size, INK));
    ctx.restore();
  });

  /* the foot: the code to scan, and where */
  const qr = encodeQR(URL_PLAY, "raw", { border: 1, ecc: "medium" });
  const tile = 168;
  const [tx, ty] = [64, H - tile - 56];
  ctx.fillStyle = "#ffffff";
  box(ctx, tx, ty, tile, tile, 20);
  const dot = (tile - 20) / qr.length;
  ctx.fillStyle = NIGHT;
  for (let r = 0; r < qr.length; r++) for (let c = 0; c < qr.length; c++) if (qr[r][c]) ctx.fillRect(tx + 10 + c * dot, ty + 10 + r * dot, dot + 0.5, dot + 0.5);
  ctx.textAlign = "left";
  ctx.fillStyle = MOON;
  ctx.font = `800 42px ${DISPLAY}`;
  ctx.fillText("changle.ca", tx + tile + 34, ty + 74);
  ctx.fillStyle = HAZE;
  ctx.font = `700 32px ${TEXT}`;
  ctx.fillText(zh ? "扫码就能玩，不用下载，一部手机就够" : "Scan to play. Nothing to install, one phone is enough", tx + tile + 34, ty + 124);
  return canvas;
}

export const pngOf = (canvas: HTMLCanvasElement) => new Promise<Blob>((done, fail) => canvas.toBlob((b) => (b ? done(b) : fail(new Error("no picture"))), "image/png"));

export function posterName(at: number) {
  const d = new Date(at);
  const two = (n: number) => String(n).padStart(2, "0");
  return `changle-post-it-${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}.png`;
}
