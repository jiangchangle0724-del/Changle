import { looksPersonal } from "./personal";
import { ITEM_RE, OFFER_RE, SLUG_RE } from "./ids";

// (topsee, topopen: a good at the top of home, 热门 15, on the screen for a moment, and opened; nearsee, nearopen: one promoted
// under a good like it, 类似商品; extrasee, extraadd: 结算前再看看 came up, and something of it went along to checkout, T249)
export const EVENT_KINDS = ["view", "search", "add", "checkout", "order", "keep", "share", "sell", "topsee", "topopen", "nearsee", "nearopen", "extrasee", "extraadd"] as const;
export type EventKind = typeof EVENT_KINDS[number];
const PAGES = ["home", "shops", "shop", "buy", "good", "order", "sell", "privacy", "other"] as const;
export interface NewEvent {
  kind: EventKind;
  page: typeof PAGES[number];
  shop?: string;
  offer?: string;
  item?: string;
  q?: string;
  n?: number;
  helped?: number;
  what?: string;
}

export function readEvents(input: unknown): NewEvent[] | null {
  if (!Array.isArray(input) || !input.length || input.length > 20) return null;
  const events: NewEvent[] = [];
  for (const row of input) {
    if (!row || !EVENT_KINDS.includes(row.kind) || !PAGES.includes(row.page)) continue;
    const event: NewEvent = { kind: row.kind, page: row.page };
    if (typeof row.shop === "string" && SLUG_RE.test(row.shop)) event.shop = row.shop;
    if (typeof row.offer === "string" && OFFER_RE.test(row.offer)) event.offer = row.offer;
    if (typeof row.item === "string" && ITEM_RE.test(row.item)) event.item = row.item;
    if (row.kind === "search" && typeof row.q === "string") {
      const word = row.q.normalize("NFKC").trim().replace(/\s+/g, " ").toLowerCase();
      const short = Array.from(word).slice(0, 40).join("").trim();
      if (short && !looksPersonal(word) && !looksPersonal(short)) event.q = short;
    }
    if (Number.isSafeInteger(row.n) && row.n >= 0) {
      if (row.kind === "search") {
        event.n = row.n;
        if (Number.isSafeInteger(row.helped) && row.helped >= 0) event.helped = row.helped;
      }
      if (row.kind === "order") event.n = row.n - row.n % 1000;
    }
    if (row.kind === "share" && ["link", "poster", "xhs"].includes(row.what)) event.what = row.what;
    if (row.kind === "sell" && ["play", "open", "try"].includes(row.what)) event.what = row.what;
    events.push(event);
  }
  return events;
}
