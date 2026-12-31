// 有一样没货了 (T198): something in an order ran out after it was placed. Its shop takes it off, or some of it, or puts
// something else of its own in its place, and the rest goes ahead, as at Uber Eats and DoorDash; before, all it could do was
// call the whole order off. What an order comes to only ever goes down by it: the 满减 and the code they had stay theirs
// (they did order enough), delivery costs no more, what's put in is never dearer than what it stands in for, and the taxes
// and the tip follow. Where they've paid, what's too much is written down till the shop has given it back. Pure rules; the
// server keeps what was changed with the order (orders.short), and its lines, its sums and the shelf move together.
import { codeCents, type Applied } from "./deals";
import { amountText, finalGoods, goodsOf, lineAmount, MILLI, piecesOf, QTY_MAX } from "./money";
import { multiCents } from "./multi";
import { dueOf, owesBack, taxesNow } from "./summary";
import { cleanLines } from "./text";
import { fullName, weighed, type Item, type Order, type OrderLine, type Unit } from "./types";

/** 万一没货 (T199): what a buyer would like then, said as they ordered: to be asked ("", as most), to go without it, something like it, or none of the order. */
export const IF_OUT = ["", "drop", "swap", "cancel"] as const;
export type IfOut = (typeof IF_OUT)[number];
export const readIfOut = (input: unknown): IfOut => IF_OUT.find((one) => one === input) ?? "";

/** A line of the shop's own to whoever ordered: no more than this. */
export const SHORT_WORDS = 200;
/** As many lines as an order has, and no more changes kept than that (of an order changed again and again, the latest). */
const LINES_KEPT = 60;

/** One good of the order: how much of it there was, and how much there is; and what was put in its place. */
export interface ShortLine {
  itemId: string;
  name: string;
  unit: Unit;
  was: number;
  now: number;
  put?: { itemId: string; name: string; unit: Unit; qty: number };
}
/** What a shop changed in an order since its buyer last did; for one that was paid for and called off, only what's to be given back (`calledOff`). */
export interface Short {
  at: number;
  words: string;
  lines: ShortLine[];
  /** cents: what it came to before, and what it comes to */
  was: number;
  now: number;
  /** paid for already: the cents to give back, and when the shop said it had */
  back?: number;
  backAt?: number;
}

/** What the shop's phone sends: how much of each there still is (none, or fewer), something in its place, a line with it. */
export interface ShortAsk {
  lines: { itemId: string; qty: number; put?: { itemId: string; qty: number } }[];
  words: string;
  /** there's no more of it: what comes off isn't put back on the shelf, and nobody else can order it */
  out: boolean;
}

const amount = (v: unknown): v is number => typeof v === "number" && Number.isInteger(v) && v >= 0 && v <= QTY_MAX;
/** As sent, or null for what isn't one. Whether it goes with the order is `shorten`'s to say. */
export function readShort(input: { lines?: unknown; words?: unknown; out?: unknown }): ShortAsk | null {
  if (!Array.isArray(input.lines) || !input.lines.length || input.lines.length > LINES_KEPT) return null;
  const seen = new Set<string>();
  const lines: ShortAsk["lines"] = [];
  for (const one of input.lines as unknown[]) {
    const { itemId, qty, put } = (one && typeof one === "object" ? one : {}) as Record<string, unknown>;
    if (typeof itemId !== "string" || seen.has(itemId) || !amount(qty)) return null;
    seen.add(itemId);
    if (put === undefined || put === null) {
      lines.push({ itemId, qty });
      continue;
    }
    const other = put as Record<string, unknown>;
    if (typeof put !== "object" || typeof other.itemId !== "string" || !amount(other.qty) || !other.qty) return null;
    lines.push({ itemId, qty, put: { itemId: other.itemId, qty: other.qty } });
  }
  return { lines, words: cleanLines(input.words ?? "", SHORT_WORDS), out: input.out === true };
}

/** What can be put in: a good of the same list, at its price now. */
export type Shelf = Pick<Item, "id" | "name" | "variant" | "unit" | "price" | "meal"> & { taxed?: number };
/**
 * Whether `good` can stand in for so much of `line`: something counted for anything; something weighed only for what's
 * weighed the same way (nobody knows what it'll come to before it's on the scale).
 */
