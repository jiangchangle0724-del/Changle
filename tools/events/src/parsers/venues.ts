// The venues Steve named on 3 December 2026 ("Orpheum Theatre, VIFF Centre, Fortune Sound, Rogers
// Arena, Mansion… nightclubs"), read from their own pages where Ticketmaster and Showpass don't
// carry it all (Rogers Arena's and Mansion's they do; their own sites turn robots away):
//   - a Squarespace site's event list (the clubs Fortune Sound Club and Celebrities): robots.txt
//     forbids its "?format=json", not the page;
//   - the Vancouver Civic Theatres' list (the Orpheum, the Queen Elizabeth Theatre, the Vancouver
//     Playhouse, the ANNEX): the JSON its own events page asks for, every event since 2019, dates only;
//   - VIFF Centre's "What's On": each film, and its next three screenings.
import { decodeEntities } from "./jsonld";
import { plainText } from "./ical";
import { addDays, fromVan, vanIso, vanParts } from "../time";
import type { Category, NormalizedEvent, Place } from "../types";

const DAY = 86_400_000;

/** "10:00 p.m.", "8:30 pm", "12:00 PM" → "22:00"; null for anything else. */
export function clock24(s: string | null | undefined): string | null {
  const m = /^\s*(\d{1,2})(?::(\d{2}))?\s*([ap])\.?\s*m\.?\s*$/i.exec(s ?? "");
  if (!m) return null;
  const h = (Number(m[1]) % 12) + (m[3].toLowerCase() === "p" ? 12 : 0);
  return `${String(h).padStart(2, "0")}:${m[2] ?? "00"}`;
}

const at = (date: string, time: string) => vanIso(fromVan(`${date}T${time}`));
const clean = (s: string) => decodeEntities(s).replace(/\s+/g, " ").trim();

/** A club's night or a concert, by the hour: from 8 pm to 4 am, 电音夜店 (src/music.ts says the same of a club). */
const clubKind = (time: string | null): Category => {
  const h = time ? Number(time.slice(0, 2)) : 22;
  return h >= 20 || h < 4 ? "nightlife" : "concerts";
};

/**
 * A Squarespace event list (/events): each <article class="eventlist-event"> its name and page, its
 * start (and end) day and time, its place (the venue's own, given: a club's list is its own nights)
 * and picture, its excerpt. A club's: from 8 pm a club night, earlier a concert.
 */
export function parseSquarespaceEvents(html: string, opts: { source: string; base: string; place: Place }): NormalizedEvent[] {
  if (!/class="eventlist[ "]/.test(html)) throw new Error("not a Squarespace list of events");
  const out: NormalizedEvent[] = [];
  for (const a of html.split('<article class="eventlist-event').slice(1)) {
    const card = a.split("</article>")[0];
    const href = /<a href="(\/[^"]+)" class="eventlist-title-link">([^<]*)<\/a>/.exec(card);
    const dates = [...card.matchAll(/<time class="event-date" datetime="(\d{4}-\d{2}-\d{2})"/g)].map((m) => m[1]);
    const times = [...card.matchAll(/<time class="event-time-(?:localized|12hr)[^"]*"[^>]*>([^<]*)<\/time>/g)].map((m) => clock24(m[1]));
    if (!href || !dates.length) continue;
    const title = clean(href[2]);
    if (!title) continue;
    const [startTime, endTime] = [times[0] ?? null, times[1] ?? null];
    const endDate = dates[1] ?? dates[0];
    const image = /data-src="(https:\/\/images\.squarespace-cdn\.com\/[^"]+)"/.exec(card)?.[1] ?? null;
    const excerpt = /<div class="eventlist-excerpt">([\s\S]*?)<\/div>/.exec(card)?.[1];
    out.push({
      source: opts.source,
      sourceEventId: href[1].replace(/^\/events\//, ""),
      url: opts.base + href[1],
      title,
      description: excerpt ? plainText(excerpt) || null : null,
      start: startTime ? at(dates[0], startTime) : dates[0],
      end: startTime && endTime ? at(endDate, endTime) : null,
      allDay: !startTime,
      status: /\bcancel(l)?ed\b/i.test(title) ? "cancelled" : /\bsold out\b/i.test(title) ? "soldout" : "scheduled",
      place: opts.place,
      online: false,
      imageUrl: image,
      category: clubKind(startTime),
    });
  }
  return out;
}

