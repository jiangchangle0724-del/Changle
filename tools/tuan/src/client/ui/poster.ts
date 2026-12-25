// A group buy, or a shop (ShopPoster.tsx: its cover across the top, its logo, its own colour), as a picture
// to send on: what it is, when it closes (or the shop's line), a few of the goods, and a code to scan
// (or, in WeChat, to press and hold) that opens it. Drawn on the merchant's phone, from the page's
// own colours and fonts; nothing is sent anywhere. Only the merchant's pages load this.

import { encode } from "uqr";
import { photoUrl } from "../api";

export interface PosterParts {
  shop: string;
  title: string;
  /** "截单 11月21日 周五 20:00" */
  closes: string;
  /** What can be had, in the page's order: the poster shows the first two or four that fit. */
  items: { name: string; price: string; photo: string | null }[];
  /** "还有 12 样": the goods the poster has no room for. */
  more: (n: number) => string;
  /** The group buy's address, which the code holds and the foot shows. */
  link: string;
  /** "长按识别二维码" */
  scan: string;
  /** Leave the code off a Xiaohongshu picture and say how to get there instead: a line ("浏览器打开就能下单")
   * and, under it, the shop's address as words to type ("changle.ca/tuan/s/lele"; Steve, 2026-12-13). */
  code?: boolean;
  find?: string;
  address?: string;
  /** "温村好物" */
  brand: string;
  /** a shop's cover, across the top, and its logo, a round over the cover's edge */
  cover?: string | null;
  logo?: string | null;
  /** a shop's own colour ("#rrggbb"), for the light and the shapes, its words in that colour's deep shade */
  accent?: string;
  /** the goods as pictures with their words over them, up to three across (a shop's), rather than cards */
  tiles?: boolean;
  /** what a shop says about itself, for a poster with no goods to show */
  story?: string;
}

const W = 1080;
const H = 1440;
const PAD = 72;

/** The page's own colours and fonts (tokens.css), as the canvas needs them: plain values. */
export function look() {
  const app = document.getElementById("app") ?? document.documentElement;
  const css = getComputedStyle(app);
  const v = (name: string) => css.getPropertyValue(name).trim();
  return { bg: v("--color-bg"), sheet: v("--color-sheet"), raised: v("--color-raised"), line: v("--color-line"), text: v("--color-text"), text2: v("--color-text-2"), gel: v("--gel"), paper: v("--color-paper"), night: v("--night"), success: v("--color-success"), display: v("--font-display"), body: v("--font-text") || v("--font-zh") };
}

