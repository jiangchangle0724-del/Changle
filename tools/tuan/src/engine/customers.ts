// 顾客备注和标签 (Steve's "继续", 2026-12-04): a shop's own word about one of its customers (a phone
// number), as a store's customer notes and tags (Shopify): a few tags (熟客, VIP, 忌口) and a note,
// seen only by its people, on its customer list (to find and pick them by a tag) and on that
// customer's order cards.

import { cleanLine, cleanLines } from "./text";

/** A tag's most characters, a customer's most tags, and a note's most characters. */
export const TAG_MAX = 12;
export const TAGS_MAX = 5;
export const CUSTOMER_NOTE_MAX = 200;

export interface CustomerNote {
  note: string;
  tags: string[];
}

/**
 * A customer's note as the merchant's page sends it, or "bad": a few lines; tags each one line of
 * its length (spaces tidied), the same tag once (case set aside), TAGS_MAX at most. A note cut to
 * its length; none is none.
 */
export function readCustomerNote(input: unknown): CustomerNote | "bad" {
  if (!input || typeof input !== "object" || Array.isArray(input)) return "bad";
  const raw = input as Record<string, unknown>;
  if (raw.note !== undefined && typeof raw.note !== "string") return "bad";
  if (!Array.isArray(raw.tags) || raw.tags.length > TAGS_MAX) return "bad";
  const tags: string[] = [];
  for (const one of raw.tags as unknown[]) {
    const tag = typeof one === "string" ? cleanLine(one, TAG_MAX + 1) : null;
    if (!tag || Array.from(tag).length > TAG_MAX) return "bad";
    if (!tags.some((had) => had.toLowerCase() === tag.toLowerCase())) tags.push(tag);
  }
  return { note: cleanLines(raw.note ?? "", CUSTOMER_NOTE_MAX), tags };
}

/** Tags as the database keeps them (a JSON array): the strings among them, none for anything else. */
export function tagsIn(kept: unknown): string[] {
  try {
    const list: unknown = JSON.parse(typeof kept === "string" ? kept : "[]");
    return Array.isArray(list) ? list.filter((one): one is string => typeof one === "string") : [];
  } catch {
    return [];
  }
}

/** A shop's tags in use, the most used first (then as they read): for picking customers by one, and to suggest. */
export function tagsInUse(notes: readonly { tags: readonly string[] }[]): { tag: string; n: number }[] {
  const counts = new Map<string, number>();
  for (const { tags } of notes) for (const tag of tags) counts.set(tag, (counts.get(tag) ?? 0) + 1);
  return [...counts].map(([tag, n]) => ({ tag, n })).sort((a, b) => b.n - a.n || a.tag.localeCompare(b.tag));
}
