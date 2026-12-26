import QRCode from "qrcode";
import type { Lang } from "../i18n";
import { art } from "../lib/art";
import { handOut } from "../lib/handOut";
import { haptic, sfx } from "../lib/sfx";
import type { Mood } from "../online/table/mood";
import { SEAT_COLORS, type Hat } from "../shared/looks";
import { type Ctx, guestPics, inks, load, mix, pen, person } from "./posterKit";
import { drinking, heading, others, performance, picked, played, scan, stories } from "./recapWords";
import { GAME_BY_ID, type GameId } from "./registry";

export { fitName } from "./posterKit";

/** Someone of tonight's: how often they paid, and what they look like. */
export type Score = { name: string; count: number; c?: number; h?: Hat };
type Quote = { zh: string; en: string };

/** What everyone paid with: a drink, the table's own penalty (`true`), a finger for each thing they have done, or being picked by the wheel. */
type Paid = boolean | "stories" | "picked";

/** Everyone by what they paid, the most first, with their place and what it is called. */
export function rankRecap<S extends Score>(scores: readonly S[], custom: Paid) {
  const titles = custom === "stories" ? stories : custom === "picked" ? picked : custom ? performance : drinking;
  const sorted = [...scores].sort((a, b) => b.count - a.count);
  let place = 0;
  return sorted.map((s, i) => {
    // Equal counts keep their seating order and place (1, 1, 3). Zero always gets the safe title.
    if (!i || s.count !== sorted[i - 1].count) place = i + 1;
    const title = s.count === 0 ? titles.zero : titles.podium[place - 1] ?? others;
    return { ...s, place, title };
  });
}

export const recapLink = (slug: string) => `https://changle.ca/g/${slug}?from=poster`;

// As in lib/station.ts, Vancouver keeps UTC-7 year round, even on older phones.
export const recapDate = (now: number) => new Date(now - 7 * 3600_000).toISOString().slice(0, 10);

const W = 1080;
const H = 1440;
/** the steps of the podium by place: how high, how tall whoever is on it, how big its title */
const STEPS = [
  { h: 262, who: 380, says: 58 },
  { h: 192, who: 308, says: 40 },
  { h: 150, who: 284, says: 32 },
];

/** A step of the podium: a glossy block with a lit rim, standing on `floor`. */
function step(ctx: Ctx, x: number, floor: number, w: number, h: number, gel: string, ink: string, front: boolean) {
  const top = floor - h;
  const left = x - w / 2;
  const deep = 42;
  // (the ones at the sides stand back a little, in the shade of the middle one)
  const lit = front ? gel : mix(gel, ink, 0.2);
  const lid = ctx.createLinearGradient(0, top - deep, 0, top);
  lid.addColorStop(0, mix(lit, ink, 0.32));
  lid.addColorStop(1, mix(lit, "#ffffff", 0.45));
  ctx.beginPath();
  ctx.moveTo(left, top + 8);
  ctx.lineTo(left + 28, top - deep);
  ctx.lineTo(left + w - 28, top - deep);
  ctx.lineTo(left + w, top + 8);
  ctx.closePath();
  ctx.fillStyle = lid;
  ctx.strokeStyle = lid;
  ctx.lineJoin = "round";
  ctx.lineWidth = 16;
  ctx.fill();
  ctx.stroke();
  const face = ctx.createLinearGradient(0, top, 0, floor);
  // (its words are the night's colour, so it stays bright all the way down)
  face.addColorStop(0, mix(lit, "#ffffff", 0.24));
  face.addColorStop(0.4, lit);
  face.addColorStop(1, mix(lit, ink, front ? 0.4 : 0.3));
  ctx.save();
  if (front) {
    ctx.shadowColor = ink;
    ctx.shadowBlur = 46;
  }
  ctx.fillStyle = face;
  ctx.beginPath();
  ctx.roundRect(left - 8, top, w + 16, h, [20, 20, 12, 12]);
  ctx.fill();
  ctx.restore();
  // little lamps along the rim, as round the table on the home page
  const n = Math.round(w / 46);
  for (let i = 0; i < n; i++) {
    ctx.save();
    ctx.shadowColor = "#ffffff";
    ctx.shadowBlur = 16;
    ctx.fillStyle = mix(gel, "#ffffff", 0.88);
    ctx.beginPath();
    ctx.arc(left + (w * (i + 0.5)) / n, top + 19, 6.5, 0, 7);
    ctx.fill();
    ctx.restore();
  }
}

