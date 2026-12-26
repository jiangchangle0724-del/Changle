// 一次加好照片 (T132): a shop's goods that have no picture yet, on all it sells or is about to, and the pictures picked for
// them. A good is known by its name, so its options, and the same one in the shop's own list and in a group buy, are one.
import { ITEMS_MAX } from "./offer";
import { PHOTO_RE } from "./ids";
import type { Unit } from "./types";

/** One without a picture: its lowest price and what it's sold by, to tell it by. */
export interface BareGood {
  name: string;
  price: number;
  unit: Unit;
}
/** A picture for a good. */
export interface Pictured {
  name: string;
  photo: string;
}

/** What a phone sends, read: each good once, each with a picture's name; null for anything else. */
export function readPictured(raw: unknown): Pictured[] | null {
  if (!Array.isArray(raw) || !raw.length || raw.length > ITEMS_MAX) return null;
  const names = new Set<string>();
  const read: Pictured[] = [];
  for (const one of raw as unknown[]) {
    const { name, photo } = (one ?? {}) as Record<string, unknown>;
    if (typeof name !== "string" || !name || names.has(name) || typeof photo !== "string" || !PHOTO_RE.test(photo)) return null;
    names.add(name);
    read.push({ name, photo });
  }
  return read;
}