export const standsIn = (line: Pick<OrderLine, "itemId" | "unit">, good: Pick<Shelf, "id" | "unit">): boolean => good.id !== line.itemId && (!weighed(good.unit) || good.unit === line.unit);

/** What the shop's list of an order can't be: nothing changed, nothing left of it, not this order's, or not to be put in its place. */
export type ShortWhy = "none" | "all" | "bad" | "put";
export interface Shortened {
  ok: true;
  lines: OrderLine[];
  sums: Pick<Order, "goods" | "fee" | "final" | "off" | "deals" | "pieces"> & { gst: number; pst: number; tip: number };
  short: Short;
  /** what moves on the shelf: how much of each good the orders hold less (or, put in, more) */
  shelf: { id: string; sold: number }[];
}

/** What the deals of an order still take off it: 多件优惠 as many of the good as there are now, a share of what's left, and the rest whole. */
function dealsLeft(deals: readonly Applied[], lines: readonly OrderLine[]): { off: number; deals: Applied[] } {
  const goods = goodsOf(lines);
  const multi = deals.filter((deal) => deal.kind === "multi").flatMap((deal) => {
    const line = lines.find((one) => one.name === deal.name);
    const cents = line ? multiCents({ n: deal.min, pct: deal.percent }, line.price, line.qty) : 0;
    return cents > 0 ? [{ ...deal, cents: Math.min(cents, deal.cents) }] : [];
  });
  const after = goods - multi.reduce((sum, deal) => sum + deal.cents, 0);
  let left = after;
  const kept = [...multi];
  for (const deal of deals) {
    if (deal.kind === "multi") continue;
    const cents = Math.min(deal.kind === "code" && deal.percent ? codeCents(deal, after) : deal.off || deal.cents, left);
    left -= cents;
    if (cents > 0) kept.push({ ...deal, cents });
  }
  return { off: goods - left, deals: kept };
}

