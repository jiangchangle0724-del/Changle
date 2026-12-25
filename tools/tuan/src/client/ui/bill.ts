// An order as a picture (T149): a receipt once it's paid, a bill until then. Whoever ordered in a chat gets it from the shop
// (it has the code the shop scans at pickup, until the goods are in their hands), and whoever ordered here keeps it for their
// books. So it has what a GST registrant's receipt is asked for (SOR/91-45, section 3: the shop's name, the date, the total;
// from $100 its GST number and the tax; from $500 the buyer's name, the terms and what each thing was), and PST on a line of
// its own, as B.C. asks. Drawn on the phone, as wide as a poster and as long as the order; its labels are in both languages.
import type { ShopCard } from "../../api";
import type { How, Unit } from "../../engine/types";
import { vancouverDay } from "../../engine/time";
import { GST_RATE, PST_RATE } from "../../engine/tax";
import { BILL_STRINGS } from "../i18n-bill";
import { amountOf, getLang, said as inWords, t } from "../i18n";
import { money, priceText } from "./common";
import { payWords } from "./owing";
import { deepen, lines, look, picture, rounded } from "./poster";

export interface BillOrder {
  code: string;
  /** its place in the list */
  seq: number;
  name: string;
  createdAt: number;
  /** when it was marked paid; `true`: paid, and nobody here knows when; null: not yet */
  paidAt: number | true | null;
  how: How;
  /** the pickup point's or the area's name, and the time booked, as words */
  where: string;
  lines: readonly { name: string; unit: Unit; qty: number; actual: number | null; price: number }[];
  /** cents: the goods as they stand, what each deal took off, and the rest of its sums */
  goods: number;
  fee: number;
  deals: readonly { words: string; cents: number }[];
  gst: number;
  pst: number;
  tip: number;
  rates?: { gst: number; pst: number };
  refunded: number;
  due: number;
}
export interface BillShop extends Pick<ShopCard, "name" | "pay" | "pays"> {
  /** its colour, as "#rrggbb", its logo, and how to reach it on one line */
  accent: string;
  logo: string | null;
  reach: string;
  demo: boolean;
}
export interface Bill {
  shop: BillShop;
  order: BillOrder;
  /** what the shop scans to hand it over, or "": it has been, or it's brought to them */
  scan: string;
}

const W = 1080;
const PAD = 72;
const LOGO = 112;
const QR = 236;
type Ctx = CanvasRenderingContext2D;
type Two = { zh: string; en: string };

/** A label in the reader's language, and in the other. */
const two = (key: keyof typeof BILL_STRINGS): [string, string] => {
  const { zh, en }: Two = BILL_STRINGS[key];
  return getLang() === "zh" ? [zh, en] : [en, zh];
};

