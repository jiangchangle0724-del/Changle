// The Events Calendar's REST API (the WordPress plugin, /wp-json/tribe/events/v1/events): the venues
// that keep their calendars on it (Roundhouse, The Dance Centre, Evergreen; 29 November 2026). Facts
// only: what to keep is the source's call (src/sources.ts).
import { fromVan, vanIso } from "../time";
import type { NormalizedEvent, Place } from "../types";
import { plainText } from "./ical";
import { decodeEntities } from "./jsonld";

interface TribeVenue {
  venue?: string;
  address?: string;
  city?: string;
  zip?: string;
}
interface TribeEvent {
  id: number;
  url: string;
  title: string;
  description?: string;
  excerpt?: string;
  start_date: string;
  end_date?: string;
  all_day?: boolean;
  cost?: string;
  cost_details?: { values?: string[] };
  image?: { url?: string; sizes?: Record<string, { url?: string } | undefined> } | false;
  venue?: TribeVenue | unknown[];
  categories?: { name: string }[];
  is_virtual?: boolean;
  hide_from_listings?: boolean;
  status?: string;
}
export interface TribePage {
  events: TribeEvent[];
  total?: number;
  total_pages?: number;
}

export function isTribePage(x: unknown): x is TribePage {
  return !!x && typeof x === "object" && Array.isArray((x as TribePage).events);
}

/**
 * "2026-11-29 10:00:00" is the site's own wall time, Vancouver's. Its utc_start_date is worked out by
 * the time-zone rules of before March 2026 (18:00 for that 10:00 on 29 November), so it isn't used.
 */
const at = (s: string) => vanIso(fromVan(s.slice(0, 16)));

/**
 * The event's picture at WordPress's "medium_large" size (768 wide), else "large" (1024), else as
 * uploaded: Evergreen's uploads are PNGs of up to 4800 x 3200 and 4.4 MB (10 December 2026), and the
 * page shows them 270 wide.
 */
function pictureOf(image: TribeEvent["image"]): string | null {
  if (!image || typeof image !== "object") return null;
  return image.sizes?.medium_large?.url ?? image.sizes?.large?.url ?? image.url ?? null;
}

export function parseTribe(page: TribePage, source: string): NormalizedEvent[] {
  const out: NormalizedEvent[] = [];
  for (const e of page.events) {
    if (!e?.start_date || !e.url || e.hide_from_listings || (e.status && e.status !== "publish")) continue;
    const allDay = !!e.all_day;
    const v = e.venue && !Array.isArray(e.venue) ? (e.venue as TribeVenue) : null;
    const place: Place | null = v?.venue
      ? { name: decodeEntities(v.venue), address: v.address ? decodeEntities(v.address) : null, city: v.city ?? null, postalCode: v.zip ?? null }
      : null;
    const prices = (e.cost_details?.values ?? []).map(Number).filter((n) => Number.isFinite(n));
    const free = /\bfree\b/i.test(e.cost ?? "") || (prices.length > 0 && Math.max(...prices) === 0);
    out.push({
      source,
      sourceEventId: String(e.id),
      url: e.url,
      title: decodeEntities(e.title),
      description: plainText(e.description || e.excerpt || null),
      start: allDay ? e.start_date.slice(0, 10) : at(e.start_date),
      end: e.end_date ? (allDay ? e.end_date.slice(0, 10) : at(e.end_date)) : null,
      allDay,
      status: "scheduled",
      place,
      online: !!e.is_virtual && !place,
      priceMin: prices.length ? Math.min(...prices) : free ? 0 : null,
      priceMax: prices.length ? Math.max(...prices) : null,
      isFree: free ? true : prices.length ? false : null,
      sourceCategories: (e.categories ?? []).map((c) => decodeEntities(c.name)),
      imageUrl: pictureOf(e.image),
    });
  }
  return out;
}
