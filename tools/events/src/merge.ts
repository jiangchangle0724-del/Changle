// One event, listed by two sources (task A4, its first step): merged into one when published, the
// others' links kept under it ("也在 Showpass"). The way record linkage does it (Splink, the
// event-matcher crate): only events that could be one are compared ("blocking": the same day, from
// different sources, starting within 90 minutes, in the same area, at a place with a word in
// common), then their names are weighed. Cheap on purpose: the publish step has 10 ms of CPU for
// 800 events and more, so no similarity() (src/dedupe.ts, 13 to 16 µs a pair) for every pair.
import { DAY_ONLY_IDS, TOURISM_BOARDS } from "./sources";
import { doorOf, onlyTown } from "./towns";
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
const ALIASES: Record<string, string | undefined> = { twu: "trinity western", sfu: "simon fraser", lec: "langley events centre", vpl: "public library" };
/** Only the joining words: what's left of a place's name to compare when no word of it stands out. */
const JOINING = new Set(["the", "of", "at", "and", "on"]);
const TITLE_STOP = new Set([
  "the", "an", "and", "at", "vs", "with", "presents", "live", "in", "of", "on", "for", "by", "from", "to",
  "tickets", "ticket", "vancouver", "tour", "show", "event", "night", "nights", "edition",
]);
/** Words a lot of places have: two places don't share a name by one of these. */
const PLACE_STOP = new Set([
  "the", "of", "at", "and", "on", "room", "rooms", "hall", "floor", "level", "building", "main", "stage", "lounge",
  "library", "public", "branch", "centre", "center", "theatre", "theater", "arena", "arenas", "stadium", "field", "gym",
  "studio", "studios", "park", "club", "bar", "pub", "gallery", "church", "community", "sports", "events", "event",
  "university", "college", "campus", "school", "vancouver", "burnaby", "richmond", "surrey", "coquitlam", "langley",
  "north", "west", "east", "south", "new", "bc", "canada", "street", "st", "avenue", "ave", "road", "rd", "drive", "dr",
  // what kind of place it is, or whose town (Grouse Mountain isn't Cypress Mountain, nor the Fox Cabaret the Roxy Cabaret)
  "mountain", "cabaret", "nightclub", "ballroom", "brewing", "brewery", "taproom", "taphouse", "restaurant", "kitchen",
  "hotel", "casino", "conference", "convention", "coliseum", "forum", "art", "arts", "cultural", "museum", "market", "mall",
  "house", "company", "co", "city", "village", "hill", "island", "westminster", "abbotsford", "chilliwack", "for",
  // (two boats: the Burrard Queen and the Queen of Diamonds)
  "queen",
]);

const isYear = (w: string) => w.length === 4 && /^20[23]\d$/.test(w);
/** A letter (Latin, with its accents, or Chinese) or a digit, by its code. */
const inWord = (c: number) => (c >= 97 && c <= 122) || (c >= 48 && c <= 57) || (c >= 0xc0 && c <= 0x24f) || (c >= 0x3400 && c <= 0x9fff);

/**
 * A name's words (lower case, abbreviations spelled out), each once, without `stop`'s and years. Read
 * a letter at a time: a pattern took three times as long, and a publish does it for every name.
 */
function wordsOf(text: string, stop: Set<string>, folded = false): string[] {
  const t = text.toLowerCase();
  const out: string[] = [];
  let from = -1;
  for (let i = 0; i <= t.length; i++) {
    const c = i < t.length ? t.charCodeAt(i) : 0;
    // (Showpass's "Noël" and the tourism board's "Noel": the few names with an accent, read again without)
    if (c >= 0xc0 && c <= 0x24f && !folded) return wordsOf(t.normalize("NFD").replace(/[\u0300-\u036f]/g, ""), stop, true);
    if (i < t.length && inWord(c)) {
      if (from < 0) from = i;
      continue;
    }
    if (from < 0) continue;
    const word = t.slice(from, i);
    from = -1;
    for (const w of ALIASES[word]?.split(" ") ?? [word]) if (w.length > 1 && !stop.has(w) && !isYear(w) && !out.includes(w)) out.push(w);
  }
  return out;
}

