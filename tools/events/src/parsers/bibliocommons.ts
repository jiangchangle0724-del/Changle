// Public libraries on BiblioCommons: their own events, as the RSS feed each of them offers
// (https://vpl.bibliocommons.com/events/rss/all), the soonest first, half a year of them, with the
// feed's own fields for an event (bc:start_date_local, bc:location). BiblioCommons' terms let a program
// read its feeds and nothing else of its pages: until 23 December 2026 this read the address those
// pages use themselves. In Greater Vancouver only Vancouver's (vpl) and Richmond's (yourlibrary) have
// events in theirs; Burnaby, Surrey, the North Shore's and the Tri-Cities' don't (and "bpl" is
// Boston's). Library programs are free. The library's own labels decide the category and the tags by
// rule: who it's for, what kind, which language. An event given by dates alone (an exhibition, a
// scavenger hunt over a week) is all-day.
import { fromVan, vanIso } from "../time";
import type { Category, Lang, NormalizedEvent, Tag } from "../types";
import { plainText } from "./ical";

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;
const KIDS = /baby|babies|toddler|preschool|school age|tween|famil(y|ies)|children|kids/i;
const NEWCOMERS = /newcomer|esl/i;
/** A language as the feed names it: in itself ("國語", "汉语"), or in English. */
const CHINESE = /chinese|mandarin|cantonese|[国國汉漢粤粵]语|[国國汉漢粤粵]語|中文|普通话/i;

/** The library's types and audiences to one of the 9 categories, or null (left to the AI). */
export function categoryOf(types: string[], audiences: string[]): Category | null {
  if (types.some((t) => /storytime/i.test(t)) || (audiences.length > 0 && audiences.every((a) => KIDS.test(a)))) return "family";
  if (types.some((t) => /performing arts|music & performances/i.test(t))) return "shows";
  if (types.some((t) => /career|employment|job/i.test(t))) return "career";
  if (types.some((t) => /film|author|talks|arts & culture|indigenous|book club|writing/i.test(t))) return "arts";
  if (types.some((t) => /meetup|games|gaming/i.test(t))) return "social";
  return null;
}

/** What's between two marks (the first of each), or null. */
function between(text: string, open: string, close: string): string | null {
  const from = text.indexOf(open);
  if (from < 0) return null;
  const to = text.indexOf(close, from + open.length);
  return to < 0 ? null : text.slice(from + open.length, to);
}
/** One of the feed's own fields, as text. */
const bc = (text: string, name: string) => plainText(between(text, `<bc:${name}>`, `</bc:${name}>`));
const ITEM = "<item>";
const START = "<bc:start_date_local>";
const startOf = (item: string) => between(item, START, "<")?.trim() ?? "";
const number = (s: string | null) => (s !== null && Number.isFinite(Number(s)) ? Number(s) : null);

/** Is this a library's events feed (its own, or a part of one: feedParts)? */
export const isLibraryFeed = (raw: string) => /^\s*<\?xml\b/.test(raw) && raw.slice(0, 1000).includes('xmlns:bc="http://bibliocommons.com/rss/1.0/modules/event/"');

/** Every event on a feed that has a name and a date. */
export function parseLibraryFeed(raw: string, source: string): NormalizedEvent[] {
  const out: NormalizedEvent[] = [];
  for (const item of raw.split(ITEM).slice(1)) {
    const url = between(item, "<link>", "</link>")?.trim() ?? "";
    const id = /\/events\/([0-9a-f]{24})$/.exec(url)?.[1];
    const title = plainText(between(item, "<title>", "</title>"));
    const start = startOf(item);
    const startMs = fromVan(start);
    if (!id || !title || !Number.isFinite(startMs)) continue;
    const end = bc(item, "end_date_local");
    const endMs = end ? fromVan(end) : NaN;
    // dates only ("2026-10-28" to "2026-11-03"): all-day, the end its last day
    const datesOnly = DATE_ONLY.test(start);
    const labels: Record<string, string[]> = {};
    for (const [, domain, name] of item.matchAll(/<category domain="(\w+)">([^<]*)</g)) (labels[domain] ??= []).push(plainText(name) ?? "");
    const { Audience: audiences = [], Type: types = [], Language: languages = [] } = labels;
    const online = bc(item, "is_virtual") === "true";
    const loc = online ? null : between(item, "<bc:location>", "</bc:location>");
    const chinese = languages.some((l) => CHINESE.test(l));
    const english = languages.length === 0 || languages.some((l) => /english/i.test(l));
    const lang: Lang = chinese ? (english && languages.length > 1 ? "both" : "zh") : "en";
    const tags: Tag[] = ["free"];
    if (audiences.some((a) => KIDS.test(a))) tags.push("kids");
    if (audiences.some((a) => NEWCOMERS.test(a))) tags.push("newcomers");
    if (chinese) tags.push("chinese");
    if (!online) tags.push("indoor");
    const place = !loc ? null : {
      name: bc(loc, "name"),
      address: [bc(loc, "number"), bc(loc, "street")].filter(Boolean).join(" ") || null,
      city: bc(loc, "city"),
      postalCode: bc(loc, "zip"),
      lat: number(bc(loc, "latitude")),
      lon: number(bc(loc, "longitude")),
    };
    // (its pictures' address leads on to this one)
    const image = /<enclosure url="(https?:\/\/[^"]+)" type="image\//.exec(item)?.[1];
    const words = between(item, "<description>", "</description>");
    out.push({
      source,
      sourceEventId: id,
      url,
      title,
      description: plainText(words && (between(words, "<![CDATA[", "]]>") ?? words)),
      start: datesOnly ? start : vanIso(startMs),
      end: datesOnly ? (end && DATE_ONLY.test(end) ? end : null) : Number.isFinite(endMs) ? vanIso(endMs) : null,
      allDay: datesOnly,
      status: bc(item, "is_cancelled") === "true" ? "cancelled" : "scheduled",
      place,
      online,
      priceMin: 0,
      priceMax: 0,
      isFree: true,
      category: categoryOf(types, audiences),
      sourceCategories: [...types, ...audiences],
      tags,
      lang,
      imageUrl: image?.replace(/^http:/, "https:").replace("/events/images/", "/events/uploads/images/") ?? null,
      organizer: place?.name ?? null,
    });
  }
  return out;
}

/** Has the feed come as far as `ms`, by the last event's start in what came last? (4 MB of it is half a year; two weeks are a tenth.) */
export function feedReaches(newest: string, ms: number): boolean {
  const at = newest.lastIndexOf(START);
  return at >= 0 && fromVan(startOf(newest.slice(at))) >= ms;
}

/** Events in one part of a feed: a part is a step of the run, with 10 ms of CPU. */
const PART = 50;
/** At a part's end: there's another after it. */
const MORE = "<!-- more in the next part -->";
export const moreAfter = (part: string) => part.endsWith(MORE);

/** A feed's events that start before `toMs`, in parts, each of them a feed the parser reads. */
export function feedParts(raw: string, toMs: number, size = PART): string[] {
  const [head, ...items] = raw.split(ITEM);
  const close = "</item>";
  // (cut off half-way, an event is past the window: that's where reading stopped)
  const mine = items.filter((i) => i.includes(close) && fromVan(startOf(i)) < toMs).map((i) => ITEM + i.slice(0, i.indexOf(close) + close.length));
  const parts = Array.from({ length: Math.max(1, Math.ceil(mine.length / size)) }, (_, n) => mine.slice(n * size, (n + 1) * size));
  return parts.map((of, n) => `${[head.trimEnd(), ...of].join("\n")}\n</channel></rss>${n < parts.length - 1 ? MORE : ""}`);
}
