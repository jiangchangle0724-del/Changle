// Where the events come from, and how each is fetched and read, part by part (a page of a listing).
// Adding a source: an entry here, a parser in src/parsers/, a saved response in tests/fixtures/.
import { feedParts, feedReaches, isLibraryFeed, moreAfter, parseLibraryFeed } from "./parsers/bibliocommons";
import { NOT_FOR_EVERYONE } from "./quality";
import { parseBpl, type BplFeed } from "./parsers/bpl";
import { parseIcal } from "./parsers/ical";
import { isLwPage, parseLiveWhale } from "./parsers/livewhale";
import { isSpPage, parseShowpass } from "./parsers/showpass";
import { isEbPage, parseEventbrite } from "./parsers/eventbrite";
import { parseCapu, parseDouglas, parseLangara, parseVcc, vccList } from "./parsers/schools";
import { meetupGroupOf, parseMeetup } from "./parsers/meetup";
import { isTribePage, parseTribe } from "./parsers/tribe";
import { decodeEntities } from "./parsers/jsonld";
import { isCareer } from "./career";
import { parseCivicPlus } from "./parsers/civicplus";
import { readCapped } from "./body";
import { parseSidearm } from "./parsers/sidearm";
import { followedGroups, followedOrganizers, learnOrganizers, MEETUP_GROUPS } from "./follows";
import { readPosts } from "./aiRead";
import { parseTicketmaster, type TmPage } from "./parsers/ticketmaster";
import { parseHarbour } from "./parsers/harbour";
import { parseCivic, parseSquarespaceEvents, parseViff } from "./parsers/venues";
import { here, resolveArea } from "./area";
import { DAYS_ONLY_LISTS, SITE_LISTS } from "./lists";
import { addDays, bookedAllDay, fromVan, vanIso, vanParts } from "./time";
import { calm } from "./title";
import type { Category, NormalizedEvent, Place, Source } from "./types";

export interface Window {
  runId: string;
  fromMs: number;
  toMs: number;
}

export interface Parsed {
  events: NormalizedEvent[];
  more: boolean;
  /** Of a list read by its key (`keys`): what to add to its address to ask for its next page. */
  again?: string;
  /** For the day's log (what the AI read: src/aiRead.ts). */
  note?: string;
}

export { here };

/** What a source's request needs from the Worker's settings: its key, if it has one. */
export type RequestEnv = Pick<Env, "TICKETMASTER_KEY" | "EVENTBRITE_TOKEN">;

export interface SourceDef extends Source {
  /** The URL for part `part` (a page, or the `key`'s list), with any key; never logged. */
  request(part: number, env: RequestEnv, w: Window, key?: string): string;
  /**
   * A source read one list at a time (each venue followed on Eventbrite): what each part
   * reads, asked for at every step; part 0 may first learn what's new. Its parts are these and no more.
   */
  keys?(env: Env, part: number): Promise<string[]>;
  /** What the day's log says when `keys` has nothing to read (default "nothing to read"). */
  noKeys?: string;
  /**
   * How many of its lists (`keys`), or of its pages, one part reads side by side (default 1): short
   * ones, to save the run's steps. `request` and `parse` are then given the page's own number.
   */
  perStep?: number;
  /**
   * Read one part. `more`: there's a next part worth fetching. (May be async: HTMLRewriter is, and
   * so is a source the AI reads, with the Worker's `env`: src/aiRead.ts.)
   */
  parse(raw: string, part: number, w: Window, env?: Env): Parsed | Promise<Parsed>;
  /** At most this many parts in a run. */
  maxParts: number;
  /**
   * The site refuses the Worker's requests: each morning a GitHub job reads its answer before the run,
   * with the same request, and hands it over in the parts this cuts it into (src/handoff.ts). The run
   * reads those, and asks the site itself only for a part nothing was handed over for. (Two
   * libraries' feeds, and Aberdeen Centre's page.)
   */
  handoff?(raw: string, w: Window): string[];
  /** Whether what's handed over for it is its page, looked at when it comes in; a library's feed when this isn't said. */
  isPage?(raw: string): boolean;
  /** The answer goes on for months, the soonest first: it's read until this says the newest of it is past the window. */
  enough?(newest: string, w: Window): boolean;
}

/** Who's asking, for the sites we read (they can see it's us, and how to reach us). */
export const USER_AGENT = "changle.ca events (+https://changle.ca/go)";
/** Larger answers than this are refused, not read into memory. */
export const MAX_BYTES = 6_000_000;

/**
 * How a part is asked for: its URL and the headers every request sends. The run's steps ask with
 * it, and so does the GitHub job that reads the libraries for the run (src/handoff.ts).
 */
export function requestOf(src: SourceDef, part: number, env: RequestEnv, w: Window, key?: string): { url: string; headers: Record<string, string> } {
  return { url: src.request(part, env, w, key), headers: { "user-agent": USER_AGENT, accept: "application/json, text/calendar, text/html;q=0.8, */*;q=0.5" } };
}

/** The part to read after this one: when the parser says there's more and the source allows another. */
export function nextPart(src: SourceDef, part: number, more: boolean): number | null {
  return more && part + 1 < src.maxParts ? part + 1 : null;
}

const iso = (ms: number) => new Date(ms).toISOString().replace(/\.\d{3}Z$/, "Z");
/** Ticketmaster's circle (below), kilometres: Greater Vancouver to Chilliwack, not Squamish or the Sunshine Coast. */
const SHOWPASS_CIRCLE = "49.15,-122.75,60";
const DAY = 86_400_000;
/** "2026-11-01": a Vancouver date, for the sources that take one. */
const vanDay = (ms: number) => vanIso(ms).slice(0, 10);

/**
 * A public library's events on BiblioCommons (`lib`: its name there), from its own feed. BiblioCommons
 * has answered 403 to the Worker since its first live run (2 November 2026), and 200 to the same
 * request from anywhere else: a GitHub job reads the feed before the run and hands it over, some
 * 50 events a part (src/handoff.ts).
 */
