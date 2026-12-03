// One event, listed by two sources (task A4, its first step): merged into one when published, the
// others' links kept under it ("也在 Showpass"). The way record linkage does it (Splink, the
// event-matcher crate): only events that could be one are compared ("blocking": the same day, from
// different sources, starting within 90 minutes, in the same area, at a place with a word in
// common), then their names are weighed. Cheap on purpose: the publish step has 10 ms of CPU for
// 800 events and more, so no similarity() (src/dedupe.ts, 13 to 16 µs a pair) for every pair.
import { READ_BY_AI_IDS } from "./sources";
import type { PublicEvent } from "./types";

/** Another source's listing of an event merged into it. */
export interface AlsoOn {
  source: string;
  url: string;
}

/** A listing merged into another: the one kept, the one left out, and why, for the log. */
export interface Merge {
  keep: string;
  drop: string;
  why: string;
}

/** Abbreviations the sources use for the same names. */
const ALIASES: Record<string, string> = { twu: "trinity western", sfu: "simon fraser", lec: "langley events centre", vpl: "public library" };
const ALIAS_RE = /\b(?:twu|sfu|lec|vpl)\b/g;
const SPLIT = /[^a-z0-9\u00c0-\u024f\u3400-\u9fff]+/;
/** Only the joining words: what's left of a place's name to compare when no word of it stands out. */
const JOINING = new Set(["the", "of", "at", "and", "on"]);
const TITLE_STOP = new Set([
  "the", "an", "and", "at", "vs", "with", "presents", "live", "in", "of", "on", "for", "by", "from", "to",
  "tickets", "ticket", "vancouver", "tour", "show", "event", "night", "edition",
]);
/** Words a lot of places have: two places don't share a name by one of these. */
const PLACE_STOP = new Set([
  "the", "of", "at", "and", "on", "room", "rooms", "hall", "floor", "level", "building", "main", "stage", "lounge",
  "library", "public", "branch", "centre", "center", "theatre", "theater", "arena", "arenas", "stadium", "field", "gym",
  "studio", "studios", "park", "club", "bar", "pub", "gallery", "church", "community", "sports", "events", "event",
  "university", "college", "campus", "school", "vancouver", "burnaby", "richmond", "surrey", "coquitlam", "langley",
  "north", "west", "east", "south", "new", "bc", "canada", "street", "st", "avenue", "ave", "road", "rd", "drive", "dr",
]);

const YEAR = /^20[23]\d$/;

/** A name's words (lower case, abbreviations spelled out), each once, without `stop`'s and years. */
function wordsOf(text: string, stop: Set<string>): string[] {
  const out: string[] = [];
  for (const w of text.toLowerCase().replace(ALIAS_RE, (m) => ALIASES[m]).split(SPLIT)) {
    if (w.length > 1 && !stop.has(w) && !out.includes(w) && !YEAR.test(w)) out.push(w);
  }
  return out;
}

/** A place's words: those few places have, and all of them. */
type Place = { few: string[]; all: string[] };

interface Card {
  e: PublicEvent;
  source: string;
  day: string;
  ms: number;
}

/** Words worked out once a publish for each name and each place, and only for the events compared. */
interface Words {
  title(c: Card): string[];
  place(c: Card): Place;
}

/** A word the two places' names share that few places have; or, with none, most of the shorter name. */
function samePlace(a: Place, b: Place): string | null {
  const word = a.few.find((w) => b.few.includes(w));
  if (word) return word;
  if (a.few.length || b.few.length || !a.all.length || !b.all.length) return null;
  const shared = a.all.filter((w) => b.all.includes(w));
  return shared.length / Math.min(a.all.length, b.all.length) >= 0.75 ? shared.join(" ") : null;
}

/**
 * Which listing of an event to keep: Steve's, then the organizer's own, then Ticketmaster, then
 * Showpass, then a tourism board's (its times are the AI's reading of its words: src/aiRead.ts).
 */
const RANK: Record<string, number> = { submitted: 0, ticketmaster: 2, showpass: 3, "showpass-season": 3 };
const rankOf = (c: Card) => (READ_BY_AI_IDS.has(c.source) ? 4 : (RANK[c.source] ?? 1));
const fuller = (e: PublicEvent) => (e.titleZh ? 1 : 0) + (e.summaryZh ? 1 : 0) + (e.imageUrl ? 1 : 0) + (e.priceMin !== null || e.isFree !== null ? 1 : 0);

