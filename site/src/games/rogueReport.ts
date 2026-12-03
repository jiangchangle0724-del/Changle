/**
 * 流氓十三张's 战报 (Steve, 12-02): one tall picture of a finished deck, made on the phone with a
 * canvas, for the table to keep and to send round (WeChat moments and stories are 9:16). The
 * night's colors and the deck's own king's crown; who paid the most, everyone's count as a bar,
 * who was never hit; and a code to scan to play at changle.ca. Nothing is sent anywhere: the
 * picture is bytes in this phone until the share sheet or a download takes it.
 */
import encodeQR from "qr";
import type { RecapRow } from "./rogueLog";

export type ReportInput = {
  lang: "zh" | "en";
  /** everyone's penalties this deck, any order */
  rows: RecapRow[];
  /** which deck of the night this was, from 1 */
  deck: number;
  /** the table plays for its own penalty, not drinks */
  custom: boolean;
  when?: Date;
};

const W = 1080;
const H = 1920;
const URL_PLAY = "https://changle.ca/g/rogue-thirteen";

const NIGHT = "#0e0c22";
const NIGHT_UP = "#1a1636";
const GEL = "#ff6b5e";
const MOON = "#f5f4fd";
const HAZE = "#a9a6c6";
const PAPER = "#f6f2ea";
const GOLD = "#ffd678";

const ZH = '"PingFang SC", "Hiragino Sans GB", "Noto Sans SC", "Noto Sans CJK SC", "Source Han Sans SC", "Microsoft YaHei", sans-serif';
const DISPLAY = `"Unbounded Variable", "Unbounded", ${ZH}`;
const TEXT = `"Figtree Variable", "Figtree", -apple-system, ${ZH}`;

/** The king's crown, as the deck draws it (games/rogueCards.tsx), in a 200-wide box. */
const CROWN = "M54 124 L54 88 L72 106 L100 72 L128 106 L146 88 L146 124 Z";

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

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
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