function library(id: string, name: string, lib: string): SourceDef {
  return {
    id,
    name,
    kind: "bibliocommons",
    tier: 1,
    lang: "en",
    url: `https://${lib}.bibliocommons.com/events/rss/all`,
    maxParts: 24,
    enough: (newest, w) => feedReaches(newest, w.toMs),
    handoff: (raw, w) => feedParts(raw, w.toMs),
    request() {
      return this.url;
    },
    parse(raw) {
      if (!isLibraryFeed(raw)) throw new Error("not a library's events feed");
      return { events: parseLibraryFeed(raw, this.id), more: moreAfter(raw) };
    },
  };
}

/**
 * A university's teams on SIDEARM Sports (src/parsers/sidearm.ts): the season in one answer, 100
 * to 150 KB. Kept: what's played in Greater Vancouver, home or away (UBC at Trinity Western is in
 * Langley): anyone can buy a ticket or walk in.
 */
function athletics(id: string, name: string, site: string): SourceDef {
  return {
    id,
    name,
    kind: "ical",
    tier: 1,
    lang: "en",
    url: `${site}/calendar.ashx/calendar.ics?sport_id=0`,
    maxParts: 1,
    request() {
      return this.url;
    },
    parse(raw, _part, w) {
      return { events: here(parseSidearm(raw, { source: this.id, fromMs: w.fromMs, toMs: w.toMs, organizer: name })), more: false };
    },
  };
}

const VCC_LIST = "https://www.vcc.ca/events-category/community-event/";

/**
 * VCC's community events coming up, their pages: read from its list at part 0 (one that began up
 * to 60 days ago may still be on), and kept in KV for the day's other parts.
 */
export async function vccPages(env: Pick<Env, "CACHE">, part: number, now = Date.now()): Promise<string[]> {
  const day = vanParts(now).date;
  const kept = `vcc:pages:${day}`;
  if (part > 0) return (await env.CACHE.get<string[]>(kept, "json")) ?? [];
  const res = await fetch(VCC_LIST, { headers: { "user-agent": USER_AGENT, accept: "text/html" } });
  if (!res.ok) throw new Error(`VCC's list of community events answered ${res.status}`);
  const [from, to] = [addDays(day, -60), addDays(day, 14)];
  const pages = vccList(await readCapped(res, MAX_BYTES))
    .filter((p) => p.day >= from && p.day < to)
    .map((p) => p.url);
  await env.CACHE.put(kept, JSON.stringify(pages), { expirationTtl: 2 * 86_400 });
  return pages;
}

/** Langara's lists that What's On reads: the query, the label each event gets, its category. */
const LANGARA_LISTS: { query: string; label: string; category: Category | null }[] = [
  { query: "type=60", label: "Studio 58", category: "shows" },
  { query: "topics=153", label: "Community", category: null },
];

/** The latest start in a list (an all-day event's by its day), to tell whether the next page is worth it. */
const lastStart = (events: NormalizedEvent[]) => Math.max(...events.map((e) => (e.allDay ? fromVan(e.start) : Date.parse(e.start))));

/**
 * A venue's own calendar on The Events Calendar (WordPress; src/parsers/tribe.ts): its REST API, the
 * fortnight asked for by date, 50 a page. Found 29 November 2026 by asking 70 sites round Vancouver
 * for it (robots.txt allows it on each): Roundhouse 12 events, The Dance Centre 29, Evergreen 22.
 * Richmond Oval has it too, but its robots.txt keeps programs off /wp-json/.
 */
function tribeVenue(id: string, name: string, api: string, home?: Place): SourceDef {
  return {
    id,
    name,
    kind: "json",
    tier: 1,
    lang: "en",
    url: api,
    maxParts: 4,
    request(part, _env, w) {
      return `${api}?per_page=50&start_date=${vanDay(w.fromMs)}&end_date=${vanDay(w.toMs - 1)}&page=${part + 1}`;
    },
    parse(raw, part) {
      const page = JSON.parse(raw) as unknown;
      if (!isTribePage(page)) throw new Error("not The Events Calendar's events");
      // at a venue that is one building, an event that names no place is there, and a room ("Studio
      // D") is one of its; The Dance Centre's calendar is the whole dance community's: none assumed
      const events = parseTribe(page, this.id)
        .map((e) => ({ ...e, title: calm(e.title) }))
        .map((e) => (!home ? e : !e.place ? { ...e, place: home } : e.place.city ? e : { ...e, place: { ...home, name: home.name ? `${home.name} · ${e.place.name}` : e.place.name } }));
      return { events: here(events), more: (page.total_pages ?? 0) > part + 1 };
    },
  };
}

/** Not in person: a webinar, an online series, a Zoom call ("_On line", "(Online Workshop)", "- Online"). */
const ONLINE = /(^|[^a-z])(online|on line|webinars?|virtual|zoom|livestream(ed)?)([^a-z]|$)|线上|网上|網上/i;

/**
 * An immigrant-serving organization's own calendar on The Events Calendar (Steve, 2 December 2026:
 * career events, "WorkBC, MOSAIC…"): what it holds in person round Vancouver, every one for
 * newcomers (新移民), its work ones (its "Find Work" label, or a name like "Resume Clinic") 求职就业.
 * Most of its list is webinars and online series, left out; so is a time it can't mean (ISSofBC
 * gives a programme's intake as 1:00 am), and an event with no place (online, or "call to book").
 * Found 2 December 2026 (robots.txt allows /wp-json/ on each): two weeks held MOSAIC 18 (8 in
 * person), ISSofBC 61 (9), SUCCESS 11 (1).
 */
function tribeOrg(id: string, name: string, api: string): SourceDef {
  return {
    id,
    name,
    kind: "json",
    tier: 1,
    lang: "en",
    url: api,
    maxParts: 4,
    request(part, _env, w) {
      return `${api}?per_page=50&start_date=${vanDay(w.fromMs)}&end_date=${vanDay(w.toMs - 1)}&page=${part + 1}`;
    },
    parse(raw, part) {
      const page = JSON.parse(raw) as unknown;
      if (!isTribePage(page)) throw new Error("not The Events Calendar's events");
      const inPerson = { ...page, events: page.events.filter((e) => !e?.is_virtual && !ONLINE.test(decodeEntities(e?.title ?? ""))) };
      const events = here(parseTribe(inPerson, this.id))
        .filter((e) => e.allDay || Number(e.start.slice(11, 13)) >= 6)
        .map((e) => ({
          ...e,
          tags: [...new Set([...(e.tags ?? []), "newcomers" as const])],
          category: e.category ?? (isCareer(e.title, e.sourceCategories) ? ("career" as const) : null),
        }));
      return { events, more: (page.total_pages ?? 0) > part + 1 };
    },
  };
}

