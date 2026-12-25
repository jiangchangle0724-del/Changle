// Starting a group buy: the document a merchant sends, checked and tidied. Pure rules; the server
// gives the parts their ids and keeps them (src/server/store.ts).
import { readDeals, type Deal } from "./deals";
import { readWeekly, type KeptWeekly } from "./rolls";
import { readSlotPlan, type SlotPlan } from "./slots";
import { readMulti } from "./multi";
import { readSale } from "./sale";
import { PHOTO_RE } from "./ids";
import { MILLI, QTY_MAX } from "./money";
import { DOOR_MAX } from "./place";
import { cleanLine, cleanLines } from "./text";
import { isUnit, weighed, type WeightUnit, type DeliveryRule, type Item, type PickupPoint, type Roster } from "./types";

export const TITLE_MAX = 60;
export const OFFER_NOTE_MAX = 2000;
/** The merchant's line on when and where the goods that are in can be had. */
export const ARRIVED_NOTE_MAX = 200;
export const ITEMS_MAX = 200;
/** an option's name: "45cm", "薰衣草" */
export const VARIANT_MAX = 20;
/** A good's pictures after its first, at most. */
export const PHOTOS_MORE = 4;
export const PLACES_MAX = 12;
/** A group buy closes within this long of being made. */
export const OPEN_FOR_MAX_MS = 90 * 86_400_000;
/**
 * A shop's own goods (a group buy of the kind "store") never close of themselves: their closing time
 * is this, far ahead, a whole minute in Vancouver, so the editor's time field gives it back as it was.
 */
export const STORE_CLOSES = Date.UTC(2100, 0, 1, 8, 0);
export const STORE_TITLE = "店里的商品 · Our goods";
/** $10,000.00: the most one unit, a minimum or a delivery fee may be. */
export const MONEY_MAX = 1_000_000;
/** The most of one thing a group buy may list: 100,000 units. */
export const STOCK_MAX = 100_000 * MILLI;
/** Thousandths of the price unit, default first. */
export const WEIGHED_STEPS: Record<WeightUnit, readonly number[]> = {
  lb: [500, 250, 1000],
  kg: [500, 100, 250, 1000],
  g: [1000, 500, 2500, 5000],
  oz: [1000, 500, 2000, 4000],
};

export type NewItem = Omit<Item, "id" | "sold">;
/** `door` (门牌, T111): where exactly, told only on the ticket of whoever's order is confirmed; undefined: not said, so what's kept stays. */
export type NewPoint = Omit<PickupPoint, "id"> & { door?: string };
export type NewRule = Omit<DeliveryRule, "id">;

/** A group buy ready to keep. */
export interface NewOffer {
  title: string;
  note: string;
  closesAt: number;
  /** 定时开团 (src/engine/opens.ts): when it starts taking orders, as sent; none: as soon as it's put up */
  opensAt: number | null;
  roster: Roster;
  /** taking orders at once, or kept as a draft only the merchant sees */
  open: boolean;
  items: NewItem[];
  points: NewPoint[];
  rules: NewRule[];
  /** 满减 and codes (src/engine/deals.ts) */
  deals: Deal[];
  /** 预约时间 (src/engine/slots.ts), or none */
  slots: SlotPlan | null;
  /** 每周都开 (src/engine/rolls.ts), or none; and the first of the ones it comes after ("" or absent: it's the first) */
  weekly: KeptWeekly | null;
  series?: string;
}

export type OfferError =
  | "bad" // not a group buy at all
  | "title"
  | "closes" // no closing time, one already past, or one too far off
  | "opens" // 定时开团: an opening time that isn't a moment before the closing time
  | "items" // none, or too many
  | "item" // one of them is wrong (at: which, counting from 0)
  | "places" // nowhere to pick up and no delivery, or too many
  | "place" // one of them is wrong (at: which, pickup points first)
  | "deal" // a 满减 or a code is wrong, twice over, or one too many (at: which)
  | "slots"; // 预约时间 that don't hold

export type ReadOffer = { ok: true; offer: NewOffer } | { ok: false; error: OfferError; at?: number };

const whole = (v: unknown, min: number, max: number): v is number => typeof v === "number" && Number.isInteger(v) && v >= min && v <= max;
const record = (v: unknown): Record<string, unknown> | null => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : null);

