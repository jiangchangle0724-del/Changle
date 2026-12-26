// 袋子标签 (T142), drawn: a page of them, to look at (PNG) or for the printer (`fine`: twice the dots, a JPEG that goes in
// the PDF, client/pdf.ts). Black on white only, since most of them come out of a label printer or a laser. What's on one:
// its number as large as it goes, whose it is, what's still owed, where and when it goes, what's in it and what the buyer
// wrote. The small one (2 by 4 inches) makes its goods smaller before it leaves any out.
import { onPage, PAPERS, type PaperKind } from "../../engine/labels";
import { lines, look, rounded } from "./brush";

export interface Label {
  no: string;
  name: string;
  /** the end of their phone number */
  tail: string;
  code: string;
  /** "自提 · 本拿比 · 周六 2–5pm" */
  where: string;
  goods: { name: string; qty: string }[];
  note: string;
  /** "未付 $38.00", in black where it's owed; "" on the bags of an order after its first */
  pay: string;
  owed: boolean;
}

/** Dots to an inch, looked at. */
export const LABEL_DOTS = 150;
type Ctx = CanvasRenderingContext2D;
type Look = ReturnType<typeof look>;
type Font = (size: number) => string;

/** As much of it as fits on one line, in the letters set now: cut anywhere, "…" after it. */
function cut(ctx: Ctx, text: string, width: number): string {
  if (ctx.measureText(text).width <= width) return text;
  const all = [...text];
  while (all.length && ctx.measureText(`${all.join("").trimEnd()}…`).width > width) all.pop();
  return `${all.join("").trimEnd()}…`;
}

/** What's in it: as large as all of it fits (`sizes`: letters and rows, the largest first), else as much as fits and how many more. */
function goods(ctx: Ctx, label: Label, x: number, y: number, w: number, bottom: number, font: Font, sizes: readonly (readonly [number, number])[], more: (n: number) => string) {
  const room = bottom - y;
  const [size, row] = sizes.find(([, high]) => label.goods.length * high <= room) ?? sizes[sizes.length - 1];
  const most = Math.max(1, Math.floor(room / row));
  const shown = label.goods.length > most ? label.goods.slice(0, most - 1) : label.goods;
  ctx.font = font(size);
  ctx.textBaseline = "middle";
  shown.forEach((good, n) => {
    const line = y + row * (n + 0.5);
    ctx.textAlign = "right";
    ctx.fillText(good.qty, x + w, line);
    const wide = ctx.measureText(good.qty).width;
    ctx.textAlign = "left";
    ctx.fillText(cut(ctx, good.name, w - wide - 16), x, line);
  });
  if (shown.length < label.goods.length) ctx.fillText(more(label.goods.length - shown.length), x, y + row * (shown.length + 0.5));
}

/** What the buyer wrote, in a box at the foot: how high it is. */
function noteBox(ctx: Ctx, c: Look, label: Label, x: number, bottom: number, w: number, font: Font, size: number, most: number): number {
  if (!label.note) return 0;
  ctx.font = font(size);
  const said = lines(ctx, label.note, w - size, most);
  const high = said.length * size * 1.35 + size * 0.7;
  ctx.strokeStyle = c.night;
  ctx.lineWidth = 2;
  rounded(ctx, x + 1, bottom - high, w - 2, high - 1, 8);
  ctx.stroke();
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  said.forEach((line, n) => ctx.fillText(line, x + size / 2, bottom - high + size * 0.35 + size * 1.35 * (n + 0.5)));
  return high;
}

/** "未付 $38.00", its right edge at `right`: black where it's owed, an outline where it isn't. How wide it is. */
function payTag(ctx: Ctx, c: Look, label: Label, right: number, y: number, font: Font, size: number): number {
  if (!label.pay) return 0;
  ctx.font = font(size);
  const [w, h] = [ctx.measureText(label.pay).width + size, size * 1.7];
  rounded(ctx, right - w, y, w, h, size * 0.45);
  if (label.owed) {
    ctx.fillStyle = c.night;
    ctx.fill();
    ctx.fillStyle = c.paper;
  } else {
    ctx.strokeStyle = c.night;
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.fillStyle = c.night;
  }
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(label.pay, right - w / 2, y + h / 2 + 1);
  ctx.fillStyle = c.night;
  return w;
}

/** Its number, white on a black square. */
function number(ctx: Ctx, c: Look, label: Label, x: number, y: number, side: number, display: Font) {
  ctx.fillStyle = c.night;
  rounded(ctx, x, y, side, side, side * 0.14);
  ctx.fill();
  ctx.fillStyle = c.paper;
  let size = side * 0.68;
  ctx.font = display(size);
  size = Math.min(size, (size * side * 0.84) / Math.max(1, ctx.measureText(label.no).width));
  ctx.font = display(Math.floor(size));
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(label.no, x + side / 2, y + side / 2 + size * 0.05);
  ctx.fillStyle = c.night;
}

