// 店员权限: helpers always see orders and buyer contact details. The shop chooses what else they can do.
/** An account's part in a shop: everything, or a helper's. */
export type MemberRole = "full" | "helper";

/** Helpers a shop may have. */
export const HELPERS_MAX = 10;

export const RIGHTS = ["handle", "cancel", "goods", "page", "customers", "talk", "numbers", "people"] as const;
export type Right = (typeof RIGHTS)[number];
export const CLERK: readonly Right[] = ["handle"];
export const MANAGER: readonly Right[] = RIGHTS;

export const can = (rights: readonly Right[], right: Right): boolean => rights.includes(right);

/** Keep known rights once, in display order. An empty list gives read-only access to orders. */
export function readRights(input: unknown): Right[] | null {
  if (!Array.isArray(input) || !input.every((value) => typeof value === "string")) return null;
  return RIGHTS.filter((right) => input.includes(right));
}

export function rightForMove(move: string): Right | null {
  if (move === "cancel") return "cancel";
  return ["confirm", "paid", "picked", "weigh", "track"].includes(move) ? "handle" : null;
}

export interface Helper {
  email: string;
  addedAt: number;
  rights: readonly Right[];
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
