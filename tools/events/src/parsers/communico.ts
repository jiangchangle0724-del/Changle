// A library's calendar on Communico (Coquitlam's: coquitlam.libnet.info): the JSON its own page asks
// for (/eeventcaldata), every program between two days in one answer.
import { fromVan, vanIso } from "../time";
import type { Category, NormalizedEvent, Place, Tag } from "../types";
import { plainText } from "./ical";
import { decodeEntities } from "./jsonld";

interface CommunicoEvent {
  id?: string;
  title?: string;
  sub_title?: string;
  description?: string;
  long_description?: string;
  /** "2026-12-23 10:00:00", Vancouver's wall clock */
  event_start?: string;
  event_end?: string;
  /** "Branch - City Centre" */
  location?: string;
  /** "City Centre Discovery Lab " */
  venues?: string;
  venue_type?: string;
  url?: string;
  private_event?: string;
  /** "Adults", "Kids (6-12)": who it's for. */
  agesArray?: string[];
  tagsArray?: string[];
  registration_cost?: string;
}

const WALL = /^\d{4}-\d\d-\d\d \d\d:\d\d/;
const at = (s: string) => vanIso(fromVan(s.slice(0, 16).replace(" ", "T")));

export function parseCommunico(raw: string, opts: { source: string; branches: Record<string, Place> }): NormalizedEvent[] {
  const list = JSON.parse(raw) as unknown;
  if (!Array.isArray(list)) throw new Error("not a Communico calendar");
  const out: NormalizedEvent[] = [];
  for (const e of list as CommunicoEvent[]) {
    const title = decodeEntities(e?.title ?? "").trim();
    if (!e?.id || !title || !WALL.test(e.event_start ?? "") || e.private_event === "1") continue;
    const branch = (e.location ?? "").replace(/^Branch\s*-\s*/i, "").trim();
    const online = /\b(online|virtual|zoom)\b/i.test(`${branch} ${e.venues ?? ""} ${e.venue_type ?? ""}`);
    const ages = Array.isArray(e.agesArray) ? e.agesArray.filter((a) => typeof a === "string") : [];
    const kids = ages.length > 0 && !ages.some((a) => /adult|senior|all ages|everyone/i.test(a));
    const cost = Number(e.registration_cost ?? 0);
    const tags: Tag[] = [...(cost > 0 ? [] : (["free"] as const)), ...(kids ? (["kids"] as const) : [])];
    const category: Category | null = kids ? "family" : null;
    out.push({
      source: opts.source,
      sourceEventId: e.id,
      url: e.url && /^https:\/\//.test(e.url) ? e.url : `https://coquitlam.libnet.info/event/${e.id}`,
      title,
      description: plainText(e.long_description || e.description),
      start: at(e.event_start!),
      end: WALL.test(e.event_end ?? "") && e.event_end! > e.event_start! ? at(e.event_end!) : null,
      allDay: false,
      status: /\bcancell?ed\b/i.test(`${title} ${e.sub_title ?? ""}`) ? "cancelled" : "scheduled",
      place: online ? null : (opts.branches[branch] ?? null),
      online,
      priceMin: cost > 0 ? cost : 0,
      isFree: cost > 0 ? false : true,
      category,
      sourceCategories: [...ages, ...(Array.isArray(e.tagsArray) ? e.tagsArray.filter((t) => typeof t === "string") : [])],
      tags,
      organizer: "Coquitlam Public Library",
    });
  }
  return out;
}