/** The Civic Theatres' venues, by the name their list gives. */
const CIVIC_PLACES: Record<string, Place> = {
  Orpheum: { name: "Orpheum Theatre", address: "601 Smithe St", city: "Vancouver" },
  "Queen Elizabeth Theatre": { name: "Queen Elizabeth Theatre", address: "630 Hamilton St", city: "Vancouver" },
  "Vancouver Playhouse": { name: "Vancouver Playhouse", address: "600 Hamilton St", city: "Vancouver" },
  ANNEX: { name: "ANNEX", address: "823 Seymour St", city: "Vancouver" },
  "šxʷƛ̓exən Xwtl’a7shn": { name: "šxʷƛ̓exən Xwtl’a7shn (Queen Elizabeth Plaza)", address: "630 Hamilton St", city: "Vancouver" },
};

/**
 * Their list's types to a category: for children first, then classical, opera or a choir (a youth
 * choir's carols are "Popular Music" there), popular music, the stage, film. ("Jann Arden and Her
 * Holiday Orchestra" is a singer's concert: an orchestra in a name doesn't make it classical.)
 */
function civicCategory(types: string[], words: string): Category | null {
  const t = new Set(types.map((x) => x.toLowerCase()));
  if (t.has("children/family entertainment")) return "family";
  if (t.has("classical") || t.has("opera") || /\b(choirs?|chorus|chorale)\b/i.test(words)) return "shows";
  if (t.has("popular music")) return "concerts";
  if (["comedy", "dance", "broadway", "theatre", "variety", "cultural performance"].some((x) => t.has(x))) return "shows";
  if (t.has("film") || t.has("visual arts") || t.has("education/speaker")) return "arts";
  return null;
}

interface CivicEvent {
  title?: string;
  type?: string[];
  venue?: string;
  startDate?: string;
  endDate?: string;
  description?: string;
  details_url?: string;
  tickets_url?: string;
  image_url?: string;
}

/**
 * The Civic Theatres' list: every event since 2019 (1.5 MB on 3 December 2026), in order of its first
 * day. Only its tail is read, from the first starting 120 days before the window (one series ran
 * a year: left out), not to parse it all in 10 ms. Days only, no times: a time is "to be told"
 * (the same show from Ticketmaster or Showpass, with its time, is one with it: src/merge.ts).
 */
export function parseCivic(raw: string, opts: { source: string; base: string; fromMs: number; toMs: number }): NormalizedEvent[] {
  const from = vanParts(opts.fromMs).date;
  const to = vanParts(opts.toMs - 1).date;
  const cutoff = vanParts(opts.fromMs - 120 * DAY).date;
  let at0 = -1;
  // the first month from the cutoff on that any event starts in
  for (let ym = cutoff.slice(0, 7); ym <= to.slice(0, 7) && at0 < 0; ym = addDays(`${ym}-01`, 32).slice(0, 7)) at0 = raw.indexOf(`"startDate":"${ym}`);
  if (at0 < 0) return [];
  const start = raw.lastIndexOf('{"title":', at0);
  if (start < 0) return [];
  const list = JSON.parse(`[${raw.slice(start)}`) as CivicEvent[];
  const out: NormalizedEvent[] = [];
  for (const e of list) {
    const s = e.startDate ?? "";
    const end = e.endDate && e.endDate >= s ? e.endDate : s;
    const place = CIVIC_PLACES[e.venue ?? ""] ?? null;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(s) || s > to || end < from || !e.title || !place) continue;
    const page = e.details_url ? opts.base + e.details_url : e.tickets_url;
    if (!page) continue;
    out.push({
      source: opts.source,
      sourceEventId: (e.details_url ?? page).replace(/^\/events\/|\/$/g, ""),
      url: page,
      title: clean(e.title),
      description: e.description ? plainText(e.description) || null : null,
      start: s,
      end: end !== s ? end : null,
      allDay: true,
      timeTBD: true,
      status: "scheduled",
      place,
      online: false,
      imageUrl: e.image_url ? opts.base + e.image_url.replace(/\?.*$/, "") : null,
      category: civicCategory(e.type ?? [], `${e.title} ${e.description ?? ""}`),
      sourceCategories: e.type ?? [],
    });
  }
  return out;
}