/** Why two listings are one event, or null. */
/** Words that frame a name without making it another event: one source's "UBC Opera presents …" and "UBC Opera: …". */
const FRAMING = new Set(["presents", "present", "presented", "featuring", "feat", "live", "official"]);

function sameEvent(a: Card, b: Card, words: Words): string | null {
  if (a.day !== b.day) return null;
  const one = a.source === b.source;
  // a day the AI read off a tourism board's words and a ticket seller's time, for one show (BCMFF at
  // Centennial Theatre on 4 December 2026): the day and the place have to do
  const dayAndTime = !one && a.e.allDay !== b.e.allDay && (READ_BY_AI_IDS.has(a.source) || READ_BY_AI_IDS.has(b.source));
  if (a.e.allDay !== b.e.allDay && !dayAndTime) return null;
  const minutes = dayAndTime ? 0 : Math.abs(a.ms - b.ms) / 60_000;
  if (minutes > 90 || (one && minutes !== 0)) return null;
  if (a.e.allDay && b.e.allDay && (a.e.end ?? a.e.start).slice(0, 10) !== (b.e.end ?? b.e.start).slice(0, 10)) return null;
  if (a.e.area && b.e.area && a.e.area !== b.e.area) return null;
  // the place first: it's what rules most pairs out, and the names' words are only worked out after
  const place = a.e.venue && b.e.venue ? samePlace(words.place(a), words.place(b)) : null;
  if (!place && a.e.venue && b.e.venue) return null;
  const [ta, tb] = [words.title(a), words.title(b)];
  const shared = ta.filter((w) => tb.includes(w));
  const shorter = Math.min(ta.length, tb.length);
  const overlap = shared.length / Math.max(1, shorter);
  if (one) {
    // one source listing one event twice (UBC's calendar, for two of its departments): the very same
    // time and place, and every word of one name in the other's ("UBC Opera: …" and "UBC Opera
    // presents …"); a doubleheader ("Women's …", "Men's …") or a second show isn't
    const samePl = !!place || (!!a.e.venue && a.e.venue.trim().toLowerCase() === b.e.venue?.trim().toLowerCase());
    // the longer name's other words only frame it ("presents"): "(Ages 8-15)", "(page 2)" make another session
    const [long, short] = ta.length >= tb.length ? [ta, tb] : [tb, ta];
    const framed = long.every((w) => short.includes(w) || FRAMING.has(w));
    return samePl && shared.length >= 2 && overlap === 1 && framed ? `listed twice by ${a.source}: same time, same place, name ${shared.length}/${shorter}` : null;
  }
  if (place && dayAndTime) return shared.length >= 2 && overlap >= 0.6 ? `same place ("${place}"), a day read and a time, name ${shared.length}/${shorter}` : null;
  if (place) {
    // the same place: most of the shorter name's words in the other's
    if (shared.length >= 2 && overlap >= 0.6) return `same place ("${place}"), ${minutes} min apart, name ${shared.length}/${shorter}`;
    if (shared.length >= 1 && overlap === 1 && minutes === 0) return `same place ("${place}"), same time, name in the other's`;
    return null;
  }
  // no place in common to go by (one online, one with no place): the same time and nearly the same name
  if ((!a.e.venue || !b.e.venue) && minutes === 0 && shared.length >= 2 && overlap >= 0.8) return `same time, name ${shared.length}/${shorter}, no place to compare`;
  return null;
}

/**
 * The events with the listings of one event by several sources merged: the one kept is the
 * organizer's own where there is one, given what it lacks from the others (a picture, the Chinese,
 * the price), and their links in `alsoOn`. One source's two listings of one event (the same time,
 * place and name) are merged too, without a link to itself; but a group with two listings of one
 * source at different times isn't (a doubleheader, two shows of one night): which of them another
 * source's is can't be told.
 */