/** Two spotlights from the corners of the ceiling, crossing over the middle; soft at the edges, gone before the floor. */
function beams(ctx: Ctx, gel: string, down: number) {
  const k = 1 / 4;
  const air = document.createElement("canvas");
  air.width = W * k;
  air.height = H * k;
  const ac = air.getContext("2d")!;
  // (only the shadows of two cones that stand outside: a blur every browser has)
  const out = 4000;
  ac.shadowColor = gel;
  ac.shadowBlur = 11;
  ac.shadowOffsetX = out * k;
  ac.scale(k, k);
  for (const side of [-1, 1]) {
    const from = W / 2 + side * 480 - out;
    const to = W / 2 - side * 40 - out;
    ac.beginPath();
    ac.moveTo(from - 22, -80);
    ac.lineTo(from + 22, -80);
    ac.lineTo(to + 215, down);
    ac.lineTo(to - 215, down);
    ac.fill();
  }
  ac.shadowColor = "transparent";
  ac.globalCompositeOperation = "destination-in";
  const fade = ac.createLinearGradient(0, 0, 0, down);
  fade.addColorStop(0, "#000000a8");
  fade.addColorStop(0.5, "#00000046");
  fade.addColorStop(0.96, "#00000000");
  ac.fillStyle = fade;
  ac.fillRect(0, 0, W, H);
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  ctx.drawImage(air, 0, 0, W, H);
  ctx.restore();
}

/** Paper in the air, in the crew's colours: the same every time. */
function confetti(ctx: Ctx, colors: string[]) {
  let seed = 7;
  const next = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 46; i++) {
    ctx.save();
    ctx.translate(next() * W, 290 + next() * 540);
    ctx.rotate(next() * 6);
    ctx.globalAlpha = 0.35 + next() * 0.6;
    ctx.fillStyle = colors[i % colors.length];
    ctx.beginPath();
    if (i % 3) ctx.roundRect(-9, -4, 18, 8, 3);
    else ctx.arc(0, 0, 5, 0, 7);
    ctx.fill();
    ctx.restore();
  }
}

/** A toy as large as its place allows, whatever is empty round it in its picture. */
function toyIn(ctx: Ctx, toy: HTMLImageElement, x: number, y: number, w: number, h: number) {
  const n = 80;
  const small = document.createElement("canvas");
  small.width = small.height = n;
  const sc = small.getContext("2d", { willReadFrequently: true })!;
  sc.drawImage(toy, 0, 0, n, n);
  const { data } = sc.getImageData(0, 0, n, n);
  let [l, t, r, b] = [n, n, 0, 0];
  for (let i = 3; i < data.length; i += 4) {
    if (data[i] < 24) continue;
    const px = ((i - 3) / 4) % n;
    const py = Math.floor((i - 3) / 4 / n);
    [l, t, r, b] = [Math.min(l, px), Math.min(t, py), Math.max(r, px + 1), Math.max(b, py + 1)];
  }
  const k = Math.min(w / (r - l), h / (b - t));
  ctx.drawImage(toy, x - ((l + r) / 2) * k, y - ((t + b) / 2) * k, n * k, n * k);
}

/** So many people in a place so high: in how many rows they stand largest, and how large. */
export function crowdRows(n: number, high: number, wide = W - 128) {
  let best = { rows: 1, per: n, size: 0, cell: wide };
  for (let rows = 1; rows <= 3 && rows <= n; rows++) {
    const per = Math.ceil(n / rows);
    const cell = Math.min(230, wide / per);
    const size = Math.min(cell * 1.22, (high / rows - (rows === 1 ? 74 : 44)) / 0.8);
    if (size > best.size) best = { rows, per, size, cell };
  }
  return best;
}

/**
 * 今晚战报: whoever paid the most on the top step of the podium, everyone else in front of it, under the game's
 * own light. Nobody has paid: the game's toy in the middle, and all of them glad. `quote`: the AI's line with the
 * names filled in (grow-C12).
 */