export const VIFF_CENTRE: Place = { name: "VIFF Centre", address: "1181 Seymour St", city: "Vancouver" };
const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

/**
 * VIFF's "What's On", a page of films (12 a page): each film's next three screenings (the rest are on
 * its own page), with the room ("VIFF Centre - VIFF Cinema"), whether it's free, its picture and
 * words. A film is 文化展览; VIFF Live's are concerts, the Kids Club's for children. "Thu Dec 03"
 * has no year: the window's, or the next for a date over two months before it.
 */
export function parseViff(html: string, opts: { source: string; fromMs: number }): { events: NormalizedEvent[]; pages: number } {
  if (!/<body[^>]*\bpage-template-whats-on\b/.test(html)) throw new Error("not VIFF's What's On");
  const year0 = Number(vanParts(opts.fromMs).date.slice(0, 4));
  const pages = Math.max(1, ...[...html.matchAll(/href="https:\/\/viff\.org\/whats-on\/page\/(\d+)\/"/g)].map((m) => Number(m[1])));
  const out: NormalizedEvent[] = [];
  for (const card of html.split('<div class="c-event-card c-event-card--listing').slice(1)) {
    const link = /<h3 class="c-event-card__title">\s*<a class="[^"]*" href="(https:\/\/viff\.org\/whats-on\/[^"]+)">([\s\S]*?)<\/a>/.exec(card);
    if (!link) continue;
    const title = clean(link[2]);
    const series = [...card.matchAll(/<div class="c-event-card__seasons">([\s\S]*?)<\/div>/g)].map((m) => plainText(m[1])).join(" ");
    const excerpt = /<p class="c-event-card__excerpt">([\s\S]*?)<\/p>/.exec(card)?.[1];
    const director = /<div class="c-event-card__subtitle">([\s\S]*?)<\/div>/.exec(card)?.[1];
    // its picture at 600 wide (the src is a 16x9 placeholder; the sizes are VIFF's own)
    const pic = /<img\s+src="(https:\/\/images\.viff\.org\/[^"?]+)/.exec(card)?.[1];
    const image = pic ? `${pic}?resize=600%2C337&gravity` : null;
    const category: Category = /\bVIFF Live\b/i.test(series) ? "concerts" : /\bKids\b/i.test(series) ? "family" : "arts";
    for (const inst of card.split('<div class="c-event-instance">').slice(1)) {
      const time = clock24(/<div class="c-event-instance__time">([^<]*)<\/div>/.exec(inst)?.[1]);
      const d = /<div class="c-event-instance__date">[\s\S]*?<span>\s*\w{3}\s+(\w{3})\s+(\d{1,2})\s*<\/span>/.exec(inst);
      const id = /data-instanceid="(\d+)"/.exec(inst)?.[1];
      const room = clean(/<span class="c-event-instance__venue">([^<]*)<\/span>/.exec(inst)?.[1] ?? "");
      const month = d ? MONTHS.indexOf(d[1].toLowerCase()) : -1;
      if (!time || !d || month < 0 || !id) continue;
      const md = `${String(month + 1).padStart(2, "0")}-${String(Number(d[2])).padStart(2, "0")}`;
      const year = fromVan(`${year0}-${md}T00:00`) < opts.fromMs - 60 * DAY ? year0 + 1 : year0;
      out.push({
        source: opts.source,
        sourceEventId: id,
        url: link[1],
        title,
        description: [director ? plainText(director) : "", excerpt ? plainText(excerpt) : "", room].filter(Boolean).join("\n") || null,
        start: at(`${year}-${md}`, time),
        allDay: false,
        status: "scheduled",
        place: VIFF_CENTRE,
        online: false,
        isFree: /access-free-event/.test(inst) ? true : null,
        imageUrl: image,
        category,
        sourceCategories: series ? [series] : [],
      });
    }
  }
  return { events: out, pages };
}