/** The newcomers' organizations round Vancouver whose calendars are on The Events Calendar (tribeOrg). */
const ORG_CALENDARS: SourceDef[] = [
  tribeOrg("mosaic", "MOSAIC", "https://www.mosaicbc.org/wp-json/tribe/events/v1/events"),
  tribeOrg("issofbc", "ISSofBC", "https://issbc.org/wp-json/tribe/events/v1/events"),
  tribeOrg("success", "S.U.C.C.E.S.S.", "https://successbc.ca/wp-json/tribe/events/v1/events"),
];

/** Days between the PNE export's starting dates, a part each (it lists 30 events from one on). */
const PNE_DAYS = 2;

/**
 * The big rooms for music (Steve, 3 December 2026: "Harbour Event Centre, the PNE, stars' concerts,
 * EDM DJs and nightclubs"), beside Ticketmaster's and Showpass's (which sell most of their tickets,
 * not all: Harbour's are on Tixr, which has no open list).
 */
const MUSIC_VENUES: SourceDef[] = [
  {
    // Harbour Event & Convention Centre (src/parsers/harbour.ts): its calendar, one page, about 25
    // events over two months (3 December 2026: 16 of them club nights from 9 or 10 pm).
    id: "harbour",
    name: "Harbour Event & Convention Centre",
    kind: "html",
    tier: 1,
    lang: "en",
    url: "https://www.harbourconventioncentre.com/calendar",
    maxParts: 1,
    request() {
      return this.url;
    },
    parse(raw, _part, w) {
      return { events: here(parseHarbour(raw, { source: this.id, fromMs: w.fromMs })), more: false };
    },
  },
  {
    // The PNE (pne.ca, The Events Calendar): concerts at the Pacific Coliseum, the PNE Forum and the
    // Freedom Mobile Arch, the Goldeneyes' home games, fairs at the Forum. Its REST API hangs up on
    // robots; its iCal export, like UBC's, lists 30 events from a date on (half a year on 3 December
    // 2026): a part each two days of the window, while an answer is full and ends inside it.
    id: "pne",
    name: "PNE",
    kind: "ical",
    tier: 1,
    lang: "en",
    url: "https://pne.ca/events/list/?ical=1",
    maxParts: 7,
    request(part, _env, w) {
      return `${this.url}&tribe-bar-date=${vanDay(w.fromMs + part * PNE_DAYS * DAY)}`;
    },
    parse(raw, _part, w) {
      const all = parseIcal(raw, { source: this.id, fromMs: w.fromMs, toMs: w.toMs });
      const count = (raw.match(/BEGIN:VEVENT/g) ?? []).length;
      const last = Math.max(...all.map((e) => (e.allDay ? fromVan(e.start) : Date.parse(e.start))));
      // (its id stays: only the hours aren't said)
      const said = all.map((e) => (bookedAllDay(e) ? { ...e, start: e.start.slice(0, 10), end: null, allDay: true, timeTBD: true } : e));
      return { events: here(said), more: count >= 30 && last < w.toMs };
    },
  },
  // Steve, 3 December 2026: "the Orpheum, VIFF Centre, Fortune Sound, Rogers Arena, Mansion…
  // nightclubs". Rogers Arena's (Ticketmaster) and Mansion's (Showpass) were in already; their own
  // sites turn robots away (HTTP 403).
  squarespaceClub("fortune", "Fortune Sound Club", "https://www.fortunesoundclub.com", { name: "Fortune Sound Club", address: "147 E Pender St", city: "Vancouver" }),
  squarespaceClub("celebrities", "Celebrities Nightclub", "https://www.celebritiesnightclub.com", { name: "Celebrities Nightclub", address: "1022 Davie St", city: "Vancouver" }),
  {
    // The Vancouver Civic Theatres (src/parsers/venues.ts, parseCivic): the Orpheum, the Queen
    // Elizabeth Theatre, the Vancouver Playhouse, the ANNEX; the VSO's concerts, the Nutcrackers,
    // the touring shows, 141 to come on 3 December 2026. The JSON its own events page asks for.
    id: "civic-theatres",
    name: "Vancouver Civic Theatres",
    kind: "json",
    tier: 1,
    lang: "en",
    url: "https://vancouvercivictheatres.com/umbraco/api/eventsListing/GetAllEvents/",
    maxParts: 1,
    request() {
      return this.url;
    },
    parse(raw, _part, w) {
      if (!raw.trimStart().startsWith("[")) throw new Error("not the Civic Theatres' list");
      return { events: here(parseCivic(raw, { source: this.id, base: "https://vancouvercivictheatres.com", fromMs: w.fromMs, toMs: w.toMs })), more: false };
    },
  },
  {
    // VIFF Centre (src/parsers/venues.ts, parseViff): its "What's On", 12 films a page (51 on 3
    // December 2026: five pages), each with its next three screenings.
    id: "viff",
    name: "VIFF",
    kind: "html",
    tier: 1,
    lang: "en",
    url: "https://viff.org/whats-on/",
    maxParts: 8,
    request(part) {
      return part ? `${this.url}page/${part + 1}/` : this.url;
    },
    parse(raw, part, w) {
      const { events, pages } = parseViff(raw, { source: this.id, fromMs: w.fromMs });
      return { events: here(events), more: part + 1 < pages };
    },
  },
];

/** A club's own event list on Squarespace (src/parsers/venues.ts): its /events page, one part. */
function squarespaceClub(id: string, name: string, base: string, place: Place): SourceDef {
  return {
    id,
    name,
    kind: "html",
    tier: 1,
    lang: "en",
    url: `${base}/events`,
    maxParts: 1,
    request() {
      return this.url;
    },
    parse(raw) {
      return { events: here(parseSquarespaceEvents(raw, { source: this.id, base, place })), more: false };
    },
  };
}

