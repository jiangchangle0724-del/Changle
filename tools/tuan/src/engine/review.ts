// What buyers say about a shop (Steve, 2026-11-30: "做评价"), as on a delivery app or Taobao: only a
// buyer whose order is in their hands (handed over or sent) may review it, once, from their order's
// page; stars from one to five, a few words if they like. Shown with the name kept short (王*美) and
// what the order held; the merchant may answer. Pure rules; the server keeps them (src/server/store.ts).
// Up to three pictures may come with it (Steve's "继续", 2026-12-04: 评价带照片), sent before it goes in.
// A visit may be reviewed the same way (T100): a time booked, once they've left (在线预约; whoever walked in, from
// their table's page as its bill is closed), and something made to order, once they have it (定制).
import { PHOTO_RE } from "./ids";
import { cleanLines } from "./text";
import type { BookingStatus } from "./booking";
import type { CustomStatus } from "./custom";
import type { Order } from "./types";

export const REVIEW_WORDS_MAX = 300;
export const REPLY_MAX = 300;
/** The pictures a review may have. */
export const REVIEW_PHOTOS_MAX = 3;
/** Reviews a shop needs before its stars are added up and shown: one or two say too little. */
export const STARS_FROM = 3;
/** The latest reviews its page shows; the rest come a page at a time. */
export const REVIEWS_SHOWN = 3;
export const REVIEWS_PAGE = 20;
/** 评价提醒: an order in its buyer's hands this long with no review is asked about, once; not one handed over longer ago than this. */
export const REVIEW_ASK_AFTER_MS = 3 * 3_600_000;
export const REVIEW_ASK_WITHIN_MS = 3 * 86_400_000;

export interface NewReview {
  stars: number;
  words: string;
  /** its pictures' names, in order (none, or up to three) */
  photos: string[];
}

export type ReviewError = "bad";

/** A review as its buyer sends it: whole stars from one to five, words (300 at most, lines kept), pictures (three at most, each once). */
export function readReview(input: unknown): { ok: true; review: NewReview } | { ok: false; error: ReviewError } {
  const raw = input && typeof input === "object" && !Array.isArray(input) ? (input as Record<string, unknown>) : null;
  const stars = raw?.stars;
  if (!raw || typeof stars !== "number" || !Number.isInteger(stars) || stars < 1 || stars > 5) return { ok: false, error: "bad" };
  const photos = raw.photos ?? [];
  if (!Array.isArray(photos) || photos.length > REVIEW_PHOTOS_MAX || !photos.every((id): id is string => typeof id === "string" && PHOTO_RE.test(id))) return { ok: false, error: "bad" };
  return { ok: true, review: { stars, words: cleanLines(raw.words, REVIEW_WORDS_MAX), photos: [...new Set(photos)] } };
}

/** A review's pictures as the database keeps them (JSON): the names that are names, three at most. */
export function reviewPhotosIn(kept: unknown): string[] {
  try {
    const list: unknown = typeof kept === "string" ? JSON.parse(kept) : [];
    return Array.isArray(list) ? list.filter((id): id is string => typeof id === "string" && PHOTO_RE.test(id)).slice(0, REVIEW_PHOTOS_MAX) : [];
  } catch {
    return [];
  }
}

/** Why this order may not be reviewed now, or null when it may: it was cancelled, or it isn't in its buyer's hands yet. */
export function reviewShut(order: Pick<Order, "status" | "pickedAt">): "cancelled" | "notyet" | null {
  if (order.status === "cancelled") return "cancelled";
  return order.pickedAt === null ? "notyet" : null;
}

/** What a review may be of besides an order. */
export type VisitKind = "booking" | "custom";
/** …told from the name it goes by, its pushes' too (booking.ts bookingRef, custom.ts customRef). */
export const visitKind = (visit: string): VisitKind | null => (visit.startsWith("b:") ? "booking" : visit.startsWith("c:") ? "custom" : null);
/** Whoever only sat down and got up again has nothing to say yet. */
export const VISIT_LEAST_MS = 10 * 60_000;

/** Why a visit may not be reviewed now, or null when it may: called off (or nobody came), or not over yet. */
export function visitShut(status: BookingStatus | CustomStatus): "cancelled" | "notyet" | null {
  if (status === "cancelled" || status === "noshow" || status === "declined") return "cancelled";
  return status === "done" ? null : "notyet";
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
