// 店员账号 (Steve's "继续", 2026-12-10). A shop's own people add helpers by the email of their changle.ca
// account. A helper sees the shop's orders (with the buyers' names, numbers and addresses on them: the
// one thing the shop's people are told plainly before adding one), confirms them, marks them paid and
// handed over, weighs what's sold by weight and gives a parcel's tracking number. Nothing else: not
// cancelling an order, answering a problem or giving money back, the goods, the group buys' times, the
// shop's page, its customers, its coupons, its reviews and questions, or its numbers. Pure rules; the
// server keeps the accounts (shop_members.role) and holds each request to them (src/server/worker.ts).

/** An account's part in a shop: everything, or a helper's. */
export type MemberRole = "full" | "helper";

/** Helpers a shop may have. */
export const HELPERS_MAX = 10;

/** What a helper may do to an order (an order's moves: src/api.ts OrderMove). */
export const HELPER_MOVES: readonly string[] = ["confirm", "paid", "picked", "weigh", "track"];
export const helperMay = (move: unknown): boolean => typeof move === "string" && HELPER_MOVES.includes(move);

/** A helper as the shop's own people see them: the account's email, and when it was added. */
export interface Helper {
  email: string;
  addedAt: number;
}

export type HelperError =
  | "email" // not an email address
  | "helper" // the account already runs this shop
  | "helpers"; // the shop has as many helpers as it may

/** May this account be added? Not one that runs the shop already, and not past the limit (one that's a helper already is fine: nothing changes). */
export function helperShut(email: string, full: readonly string[], helpers: readonly string[]): HelperError | null {
  if (full.includes(email)) return "helper";
  if (!helpers.includes(email) && helpers.length >= HELPERS_MAX) return "helpers";
  return null;
}