const rgb = (hex: string) => (/^#[0-9a-f]{6}$/i.test(hex) ? [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16)) : null);
/** `color` taken `share` of the way to `toward` (both "#rrggbb", as the tokens are): a colour's deep
    shade, for words in it on paper, or its pale one. Anything else, and it's `toward` itself. */
export function deepen(color: string, toward: string, share: number): string {
  const [a, b] = [rgb(color), rgb(toward)];
  if (!a || !b) return toward;
  return `rgb(${a.map((part, at) => Math.round(part + (b[at] - part) * share)).join(" ")})`;
}
/** "#rrggbb" seen through, `alpha` of it. */
function through(color: string, alpha: number): string {
  const a = rgb(color);
  return a ? `rgb(${a.join(" ")} / ${alpha})` : color;
}

/** A shop's address as words to type: heavy, as large as fits the line (44px, down to 28), in `color`. */
function addressLine(ctx: CanvasRenderingContext2D, address: string, x: number, y: number, width: number, color: string, family: string): void {
  let size = 44;
  ctx.font = `800 ${size}px ${family}`;
  while (size > 28 && ctx.measureText(address).width > width) {
    size -= 2;
    ctx.font = `800 ${size}px ${family}`;
  }
  ctx.fillStyle = color;
  ctx.fillText(address, x, y, width);
}

/** Lines that fit `width`: Chinese breaks between any two characters, other words at their spaces; past `most` lines the last ends in "…". */
export function lines(ctx: CanvasRenderingContext2D, text: string, width: number, most: number): string[] {
  const units = text.match(/[⺀-鿿豈-﫿＀-￯　-〿]|[^\s⺀-鿿豈-﫿＀-￯　-〿]+\s*|\s+/g) ?? [];
  const out: string[] = [];
  let line = "";
  for (const unit of units) {
    if (ctx.measureText(line + unit).width <= width || !line) {
      line += unit;
      // a word longer than the line is cut where it runs out
      while (ctx.measureText(line).width > width && line.length > 1) {
        let fit = line.length - 1;
        while (fit > 1 && ctx.measureText(line.slice(0, fit)).width > width) fit -= 1;
        out.push(line.slice(0, fit));
        line = line.slice(fit);
      }
    } else {
      out.push(line.trimEnd());
      line = unit.trimStart();
    }
  }
  if (line.trim()) out.push(line.trimEnd());
  if (out.length <= most) return out;
  const kept = out.slice(0, most);
  let last = kept[most - 1];
  while (last && ctx.measureText(`${last}…`).width > width) last = last.slice(0, -1);
  kept[most - 1] = `${last}…`;
  return kept;
}

export function rounded(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

export function picture(id: string): Promise<HTMLImageElement | null> {
  return new Promise((done) => {
    const img = new Image();
    img.decoding = "async";
    img.onload = () => done(img);
    img.onerror = () => done(null);
    // (the large copy: the small one is a square for the list, too small for a card this size)
    img.src = photoUrl(id, false);
  });
}

/** The poster, as a PNG. */
/**
 * The address the code holds: the poster's, saying where it was found (`from=poster`, which the
 * site counts as where a visit came from; a code on a table is `qr`); the foot shows it plain.
 */
export function scanned(link: string, from: "poster" | "qr" = "poster"): string {
  try {
    const url = new URL(link);
    url.searchParams.set("from", from);
    return url.toString();
  } catch {
    return link;
  }
}

export async function drawPoster(parts: PosterParts): Promise<Blob> {
  const c = look();
  const display = (weight: number, size: number) => `${weight} ${size}px ${c.display}`;
  const body = (weight: number, size: number) => `${weight} ${size}px ${c.body}`;
  const shown = parts.items.slice(0, parts.tiles ? 6 : 4);
  // the light, the glow and the shapes, in the shop's colour (or the tool's amber); words in that
  // light are its deep shade, to read on paper
  const light = parts.accent || c.gel;
  const ink = deepen(light, c.night, 0.5);
  const [coverImg, logoImg] = await Promise.all([parts.cover ? picture(parts.cover) : null, parts.logo ? picture(parts.logo) : null]);
  const COVER = coverImg ? 360 : 0;
  const LOGO = 136;
  const QR = 280;
  const code = parts.code !== false;
  const footTop = H - PAD - (code ? QR : 150);
  const pictures = await Promise.all(shown.map((item) => (item.photo ? picture(item.photo) : Promise.resolve(null))));
  // the fonts the page has, loaded for the words the poster draws
  const said = [parts.shop, parts.title, parts.closes, parts.scan, parts.brand, parts.more(0), ...shown.flatMap((item) => [item.name, item.price])].join("");
  await Promise.allSettled([document.fonts.load(display(800, 76), said), document.fonts.load(body(700, 34), said)]);

  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("no canvas");
  ctx.textBaseline = "top";

  // the night, and the tool's light from above
  ctx.fillStyle = c.bg;
  ctx.fillRect(0, 0, W, H);
  const glow = ctx.createRadialGradient(W / 2, -260, 40, W / 2, -260, 1100);
  glow.addColorStop(0, light);
  glow.addColorStop(1, c.bg);
  ctx.globalAlpha = 0.26;
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);
  ctx.globalAlpha = 1;

  let y = PAD;
  // a shop's cover across the top, and a stroke of its colour under it
  if (coverImg) {
    const scale = Math.max(W / coverImg.naturalWidth, COVER / coverImg.naturalHeight);
    const sw = W / scale;
    const sh = COVER / scale;
    ctx.drawImage(coverImg, (coverImg.naturalWidth - sw) / 2, (coverImg.naturalHeight - sh) / 2, sw, sh, 0, 0, W, COVER);
    ctx.fillStyle = light;
    ctx.fillRect(0, COVER, W, 12);
    y = COVER + 12 + 56;
  }
  // its logo, a round in a ring of paper: over the cover's edge, or at the top
  if (logoImg) {
    const cy = coverImg ? COVER + 6 : PAD + LOGO / 2;
    const cx = PAD + LOGO / 2;
    ctx.fillStyle = c.paper;
    ctx.beginPath();
    ctx.arc(cx, cy, LOGO / 2 + 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, LOGO / 2, 0, Math.PI * 2);
    ctx.clip();
    const side = Math.min(logoImg.naturalWidth, logoImg.naturalHeight);
    ctx.drawImage(logoImg, (logoImg.naturalWidth - side) / 2, (logoImg.naturalHeight - side) / 2, side, side, cx - LOGO / 2, cy - LOGO / 2, LOGO, LOGO);
    ctx.restore();
    y = cy + LOGO / 2 + 40;
  }
  // the words: with no goods to show, a shop's story under them, and all of it in the middle of the room
  ctx.font = display(800, 72);
  const titled = lines(ctx, parts.title, W - PAD * 2, 3);
  ctx.font = body(600, 34);
  const story = shown.length || !parts.story ? [] : parts.story.split("\n").flatMap((said) => (said.trim() ? lines(ctx, said.trim(), W - PAD * 2, 6) : [])).slice(0, 6);
  if (!shown.length) y += Math.max(0, (footTop - 48 - y - (60 + titled.length * 92 + 12 + (parts.closes ? 84 : 0) + story.length * 54)) / 2);
  ctx.fillStyle = c.text2;
  ctx.font = body(700, 34);
  for (const line of lines(ctx, parts.shop, W - PAD * 2, 1)) ctx.fillText(line, PAD, y);
  y += 60;
  ctx.fillStyle = c.text;
  ctx.font = display(800, 72);
  for (const line of titled) {
    ctx.fillText(line, PAD, y);
    y += 92;
  }
  y += 12;
  ctx.fillStyle = ink;
  ctx.font = body(800, 36);
  ctx.fillText(lines(ctx, parts.closes, W - PAD * 2, 1)[0] ?? "", PAD, y);
  y += 84;
  ctx.fillStyle = c.text2;
  ctx.font = body(600, 34);
  for (const line of story) {
    ctx.fillText(line, PAD, y);
    y += 54;
  }

  if (parts.tiles) tiles(ctx, parts, shown, pictures, { c, light, y, bottom: footTop - 48, body, display });
  else cards(ctx, parts, shown, pictures, { c, light, ink, y, bottom: footTop - 48, body, display });

  const bx = W - PAD - QR;
  if (code) {
    // the code to scan, at the foot: ink on paper whatever the page's colours, as scanners want it,
    // on a card with a hairline round it
    const qr = encode(scanned(parts.link), { ecc: "M", border: 0 });
    ctx.fillStyle = c.paper;
    rounded(ctx, bx, footTop, QR, QR, 28);
    ctx.fill();
    ctx.strokeStyle = c.line;
    ctx.lineWidth = 3;
    ctx.stroke();
    const inner = QR - 44;
    const cell = inner / qr.size;
    ctx.fillStyle = c.night;
    qr.data.forEach((row, r) =>
      row.forEach((dark, col) => {
        if (dark) ctx.fillRect(bx + 22 + col * cell, footTop + 22 + r * cell, Math.ceil(cell), Math.ceil(cell));
      }),
    );
  }
  ctx.fillStyle = c.text;
  ctx.font = display(800, 52);
  ctx.fillText(parts.brand, PAD, footTop + (code ? 40 : 0));
  ctx.fillStyle = c.text2;
  ctx.font = body(700, 32);
  if (code) {
    lines(ctx, parts.scan, bx - PAD - 32, 2).forEach((line, n) => ctx.fillText(line, PAD, footTop + 128 + n * 44));
    ctx.font = body(600, 26);
    ctx.fillText(lines(ctx, parts.link.replace(/^https?:\/\//, ""), bx - PAD - 32, 1)[0] ?? "", PAD, footTop + QR - 30);
  } else if (parts.address) {
    ctx.fillText(lines(ctx, parts.find ?? "", W - PAD * 2, 1)[0] ?? "", PAD, footTop + 64);
    addressLine(ctx, parts.address, PAD, footTop + 104, W - PAD * 2, ink, c.body);
  } else {
    lines(ctx, parts.find ?? "", W - PAD * 2, 2).forEach((line, n) => ctx.fillText(line, PAD, footTop + 70 + n * 44));
  }

  return new Promise((done, fail) => canvas.toBlob((blob) => (blob ? done(blob) : fail(new Error("no picture"))), "image/png"));
}

type Look = ReturnType<typeof look>;
type Font = (weight: number, size: number) => string;
type Item = PosterParts["items"][number];
const MORE = 54;

/** A picture, filling its box and cut to it, from its middle. */
function fill(ctx: CanvasRenderingContext2D, img: HTMLImageElement, x: number, y: number, w: number, h: number) {
  const scale = Math.max(w / img.naturalWidth, h / img.naturalHeight);
  const sw = w / scale;
  const sh = h / scale;
  ctx.drawImage(img, (img.naturalWidth - sw) / 2, (img.naturalHeight - sh) / 2, sw, sh, x, y, w, h);
}

/** "还有 12 样": the goods with no room, under the rest. */
function counted(ctx: CanvasRenderingContext2D, parts: PosterParts, left: number, y: number, c: Look, body: Font) {
  if (left <= 0) return;
  ctx.fillStyle = c.text2;
  ctx.font = body(700, 30);
  ctx.fillText(lines(ctx, parts.more(left), W - PAD * 2, 1)[0] ?? "", PAD, y + 24);
}

/** A shop's goods: pictures up to three across, a row or two as the room allows, each with its name and
    price over its foot on a fall of night; one with no picture is the shop's colour and its first letter. */
function tiles(ctx: CanvasRenderingContext2D, parts: PosterParts, shown: Item[], pictures: (HTMLImageElement | null)[], at: { c: Look; light: string; y: number; bottom: number; body: Font; display: Font }) {
  const { c, light, body, display } = at;
  const gap = 24;
  const room = at.bottom - at.y;
  const TILE = 296;
  const rows = shown.length > 3 && room - MORE >= 2 * TILE + gap ? 2 : shown.length && room >= 200 ? 1 : 0;
  const drawn = shown.slice(0, rows * 3);
  const left = parts.items.length - drawn.length;
  // (one row takes the room it has: the fewer across, the taller, a lone one a picture across the poster)
  const th = rows === 1 ? Math.min([0, 520, 420, 340][drawn.length] ?? TILE, room - (left > 0 ? MORE : 0)) : TILE;
  drawn.forEach((item, n) => {
    const row = Math.floor(n / 3);
    const across = Math.min(3, drawn.length - row * 3);
    const tw = (W - PAD * 2 - (across - 1) * gap) / across;
    const x = PAD + (n % 3) * (tw + gap);
    const top = at.y + row * (th + gap);
    ctx.save();
    rounded(ctx, x, top, tw, th, 28);
    ctx.clip();
    const img = pictures[n];
    if (img) fill(ctx, img, x, top, tw, th);
    else {
      const glow = ctx.createLinearGradient(x, top, x + tw, top + th);
      glow.addColorStop(0, deepen(light, c.paper, 0.45));
      glow.addColorStop(1, deepen(light, c.night, 0.2));
      ctx.fillStyle = glow;
      ctx.fillRect(x, top, tw, th);
      ctx.fillStyle = c.paper;
      ctx.font = display(800, 96);
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText([...item.name.trim()][0] ?? "", x + tw / 2, top + th * 0.38);
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
    }
    const fall = ctx.createLinearGradient(0, top + th * 0.4, 0, top + th);
    fall.addColorStop(0, through(c.night, 0));
    fall.addColorStop(1, through(c.night, 0.74));
    ctx.fillStyle = fall;
    ctx.fillRect(x, top, tw, th);
    ctx.restore();
    ctx.fillStyle = c.paper;
    ctx.font = body(800, 32);
    ctx.fillText(lines(ctx, item.price, tw - 44, 1)[0] ?? "", x + 22, top + th - 22 - 34);
    ctx.font = body(700, 30);
    const name = lines(ctx, item.name, tw - 44, 2);
    name.forEach((line, k) => ctx.fillText(line, x + 22, top + th - 22 - 34 - 8 - (name.length - k) * 40));
  });
  counted(ctx, parts, left, at.y + rows * th + Math.max(0, rows - 1) * gap, c, body);
}

/** A group buy's goods: cards two by two, two rows when the title leaves room for them, else one; the rest are counted. */
function cards(ctx: CanvasRenderingContext2D, parts: PosterParts, shown: Item[], pictures: (HTMLImageElement | null)[], at: { c: Look; light: string; ink: string; y: number; bottom: number; body: Font; display: Font }) {
  const { c, light, ink, body, display } = at;
  let y = at.y;
  const footTop = at.bottom + 48;
  const gap = 28;
  const cardW = (W - PAD * 2 - gap) / 2;
  const room = footTop - 48 - y;
  const rows = shown.length > 2 && room - MORE >= 2 * 296 + gap ? 2 : shown.length ? 1 : 0;
  const drawn = shown.slice(0, rows * 2);
  const left = parts.items.length - drawn.length;
  // (one row, under a long title, may be taller: its pictures take the room the second row would have)
  const cardH = rows ? Math.min(rows === 1 ? 440 : 330, Math.floor((room - (left > 0 ? MORE : 0) - (rows - 1) * gap) / rows)) : 0;
  drawn.forEach((item, at) => {
    const x = PAD + (at % 2) * (cardW + gap);
    const top = y + Math.floor(at / 2) * (cardH + gap);
    ctx.fillStyle = c.sheet;
    rounded(ctx, x, top, cardW, cardH, 32);
    ctx.fill();
    // (a hairline round it, as the page's cards have on paper)
    ctx.strokeStyle = c.line;
    ctx.lineWidth = 2;
    ctx.stroke();
    const pw = cardW - 32;
    const ph = cardH - 172;
    const px = x + 16;
    const py = top + 16;
    const img = pictures[at];
    ctx.save();
    rounded(ctx, px, py, pw, ph, 22);
    ctx.clip();
    if (img) fill(ctx, img, px, py, pw, ph);
    else {
      ctx.fillStyle = c.raised;
      ctx.fillRect(px, py, pw, ph);
      ctx.fillStyle = light;
      ctx.font = display(800, 72);
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText([...item.name.trim()][0] ?? "", px + pw / 2, py + ph / 2 + 4);
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
    }
    ctx.restore();
    // the name, two lines at most, and the price at the card's foot
    ctx.fillStyle = c.text;
    ctx.font = body(700, 30);
    lines(ctx, item.name, cardW - 56, 2).forEach((line, n) => ctx.fillText(line, x + 28, py + ph + 18 + n * 40));
    ctx.fillStyle = ink;
    ctx.font = body(800, 32);
    ctx.fillText(lines(ctx, item.price, cardW - 56, 1)[0] ?? "", x + 28, top + cardH - 26 - 34);
  });
  y += rows * cardH + Math.max(0, rows - 1) * gap;
  counted(ctx, parts, left, y, c, body);
}

/** The weekly cover uses the tool's amber even when the shops have colours of their own. */
export async function drawCover({ title, dates, count, photos, brand, find, address }: {
  title: string;
  dates: string;
  count: string;
  photos: { photo: string | null; shop: string }[];
  brand: string;
  find: string;
  /** the address to type, under `find` */
  address?: string;
}): Promise<Blob> {
  const c = look();
  const display = (size: number) => `800 ${size}px ${c.display}`;
  const body = (size: number) => `700 ${size}px ${c.body}`;
  const shown = photos.slice(0, 4);
  const images = await Promise.all(shown.map(({ photo }) => photo ? picture(photo) : null));
  await Promise.allSettled([document.fonts.load(display(96), title + brand), document.fonts.load(body(36), dates + count + find)]);

  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("no canvas");
  const width = W - PAD * 2;
  ctx.fillStyle = c.bg;
  ctx.fillRect(0, 0, W, H);
  const glow = ctx.createRadialGradient(W / 2, -260, 40, W / 2, -260, 1100);
  glow.addColorStop(0, through(c.gel, 0.26));
  glow.addColorStop(1, through(c.gel, 0));
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  ctx.textBaseline = "top";
  ctx.fillStyle = c.text;
  ctx.font = display(96);
  ctx.font = display(Math.min(96, Math.floor(96 * width / ctx.measureText(title).width)));
  ctx.fillText(title, PAD, PAD, width);
  ctx.fillStyle = c.text2;
  ctx.font = body(36);
  ctx.fillText(dates, PAD, 196, width);
  ctx.fillStyle = deepen(c.gel, c.night, 0.5);
  ctx.fillText(count, PAD, 252, width);

  const foot = H - PAD - 150;
  const gap = 24;
  const top = 344;
  const room = foot - 48 - top;
  const tile = (width - gap) / 2;
  const height = (room - gap) / 2;
  shown.forEach(({ shop }, i) => {
    // A lone tile in a row gets the whole row. A single pick fills both rows.
    const wide = i % 2 === 0 && i === shown.length - 1;
    const w = wide ? width : tile;
    const h = shown.length === 1 ? room : height;
    const x = PAD + (i % 2) * (tile + gap);
    const y = top + (shown.length === 2 ? (room - h) / 2 : Math.floor(i / 2) * (height + gap));
    ctx.save();
    rounded(ctx, x, y, w, h, 32);
    ctx.clip();
    const img = images[i];
    if (img) fill(ctx, img, x, y, w, h);
    else {
      ctx.fillStyle = c.raised;
      ctx.fillRect(x, y, w, h);
      ctx.fillStyle = c.gel;
      ctx.font = display(128);
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText([...shop.trim()][0] ?? "", x + w / 2, y + h / 2);
    }
    ctx.restore();
  });

  ctx.fillStyle = c.text;
  ctx.font = display(52);
  ctx.fillText(brand, PAD, foot);
  ctx.fillStyle = c.text2;
  ctx.font = body(32);
  if (address) {
    ctx.fillText(lines(ctx, find, width, 1)[0] ?? "", PAD, foot + 64);
    addressLine(ctx, address, PAD, foot + 104, width, deepen(c.gel, c.night, 0.5), c.body);
  } else lines(ctx, find, width, 2).forEach((line, i) => ctx.fillText(line, PAD, foot + 70 + i * 44));
  return new Promise((done, fail) => canvas.toBlob((blob) => blob ? done(blob) : fail(new Error("no picture")), "image/png"));
}

/**
 * 门口的预约码 (在线预约, T80): a sign to print for a shop's door, read by whoever finds it full: the shop's
 * colour edge to edge, what the code is for in both languages, and the code itself as large as it goes.
 */
export async function drawSign({ name, logo, accent, dark, head, also, kinds, link, brand }: {
  name: string;
  logo: string | null;
  /** the shop's colour ("#rrggbb"), and whether it's its darkest (paper words on it, not ink) */
  accent: string;
  dark: boolean;
  /** what the code is for, in Chinese and under it in English */
  head: string;
  also: string;
  /** "中式八球 $18 / 小时": each kept whole */
  kinds: string[];
  link: string;
  brand: string;
}): Promise<Blob> {
  const c = look();
  const display = (size: number) => `800 ${size}px ${c.display}`;
  const body = (weight: number, size: number) => `${weight} ${size}px ${c.body}`;
  const logoImg = logo ? await picture(logo) : null;
  await Promise.allSettled([document.fonts.load(display(88), name + head), document.fonts.load(body(700, 36), also + kinds.join("") + link + brand)]);
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("no canvas");
  const width = W - PAD * 2;
  const ink = dark ? c.paper : c.night;
  ctx.fillStyle = accent;
  ctx.fillRect(0, 0, W, H);
  ctx.textBaseline = "middle";
  // whose door it is
  const LOGO = 112;
  let x = PAD;
  if (logoImg) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(PAD + LOGO / 2, PAD + LOGO / 2, LOGO / 2, 0, Math.PI * 2);
    ctx.clip();
    const side = Math.min(logoImg.naturalWidth, logoImg.naturalHeight);
    ctx.drawImage(logoImg, (logoImg.naturalWidth - side) / 2, (logoImg.naturalHeight - side) / 2, side, side, PAD, PAD, LOGO, LOGO);
    ctx.restore();
    x += LOGO + 28;
  }
  ctx.fillStyle = ink;
  ctx.font = display(56);
  ctx.fillText(lines(ctx, name, W - PAD - x, 1)[0] ?? "", x, PAD + LOGO / 2);
  // what the code is for
  ctx.textBaseline = "top";
  let y = PAD + LOGO + 48;
  ctx.font = display(92);
  ctx.font = display(Math.min(92, Math.floor((92 * width) / ctx.measureText(head).width)));
  ctx.fillText(head, PAD, y, width);
  y += 122;
  ctx.font = body(700, 42);
  ctx.font = body(700, Math.min(42, Math.floor((42 * width) / ctx.measureText(also).width)));
  ctx.fillText(also, PAD, y, width);
  y += 92;
  // the code: ink on paper whatever the shop's colour, as scanners want it
  const CARD = 700;
  const QR = 580;
  const cx = (W - CARD) / 2;
  ctx.fillStyle = c.paper;
  rounded(ctx, cx, y, CARD, CARD, 56);
  ctx.fill();
  const qr = encode(scanned(link), { ecc: "M", border: 0 });
  const dot = Math.floor(QR / qr.size);
  const drawn = dot * qr.size;
  ctx.fillStyle = c.night;
  for (let row = 0; row < qr.size; row++) for (let col = 0; col < qr.size; col++) if (qr.data[row][col]) ctx.fillRect(cx + (CARD - drawn) / 2 + col * dot, y + (CARD - drawn) / 2 + row * dot, dot, dot);
  y += CARD + 44;
  // what there is and what it costs, as many as fit two lines
  ctx.fillStyle = ink;
  ctx.font = body(700, 34);
  ctx.textAlign = "center";
  const rows: string[] = [];
  for (const kind of kinds) {
    const row = rows[rows.length - 1];
    if (row !== undefined && ctx.measureText(`${row}   ${kind}`).width <= width) rows[rows.length - 1] = `${row}   ${kind}`;
    else rows.push(kind);
  }
  for (const row of rows.slice(0, 2)) {
    ctx.fillText(row, W / 2, y, width);
    y += 52;
  }
  ctx.font = body(700, 28);
  ctx.fillText(`${brand} · ${link.replace(/^https?:\/\//, "")}`, W / 2, H - PAD - 8, width);
  return new Promise((done, fail) => canvas.toBlob((blob) => (blob ? done(blob) : fail(new Error("no picture"))), "image/png"));
}

/**
 * 桌码 (T91): the codes for a shop's tables, six to a page of paper (US Letter at 150 dots an inch), to cut out along the lines
 * and put one on each table: whose shop it is, which table, and what the code is for, in both languages. `fine`: twice
 * as many dots, as a JPEG, for the PDF that goes to a printer (client/pdf.ts).
 */
export const CODES_PAGE = [1275, 1650] as const;
export async function drawCodes({ name, logo, accent, dark, head, also, tables }: {
  name: string;
  logo: string | null;
  accent: string;
  dark: boolean;
  head: string;
  also: string;
  /** `no`: as large as it goes; `place`: the same, said ("3 号台") */
  tables: { no: string; place: string; what: string; link: string }[];
}, fine = false): Promise<Blob> {
  const c = look();
  const [[PAGE_W, PAGE_H], EDGE, DOTS] = [CODES_PAGE, 50, fine ? 2 : 1];
  const [w, h] = [(PAGE_W - EDGE * 2) / 2, (PAGE_H - EDGE * 2) / 3];
  const display = (size: number) => `800 ${size}px ${c.display}`;
  const body = (weight: number, size: number) => `${weight} ${size}px ${c.body}`;
  const logoImg = logo ? await picture(logo) : null;
  await Promise.allSettled([document.fonts.load(display(88), name + head + tables.map((one) => one.no + one.place).join("")), document.fonts.load(body(700, 36), also + tables.map((one) => one.what).join(""))]);
  const canvas = document.createElement("canvas");
  canvas.width = PAGE_W * DOTS;
  canvas.height = PAGE_H * DOTS;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("no canvas");
  ctx.scale(DOTS, DOTS);
  ctx.fillStyle = c.paper;
  ctx.fillRect(0, 0, PAGE_W, PAGE_H);
  const fit = (text: string, font: (size: number) => string, size: number, width: number) => {
    ctx.font = font(size);
    ctx.font = font(Math.min(size, Math.floor((size * width) / Math.max(1, ctx.measureText(text).width))));
  };
  tables.forEach((one, at) => {
    const [x, y] = [EDGE + (at % 2) * w, EDGE + Math.floor(at / 2) * h];
    // where to cut
    ctx.save();
    ctx.strokeStyle = through(c.night, 0.35);
    ctx.lineWidth = 2;
    ctx.setLineDash([10, 10]);
    ctx.strokeRect(x, y, w, h);
    ctx.restore();
    const [left, top, wide, high] = [x + 22, y + 22, w - 44, h - 44];
    ctx.fillStyle = accent;
    rounded(ctx, left, top, wide, high, 36);
    ctx.fill();
    const ink = dark ? c.paper : c.night;
    // the code, ink on paper, at the right
    const CARD = 276;
    const qr = encode(scanned(one.link, "qr"), { ecc: "M", border: 0 });
    const dot = Math.floor((CARD - 40) / qr.size);
    const drawn = dot * qr.size;
    const [cx, cy] = [left + wide - CARD - 24, top + 24];
    ctx.fillStyle = c.paper;
    rounded(ctx, cx, cy, CARD, CARD, 28);
    ctx.fill();
    ctx.fillStyle = c.night;
    for (let row = 0; row < qr.size; row++) for (let col = 0; col < qr.size; col++) if (qr.data[row][col]) ctx.fillRect(cx + (CARD - drawn) / 2 + col * dot, cy + (CARD - drawn) / 2 + row * dot, dot, dot);
    // which table, at the left: its number as large as it goes, over what it is
    const room = cx - left - 24 - 20;
    ctx.fillStyle = ink;
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
    fit(one.no, display, 150, room);
    ctx.fillText(one.no, left + 24, top + 24 + 138);
    fit(one.place, display, 38, room);
    ctx.fillText(one.place, left + 24, top + 24 + 206, room);
    if (one.what) {
      ctx.font = body(700, 26);
      lines(ctx, one.what, room, 2).forEach((line, n) => ctx.fillText(line, left + 24, top + 24 + 250 + n * 34, room));
    }
    // what it's for, under both; and whose it is
    fit(head, display, 38, wide - 48);
    ctx.fillText(head, left + 24, top + CARD + 24 + 54, wide - 48);
    fit(also, (size) => body(700, size), 26, wide - 48);
    ctx.fillText(also, left + 24, top + CARD + 24 + 90, wide - 48);
    const LOGO = 40;
    let from = left + 24;
    const foot = top + high - 24 - LOGO / 2;
    if (logoImg) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(from + LOGO / 2, foot, LOGO / 2, 0, Math.PI * 2);
      ctx.clip();
      const side = Math.min(logoImg.naturalWidth, logoImg.naturalHeight);
      ctx.drawImage(logoImg, (logoImg.naturalWidth - side) / 2, (logoImg.naturalHeight - side) / 2, side, side, from, foot - LOGO / 2, LOGO, LOGO);
      ctx.restore();
      from += LOGO + 12;
    }
    ctx.textBaseline = "middle";
    ctx.font = display(26);
    ctx.fillText(lines(ctx, name, left + wide - 24 - from, 1)[0] ?? "", from, foot);
  });
  return new Promise((done, fail) => canvas.toBlob((blob) => (blob ? done(blob) : fail(new Error("no picture"))), fine ? "image/jpeg" : "image/png", 0.92));
}
