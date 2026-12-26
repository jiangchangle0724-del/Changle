// The two pictures people pass around in the group chat, drawn in the phone when someone asks for
// one, 1080 × 1440. The invitation is the round table from above with the code lying in its middle
// and free places round it: scan it and take a seat. The result is the ticket on the table's amber:
// the date, who is coming, and a code to its page. The words come from the page; the fonts and the
// page's cream are read off its styles, the table is art/scene.ts. Nothing is sent anywhere.
import qrcode from "qrcode-generator";
import type { Activity } from "../engine/activity";
import { dishArt, INKS, PLATE, WOOD } from "./art/dishes";
import { faceArt, svgFile, tableArt, type Sitter } from "./art/scene";
import { initialOf, shortName, toneOf } from "./people";
import { HEAD_R, nameAt, seatPlan, TABLE_R, VIEW } from "./seats";

/** Someone at the table, with their name. */
export type Seated = Sitter & { name: string };
type Common = {
  /** the tool's name, small, at the foot */
  brand: string;
  /** the gathering's name, as typed */
  title: string;
  activity: Activity;
  /** what scanning the code does */
  scan: string;
  /** where the code leads, and the address printed for anyone who would rather type it */
  url: string;
  site: string;
  /** where it is, and whose name for it that is, where they have to be named */
  place?: { name: string; credit?: string };
};
export type Invitation = Common & {
  kind: "invite";
  /** "哪天有空？" */
  ask: string;
  /** which days, and by when */
  days: string;
  guests: Seated[];
};
export type Result = Common & {
  kind: "result";
  /** it is every week: "每周六", on a tag under the dish, as the page's own ticket has it */
  tag?: string;
  /** the day of the month, as large as it goes */
  num: string;
  /** beside it, each on a line: the month, the weekday, the part of the day, the hours */
  side: { text: string; small: boolean }[];
  /** who can make it, in the page's words, and their heads */
  who: string;
  coming: Seated[];
  weather?: string;
};
export type Picture = Invitation | Result;

export const W = 1080;
export const H = 1440;
const PAD = 72;

/** The ticket's card. */
const TICKET = { x: 78, y: 236, w: W - 156, h: 742, r: 72 } as const;

/** The white card a code lies on: its middle and its side. */
export type Card = { x: number; y: number; side: number };
const CORNER = 40;
export const TICKET_CARD: Card = { x: 78 + 150, y: 1190, side: 300 };

/** From the table's middle to the top of the name over whoever sits at the top, and to the foot of the one under whoever sits at the bottom. */
const [ABOVE, BELOW] = [TABLE_R + 25 + HEAD_R + 18, TABLE_R + 25 + HEAD_R + 20];
/** The turntable is wider here than on the page: it holds the code's card. */
const SUSAN = 77;
/** The invitation's table: as large as the words over it leave room for, with the card on its turntable. */
export function tablePlace(wordsEnd: number): { x: number; y: number; scale: number; card: Card } {
  const [top, foot] = [wordsEnd + 34, H - 134];
  const scale = Math.min(2.9, (foot - top) / (ABOVE + BELOW));
  const x = W / 2;
  const y = Math.round((top + foot) / 2 + ((ABOVE - BELOW) / 2) * scale);
  // the card's round corners stay on it
  const side = Math.min(320, 2 * Math.floor((SUSAN * scale - 4 - CORNER) / Math.SQRT2 + CORNER));
  return { x, y, scale, card: { x, y, side } };
}

/**
 * Where a code of this many modules sits on its card: its top left corner and the side of one
 * module. What's left of the card is the quiet white border a scanner needs: three modules or more,
 * on the light turntable or the amber.
 */
export function codePlace({ x, y, side }: Card, modules: number): { left: number; top: number; cell: number } {
  const cell = Math.floor(side / (modules + 6));
  const code = cell * modules;
  return { cell, left: Math.round(x - code / 2), top: Math.round(y - code / 2) };
}

type Ctx = CanvasRenderingContext2D;

