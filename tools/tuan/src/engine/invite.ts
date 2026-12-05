// 邀请有礼 (Steve's "继续", 2026-12-04): a shop may thank the buyer whose link (拼单) brought it a new
// customer, as a delivery app pays a referral once the friend's first trip is done. When the
// friend's first order at the shop is in their hands (handed over, not cancelled), the number whose
// order the link was gets a coupon (店铺券, src/engine/gifts.ts), good for so many days. Not for a
// number's own link, nor for a friend who had ordered there before; INVITE_GIFTS_MAX in
// INVITE_WINDOW_DAYS for one number at one shop (src/server/store.ts rewardInvite).

import { GIFT_DAYS } from "./gifts";
import { MONEY_MAX } from "./offer";

/** A shop's reward: cents off, from so much goods (0: any), good for so many days. */
export interface InviteTerms {
  off: number;
  min: number;
  days: number;
}

export const INVITE_GIFTS_MAX = 10;
export const INVITE_WINDOW_DAYS = 30;

/** The sending a reward is, one for each friend's order; and whether a sending is one. */
export const inviteBatch = (code: string): string => `invite:${code}`;
export const isInviteBatch = (batch: string): boolean => batch.startsWith("invite:");

const whole = (value: unknown, least: number, most: number): value is number => typeof value === "number" && Number.isInteger(value) && value >= least && value <= most;

/** A reward as the merchant's page sends it: null for none (off), "bad" for one that doesn't hold (it takes something off, less than its minimum, for one of the lengths). */
export function readInviteTerms(input: unknown): InviteTerms | null | "bad" {
  if (input === null || input === undefined || input === "") return null;
  if (typeof input !== "object" || Array.isArray(input)) return "bad";
  const raw = input as Record<string, unknown>;
  if (!whole(raw.off, 1, MONEY_MAX) || !whole(raw.min, 0, MONEY_MAX) || (raw.min > 0 && raw.min <= raw.off)) return "bad";
  if (!(GIFT_DAYS as readonly unknown[]).includes(raw.days)) return "bad";
  return { off: raw.off, min: raw.min, days: raw.days as number };
}

/** A reward as the database keeps it (JSON, "" for none): the same rules, and none for one that doesn't hold. */
export function inviteTermsIn(kept: unknown): InviteTerms | null {
  if (typeof kept !== "string" || !kept) return null;
  try {
    const terms = readInviteTerms(JSON.parse(kept));
    return terms === "bad" ? null : terms;
  } catch {
    return null;
  }
}