const VENUE_CALENDARS: SourceDef[] = [
  tribeVenue("roundhouse", "Roundhouse", "https://www.roundhouse.ca/wp-json/tribe/events/v1/events", {
    name: "Roundhouse Arts & Recreation Centre",
    address: "181 Roundhouse Mews",
    city: "Vancouver",
    postalCode: "V6Z 2W3",
  }),
  tribeVenue("dance-centre", "The Dance Centre", "https://thedancecentre.ca/wp-json/tribe/events/v1/events"),
  tribeVenue("evergreen", "Evergreen Cultural Centre", "https://evergreenarts.ca/wp-json/tribe/events/v1/events", {
    name: "Evergreen Cultural Centre",
    address: "1205 Pinetree Way",
    city: "Coquitlam",
    postalCode: "V3B 7Y3",
  }),
  // Lonsdale Quay Market: its makers' stalls, bands in the food hall, board-game afternoons. (Its host
  // turned away a burst of questions in December 2026; one a day it answers.)
  tribeVenue("lonsdale-quay", "Lonsdale Quay Market", "https://lonsdalequay.com/wp-json/tribe/events/v1/events", {
    name: "Lonsdale Quay Market",
    address: "123 Carrie Cates Court",
    city: "North Vancouver",
    postalCode: "V7M 3K7",
  }),
  tribeVenue("visit-coquitlam", "Visit Coquitlam", "https://visitcoquitlam.ca/wp-json/tribe/events/v1/events", { name: null, city: "Coquitlam" }),
  // the West End's business association: the Polar Bear Swim, the summer's street parties
  tribeVenue("west-end", "West End BIA", "https://westendbia.com/wp-json/tribe/events/v1/events", { name: "West End", city: "Vancouver" }),
  {
    // The City of Coquitlam's own calendar (CivicPlus, its "City Calendar" category's iCal;
    // src/parsers/civicplus.ts): what the city puts on, a dozen events coming up at a time
    id: "coquitlam",
    name: "City of Coquitlam",
    kind: "ical",
    tier: 1,
    lang: "en",
    url: "https://www.coquitlam.ca/common/modules/iCalendar/iCalendar.aspx?catID=22&feed=calendar",
    maxParts: 1,
    request() {
      return this.url;
    },
    parse(raw, _part, w) {
      if (!raw.includes("BEGIN:VCALENDAR")) throw new Error("not a calendar");
      return { events: here(parseCivicPlus(raw, { source: this.id, fromMs: w.fromMs, toMs: w.toMs, city: "Coquitlam" })), more: false };
    },
  },
];

/** Where the events of a source read by the AI are. */
interface ReadWhere {
  /** The city of an event that names none. */
  city: string;
  /**
   * A tourism board's: its events are all in its own part of Greater Vancouver, so a city the AI
   * reads that's elsewhere (most likely its words' "Vancouver's North Shore") is this `city`.
   */
  ownArea?: boolean;
  /** A single place's (an attraction's): where an event is that names no place of its own. */
  home?: Place;
}

/**
 * Events in a WordPress site's posts whose dates are only in their words, read by the AI
 * (src/aiRead.ts): a tourism board's, an attraction's, a company's. The posts changed in the last
 * eight months, the latest first (100 at most: an older one is long past, or far ahead); each part
 * reads the same list and the posts not read yet.
 */
function readByAi(id: string, name: string, api: string, where: ReadWhere): SourceDef {
  const { city, ownArea = false, home: place } = where;
  const home = resolveArea({ name: null, city }).area;
  return {
    id,
    name,
    kind: "json",
    tier: 3,
    lang: "en",
    url: api,
    maxParts: 4,
    request(_part, _env, w) {
      const since = new Date(w.fromMs - 240 * 86_400_000).toISOString().slice(0, 19);
      return `${api}?per_page=100&orderby=modified&order=desc&modified_after=${since}&_fields=id,link,modified_gmt,title,content,yoast_head_json.og_image`;
    },
    async parse(raw, _part, w, env) {
      const r = await readPosts(env, id, raw, w, city, undefined, place);
      const note = r.read || r.setAside || r.failed ? `the AI read ${r.read}; not listed: ${r.setAside}${r.failed ? `; not answered: ${r.failed}` : ""}` : undefined;
      const events = ownArea ? r.events.map((e) => (e.place && resolveArea(e.place).area !== home ? { ...e, place: { ...e.place, city } } : e)) : r.events;
      return { events: here(events), more: r.more, note };
    },
  };
}

