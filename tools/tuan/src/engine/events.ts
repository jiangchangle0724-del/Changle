import { ITEM_RE, OFFER_RE, SLUG_RE } from "./ids";

export const EVENT_KINDS = ["view", "search", "add", "checkout", "order", "keep", "share", "sell"] as const;
export type EventKind = typeof EVENT_KINDS[number];
const pages = ["home", "shop", "buy", "good", "order", "sell", "privacy", "other"] as const;
export interface NewEvent {
  kind: EventKind;
  page: typeof pages[number];
  shop?: string;
  offer?: string;
  item?: string;
  q?: string;
  n?: number;
  what?: string;
}

export function readEvents(input: unknown): NewEvent[] | null {
  if (!Array.isArray(input) || !input.length || input.length > 20) return null;
  const events: NewEvent[] = [];
  for (const row of input) {
    if (!row || !EVENT_KINDS.includes(row.kind) || !pages.includes(row.page)) continue;
    const event: NewEvent = { kind: row.kind, page: row.page };
    if (typeof row.shop === "string" && SLUG_RE.test(row.shop)) event.shop = row.shop;
    if (typeof row.offer === "string" && OFFER_RE.test(row.offer)) event.offer = row.offer;
    if (typeof row.item === "string" && ITEM_RE.test(row.item)) event.item = row.item;
    if (row.kind === "search" && typeof row.q === "string") {
      const clean = row.q.trim().replace(/\S+@\S+/gu, "#").replace(/\d(?:[ ().+-]*\d){4,}/g, "#");
      event.q = Array.from(clean).slice(0, 40).join("");
      if (!event.q) continue;
    }
    if (Number.isSafeInteger(row.n) && row.n >= 0) {
      if (row.kind === "search") event.n = row.n;
      if (row.kind === "order") event.n = row.n - row.n % 1000;
    }
    if (row.kind === "share" && ["link", "poster", "xhs"].includes(row.what)) event.what = row.what;
    if (row.kind === "sell" && ["play", "open"].includes(row.what)) event.what = row.what;
    events.push(event);
  }
  return events;
}