/** A place's words: those few places have, and all of them; and whether it only says a town (src/towns.ts). */
type Place = { few: string[]; all: string[]; town: boolean };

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
  door(c: Card): string | null;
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
 * One street and number, whatever each calls the place (the Convention Centre's "East Building" and
 * Showpass's "999 Canada Place", 26 December 2026). Says less than a name: a pier's boats share one too.
 */
function sameDoor(a: Card, b: Card, words: Words): string | null {
  const door = words.door(a);
  return door !== null && door === words.door(b) ? door : null;
}

/**
 * Which listing of an event to keep: Steve's, then the organizer's own, then Ticketmaster, then
 * Showpass, then a tourism board's (its times are the AI's reading of its words: src/aiRead.ts).
 */
const RANK: Record<string, number> = { submitted: 0, ticketmaster: 2, showpass: 3, "showpass-season": 3 };
const rankOf = (c: Card) => (DAY_ONLY_IDS.has(c.source) || TOURISM_BOARDS.has(c.source) ? 4 : (RANK[c.source] ?? 1));
const fuller = (e: PublicEvent) => (e.titleZh ? 1 : 0) + (e.summaryZh ? 1 : 0) + (e.imageUrl ? 1 : 0) + (e.priceMin !== null || e.isFree !== null ? 1 : 0);

/** Within a kilometre of each other on the map: a park's lake and its plaza. (At 49° north, in kilometres a degree.) */
const near = (a: PublicEvent, b: PublicEvent) =>
  a.lat !== undefined && a.lon !== undefined && b.lat !== undefined && b.lon !== undefined && Math.hypot((a.lat - b.lat) * 111.2, (a.lon - b.lon) * 72.7) <= 1;

/** Words that frame a name without making it another event: one source's "UBC Opera presents …" and "UBC Opera: …". */
const FRAMING = new Set(["presents", "present", "presented", "featuring", "feat", "live", "official"]);

/** Why two listings are one event, or null. */
function sameEvent(a: Card, b: Card, words: Words): string | null {
  if (a.day !== b.day) return null;
  const one = a.source === b.source;
  // a day the AI read off a tourism board's words and a ticket seller's time, for one show (BCMFF at
  // Centennial Theatre on 4 December 2026): the day and the place have to do
  const dayAndTime = !one && a.e.allDay !== b.e.allDay && (DAY_ONLY_IDS.has(a.source) || DAY_ONLY_IDS.has(b.source));
  if (a.e.allDay !== b.e.allDay && !dayAndTime) return null;
  const minutes = dayAndTime ? 0 : Math.abs(a.ms - b.ms) / 60_000;
  if (minutes > 90 || (one && minutes !== 0)) return null;
  if (a.e.allDay && b.e.allDay && (a.e.end ?? a.e.start).slice(0, 10) !== (b.e.end ?? b.e.start).slice(0, 10)) return null;
  if (a.e.area && b.e.area && a.e.area !== b.e.area) return null;
  // the place first: it's what rules most pairs out, and the names' words are only worked out after
  // (between two sources, a town or a part of one is no place to go by: the West End's Polar Bear Swim is English Bay's)
  const somewhere = !!a.e.venue && !!b.e.venue && (one || !(words.place(a).town || words.place(b).town));
  const named = somewhere ? samePlace(words.place(a), words.place(b)) : null;
  const door = somewhere && !named ? sameDoor(a, b, words) : null;
  const place = named ?? door;
  // a tourism board's listing of somebody's event, by its hours: the same start and end to the minute, at one place or a
  // walk apart (never two branches of a library with one story time at the same hour)
  const board = TOURISM_BOARDS.has(a.source) !== TOURISM_BOARDS.has(b.source) && minutes === 0 && !!a.e.end && a.e.end === b.e.end && (!!place || near(a.e, b.e));
  if (!place && somewhere && !board) return null;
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
  // two parties of one night at one place share the night's words ("NAZAARA NEW YEAR'S EVE 2027" and a boat's
  // "New Year's Eve Boat Party", off the same pier): the names have to share more than those, two words by the
  // street alone, or one be all in the other
  const own = shared.filter((w) => !NIGHT_WORDS.has(w)).length;
  // (a word of its own at one place, two at places each calls its own way: "Light up the Lake – Lights at Lafarge", at
  // the lake; the city's "Park Spark: Light up the Lake!", at the park's plaza; 9 January 2027)
  if (board && own >= (place ? 1 : 2)) return `a tourism board's, at the same hours, name ${shared.length}/${shorter}`;
  if (!place && somewhere) return null;
  if (place && own < (door ? 2 : 1) && !(overlap === 1 && (named || own))) return null;
  if (place && dayAndTime) return shared.length >= 2 && overlap >= 0.6 ? `same place ("${place}"), a day read and a time, name ${shared.length}/${shorter}` : null;
  if (place) {
    // the same place: most of the shorter name's words in the other's
    if (shared.length >= 2 && overlap >= 0.6) return `same place ("${place}"), ${minutes} min apart, name ${shared.length}/${shorter}`;
    if (shared.length >= 1 && overlap === 1 && minutes === 0) return `same place ("${place}"), same time, name in the other's`;
    return null;
  }
  // no place in common to go by (one online, one with no place): the same time and nearly the same name,
  // and one that says more than what day it is (every "New Year's Eve Party" of a town isn't one)
  if (!somewhere && minutes === 0 && shared.length >= 2 && overlap >= 0.8 && own >= 2) return `same time, name ${shared.length}/${shorter}, no place to compare`;
  return null;
}

/** It says a place to go to, not only a town. */
const placed = (e: PublicEvent) => !!e.venue && !onlyTown(e.venue);
/** The place's name is only its street ("999 Canada Place"). */
const onlyStreet = (e: PublicEvent) => !!e.venue && doorOf(e.venue) !== null && doorOf(e.venue) === doorOf(e.address);

/** What a concert or a club night is: its kind, and the words that only say what kind of night it is. */
const NIGHT_KINDS = new Set(["concerts", "nightlife"]);
const NIGHT_WORDS = new Set([
  "party", "parties", "dance", "dancing", "rave", "dj", "djs", "club", "music", "concert", "concerts", "shows",
  "christmas", "xmas", "holiday", "holidays", "nye", "new", "year", "years", "eve", "friday", "fridays", "saturday",
  "saturdays", "sunday", "sundays", "monday", "mondays", "tuesday", "tuesdays", "wednesday", "wednesdays", "thursday",
  "thursdays", "free", "rsvp", "pres", "present", "presented", "vol", "special", "world", "hits", "after", "afterparty",
  "late", "early", "matinee", "evening", "all", "ages", "guest", "guests", "list", "vip", "feat", "ft", "featuring",
  "official", "release", "album", "edm", "house", "techno", "tribute", "band", "dec", "december",
]);

/**
 * A concert or a club night that the venue names one way and a ticket seller another (Fortune Sound
 * Club's "PROPAGATE PRES. CRUSH3d" at 10 pm and Ticketmaster's "Crush3d (Free RSVP)" at 9; its "WHY?"
 * at 7 and Ticketmaster's "WHY? with Kitty Ray" at 8, 4 December 2026): two sources, both music, at
 * one place, within the 90 minutes, sharing a word that isn't only the kind of night, or a number.
 */
function musicNight(a: Card, b: Card, words: Words): string | null {
  if (a.source === b.source || a.day !== b.day || a.e.allDay || b.e.allDay) return null;
  if (!NIGHT_KINDS.has(a.e.category ?? "") || !NIGHT_KINDS.has(b.e.category ?? "")) return null;
  const minutes = Math.abs(a.ms - b.ms) / 60_000;
  if (minutes > 90 || (a.e.area && b.e.area && a.e.area !== b.e.area)) return null;
  const place = a.e.venue && b.e.venue ? (samePlace(words.place(a), words.place(b)) ?? sameDoor(a, b, words)) : null;
  if (!place) return null;
  const tb = words.title(b);
  const word = words.title(a).find((w) => tb.includes(w) && !NIGHT_WORDS.has(w) && !/^\d+$/.test(w));
  return word ? `same place ("${place}"), ${minutes} min apart, both music, name sharing "${word}"` : null;
}

/**
 * The events with the listings of one event by several sources merged: the one kept is the
 * organizer's own where there is one, given what it lacks from the others (a picture, the Chinese,
 * the price), and their links in `alsoOn`. One source's two listings of one event (the same time,
 * place and name) are merged too, without a link to itself; but a group with two listings of one
 * source at different times isn't (a doubleheader, two shows of one night): which of them another
 * source's is can't be told. A list's day (no time) that the others show as two shows that day (a
 * matinee and an evening) is left out, both shows kept, each with its link.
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
  const doors = new Map<string, string | null>();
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
        places.set(venue, (p = { few: all.filter((w) => !PLACE_STOP.has(w)), all, town: onlyTown(venue) }));
      }
      return p;
    },
    door(c) {
      const address = c.e.address ?? "";
      let d = doors.get(address);
      if (d === undefined) doors.set(address, (d = doorOf(address)));
      return d;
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
  // a list's day that is two of the others' shows: the shows it is
  const covered = new Map<number, number[]>();
  for (const list of byDay.values()) {
    if (list.length < 2) continue;
    list.sort((x, y) => cards[x].ms - cards[y].ms);
    // only two names with a word in common are ever one event: each listing against those after it that
    // share one with it, not against every other of its hour and a half (a day has a hundred and more)
    const at = new Map<string, number[]>();
    list.forEach((i, n) => {
      for (const w of words.title(cards[i])) {
        const same = at.get(w);
        if (same) same.push(n);
        else at.set(w, [n]);
      }
    });
    const ms = list.map((i) => cards[i].ms);
    const met = new Int32Array(list.length);
    let asked = 0;
    /** Of the day's list, the places after `x` of those that share a word with it and start within 90 minutes, in order. */
    const after = (x: number): number[] => {
      const found: number[] = [];
      const until = ms[x] + 90 * 60_000;
      const { source } = cards[list[x]];
      asked++;
      for (const w of words.title(cards[list[x]])) {
        const same = at.get(w)!;
        for (let k = same.length - 1; k >= 0 && same[k] > x; k--) {
          const y = same[k];
          // (a source's own two listings are one only at the very same minute)
          if (met[y] === asked || ms[y] > until || (ms[y] !== ms[x] && cards[list[y]].source === source)) continue;
          met[y] = asked;
          found.push(y);
        }
      }
      return found.sort((p, q) => p - q);
    };
    const join = (x: number, y: number) => {
      const reason = sameEvent(cards[x], cards[y], words);
      if (!reason) return;
      why.set(y, reason);
      why.set(x, why.get(x) ?? reason);
      parent[root(y)] = root(x);
      if (cards[x].source === cards[y].source) twin[twinOf(y)] = twinOf(x);
    };
    for (let x = 0; x < list.length; x++) {
      for (const y of after(x)) join(list[x], list[y]);
    }
    // a day the AI read or a list gives (no time): against every timed listing of that day; when the
    // ones it matches are two shows, not one (the Civic Theatres' "Chelsea Handler" on 6 December 2026,
    // Ticketmaster's at 7 and at 9:30), it's both, so it joins neither
    for (const x of list) {
      if (!cards[x].e.allDay || !DAY_ONLY_IDS.has(cards[x].source)) continue;
      const near = new Set(words.title(cards[x]).flatMap((w) => at.get(w)!.map((n) => list[n])));
      const shows = list.filter((y) => near.has(y) && !cards[y].e.allDay && sameEvent(cards[y], cards[x], words));
      if (new Set(shows.map(root)).size > 1 && !why.has(x)) covered.set(x, shows);
      else for (const y of shows) join(y, x);
    }
    // a concert or a club night named one way by the venue and another by a ticket seller, between
    // listings nothing else was joined to (a seller's second listing of the night can't undo the first)
    for (let x = 0; x < list.length; x++) {
      if (!NIGHT_KINDS.has(cards[list[x]].e.category ?? "")) continue;
      for (const y of after(x)) {
        const [a, b] = [list[x], list[y]];
        if (why.has(a) || why.has(b) || covered.has(a) || covered.has(b)) continue;
        const reason = musicNight(cards[a], cards[b], words);
        if (!reason) continue;
        why.set(a, reason);
        why.set(b, reason);
        parent[root(b)] = root(a);
      }
    }
  }
  const groups = new Map<number, number[]>();
  for (const i of why.keys()) {
    const group = groups.get(root(i));
    if (group) group.push(i);
    else groups.set(root(i), [i]);
  }
  const dropped = new Set<number>();
  const kept = new Map<number, PublicEvent>();
  // a dropped listing's: the one kept for it
  const keptFor = new Map<number, number>();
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
      // where it is, from the one that says, when the one kept only says which town
      if (!placed(keep) && placed(o)) {
        [keep.venue, keep.address, keep.area] = [o.venue, o.address, o.area ?? keep.area];
        if (o.lat !== undefined) [keep.lat, keep.lon] = [o.lat, o.lon];
      }
      if (onlyStreet(keep) && placed(o) && !onlyStreet(o)) keep.venue = o.venue;
      keep.venue ??= o.venue;
      keep.address ??= o.address;
      keep.area ??= o.area;
      if (keep.lat === undefined && o.lat !== undefined) [keep.lat, keep.lon] = [o.lat, o.lon];
      dropped.add(i);
      keptFor.set(i, first);
      merges.push({ keep: keep.id, drop: o.id, why: why.get(i) ?? "" });
    }
    if (!keep.alsoOn!.length) delete keep.alsoOn;
    kept.set(first, keep);
  }
  for (const [x, shows] of covered) {
    const day = cards[x].e;
    const keeps = [...new Set(shows.map((y) => keptFor.get(y) ?? y))];
    for (const k of keeps) {
      const e = kept.get(k) ?? cards[k].e;
      const alsoOn = [...(e.alsoOn ?? [])];
      if (cards[k].source !== cards[x].source && !alsoOn.some((a) => a.url === day.url)) alsoOn.push({ source: day.sourceName, url: day.url });
      const zh = !e.titleZh && day.titleZh ? { titleZh: day.titleZh, summaryZh: day.summaryZh } : {};
      kept.set(k, { ...e, ...zh, imageUrl: e.imageUrl ?? day.imageUrl, ...(alsoOn.length ? { alsoOn } : {}) });
    }
    dropped.add(x);
    merges.push({ keep: kept.get(keeps[0])!.id, drop: day.id, why: `a day listed, and ${keeps.length} shows that day: the day's listing left out` });
  }
  boardsRuns(cards, words, dropped, kept, merges);
  return { events: cards.flatMap((c, i) => (dropped.has(i) ? [] : [kept.get(i) ?? c.e])), merges };
}

