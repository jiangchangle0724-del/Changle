import { bagsOf } from "./party";
import { askedOf } from "./present";
import { clockOf } from "./slots";
import { lineAmount } from "./money";
import { dialled } from "./phone";
import { dueOf } from "./summary";
import { vancouverClock } from "./time";
import { priceUnit, quantity, type How, type OfferBook, type Order, type OrderStatus, type Unit } from "./types";
import { mealText } from "./meal";

/** The words the file is written in (the page gives them in the reader's language). */
export interface CsvWords {
  /** The column names, in the order of the exported fields. */
  headers: readonly string[];
  status: Record<OrderStatus, string>;
  /** pickup, delivery to an area, or by post */
  how: Record<How | "post", string>;
  unit: Record<Unit, string>;
  /** What a ticked box says: "是", "yes". */
  yes: string;
  /** 税和小费 (T73): the names of the GST, PST and tip columns, there before what's to collect when an order has any */
  taxes?: readonly string[];
}

/** Where the GST, PST and tip columns go: before what's to collect (after what was given back). */
const TAX_AT = 19;

const money = (cents: number): string => (cents / 100).toFixed(2);

/** Treat buyer and merchant text as data when a spreadsheet opens it. */
const text = (value: string): string => /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;

function field(value: string): string {
  return /[,"\n\r]|^ | $/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}

// (A spreadsheet takes a cell of digits for an amount: a parcel's sixteen became 7.3E+15, its last one gone when the file was
// saved; the order 7E2345 was seven and two thousand zeros. Written apart, they're words, and read the same.)
/** A parcel's number: in fours, as it's printed. */
const parcel = (value: string): string => (/^\d{12,}$/.test(value) ? value.replace(/(?!^)(?=(?:\d{4})+$)/g, " ") : text(value));
/** An order's code. (Looked for with the space in it, it's found: ids.ts tidyOrderCode.) */
const codeCell = (code: string): string => (/^\d+E\d+$/.test(code) ? `${code.slice(0, 3)} ${code.slice(3)}` : code);

function phone(value: string): string {
  const digits = value.replace(/\D/g, "");
  if (digits.length === 10) return `${digits.slice(0, 3)}-${digits.slice(3, 6)}-${digits.slice(6)}`;
  const china = /^\+86(1\d\d)(\d{4})(\d{4})$/.exec(dialled(digits));
  if (china) return `86-${china.slice(1).join("-")}`;
  if (digits.length === 11 && digits.startsWith("1")) return `1-${digits.slice(1, 4)}-${digits.slice(4, 7)}-${digits.slice(7)}`;
  return digits.length > 11 ? `${digits.slice(0, -10)}-${digits.slice(-10, -7)}-${digits.slice(-7, -4)}-${digits.slice(-4)}` : digits;
}

/** What was asked for with an order; who it's for with the card, where it's a gift (送礼物, T158); and whose is what, where several people filled it (一起点, T169). */
const noteOf = (order: Order): string => [bagsOf(order).length > 1 && bagsOf(order).map(({ name, lines }) => `${name}: ${lines.map((line) => `${line.name} ×${quantity(line.unit, line.qty)}`).join(", ")}`).join("; "), order.to && [order.to.name, phone(order.to.phone)].filter(Boolean).join(" "), order.to?.words, askedOf(order)].filter(Boolean).join(" · ");

/** The orders of a group buy as the text of a CSV file. */
export function ordersCsv(book: OfferBook, orders: readonly Order[], words: CsvWords): string {
  const standing = orders.filter((order) => order.status !== "cancelled").sort((a, b) => a.seq - b.seq);
  // (税和小费, T73: their columns only where an order has any)
  const taxed = !!words.taxes && standing.some((order) => order.gst || order.pst || order.tip);
  const rows: string[][] = [taxed ? [...words.headers.slice(0, TAX_AT), ...words.taxes!, ...words.headers.slice(TAX_AT)] : [...words.headers]];
  for (const order of standing) {
    const place = order.how === "pickup"
      ? book.points.find((point) => point.id === order.pickupId)?.name ?? ""
      : book.rules.find((rule) => rule.id === order.ruleId)?.label ?? "";
    order.lines.forEach((line, at) => {
      rows.push([
        String(order.seq), codeCell(order.code), words.status[order.status], text(order.name),
        ...(at === 0 ? [phone(order.phone), text(order.wechat), words.how[order.how === "delivery" && book.rules.find((rule) => rule.id === order.ruleId)?.kind === "post" ? "post" : order.how], text(place), text(order.how === "delivery" ? order.address : ""), text(noteOf(order))] : Array<string>(6).fill("")),
        // (a 套餐 with what's in it, as it was ordered)
        text(line.meal?.length ? `${line.name} (${mealText(line.meal)})` : line.name), words.unit[line.unit], line.unit === "g" ? `${money(line.price)}/${priceUnit(line.unit)}` : money(line.price), quantity(line.unit, line.qty),
        line.actual === null ? "" : quantity(line.unit, line.actual), money(lineAmount(line.price, line.actual ?? line.qty)),
        // (what deals took off: 满减 and a code, src/engine/deals.ts; what the shop gave back for a problem, 退款入账; 税和小费, T73; what's to collect is after all of them)
        ...(at === 0 ? [money(order.fee), order.off ? money(order.off) : "", order.refunded ? money(order.refunded) : ""] : Array<string>(3).fill("")),
        ...(taxed ? (at === 0 ? [order.gst ? money(order.gst) : "", order.pst ? money(order.pst) : "", order.tip ? money(order.tip) : ""] : Array<string>(3).fill("")) : []),
        ...(at === 0 ? [money(dueOf(order)), order.paidAt !== null ? words.yes : "", order.pickedAt !== null ? words.yes : "", parcel(order.track), vancouverClock(order.createdAt), order.slotAt != null && order.slotEnd != null ? `${vancouverClock(order.slotAt)}–${clockOf(order.slotEnd, "zh")}` : ""] : Array<string>(6).fill("")),
      ]);
    });
  }
  return "\uFEFF" + rows.map((row) => row.map(field).join(",") + "\r\n").join("");
}
