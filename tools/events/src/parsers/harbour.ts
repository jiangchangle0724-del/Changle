// Harbour Event & Convention Centre's calendar (harbourconventioncentre.com/calendar, a Webflow page;
// robots.txt allows all): the EDM and club nights, concerts and fights at 760 Pacific Blvd, the old
// Plaza of Nations. Each event is a card: its name, its weekday, month and day, its time, its poster,
// and its ticket page on Tixr. No year and no price: the list runs from today on, a few months ahead,
// so a month before the window's is next year's.
import { decodeEntities } from "./jsonld";
import { fromVan, vanIso, vanParts } from "../time";
import type { NormalizedEvent, Place } from "../types";

export const HARBOUR: Place = { name: "Harbour Event & Convention Centre", address: "760 Pacific Blvd", city: "Vancouver", postalCode: null };

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

const text = (chunk: string, cls: string): string | null => {
  const m = new RegExp(`<div class="${cls}"[^>]*>([^<]*)</div>`).exec(chunk);
  const t = m ? decodeEntities(m[1]).replace(/\s+/g, " ").trim() : "";
  return t || null;
};

/** "4:30 pm" → "16:30"; null for anything else. */
function clock(s: string | null): string | null {
  const m = /^(\d{1,2})(?::(\d{2}))?\s*([ap])\.?m\.?$/i.exec(s ?? "");
  if (!m) return null;
  const h = (Number(m[1]) % 12) + (m[3].toLowerCase() === "p" ? 12 : 0);
  return `${String(h).padStart(2, "0")}:${m[2] ?? "00"}`;
}

/**
 * The calendar's events. Its year is the window's, or the next when the month and day fall more
 * than two months before the window starts (January's, read in December). A card that names another
 * place (its "venue" field, empty for all of them on 3 December 2026) is there, not at Harbour.
 * From 9 pm, a club night (电音夜店: src/music.ts); earlier, the AI says (a concert, a fight).
 */
export function parseHarbour(html: string, opts: { source: string; fromMs: number }): NormalizedEvent[] {
  const from = vanParts(opts.fromMs);
  const out: NormalizedEvent[] = [];
  for (const chunk of html.split('role="listitem" class="event-item').slice(1)) {
    const link = /<a href="(https:\/\/(?:www\.)?tixr\.com\/e\/(\d+))"/.exec(chunk);
    const title = text(chunk, "ticket-name hide");
    const month = MONTHS.indexOf((text(chunk, "month grid") ?? "").slice(0, 3).toLowerCase());
    const day = Number(text(chunk, "month day grid"));
    if (!link || !title || month < 0 || !(day >= 1 && day <= 31)) continue;
    let year = Number(from.date.slice(0, 4));
    const date = (y: number) => `${y}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    if (fromVan(`${date(year)}T00:00`) < opts.fromMs - 60 * 86_400_000) year++;
    const time = clock(text(chunk, "month day time cal"));
    const start = time ? vanIso(fromVan(`${date(year)}T${time}`)) : date(year);
    const elsewhere = text(chunk, "venue-filter filter");
    const poster = /background-image:url\(&quot;(https:\/\/cdn\.prod\.website-files\.com\/[^&"]+)&quot;\)/.exec(chunk)?.[1] ?? null;
    out.push({
      source: opts.source,
      sourceEventId: link[2],
      url: link[1],
      title,
      start,
      allDay: !time,
      status: "scheduled",
      place: elsewhere ? { name: elsewhere, address: null, city: "Vancouver", postalCode: null } : HARBOUR,
      online: false,
      imageUrl: poster,
      category: time && Number(time.slice(0, 2)) >= 21 ? "nightlife" : null,
    });
  }
  return out;
}