/** What a board adds to a show's own name: "Jack & the Beanstalk Panto". */
const BOARD_ADDS = new Set(["panto", "pantomime", "musical", "holiday", "annual", ...FRAMING]);
const lastDay = (e: PublicEvent) => (e.end ?? e.start).slice(0, 10);

/**
 * A tourism board's run of days that the show's own people list too, as a run of other days or night
 * by night ("Jack and the Beanstalk", 18 December to 3 January, somewhere in New Westminster; Massey
 * Theatre's own, from 31 December; 24 December 2026): the board's is left out, its link kept under theirs.
 */
function boardsRuns(cards: Card[], words: Words, dropped: Set<number>, kept: Map<number, PublicEvent>, merges: Merge[]): void {
  const runs = cards.flatMap((c, i) => (TOURISM_BOARDS.has(c.source) && !dropped.has(i) && lastDay(c.e) > c.day ? [i] : []));
  if (!runs.length) return;
  const asked = new Set(runs.flatMap((i) => words.title(cards[i])));
  const by = new Map<string, number[]>();
  cards.forEach((c, i) => {
    if (TOURISM_BOARDS.has(c.source) || dropped.has(i)) return;
    for (const w of words.title(c)) {
      if (!asked.has(w)) continue;
      const list = by.get(w);
      if (list) list.push(i);
      else by.set(w, [i]);
    }
  });
  for (const x of runs) {
    const board = cards[x];
    const mine = words.title(board);
    const own = [...new Set(mine.flatMap((w) => by.get(w) ?? []))].filter((y) => {
      const o = cards[y];
      const theirs = words.title(o);
      const shared = mine.filter((w) => theirs.includes(w)).length;
      if (shared < 2) return false;
      const same = ![...mine, ...theirs].some((w) => !(mine.includes(w) && theirs.includes(w)) && !BOARD_ADDS.has(w));
      // or one run named by its place: the board's "Noel Holiday Light Festival & Bright Nights" is Showpass's "Noel Surrey
      // with the Magic of Bright Nights", at "Noël Holiday Light Festival"
      const byPlace = !same && shared < mine.length && lastDay(o.e) > o.day && placed(o.e) && mine.every((w) => theirs.includes(w) || words.place(o).all.includes(w));
      if (!same && !byPlace) return false;
      if (o.day > lastDay(board.e) || lastDay(o.e) < board.day) return false;
      if (o.e.area && board.e.area && o.e.area !== board.e.area) return false;
      return !placed(o.e) || !placed(board.e) || !!samePlace(words.place(o), words.place(board));
    });
    if (!own.length) continue;
    for (const y of own) {
      const e = kept.get(y) ?? cards[y].e;
      if ((e.alsoOn ?? []).some((a) => a.url === board.e.url)) continue;
      kept.set(y, { ...e, imageUrl: e.imageUrl ?? board.e.imageUrl, alsoOn: [...(e.alsoOn ?? []), { source: board.e.sourceName, url: board.e.url }] });
    }
    dropped.add(x);
    merges.push({ keep: cards[own[0]].e.id, drop: board.e.id, why: `a tourism board's run of what its own people list (${own.length})` });
  }
}
