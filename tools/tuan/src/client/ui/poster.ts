// Pictures the merchant's pages draw besides what's sent on (that's flyer.ts): the week's cover for 小红书 (Weekly.tsx), the
// sign with a code for a door (BookSetup.tsx), the tables' codes to print (TableSetup.tsx). Drawn on their own phone or
// computer, from the page's colours and fonts; nothing is sent anywhere.

import { codeOn, deepen, fill, inRound, lines, look, picture, rounded, scanned, through } from "./brush";

const W = 1080;
const H = 1440;
const PAD = 72;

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
    inRound(ctx, logoImg, PAD + LOGO / 2, PAD + LOGO / 2, LOGO / 2);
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
  codeOn(ctx, scanned(link), cx + (CARD - QR) / 2, y + (CARD - QR) / 2, QR, c.night);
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
    const [cx, cy] = [left + wide - CARD - 24, top + 24];
    ctx.fillStyle = c.paper;
    rounded(ctx, cx, cy, CARD, CARD, 28);
    ctx.fill();
    codeOn(ctx, scanned(one.link, "qr"), cx + 20, cy + 20, CARD - 40, c.night);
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
      inRound(ctx, logoImg, from + LOGO / 2, foot, LOGO / 2);
      from += LOGO + 12;
    }
    ctx.textBaseline = "middle";
    ctx.font = display(26);
    ctx.fillText(lines(ctx, name, left + wide - 24 - from, 1)[0] ?? "", from, foot);
  });
  return new Promise((done, fail) => canvas.toBlob((blob) => (blob ? done(blob) : fail(new Error("no picture"))), fine ? "image/jpeg" : "image/png", 0.92));
}