/** The picture, as a PNG. */
export async function renderReport(input: ReportInput): Promise<Blob> {
  await fontsReady();
  const { lang, custom, deck } = input;
  const zh = lang === "zh";
  const when = input.when ?? new Date();
  const rows = [...input.rows].sort((a, b) => b.n - a.n);
  const top = rows[0]?.n ?? 0;
  const total = rows.reduce((a, r) => a + r.n, 0);
  const leaders = top > 0 ? rows.filter((r) => r.n === top) : [];
  const clean = top > 0 ? rows.filter((r) => r.n === 0) : [];

  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("no canvas");

  // the night, with the table's light pooled at the top
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, NIGHT_UP);
  sky.addColorStop(1, NIGHT);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);
  const pool = ctx.createRadialGradient(W / 2, 420, 40, W / 2, 420, 760);
  pool.addColorStop(0, "rgba(255, 107, 94, 0.30)");
  pool.addColorStop(1, "rgba(255, 107, 94, 0)");
  ctx.fillStyle = pool;
  ctx.fillRect(0, 0, W, H);
  // the suits, faint, scattered like a tablecloth's print
  ctx.save();
  ctx.fillStyle = "rgba(245, 244, 253, 0.045)";
  ctx.font = font(400, 96, ZH);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const suits = ["♠", "♥", "♣", "♦"];
  for (let i = 0; i < 24; i++) {
    const x = ((i * 233) % 1000) + 40;
    const y = ((i * 571) % 1700) + 120;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(((i % 7) - 3) * 0.18);
    ctx.fillText(suits[i % 4], 0, 0);
    ctx.restore();
  }
  ctx.restore();

  // the masthead
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = GEL;
  ctx.font = font(800, 34, DISPLAY);
  ctx.fillText(zh ? "流氓十三张  ·  ROGUE THIRTEEN" : "ROGUE THIRTEEN  ·  流氓十三张", W / 2, 150);
  ctx.fillStyle = MOON;
  ctx.font = font(800, zh ? 128 : 112, DISPLAY);
  ctx.fillText(zh ? "战报" : "THE TALLY", W / 2, 300);
  const days = zh ? ["周日", "周一", "周二", "周三", "周四", "周五", "周六"] : ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const hh = String(when.getHours()).padStart(2, "0");
  const mm = String(when.getMinutes()).padStart(2, "0");
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const date = zh ? `${when.getMonth() + 1}月${when.getDate()}日 ${days[when.getDay()]} ${hh}:${mm}` : `${days[when.getDay()]}, ${months[when.getMonth()]} ${when.getDate()} ${hh}:${mm}`;
  const meta = zh ? `${date}  ·  第 ${deck} 副牌  ·  ${rows.length} 个人  ·  ${custom ? "受罚" : "喝了"} ${total} 次` : `${date}  ·  deck ${deck}  ·  ${rows.length} players  ·  ${total} ${custom ? "penalties" : "drinks"}`;
  ctx.fillStyle = HAZE;
  ctx.font = font(600, 34, TEXT);
  ctx.fillText(meta, W / 2, 364);

  // the headline: who paid the most, under the king's crown
  let y = 440;
  if (leaders.length) {
    ctx.save();
    ctx.translate(W / 2 - 100 * 0.9, y);
    ctx.scale(0.9, 0.9);
    ctx.fillStyle = GOLD;
    ctx.fill(new Path2D(CROWN));
    ctx.fillRect(54, 120, 92, 14);
    ctx.restore();
    y += 150;
    ctx.fillStyle = HAZE;
    ctx.font = font(700, 36, TEXT);
    ctx.fillText(zh ? (custom ? "这副牌罚得最多" : "这副牌喝得最多") : custom ? "Most penalties this deck" : "Drank the most this deck", W / 2, y);
    y += 96;
    const names = leaders.map((r) => r.name).join(zh ? "、" : ", ");
    const size = fit(ctx, names, 800, 96, DISPLAY, W - 160);
    ctx.fillStyle = MOON;
    ctx.font = font(800, size, DISPLAY);
    ctx.fillText(names, W / 2, y);
    y += 70;
    ctx.fillStyle = GEL;
    ctx.font = font(800, 44, DISPLAY);
    ctx.fillText(zh ? `${top} 次` : `×${top}`, W / 2, y);
    y += 80;
  } else {
    y += 60;
    ctx.fillStyle = MOON;
    ctx.font = font(800, 64, DISPLAY);
    ctx.fillText(zh ? "这副牌没人受罚" : "Nobody paid up", W / 2, y);
    y += 100;
  }

  // everyone, as bars
  const shown = rows.slice(0, 9);
  const left = 90;
  const barX = 430;
  const barW = W - barX - 170;
  const rowH = shown.length > 6 ? 84 : 104;
  ctx.textAlign = "left";
  for (const [i, r] of shown.entries()) {
    const cy = y + i * rowH;
    const leader = r.n === top && top > 0;
    ctx.fillStyle = leader ? GOLD : HAZE;
    ctx.font = font(800, 30, DISPLAY);
    ctx.fillText(String(i + 1), left, cy + 12);
    const nameSize = fit(ctx, r.name, 700, 40, TEXT, barX - left - 90);
    ctx.fillStyle = MOON;
    ctx.font = font(700, nameSize, TEXT);
    ctx.fillText(r.name, left + 60, cy + 14);
    // the bar, with the count at its end
    ctx.fillStyle = "rgba(245, 244, 253, 0.08)";
    roundRect(ctx, barX, cy - 18, barW, 36, 18);
    ctx.fill();
    if (r.n > 0) {
      const w = Math.max(36, (barW * r.n) / Math.max(1, top));
      ctx.fillStyle = leader ? GOLD : GEL;
      roundRect(ctx, barX, cy - 18, w, 36, 18);
      ctx.fill();
    }
    ctx.fillStyle = r.n > 0 ? MOON : HAZE;
    ctx.font = font(800, 34, DISPLAY);
    ctx.textAlign = "right";
    ctx.fillText(String(r.n), W - 90, cy + 12);
    ctx.textAlign = "left";
  }
  y += shown.length * rowH;
  if (rows.length > shown.length) {
    ctx.fillStyle = HAZE;
    ctx.font = font(600, 30, TEXT);
    ctx.fillText(zh ? `还有 ${rows.length - shown.length} 个人` : `and ${rows.length - shown.length} more`, left, y + 10);
    y += 50;
  }
  if (clean.length) {
    y += 30;
    ctx.textAlign = "center";
    const line = zh ? `一次没中：${clean.map((r) => r.name).join("、")}` : `Never hit: ${clean.map((r) => r.name).join(", ")}`;
    const size = fit(ctx, line, 600, 34, TEXT, W - 160);
    ctx.fillStyle = HAZE;
    ctx.font = font(600, size, TEXT);
    ctx.fillText(line, W / 2, y + 10);
  }

  // the foot: the code to scan, and where
  const qr = encodeQR(URL_PLAY, "raw", { border: 1, ecc: "medium" });
  const tile = 300;
  const tx = W / 2 - tile / 2;
  const ty = H - 480;
  ctx.fillStyle = PAPER;
  roundRect(ctx, tx, ty, tile, tile, 28);
  ctx.fill();
  const cell = (tile - 56) / qr.length;
  ctx.fillStyle = NIGHT;
  for (let r = 0; r < qr.length; r++) for (let c = 0; c < qr.length; c++) if (qr[r][c]) ctx.fillRect(tx + 28 + c * cell, ty + 28 + r * cell, cell + 0.5, cell + 0.5);
  ctx.textAlign = "center";
  ctx.fillStyle = MOON;
  ctx.font = font(700, 36, TEXT);
  ctx.fillText(zh ? "扫一扫，下次一起玩" : "Scan to play next time", W / 2, ty + tile + 70);
  ctx.fillStyle = GEL;
  ctx.font = font(800, 34, DISPLAY);
  ctx.fillText("changle.ca", W / 2, ty + tile + 122);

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
