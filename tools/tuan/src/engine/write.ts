// 记一单 (T146, 2026-12-25): an order a shop got somewhere else (in a WeChat group, by phone, at the door), written down by
// its own people, so everything there is to make, pack and be paid for is on one list. It's checked and priced as a buyer's is
// (order.ts), but it's the shop's word: a list that has closed still takes it, a number isn't asked for, and nothing the shop
// asks of buyers (the least for delivery, the most a buyer may have, a time booked ahead) holds it to itself. What's on the
// shelf does: nobody can sell what isn't there. Pure rules; the server keeps it (src/server/write.ts).
import type { Applied } from "./deals";
import { lineAmount } from "./money";
import { takeOrder, type Refused, type Taken } from "./order";
import { slotDays, type SlotDay } from "./slots";
import { taxesOf } from "./tax";
import type { How, OfferBook } from "./types";

/** A list that closed longer ago than this isn't offered any more. */
export const WRITE_AFTER = 14 * 86_400_000;

/** What the page sends. */
export interface WriteInput {
  lines: { itemId: string; qty: number }[];
  name: string;
  /** "" where the shop has none: nobody but the shop sees the order then */
  phone: string;
  wechat: string;
  how: How;
  pickupId?: string;
  ruleId?: string;
  address: string;
  /** 预约时间: a time of the list's own, or null for none */
  slot: number | null;
  note: string;
  /** cents the shop takes off besides its deals */
  less: number;
  paid: boolean;
  handed: boolean;
}

export interface Written {
  ok: true;
  taken: Taken;
  paid: boolean;
  handed: boolean;
}

/** Digits a phone number can be, for the check alone: none of it is kept. */
const NO_NUMBER = "0000000000";

/** The list as it is for the shop itself. */
function forShop(book: OfferBook, now: number, timed: boolean): OfferBook {
  const { shop, offer, items, rules } = book;
  return {
    ...book,
    shop: { ...shop, status: "live", away: null },
    offer: { ...offer, status: "open", opensAt: null, closesAt: now + 1, slots: timed && offer.slots ? { ...offer.slots, lead: 0 } : null },
    items: items.map((item) => ({ ...item, perBuyer: null })),
    // (mailed: the shop knows whether the address is whole)
    rules: rules.map((rule) => ({ ...rule, kind: "area" as const, min: 0 })),
  };
}

/** The times it may be put at: every one from now on, whether they're full or not. */
export const writeDays = (book: Pick<OfferBook, "offer">, now: number): SlotDay[] | null => (book.offer.slots ? slotDays({ ...book.offer.slots, lead: 0 }, now, new Map()) : null);

/** What was written down, checked against the list as it stands, and priced: its deals, then what the shop takes off besides, then the taxes on what's left. */
export function writeOrder(input: unknown, book: OfferBook, now: number): Written | Refused {
  const bad = { ok: false, error: "bad" } as const;
  if (!input || typeof input !== "object" || Array.isArray(input)) return bad;
  const raw = input as Record<string, unknown>;
  const { less = 0, paid = false, handed = false } = raw;
  if (typeof paid !== "boolean" || typeof handed !== "boolean" || typeof less !== "number" || !Number.isInteger(less) || less < 0) return bad;
  const none = raw.phone === undefined || (typeof raw.phone === "string" && !raw.phone.trim());
  const got = takeOrder(
    { name: raw.name, phone: none ? NO_NUMBER : raw.phone, wechat: raw.wechat, note: raw.note, lines: raw.lines, how: raw.how, pickupId: raw.pickupId, ruleId: raw.ruleId, address: raw.address, ...(raw.slot == null ? {} : { slot: raw.slot }) },
    forShop(book, now, raw.slot != null),
    now,
  );
  if (!got.ok) return got;
  if (less > got.goods - got.off) return { ok: false, error: "less" };
  const deals: Applied[] = less ? [...got.deals, { kind: "shop", code: "", name: "", min: 0, off: less, percent: 0, cents: less }] : got.deals;
  const off = got.off + less;
  return {
    ok: true,
    paid,
    handed,
    taken: {
      ...got,
      ...(none ? { phone: "", phoneKey: "" } : {}),
      rule: got.rule && (book.rules.find((rule) => rule.id === got.ruleId) ?? null),
      deals,
      off,
      ...taxesOf(got.lines.map((line) => ({ amount: lineAmount(line.price, line.qty), taxed: line.taxed ?? 0 })), off, got.fee, got.rates),
    },
  };
}
