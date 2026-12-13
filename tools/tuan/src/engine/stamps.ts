// 集点卡 (Steve's "继续", 2026-12-04): a shop may give a coupon for every so many orders a phone
// number has had from it, as a tea shop's stamp card does. The merchant says how many orders fill a
// card, what its coupon takes off and from how much goods; an order counts once it's in the buyer's
// hands (handed over, not cancelled), from the day the card was started, and, where the merchant
// says so (Steve, 2026-12-13: not a $1 order), only from so much goods. A coupon goes on the next
// order at that shop, at its checkout, as the code 集点卡: one an order, checked by the order's phone
// number (src/engine/order.ts takeOrder, src/server/store.ts before).

import type { CodeDeal } from "./deals";
import { MONEY_MAX } from "./offer";

/** The code an order has when it uses a stamp card's coupon: no code a merchant makes can be it (src/engine/deals.ts CODE_RE). */
export const STAMP_CODE = "集点卡";
/** How many orders may fill a card. */
export const STAMP_NEED_MIN = 2;
export const STAMP_NEED_MAX = 20;

/** A shop's card: how many orders fill it, and its coupon (cents off, from so much goods; 0 for any). */
export interface StampTerms {
  need: number;
  off: number;
  min: number;
  /** an order counts only from this much goods (cents: after its deals and what was given back,
      delivery aside); absent for any order (src/server/store.ts STAMPS_OF) */
  each?: number;
}

/** A buyer's card at a shop: the orders toward the next coupon, and the coupons they have to use. */
export interface StampState {
  have: number;
  rewards: number;
}

const whole = (value: unknown, least: number, most: number): value is number => typeof value === "number" && Number.isInteger(value) && value >= least && value <= most;

/** A card as the merchant's page sends it: null for none (off), "bad" for one that doesn't hold (a coupon takes something off, and less than the goods it needs). */
export function readStampTerms(input: unknown): StampTerms | null | "bad" {
  if (input === null || input === undefined || input === "") return null;
  if (typeof input !== "object" || Array.isArray(input)) return "bad";
  const raw = input as Record<string, unknown>;
  const each = raw.each ?? 0;
  if (!whole(raw.need, STAMP_NEED_MIN, STAMP_NEED_MAX) || !whole(raw.off, 1, MONEY_MAX) || !whole(raw.min, 0, MONEY_MAX) || !whole(each, 0, MONEY_MAX)) return "bad";
  if (raw.min > 0 && raw.min <= raw.off) return "bad";
  return { need: raw.need, off: raw.off, min: raw.min, ...(each > 0 ? { each } : {}) };
}

/** A card as the database keeps it (JSON, "" for none): the same rules, and none for one that doesn't hold. */
export function stampTermsIn(kept: unknown): StampTerms | null {
  if (typeof kept !== "string" || !kept) return null;
  try {
    const terms = readStampTerms(JSON.parse(kept));
    return terms === "bad" ? null : terms;
  } catch {
    return null;
  }
}

/** Where a buyer stands, from the orders of theirs that count and the coupons they've used (on orders that stand). */
export function stampState(terms: StampTerms, stamps: number, used: number): StampState {
  const earned = Math.floor(stamps / terms.need);
  return { have: stamps - earned * terms.need, rewards: Math.max(0, earned - used) };
}

/** A card's coupon as an order applies it: a code deal like any other, its code 集点卡. */
export const stampDeal = (terms: StampTerms): CodeDeal => ({ kind: "code", code: STAMP_CODE, off: terms.off, percent: 0, min: terms.min, uses: null, once: false, shown: false });