/** A name on one line, the end of the phone number after it: a long one in smaller letters before any of it is cut. */
function who(ctx: Ctx, label: Label, x: number, y: number, w: number, display: Font, body: Font, size: number) {
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  const small = size * 0.62;
  ctx.font = body(small);
  const tail = label.tail && label.name ? ctx.measureText(label.tail).width + small * 0.5 : 0;
  const whole = label.name || label.tail;
  ctx.font = display(size);
  ctx.font = display(Math.max(Math.round(size * 0.6), Math.min(size, Math.floor((size * (w - tail)) / Math.max(1, ctx.measureText(whole).width)))));
  const name = cut(ctx, whole, w - tail);
  ctx.fillText(name, x, y);
  const wide = ctx.measureText(name).width;
  if (!tail) return;
  ctx.font = body(small);
  ctx.fillText(label.tail, x + wide + small * 0.5, y);
}

const rule = (ctx: Ctx, x: number, y: number, w: number) => ctx.fillRect(x, y, w, 2);

export async function drawLabels({ kind, labels, page, used, shop, more, fine = false }: { kind: PaperKind; labels: readonly Label[]; page: number; used: number; shop: string; /** "还有 3 样" */ more: (n: number) => string; fine?: boolean }): Promise<Blob> {
  const c = look();
  const paper = PAPERS[kind];
  const scale = fine ? 2 : 1;
  const [pageW, pageH] = paper.page.map((inches) => Math.round(inches * LABEL_DOTS));
  const [w, h] = paper.size.map((inches) => inches * LABEL_DOTS);
  const display: Font = (size) => `800 ${size}px ${c.display}`;
  const body: Font = (size) => `700 ${size}px ${c.body}`;
  const here = onPage(kind, labels.length, page, used).map(({ nth, x, y }) => ({ label: labels[nth], x: x * LABEL_DOTS, y: y * LABEL_DOTS }));
  // (the letters these pages need, of a font that comes in parts)
  const all = here.map(({ label }) => [label.name, label.where, label.note, label.pay, ...label.goods.map((good) => good.name + good.qty)].join("")).join("") + shop + more(1);
  await Promise.allSettled([document.fonts.load(display(40), all + "0123456789"), document.fonts.load(body(24), all)]);
  const canvas = document.createElement("canvas");
  canvas.width = pageW * scale;
  canvas.height = pageH * scale;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("no canvas");
  ctx.scale(scale, scale);
  ctx.fillStyle = c.paper;
  ctx.fillRect(0, 0, pageW, pageH);
  for (const { label, x: left, y: top } of here) {
    if (kind === "plain") {
      // where to cut
      ctx.save();
      ctx.strokeStyle = c.night;
      ctx.globalAlpha = 0.4;
      ctx.setLineDash([8, 8]);
      ctx.strokeRect(left, top, w, h);
      ctx.restore();
    }
    ctx.fillStyle = c.night;
    if (kind === "roll") {
      const PAD = 34;
      const [x, y, wide] = [left + PAD, top + PAD, w - PAD * 2];
      number(ctx, c, label, x, y, 180, display);
      who(ctx, label, x + 204, y + 62, wide - 204, display, body, 50);
      const tag = body(30);
      ctx.font = tag;
      payTag(ctx, c, label, x + 204 + ctx.measureText(label.pay).width + 30, y + 112, body, 30);
      ctx.font = body(28);
      ctx.textAlign = "left";
      ctx.textBaseline = "alphabetic";
      const where = lines(ctx, label.where, wide, 4);
      where.forEach((line, n) => ctx.fillText(line, x, y + 232 + n * 38));
      const under = y + 232 + (where.length - 1) * 38 + 22;
      rule(ctx, x, under, wide);
      const foot = top + h - PAD;
      ctx.font = body(24);
      ctx.fillText(label.code, x, foot);
      ctx.textAlign = "right";
      ctx.fillText(cut(ctx, shop, wide - 160), x + wide, foot);
      const note = noteBox(ctx, c, label, x, foot - 40, wide, body, 26, 5);
      goods(ctx, label, x, under + 14, wide, foot - 40 - note - (note ? 14 : 0), body, [[40, 64], [32, 50], [26, 38], [20, 28]], more);
      continue;
    }
    const PAD = 24;
    const SIDE = 124;
    const [x, y] = [left + PAD, top + PAD];
    number(ctx, c, label, x, y, SIDE, display);
    ctx.textAlign = "center";
    ctx.textBaseline = "alphabetic";
    ctx.font = body(22);
    ctx.fillText(label.code, x + SIDE / 2, y + SIDE + 34);
    ctx.font = body(15);
    lines(ctx, shop, SIDE, 2).forEach((line, n) => ctx.fillText(line, x + SIDE / 2, y + SIDE + 64 + n * 20));
    const [from, wide] = [x + SIDE + 20, w - PAD * 2 - SIDE - 20];
    const tag = payTag(ctx, c, label, from + wide, y, body, 20);
    who(ctx, label, from, y + 29, wide - tag - 14, display, body, 34);
    ctx.font = body(19);
    const where = lines(ctx, label.where, wide, 2);
    where.forEach((line, n) => ctx.fillText(line, from, y + 62 + n * 25));
    const under = y + 62 + (where.length - 1) * 25 + 13;
    rule(ctx, from, under, wide);
    const foot = top + h - PAD;
    const note = noteBox(ctx, c, label, from, foot, wide, body, 17, 2);
    goods(ctx, label, from, under + 7, wide, foot - note - (note ? 6 : 0), body, [[23, 31], [18, 23], [14, 18]], more);
  }
  return new Promise((done, fail) => canvas.toBlob((blob) => (blob ? done(blob) : fail(new Error("no picture"))), fine ? "image/jpeg" : "image/png", 0.92));
}