function readItem(input: unknown): NewItem | null {
  const raw = record(input);
  if (!raw) return null;
  const name = cleanLine(raw.name, 60);
  if (!name || !whole(raw.price, 0, MONEY_MAX)) return null;
  const unit = raw.unit ?? "each";
  if (!isUnit(unit)) return null;
  const steps = weighed(unit) ? WEIGHED_STEPS[unit] : [MILLI];
  const step = raw.step ?? steps[0];
  if (typeof step !== "number" || !steps.includes(step)) return null;
  const stock = raw.stock ?? null;
  // (one that's kept, with an id: what's there now is in steps, and what's ordered may not be, where the step changed since: planEdit)
  if (stock !== null && (!whole(stock, 0, STOCK_MAX) || (stock % step !== 0 && typeof raw.id !== "string"))) return null;
  // one step is the least anyone can order, unless the merchant sets the bar higher (no less than a pound, say)
  const least = raw.least ?? step;
  if (!whole(least, step, QTY_MAX) || least % step !== 0) return null;
  const perBuyer = raw.perBuyer ?? null;
  if (perBuyer !== null && (!whole(perBuyer, least, QTY_MAX) || perBuyer % step !== 0)) return null;
  // an item that comes only by the case: a case holds whole steps, more than one
  const size = raw.case ?? null;
  if (size !== null && (!whole(size, step + 1, STOCK_MAX) || size % step !== 0)) return null;
  if (raw.photo != null && !(typeof raw.photo === "string" && PHOTO_RE.test(raw.photo))) return null;
  // its other pictures: names of pictures, none twice, not its first; with no first, the first of them is
  const more = raw.photos ?? [];
  if (!Array.isArray(more) || !more.every((one): one is string => typeof one === "string" && PHOTO_RE.test(one))) return null;
  const pictures = [...new Set([...(typeof raw.photo === "string" ? [raw.photo] : []), ...more])];
  if (pictures.length > 1 + PHOTOS_MORE) return null;
  // its price before: kept only above the price (one the price has risen past goes)
  const compareAt = raw.compareAt ?? null;
  if (compareAt !== null && !whole(compareAt, 1, MONEY_MAX)) return null;
  // 限时特价: kept only under the price (one the price has come down to goes)
  const sale = readSale(raw.sale);
  if (sale === undefined) return null;
  // 多件优惠: whole things only (one sent with a weighed good goes)
  const multi = readMulti(raw.multi);
  if (multi === undefined) return null;
  return {
    section: cleanLine(raw.section, 30) ?? "",
    name,
    variant: cleanLine(raw.variant, VARIANT_MAX) ?? "",
    detail: cleanLines(raw.detail, 300),
    // a picture the merchant's phone sent (POST /tuan/api/my/shops/<slug>/photos), by its name
    photo: pictures[0] ?? null,
    photos: pictures.slice(1),
    price: raw.price,
    compareAt: compareAt !== null && compareAt > raw.price ? compareAt : null,
    sale: sale !== null && sale.price < raw.price ? sale : null,
    multi: weighed(unit) ? null : multi,
    unit,
    step,
    least,
    stock,
    perBuyer,
    case: size,
    allergens: cleanLine(raw.allergens, 120) ?? "",
  };
}

function readPoint(input: unknown): NewPoint | null {
  const raw = record(input);
  const name = raw && cleanLine(raw.name, 40);
  return raw && name ? { name, address: cleanLines(raw.address, 200), hours: cleanLine(raw.hours, 120) ?? "", ...(raw.door === undefined ? {} : { door: cleanLines(raw.door, DOOR_MAX) }) } : null;
}

function readRule(input: unknown): NewRule | null {
  const raw = record(input);
  const label = raw && cleanLine(raw.label, 60);
  if (!raw || !label) return null;
  const min = raw.min ?? 0;
  const fee = raw.fee ?? 0;
  if (!whole(min, 0, MONEY_MAX) || !whole(fee, 0, MONEY_MAX)) return null;
  // free delivery from so much: only means something where there is a fee
  const freeFrom = raw.freeFrom ?? null;
  if (freeFrom !== null && !whole(freeFrom, 1, MONEY_MAX)) return null;
  return { kind: raw.kind === "post" ? "post" : "area", label, min, fee, freeFrom: fee > 0 ? freeFrom : null, hours: cleanLine(raw.hours, 120) ?? "" };
}

/** Check a group buy as a merchant sent it. */
export function readOffer(input: unknown, now: number): ReadOffer {
  const raw = record(input);
  if (!raw) return { ok: false, error: "bad" };
  const title = cleanLine(raw.title, TITLE_MAX);
  if (!title) return { ok: false, error: "title" };
  if (!whole(raw.closesAt, now + 1, now + OPEN_FOR_MAX_MS)) return { ok: false, error: "closes" };
  // 定时开团: none, or a moment before it closes (one already past just means it is open: src/engine/opens.ts)
  const opensAt = raw.opensAt ?? null;
  if (opensAt !== null && !whole(opensAt, 0, raw.closesAt - 1)) return { ok: false, error: "opens" };
  const roster = raw.roster ?? "names";
  if (roster !== "names" && roster !== "anon" && roster !== "off") return { ok: false, error: "bad" };

  if (!Array.isArray(raw.items) || raw.items.length === 0 || raw.items.length > ITEMS_MAX) return { ok: false, error: "items" };
  const items: NewItem[] = [];
  for (const [at, one] of raw.items.entries()) {
    const item = readItem(one);
    if (!item) return { ok: false, error: "item", at };
    items.push(item);
  }

  const rawPoints: unknown[] = Array.isArray(raw.points) ? raw.points : [];
  const rawRules: unknown[] = Array.isArray(raw.rules) ? raw.rules : [];
  if (rawPoints.length + rawRules.length === 0 || rawPoints.length > PLACES_MAX || rawRules.length > PLACES_MAX) return { ok: false, error: "places" };
  const points: NewPoint[] = [];
  for (const [at, one] of rawPoints.entries()) {
    const point = readPoint(one);
    if (!point) return { ok: false, error: "place", at };
    points.push(point);
  }
  const rules: NewRule[] = [];
  for (const [at, one] of rawRules.entries()) {
    const rule = readRule(one);
    if (!rule) return { ok: false, error: "place", at: rawPoints.length + at };
    rules.push(rule);
  }

  const deals = readDeals(raw.deals, MONEY_MAX);
  if (!Array.isArray(deals)) return { ok: false, error: "deal", at: deals.at };
  const slots = readSlotPlan(raw.slots);
  if (slots === "bad") return { ok: false, error: "slots" };
  const weekly = readWeekly(raw.weekly);
  if (weekly === "bad") return { ok: false, error: "bad" };
  return { ok: true, offer: { title, note: cleanLines(raw.note, OFFER_NOTE_MAX), closesAt: raw.closesAt, opensAt, roster, open: raw.open !== false, items, points, rules, deals, slots, weekly } };
}
