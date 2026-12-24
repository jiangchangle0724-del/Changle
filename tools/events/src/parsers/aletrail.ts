// The BC Ale Trail's events (bcaletrail.ca/events): what the province's breweries have on (trivia,
// live bands, paint nights, New Year's Eve), each with its dates, hours and the brewery's address as
// data in the page itself. A weekly night is one event a date.
import { vanIso } from "../time";
import type { NormalizedEvent } from "../types";
import { decodeEntities } from "./jsonld";
import { calm } from "../title";
import { priceOf } from "./list";

interface Times {
  all_day?: boolean;
  sold_out?: boolean;
  upcoming_times?: { start?: string; end?: string }[];
  locations?: { name?: string; street_address?: string; city?: string; province?: string; postal_code?: string; lat?: number; lng?: number }[];
}

/** A brewery's news that's nothing to go to. */
const NOT_ON = /\b(gift cards?|promos?|promotions?|mix (&|and) match|(food|toy|toiletry|blood) drive|hiring|sale)\b/i;

const words = (html: string | undefined) => decodeEntities((html ?? "").replace(/<[^>]*>/g, " ")).replace(/\s+/g, " ").trim();

export function parseAleTrail(html: string, opts: { source: string; base: string; fromMs: number; toMs: number }): NormalizedEvent[] {
  const pieces = html.split("searchable-item ").slice(1);
  if (!pieces.length) throw new Error("no event found on the page: has the site changed?");
  const out: NormalizedEvent[] = [];
  for (const piece of pieces) {
    // the province's other parts first, by the piece's own classes: reading one's data takes the time
    const head = piece.slice(0, piece.indexOf(">"));
    if (!/^[^"]*\bvancouver-coast-mountains\b/.test(head)) continue;
    const slug = /\bid="([^"]+)"/.exec(head)?.[1];
    const data = /data-event-times="([^"]*)"/.exec(head)?.[1];
    const title = calm(words(/<h2[^>]*>([\s\S]*?)<\/h2>/.exec(piece)?.[1]));
    if (!slug || !data || !title || NOT_ON.test(title)) continue;
    let times: Times[];
    try {
      times = JSON.parse(decodeEntities(data)) as Times[];
    } catch {
      continue;
    }
    const price = priceOf(words(/event-cost[^>]*>([\s\S]*?)<\/div>/.exec(piece)?.[1]));
    const picture = /data-src="(https:\/\/[^"]+)"/.exec(piece)?.[1];
    for (const t of Array.isArray(times) ? times : []) {
      const at = t.locations?.[0];
      if (!at?.name || !at.city) continue;
      for (const when of t.upcoming_times ?? []) {
        const [start, end] = [Date.parse(when.start ?? ""), Date.parse(when.end ?? "")];
        if (!Number.isFinite(start) || start >= opts.toMs || (Number.isFinite(end) ? end : start) < opts.fromMs) continue;
        out.push({
          source: opts.source,
          sourceEventId: `${slug}@${vanIso(start).slice(0, 16)}`,
          url: `${opts.base}/event/${slug}/`,
          title,
          start: t.all_day ? vanIso(start).slice(0, 10) : vanIso(start),
          end: t.all_day || !(end > start) ? null : vanIso(end),
          allDay: !!t.all_day,
          status: t.sold_out ? "soldout" : /\bcancell?ed\b/i.test(title) ? "cancelled" : "scheduled",
          place: { name: at.name, address: at.street_address ?? null, city: at.city, postalCode: at.postal_code ?? null, lat: at.lat ?? null, lon: at.lng ?? null },
          online: false,
          ...price,
          sourceCategories: ["Brewery"],
          imageUrl: picture ?? null,
          organizer: at.name,
        });
      }
    }
  }
  return out;
}
