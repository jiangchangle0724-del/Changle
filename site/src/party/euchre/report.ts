/**
 * 尤克牌's 战报: one tall picture of a finished game (9:16, for a story or a group chat), drawn on the
 * phone: the table as the last trick left it, everyone in their chair, the score, what each of the four
 * did, and a code to scan. Nothing is sent anywhere: it is bytes on this phone until the share sheet or
 * a download takes it.
 */
import encodeQR from "qr";
import { art } from "../../lib/art";
import { CROWN, drawMood, moodsOf } from "../../online/table/moods";
import { isRed, rankOf, suitOf, team } from "../../shared/euchre";
import type { ECard, EuchreView } from "../../shared/protocol";
import { isSeated } from "../../shared/seat";
import { botPic, courtPic, suitPic, tablePic, type BotId } from "./art";
import { SUIT_PATH } from "./Cards";
import type { Look } from "./Seat";
import { seen, PIC, TRICK, type Rel } from "./space";

export type Player = { name: string; bot?: BotId; /** a person, as they sit at the table */ look?: Look };
export type ReportInput = { lang: "zh" | "en"; v: EuchreView; players: Player[]; when?: Date };

/** Whoever took the most tricks in the whole game; on a tie, the one who made more of the hands they named. */
export function bestOf(v: EuchreView): number | null {
  const t = v.tally;
  if (!t || !t.taken.some((n) => n > 0)) return null;
  const key = (s: number) => t.taken[s] * 100 + t.made[s] * 10 + t.alone[s];
  return [0, 1, 2, 3].reduce((a, b) => (key(b) > key(a) ? b : a));
}

const W = 1080;
const H = 1920;
/** (posters say where a visit came from: AGENTS.md, Counting what people do) */
const URL_PLAY = "https://changle.ca/g/euchre?from=poster";

const NIGHT = "#0e0c22";
const MOON = "#f5f4fd";
const HAZE = "#b6b4d0";
const JADE = "#22d3a6";
const GOLD = "#ffcf6b";
const PINK = "#ff5fa2";
const INK = "#201a4c";
const RED = "#dc2148";
const ZH = '"PingFang SC", "Hiragino Sans GB", "Noto Sans SC", "Noto Sans CJK SC", "Source Han Sans SC", "Microsoft YaHei", sans-serif';
const DISPLAY = `"Unbounded Variable", "Unbounded", ${ZH}`;
const TEXT = `"Figtree Variable", "Figtree", -apple-system, ${ZH}`;

const load = (src: string) =>
  new Promise<HTMLImageElement | null>((done) => {
    const img = new Image();
    img.onload = () => done(img);
    img.onerror = () => done(null);
    img.src = src;
  });

/** Someone as one picture, arms up if they won: their 公仔 (online/table/moods.ts), or their 团子 (online/table/Guest.tsx lays the same layers over one another). */
async function guestPic({ c, hat, crown, own }: Look, won: boolean): Promise<HTMLCanvasElement | null> {
  const mini = own?.uid && isSeated(own.fg) ? await moodsOf(own.uid, own.fg).coming : null;
  if (mini) {
    const d = 360;
    const pic = document.createElement("canvas");
    pic.width = pic.height = d;
    const g = pic.getContext("2d");
    if (!g) return null;
    drawMood(g, mini, won ? "cheer" : "dizzy", 0, 0, d);
    const on = crown && (await load(art("guest", "hat-crown")));
    const k = d * CROWN.size;
    if (on) g.drawImage(on, (d - k) / 2, d * (mini.top + CROWN.sink) - k * CROWN.head, k, k);
    return pic;
  }
  const top = crown ? "crown" : hat;
  const [arm, body, face, on] = await Promise.all([won ? load(art("guest", `arm-${c}`)) : null, load(art("guest", `body-${c}`)), load(art("guest", won ? "face-happy" : "face-dizzy")), top ? load(art("guest", `hat-${top}`)) : null]);
  if (!body) return null;
  const d = 360;
  const pic = document.createElement("canvas");
  pic.width = pic.height = d;
  const g = pic.getContext("2d");
  if (!g) return null;
  if (arm)
    for (const side of [-1, 1]) {
      g.save();
      g.translate(d / 2 + side * 0.233 * d, 0.608 * d);
      g.rotate((side * 32 * Math.PI) / 180);
      g.drawImage(arm, -d / 2, -0.608 * d, d, d);
      g.restore();
    }
  for (const layer of [body, face, on]) if (layer) g.drawImage(layer, 0, 0, d, d);
  return pic;
}