/** Sources whose events only their words date: the AI reads them, and they're listed unchecked (Steve, 1 December 2026). */
const READ_BY_AI: SourceDef[] = [
  // Vancouver's North Shore Tourism Association: the North Shore's markets, festivals and shows (EventON's posts)
  readByAi("north-shore-tourism", "Vancouver's North Shore Tourism", "https://www.vancouversnorthshore.com/wp-json/wp/v2/ajde_events", { city: "North Vancouver", ownArea: true }),
  // the same, for New Westminster (EventON's too), Langley (its own "event" posts) and Richmond (Modern
  // Events Calendar's: its own API answers nothing): all found 1 December 2026
  readByAi("new-west-tourism", "Tourism New Westminster", "https://tourismnewwestminster.com/wp-json/wp/v2/ajde_events", { city: "New Westminster", ownArea: true }),
  readByAi("langley-tourism", "Tourism Langley", "https://www.tourism-langley.ca/wp-json/wp/v2/event", { city: "Langley", ownArea: true }),
  readByAi("richmond-tourism", "Tourism Richmond", "https://www.visitrichmondbc.com/wp-json/wp/v2/mec-events", { city: "Richmond", ownArea: true }),
  // Capilano Suspension Bridge Park's seasons (Canyon Lights to 10 January, Love Lights in February):
  // not sold on any platform read here (2 December 2026)
  readByAi("capilano-bridge", "Capilano Suspension Bridge Park", "https://www.capbridge.com/wp-json/wp/v2/event", {
    city: "North Vancouver",
    home: { name: "Capilano Suspension Bridge Park", address: "3735 Capilano Road", city: "North Vancouver", postalCode: "V7R 4J1" },
  }),
  // The Vancouver Convention Centre: the shows and fairs anyone can walk into, among its conferences
  readByAi("convention-centre", "Vancouver Convention Centre", "https://www.vancouverconventioncentre.com/wp-json/wp/v2/event", {
    city: "Vancouver",
    home: { name: "Vancouver Convention Centre", address: "1055 Canada Place", city: "Vancouver", postalCode: "V6C 0C3" },
  }),
  // the Chinese Canadian Museum in Chinatown: its talks, workshops and family days
  readByAi("chinese-canadian-museum", "Chinese Canadian Museum", "https://www.chinesecanadianmuseum.ca/wp-json/wp/v2/program", {
    city: "Vancouver",
    home: { name: "Chinese Canadian Museum", address: "51 East Pender Street", city: "Vancouver", postalCode: "V6A 1S9" },
  }),
  // the PuSh Festival (21 January to 7 February 2027): new theatre, dance and music from everywhere
  readByAi("push-festival", "PuSh Festival", "https://pushfestival.ca/wp-json/wp/v2/push_shows", { city: "Vancouver" }),
  // Gateway Theatre in Richmond: its season, and the companies that hire it
  readByAi("gateway-theatre", "Gateway Theatre", "https://www.gatewaytheatre.com/wp-json/wp/v2/event", {
    city: "Richmond",
    home: { name: "Gateway Theatre", address: "6500 Gilbert Road", city: "Richmond", postalCode: "V7C 3V4" },
  }),
  readByAi("music-on-main", "Music on Main", "https://www.musiconmain.ca/wp-json/wp/v2/c_concert", { city: "Vancouver" }),
  // Vancouver Opera's season, its talks, open rehearsals and the children's opera, wherever they are
  readByAi("vancouver-opera", "Vancouver Opera", "https://www.vancouveropera.ca/wp-json/wp/v2/vo_event", { city: "Vancouver" }),
];

/** The sources read by the AI: in a merge, their listing is the last kept (src/merge.ts). */
export const READ_BY_AI_IDS: ReadonlySet<string> = new Set(READ_BY_AI.map((s) => s.id));
/** Sources that give a day and no time: one of their events is one with a ticket seller's of the same name, place and day (src/merge.ts). */
export const DAY_ONLY_IDS: ReadonlySet<string> = new Set([...READ_BY_AI_IDS, "civic-theatres", ...DAYS_ONLY_LISTS]);

/** Tourism boards: what they list is somebody else's, who often lists it too (src/merge.ts). */
export const TOURISM_BOARDS: ReadonlySet<string> = new Set(["north-shore-tourism", "new-west-tourism", "langley-tourism", "richmond-tourism", "discover-surrey", "visit-coquitlam"]);

