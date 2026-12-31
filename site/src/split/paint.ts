/**
 * Draws the four pictures 两清 sends to a group chat, each on a canvas 1080 pixels wide: 邀请图 (a
 * ticket to the ledger: ticket.ts), 结清图 (who pays whom: picture.ts), 两清图 (the ledger squared:
 * moment.ts) and 回顾图 (its story: review.ts). Those say what is on each; how it looks is here, in the page's own night, its own type and its people's
 * colours, read from the design tokens (src/styles/tokens.css) where the picture is made. Sizes are
 * the page's, three times over: a phone's screen is about 360 wide, a chat app shows the picture
 * about that wide, and the words on it read at the size they do in 两清.
 *
 * They are one family (2026-12-21): the ledger's little world stands on each, large, and the night
 * takes its light; money goes from face to face as it does on 结清; and each ends in a code, which
 * opens 两清, and on the ticket the ledger. They are what people who have never opened it see first.
 *
 * Checked in a browser (scripts/split_check.ts): each picture is saved beside the screens it is shown on.
 */
import { CATEGORY_GEL, type Category } from "./categories";
import { qrPath } from "./invite";
import type { Moment } from "./moment";
import { POSTER_URL, type Picture, type PictureFace, type PictureGroup, type PictureRow } from "./picture";
import type { ReviewPicture, Told } from "./review";
import type { TicketPicture } from "./ticket";
import { W } from "./words";
import { large } from "./worldart";
import type { World } from "./worlds";

/** The page's colours and type, as the pictures take them. */
const TOKENS = {
  bg: "--color-bg",
  text: "--color-text",
  text2: "--color-text-2",
  text3: "--color-text-3",
  line: "--color-line-soft",
  surface: "--color-surface",
  raised: "--color-raised",
  amber: "--type-tool",
  success: "--color-success",
  // (the 两清 seal's red ink, as on the page)
  ink: "--gel-coral",
  paper: "--color-paper",
  initial: "--color-on-accent",
  display: "--font-display",
  body: "--font-text",
};

/** The ledger's palette, in .split-face.is-tone-* order. */
export const FACE_GELS = ["violet", "mint", "amber", "cyan", "pink", "lime", "coral", "periwinkle", "aqua", "tangerine", "orchid", "blue", "lemon", "jade", "rose"];
export type Look = Record<keyof typeof TOKENS, string> & { faces: string[]; kinds: Record<Category, string>; /** the light of the ledger's world */ world: string };

/** The page's look, from its tokens, in a world's light. */
export function lookOf(world: World): Look {
  // (its light is its class's, in split.css)
  const lit = document.createElement("i");
  lit.className = `is-world-${world}`;
  lit.hidden = true;
  document.body.append(lit);
  const style = getComputedStyle(lit);
  const read = (token: string) => style.getPropertyValue(token).trim();
  const values = Object.fromEntries(Object.entries(TOKENS).map(([k, token]) => [k, read(token)])) as Record<keyof typeof TOKENS, string>;
  const kinds = Object.fromEntries(Object.entries(CATEGORY_GEL).map(([kind, gel]) => [kind, read(gel.replace("is-", "--gel-")) || values.text3])) as Record<Category, string>;
  const look = { ...values, faces: FACE_GELS.map((gel) => read(`--gel-${gel}`)), kinds, world: read("--world") || values.amber };
  lit.remove();
  return look;
}

type Ctx = CanvasRenderingContext2D;

/** The pictures' width; everything else is the page's size times U. */
export const WIDTH = 1080;
const U = 3;
const PAD = 24 * U;
const INNER = WIDTH - 2 * PAD;

const font = (weight: number, size: number, family: string) => `${weight} ${size * U}px ${family}`;

/** Wait (a little) for the page's fonts in the weights the pictures use: a canvas draws in whatever has loaded. */
async function fontsFor(look: Look, words: string) {
  const faces = [700, 800].map((w) => font(w, 20, look.display)).concat([400, 500, 600, 700, 800].map((w) => font(w, 14, look.body)));
  const loading = Promise.all(faces.map((f) => document.fonts.load(f, `${W.name.zh} ${W.name.en} $0. ${words}`).catch(() => []))).then(() => document.fonts.ready);
  await Promise.race([loading, new Promise((done) => setTimeout(done, 3000))]);
}

/** A world's picture; none when it doesn't come in time (no signal), and what is sent is made without it. */
function worldPicture(world: World): Promise<HTMLImageElement | null> {
  const img = new Image();
  img.src = large(world);
  const here = img.decode().then(
    () => img,
    () => null,
  );
  return Promise.race([here, new Promise<null>((done) => setTimeout(() => done(null), 4000))]);
}

function canvasOf(height: number): [HTMLCanvasElement, Ctx] {
  const canvas = document.createElement("canvas");
  canvas.width = WIDTH;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("no canvas");
  ctx.textBaseline = "middle";
  return [canvas, ctx];
}

// ---------- words ----------

function write(ctx: Ctx, text: string, x: number, y: number, colour: string, align: CanvasTextAlign = "left") {
  ctx.fillStyle = colour;
  ctx.textAlign = align;
  ctx.fillText(text, x, y);
}

/** Text cut to fit a width, ending in … when it had to be cut. */
function fit(ctx: Ctx, text: string, width: number): string {
  if (ctx.measureText(text).width <= width) return text;
  let cut = [...text];
  while (cut.length > 1 && ctx.measureText(`${cut.join("").trimEnd()}…`).width > width) cut = cut.slice(0, -1);
  return `${cut.join("").trimEnd()}…`;
}

/** Han characters and Chinese punctuation, where Chinese text can break between any two of them. */
const HAN = String.raw`\p{Script=Han}\u3000-\u303f\uff00-\uffef`;
/** Pieces of text to lay out: 两清 whole, any other Han character or mark alone, a Latin word, a space. */
const PIECES = new RegExp(`${W.name.zh}|[${HAN}]|[^\\s${HAN}]+|\\s+`, "gu");
/** What never starts a line: a comma, a full stop and the like, which stay at the end of the line before. */
const CLOSING = /^[\u3001\u3002\uff0c\uff1b\uff1a\uff1f\uff01\uff09\u300d\u300f\u300b\u3009\u3011\u2026,.;:?!)]$/u;

