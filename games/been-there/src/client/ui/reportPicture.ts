// The trip report as a picture to send or keep: 1080 × 1350 (the shape of a phone's photo), a poster
// drawn on a canvas in the game's own fonts and colours. The winner, arms up, over a photograph of the
// table; who won, and with how much; every team; the evening's awards; and at the foot the game's name
// and a code to scan, so whoever is sent it can start a game of their own. Made only when it's asked for.
import qrcode from "qrcode-generator";
import type { RoomView } from "../../room/protocol";
import { CHARACTERS } from "../art/characters";
import { file } from "../base";
import { getLang, money, other, t, type Key } from "../i18n";
import { TEAM_COLORS, seatName, teamOf } from "./common";
import { REPORT_LINK } from "./reportLink";
import { awards, type Award } from "./tripReport";

export const PICTURE = { w: 1080, h: 1350 };

/** Today, the way the exit stamp prints it. */
function today() {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}·${p(d.getMonth() + 1)}·${p(d.getDate())}`;
}

type Canvas2d = CanvasRenderingContext2D;

/** A rounded rectangle's path (a plain one where the canvas is too old for rounded ones). */
function box(x: Canvas2d, left: number, top: number, w: number, h: number, r: number) {
  x.beginPath();
  if (typeof x.roundRect === "function") x.roundRect(left, top, w, h, r);
  else x.rect(left, top, w, h);
}

/** Cut `text` to `max` pixels wide with an ellipsis, in the context's font. */
function fit(x: Canvas2d, text: string, max: number) {
  if (x.measureText(text).width <= max) return text;
  let s = text;
  while (s.length > 1 && x.measureText(`${s}…`).width > max) s = s.slice(0, -1);
  return `${s}…`;
}

/** The largest size, up to `size`, at which `text` is no wider than `max`; the context's font is left at it. */
function sized(x: Canvas2d, text: string, font: (px: number) => string, size: number, max: number): number {
  let px = size;
  x.font = font(px);
  while (px > 24 && x.measureText(text).width > max) x.font = font((px -= 4));
  return px;
}

/** One of the game's own pictures, or null if it doesn't come (the poster is drawn without it). */
const picture = (src: string): Promise<HTMLImageElement | null> =>
  new Promise((done) => {
    const img = new Image();
    const late = setTimeout(() => done(null), 6000);
    img.onload = () => {
      clearTimeout(late);
      done(img);
    };
    img.onerror = () => {
      clearTimeout(late);
      done(null);
    };
    img.src = src;
  });

/** The poster, or null where a canvas can't be had. `awardText` says what an award was for. */
export async function drawReport(v: RoomView, awardText: (a: Award) => string): Promise<HTMLCanvasElement | null> {
  const g = v.game;
  if (!g?.tally) return null;
  const css = getComputedStyle(document.documentElement);
  const font = (name: string, fallback: string) => css.getPropertyValue(name).trim() || fallback;
  const display = font("--display", "sans-serif");
  const displayZh = font("--display-zh", "sans-serif");
  const text = font("--font", "sans-serif");
  const ui = font("--ui", "sans-serif");
  const gold = "#ffd166";
  const moon = "#f8f6ff";
  const haze = "#c5c1e0";
  const s = g.s;
  const zh = getLang() === "zh";
  const big = zh ? displayZh : display;
  const order = s.ps.map((_, seat) => seat).sort((a, b) => (b === s.winner ? 1 : 0) - (a === s.winner ? 1 : 0) || g.worth[b] - g.worth[a]);
  const first = s.winner ?? order[0];
  const kindOf = (seat: number) => teamOf(v, seat)?.color ?? 0;
  const face = (seat: number, won: boolean) => file(`3d/portrait-${CHARACTERS[kindOf(seat) % CHARACTERS.length].key}${won ? "-win" : ""}.webp`);
  // (the fonts a page hasn't used yet load first, or the canvas would draw in the fallback; the
  // pictures with them)
  const [table, hero, ...faces] = await Promise.all([
    picture(file("3d/table-tall.webp")),
    picture(face(first, true)),
    ...order.map((seat) => picture(face(seat, false))),
    ...[`800 96px ${displayZh}`, `800 56px ${display}`, `700 40px ${text}`, `400 30px ${text}`, `700 32px ${ui}`].map((f) => (document.fonts ? document.fonts.load(f).then(() => null, () => null) : null)),
  ]);
  const c = document.createElement("canvas");
  c.width = PICTURE.w;
  c.height = PICTURE.h;
  const x = c.getContext("2d");
  if (!x) return null;
  const { w, h } = PICTURE;
  const left = 72;
  const right = w - 72;
  const cx = w / 2;

  // The table, warm and out of the way (out of focus, or its own travelers would crowd the winner; an
  // older iPhone's canvas has no blur, so it's drawn small and brought back up); the night comes up from below.
  x.fillStyle = "#14112e";
  x.fillRect(0, 0, w, h);
  if (table) {
    let from: CanvasImageSource = table;
    for (const small of [360, 120, 40, 120, 360]) {
      const step = document.createElement("canvas");
      step.width = small;
      step.height = Math.round((small * table.height) / table.width);
      const sx = step.getContext("2d");
      if (!sx) break;
      sx.imageSmoothingQuality = "high";
      sx.drawImage(from, 0, 0, step.width, step.height);
      from = step;
    }
    x.imageSmoothingQuality = "high";
    x.drawImage(from, 0, -120, w, (table.height * w) / table.width);
  }
  const night = x.createLinearGradient(0, 0, 0, h);
  night.addColorStop(0, "rgba(20, 15, 46, 0.4)");
  night.addColorStop(0.3, "rgba(20, 15, 46, 0.24)");
  night.addColorStop(0.5, "rgba(18, 14, 42, 0.92)");
  night.addColorStop(1, "#100d26");
  x.fillStyle = night;
  x.fillRect(0, 0, w, h);

  // Light behind the winner, in rays.
  const my = 344;
  x.save();
  x.translate(cx, my);
  for (let i = 0; i < 18; i++) {
    x.rotate((Math.PI * 2) / 18);
    const ray = x.createLinearGradient(0, 0, 0, -520);
    ray.addColorStop(0, "rgba(255, 209, 102, 0.42)");
    ray.addColorStop(1, "rgba(255, 209, 102, 0)");
    x.fillStyle = ray;
    x.beginPath();
    x.moveTo(-8, 0);
    x.lineTo(-52, -520);
    x.lineTo(52, -520);
    x.lineTo(8, 0);
    x.fill();
  }
  x.restore();
  const team = TEAM_COLORS[kindOf(first)];
  // The winner's medal: its colour in a gold ring, the winner out of it to the elbows.
  const R = 208;
  const disc = x.createRadialGradient(cx, my - 60, 20, cx, my, R);
  disc.addColorStop(0, team);
  disc.addColorStop(1, "#1b1540");
  x.fillStyle = disc;
  x.beginPath();
  x.arc(cx, my, R, 0, Math.PI * 2);
  x.fill();
  x.lineWidth = 14;
  x.strokeStyle = gold;
  x.stroke();
  if (hero) {
    // (the whole hat under the poster's edge, whoever won)
    const size = 610;
    const top = my + R - 8 - size;
    // (and the portrait's own sides, where an elbow leaves it, go soft)
    const soft = document.createElement("canvas");
    soft.width = soft.height = size;
    const sx = soft.getContext("2d");
    if (sx) {
      sx.drawImage(hero, 0, 0, size, size);
      const sides = sx.createLinearGradient(0, 0, size, 0);
      sides.addColorStop(0, "rgba(0, 0, 0, 0)");
      sides.addColorStop(0.09, "#000");
      sides.addColorStop(0.91, "#000");
      sides.addColorStop(1, "rgba(0, 0, 0, 0)");
      sx.globalCompositeOperation = "destination-in";
      sx.fillStyle = sides;
      sx.fillRect(0, 0, size, size);
    }
    x.save();
    // (cut by the ring below, free above it)
    x.beginPath();
    x.rect(0, 0, w, my);
    x.arc(cx, my, R - 7, 0, Math.PI);
    x.clip();
    x.drawImage(sx ? soft : hero, cx - size / 2, top, size, size);
    x.restore();
  }

  // What this is, and the day: in the two corners, clear of the winner's arms.
  x.textBaseline = "alphabetic";
  x.fillStyle = "rgba(255, 255, 255, 0.9)";
  x.font = `700 32px ${text}`;
  x.textAlign = "left";
  x.fillText(t("reportTitle"), 48, 72);
  x.textAlign = "right";
  x.fillText(today(), w - 48, 72);

  // Who won, and with how much. (In the reading font: a name is whatever someone typed, and the
  // display font has only the game's own characters.)
  x.textAlign = "center";
  const say = [t("me"), other("me")].includes(seatName(v, first)) ? t("iWon") : t("winner", { team: seatName(v, first) });
  x.fillStyle = gold;
  x.shadowColor = "rgba(10, 6, 30, 0.8)";
  x.shadowBlur = 24;
  sized(x, say, (px) => `800 ${px}px ${text}`, 112, right - left);
  x.fillText(say, cx, 664);
  x.shadowBlur = 0;
  x.fillStyle = moon;
  x.font = `700 44px ${ui}`;
  x.fillText(money(g.worth[first]), cx, 730);

  // Everyone else, in order.
  x.textAlign = "left";
  const rest = order.filter((seat) => seat !== first);
  const row = rest.length > 4 ? 62 : 72;
  let y = 768;
  rest.forEach((seat, i) => {
    const mid = y + (row - 8) / 2;
    x.fillStyle = "rgba(255, 255, 255, 0.075)";
    box(x, left, y, right - left, row - 8, (row - 8) / 2);
    x.fill();
    x.textBaseline = "middle";
    x.fillStyle = haze;
    x.font = `700 28px ${ui}`;
    x.textAlign = "center";
    x.fillText(String(i + 2), left + 42, mid + 2);
    const r = (row - 18) / 2;
    const fx = left + 96;
    x.fillStyle = TEAM_COLORS[kindOf(seat)];
    x.beginPath();
    x.arc(fx, mid, r, 0, Math.PI * 2);
    x.fill();
    const img = faces[order.indexOf(seat)];
    if (img) {
      // (its first picture of six: at ease)
      const cell = img.height;
      x.save();
      x.beginPath();
      x.arc(fx, mid, r, 0, Math.PI * 2);
      x.clip();
      x.drawImage(img, 0, 0, cell, cell, fx - r, mid - r, r * 2, r * 2);
      x.restore();
    }
    x.textAlign = "right";
    x.fillStyle = moon;
    x.font = `700 32px ${ui}`;
    const worth = money(g.worth[seat]);
    x.fillText(worth, right - 30, mid + 2);
    const worthW = x.measureText(worth).width;
    x.textAlign = "left";
    x.font = `700 34px ${text}`;
    x.fillText(fit(x, seatName(v, seat), right - 60 - worthW - (left + 144)), left + 144, mid + 2);
    y += row;
  });

  // The awards that fit between them and the foot.
  const foot = h - 196;
  y += 14;
  x.textBaseline = "alphabetic";
  for (const a of awards(g.tally)) {
    if (y + 44 > foot - 16) break;
    const kind = t(`award_${a.kind}` as Key);
    x.fillStyle = gold;
    x.font = `800 30px ${text}`;
    x.fillText(kind, left + 8, y + 32);
    const kindW = x.measureText(kind).width;
    x.fillStyle = moon;
    x.font = `500 30px ${text}`;
    const who = a.seats.map((seat) => seatName(v, seat)).join("、");
    x.fillText(fit(x, `${who} · ${awardText(a)}`, right - left - kindW - 36), left + kindW + 28, y + 32);
    y += 48;
  }

  // The foot: a code to scan, what it opens, the game's name.
  const qr = qrcode(0, "M");
  qr.addData(REPORT_LINK);
  qr.make();
  const n = qr.getModuleCount();
  const side = 156;
  x.fillStyle = "#fff";
  box(x, left, foot, side, side, 22);
  x.fill();
  const pad = 13;
  const m = (side - pad * 2) / n;
  x.fillStyle = "#17122f";
  for (let i = 0; i < n; i++)
    for (let j = 0; j < n; j++) if (qr.isDark(i, j)) x.fillRect(left + pad + j * m, foot + pad + i * m, Math.ceil(m * 10) / 10 + 0.4, Math.ceil(m * 10) / 10 + 0.4);
  const tx0 = left + side + 34;
  x.fillStyle = moon;
  sized(x, t("title"), (px) => `800 ${px}px ${big}`, 64, right - tx0);
  x.fillText(t("title"), tx0, foot + 60);
  x.fillStyle = haze;
  x.font = `600 28px ${zh ? display : text}`;
  x.fillText(other("title"), tx0, foot + 98);
  x.fillStyle = gold;
  x.font = `700 28px ${text}`;
  x.fillText(fit(x, t("reportScan"), right - tx0), tx0, foot + 142);
  return c;
}