export const SOURCES: SourceDef[] = [
  {
    id: "luma-vancouver",
    name: "Luma",
    kind: "ical",
    tier: 1,
    lang: "en",
    url: "https://api.lu.ma/ics/get?entity=discover&id=discplace-4fa7ldlAkBTTivm",
    maxParts: 1,
    request() {
      return this.url;
    },
    parse(raw, _part, w) {
      const events = parseIcal(raw, { source: this.id, fromMs: w.fromMs, toMs: w.toMs }).map(luma);
      return { events, more: false };
    },
  },
  library("vpl", "Vancouver Public Library", "vpl"),
  library("rpl", "Richmond Public Library", "yourlibrary"),
  {
    // Burnaby's library has its own feed (on BiblioCommons, "bpl" is Boston's): the season's
    // programs in one answer, 220 KB on 1 November, read in about 2 ms (task C12)
    id: "bpl",
    name: "Burnaby Public Library",
    kind: "json",
    tier: 1,
    lang: "en",
    url: "https://bpl.bc.ca/events.json",
    maxParts: 1,
    request() {
      return this.url;
    },
    parse(raw) {
      return { events: parseBpl(JSON.parse(raw) as BplFeed, this.id), more: false };
    },
  },
  {
    id: "ubc",
    name: "UBC",
    kind: "ical",
    tier: 1,
    lang: "en",
    url: "https://events.ubc.ca/events/list/?ical=1",
    // its export lists about 30 events from a date on: two days of the window at a time, until an
    // answer reaches past the window (or is empty)
    maxParts: 7,
    request(part, _env, w) {
      return `${this.url}&tribe-bar-date=${vanDay(w.fromMs + part * UBC_DAYS * DAY)}`;
    },
    parse(raw, _part, w) {
      const all = parseIcal(raw, { source: this.id, fromMs: w.fromMs, toMs: w.toMs });
      const last = Math.max(...all.map((e) => (e.allDay ? fromVan(e.start) : Date.parse(e.start))));
      return { events: ubcOpen(raw, all), more: all.length > 0 && last < w.toMs };
    },
  },
  {
    // SFU's calendar (LiveWhale): its three campuses and its arts school downtown. Kept, as for UBC,
    // only what anyone can walk into (sfuOpen). About 180 events in two weeks, 50 a page: 4 pages.
    id: "sfu",
    name: "SFU",
    kind: "json",
    tier: 1,
    lang: "en",
    url: "https://events.sfu.ca/live/json/v2/events",
    maxParts: 8,
    request(part, _env, w) {
      return `${this.url}/start_date/${vanDay(w.fromMs)}/end_date/${vanDay(w.toMs - 1)}/paginate/50/response_fields/event_types,location,summary,group_title,thumbnail?page=${part + 1}`;
    },
    parse(raw) {
      const page = JSON.parse(raw) as unknown;
      // anything else that answers 200 (an error, a sign-in page) is a failed step, not an empty day
      if (!isLwPage(page)) throw new Error("not a LiveWhale events page");
      return { events: sfuOpen(parseLiveWhale(page, this.id)), more: page.meta.page < page.meta.total_pages };
    },
  },
  athletics("ubc-thunderbirds", "UBC Thunderbirds", "https://gothunderbirds.ca"),
  athletics("sfu-red-leafs", "SFU Red Leafs", "https://athletics.sfu.ca"),
  {
    // Capilano University's Centre for Performing Arts (src/parsers/schools.ts): concerts, plays and
    // talks, ten a page from today on; a second page only if the first ends inside the window (one
    // page has run to mid-February). (Its robots.txt asks robots not to send "search=": never sent.)
    id: "capu",
    name: "Capilano University",
    kind: "html",
    tier: 1,
    lang: "en",
    url: "https://www.capilanou.ca/student-services/community/centre-for-performing-arts/our-events/all-events/",
    maxParts: 3,
    request(part) {
      return part ? `${this.url}?page=${part + 1}` : this.url;
    },
    parse(raw, _part, w) {
      const events = parseCapu(raw, { source: this.id, fromMs: w.fromMs });
      return { events: here(events), more: events.length >= 10 && lastStart(events) < w.toMs };
    },
  },
  {
    // Langara (src/parsers/schools.ts): two of its lists, a page each: Studio 58's plays (its
    // theatre school's, for anyone with a ticket) and what it puts on for the community (talks).
    id: "langara",
    name: "Langara College",
    kind: "html",
    tier: 1,
    lang: "en",
    url: "https://langara.ca/news-events/events",
    maxParts: LANGARA_LISTS.length,
    request(part) {
      return `${this.url}?${LANGARA_LISTS[part].query}`;
    },
    parse(raw, part) {
      const list = LANGARA_LISTS[part];
      const events = parseLangara(raw, { source: this.id, label: list.label }).map((e) => ({ ...e, category: list.category }));
      return { events: here(events), more: part + 1 < LANGARA_LISTS.length };
    },
  },
  {
    // Douglas College (src/parsers/schools.ts): its news and events by date, eight a page (two
    // weeks are a page or two). Kept (douglasOpen): its plays, concerts and gallery shows, and what
    // it says is for the community.
    id: "douglas",
    name: "Douglas College",
    kind: "html",
    tier: 1,
    lang: "en",
    url: "https://www.douglascollege.ca/about-douglas/news-and-events",
    maxParts: 4,
    request(part) {
      return part ? `${this.url}?page=${part}` : this.url;
    },
    parse(raw, _part, w) {
      const all = parseDouglas(raw, { source: this.id });
      return { events: here(douglasOpen(all)), more: all.length > 0 && lastStart(all) < w.toMs };
    },
  },
  {
    // Vancouver Community College's community events (src/parsers/schools.ts: its holiday market,
    // its students' sales, its gala): its list of them has each one's first day, and the event's
    // own page the hours and the place, one page a step (vccPages: a handful).
    id: "vcc",
    name: "Vancouver Community College",
    kind: "html",
    tier: 1,
    lang: "en",
    url: VCC_LIST,
    maxParts: 12,
    keys: (env, part) => vccPages(env, part),
    noKeys: "nothing coming up",
    request(_part, _env, _w, key) {
      return key ?? this.url;
    },
    parse(raw) {
      return { events: here(parseVcc(raw, { source: this.id })), more: true };
    },
  },
  {
    // Meetup groups round Vancouver (src/follows.ts: MEETUP_GROUPS, and the groups of Meetup events
    // let in through 投稿), one group's own calendar a step (src/parsers/meetup.ts): its next ten
    // events. Kept (meetupOpen): in person, at a place in Greater Vancouver, not a private lesson.
    id: "meetup",
    name: "Meetup",
    kind: "ical",
    tier: 2,
    lang: "en",
    url: "https://www.meetup.com/",
    maxParts: 40,
    perStep: 5,
    keys: (env, part) => followedGroups(env, part === 0),
    noKeys: "no group followed",
    request(_part, _env, _w, key) {
      return `https://www.meetup.com/${encodeURIComponent(key ?? "")}/events/ical/`;
    },
    parse(raw, _part, w) {
      const group = meetupGroupOf(raw);
      const home = MEETUP_GROUPS.find((g) => g.urlname === group)?.city ?? "Vancouver";
      return { events: meetupOpen(parseMeetup(raw, { source: this.id, fromMs: w.fromMs, toMs: w.toMs, home })), more: true };
    },
  },
  ...VENUE_CALENDARS,
  ...ORG_CALENDARS,
  ...MUSIC_VENUES,
  ...SITE_LISTS,
  ...READ_BY_AI,
  {
    // Showpass's every date (src/parsers/showpass.ts): about 600 items in two weeks round Greater
    // Vancouver, half of them the Christmas Market's and VanDusen's half-hour slots (left out: their
    // seasons come from "showpass-season"). 20 a page, about 250 KB: a step's 10 ms of CPU.
    id: "showpass",
    name: "Showpass",
    kind: "json",
    tier: 1,
    lang: "en",
    url: `https://www.showpass.com/api/public/events/?location__point_location=${SHOWPASS_CIRCLE}`,
    maxParts: 40,
    request(part, _env, w) {
      return `${this.url}&starts_on__gte=${iso(w.fromMs)}&starts_on__lt=${iso(w.toMs)}&ordering=starts_on,id&page_size=20&page=${part + 1}`;
    },
    parse(raw) {
      const page = JSON.parse(raw) as unknown;
      if (!isSpPage(page)) throw new Error("not a Showpass page");
      return { events: showpassOpen(parseShowpass(page, this.id, "events")), more: page.next !== null };
    },
  },
  {
    // What Showpass sells for more than a day: a market's or a light show's season, a run of
    // dinners. About 350 products in two weeks, 100 a page (2 KB each); most last a day or less and
    // come from "showpass" with their dates.
    id: "showpass-season",
    name: "Showpass",
    kind: "json",
    tier: 1,
    lang: "en",
    url: `https://www.showpass.com/api/public/discovery/?location__point_location=${SHOWPASS_CIRCLE}`,
    maxParts: 6,
    request(part, _env, w) {
      return `${this.url}&ends_on__gte=${iso(w.fromMs)}&starts_on__lt=${iso(w.toMs)}&ordering=starts_on&page_size=100&page=${part + 1}`;
    },
    parse(raw) {
      const page = JSON.parse(raw) as unknown;
      if (!isSpPage(page)) throw new Error("not a Showpass page");
      return { events: showpassOpen(parseShowpass(page, this.id, "discovery")), more: page.next !== null };
    },
  },
  {
    // Eventbrite, with Steve's own token (src/follows.ts): each organizer followed, its public
    // events still to come, the soonest first, 50 a page. (Not each organization's list, which goes
    // only to its members: HTTP 403, 29 November 2026. Not each venue's either, since 23 December:
    // most listed nothing.)
    id: "eventbrite",
    name: "Eventbrite",
    kind: "json",
    tier: 1,
    lang: "en",
    needs: "EVENTBRITE_TOKEN",
    url: "https://www.eventbriteapi.com/v3/organizers/",
    maxParts: 60,
    perStep: 4,
    async keys(env, part) {
      if (part === 0) await learnOrganizers(env);
      return followedOrganizers(env);
    },
    noKeys: "nothing followed yet",
    request(_part, env, _w, key) {
      return `${this.url}${encodeURIComponent(key ?? "")}/events/?status=live&order_by=start_asc&expand=venue,ticket_availability,organizer&token=${encodeURIComponent(env.EVENTBRITE_TOKEN ?? "")}`;
    },
    parse(raw, _part, w) {
      const page = JSON.parse(raw) as unknown;
      if (!isEbPage(page)) throw new Error("not an Eventbrite events page");
      const all = parseEventbrite(page, this.id);
      const next = page.pagination?.has_more_items && all.length && lastStart(all) < w.toMs ? page.pagination.continuation : null;
      return { events: eventbriteOpen(all), more: false, ...(next ? { again: `&continuation=${encodeURIComponent(next)}` } : {}) };
    },
  },
  {
    id: "ticketmaster",
    name: "Ticketmaster",
    kind: "ticketmaster",
    tier: 1,
    lang: "en",
    needs: "TICKETMASTER_KEY",
    // The 7 areas, Abbotsford, Mission and Chilliwack included: 60 km round a point between Surrey
    // and Langley, in Canada only (no Blaine, Point Roberts or Bellingham). It reaches Bowen Island
    // and Lions Bay but not Squamish, the Sunshine Coast or Nanaimo. (40 km round downtown missed
    // Abbotsford's arenas, 62 km out, and took in Gibsons.)
    url: "https://app.ticketmaster.com/discovery/v2/events.json?latlong=49.15,-122.75&radius=60&unit=km&countryCode=CA&sort=date,asc&locale=*&size=200",
    // (Ticketmaster serves at most 1,000 results per search: five pages of 200)
    maxParts: 5,
    request(part, env, w) {
      return `${this.url}&startDateTime=${iso(w.fromMs)}&endDateTime=${iso(w.toMs)}&page=${part}&apikey=${encodeURIComponent(env.TICKETMASTER_KEY ?? "")}`;
    },
    parse(raw) {
      const { events, more } = parseTicketmaster(JSON.parse(raw) as TmPage, this.id);
      return { events, more };
    },
  },
];