async function fontsReady() {
  try {
    await Promise.all([document.fonts.load(`800 100px "Unbounded Variable"`), document.fonts.load(`700 40px "Figtree Variable"`)]);
    await document.fonts.ready;
  } catch {
    /* the fallbacks will do */
  }
}

/** How it went, in the two or three words a friend would use. */
function headline(by: number, won: boolean, watching: boolean, zh: boolean) {
  if (watching || won) {
    if (by >= 7) return zh ? "碾压局" : "A walkover";
    if (by <= 1) return zh ? "险胜一分" : "By a whisker";
    return zh ? "拿下！" : "Got them!";
  }
  return by <= 1 ? (zh ? "就差一分" : "One point short") : zh ? "下次再来" : "Next time";
}

export async function renderReport({ lang, v, players, when = new Date() }: ReportInput): Promise<Blob> {
  const zh = lang === "zh";
  const base = v.mySeat ?? 0;
  const us = team(base);
  const watching = v.mySeat === null;
  const won = v.winner === us;
  const last = v.lastTrick;
  const [table, ...rest] = await Promise.all([
    load(tablePic),
    ...players.map((p, i) => (p.bot ? load(botPic(p.bot, (i - base + 4) % 2 ? "side" : "front", team(i) === v.winner ? "happy" : "sad")) : guestPic(p.look ?? { c: 0 }, team(i) === v.winner))),
    ...(last?.plays ?? []).map((p) => (["J", "Q", "K"].includes(rankOf(p.card)) ? load(courtPic(rankOf(p.card), suitOf(p.card))) : load(suitPic(suitOf(p.card))))),
    fontsReady().then(() => null),
  ]);
  const faces = rest.slice(0, 4);
  const pics = rest.slice(4);

  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("no canvas");
  const font = (weight: number, px: number, family: string) => (ctx.font = `${weight} ${px}px ${family}`);
  const fit = (text: string, weight: number, px: number, family: string, max: number) => {
    let size = px;
    font(weight, size, family);
    while (size > 18 && ctx.measureText(text).width > max) font(weight, (size -= 2), family);
  };
  const round = (x: number, y: number, w: number, h: number, r: number) => {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  };
  const glow = (x: number, y: number, r: number, color: string, a: number) => {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color);
    g.addColorStop(1, `${color}00`);
    ctx.globalAlpha = a;
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
    ctx.globalAlpha = 1;
  };

  /* the room */
  ctx.fillStyle = NIGHT;
  ctx.fillRect(0, 0, W, H);
  glow(-60, 520, 760, PINK, 0.36);
  glow(W + 60, 520, 760, "#5b9bff", 0.36);
  glow(W / 2, 900, 820, JADE, 0.3);
  for (const [x, y, r, c, a] of [[130, 210, 46, PINK, 0.3], [930, 150, 62, "#b072ff", 0.32], [820, 420, 30, GOLD, 0.26], [230, 470, 34, "#31b9ff", 0.26], [980, 620, 40, GOLD, 0.2], [70, 660, 54, "#b072ff", 0.24]] as const) glow(x, y, r, c, a);

  /* who won, and by how much */
  const cx = W / 2;
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = JADE;
  font(800, 40, DISPLAY);
  ctx.fillText(zh ? "尤克牌" : "EUCHRE", cx, 118);
  const tone = watching || won ? GOLD : PINK;
  const title = headline(Math.abs(v.score[0] - v.score[1]), won, watching, zh);
  ctx.fillStyle = tone;
  ctx.shadowColor = tone;
  ctx.shadowBlur = 46;
  fit(title, 900, zh ? 148 : 108, DISPLAY, W - 140);
  ctx.fillText(title, cx, 282);
  ctx.shadowBlur = 0;
  // the winners' names first
  const side = v.winner ?? us;
  const pair = (t: number) => `${players[t].name}${zh ? "和" : " & "}${players[t + 2].name}`;
  const line = zh ? `${pair(side)}赢了${pair(1 - side)}` : `${pair(side)} beat ${pair(1 - side)}`;
  ctx.fillStyle = MOON;
  fit(line, 800, 42, TEXT, W - 140);
  ctx.fillText(line, cx, 358);

  /* the table, everyone at it, and the last trick lying there */
  const R = 356;
  const cy = 860;
  const place: Record<Rel, { x: number; y: number; size: number }> = { 2: { x: 0, y: -0.765 * R - 66, size: 236 }, 1: { x: -0.95 * R, y: -0.7 * R, size: 214 }, 3: { x: 0.95 * R, y: -0.7 * R, size: 214 }, 0: { x: 0, y: 1.02 * R, size: 220 } };
  const sit = (rel: Rel) => {
    const seat = (base + rel) % 4;
    const p = players[seat];
    const at = place[rel];
    const x = cx + at.x;
    const y = cy + at.y;
    const pic = faces[seat];
    if (pic) {
      ctx.save();
      // (a guest's picture stands lower in its box, with room over it for a hat)
      const d = p.bot ? at.size : at.size * 1.14;
      ctx.translate(p.bot ? x : x + (rel === 1 ? 14 : rel === 3 ? -14 : 0), p.bot || rel === 0 ? y : y - at.size * (rel === 2 ? 0.13 : 0.02));
      if (rel === 3 && p.bot) ctx.scale(-1, 1);
      ctx.drawImage(pic, -d / 2, -d / 2, d, d);
      ctx.restore();
    }
  };
  for (const rel of [2, 1, 3] as Rel[]) sit(rel);
  if (table) ctx.drawImage(table, cx - (PIC.w * R) / 2, cy + PIC.mid * R - (PIC.h * R) / 2, PIC.w * R, PIC.h * R);
  const cardAt = (card: ECard, pic: CanvasImageSource | null, rel: Rel, best: boolean) => {
    const t = TRICK[rel];
    const p = seen(t.u * 1.06, t.v * 1.02 - 0.05, 0, R);
    const w = R * 0.45 * p.s;
    const h = w * 1.22;
    ctx.save();
    ctx.translate(cx + p.x, cy + p.y);
    ctx.rotate((t.spin * Math.PI) / 180);
    ctx.shadowColor = best ? GOLD : "rgba(2, 20, 18, 0.7)";
    ctx.shadowBlur = best ? 44 : 22;
    ctx.shadowOffsetY = best ? 0 : 10;
    ctx.fillStyle = "#ffffff";
    round(-w / 2, -h / 2, w, h, w * 0.095);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;
    ctx.save();
    ctx.clip();
    const s = suitOf(card);
    const ink = isRed(s) ? RED : INK;
    if (pic) {
      const court = ["J", "Q", "K"].includes(rankOf(card));
      const d = court ? w * 0.94 : w * 0.66;
      ctx.drawImage(pic, court ? -w / 2 + w * 0.17 : -w / 2 + w * 0.27, court ? h / 2 - d : -h / 2 + h * 0.36, d, d);
    }
    ctx.fillStyle = ink;
    font(800, w * 0.29, DISPLAY);
    ctx.textAlign = "center";
    ctx.fillText(rankOf(card), -w / 2 + w * 0.19, -h / 2 + w * 0.3);
    ctx.save();
    ctx.translate(-w / 2 + w * 0.08, -h / 2 + w * 0.34);
    ctx.scale((w * 0.22) / 24, (w * 0.22) / 24);
    ctx.fill(new Path2D(SUIT_PATH[s]));
    ctx.restore();
    ctx.restore();
    if (best) {
      ctx.strokeStyle = GOLD;
      ctx.lineWidth = w * 0.035;
      round(-w / 2, -h / 2, w, h, w * 0.095);
      ctx.stroke();
    }
    ctx.restore();
  };
  // (from the far side to the near one, as they'd overlap)
  const plays = (last?.plays ?? []).map((p, i) => ({ ...p, pic: pics[i], rel: ((p.seat - base + 4) % 4) as Rel })).sort((a, b) => [1, 0, 0, 0][a.rel] - [1, 0, 0, 0][b.rel]);
  for (const p of plays) cardAt(p.card, p.pic, p.rel, p.seat === last!.winner);
  ctx.textAlign = "center";
  sit(0);
  // the score, on the rail either side of whoever is in front
  for (const [t, x, c] of [[us, cx - 250, GOLD], [1 - us, cx + 250, PINK]] as const) {
    ctx.fillStyle = c;
    ctx.shadowColor = c;
    ctx.shadowBlur = 40;
    font(900, 150, DISPLAY);
    ctx.fillText(String(v.score[t]), x, cy + 1.5 * R);
    ctx.shadowBlur = 0;
  }

  /* what each of them did */
  const t = v.tally;
  const best = bestOf(v);
  const y0 = 1448;
  const colW = (W - 128 - 36) / 4;
  [0, 2, 1, 3].forEach((r, i) => {
    const seat = (base + r) % 4;
    const p = players[seat];
    const x = 64 + i * (colW + 12);
    const first = seat === best;
    ctx.fillStyle = first ? "rgba(255, 207, 107, 0.18)" : "rgba(245, 244, 253, 0.07)";
    round(x, y0, colW, 172, 30);
    ctx.fill();
    if (first) {
      ctx.strokeStyle = GOLD;
      ctx.lineWidth = 3;
      ctx.stroke();
      const tag = zh ? "牌王" : "Ace";
      font(800, 26, TEXT);
      const tw = ctx.measureText(tag).width + 34;
      ctx.fillStyle = GOLD;
      round(x + colW / 2 - tw / 2, y0 - 22, tw, 42, 21);
      ctx.fill();
      ctx.fillStyle = "#4a2c00";
      ctx.fillText(tag, x + colW / 2, y0 + 8);
    }
    ctx.fillStyle = team(seat) === us ? GOLD : PINK;
    fit(p.name, 800, 32, TEXT, colW - 24);
    ctx.fillText(p.name, x + colW / 2, y0 + 56);
    ctx.fillStyle = MOON;
    font(800, 44, TEXT);
    ctx.fillText(t ? (zh ? `${t.taken[seat]} 墩` : `${t.taken[seat]} tricks`) : "", x + colW / 2, y0 + 108);
    ctx.fillStyle = HAZE;
    font(700, 26, TEXT);
    ctx.fillText(t?.named[seat] ? (zh ? `叫成 ${t.made[seat]}/${t.named[seat]}` : `made ${t.made[seat]}/${t.named[seat]}`) : zh ? "没叫过主" : "no calls", x + colW / 2, y0 + 148);
  });

  /* the foot: the code to scan, and where */
  const qr = encodeQR(URL_PLAY, "raw", { border: 1, ecc: "medium" });
  const tile = 190;
  const tx = 64;
  const ty = H - tile - 58;
  ctx.fillStyle = "#ffffff";
  round(tx, ty, tile, tile, 22);
  ctx.fill();
  const cell = (tile - 24) / qr.length;
  ctx.fillStyle = NIGHT;
  for (let r = 0; r < qr.length; r++) for (let c = 0; c < qr.length; c++) if (qr[r][c]) ctx.fillRect(tx + 12 + c * cell, ty + 12 + r * cell, cell + 0.5, cell + 0.5);
  ctx.textAlign = "left";
  ctx.fillStyle = MOON;
  fit(zh ? "扫码来一局" : "Scan to play", 800, 44, DISPLAY, 700);
  ctx.fillText(zh ? "扫码来一局" : "Scan to play", tx + tile + 34, ty + 72);
  ctx.fillStyle = HAZE;
  font(700, 32, TEXT);
  ctx.fillText(zh ? "不会也行，队友一步步教你" : "New to it? Your partner shows you how", tx + tile + 34, ty + 122);
  ctx.fillStyle = JADE;
  font(800, 34, DISPLAY);
  ctx.fillText("changle.ca", tx + tile + 34, ty + 176);
  const at = ctx.measureText("changle.ca").width;
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  ctx.fillStyle = HAZE;
  font(700, 28, TEXT);
  ctx.fillText(zh ? `${when.getMonth() + 1}月${when.getDate()}日，打了 ${v.handNo} 手` : `${months[when.getMonth()]} ${when.getDate()}, ${v.handNo} hands`, tx + tile + 34 + at + 24, ty + 175);

  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/png"));
  if (!blob) throw new Error("no picture");
  return blob;
}

/** Hand the picture on: the phone's share sheet where there is one (WeChat is in it), a download otherwise. True if it went. */
export async function sharePicture(blob: Blob): Promise<boolean> {
  const file = new File([blob], "changle-euchre.png", { type: "image/png" });
  try {
    if (navigator.share && navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file] });
      return true;
    }
  } catch (error) {
    // (closing the sheet is not a share, and must not start a download)
    if (error instanceof DOMException && error.name === "AbortError") return false;
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = file.name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
  return true;
}
