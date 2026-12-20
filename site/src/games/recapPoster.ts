import QRCode from "qrcode";
import type { Lang } from "../i18n";
import { drinking, heading, others, performance, scan } from "./recapWords";
import { GAME_BY_ID, type GameId } from "./registry";

type Score = { name: string; count: number };
type Quote = { zh: string; en: string };

export function rankRecap(scores: readonly Score[], custom: boolean) {
  const titles = custom ? performance : drinking;
  const sorted = [...scores].sort((a, b) => b.count - a.count).slice(0, 8);
  let place = 0;
  return sorted.map(({ name, count }, i) => {
    // Equal counts keep their seating order and place (1, 1, 3). Zero always gets the safe title.
    if (!i || count !== sorted[i - 1].count) place = i + 1;
    const title = count === 0 ? titles.zero : titles.podium[place - 1] ?? others;
    return { name, count, place, title };
  });
}

export function fitName(name: string, width: number, measure: (text: string) => number) {
  if (measure(name) <= width) return name;
  const letters = "Segmenter" in Intl
    ? Array.from(new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(name), s => s.segment)
    : Array.from(name);
  let prefix = "";
  for (const letter of letters) {
    if (measure(prefix + letter + "…") > width) break;
    prefix += letter;
  }
  return prefix + "…";
}

export const recapLink = (slug: string) => `https://changle.ca/g/${slug}?from=poster`;

// As in lib/station.ts, Vancouver keeps UTC-7 year round, even on older phones.
export const recapDate = (now: number) => new Date(now - 7 * 3600_000).toISOString().slice(0, 10);

// A pair of playing cards, with the front one cut from the room's colour.
function cards(ctx: CanvasRenderingContext2D, x: number, y: number, scale: number, gel: string, night: string) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.translate(side * 37, 0);
    ctx.rotate(side * 0.28);
    ctx.fillStyle = side === 1 ? gel : night;
    ctx.strokeStyle = gel;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(-56, -76, 112, 152, 13);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = side === 1 ? night : gel;
    for (const corner of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(corner * 39, corner * 58, 5, 0, 2 * Math.PI);
      ctx.fill();
    }
    // Four-point star.
    ctx.beginPath();
    ctx.moveTo(0, -45);
    for (let i = 0; i < 4; i++) {
      ctx.quadraticCurveTo(4, -5, 45, 0);
      ctx.rotate(Math.PI / 2);
    }
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