export async function drawRecap(id: GameId, lang: Lang, scores: Score[], custom: Paid, quote?: Quote) {
  const zh = lang === "zh";
  const { name, slug, gel } = GAME_BY_ID[id];
  const { ink, moon, soft, paper, display, body } = inks();
  const everyone = rankRecap(scores.map((s, i) => ({ ...s, c: s.c ?? i % SEAT_COLORS.length })), custom);
  const paid = everyone.filter((p) => p.count > 0);
  const onSteps = paid.slice(0, 3);
  const rest = everyone.slice(onSteps.length);
  const moodOf = (p: (typeof everyone)[number]): Mood => (!paid.length ? "cheer" : p.place === 1 ? (custom ? "cheer" : "dizzy") : "happy");
  const [pic, toy, qr] = await Promise.all([
    guestPics(everyone.map((p) => ({ ...p, mood: moodOf(p) }))),
    load(art("hero", id)),
    QRCode.toCanvas(recapLink(slug), { margin: 3, scale: 6, errorCorrectionLevel: "M", color: { dark: ink, light: paper } }),
    document.fonts.ready,
  ]);

  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;
  ctx.imageSmoothingQuality = "high";
  const { text, fit, box, glow } = pen(ctx, body);
  // (the more people stand in front of it, the higher up the podium)
  const floor = !paid.length ? 960 : !rest.length ? 1110 : rest.length > 6 ? 950 : 1000;

  /* ---------- the room, in the game's light ---------- */
  ctx.fillStyle = ink;
  ctx.fillRect(0, 0, W, H);
  // (a second colour, unlike the game's, so that the dark has some depth)
  const cool = SEAT_COLORS[["#b072ff", "#9d7bff", "#8c86ff", "#d36cff", "#8f7bff", "#e765f0"].includes(gel) ? 3 : 0];
  glow(130, 470, 640, cool, 0.36);
  glow(950, 560, 680, gel, 0.42);
  beams(ctx, gel, floor - 60);
  glow(W / 2, floor + 8, 640, gel, 0.6, 0.22);

  /* ---------- the words over it ---------- */
  const day = recapDate(Date.now()).replaceAll("-", ".");
  const n = everyone.length;
  const other = name[zh ? "en" : "zh"];
  const crew = n ? (zh ? `${n} 个人` : `${n} ${n === 1 ? "player" : "players"}`) : "";
  if (paid.length) {
    text(zh ? "今晚战报" : "Tonight", 64, 142, 96, moon, 600, display, 900);
    const names = `${name[lang]} ${other}`;
    text(names, 66, 204, fit(names, 40, 600), gel, 600);
    text(`${day}　${crew}`, 66, 252, 30, soft, 600, body, 700);
  } else {
    text(played[lang], 66, 98, 40, gel, 900);
    text(name[lang], 64, 206, fit(name[lang], 108, W - 128, display, 900), moon, W - 128, display, 900);
    text([other, day, crew].filter(Boolean).join("　"), 66, 262, 32, soft, W - 128, body, 700);
  }
  if (paid.length) {
    toyIn(ctx, toy, 884, 168, 300, 236);
    confetti(ctx, everyone.map((p) => SEAT_COLORS[p.c]));
    if (quote) {
      // (in two lines where one would be small: cut where it says a comma, or else in the middle)
      const line = quote[lang];
      const cuts = [...line.matchAll(/[，。！？；,.!?;]\s*/g)].map((m) => m.index + m[0].length).filter((i) => i < line.length);
      const cut = cuts.sort((p, q) => Math.abs(p - line.length / 2) - Math.abs(q - line.length / 2))[0] ?? line.length;
      const lines = [line.slice(0, cut).trim(), line.slice(cut).trim()].filter(Boolean);
      const size = Math.min(...lines.map((l) => fit(l, 34, 700)));
      box(66, 284, 8, lines.length * 46, 4, gel);
      lines.forEach((l, i) => text(l, 92, 318 + i * 46, size, moon, 700));
    }
    /* ---------- the podium ---------- */
    const at = (i: number) => W / 2 + (onSteps.length === 2 ? [-168, 168][i] : [0, -322, 322][i]);
    // (the outer ones first: the middle step stands before them)
    for (const i of [2, 1, 0].filter((i) => i < onSteps.length)) {
      const p = onSteps[i];
      const s = STEPS[p.place - 1];
      const x = at(i);
      const top = floor - s.h;
      const w = i ? 290 : 340;
      step(ctx, x, floor, w, s.h, gel, ink, i === 0);
      person(ctx, pic, p, moodOf(p), p.place === 1, x, top - 10, s.who);
      // their name on a plate under their feet, and how often they paid
      const count = `×${p.count}`;
      ctx.font = `900 36px ${display}`;
      const cw = ctx.measureText(count).width;
      ctx.font = `800 36px ${body}`;
      const tw = Math.min(w - 76 - cw, ctx.measureText(p.name).width);
      const pw = tw + cw + 60;
      box(x - pw / 2, top + 38, pw, 58, 29, ink);
      text(p.name, x - pw / 2 + 24, top + 79, 36, moon, tw + 1);
      text(count, x - pw / 2 + 36 + tw, top + 80, 36, gel, cw + 4, display, 900);
      // what that is called, in two lines if it is long and there is room
      const says = p.title[lang];
      const half = [...says.matchAll(/ /g)].map((m) => m.index).sort((q, r) => Math.abs(q - says.length / 2) - Math.abs(r - says.length / 2))[0];
      const lines = half && p.place < 3 && fit(says, s.says, w - 36, display, 900) < s.says * 0.8 ? [says.slice(0, half), says.slice(half + 1)] : [says];
      const size = Math.min(...lines.map((l) => fit(l, lines.length > 1 ? s.says * 0.8 : s.says, w - 36, display, 900)));
      const middle = top + 96 + (s.h - 96) / 2;
      ctx.textAlign = "center";
      lines.forEach((l, k) => text(l, x, middle + size * (0.35 + (k - (lines.length - 1) / 2) * 1.12), size, ink, w, display, 900));
      ctx.textAlign = "left";
    }
  } else {
    glow(W / 2, 620, 420, gel, 0.5);
    toyIn(ctx, toy, W / 2, 640, 620, 520);
  }

  /* ---------- everyone else, in front ---------- */
  if (rest.length) {
    const from = paid.length ? floor + 6 : 900;
    const high = 1236 - from;
    const { rows, per, size, cell } = crowdRows(rest.length, high);
    rest.forEach((p, i) => {
      const row = Math.floor(i / per);
      const inRow = Math.min(per, rest.length - row * per);
      const x = W / 2 + ((i % per) - (inRow - 1) / 2) * cell;
      const label = rows === 1 ? 74 : 44;
      const y = from + ((row + 1) * high) / rows - label;
      glow(x, y, size * 0.42, ink, 0.7, 0.24);
      person(ctx, pic, p, moodOf(p), false, x, y, size);
      ctx.textAlign = "center";
      const count = p.count ? ` ×${p.count}` : "";
      if (rows === 1) {
        text(p.name, x, y + 36, 28, moon, cell - 10);
        if (paid.length) text(p.count ? count.trim() : p.title[lang], x, y + 68, p.count ? 26 : 23, p.count ? gel : soft, cell - 4, p.count ? display : body, p.count ? 900 : 700);
      } else text(p.name + count, x, y + 32, 24, p.count ? moon : soft, cell - 8);
      ctx.textAlign = "left";
    });
  }

  /* ---------- where it was played ---------- */
  const q = 150;
  const foot = H - 40 - q;
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(W - 64 - q, foot, q, q, 22);
  ctx.clip();
  ctx.drawImage(qr, W - 64 - q, foot, q, q);
  ctx.restore();
  const w = text("changle", 64, foot + 80, 66, moon, 600, display, 900);
  text(".", 64 + w, foot + 80, 66, SEAT_COLORS[4], 60, display, 900);
  text(scan[lang], 66, foot + 128, 32, soft, 740, body, 700);

  // (a fifth of what it would be as a PNG: sent sooner from a bar)
  const blob = await new Promise<Blob>((ok, no) => canvas.toBlob((b) => (b ? ok(b) : no(new Error("no picture"))), "image/jpeg", 0.92));
  return new File([blob], `changle-${slug}-${recapDate(Date.now())}.jpg`, { type: "image/jpeg" });
}

export async function shareRecap(id: GameId, lang: Lang, scores: Score[], custom: Paid, quote?: Quote) {
  const onShown = () => {
    haptic([20, 40, 60]);
    if (scores.some((s) => s.count)) sfx.crown();
    sfx.applause(1.4, 0.8);
  };
  return handOut(await drawRecap(id, lang, scores, custom, quote), { lang, title: heading[lang], onShown });
}
