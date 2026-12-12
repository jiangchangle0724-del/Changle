// 我到了 (Steve's "继续", 2026-12-12), as a ride app's "I'm here": a pickup's buyer, at the pickup
// point, says so with one tap from their order's page (and a line on how to find them, if they like).
// The phones of the shop's people that asked to be told ring at once, helpers' too, and the order's
// card goes to the top of the shop's list with how long ago they came, until it's handed over.
import type { Order } from "./types";

/** The line a buyer may add ("白色车，停在门口"), at most. */
export const HERE_NOTE_MAX = 40;
/** Pressed again sooner than this after the last time, the shop's phones aren't rung again (the line is kept). */
export const HERE_AGAIN_MS = 2 * 60_000;
/** How long a buyer counts as waiting there, on the shop's list. */
export const HERE_SHOWN_MS = 3 * 3_600_000;

export type HereShut = "cancelled" | "paid" | "bad";

/** Why a buyer may not say they're here, or null when they may: a pickup that stands and isn't in their hands yet. */
export function hereShut(order: Pick<Order, "how" | "status" | "pickedAt">): HereShut | null {
  if (order.status === "cancelled") return "cancelled";
  if (order.pickedAt !== null) return "paid";
  return order.how === "pickup" ? null : "bad";
}

/** Whether a press now rings the shop's phones: the first time, after HERE_AGAIN_MS, or with a different line. */
export const hereRings = (order: Pick<Order, "hereAt" | "hereNote">, note: string, now: number): boolean =>
  order.hereAt == null || now - order.hereAt >= HERE_AGAIN_MS || (order.hereNote ?? "") !== note;

/** Whether its buyer is waiting at the pickup point now: they said so within HERE_SHOWN_MS, and it isn't handed over. */
export const waitingHere = (order: Pick<Order, "hereAt" | "pickedAt" | "status">, now: number): boolean =>
  order.hereAt != null && order.pickedAt === null && order.status !== "cancelled" && now - order.hereAt < HERE_SHOWN_MS;

/** Orders as the shop's list shows them: the ones whose buyer is waiting first, who came first at the top; the rest as they were. */
export function hereFirst<T extends Pick<Order, "hereAt" | "pickedAt" | "status">>(orders: readonly T[], now: number): T[] {
  const waiting = orders.filter((order) => waitingHere(order, now)).sort((a, b) => (a.hereAt ?? 0) - (b.hereAt ?? 0));
  return [...waiting, ...orders.filter((order) => !waitingHere(order, now))];
}
