// What buyers say about a shop (Steve, 2026-11-30: "做评价"), as on a delivery app or Taobao: only a
// buyer whose order is in their hands (handed over or sent) may review it, once, from their order's
// page; stars from one to five, a few words if they like. Shown with the name kept short (王*美) and
// what the order held; the merchant may answer. Pure rules; the server keeps them (src/server/store.ts).
import { cleanLines } from "./text";
import type { Order } from "./types";

export const REVIEW_WORDS_MAX = 300;
export const REPLY_MAX = 300;
/** Reviews a shop needs before its stars are added up and shown: one or two say too little. */
export const STARS_FROM = 3;
/** The latest reviews its page shows; the rest come a page at a time. */
export const REVIEWS_SHOWN = 3;
export const REVIEWS_PAGE = 20;

export interface NewReview {
  stars: number;
  words: string;
}

export type ReviewError = "bad";

/** A review as its buyer sends it: whole stars from one to five, words (300 at most, lines kept). */
export function readReview(input: unknown): { ok: true; review: NewReview } | { ok: false; error: ReviewError } {
  const raw = input && typeof input === "object" && !Array.isArray(input) ? (input as Record<string, unknown>) : null;
  const stars = raw?.stars;
  if (!raw || typeof stars !== "number" || !Number.isInteger(stars) || stars < 1 || stars > 5) return { ok: false, error: "bad" };
  return { ok: true, review: { stars, words: cleanLines(raw.words, REVIEW_WORDS_MAX) } };
}

/** Why this order may not be reviewed now, or null when it may: it was cancelled, or it isn't in its buyer's hands yet. */
export function reviewShut(order: Pick<Order, "status" | "pickedAt">): "cancelled" | "notyet" | null {
  if (order.status === "cancelled") return "cancelled";
  return order.pickedAt === null ? "notyet" : null;
}

/** A buyer's name as their review shows it: the first and last characters around a star (王*美, 王*, A*y), never more of it. */
export function shortName(name: string): string {
  const chars = [...name.trim()];
  if (chars.length <= 1) return `${chars[0] ?? ""}*`;
  if (chars.length === 2) return `${chars[0]}*`;
  return `${chars[0]}*${chars[chars.length - 1]}`;
}

/** What the order held, in a line: its goods as it named them, the first three, "…" for more. */
export function reviewGoods(lines: readonly { name: string }[]): string {
  return lines.slice(0, 3).map((line) => line.name).join("、") + (lines.length > 3 ? "…" : "");
}

/** A shop's stars added up, to a tenth: null until it has STARS_FROM reviews. */
export function starsOf(count: number, total: number): number | null {
  return count >= STARS_FROM ? Math.round((total / count) * 10) / 10 : null;
}