export function mergeDuplicates(events: PublicEvent[]): { events: PublicEvent[]; merges: Merge[] } {
  const cards: Card[] = events.map((e) => ({
    e,
    source: e.id.slice(0, e.id.indexOf(":")),
    day: e.start.slice(0, 10),
    ms: Date.parse(e.start.length === 10 ? `${e.start}T00:00:00-07:00` : e.start),
  }));
  const titles = new Map<string, string[]>();
  const places = new Map<string, Place>();
  const words: Words = {
    title(c) {
      let t = titles.get(c.e.title);
      if (!t) titles.set(c.e.title, (t = wordsOf(c.e.title, TITLE_STOP)));
      return t;
    },
    place(c) {
      const venue = c.e.venue ?? "";
      let p = places.get(venue);
      if (!p) {
        const all = wordsOf(venue, JOINING);
        places.set(venue, (p = { few: all.filter((w) => !PLACE_STOP.has(w)), all }));
      }
      return p;
    },
  };
  // blocking: by day, then by start time within it
  const byDay = new Map<string, number[]>();
  cards.forEach((c, i) => {
    const list = byDay.get(c.day);
    if (list) list.push(i);
    else byDay.set(c.day, [i]);
  });
  const parent = cards.map((_, i) => i);
  const root = (i: number): number => (parent[i] === i ? i : (parent[i] = root(parent[i])));
  const why = new Map<number, string>();
  // one source's listings judged the same event between themselves (src: "listed twice")
  const twin = cards.map((_, i) => i);
  const twinOf = (i: number): number => (twin[i] === i ? i : (twin[i] = twinOf(twin[i])));
  for (const list of byDay.values()) {
    if (list.length < 2) continue;
    list.sort((x, y) => cards[x].ms - cards[y].ms);
    const join = (x: number, y: number) => {
      const reason = sameEvent(cards[x], cards[y], words);
      if (!reason) return;
      why.set(y, reason);
      why.set(x, why.get(x) ?? reason);
      parent[root(y)] = root(x);
      if (cards[x].source === cards[y].source) twin[twinOf(y)] = twinOf(x);
    };
    for (let x = 0; x < list.length; x++) {
      for (let y = x + 1; y < list.length && cards[list[y]].ms - cards[list[x]].ms <= 90 * 60_000; y++) join(list[x], list[y]);
    }
    // a day the AI read (no time): against every timed listing of that day
    for (const x of list) if (cards[x].e.allDay && READ_BY_AI_IDS.has(cards[x].source)) for (const y of list) if (!cards[y].e.allDay) join(y, x);
  }
  const groups = new Map<number, number[]>();
  for (const i of why.keys()) {
    const group = groups.get(root(i));
    if (group) group.push(i);
    else groups.set(root(i), [i]);
  }
  const dropped = new Set<number>();
  const kept = new Map<number, PublicEvent>();
  const merges: Merge[] = [];
  for (const members of groups.values()) {
    if (members.length < 2) continue;
    // a source twice in the group: only when its listings were judged one event between themselves
    // (the same time, place and name); a doubleheader joined through another source's listing isn't
    const twins = new Map<string, Set<number>>();
    for (const i of members) twins.set(cards[i].source, (twins.get(cards[i].source) ?? new Set<number>()).add(twinOf(i)));
    if ([...twins.values()].some((t) => t.size > 1)) continue;
    const [first, ...rest] = [...members].sort((x, y) => rankOf(cards[x]) - rankOf(cards[y]) || fuller(cards[y].e) - fuller(cards[x].e) || cards[x].e.id.localeCompare(cards[y].e.id));
    const keep: PublicEvent = { ...cards[first].e, alsoOn: [] };
    for (const i of rest) {
      const o = cards[i].e;
      if (cards[i].source !== cards[first].source && !keep.alsoOn!.some((a) => a.url === o.url)) keep.alsoOn!.push({ source: o.sourceName, url: o.url });
      keep.imageUrl ??= o.imageUrl;
      if (!keep.titleZh && o.titleZh) [keep.titleZh, keep.summaryZh] = [o.titleZh, o.summaryZh];
      keep.summaryEn ??= o.summaryEn;
      if (keep.priceMin === null && keep.isFree === null) [keep.priceMin, keep.isFree] = [o.priceMin, o.isFree];
      keep.category ??= o.category;
      keep.venue ??= o.venue;
      keep.address ??= o.address;
      keep.area ??= o.area;
      if (keep.lat === undefined && o.lat !== undefined) [keep.lat, keep.lon] = [o.lat, o.lon];
      dropped.add(i);
      merges.push({ keep: keep.id, drop: o.id, why: why.get(i) ?? "" });
    }
    if (!keep.alsoOn!.length) delete keep.alsoOn;
    kept.set(first, keep);
  }
  return { events: cards.flatMap((c, i) => (dropped.has(i) ? [] : [kept.get(i) ?? c.e])), merges };
}