/** An order as it stands once some of it isn't there. `goods`: what its list has, for what's put in. */
export function shorten(order: Order, ask: ShortAsk, goods: ReadonlyMap<string, Shelf>, now: number): Shortened | { ok: false; why: ShortWhy } {
  const changed = new Map(ask.lines.map((one) => [one.itemId, one]));
  if (ask.lines.some(({ itemId }) => !order.lines.some((line) => line.itemId === itemId))) return { ok: false, why: "bad" };
  const said: ShortLine[] = [];
  const shelf = new Map<string, number>();
  const move = (id: string, by: number) => shelf.set(id, (shelf.get(id) ?? 0) + by);
  const lines: OrderLine[] = [];
  const put: { line: OrderLine; most: number }[] = [];
  for (const line of order.lines) {
    const one = changed.get(line.itemId);
    if (!one || one.qty === line.qty) {
      if (one?.put) return { ok: false, why: "bad" };
      lines.push(line);
      continue;
    }
    // (what's weighed is there or it isn't: less of it is the scale's to say. What's counted goes by whole ones)
    if (one.qty > line.qty || (weighed(line.unit) ? one.qty > 0 : one.qty % MILLI !== 0)) return { ok: false, why: "bad" };
    move(line.itemId, one.qty - line.qty);
    if (one.qty) lines.push({ ...line, qty: one.qty });
    const gone = lineAmount(line.price, line.actual ?? line.qty) - lineAmount(line.price, one.qty);
    const good = one.put && goods.get(one.put.itemId);
    if (one.put) {
      if (!good || !standsIn(line, good) || changed.has(good.id)) return { ok: false, why: "put" };
      if (weighed(good.unit) ? one.put.qty > line.qty - one.qty : one.put.qty % MILLI !== 0) return { ok: false, why: "put" };
      const price = weighed(good.unit) ? Math.min(good.price, line.price) : Math.min(good.price, Math.floor((gone * MILLI) / one.put.qty));
      put.push({ line: { itemId: good.id, name: fullName(good), unit: good.unit, price, qty: one.put.qty, actual: null, ...(good.meal?.length ? { meal: good.meal } : {}), ...(good.taxed ? { taxed: good.taxed } : {}) }, most: gone });
      move(good.id, one.put.qty);
    }
    said.push({ itemId: line.itemId, name: line.name, unit: line.unit, was: line.qty, now: one.qty, ...(one.put && good ? { put: { itemId: good.id, name: fullName(good), unit: good.unit, qty: one.put.qty } } : {}) });
  }
  if (!said.length) return { ok: false, why: "none" };
  for (const { line, most } of put) {
    // (more of a good that's in it already is so much more of that line, at its price)
    const there = lines.findIndex((one) => one.itemId === line.itemId);
    if (there < 0) lines.push(line);
    else if (weighed(line.unit) || lineAmount(lines[there].price, line.qty) > most || lines[there].qty + line.qty > QTY_MAX) return { ok: false, why: "put" };
    else lines[there] = { ...lines[there], qty: lines[there].qty + line.qty };
  }
  if (!lines.length) return { ok: false, why: "all" };

  const was = dueOf(order);
  const base = Math.max(1, order.goods - order.off);
  const sumsOf = (all: OrderLine[]): Shortened["sums"] => {
    const { off, deals } = dealsLeft(order.deals, all);
    const total = finalGoods(all);
    const goodsNow = goodsOf(all);
    const tip = Math.min(order.tip ?? 0, Math.round(((order.tip ?? 0) * Math.max(0, goodsNow - off)) / base));
    return { goods: goodsNow, fee: order.fee, final: total === null ? null : total + order.fee, off, deals, pieces: piecesOf(all), tip, ...taxesNow({ rates: order.rates, off, fee: order.fee, lines: all }) };
  };
  let sums = sumsOf(lines);
  // (what's put in may be taxed where the other wasn't: then it's that much cheaper, so that it all comes to no more than it did)
  const added = new Set(put.map(({ line }) => line.itemId).filter((id) => !order.lines.some((line) => line.itemId === id)));
  for (let tries = 0; added.size && dueOf({ ...sums, lines, refunded: order.refunded }) > was && tries < 200; tries++) {
    for (const [at, line] of lines.entries()) if (added.has(line.itemId) && line.price > 0) lines[at] = { ...line, price: Math.floor(line.price * 0.99) };
    sums = sumsOf(lines);
  }
  const due = dueOf({ ...sums, lines, refunded: order.refunded });
  const before = order.short;
  const back = order.paidAt === null ? 0 : (before?.back && !before.backAt ? before.back : 0) + Math.max(0, was - due);
  return {
    ok: true,
    lines,
    sums,
    short: { at: now, words: ask.words || (before?.words ?? ""), lines: [...(before?.lines ?? []), ...said].slice(-LINES_KEPT), was: before?.was ?? was, now: due, ...(back ? { back } : {}) },
    shelf: [...shelf].map(([id, sold]) => ({ id, sold })),
  };
}

/** One that was paid for and is called off: all it came to is to be given back, with what was still to be before (or, weighed again since, what they had paid, T204); null where nothing is. */
export function calledOff(order: Order, now: number): Short | null {
  const due = dueOf(order);
  const back = order.paidAt === null && order.had ? order.had.cents : owesBack(order) + (order.paidAt === null ? 0 : due);
  return back ? { at: now, words: "", lines: order.short?.lines ?? [], was: order.short?.was ?? due, now: 0, back } : null;
}

/** What was changed, as the database keeps it with its order (JSON), read back; null for none. */
export function shortIn(kept: unknown): Short | null {
  if (typeof kept !== "string" || !kept) return null;
  try {
    const raw = JSON.parse(kept) as Partial<Short>;
    return typeof raw.at === "number" && Array.isArray(raw.lines) && (raw.lines.length || raw.back) ? (raw as Short) : null;
  } catch {
    return null;
  }
}
/** The latest of it for the order's timeline, in no language: "韭菜水饺 2 → 0 + 三鲜水饺 2". `before`: what had been changed already. */
export const shortNote = (short: Short | undefined, before?: Short): string =>
  (short?.lines ?? []).slice(before?.lines.length ?? 0).map(({ name, was, now, put }) => `${name} ${amountText(was)} → ${amountText(now)}${put ? ` + ${put.name} ${amountText(put.qty)}` : ""}`).join(", ");
