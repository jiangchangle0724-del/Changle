// An event as the pages and the phone's script hold it: one language, only what's shown, under short
// names, because the whole two weeks go to the phone in one file (/go/api/deck) so that changing the
// day, the kind or the words searched for never asks the Worker again. Made from the published event
// (src/types.ts) by the Worker (src/evs.ts); both sides draw it with the same templates (parts.ts).
import { esc } from "../labels";
import type { Area, Category, EventStatus } from "../types";

export interface Ev {
  /** Its short name (its page is /go/e/<s>), and its id (what 想去 keeps). */
  s: string;
  id: string;
  /** Its name in the page's language, and the source's own when that's another. */
  t: string;
  o?: string;
  /** A sentence on what it is. */
  x?: string;
  /** Start and end: "2026-12-25T19:00", or a date alone. */
  a: string;
  b?: string;
  /** 1: all day; 2: its time isn't out yet. */
  k?: 1 | 2;
  /** Venue, street, area. */
  v?: string;
  d?: string;
  r?: Area;
  c?: Category;
  /** The lowest price; free. */
  p?: number;
  f?: 1;
  /** Its picture at a phone's size, and the picture as it came to fall back on. */
  g?: string;
  h?: string;
  /** The organiser's page, whose it is, and who else lists it. */
  u?: string;
  n: string;
  also?: [name: string, url: string | null][];
  st?: Exclude<EventStatus, "scheduled">;
  /** Held in Chinese, or in both. */
  l?: "zh" | "both";
  /** Marked by Steve. */
  w?: 1;
  /** Latitude, longitude. */
  y?: number;
  z?: number;
  /** A library's program: many, alike. */
  lib?: 1;
  /** Who it's for and where it's held, a letter each: k kids, i indoors, o outdoors, n newcomers, s students, w online. */
  q?: string;
}

/** The two weeks as the phone gets them: the list's edition in its language (src/edition.ts), and the weather. */
export interface Deck {
  /** The list's own time: a newer one means a newer list. */
  at: string;
  /** The first and the last day published. */
  from: string;
  to: string;
  days: Record<string, Sky>;
  evs: Ev[];
}

/** A day's weather: its kind, the lowest and highest °C. */
export interface Sky {
  k: string;
  lo: number;
  hi: number;
}

export const dayOf = (iso: string): string => iso.slice(0, 10);

/** A picture's `src`, and what to fall back on (the page's script swaps it in if the smaller one doesn't come). */
export const srcOf = (e: Ev) => `src="${esc(e.g!)}"${e.h ? ` data-full="${esc(e.h)}"` : ""}`;
