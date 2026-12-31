// 订单动态 (Steve's "继续", 2026-12-10), as Shopify's order timeline: what happened to an order, when,
// and who did it (its buyer, or one of its shop's people by name), kept as it happens
// (src/server/store.ts noteStep) and read by the shop's people from the order's card. An order
// from before this was kept has what the order itself still knows: when it was placed, paid for,
// handed over.
import type { Order } from "./types";

export const STEP_KINDS = ["placed", "changed", "confirmed", "paid", "unpaid", "picked", "unpicked", "track", "weighed", "cancelled", "issue", "answered", "settled", "reviewed", "here", "out", "short", "back"] as const;
export type StepKind = (typeof STEP_KINDS)[number];

/** Something that happened to an order. */
export interface Step {
  at: number;
  kind: StepKind;
  /** who did it: its buyer, or one of its shop's people (`name`: theirs, "" when nobody wrote it down) */
  who: "buyer" | "shop";
  name: string;
  /** a detail: a tracking number (track), a problem's kind (issue), the cents given back (answered), the stars (reviewed), the line a buyer added (here), what wasn't there (short, in no language), the cents given back for it (back); "" for none */
  note: string;
}

/** The steps kept for one order (more than its moves ever come to), and a note's most characters. */
export const STEPS_MAX = 200;
export const STEP_NOTE_MAX = 80;

/**
 * An order's timeline, the oldest first: the steps kept, and for an order older than their keeping
 * what it still knows of itself (placed when it was made; paid for and handed over when its marks
 * say, by someone at the shop).
 */
export function timelineOf(order: Pick<Order, "createdAt" | "paidAt" | "pickedAt">, kept: readonly Step[]): Step[] {
  const steps = [...kept];
  const has = (kind: StepKind) => kept.some((step) => step.kind === kind);
  if (!has("placed")) steps.push({ at: order.createdAt, kind: "placed", who: "buyer", name: "", note: "" });
  if (order.paidAt !== null && !has("paid")) steps.push({ at: order.paidAt, kind: "paid", who: "shop", name: "", note: "" });
  if (order.pickedAt !== null && !has("picked")) steps.push({ at: order.pickedAt, kind: "picked", who: "shop", name: "", note: "" });
  // (steps at the same moment stay in the order they were kept)
  return steps.sort((a, b) => a.at - b.at);
}