/** What never ends one: an opening bracket or quotation mark, which goes with what it opens. */
const OPENING = /[\uff08\u300c\u300e\u300a\u3008\u3010([]$/u;

/** Text in lines of a width: Chinese breaks between any two characters (not inside 两清, not before a comma or full stop, not after an opening bracket), Latin at spaces. */
function broken(ctx: Ctx, text: string, width: number): string[] {
  const lines: string[] = [];
  let line = "";
  for (const part of text.match(PIECES) ?? []) {
    if (!line.trim() || CLOSING.test(part) || ctx.measureText(line + part).width <= width) {
      line = line.trim() ? line + part : part.trimStart();
      continue;
    }
    const opened = OPENING.exec(line.trimEnd())?.[0] ?? "";
    lines.push(line.trimEnd().slice(0, opened ? -1 : undefined));
    line = opened + part.trimStart();
  }
  if (line.trim()) lines.push(line.trimEnd());
  return lines;
}

/** Past `most` lines, the last ends in …. */
function wrap(ctx: Ctx, text: string, width: number, most: number): string[] {
  const lines = broken(ctx, text, width);
  const kept = lines.slice(0, most).map((l) => fit(ctx, l, width + (CLOSING.test(l.slice(-1)) ? ctx.measureText(l.slice(-1)).width : 0)));
  if (lines.length > most) kept[most - 1] = fit(ctx, `${kept[most - 1]}…`, width);
  return kept;
}

/** Words as large as they go, whole, in a width and so many lines; at the smallest size, cut. Sets the font. */
function set(ctx: Ctx, text: string, weight: number, family: string, from: number, to: number, width: number, most = 1): { size: number; lines: string[] } {
  for (let size = from; ; size--) {
    ctx.font = font(weight, size, family);
    const lines = most > 1 ? broken(ctx, text, width) : [text];
    if (lines.length <= most && lines.every((l) => ctx.measureText(l).width <= width)) return { size, lines };
    if (size <= to) return { size, lines: wrap(ctx, text, width, most) };
  }
}

/** The same words on as many lines, evenly long, and apart at a space where they can be: never a word or two left over on the last. */
function balanced(ctx: Ctx, text: string, lines: string[], width: number): string[] {
  if (lines.length < 2 || lines.at(-1)?.endsWith("…")) return lines;
  const long = (l: string) => ctx.measureText(l).width;
  if (lines.length === 2) {
    const apart = [...text.matchAll(/\s+/g)].map((m) => [text.slice(0, m.index), text.slice(m.index + m[0].length)]).filter((two) => two.every((l) => l && long(l) <= width));
    const even = apart.sort((a, b) => Math.max(...a.map(long)) - Math.max(...b.map(long)))[0];
    if (even && Math.min(...even.map(long)) > width * 0.3) return even;
  }
  let best = lines;
  for (let narrow = width * 0.97; narrow > width * 0.4; narrow -= width * 0.03) {
    const tried = broken(ctx, text, narrow);
    if (tried.length > lines.length) break;
    best = tried;
  }
  return best;
}

/** The ledger's name, as large as it goes whole: on so many lines, or, smaller, on one more. Cut only past that. */
function named(ctx: Ctx, look: Look, name: string, from: number, width: number, most: number): { size: number; lines: string[] } {
  const large = set(ctx, name, 800, look.display, from, 20, width, most);
  const it = large.lines.at(-1)?.endsWith("…") && !name.endsWith("…") ? set(ctx, name, 800, look.display, 19, 15, width, most + 1) : large;
  return { ...it, lines: balanced(ctx, name, it.lines, width) };
}

// ---------- what they are all made of ----------

/** The page's night, in the light of the ledger's world from where that stands. */
function night(ctx: Ctx, look: Look, x: number, y: number, r: number) {
  const { width, height } = ctx.canvas;
  ctx.fillStyle = look.bg;
  ctx.fillRect(0, 0, width, height);
  const glow = (gx: number, gy: number, gr: number, strength: number) => {
    const light = ctx.createRadialGradient(gx, gy, 0, gx, gy, gr);
    // (falling off as light does: most of it gone half way out)
    for (const [at, part] of [[0, 1], [0.25, 0.72], [0.5, 0.34], [0.75, 0.09], [1, 0]]) light.addColorStop(at, `${look.world}${Math.round(strength * part * 255).toString(16).padStart(2, "0")}`);
    ctx.fillStyle = light;
    ctx.fillRect(0, 0, width, height);
  };
  glow(x, y, r, 0.3);
  glow(0, height, WIDTH * 0.8, 0.09);
}

/** A panel's outline: every corner round. (roundRect is newer than some phones people keep.) */
function rounded(ctx: Ctx, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function panel(ctx: Ctx, look: Look, x: number, y: number, w: number, h: number) {
  rounded(ctx, x, y, w, h, 16 * U);
  ctx.globalAlpha = 0.86;
  ctx.fillStyle = look.surface;
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.strokeStyle = look.line;
  ctx.lineWidth = 2;
  ctx.stroke();
}

/** One of the ledger's faces, by its middle; of two who are one (代付), a coin with a half for each. */
function face(ctx: Ctx, look: Look, who: Pick<PictureFace, "mark" | "tone" | "with">, x: number, y: number, r: number) {
  if (who.with) {
    const half = (from: number, colour: string) => {
      ctx.fillStyle = colour;
      ctx.beginPath();
      ctx.arc(x, y, r, from, from + Math.PI);
      ctx.fill();
    };
    half(Math.PI / 2, look.faces[who.tone]);
    half(-Math.PI / 2, who.with.tone === undefined ? look.raised : look.faces[who.with.tone]);
    ctx.fillStyle = look.surface;
    ctx.fillRect(x - r * 0.04, y - r, r * 0.08, 2 * r);
    ctx.font = `800 ${Math.round(r * 0.6)}px ${look.body}`;
    write(ctx, who.mark, x - r * 0.48, y + r * 0.03, look.initial, "center");
    write(ctx, who.with.mark, x + r * 0.48, y + r * 0.03, who.with.tone === undefined ? look.text : look.initial, "center");
    return;
  }
  ctx.fillStyle = look.faces[who.tone];
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.font = `800 ${Math.round(r * 0.86)}px ${look.body}`;
  write(ctx, who.mark, x, y + r * 0.04, look.initial, "center");
}

function check(ctx: Ctx, x: number, y: number, h: number, colour: string) {
  ctx.strokeStyle = colour;
  ctx.lineWidth = h * 0.2;
  ctx.lineCap = ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(x - 0.42 * h, y + 0.02 * h);
  ctx.lineTo(x - 0.1 * h, y + 0.34 * h);
  ctx.lineTo(x + 0.45 * h, y - 0.32 * h);
  ctx.stroke();
}

/** Numbers that look thrown and are always the same for the same ledger. */
function dice(seed: number) {
  let at = seed || 1;
  return () => (at = (at * 1664525 + 1013904223) >>> 0) / 2 ** 32;
}

/**
 * The 两清 seal, pressed down by hand: a little askew, the ink uneven the way a seal leaves it (the
 * grain from the ledger's id, so a ledger's seal is always the same), what is under it dimmed so it reads.
 */
function seal(ctx: Ctx, look: Look, x: number, y: number, R: number, grain: number) {
  const pressed = document.createElement("canvas");
  pressed.width = pressed.height = Math.ceil(2 * R + 8 * U);
  const s = pressed.getContext("2d");
  if (!s) return;
  const c = pressed.width / 2;
  s.strokeStyle = s.fillStyle = look.ink;
  s.lineWidth = R * 0.062;
  s.beginPath();
  s.arc(c, c, R - s.lineWidth / 2, 0, Math.PI * 2);
  s.stroke();
  s.lineWidth = R * 0.018;
  s.beginPath();
  s.arc(c, c, R * 0.87, 0, Math.PI * 2);
  s.stroke();
  s.textAlign = "center";
  s.textBaseline = "middle";
  // (两清 as big as the inner ring takes, whatever face the phone draws Chinese in)
  let size = R * 0.8;
  s.font = `800 ${size}px ${look.display}`;
  while (size > R * 0.3 && s.measureText(W.name.zh).width > 1.4 * R) s.font = `800 ${(size *= 0.97)}px ${look.display}`;
  s.fillText(W.name.zh, c, c - R * 0.11);
  s.font = `700 ${R * 0.19}px ${look.display}`;
  s.fillText(W.name.en, c, c + R * 0.51);
  // (specks the ink didn't reach, more of them toward the edge)
  const next = dice(grain);
  s.globalCompositeOperation = "destination-out";
  for (let i = 0; i < 420; i++) {
    const a = next() * Math.PI * 2;
    const r = Math.sqrt(next()) * R;
    s.globalAlpha = 0.12 + next() * 0.5 * (r / R) ** 2;
    s.beginPath();
    s.arc(c + Math.cos(a) * r, c + Math.sin(a) * r, (0.003 + next() * 0.0085) * R, 0, Math.PI * 2);
    s.fill();
  }
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate((-9 * Math.PI) / 180);
  ctx.globalAlpha = 0.66;
  ctx.fillStyle = look.bg;
  ctx.beginPath();
  ctx.arc(0, 0, R * 0.99, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 0.96;
  ctx.drawImage(pressed, -c, -c);
  ctx.restore();
}

/** Where a world's turntable is, down the picture of it. (Round it the picture is clear: it may go a little past the edge.) */
const DISC = 0.62;
const OVER = 7 * U;

type Top = { mark: string; name: string; lines: { text: string; colour: string; weight: number }[]; square: boolean; grain: number };

/**
 * The top of a picture: what it is and the ledger's name on the left, with a line or two under it, the
 * ledger's world on the right, `stand` large. Returns where it ends; drawn only when `draw`.
 */
function top(ctx: Ctx, look: Look, t: Top, world: HTMLImageElement | null, stand: number, draw: boolean): number {
  const width = INNER - (stand - OVER) * 0.81;
  const at = 8 * U;
  if (draw && world) ctx.drawImage(world, WIDTH - stand + OVER, at, stand, stand);
  if (draw && t.square) seal(ctx, look, WIDTH - PAD - stand * 0.14, at + stand * 0.8, stand * 0.18, t.grain);
  ctx.font = font(700, 13, look.display);
  if (draw) write(ctx, t.mark, PAD, PAD + 8 * U, look.amber);
  // (as many lines under it as leave room for a large one)
  const name = named(ctx, look, t.name, t.lines.length > 1 ? 26 : 30, width, 2);
  // (on one line a little smaller, rather than on two with a word left over)
  const under = t.lines.map((l) => {
    const one = set(ctx, l.text, l.weight, look.body, 15, 13, width);
    if (one.lines[0] === l.text) return { ...l, size: one.size, rows: one.lines };
    ctx.font = font(l.weight, 15, look.body);
    return { ...l, size: 15, rows: wrap(ctx, l.text, width, 3) };
  });
  const NAME = name.size * U * 1.2;
  const LINE = 15 * U * 1.42;
  const tall = name.lines.length * NAME + under.reduce((sum, l) => sum + 7 * U + l.rows.length * LINE, 0);
  // (level with the world, as on the ledger's own page; never up into the mark)
  let y = Math.max(PAD + 23 * U, at + stand * DISC - tall / 2);
  ctx.font = font(800, name.size, look.display);
  for (const line of name.lines) {
    if (draw) write(ctx, line, PAD, y + NAME / 2, look.text);
    y += NAME;
  }
  for (const l of under) {
    y += 7 * U;
    ctx.font = font(l.weight, l.size, look.body);
    for (const row of l.rows) {
      if (draw) write(ctx, row, PAD, y + LINE / 2, l.colour);
      y += LINE;
    }
  }
  return Math.max(y + 12 * U, at + stand + 2 * U);
}

const CODE = 72 * U;

/** A code to scan, on its own paper: four modules of it on every side, and whole pixels, so it stays crisp when a chat resizes it. How large it came out; 0 when it can't be drawn. */
function code(ctx: Ctx, look: Look, text: string, x: number, y: number, size: number): number {
  const qr = qrPath(text);
  if (!qr || typeof Path2D === "undefined") return 0;
  const unit = Math.round(size / (qr.size + 8));
  const side = (qr.size + 8) * unit;
  rounded(ctx, x, y, side, side, 5 * U);
  ctx.fillStyle = look.paper;
  ctx.fill();
  ctx.save();
  ctx.translate(x + 4 * unit, y + 4 * unit);
  ctx.scale(unit, unit);
  ctx.fillStyle = look.bg;
  ctx.fill(new Path2D(qr.d));
  ctx.restore();
  return side;
}

/** The end of a picture: the code that opens 两清, and what scanning it is for. */
function foot(ctx: Ctx, look: Look, scan: string, site: string, y: number, size = CODE) {
  const drawn = code(ctx, look, POSTER_URL, PAD, y, size);
  const side = drawn || size;
  const x = PAD + (drawn ? drawn + 16 * U : 0);
  const said = set(ctx, scan, 700, look.body, 17, 11, WIDTH - PAD - x);
  write(ctx, said.lines[0], x, y + side / 2 - 12 * U, look.text);
  ctx.font = font(700, 13, look.display);
  write(ctx, site, x, y + side / 2 + 13 * U, look.amber);
}

// ---------- 结清图 ----------

const ROW = { tall: 82 * U, gap: 8 * U, r: 19 * U, inset: 16 * U };
/** How large its world stands. */
const PLAN_STAND = 186 * U;
/** How wide a name under its face can be, and how much taller a transfer is with a line of its own for what is said of it. */
const NAME = 100 * U;
const SAID = 19 * U;

/** Is what is said of a transfer (含小林的 $30.00) too long for the place between its two names? Then it has a line of its own under them. */
function under(ctx: Ctx, look: Look, row: PictureRow): boolean {
  ctx.font = font(700, 14, look.body);
  const name = Math.max(...[row.from, row.to].map((who) => Math.min(NAME, ctx.measureText(who.name).width)));
  ctx.font = font(600, 13, look.body);
  return ctx.measureText(row.status).width / 2 > INNER / 2 - ROW.inset - name - 10 * U;
}

/**
 * A transfer, as 结清's own picture has it: from one face to the other, the amount on its way between
 * them. A name has its own side, cut only when it is longer than that; the amount is never cut. A paid
 * one is `quiet` beside those still to make.
 */
function flow(ctx: Ctx, look: Look, row: PictureRow, y: number, quiet: boolean) {
  const apart = under(ctx, look, row);
  panel(ctx, look, PAD, y, INNER, ROW.tall + (apart ? SAID : 0));
  const at = y + 31 * U;
  const from = PAD + ROW.inset + ROW.r;
  const to = WIDTH - PAD - ROW.inset - ROW.r;
  const [payer, payee] = [look.faces[row.from.tone], look.faces[row.to.tone]];
  const start = from + ROW.r + 7 * U;
  const end = to - ROW.r - 7 * U;
  ctx.globalAlpha = quiet ? 0.4 : 1;
  const way = ctx.createLinearGradient(start, 0, end, 0);
  way.addColorStop(0, payer);
  way.addColorStop(1, payee);
  ctx.strokeStyle = way;
  ctx.lineWidth = 2.5 * U;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(start, at);
  ctx.lineTo(end - 9 * U, at);
  ctx.stroke();
  ctx.fillStyle = payee;
  ctx.beginPath();
  ctx.moveTo(end, at);
  ctx.lineTo(end - 12 * U, at - 7 * U);
  ctx.lineTo(end - 12 * U, at + 7 * U);
  ctx.fill();
  // the amount, on the line, as large as fits between the two
  const amount = set(ctx, row.amount, 800, look.display, 18, 10, end - start - 26 * U - 2 * 14 * U);
  const wide = ctx.measureText(amount.lines[0]).width + 2 * 14 * U;
  const mid = (start + end - 8 * U) / 2;
  ctx.globalAlpha = 1;
  rounded(ctx, mid - wide / 2, at - 17 * U, wide, 34 * U, 17 * U);
  ctx.fillStyle = look.raised;
  ctx.fill();
  ctx.globalAlpha = quiet ? 0.4 : 1;
  ctx.strokeStyle = payer;
  ctx.lineWidth = 1.5 * U;
  ctx.stroke();
  ctx.globalAlpha = quiet ? 0.66 : 1;
  write(ctx, amount.lines[0], mid, at + U, look.text, "center");
  face(ctx, look, row.from, from, at, ROW.r);
  face(ctx, look, row.to, to, at, ROW.r);
  // each name under its face, and between them whether it is paid
  const names = y + ROW.tall - 17 * U;
  ctx.font = font(700, 14, look.body);
  write(ctx, fit(ctx, row.from.name, NAME), PAD + ROW.inset, names, look.text);
  write(ctx, fit(ctx, row.to.name, NAME), WIDTH - PAD - ROW.inset, names, look.text, "right");
  ctx.globalAlpha = 1;
  ctx.font = font(600, 13, look.body);
  const said = names + (apart ? SAID : 0);
  if (row.paid && !row.moved) {
    const wide = ctx.measureText(row.status).width;
    check(ctx, mid - wide / 2 - 5 * U, said, 11 * U, look.success);
    write(ctx, row.status, mid + 6 * U, said, look.success, "center");
  } else write(ctx, fit(ctx, row.status, INNER - 2 * ROW.inset), mid, said, look.text2, "center");
}

/**
 * A table of many: a row each was more than two screens for fourteen people (Steve's Christmas,
 * 2026-12-25), and nobody scrolls a chat's picture that far to find their own name. Past `FEW`
 * transfers they stand by who is paid, that one at the top of a panel and everyone who pays them under
 * it, each a face, a name and an amount, three side by side: the same fourteen on one screen. Those
 * that go with no others have a line each; and all of them do where that is shorter, when nearly
 * everybody is owed something.
 */
const FEW = 5;
/** How large its world stands then. */
const MANY_STAND = 138 * U;
const CELL = { inset: 13 * U, r: 14 * U, gap: 7 * U, apart: 7 * U, head: 48 * U, name: 17 * U, amount: 19 * U, note: 16 * U, below: 11 * U };

const other = (g: PictureGroup, row: PictureRow) => (g.pays ? row.to : row.from);
/** What is said of a transfer under its amount: the interest in it, or that it went to the next ledger. (Paid is a check on the face.) */
const noted = (row: PictureRow) => (row.late || row.moved || row.changed ? row.status : "");
/** How wide a place is with so many side by side (`span`: someone who takes two), and how much of that is for words. */
const wideOf = (across: number, span = 1) => ((INNER - 2 * CELL.inset - (across - 1) * CELL.apart) / across) * span + (span - 1) * CELL.apart;
const wordsOf = (across: number, span = 1) => wideOf(across, span) - 2 * CELL.r - CELL.gap;

type Seat = { row: PictureRow; at: number; span: number };

/**
 * A group's people, so many side by side: someone whose name or amount is longer than a place has two,
 * and whoever comes next and fits fills the line. (One long name among fourteen is no reason for two
 * side by side everywhere.)
 */
function seated(ctx: Ctx, look: Look, g: PictureGroup, across: number): Seat[][] {
  const whole = (text: string, weight: number, size: number) => {
    ctx.font = font(weight, size, look.body);
    return ctx.measureText(text).width <= wordsOf(across);
  };
  const lines: { seats: Seat[]; taken: number }[] = [];
  for (const row of g.rows) {
    const span = whole(other(g, row).name, 700, 13) && whole(row.amount, 800, 14) && whole(noted(row), 600, 11) ? 1 : 2;
    let line = lines.find((l) => l.taken + span <= across);
    if (!line) lines.push((line = { seats: [], taken: 0 }));
    line.seats.push({ row, at: line.taken, span });
    line.taken += span;
  }
  return lines.map((l) => l.seats);
}
const tallOf = (line: Seat[]) => CELL.name + CELL.amount + (line.some(({ row }) => noted(row)) ? CELL.note : 0);

/** Three side by side where that is shorter, otherwise two; and the one size all the amounts are written in. */
function sideBySide(ctx: Ctx, look: Look, p: Picture): { across: number; size: number } {
  const lines = (across: number) => p.groups.flatMap((g) => seated(ctx, look, g, across));
  const tall = (across: number) => lines(across).reduce((sum, line) => sum + tallOf(line) + CELL.below, 0);
  const across = tall(3) < tall(2) ? 3 : 2;
  const seats = lines(across).flat();
  let size = across === 3 ? 15 : 16;
  const fits = () => {
    ctx.font = font(800, size, look.body);
    return seats.every(({ row, span }) => ctx.measureText(row.amount).width <= wordsOf(across, span));
  };
  while (size > 10 && !fits()) size--;
  return { across, size };
}

/** Paid: a check at the foot of a face. */
function badge(ctx: Ctx, look: Look, x: number, y: number) {
  const [at, down] = [x + CELL.r * 0.72, y + CELL.r * 0.72];
  for (const [r, colour] of [[9, look.surface], [7, look.success]] as const) {
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.arc(at, down, r * U, 0, Math.PI * 2);
    ctx.fill();
  }
  check(ctx, at, down, 7.5 * U, look.initial);
}

/** Everyone who pays one person (or whom one person pays), on one panel. Returns where it ends. */
function group(ctx: Ctx, look: Look, g: PictureGroup, y: number, { across, size }: { across: number; size: number }, clear: boolean, draw: boolean): number {
  const lines = seated(ctx, look, g, across);
  const tall = CELL.head + 13 * U + lines.reduce((sum, line) => sum + tallOf(line) + CELL.below, 0) + 2 * U;
  if (!draw) return y + tall;
  panel(ctx, look, PAD, y, INNER, tall);
  const [left, right] = [PAD + CELL.inset, WIDTH - PAD - CELL.inset];
  // who it goes to, and what it all comes to
  const mid = y + CELL.head / 2 + U;
  ctx.font = font(800, 16, look.display);
  write(ctx, g.total, right, mid, look.text, "right");
  const end = right - ctx.measureText(g.total).width - 14 * U;
  let x = left;
  const words = (text: string) => {
    if (!text) return;
    ctx.font = font(500, 15, look.body);
    write(ctx, text, x, mid, look.text2);
    x += ctx.measureText(text).width + 8 * U;
  };
  words(g.before);
  face(ctx, look, g.who, x + 14 * U, mid, 14 * U);
  x += 28 * U + 8 * U;
  ctx.font = font(500, 15, look.body);
  const after = g.after ? ctx.measureText(g.after).width + 8 * U : 0;
  const name = set(ctx, g.who.name, 800, look.display, 18, 14, end - x - after);
  write(ctx, name.lines[0], x, mid, look.text);
  x += ctx.measureText(name.lines[0]).width + 8 * U;
  words(g.after);
  // (under them, a line in their colour)
  const rule = ctx.createLinearGradient(left, 0, right, 0);
  rule.addColorStop(0, look.faces[g.who.tone]);
  rule.addColorStop(1, look.line);
  ctx.fillStyle = rule;
  ctx.fillRect(left, y + CELL.head - 2, right - left, 4);
  // and everyone who pays them
  let at = y + CELL.head + 13 * U;
  for (const line of lines) {
    for (const { row, at: place, span } of line) {
      const who = other(g, row);
      const room = wordsOf(across, span);
      const from = left + place * (wideOf(across) + CELL.apart);
      const text = from + 2 * CELL.r + CELL.gap;
      const middle = at + (CELL.name + CELL.amount) / 2;
      const quiet = row.paid && !clear;
      ctx.globalAlpha = quiet ? 0.4 : 1;
      face(ctx, look, who, from + CELL.r, middle, CELL.r);
      ctx.globalAlpha = 1;
      if (row.paid && !row.moved) badge(ctx, look, from + CELL.r, middle);
      const said = set(ctx, who.name, 700, look.body, 14, 13, room);
      write(ctx, said.lines[0], text, at + CELL.name / 2, quiet ? look.text2 : look.text);
      ctx.font = font(800, size, look.body);
      write(ctx, row.amount, text, at + CELL.name + CELL.amount / 2 + U, quiet ? look.text2 : look.text);
      if (noted(row)) {
        const note = set(ctx, noted(row), 600, look.body, 13, 10, room);
        write(ctx, note.lines[0], text, at + CELL.name + CELL.amount + CELL.note / 2, look.text2);
      }
    }
    at += tallOf(line) + CELL.below;
  }
  return y + tall;
}

/** Transfers in a line each, on one panel: a face and a name, who it goes to, and how much at the end of the line. Returns where it ends. */
function lined(ctx: Ctx, look: Look, rows: PictureRow[], y: number, clear: boolean, draw: boolean): number {
  const LINE = 39 * U;
  const ARROW = 20 * U;
  const tall = rows.reduce((sum, row) => sum + LINE + (noted(row) ? 9 * U : 0), 0) + 11 * U;
  if (!draw) return y + tall;
  panel(ctx, look, PAD, y, INNER, tall);
  const [left, right] = [PAD + CELL.inset, WIDTH - PAD - CELL.inset];
  const widest = (texts: string[], weight: number, size: number) => {
    ctx.font = font(weight, size, look.body);
    return Math.max(...texts.map((text) => ctx.measureText(text).width));
  };
  // the amounts as wide as the longest, and the names what is left: two columns, whole where the two fit side by side
  const amounts = rows.map((row) => row.amount);
  let size = 15;
  while (widest(amounts, 800, size) > 90 * U && size > 11) size--;
  const room = right - left - widest(amounts, 800, size) - 4 * CELL.r - 5 * CELL.gap - ARROW;
  const both = (at: number) => [rows.map((row) => row.from.name), rows.map((row) => row.to.name)].map((names) => widest(names, 700, at));
  let name = 14;
  while (name > 12 && both(name)[0] + both(name)[1] > room) name--;
  const [first, second] = both(name);
  const wide = first + second <= room ? [first, second] : first < room / 2 ? [first, room - first] : second < room / 2 ? [room - second, second] : [room / 2, room / 2];
  const to = left + 2 * CELL.r + 2 * CELL.gap + wide[0] + ARROW + CELL.gap;
  let at = y + 5.5 * U + LINE / 2;
  for (const row of rows) {
    const quiet = row.paid && !clear;
    const [payer, payee] = [look.faces[row.from.tone], look.faces[row.to.tone]];
    ctx.globalAlpha = quiet ? 0.4 : 1;
    face(ctx, look, row.from, left + CELL.r, at, CELL.r);
    face(ctx, look, row.to, to + CELL.r, at, CELL.r);
    // from the one to the other, in their colours
    const [start, end] = [to - CELL.gap - ARROW + U, to - CELL.gap];
    const way = ctx.createLinearGradient(start, 0, end, 0);
    way.addColorStop(0, payer);
    way.addColorStop(1, payee);
    ctx.strokeStyle = way;
    ctx.lineWidth = 2.5 * U;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(start, at);
    ctx.lineTo(end - 7 * U, at);
    ctx.stroke();
    ctx.fillStyle = payee;
    ctx.beginPath();
    ctx.moveTo(end, at);
    ctx.lineTo(end - 9 * U, at - 5.5 * U);
    ctx.lineTo(end - 9 * U, at + 5.5 * U);
    ctx.fill();
    ctx.globalAlpha = 1;
    if (row.paid && !row.moved) badge(ctx, look, left + CELL.r, at);
    const ink = quiet ? look.text2 : look.text;
    ctx.font = font(700, name, look.body);
    write(ctx, fit(ctx, row.from.name, wide[0] + 1), left + 2 * CELL.r + CELL.gap, at, ink);
    write(ctx, fit(ctx, row.to.name, wide[1] + 1), to + 2 * CELL.r + CELL.gap, at, ink);
    ctx.font = font(800, size, look.body);
    write(ctx, row.amount, right, at + U, ink, "right");
    if (noted(row)) {
      ctx.font = font(600, 12, look.body);
      write(ctx, noted(row), right, at + 17 * U, look.text2, "right");
    }
    at += LINE + (noted(row) ? 9 * U : 0);
  }
  return y + tall;
}

/** All the transfers of a table of many, whichever way is the shorter. Returns where the next panel goes. */
function many(ctx: Ctx, look: Look, p: Picture, y: number, draw: boolean): number {
  const beside = sideBySide(ctx, look, p);
  const gather = (from: number, draw: boolean) => {
    let at = from;
    for (const g of p.groups) at = group(ctx, look, g, at, beside, p.clear, draw) + ROW.gap;
    return p.alone.length ? lined(ctx, look, p.alone, at, p.clear, draw) + ROW.gap : at;
  };
  const list = (from: number, draw: boolean) => lined(ctx, look, p.rows, from, p.clear, draw) + ROW.gap;
  return (list(0, false) < 0.85 * gather(0, false) ? list : gather)(y, draw);
}

/** 总结: what the ledger came to, a line each, on one panel. Returns where it ends. */
function summary(ctx: Ctx, look: Look, p: Picture, y: number, draw: boolean): number {
  const inner = INNER - 2 * ROW.inset;
  const [left, right] = [PAD + ROW.inset, WIDTH - PAD - ROW.inset];
  // (a long sum takes a line of its own: digits are never cut to fit the word beside them)
  const lines = p.summary.map((line) => {
    const more = ` · ${line.more}`;
    let size = 15;
    const wide = () => {
      ctx.font = font(500, size, look.body);
      const rest = ctx.measureText(line.term + more).width;
      ctx.font = font(700, size, look.body);
      return rest + ctx.measureText(line.value).width + 12 * U;
    };
    while (wide() > inner && size > 13) size--;
    const stacked = wide() > inner;
    ctx.font = font(500, size, look.body);
    return { ...line, more, size, stacked, room: inner - ctx.measureText(more).width };
  });
  const STEP = 33 * U;
  const tall = lines.reduce((sum, l) => sum + STEP + (l.stacked ? 20 * U : 0), 0) + 8 * U;
  if (!draw) return y + tall;
  panel(ctx, look, PAD, y, INNER, tall);
  let at = y + 4 * U;
  lines.forEach((l, i) => {
    if (i) {
      ctx.fillStyle = look.line;
      ctx.fillRect(left, at, inner, 2);
    }
    let mid = at + STEP / 2;
    ctx.font = font(500, l.size, look.body);
    write(ctx, l.term, left, mid, look.text2);
    if (l.stacked) mid += 20 * U;
    write(ctx, l.more, right, mid, look.text2, "right");
    const more = ctx.measureText(l.more).width;
    ctx.font = font(700, l.size, look.body);
    write(ctx, fit(ctx, l.value, l.room), right - more, mid, look.text, "right");
    at += STEP + (l.stacked ? 20 * U : 0);
  });
  return y + tall;
}

const standOf = (p: Picture) => (p.rows.length > FEW ? MANY_STAND : PLAN_STAND);

/** 结清图 from the top: drawn when `draw`, otherwise only measured. Returns how tall it is. */
function plan(ctx: Ctx, p: Picture, look: Look, world: HTMLImageElement | null, draw: boolean): number {
  let y = top(ctx, look, { mark: p.mark, name: p.name, lines: [{ text: p.head, colour: look.text2, weight: 500 }], square: p.clear, grain: p.grain }, world, standOf(p), draw);
  if (p.rows.length > FEW) y = many(ctx, look, p, y, draw);
  else
    for (const row of p.rows) {
      if (draw) flow(ctx, look, row, y, row.paid && !p.clear);
      y += ROW.tall + (under(ctx, look, row) ? SAID : 0) + ROW.gap;
    }
  if (p.summary.length) y = summary(ctx, look, p, y, draw);
  // 过几天没转加利息: what everyone should know of it, louder than when it was made
  if (p.late) {
    y += 14 * U;
    ctx.font = font(600, 14, look.body);
    for (const line of wrap(ctx, p.late, INNER, 4)) {
      if (draw) write(ctx, line, PAD, y + 11 * U, look.text);
      y += 22 * U;
    }
  }
  // when it was made, and what to go by after that
  y += 14 * U;
  ctx.font = font(400, 13, look.body);
  for (const line of wrap(ctx, p.asOf, INNER, 4)) {
    if (draw) write(ctx, line, PAD, y + 10 * U, look.text2);
    y += 20 * U;
  }
  y += 14 * U;
  if (draw) foot(ctx, look, p.scan, p.site, Math.round(y));
  return Math.ceil(y + CODE + PAD);
}

/** 结清图 on a canvas of its own, as tall as its transfers need, once the page's fonts and its world have loaded (or a few seconds have passed). */
export async function paint(p: Picture, look: Look): Promise<HTMLCanvasElement> {
  const [world] = await Promise.all([worldPicture(p.world), fontsFor(look, p.name)]);
  const [, scratch] = canvasOf(1);
  const [canvas, ctx] = canvasOf(plan(scratch, p, look, world, false));
  const stand = standOf(p);
  night(ctx, look, WIDTH - stand / 2, stand * DISC, WIDTH * 0.62);
  plan(ctx, p, look, world, true);
  return canvas;
}

/** The canvas as a PNG. */
export const pngOf = (canvas: HTMLCanvasElement): Promise<Blob> => new Promise((done, fail) => canvas.toBlob((b) => (b ? done(b) : fail(new Error("no picture"))), "image/png"));

// ---------- 两清图 ----------

/** 两清图 and 回顾图: 3 by 4, whole in a chat and whole on 小红书. */
export const POSTER_HEIGHT = 1440;

/** Lights thrown up around the world, in everyone's colours, as when the seal comes down on the page: inside the picture, and off the mark. */
function lights(ctx: Ctx, look: Look, tones: number[], x: number, y: number, r: number, seed: number) {
  const next = dice(seed);
  for (let i = 0; i < 64; i++) {
    const a = -Math.PI * (0.02 + 0.96 * next());
    const far = r * (0.6 + 0.62 * next());
    const size = (1.6 + 2.4 * next()) * U;
    const turned = next() * Math.PI;
    const bright = 0.5 + 0.5 * next();
    const [lx, ly] = [x + Math.cos(a) * far * 1.08, y + Math.sin(a) * far * 0.96];
    if (lx < 12 * U || lx > WIDTH - 12 * U || ly < 12 * U || (ly < PAD + 24 * U && lx < x)) continue;
    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate(turned);
    ctx.globalAlpha = bright;
    ctx.fillStyle = look.faces[tones[i % tones.length]];
    if (i % 3) {
      ctx.beginPath();
      ctx.arc(0, 0, size, 0, Math.PI * 2);
      ctx.fill();
    } else {
      rounded(ctx, -size * 0.6, -size * 1.9, size * 1.2, size * 3.8, size * 0.6);
      ctx.fill();
    }
    ctx.restore();
  }
}

/** Everyone in the ledger, side by side, one over the next; past `most`, how many more. */
function pile(ctx: Ctx, look: Look, faces: Pick<PictureFace, "mark" | "tone">[], x: number, y: number, r: number, most: number) {
  const shown = faces.length > most ? faces.slice(0, most - 1) : faces;
  const step = r * 1.62;
  const count = shown.length + (faces.length > most ? 1 : 0);
  let at = x - ((count - 1) * step) / 2;
  const ring = () => {
    ctx.fillStyle = look.bg;
    ctx.beginPath();
    ctx.arc(at, y, r + 2.5 * U, 0, Math.PI * 2);
    ctx.fill();
  };
  for (const who of shown) {
    ring();
    face(ctx, look, who, at, y, r);
    at += step;
  }
  if (count === shown.length) return;
  ring();
  ctx.fillStyle = look.raised;
  ctx.beginPath();
  ctx.arc(at, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.font = `700 ${Math.round(r * 0.78)}px ${look.body}`;
  write(ctx, `+${faces.length - shown.length}`, at, y, look.text, "center");
}

/** 两清图: the ledger's world with the seal come down on its edge, everyone's colours in the air, then its name and what it came to. */
export async function paintMoment(m: Moment, look: Look): Promise<HTMLCanvasElement> {
  const [world] = await Promise.all([worldPicture(m.world), fontsFor(look, m.name)]);
  const [canvas, ctx] = canvasOf(POSTER_HEIGHT);
  const mid = WIDTH / 2;
  const name = named(ctx, look, m.name, 28, INNER, 1);
  const two = name.lines.length > 1;
  const stand = (two ? 232 : 250) * U;
  const at = 22 * U;
  night(ctx, look, mid, at + stand * DISC, WIDTH * 0.86);
  lights(ctx, look, m.faces.map((f) => f.tone), mid, at + stand * 0.62, stand * 0.54, m.grain);
  if (world) ctx.drawImage(world, mid - stand / 2, at, stand, stand);
  ctx.font = font(700, 13, look.display);
  write(ctx, m.mark, PAD, PAD + 8 * U, look.amber);
  seal(ctx, look, mid + stand * 0.325, at + stand * 0.75, stand * 0.2, m.grain);

  let y = at + stand + 4 * U;
  pile(ctx, look, m.faces, mid, y, 14 * U, 9);
  y += (two ? 32 : 36) * U;
  ctx.font = font(800, name.size, look.display);
  name.lines.forEach((line, i) => {
    if (i) y += name.size * U * 1.2;
    write(ctx, line, mid, y, look.text, "center");
  });
  y += (two ? 24 : 27) * U;
  const total = set(ctx, m.lines[0], 700, look.body, 18, 12, INNER);
  write(ctx, total.lines[0], mid, y, look.text, "center");
  for (const line of [m.lines.slice(1).join(" · "), m.days].filter(Boolean)) {
    y += 21 * U;
    const small = set(ctx, line, 500, look.body, 14, 10, INNER);
    write(ctx, small.lines[0], mid, y, look.text2, "center");
  }
  foot(ctx, look, m.scan, m.site, POSTER_HEIGHT - PAD - 56 * U, 56 * U);
  return canvas;
}

// ---------- 回顾图 ----------

/** 回顾图: the ledger's story on one picture: its world, what it all came to, where it went, and three things worth telling. */
export async function paintReview(p: ReviewPicture, look: Look): Promise<HTMLCanvasElement> {
  const [world] = await Promise.all([worldPicture(p.world), fontsFor(look, p.name)]);
  const [canvas, ctx] = canvasOf(POSTER_HEIGHT);
  const stand = 158 * U;
  night(ctx, look, WIDTH - stand / 2, stand * DISC, WIDTH * 0.62);
  const lines = [
    { text: p.days, colour: look.text2, weight: 500 },
    { text: p.end, colour: p.square ? look.ink : look.world, weight: 700 },
  ];
  const under = top(ctx, look, { mark: p.mark, name: p.name, lines, square: p.square, grain: p.grain }, world, stand, true);
  const TALL = 45 * U;
  const GAP = 7 * U;
  const code = 56 * U;
  const end = POSTER_HEIGHT - PAD - code;
  // (four parts, whatever their heights leave between them: a story of a single day has no days to compare)
  const parts = { sum: 64 * U, went: 34 * U, told: p.day ? 2 * TALL + GAP : TALL };
  const room = Math.max(4 * U, (end - under - parts.sum - parts.went - parts.told) / 4.2);

  // what it all came to, as big as fits, and each one's part
  let y = under + room * 0.6 + 24 * U;
  const spent = set(ctx, p.spent, 800, look.display, 48, 24, INNER);
  write(ctx, spent.lines[0], PAD, y, look.text);
  y += 32 * U;
  const each = set(ctx, p.each, 500, look.body, 15, 11, INNER);
  write(ctx, each.lines[0], PAD, y, look.text2);

  // where it went: one bar, each kind its part of it in its own colour, the biggest three named
  y += 14 * U + room;
  const all = p.kinds.reduce((sum, k) => sum + k.part, 0);
  if (all > 0) {
    ctx.save();
    rounded(ctx, PAD, y - 6 * U, INNER, 12 * U, 6 * U);
    ctx.clip();
    let x = PAD;
    p.kinds.forEach((k, i) => {
      const wide = (k.part / all) * INNER;
      ctx.fillStyle = look.kinds[k.kind];
      ctx.fillRect(x, y - 6 * U, i < p.kinds.length - 1 ? Math.max(U, wide - 2 * U) : wide, 12 * U);
      x += wide;
    });
    ctx.restore();
    y += 21 * U;
    // (each whole, or not named at all: never half a kind)
    let named = p.kinds.slice(0, 3);
    ctx.font = font(600, 13, look.body);
    const wide = () => named.reduce((sum, k) => sum + 27 * U + ctx.measureText(k.said).width, -14 * U);
    while (named.length > 1 && wide() > INNER) named = named.slice(0, -1);
    x = PAD;
    for (const k of named) {
      ctx.fillStyle = look.kinds[k.kind];
      ctx.beginPath();
      ctx.arc(x + 4 * U, y, 4 * U, 0, Math.PI * 2);
      ctx.fill();
      write(ctx, k.said, x + 13 * U, y + U * 0.4, look.text);
      x += 27 * U + ctx.measureText(k.said).width;
    }
  }

  // three things worth telling, on panels: the day that cost the most among the days it ran, the dearest thing, who paid most
  y += 7 * U + room;
  const inset = 14 * U;
  const told = (t: Told, x: number, w: number) => {
    ctx.font = font(500, 12, look.body);
    write(ctx, fit(ctx, t.label, w), x, y + 15 * U, look.text2);
    // (both whole as large as they go; else what it came to is, and what it was is cut)
    const gap = 7 * U;
    const wide = (size: number) => {
      ctx.font = font(700, size, look.body);
      return ctx.measureText(t.what).width + gap + ctx.measureText(t.sum).width;
    };
    let size = 16;
    while (size > 13 && wide(size) > w) size--;
    if (wide(size) > w) size = set(ctx, t.sum, 700, look.body, 14, 10, w * 0.8).size;
    ctx.font = font(700, size, look.body);
    const what = fit(ctx, t.what, w - gap - ctx.measureText(t.sum).width);
    write(ctx, what, x, y + 31 * U, look.text);
    write(ctx, t.sum, x + ctx.measureText(what).width + gap, y + 31 * U, look.text);
  };
  if (p.day) {
    panel(ctx, look, PAD, y, INNER, TALL);
    const step = Math.min(13 * U, (112 * U) / p.bars.length);
    const chart = step * p.bars.length;
    told(p.day, PAD + inset, INNER - 2 * inset - chart - 10 * U);
    const most = Math.max(...p.bars.map((b) => b.part), 1);
    const w = step * 0.7;
    p.bars.forEach((b, i) => {
      const h = Math.max(1.5 * U, (b.part / most) * (TALL - 20 * U));
      ctx.globalAlpha = b.top ? 1 : 0.4;
      ctx.fillStyle = look.world;
      rounded(ctx, WIDTH - PAD - inset - chart + i * step + (step - w), y + TALL - 10 * U - h, w, h, Math.min(2.5 * U, w / 2, h / 2));
      ctx.fill();
    });
    ctx.globalAlpha = 1;
    y += TALL + GAP;
  }
  const half = p.payer ? (INNER - GAP) / 2 : INNER;
  panel(ctx, look, PAD, y, half, TALL);
  told(p.dearest, PAD + inset, half - 2 * inset);
  if (p.payer) {
    const x = PAD + half + GAP;
    panel(ctx, look, x, y, half, TALL);
    face(ctx, look, p.payer.face, x + inset + 12 * U, y + TALL / 2, 13 * U);
    told(p.payer, x + inset + 33 * U, half - 2 * inset - 33 * U);
  }
  foot(ctx, look, p.scan, p.site, end, code);
  return canvas;
}

// ---------- 邀请图 ----------

/** The ticket: where it starts, where it tears, and the half circles the tear runs between. */
const TICKET = { x: 16 * U, y: 58 * U, tear: 316 * U, end: POSTER_HEIGHT - 16 * U, r: 20 * U, notch: 10 * U };

/** Its outline, a half circle out of either side at the tear. */
function ticketEdge(ctx: Ctx) {
  const { x, y, tear, end, r, notch } = TICKET;
  const far = WIDTH - x;
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(far, y, far, y + r, r);
  ctx.arc(far, tear, notch, -Math.PI / 2, Math.PI / 2, true);
  ctx.arcTo(far, end, far - r, end, r);
  ctx.arcTo(x, end, x, end - r, r);
  ctx.arc(x, tear, notch, Math.PI / 2, -Math.PI / 2, true);
  ctx.arcTo(x, y, x + r, y, r);
  ctx.closePath();
}

/** 邀请图: a ticket to the ledger, its world standing out over the top of it, and the code to come in by on the stub. */
export async function paintTicket(t: TicketPicture, look: Look): Promise<HTMLCanvasElement> {
  const [world] = await Promise.all([worldPicture(t.world), fontsFor(look, `${t.name} ${t.by}`)]);
  const [canvas, ctx] = canvasOf(POSTER_HEIGHT);
  const mid = WIDTH / 2;
  const inner = WIDTH - 2 * TICKET.x - 2 * 18 * U;
  const name = named(ctx, look, t.name, 30, inner, 1);
  const two = name.lines.length > 1;
  const stand = (two ? 206 : 222) * U;
  const at = 0;
  night(ctx, look, mid, at + stand * DISC, WIDTH * 0.8);
  // the card, in the light of what stands on it
  ctx.save();
  ticketEdge(ctx);
  ctx.fillStyle = look.surface;
  ctx.fill();
  ctx.clip();
  const light = ctx.createRadialGradient(mid, at + stand * DISC, 0, mid, at + stand * DISC, WIDTH * 0.62);
  for (const [out, part] of [[0, 0.42], [0.4, 0.2], [1, 0]]) light.addColorStop(out, `${look.world}${Math.round(part * 255).toString(16).padStart(2, "0")}`);
  ctx.fillStyle = light;
  ctx.fillRect(0, 0, WIDTH, POSTER_HEIGHT);
  ctx.restore();
  ticketEdge(ctx);
  ctx.strokeStyle = look.line;
  ctx.lineWidth = 2;
  ctx.stroke();
  // where it tears
  ctx.save();
  ctx.strokeStyle = look.text3;
  ctx.globalAlpha = 0.7;
  ctx.lineWidth = 1.6 * U;
  ctx.lineCap = "round";
  ctx.setLineDash([5 * U, 6 * U]);
  ctx.beginPath();
  ctx.moveTo(TICKET.x + TICKET.notch + 7 * U, TICKET.tear);
  ctx.lineTo(WIDTH - TICKET.x - TICKET.notch - 4 * U, TICKET.tear);
  ctx.stroke();
  ctx.restore();

  if (world) ctx.drawImage(world, mid - stand / 2, at, stand, stand);
  let y = at + stand + 9 * U;
  ctx.font = font(800, name.size, look.display);
  name.lines.forEach((line, i) => {
    if (i) y += name.size * U * 1.16;
    write(ctx, line, mid, y, look.text, "center");
  });
  y += (two ? 21 : 26) * U;
  const by = set(ctx, t.by, 600, look.body, 15, 11, inner);
  write(ctx, by.lines[0], mid, y, look.text2, "center");
  pile(ctx, look, t.faces, mid, (y + 8 * U + TICKET.tear) / 2, 14 * U, 9);

  // the stub: the code as large as it goes, and what to do with it
  const tall = TICKET.end - TICKET.tear;
  const x = TICKET.x + 16 * U;
  const side = code(ctx, look, t.link, x, TICKET.tear + (tall - 122 * U) / 2, 122 * U) || 122 * U;
  const from = x + side + 16 * U;
  const wide = WIDTH - TICKET.x - 16 * U - from;
  const scan = set(ctx, t.scan, 800, look.display, 22, 14, wide, 2);
  const LINE = scan.size * U * 1.28;
  let row = TICKET.tear + (tall - (scan.lines.length * LINE + 72 * U)) / 2;
  for (const line of scan.lines) {
    write(ctx, line, from, row + LINE / 2, look.text);
    row += LINE;
  }
  const how = set(ctx, t.how, 500, look.body, 14, 10, wide);
  write(ctx, how.lines[0], from, row + 14 * U, look.text2);
  // whose ticket it is, for someone who has never heard of it
  ctx.font = font(700, 13, look.display);
  write(ctx, t.mark, from, row + 47 * U, look.amber);
  const site = set(ctx, t.site, 500, look.body, 12, 9, wide);
  write(ctx, site.lines[0], from, row + 65 * U, look.text2);
  return canvas;
}