export const SOURCE_BY_ID: Record<string, SourceDef> = Object.fromEntries(SOURCES.map((s) => [s.id, s]));

/**
 * Luma's feed: the page to send people to is the first line of the description ("Get up-to-date
 * information at: https://luma.com/..."), then "Address:" and the place; the rest is the host's.
 */
function luma(ev: NormalizedEvent): NormalizedEvent {
  const d = ev.description ?? "";
  const link = /Get up-to-date information at:\s*(https?:\/\/\S+)/.exec(d)?.[1];
  const description = d
    .replace(/^Get up-to-date information at:\s*\S+\s*/, "")
    .replace(/^Address:\s*\n[^\n]*\n?/, "")
    .trim();
  return { ...ev, url: link ?? ev.url, description: description || null, tags: ev.tags ?? [], lang: ev.lang ?? null };
}

const UBC_DAYS = 2;

/**
 * UBC's calendar has everything from thesis defences to staff training. What's On keeps what anyone
 * can walk into (Steve, 1 November 2026): an audience of "All" or "Community" (UBC tags each event),
 * at a real place on the Vancouver campus, not online, hybrid, "See Description" or in the
 * Okanagan. That also leaves out the courses for doctors and nurses (UBC CPD), which name no
 * audience. The audiences aren't in the parsed events, so they're read from the file by UID.
 */
export function ubcOpen(raw: string, events: NormalizedEvent[]): NormalizedEvent[] {
  const open = new Set<string>();
  for (const block of raw.replace(/\r?\n[ \t]/g, "").split(/^BEGIN:VEVENT\s*$/m).slice(1)) {
    const uid = /^UID:(.+)$/m.exec(block)?.[1]?.trim();
    const categories = [...block.matchAll(/^CATEGORIES[^:]*:(.+)$/gm)].flatMap((m) => m[1].split(/(?<!\\),/));
    const everyone = categories.some((c) => /^audience\s*[-\u2013\u2014]\s*(all|community)$/i.test(c.trim()));
    if (uid && everyone) open.add(uid);
  }
  return events
    .filter((e) => open.has(e.sourceEventId.replace(/@\d{4}-\d{2}-\d{2}$/, "")))
    .filter((e) => {
      const where = [e.place?.name, e.place?.address].filter(Boolean).join(", ");
      return !!e.place && !/^(online|hybrid|see description)/i.test(e.place.name ?? "") && !/kelowna|okanagan/i.test(where);
    })
    .map((e) => (e.place && !e.place.city && /\bvancouver\b/i.test(e.place.address ?? "") ? { ...e, place: { ...e.place, city: "Vancouver" } } : e));
}

const SFU_CAMPUS: Record<string, string> = { "SFU Burnaby Campus": "Burnaby", "SFU Vancouver Campus": "Vancouver", "SFU Surrey Campus": "Surrey" };
/** Not something to walk into, whoever SFU says may come. */
const SFU_CLOSED = /^(info sessions?|dates & deadlines|services for students)$/i;
/** A thesis defence is closed too, unless it's an artist's: a screening, a show, an exhibition. */
const SFU_ARTS = /^(arts & culture|visual arts?|exhibits?|film|music|dance|theatre|multimedia)$/i;
/** Off campus, but not in Greater Vancouver ("Access MBA Calgary"). */
const SFU_AWAY = /\b(calgary|edmonton|toronto|montr[eé]al|ottawa|victoria|kelowna|nanaimo|kamloops|seattle)\b/i;