function load(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("picture: the drawing didn't load"));
    img.src = src;
  });
}
/** Some of the table's art as a picture, `w` by `h`. */
const drawn = (art: string, w: number, h: number, box: readonly [number, number, number, number]) => load(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgFile(art, w, h, box))}`);

function rounded(ctx: Ctx, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** Chinese, Japanese and Korean text, and the full-width punctuation that goes with it: a line may break between any two. */
const wide = (ch: string) => (ch.codePointAt(0) ?? 0) >= 0x2e80;
/** Punctuation that never starts a line: it stays at the end of the one before. */
const NO_START = "，。、；：！？）」』”’》〉…,.;:!?)]";

/** The text in lines no wider than `max`: Chinese breaks between characters, English between words, a word too long for a line between its letters. */
export function wrap(measure: (text: string) => number, text: string, max: number): string[] {
  // the pieces a line can break between: one wide character, a run of spaces, or a word
  const pieces: string[] = [];
  for (const ch of text.replace(/\s+/g, " ").trim()) {
    const last = pieces[pieces.length - 1];
    if (last !== undefined && !wide(ch) && !wide(last) && (ch === " ") === (last === " ")) pieces[pieces.length - 1] = last + ch;
    else pieces.push(ch);
  }
  const lines: string[] = [];
  let line = "";
  const push = () => {
    if (line.trim()) lines.push(line.trim());
    line = "";
  };
  for (const piece of pieces) {
    if (!line.trim() || measure((line + piece).trimEnd()) <= max || NO_START.includes(piece[0])) {
      line += piece;
      continue;
    }
    push();
    if (piece !== " ") line = piece;
  }
  push();
  // a single word wider than the line: cut it between letters (never before punctuation that can't start one)
  return lines.flatMap((whole) => {
    if (measure(whole) <= max) return [whole];
    const parts: string[] = [];
    let part = "";
    for (const ch of whole) {
      if (part && measure(part + ch) > max && !NO_START.includes(ch)) {
        parts.push(part);
        part = "";
      }
      part += ch;
    }
    return part ? [...parts, part] : parts;
  });
}

type Style = { family: string; weight: number; size: number; min: number; lines: number; max: number };
/**
 * How some words are set: on one line as large as it goes (down to three quarters of its size), or
 * wrapped as large as its lines allow; words too long even at their smallest are cut with an ellipsis.
 */
function fit(ctx: Ctx, text: string, { family, weight, size, min, lines: most, max }: Style): { size: number; lines: string[] } {
  const measure = (words: string) => ctx.measureText(words).width;
  const at = (px: number) => (ctx.font = `${weight} ${px}px ${family}`);
  for (let px = size; px >= Math.max(min, size * 0.75); px -= 2) {
    at(px);
    if (measure(text) <= max) return { size: px, lines: [text] };
  }
  for (let px = size; px >= min; px -= 2) {
    at(px);
    const lines = wrap(measure, text, max);
    if (lines.length <= most) return { size: px, lines };
  }
  at(min);
  const lines = wrap(measure, text, max).slice(0, most);
  const last = [...(lines.pop() ?? "")];
  while (last.length && measure(`${last.join("")}…`) > max) last.pop();
  return { size: min, lines: [...lines, `${last.join("").trimEnd()}…`] };
}
/** Set some words with their first line's middle at `y`; answers where the next block may start. */
function write(ctx: Ctx, text: string, x: number, y: number, color: string, style: Style, leading = 1.22): number {
  const { size, lines } = fit(ctx, text, style);
  ctx.fillStyle = color;
  ctx.font = `${style.weight} ${size}px ${style.family}`;
  lines.forEach((line, i) => ctx.fillText(line, x, y + i * size * leading + size * 0.36));
  return y + (lines.length - 1) * size * leading + size / 2;
}

/** The page's own pin (lucide's MapPin), drawn on 24 by 24. */
/** lucide's repeat, as on the page */
const REPEAT = "m17 2 4 4-4 4 M3 11v-1a4 4 0 0 1 4-4h14 M7 22l-4-4 4-4 M21 13v1a4 4 0 0 1-4 4H3";
const PIN = "M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0Z M15 10a3 3 0 1 1-6 0a3 3 0 0 1 6 0Z";
/** Where it is, on one line in the middle at `y`, no wider than `max`. */
function writePlace(ctx: Ctx, { name, credit }: NonNullable<Common["place"]>, y: number, [ink, soft]: readonly [string, string], family: string, max: number) {
  const [pin, gap] = [40, 10];
  const small = `400 24px ${family}`;
  ctx.font = small;
  const after = credit ? ctx.measureText(credit).width + gap * 1.6 : 0;
  const { size, lines } = fit(ctx, name, { family, weight: 800, size: 38, min: 28, lines: 1, max: max - pin - gap - after });
  ctx.font = `800 ${size}px ${family}`;
  const wide = ctx.measureText(lines[0]).width;
  const left = W / 2 - (pin + gap + wide + after) / 2;
  ctx.save();
  ctx.translate(left, y - pin / 2);
  ctx.scale(pin / 24, pin / 24);
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2.3;
  ctx.lineJoin = "round";
  ctx.stroke(new Path2D(PIN));
  ctx.restore();
  ctx.save();
  ctx.textAlign = "left";
  ctx.fillStyle = ink;
  ctx.fillText(lines[0], left + pin + gap, y + size * 0.36);
  if (credit) {
    ctx.fillStyle = soft;
    ctx.font = small;
    ctx.fillText(credit, left + pin + gap + wide + gap * 1.6, y + size * 0.36);
  }
  ctx.restore();
}

/** The code, dark on its white card, with the gathering's dish in the middle of it. */
async function code(ctx: Ctx, p: Picture, card: Card) {
  const qr = qrcode(0, "Q");
  qr.addData(p.url);
  qr.make();
  const n = qr.getModuleCount();
  const { left, top, cell } = codePlace(card, n);
  const { x, y, side } = card;
  ctx.fillStyle = INKS.paper;
  rounded(ctx, x - side / 2, y - side / 2, side, side, CORNER);
  ctx.fill();
  ctx.fillStyle = INKS.ink;
  for (let row = 0; row < n; row++) for (let col = 0; col < n; col++) if (qr.isDark(row, col)) ctx.fillRect(left + col * cell, top + row * cell, cell, cell);
  const plate = Math.round(n * cell * 0.27);
  ctx.fillStyle = INKS.paper;
  ctx.beginPath();
  ctx.arc(x, y, plate / 2 + 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.drawImage(await drawn(PLATE + dishArt(p.activity), plate * 2, plate * 2, [0, 0, 96, 96]), x - plate / 2, y - plate / 2, plate, plate);
}

export async function drawPicture(p: Picture): Promise<HTMLCanvasElement> {
  // the page's own fonts, and its cream
  const css = getComputedStyle(document.documentElement);
  const family = (name: string) => css.getPropertyValue(name).trim() || "sans-serif";
  const display = family("--font-display");
  const body = family("--font-text");
  const words = JSON.stringify(p);
  // the fonts first, or the first picture comes out in the fallback
  await Promise.all([document.fonts.load(`800 80px ${display}`, words), document.fonts.load(`700 40px ${body}`, words), document.fonts.load(`800 40px ${body}`, words)]).catch(() => undefined);

  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("picture: no canvas");
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  const [ink, soft] = [INKS.ink, "#5d5969"];

  if (p.kind === "invite") {
    const cream = "#fffaf1";
    ctx.fillStyle = cream;
    ctx.fillRect(0, 0, W, H);
    // the words first: the table takes the room they leave
    let at = write(ctx, p.title, W / 2, 112, ink, { family: display, weight: 800, size: 116, min: 56, lines: 2, max: W - PAD * 2 }, 1.12);
    at = write(ctx, p.ask, W / 2, at + 48, ink, { family: body, weight: 800, size: 52, min: 36, lines: 1, max: W - PAD * 2 });
    at = write(ctx, p.days, W / 2, at + 38, soft, { family: body, weight: 600, size: 36, min: 28, lines: 1, max: W - PAD * 2 });
    if (p.place) {
      writePlace(ctx, p.place, at + 40, [ink, soft], body, W - PAD * 2);
      at += 60;
    }
    write(ctx, p.scan, W / 2, H - 92, ink, { family: body, weight: 700, size: 34, min: 26, lines: 1, max: W - PAD * 2 });
    write(ctx, `${p.brand}  ·  ${p.site}`, W / 2, H - 46, soft, { family: body, weight: 600, size: 26, min: 20, lines: 1, max: W - PAD * 2 });
    const { x, y, scale, card } = tablePlace(at);
    const guests = p.guests.slice(0, 40);
    const plan = seatPlan(guests.length);
    // faces over the names; at a table too full for names, the initials instead
    const faces = plan.names ? guests.map((guest, i) => (guest.at === "yes" || guest.at === "maybe" ? faceArt(plan.seats[i], guest.at, plan.scale) : "")).join("") : "";
    const art = tableArt({ sitters: guests, dish: null, page: cream, susan: SUSAN, plus: true }) + faces;
    const [w, h] = [VIEW.w * scale, VIEW.h * scale];
    ctx.drawImage(await drawn(art, Math.round(w), Math.round(h), [-VIEW.w / 2, -VIEW.h / 2, VIEW.w, VIEW.h]), x - w / 2, y - h / 2, w, h);
    guests.forEach((guest, i) => {
      const seat = plan.seats[i];
      const sits = guest.at === "yes" || guest.at === "maybe";
      const [sx, sy] = sits ? [seat.x, seat.y] : [seat.awayX, seat.awayY];
      ctx.fillStyle = sits ? ink : "#857c6d";
      ctx.font = `800 ${Math.round(17 * plan.scale * scale)}px ${body}`;
      if (!(plan.names && sits)) ctx.fillText(initialOf(guest.name), x + sx * scale, y + (sy + 6 * plan.scale) * scale);
      if (!plan.names) return;
      ctx.font = `700 ${Math.round(12.5 * scale)}px ${body}`;
      ctx.fillText(shortName(guest.name), x + sx * scale, y + (sy + nameAt(seat, sits, plan.scale)) * scale);
    });
    await code(ctx, p, card);
    return canvas;
  }

  // ---------- the ticket ----------
  // under the date the forecast and where it is, whichever of them there are: the ticket grows with them
  const notes = (p.weather ? 1 : 0) + (p.place ? 1 : 0);
  const TALL = TICKET.h + notes * 36 + (p.tag ? 54 : 0);
  const card = { ...TICKET_CARD, y: TICKET_CARD.y + notes * 25 + (p.tag ? 34 : 0) };
  ctx.fillStyle = WOOD.top;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = WOOD.edge;
  ctx.beginPath();
  ctx.arc(W / 2, -330, 900, 0, Math.PI * 2);
  ctx.fill();
  const cut = TICKET.y + TALL - 176;
  ctx.save();
  ctx.shadowColor = "rgba(122, 74, 0, 0.3)";
  ctx.shadowBlur = 70;
  ctx.shadowOffsetY = 34;
  ctx.fillStyle = INKS.paper;
  rounded(ctx, TICKET.x, TICKET.y, TICKET.w, TALL, TICKET.r);
  ctx.fill();
  ctx.restore();
  // the ticket's stub: two bites out of its sides, and the line to tear along
  ctx.fillStyle = WOOD.top;
  for (const x of [TICKET.x, TICKET.x + TICKET.w]) {
    ctx.beginPath();
    ctx.arc(x, cut, 30, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = "#e4dccd";
  ctx.lineWidth = 5;
  ctx.setLineDash([14, 12]);
  ctx.beginPath();
  ctx.moveTo(TICKET.x + 56, cut);
  ctx.lineTo(TICKET.x + TICKET.w - 56, cut);
  ctx.stroke();
  ctx.setLineDash([]);
  // the plate over its top edge
  const plate = 300;
  ctx.save();
  ctx.shadowColor = "rgba(122, 74, 0, 0.32)";
  ctx.shadowBlur = 34;
  ctx.shadowOffsetY = 18;
  ctx.drawImage(await drawn(PLATE + dishArt(p.activity), plate, plate, [0, 0, 96, 96]), W / 2 - plate / 2, TICKET.y - 172, plate, plate);
  ctx.restore();

  let top = TICKET.y + 178;
  if (p.tag) {
    ctx.font = `800 36px ${body}`;
    const words = ctx.measureText(p.tag).width;
    const wide = words + 48 + 56;
    ctx.fillStyle = ink;
    rounded(ctx, W / 2 - wide / 2, top - 38, wide, 58, 29);
    ctx.fill();
    ctx.save();
    ctx.translate(W / 2 - wide / 2 + 28, top - 27);
    ctx.scale(1.5, 1.5);
    ctx.strokeStyle = WOOD.top;
    ctx.lineWidth = 2.8;
    ctx.lineCap = ctx.lineJoin = "round";
    ctx.stroke(new Path2D(REPEAT));
    ctx.restore();
    ctx.fillStyle = WOOD.top;
    ctx.fillText(p.tag, W / 2 + 24, top + 4);
    top += 78;
  }
  const under = write(ctx, p.title, W / 2, top, ink, { family: display, weight: 800, size: 64, min: 38, lines: 1, max: TICKET.w - 120 });
  // the date: the number as large as the lines beside it are tall, the two together in the middle
  const lines = p.side.map((line) => ({ ...line, size: line.small ? 44 : 78 }));
  const tall = lines.reduce((sum, line) => sum + line.size * 1.2, 0);
  const [over, below] = [under + 24, notes ? cut - 22 - notes * 54 : cut - 16];
  const middle = (over + below) / 2;
  const numSize = 300;
  ctx.font = `800 ${numSize}px ${display}`;
  const numWide = ctx.measureText(p.num).width;
  const sideWide = Math.max(...lines.map((line) => ((ctx.font = `${line.small ? 700 : 800} ${line.size}px ${line.small ? body : display}`), ctx.measureText(line.text).width)));
  const shrink = Math.min(1, (TICKET.w - 130) / (numWide + 46 + sideWide), (below - over) / tall);
  let left = W / 2 - ((numWide + 46 + sideWide) * shrink) / 2;
  ctx.textAlign = "left";
  ctx.fillStyle = ink;
  ctx.font = `800 ${numSize * shrink}px ${display}`;
  ctx.fillText(p.num, left, middle + numSize * shrink * 0.36);
  left += (numWide + 46) * shrink;
  let y = middle - (tall * shrink) / 2;
  for (const line of lines) {
    ctx.fillStyle = line.small ? soft : ink;
    ctx.font = `${line.small ? 700 : 800} ${line.size * shrink}px ${line.small ? body : display}`;
    ctx.fillText(line.text, left, y + line.size * shrink * 0.95);
    y += line.size * shrink * 1.2;
  }
  ctx.textAlign = "center";
  if (p.place) writePlace(ctx, p.place, cut - 54, [ink, soft], body, TICKET.w - 100);
  if (p.weather) write(ctx, p.weather, W / 2, cut - (p.place ? 108 : 52), soft, { family: body, weight: 600, size: 34, min: 24, lines: 1, max: TICKET.w - 100 });

  // who's coming: their heads, a few of them, and the count
  const heads = p.coming.length > 7 ? p.coming.slice(0, 6) : p.coming;
  const [r, step] = [42, 64];
  const row = cut + 88;
  const more = p.coming.length - heads.length;
  const count = heads.length + (more > 0 ? 1 : 0);
  const from = TICKET.x + 60 + r;
  for (let i = count - 1; i >= 0; i--) {
    const guest = heads[i];
    ctx.beginPath();
    ctx.arc(from + i * step, row, r, 0, Math.PI * 2);
    ctx.fillStyle = guest ? toneOf(guest.tone).head : "#f0e9dc";
    ctx.fill();
    ctx.lineWidth = 6;
    ctx.strokeStyle = INKS.paper;
    ctx.stroke();
    ctx.fillStyle = ink;
    ctx.font = `800 34px ${body}`;
    ctx.fillText(guest ? initialOf(guest.name) : `+${more}`, from + i * step, row + 12);
  }
  ctx.textAlign = "right";
  const room = TICKET.w - 120 - (count > 0 ? r * 2 + (count - 1) * step + 28 : 0);
  const who = { family: body, weight: 800, size: 38, min: 24, lines: 2, max: room };
  const set = fit(ctx, p.who, who);
  write(ctx, p.who, TICKET.x + TICKET.w - 60, row - ((set.lines.length - 1) * set.size * 1.25) / 2, ink, who, 1.25);

  await code(ctx, p, card);
  ctx.textAlign = "left";
  const beside = card.x + card.side / 2 + 44;
  const style = { family: body, weight: 800, size: 44, min: 30, lines: 3, max: W - PAD - beside };
  const end = write(ctx, p.scan, beside, card.y - 56, ink, style, 1.28);
  write(ctx, p.site, beside, end + 40, ink, { family: body, weight: 600, size: 28, min: 20, lines: 1, max: W - PAD - beside });
  write(ctx, p.brand, beside, end + 84, ink, { family: body, weight: 600, size: 28, min: 20, lines: 1, max: W - PAD - beside });
  return canvas;
}