/** quote: the AI's line with the names filled in, printed above the scoreboard (grow-C12) */
async function drawRecap(id: GameId, lang: Lang, scores: Score[], custom: boolean, quote?: Quote) {
  const { name, slug, gel } = GAME_BY_ID[id];
  const rows = rankRecap(scores, custom);
  const date = recapDate(Date.now());
  const other = lang === "zh" ? "en" : "zh";
  const style = getComputedStyle(document.documentElement);
  const token = (key: string) => style.getPropertyValue("--" + key).trim();
  const night = token("color-bg");
  const moon = token("color-text");
  const muted = token("color-text-2");
  const display = token("font-display");
  const body = token("font-text");
  const qr = await QRCode.toCanvas(recapLink(slug), {
    margin: 4, scale: 6, errorCorrectionLevel: "M", color: { dark: night, light: token("color-paper") },
  });
  await document.fonts.ready;
  const canvas = document.createElement("canvas");
  canvas.width = 1080;
  canvas.height = 1350;
  const ctx = canvas.getContext("2d")!;
  ctx.textBaseline = "middle";
  const text = (value: string, x: number, y: number, size: number, color: string, width: number, font = body) => {
    ctx.font = `800 ${size}px ${font}`;
    const measured = ctx.measureText(value).width;
    if (measured > width) ctx.font = `800 ${Math.floor(size * width / measured)}px ${font}`;
    ctx.fillStyle = color;
    ctx.fillText(value, x, y);
  };
  ctx.fillStyle = night;
  ctx.fillRect(0, 0, 1080, 1350);
  const band = ctx.createLinearGradient(0, 0, 0, 410);
  band.addColorStop(0, gel);
  band.addColorStop(1, night);
  ctx.globalAlpha = 0.22;
  ctx.fillStyle = band;
  ctx.fillRect(0, 0, 1080, 410);
  ctx.globalAlpha = 1;
  text(heading[lang], 64, 62, 40, moon, 685, display);
  text(heading[other], 65, 106, 27, muted, 685);
  ctx.textAlign = "right";
  text(date, 1016, 65, 32, moon, 250, display);
  ctx.textAlign = "left";

  // A short table leaves room for a larger illustration. With no tally the game is the whole cover.
  const said = quote ? 150 : 0;
  const step = Math.min(144, (704 - said) / Math.max(1, rows.length));
  const start = 1036 - step * rows.length;
  // the game's name and cards fill what is left above the quote and the scoreboard
  const top = start - said;
  if (rows.length <= 2) {
    ctx.textAlign = "center";
    cards(ctx, 540, top * 0.43, top / 480, gel, night);
    text(name[lang], 540, top * 0.76, 115, moon, 952, display);
    text(name[other], 540, top * 0.89, 48, gel, 952, display);
    ctx.textAlign = "left";
  } else {
    const y = (top + 100) / 2;
    cards(ctx, 886, y, Math.min(1.16, (top - 130) / 208), gel, night);
    text(name[lang], 64, y - 12, 98, moon, 680, display);
    text(name[other], 66, y + 62, 40, gel, 680, display);
  }
  if (quote) {
    const y = top + said / 2 - 6;
    ctx.fillStyle = gel;
    ctx.beginPath();
    ctx.roundRect(64, y - 48, 10, 96, 5);
    ctx.fill();
    text(quote[lang], 100, y - 18, 42, moon, 916, display);
    text(quote[other], 101, y + 30, 27, muted, 916);
  }

  rows.forEach(({ place, name, count, title }, i) => {
    const y = start + (i + 0.5) * step;
    const first = place === 1;
    const ink = first ? night : moon;
    if (first) {
      ctx.fillStyle = gel;
      ctx.beginPath();
      ctx.roundRect(52, y - step / 2 + 2, 976, step - 4, 20);
      ctx.fill();
    } else if (i && rows[i - 1].place !== 1) {
      ctx.fillStyle = token("color-line");
      ctx.fillRect(64, y - step / 2, 952, 2);
    }
    text(String(place).padStart(2, "0"), 80, y, 29, first ? night : muted, 58, display);
    ctx.font = `800 ${step > 110 ? 54 : 46}px ${body}`;
    ctx.fillStyle = ink;
    ctx.fillText(fitName(name, 360, value => ctx.measureText(value).width), 174, y);
    text(title[lang], 558, y - 14, 34, ink, 290);
    text(title[other], 558, y + 18, 24, first ? night : muted, 290);
    ctx.textAlign = "right";
    text("×" + count, 1000, y, 44, first ? night : gel, 132, display);
    ctx.textAlign = "left";
  });

  ctx.fillStyle = token("color-line");
  for (let x = 64; x < 1016; x += 26) ctx.fillRect(x, 1062, 15, 3);
  text("changle.ca", 64, 1148, 70, gel, 670, display);
  text(scan[lang], 66, 1233, 43, moon, 670);
  text(scan[other], 66, 1282, 30, muted, 670);
  ctx.drawImage(qr, 1016 - qr.width, 1206 - qr.height / 2);
  const blob = await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(png => png ? resolve(png) : reject(), "image/png"));
  return new File([blob], `changle-${slug}-${date}.png`, { type: "image/png" });
}

export async function shareRecap(id: GameId, lang: Lang, scores: Score[], custom: boolean, quote?: Quote) {
  const file = await drawRecap(id, lang, scores, custom, quote);
  const files = [file];
  try {
    if (navigator.share && navigator.canShare?.({ files })) {
      await navigator.share({ files, title: heading[lang] });
      return true;
    }
  } catch (error) {
    // Cancelling the share sheet must not start a download (or count as a share).
    if (error instanceof DOMException && error.name === "AbortError") return false;
    // File sharing may be blocked even after canShare succeeds.
  }
  const link = document.createElement("a");
  link.href = URL.createObjectURL(file);
  link.download = file.name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  return true;
}
