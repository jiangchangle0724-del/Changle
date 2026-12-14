// 订单有问题 (Steve's "继续", 2026-12-10), as a delivery app's "something's wrong with my order": a
// buyer whose order is in their hands (handed over or sent) says from its page what went wrong (one
// of a few kinds, which of its goods, a few words, up to three pictures), once an order, within two
// weeks. Its shop's people see it on the order's card, answer, may write down what they gave back
// (a note both sides see: the money itself goes as the shop and its buyer arrange it), and call it
// settled. Pure rules; the server keeps them (src/server/store.ts).
import { PHOTO_RE } from "./ids";
import { cleanLines } from "./text";
import type { Order } from "./types";

export const ISSUE_KINDS = ["missing", "damaged", "wrong", "other"] as const;
export type IssueKind = (typeof ISSUE_KINDS)[number];
export const ISSUE_WORDS_MAX = 300;
export const ISSUE_REPLY_MAX = 300;
/** The pictures a problem may come with. */
export const ISSUE_PHOTOS_MAX = 3;
/** How long after an order is in its buyer's hands a problem with it may still be raised. */
export const ISSUE_WITHIN_MS = 14 * 86_400_000;

/** A problem with an order, as its buyer and its shop both see it. */
export interface Issue {
  kind: IssueKind;
  /** the goods it's about: the order's lines by their items' ids (none: the order as a whole) */
  items: string[];
  words: string;
  photos: string[];
  at: number;
  /** the shop's answer ("" for none yet), the cents it wrote down as given back (or null), when it last answered (or null), and whether it calls the problem settled */
  reply: string;
  refund: number | null;
  repliedAt: number | null;
  closed: boolean;
}

export type NewIssue = Pick<Issue, "kind" | "items" | "words" | "photos">;

/**
 * A problem as its buyer sends it, or "bad": one of the kinds; the lines it's about, each one of the
 * order's own (once); words (300 at most, lines kept; "something else" has to say what); pictures
 * (three at most, each once).
 */
export function readIssue(input: unknown, order: Pick<Order, "lines">): NewIssue | "bad" {
  if (!input || typeof input !== "object" || Array.isArray(input)) return "bad";
  const raw = input as Record<string, unknown>;
  const kind = ISSUE_KINDS.find((one) => one === raw.kind);
  if (!kind) return "bad";
  const items = raw.items ?? [];
  const own = new Set(order.lines.map((line) => line.itemId));
  if (!Array.isArray(items) || items.length > own.size || !items.every((id): id is string => typeof id === "string" && own.has(id))) return "bad";
  const photos = raw.photos ?? [];
  if (!Array.isArray(photos) || photos.length > ISSUE_PHOTOS_MAX || !photos.every((id): id is string => typeof id === "string" && PHOTO_RE.test(id))) return "bad";
  const words = cleanLines(raw.words, ISSUE_WORDS_MAX);
  if (kind === "other" && !words) return "bad";
  return { kind, items: [...new Set(items)], words, photos: [...new Set(photos)] };
}

export const POST_GRACE_MS = 14 * 86_400_000;
type Handover = Pick<Order, "status" | "pickedAt" | "post" | "receivedAt">;

/** A postal handover is dispatch. Only an explicit receipt or the grace period starts the clock. */
export function inHandsAt(order: Handover): number | null {
  if (!order.post || order.pickedAt === null) return order.pickedAt;
  return order.receivedAt ?? order.pickedAt + POST_GRACE_MS;
}

/** Why a problem can't be raised about this order now, or null when it can: cancelled, not in its buyer's hands yet, or there too long. */
export function issueShut(order: Handover, now: number): "cancelled" | "notyet" | "late" | null {
  if (order.status === "cancelled") return "cancelled";
  const start = inHandsAt(order);
  if (start === null || now < start) return "notyet";
  return now - start > ISSUE_WITHIN_MS ? "late" : null;
}

export interface IssueAnswer {
  reply: string;
  refund: number | null;
  closed: boolean;
}

/**
 * What a shop answers a problem with, or "bad": words (300 at most), the cents it gave back (whole,
 * above nothing, no more than the order came to; null for none), and whether it's settled. An answer
 * says something: words, an amount, or that it's settled.
 */
export function readIssueAnswer(input: unknown, due: number): IssueAnswer | "bad" {
  if (!input || typeof input !== "object" || Array.isArray(input)) return "bad";
  const raw = input as Record<string, unknown>;
  const refund = raw.refund ?? null;
  if (refund !== null && (typeof refund !== "number" || !Number.isInteger(refund) || refund < 1 || refund > due)) return "bad";
  if (typeof (raw.closed ?? false) !== "boolean") return "bad";
  const reply = cleanLines(raw.reply, ISSUE_REPLY_MAX);
  const closed = raw.closed === true;
  if (!reply && refund === null && !closed) return "bad";
  return { reply, refund, closed };
}

/** A list of names kept in the database as JSON: the strings in it, `max` at most. */
export function listIn(kept: unknown, max: number, each: (one: string) => boolean = () => true): string[] {
  try {
    const list: unknown = typeof kept === "string" ? JSON.parse(kept) : [];
    return Array.isArray(list) ? list.filter((one): one is string => typeof one === "string" && each(one)).slice(0, max) : [];
  } catch {
    return [];
  }
}