/**
 * SFU's calendar has everything from thesis defences to student services. What's On keeps, as it
 * does UBC's, what anyone can walk into: SFU's own audience "Public", at a real place (not online or
 * hybrid) in Greater Vancouver, and none of its info sessions, deadlines, student services or
 * thesis defences (but an art student's thesis show or screening is open). A place that names no
 * city gets its campus's ("SFU Burnaby Campus": Burnaby).
 */
export function sfuOpen(events: NormalizedEvent[]): NormalizedEvent[] {
  return events.flatMap((e) => {
    const labels = e.sourceCategories ?? [];
    if (!labels.includes("Public") || labels.some((l) => SFU_CLOSED.test(l))) return [];
    if (labels.some((l) => /^thesis defences?$/i.test(l)) && !labels.some((l) => SFU_ARTS.test(l))) return [];
    if (e.online || !e.place?.name) return [];
    const where = [e.place.name, e.place.address].filter(Boolean).join(", ");
    if (SFU_AWAY.test(where)) return [];
    const campuses = labels.filter((l) => Object.hasOwn(SFU_CAMPUS, l));
    const named = /\b(Burnaby|Surrey|Vancouver)\b/.exec(where)?.[1] ?? null;
    const city = e.place.city ?? (campuses.length === 1 ? SFU_CAMPUS[campuses[0]] : named);
    return [{ ...e, place: { ...e.place, city } }];
  });
}

/** A Meetup group's event that anyone can walk into: in person, round Vancouver, not a lesson booked one to one. */
export function meetupOpen(events: NormalizedEvent[]): NormalizedEvent[] {
  return here(events).filter((e) => !/\b(private lessons?|1 ?on ?1 [\w ]*lessons?)\b/i.test(e.title) && !NOT_FOR_EVERYONE.test(e.title));
}

/** Not something to walk into: a ceremony, an info session, a recruiter's table, a meeting. */
const DOUGLAS_CLOSED = /\b(graduation|convocation|ceremon(y|ies)|orientation|info(rmation)? (session|fair)|tabling|meeting|workshop|study abroad)\b/i;
/** Its stages and its gallery. */
const DOUGLAS_STAGES = /\b(theatre|theater|gallery|concert hall|performing arts)\b/i;

/**
 * Douglas College tags each event with who it's for, and its theatre productions as often "Current
 * Students" as "Community". What's On keeps what's on its stages and in its gallery, and what it
 * tags "Community"; never a ceremony, an info session or a meeting, wherever it is.
 */
export function douglasOpen(events: NormalizedEvent[]): NormalizedEvent[] {
  return events.flatMap((e) => {
    if (DOUGLAS_CLOSED.test(e.title)) return [];
    const stage = DOUGLAS_STAGES.test(e.place?.name ?? "");
    if (!stage && !(e.sourceCategories ?? []).includes("Community")) return [];
    const category: Category | null = /\bgallery\b/i.test(e.place?.name ?? "") ? "arts" : stage ? "shows" : null;
    return [{ ...e, category }];
  });
}

/** A student club's or society's: for its members, mostly (UBC's and SFU's calendars have what's open to all). */
const SP_STUDENTS = /\b(UBC|AMS|SFU|SFSS|GSS|GSA|undergraduate|graduate students?|students?'? (society|association|union|council))\b/i;
/** On UBC's or SFU's Burnaby campus: the same. */
const SP_CAMPUS = /^(V6T|V5A ?1S6)/i;
/** Sold on Showpass, but not an event: a membership, a pass, a team's season package, a month's admission to a garden. */
const SP_NOT_EVENTS =
  /\b(memberships?|season pass(es)?|season tickets?|season packages?|flex packs?|gift cards?|subscriptions?|meal subsidy|annual general meeting|AGM|see you next season)\b|\badmission$|\s-\s(January|February|March|April|May|June|July|August|September|October|November|December)\s\d{4}$/i;

/**
 * Showpass sells for anyone who has an account, students' clubs included. What's On keeps, as for
 * UBC and SFU, what anyone can go to: at a real place in Greater Vancouver (not online, nothing past
 * Chilliwack or on the Sunshine Coast), not a student club's or on a campus, and not a membership,
 * a pass or a month's admission ("VanDusen Botanical Garden - December 2026").
 */
export function showpassOpen(events: NormalizedEvent[]): NormalizedEvent[] {
  return events.filter((e) => {
    if (e.online || !e.place || SP_NOT_EVENTS.test(e.title) || NOT_FOR_EVERYONE.test(e.title)) return false;
    if (SP_STUDENTS.test(e.organizer ?? "") || SP_CAMPUS.test(e.place.postalCode ?? "")) return false;
    const where = resolveArea(e.place);
    return !!where.area && !where.check && !where.outside;
  });
}

/** A ticket for those who'd have a table there, not for those who come: "Employer Registration", "Exhibitor and Sponsor Registration". */
const EB_NOT_VISITORS = /\b(exhibitors?|sponsors?|vendors?|employers?)( and (exhibitors?|sponsors?|vendors?))? (registration|tickets?|applications?|booths?|sign-?ups?)\b|\bregistration for (exhibitors|employers|vendors|sponsors)\b|^sponsor\b/i;

/** A ticket with drinks for a night that has its own listing: "Saturday Party Pass @ cabana nightclub-No Line, No Cover + 3 Drinks!". */
const EB_PASS = /\bparty pass\b/i;

/** Events on Eventbrite, as What's On keeps them: at a real place in Greater Vancouver (not online), for those who come, whoever they are. */
export function eventbriteOpen(events: NormalizedEvent[]): NormalizedEvent[] {
  return events.filter((e) => {
    if (e.online || !e.place || EB_NOT_VISITORS.test(e.title) || EB_PASS.test(e.title) || NOT_FOR_EVERYONE.test(e.title)) return false;
    const where = resolveArea(e.place);
    return !!where.area && !where.check && !where.outside;
  });
}
