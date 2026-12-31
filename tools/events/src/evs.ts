// The published events as the pages have them (src/view/ev.ts): one language, light pictures, short names.
import { SOURCE_ZH, webUrl, type Lang } from "./labels";
import { lighter, picKey, throughUs } from "./pictures";
import { shown } from "./title";
import type { PublicEvent, Tag } from "./types";
import { dayOf, type Ev } from "./view/ev";
import { slugOf } from "./view/slug";

/** The libraries' programs: many, alike, and with the same banners. Not the ones to show first. */
export const LIBRARY = /^(vpl|rpl|bpl|[a-z-]+-library):/;
/** Somebody else's at a library (WorkBC's résumé clinic at a branch, a conversation circle): with the libraries' own. Library Square is a pub. */
const AT_A_LIBRARY = /\blibrar(y|ies)\b(?! (square|pub|district))/i;

export const isFree = (e: Pick<PublicEvent, "isFree" | "tags">) => e.isFree === true || e.tags.includes("free");

export const LANGS = ["zh", "en"] as const satisfies readonly Lang[];

/** A source by the name people use in the page's language. */
export const sourceName = (name: string, lang: Lang) => (lang === "zh" ? (SOURCE_ZH[name] ?? name) : name);

/**
 * The pictures several different events share: a library's one banner for all its programs ("Activities
 * and Games" on 114 events on 29 November). Shown on every card they made the list one long repeat, so
 * they're left out; a show's own poster on each of its dates (one name) stays.
 */
export function sharedPictures(events: PublicEvent[]): Set<string> {
  const names = new Map<string, Set<string>>();
  for (const e of events) {
    if (!e.imageUrl) continue;
    const seen = names.get(e.imageUrl);
    if (seen) seen.add(e.title);
    else names.set(e.imageUrl, new Set([e.title]));
  }
  return new Set([...names].filter(([, titles]) => titles.size >= 3).map(([url]) => url));
}

/** The event's own picture over https; null when it has none, or one others share. */
export const pictureOf = (e: PublicEvent, shared: Set<string>): string | null =>
  e.imageUrl && !shared.has(e.imageUrl) ? webUrl(e.imageUrl.replace(/^http:\/\//i, "https://")) : null;

const TAG: Partial<Record<Tag, string>> = { kids: "k", indoor: "i", outdoor: "o", newcomers: "n", students: "s" };

/** "2026-12-25T19:00:00-08:00" → "2026-12-25T19:00": every time here is Vancouver's. */
const short = (iso: string) => iso.slice(0, 16);

export function evOf(e: PublicEvent, lang: Lang, shared: Set<string>): Ev {
  const zh = lang === "zh";
  const name = shown(e.title);
  const t = zh && e.titleZh ? e.titleZh : name;
  const ev: Ev = { s: slugOf(e.id), id: e.id, t, a: e.allDay || e.timeTBD ? dayOf(e.start) : short(e.start), n: sourceName(e.sourceName, lang) };
  if (t !== name) ev.o = name;
  const x = zh ? e.summaryZh : e.summaryEn;
  if (x) ev.x = x;
  if (e.end) ev.b = short(e.end);
  if (e.timeTBD) ev.k = 2;
  else if (e.allDay) ev.k = 1;
  if (e.venue) ev.v = e.venue;
  // the street is enough next to the area ("3461 Ross Drive", not the city, province and postcode)
  const street = e.address ? e.address.split(",")[0].trim() : "";
  if (street) ev.d = street;
  if (e.area) ev.r = e.area;
  if (e.category) ev.c = e.category;
  if (isFree(e)) ev.f = 1;
  else if (e.priceMin !== null) ev.p = e.priceMin;
  const pic = pictureOf(e, shared);
  if (pic) {
    const light = throughUs(pic) ? `/go/pic/${picKey(pic)}` : lighter(pic);
    ev.g = light;
    if (light !== pic) ev.h = pic;
  }
  const u = webUrl(e.url);
  if (u) ev.u = u;
  if (e.alsoOn?.length) ev.also = e.alsoOn.map((a) => [sourceName(a.source, lang), webUrl(a.url)]);
  if (e.status !== "scheduled") ev.st = e.status;
  if (e.lang === "zh" || e.lang === "both") ev.l = e.lang;
  if (e.featured) ev.w = 1;
  if (e.lat !== undefined && e.lon !== undefined) {
    ev.y = Math.round(e.lat * 1e5) / 1e5;
    ev.z = Math.round(e.lon * 1e5) / 1e5;
  }
  if (LIBRARY.test(e.id) || AT_A_LIBRARY.test(e.venue ?? "")) ev.lib = 1;
  const q = e.tags.map((tag) => TAG[tag] ?? "").join("") + (e.online ? "w" : "");
  if (q) ev.q = q;
  return ev;
}
