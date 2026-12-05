// 商家发券 (Steve's "继续", 2026-12-04): a shop sends its past buyers a coupon (店铺券), as a delivery
// app's store sends its regulars one. The merchant picks who (everyone who bought, those who came
// back, those of the last 30 days), what it takes off, from how much, for how long, and a line to
// say with it; each of those phone numbers gets one. It's on 我的券 for a phone that holds an order
// of that number at the shop, and a next order there uses it as the code 店铺券: one an order, once,
// checked by the order's number and that order (src/engine/order.ts takeOrder, src/server/store.ts).

import type { CodeDeal } from "./deals";
import { MONEY_MAX } from "./offer";
import { cleanLine } from "./text";
import { vancouverDay, vancouverTime } from "./time";

/** The code an order has when it uses a shop's coupon: no code a merchant makes can be it (src/engine/deals.ts CODE_RE). */
export const GIFT_CODE = "店铺券";
/** Who a shop sends to: everyone who has an order that stands, those with two or more, those with one in the last GIFT_RECENT_DAYS. */
export type GiftWho = "all" | "again" | "recent";
export const GIFT_WHO: readonly GiftWho[] = ["all", "again", "recent"];
/** Or the numbers the merchant picked from its customers (顾客名单): their keys, the last ten digits. */
export type GiftTo = GiftWho | "picked";
const KEY_RE = /^\d{10}$/;
export const GIFT_RECENT_DAYS = 30;
/** How long a coupon may be good for, in days. */
export const GIFT_DAYS = [7, 14, 30] as const;
export const GIFT_NOTE_MAX = 60;
/** The most numbers one sending reaches (the latest buyers first), and the sendings a shop may make in a day. */
export const GIFT_TO_MAX = 500;
export const GIFT_SENDS_A_DAY = 3;

/** A sending as the merchant's sheet sends it. */
export interface GiftTerms {
  who: GiftTo;
  /** with "picked", the numbers (keys), each once */
  phones: string[];
  /** cents off, and from how much goods (0: any) */
  off: number;
  min: number;
  days: number;
  note: string;
}

/** A buyer's coupon from a shop: what it takes off, from how much, until when, and the shop's line. */
export interface Gift {
  id: string;
  off: number;
  min: number;
  until: number;
  note: string;
}

const whole = (value: unknown, least: number, most: number): value is number => typeof value === "number" && Number.isInteger(value) && value >= least && value <= most;

/** A sending as it holds, or "bad": someone to send to, a coupon that takes something off (less than its minimum), for one of the lengths. */
export function readGift(input: unknown): GiftTerms | "bad" {
  if (!input || typeof input !== "object" || Array.isArray(input)) return "bad";
  const raw = input as Record<string, unknown>;
  const picked = raw.who === "picked";
  if (!picked && !GIFT_WHO.includes(raw.who as GiftWho)) return "bad";
  // (picked: one number or more, each a key, each once, GIFT_TO_MAX at most)
  const phones = picked ? raw.phones : [];
  if (!Array.isArray(phones) || (picked && (phones.length === 0 || phones.length > GIFT_TO_MAX || new Set(phones).size !== phones.length || !phones.every((one) => typeof one === "string" && KEY_RE.test(one))))) return "bad";
  if (!whole(raw.off, 1, MONEY_MAX) || !whole(raw.min, 0, MONEY_MAX) || (raw.min > 0 && raw.min <= raw.off)) return "bad";
  if (!(GIFT_DAYS as readonly unknown[]).includes(raw.days)) return "bad";
  if (raw.note !== undefined && typeof raw.note !== "string") return "bad";
  // (a line, cut to its length; none is fine)
  const note = cleanLine(raw.note ?? "", GIFT_NOTE_MAX) ?? "";
  return { who: raw.who as GiftTo, phones: phones as string[], off: raw.off, min: raw.min, days: raw.days as number, note };
}

/** When a coupon sent now for so many days runs out: the end of that day on Vancouver's clock (a coupon is good through its last day). */
export const giftUntil = (now: number, days: number): number => vancouverTime(vancouverDay(now + days * 86_400_000), 0, 0) + 86_400_000 - 1;

/** A shop's coupon as an order applies it: a code deal like any other, its code 店铺券. */
export const giftDeal = (gift: Pick<Gift, "off" | "min">): CodeDeal => ({ kind: "code", code: GIFT_CODE, off: gift.off, percent: 0, min: gift.min, uses: null, once: false, shown: false });