/** How far down it goes, drawn as it's measured. */
function paint(ctx: Ctx, { shop, order, scan }: Bill, logo: HTMLImageElement | null, code: { size: number; data: boolean[][] } | null): number {
  const c = look();
  const display = (weight: number, size: number) => `${weight} ${size}px ${c.display}`;
  const body = (weight: number, size: number) => `${weight} ${size}px ${c.body}`;
  const right = W - PAD, wide = W - 2 * PAD;
  const said = (words: string, x: number, y: number, font: string, color: string, align: CanvasTextAlign = "left") => {
    [ctx.font, ctx.fillStyle, ctx.textAlign] = [font, color, align];
    ctx.fillText(words, x, y);
    return ctx.measureText(words).width;
  };
  /** a label in two languages, the second small beside it; how wide */
  const label = (key: keyof typeof BILL_STRINGS, x: number, y: number, size: number, weight = 600, color = c.text) => {
    const [first, second] = two(key);
    const at = said(first, x, y, body(weight, size), color);
    const small = Math.round(size * 0.76);
    return at + 12 + said(second, x + at + 12, y + (size - small) * 0.72, body(500, small), c.text2);
  };
  const rule = (y: number, dashed = false) => {
    ctx.strokeStyle = c.line;
    ctx.lineWidth = 3;
    ctx.setLineDash(dashed ? [4, 14] : []);
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(PAD, y);
    ctx.lineTo(right, y);
    ctx.stroke();
    ctx.setLineDash([]);
  };

  // the shop: a stroke of its colour, its logo (or its first letter), its name and how to reach it
  ctx.fillStyle = shop.accent;
  ctx.fillRect(0, 0, W, 20);
  let y = 20 + 56;
  ctx.save();
  ctx.beginPath();
  ctx.arc(PAD + LOGO / 2, y + LOGO / 2, LOGO / 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.clip();
  if (logo) {
    const side = Math.min(logo.naturalWidth, logo.naturalHeight);
    ctx.drawImage(logo, (logo.naturalWidth - side) / 2, (logo.naturalHeight - side) / 2, side, side, PAD, y, LOGO, LOGO);
  } else said([...shop.name.trim()][0] ?? "", PAD + LOGO / 2, y + 26, display(800, 60), c.night, "center");
  ctx.restore();
  const nameAt = PAD + LOGO + 28;
  ctx.font = display(800, 46);
  const called = lines(ctx, shop.name, right - nameAt, 2);
  let ny = y + (called.length > 1 || shop.reach ? 2 : 30);
  for (const line of called) {
    said(line, nameAt, ny, display(800, 46), c.text);
    ny += 58;
  }
  if (shop.reach) {
    ctx.font = body(500, 28);
    for (const line of lines(ctx, shop.reach, right - nameAt, 2)) {
      said(line, nameAt, ny, body(500, 28), c.text2);
      ny += 40;
    }
  }
  y = Math.max(y + LOGO, ny) + 40;

  // what it is, and whether it's paid
  const paid = order.paidAt !== null;
  const [title, other] = two(paid ? "rctReceipt" : "rctBill");
  const titled = said(title, PAD, y, display(800, 76), c.text);
  said(other, PAD + titled + 20, y + 36, body(600, 36), c.text2);
  const [stamp, stampToo] = two(paid ? "rctPaid" : "rctUnpaid");
  ctx.font = display(800, 34);
  const chip = `${stamp} ${stampToo}`;
  const chipWide = ctx.measureText(chip).width + 56;
  ctx.fillStyle = paid ? deepen(c.success, c.paper, 0.72) : deepen(c.gel, c.paper, 0.7);
  rounded(ctx, right - chipWide, y + 12, chipWide, 64, 32);
  ctx.fill();
  said(chip, right - chipWide / 2, y + 27, display(800, 34), c.night, "center");
  y += 128;
  if (shop.demo) {
    const [mine, theirs] = two("rctSample");
    ctx.fillStyle = deepen(c.gel, c.paper, 0.45);
    rounded(ctx, PAD, y, wide, 68, 20);
    ctx.fill();
    said(`${mine} · ${theirs}`, W / 2, y + 19, body(700, 28), c.night, "center");
    y += 68 + 36;
  }

  // whose, which and when
  const facts: [keyof typeof BILL_STRINGS, string][] = [
    ["rctNo", `${order.code} · #${order.seq}`],
    ["rctDate", vancouverDay(typeof order.paidAt === "number" ? order.paidAt : order.createdAt)],
    ...(order.name.trim() ? [["rctFor", order.name.trim()] as [keyof typeof BILL_STRINGS, string]] : []),
    ...(order.where ? [[order.how === "delivery" ? "rctDelivery" : "rctPickup", order.where] as [keyof typeof BILL_STRINGS, string]] : []),
  ];
  for (const [key, words] of facts) {
    label(key, PAD, y, 30, 500, c.text2);
    ctx.font = body(700, 32);
    for (const line of lines(ctx, words, wide - 300, 2)) {
      said(line, right, y - 1, body(700, 32), c.text, "right");
      y += 44;
    }
    y += 12;
  }
  y += 16;
  rule(y);
  y += 32;

  // what's in it: its name over how many at how much, and what it comes to
  for (const line of order.lines) {
    const many = line.actual ?? line.qty;
    ctx.font = body(700, 34);
    const names = lines(ctx, line.name, wide - 230, 3);
    said(money(Math.round((line.price * many) / 1000)), right, y, body(700, 34), c.text, "right");
    for (const name of names) {
      said(name, PAD, y, body(700, 34), c.text);
      y += 46;
    }
    // (as it's called in the reader's language, where the shop wrote it in the other)
    const called = inWords(line.name);
    if (called !== line.name) {
      ctx.font = body(600, 28);
      for (const name of lines(ctx, called, wide - 230, 2)) {
        said(name, PAD, y, body(600, 28), c.text);
        y += 40;
      }
    }
    said(`${amountOf(line.unit, many)} × ${priceText(line.price, line.unit)}`, PAD, y, body(500, 28), c.text2);
    y += 40 + 18;
  }
  y += 6;
  rule(y);
  y += 30;

  // its sums
  const sum = (key: keyof typeof BILL_STRINGS, amount: number, more = "") => {
    const at = label(key, PAD, y, 32);
    if (more) said(more, PAD + at + 14, y + 6, body(500, 26), c.text2);
    said(money(amount).replace("-", "−"), right, y, body(700, 34), c.text, "right");
    y += 54;
  };
  const only = (words: string, amount: number) => {
    ctx.font = body(600, 32);
    for (const [at, line] of lines(ctx, words, wide - 230, 2).entries()) {
      said(line, PAD, y, body(600, 32), c.text);
      if (!at) said(money(Math.abs(amount)).replace(/^/, amount < 0 ? "−" : ""), right, y, body(700, 34), c.text, "right");
      y += 46;
    }
    y += 8;
  };
  const extras = order.deals.length || order.fee || order.gst || order.pst || order.tip || order.refunded || order.how === "delivery";
  if (extras) {
    sum("rctGoods", order.goods);
    for (const deal of order.deals) only(deal.words, -deal.cents);
    if (order.fee) sum("rctFee", order.fee);
    const tax = shop.pays?.tax;
    if (order.gst) only(`GST ${(order.rates?.gst || GST_RATE) / 100}%${tax?.gstNo ? ` · ${tax.gstNo}` : ""}`, order.gst);
    if (order.pst) only(`PST ${(order.rates?.pst || PST_RATE) / 100}%${tax?.pstNo ? ` · ${tax.pstNo}` : ""}`, order.pst);
    if (order.tip) sum("rctTip", order.tip);
    if (order.refunded) {
      label("rctRefunded", PAD, y, 32);
      said(`−${money(order.refunded)}`, right, y, body(700, 34), c.text, "right");
      y += 54;
    }
    y += 6;
    rule(y, true);
    y += 30;
  }
  const [total, totalToo] = two("rctTotal");
  const at = said(total, PAD, y + 8, display(800, 48), c.text);
  said(totalToo, PAD + at + 16, y + 26, body(600, 30), c.text2);
  said(money(order.due), right, y, display(800, 64), c.text, "right");
  y += 104;

  // still to be paid: how
  const pay = paid ? "" : payWords(shop);
  if (pay) {
    ctx.font = body(600, 30);
    const how = pay.split("\n").flatMap((line) => lines(ctx, line, wide - 64, 3)).slice(0, 8);
    const high = 92 + how.length * 44;
    ctx.fillStyle = c.raised;
    rounded(ctx, PAD, y, wide, high, 28);
    ctx.fill();
    label("rctPay", PAD + 32, y + 26, 28, 500, c.text2);
    how.forEach((line, n) => said(line, PAD + 32, y + 74 + n * 44, body(600, 30), c.text));
    y += high + 40;
  }

  // the foot: what the shop scans, whose word it is, and where it was made
  rule(y, true);
  y += 40;
  const words = (x: number, top: number) => {
    const by = t("rctBy", { shop: shop.name });
    ctx.font = body(600, 28);
    let wy = top;
    for (const line of lines(ctx, by, right - x, 2)) {
      said(line, x, wy, body(600, 28), c.text2);
      wy += 40;
    }
    said(`${t("brand")} · ${location.host}/tuan`, x, wy, body(500, 26), c.text2);
    return wy + 38;
  };
  if (code) {
    ctx.fillStyle = c.paper;
    const cell = QR / code.size;
    ctx.fillStyle = c.night;
    code.data.forEach((row, r) => row.forEach((on, col) => on && ctx.fillRect(PAD + Math.floor(col * cell), y + Math.floor(r * cell), Math.ceil(cell), Math.ceil(cell))));
    const x = PAD + QR + 36;
    const [show, showToo] = two("rctShowIt");
    said(show, x, y + 6, body(800, 36), c.text);
    said(showToo, x, y + 56, body(500, 28), c.text2);
    words(x, y + 118);
    y += QR + 24;
  } else y = words(PAD, y) + 8;
  return y + PAD - 16;
}

/** The picture, as a PNG. */
export async function drawBill(bill: Bill): Promise<Blob> {
  const { shop, order, scan } = bill;
  const c = look();
  const words = [shop.name, shop.reach, order.name, order.where, payWords(shop), ...order.lines.map((line) => line.name), ...order.deals.map((deal) => deal.words), ...Object.values(BILL_STRINGS).flatMap(({ zh, en }) => [zh, en])].join("");
  const [logo, code] = await Promise.all([
    shop.logo ? picture(shop.logo) : null,
    scan ? import("uqr").then(({ encode }) => encode(scan, { ecc: "M", border: 0 })) : null,
    // (the fonts the page has, loaded for the words it draws)
    ...[[800, 46, c.display], [500, 28, c.body], [600, 30, c.body], [700, 34, c.body]].map(([weight, size, family]) => document.fonts.load(`${weight} ${size}px ${family}`, words).catch(() => undefined)),
  ]);
  const canvas = document.createElement("canvas");
  const start = () => {
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("no canvas");
    ctx.textBaseline = "top";
    ctx.fillStyle = c.paper;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    return ctx;
  };
  // (drawn twice: once to see how long it is)
  [canvas.width, canvas.height] = [W, 8];
  canvas.height = Math.ceil(paint(start(), bill, logo, code));
  paint(start(), bill, logo, code);
  return new Promise((done, fail) => canvas.toBlob((blob) => (blob ? done(blob) : fail(new Error("no picture"))), "image/png"));
}

