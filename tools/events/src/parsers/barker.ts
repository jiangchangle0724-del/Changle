// A cinema's calendar on the Barker Events plugin (the Rio Theatre, the Park Theatre): the list its own
// calendar page asks for (/wp-json/barker/v1/listings), open to anyone, a line a screening or a show.
import { vanIso } from "../time";
import type { NormalizedEvent, Place } from "../types";
import { decodeEntities } from "./jsonld";

interface Listing {
  id?: number;
  event?: { id?: number; title?: string; link?: string };
  /** "2026-12-23T13:00:00-07:00" */
  start_time?: string;
  tickets_link?: string;
  sold_out?: boolean;
}

/** On its calendar, and nothing to go to: a day it's shut or let, an extra for a show listed beside it. */
const NOT_ON = /\b(closed|private (event|rental)|rental|add-on)\b/i;

export function parseBarker(raw: string, opts: { source: string; place: Place }): NormalizedEvent[] {
  const list = JSON.parse(raw) as unknown;
  if (!Array.isArray(list)) throw new Error("not a list of a cinema's screenings");
  const out: NormalizedEvent[] = [];
  for (const l of list as Listing[]) {
    const title = decodeEntities(l?.event?.title ?? "").trim();
    const link = l?.event?.link ?? "";
    const start = Date.parse(l?.start_time ?? "");
    if (!l?.id || !title || !/^https:\/\//.test(link) || !Number.isFinite(start) || NOT_ON.test(title)) continue;
    const film = link.includes("/movie/");
    out.push({
      source: opts.source,
      sourceEventId: String(l.id),
      url: link,
      title,
      start: vanIso(start),
      end: null,
      allDay: false,
      status: l.sold_out ? "soldout" : "scheduled",
      place: opts.place,
      online: false,
      // its films are 文化展览, as VIFF Centre's are; what isn't a film is a concert, comedy, a party
      category: film ? "arts" : null,
      sourceCategories: film ? ["Film"] : [],
      organizer: opts.place.name,
    });
  }
  return out;
}
