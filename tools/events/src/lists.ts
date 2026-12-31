// Sites that have no feed and list their events on a page: each read by a recipe (src/parsers/list.ts),
// a few lines that say where in the page an event's name, day and place are. Added 23 December 2026
// (Steve: "你去看看还有没有什么渠道的活动没有被捕捉进来。我需要更多的活动"), from a look at about 320
// sites round Vancouver: the suburbs' libraries and cities, stages, galleries, a mall. Each one's
// robots.txt lets a program read the page, and its terms of use, where it has any, don't say no (they
// do at Cypress Mountain's, Humanitix's and Destination Vancouver's, Dine Out's too: left out); all
// that were left out, and why, are in docs/briefs/events.md. Added the same way: one entry here, one saved page in tests/fixtures/lists/.
import { here } from "./area";
import { parseAleTrail } from "./parsers/aletrail";
import { parseBarker } from "./parsers/barker";
import { parseCinematheque } from "./parsers/cinematheque";
import { parseCommunico } from "./parsers/communico";
import { parseJsonLd } from "./parsers/jsonld";
import { dayOf, readList, type ListAt, type Recipe } from "./parsers/list";
import { fromVan } from "./time";
import type { SourceDef, Window } from "./sources";
import type { Category, NormalizedEvent, Place, Tag } from "./types";

/** The day a window opens, in Vancouver: "2026-12-23". */
const firstDay = (w: Window) => dayOf(w.fromMs);
/** "12/23/2026" */
const us = (day: string) => `${day.slice(5, 7)}/${day.slice(8, 10)}/${day.slice(0, 4)}`;

interface Site extends Pick<ListAt, "home" | "places" | "placeOf" | "category" | "organizer"> {
  id: string;
  name: string;
  url: string;
  recipe: Recipe;
  /** A list of several pages, the soonest first: each page's address, and how many a part reads. */
  pages?: { at: (page: number, w: Window) => string; perPart: number; parts: number };
  /** Its events are free, all of them (a library's). */
  free?: boolean;
  /** Cloudflare can't reach it: the GitHub job reads its page and hands it over (src/handoff.ts). */
  handedOver?: boolean;
  /** What only this site needs: a place told by the name, a series with no days of its own left out (null). */
  fix?: (e: NormalizedEvent) => NormalizedEvent | null;
}

/** A library's branch, by the name its pages give it. */
const branch = (all: Record<string, [address: string, city: string]>) => (where: string): Place | null => (all[where] ? { name: where, address: all[where][0], city: all[where][1] } : null);

/** For a child, as a library's program says in its name ("Adult Sensory Storytime" isn't). */
const FOR_ADULTS = /\b(adults?|seniors?|50\+|55\+)\b/i;
const FOR_KIDS = /\b(story ?times?|babytime|babies|baby|toddlers?|preschool(ers)?|kids?'?s?|child(ren)?('s)?|tweens?|family|families|lego|puppets?|rhymes?|grades? [k\d])\b/i;

function site(s: Site): SourceDef {
  return {
    id: s.id,
    name: s.name,
    kind: "html",
    tier: 1,
    lang: "en",
    url: s.url,
    maxParts: s.pages?.parts ?? 1,
    ...(s.pages && s.pages.perPart > 1 ? { perStep: s.pages.perPart } : {}),
    ...(s.handedOver ? { handoff: (raw: string) => [raw], isPage: (raw: string) => raw.includes(s.recipe.after ?? s.recipe.each) } : {}),
    request(page, _env, w) {
      return s.pages ? s.pages.at(page, w) : s.url;
    },
    parse(raw, page, w) {
      // (a page past a list's last has nothing on it, and says so by its length)
      const recipe = page > 0 && !s.recipe.nothing ? { ...s.recipe, nothing: /^/ } : s.recipe;
      const all = readList(raw, recipe, { ...s, source: s.id, url: s.pages ? s.pages.at(page, w) : s.url, today: firstDay(w) });
      const events = !s.free ? all : all.map((e) => ({ ...e, isFree: true, priceMin: 0, priceMax: 0, tags: (FOR_KIDS.test(e.title) && !FOR_ADULTS.test(e.title) ? ["free", "kids"] : ["free"]) satisfies Tag[] }));
      const last = Math.max(...all.map((e) => fromVan(e.start.slice(0, 16))));
      return { events: here(s.fix ? events.flatMap((e) => s.fix!(e) ?? []) : events), more: !!s.pages && all.length > 0 && last < w.toMs };
    },
  };
}

/** Surrey Libraries' branches, their addresses from its own page (surreylibraries.ca/locations). */
const SURREY_BRANCHES = branch({
  "City Centre Branch": ["10350 University Drive", "Surrey"],
  "Clayton Branch": ["7155 187A Street", "Surrey"],
  "Cloverdale Branch": ["5642 176A Street", "Surrey"],
  "Fleetwood Branch": ["15996 84 Avenue", "Surrey"],
  "Guildford Branch": ["15105 105 Avenue", "Surrey"],
  "Newton Branch": ["13795 70 Avenue", "Surrey"],
  "Ocean Park Branch": ["12854 17 Avenue", "Surrey"],
  "Port Kells Branch": ["18885 88 Avenue", "Surrey"],
  "Semiahmoo Branch": ["1815 152 Street", "Surrey"],
  "Strawberry Hill Branch": ["7399 122 Street", "Surrey"],
});

/** Fraser Valley Regional Library's, from Delta to Chilliwack (fvrl.bc.ca/locations); Agassiz, Hope and Boston Bar are too far. */
const FRASER_VALLEY_BRANCHES = branch({
  "Abbotsford Community Library": ["33355 Bevan Avenue", "Abbotsford"],
  "Aldergrove Library": ["26770 29 Avenue", "Langley"],
  "Brookswood Library": ["20045 40 Avenue", "Langley"],
  "Chilliwack Library": ["45860 First Avenue", "Chilliwack"],
  "City of Langley Library": ["20399 Douglas Crescent", "Langley"],
  "Clearbrook Library": ["32320 George Ferguson Way", "Abbotsford"],
  "Dean Drysdale Library": ["8889 Walnut Grove Drive", "Langley"],
  "Fort Langley Library": ["23430 Mavis Avenue", "Langley"],
  "George Mackie Library": ["8440 112th Street", "Delta"],
  "Ladner Pioneer Library": ["4683 51st Street", "Delta"],
  "Maple Ridge Public Library": ["130 22470 Dewdney Trunk Road", "Maple Ridge"],
  "Mission Library": ["33247 Second Avenue", "Mission"],
  "Mt. Lehman Library": ["5875 Mount Lehman Road", "Abbotsford"],
  "Muriel Arnason Library": ["130 20338 65 Avenue", "Langley"],
  "Murrayville Library": ["100 22071 48th Avenue", "Langley"],
  "Pitt Meadows Public Library": ["200 12099 Harris Road", "Pitt Meadows"],
  "Sardis Library": ["5819 Tyson Road", "Chilliwack"],
  "Terry Fox Library": ["2150 Wilson Avenue", "Port Coquitlam"],
  "Tsawwassen Library": ["1321A 56th Street", "Delta"],
  "White Rock Library": ["15342 Buena Vista Avenue", "White Rock"],
  "Yarrow Library": ["4670 Community Street", "Chilliwack"],
});

const LIBRARIES: SourceDef[] = [
  site({
    // Drupal, ten a page, the two weeks asked for (dates as American ones: any other way it says nothing's on)
    id: "surrey-library",
    name: "Surrey Libraries",
    url: "https://www.surreylibraries.ca/events",
    pages: {
      at: (page, w) => `https://www.surreylibraries.ca/events?field_date_value%5Bmin%5D=${encodeURIComponent(us(firstDay(w)))}&field_date_value%5Bmax%5D=${encodeURIComponent(us(dayOf(w.toMs)))}&page=${page}`,
      perPart: 3,
      parts: 8,
    },
    home: { name: "Surrey Libraries", city: "Surrey" },
    places: true,
    placeOf: SURREY_BRANCHES,
    free: true,
    recipe: {
      each: '<div class="pattern pattern-event-info-item event-info-item">',
      link: /<a href="([^"]+)" class="stretched-link h4">/,
      title: /<h3>([\s\S]*?)<\/h3>/,
      when: /<time datetime="([^"]+)"/,
      where: /<div class="field-content">([^<]*)<\/div>/,
    },
  }),
  {
    // Coquitlam's library (Communico): the JSON its own calendar asks for, the two weeks in one answer
    id: "coquitlam-library",
    name: "Coquitlam Public Library",
    kind: "json",
    tier: 1,
    lang: "en",
    url: "https://coquitlam.libnet.info/eeventcaldata",
    maxParts: 1,
    request(_part, _env, w) {
      const ask = { private: false, date: firstDay(w), days: Math.round((w.toMs - w.fromMs) / 86_400_000), locations: [], ages: [], types: [] };
      return `${this.url}?event_type=0&req=${encodeURIComponent(JSON.stringify(ask))}`;
    },
    parse(raw) {
      const branches = {
        "City Centre": { name: "Coquitlam Public Library, City Centre", address: "1169 Pinetree Way", city: "Coquitlam", postalCode: "V3B 0Y1" },
        Poirier: { name: "Coquitlam Public Library, Poirier", address: "575 Poirier Street", city: "Coquitlam", postalCode: "V3J 6A9" },
      };
      return { events: here(parseCommunico(raw, { source: this.id, branches })), more: false };
    },
  },
  site({
    // Drupal, fifteen a page, from today on
    id: "north-van-library",
    name: "North Vancouver City Library",
    url: "https://www.nvcl.ca/events",
    pages: { at: (page, w) => `https://www.nvcl.ca/events?date__value=${firstDay(w)}&page=${page}`, perPart: 2, parts: 5 },
    home: { name: "North Vancouver City Library", address: "120 West 14th Street", city: "North Vancouver", postalCode: "V7M 1N9" },
    free: true,
    recipe: {
      each: '<div class="eventinstance-list',
      link: /<h4[^>]*>\s*<a href="([^"]+)"/,
      title: /<h4[^>]*>\s*<a [^>]*>([\s\S]*?)<\/a>/,
      when: /<\/h4>\s*<p class="font-weight-bold">([\s\S]*?)<\/p>/,
      not: /\bclosed\b/i,
    },
  }),
  site({
    // Drupal, nine a page, every branch from Delta to Chilliwack, from now on: about 25 a day, 40 on a school day. Its
    // pages are kept by the site for hours, each from another moment, so the list had moved on between two of them and
    // the events in the gap were on neither (six on 30 December 2026, eight on the 31st). The run's day in the address
    // has the day's pages made in one go.
    id: "fraser-valley-library",
    name: "Fraser Valley Regional Library",
    url: "https://www.fvrl.bc.ca/events",
    pages: { at: (page, w) => `https://www.fvrl.bc.ca/events?page=${page}&day=${firstDay(w)}`, perPart: 3, parts: 18 },
    home: { name: "Fraser Valley Regional Library", city: null },
    places: true,
    placeOf: FRASER_VALLEY_BRANCHES,
    free: true,
    recipe: {
      each: '<article class="eventinstance-horizontal_card',
      link: /<h6 class="card-title">\s*<a href="([^"]+)"/,
      title: /<h6 class="card-title">\s*<a [^>]*>([\s\S]*?)<\/a>/,
      when: /<span class="calendar-icon event-info">([\s\S]*?)<\/span>/,
      where: /<span class="map-icon">([\s\S]*?)<\/span>/,
      image: /<img [^>]*src="([^"]+)"/,
      not: /\bclosed\b/i,
    },
  }),
];

/** The first of the month `n` months after a window opens, as an instant (New Westminster's calendar asks for it). */
function monthOf(w: Window, n: number): number {
  const [y, m] = firstDay(w).split("-").map(Number);
  const first = new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 10);
  return fromVan(first) / 1000;
}

const CITIES: SourceDef[] = [
  site({
    // the city's own list and its community's, ten a page: a day each, no hour
    id: "surrey",
    name: "City of Surrey",
    url: "https://www.surrey.ca/news-events/events",
    pages: { at: (page) => `https://www.surrey.ca/news-events/events?page=${page}`, perPart: 2, parts: 4 },
    home: { name: null, city: "Surrey" },
    // its tags: the town centre, then one of the city's places or only the kind of thing it is
    placeOf: (tags) => {
      if (/\bcivic plaza\b/i.test(tags)) return { name: "Surrey Civic Plaza", address: "13450 104 Avenue", city: "Surrey", postalCode: "V3T 1V8" };
      const centre = /\b(whalley and city centre|guildford|fleetwood|newton|cloverdale|south surrey)\b/i.exec(tags);
      return { name: centre ? centre[1] : /\bsurrey civic theatres\b/i.test(tags) ? "Surrey Civic Theatres" : null, city: "Surrey" };
    },
    recipe: {
      each: '<div class="events events__item',
      link: /<h3[^>]*><a href="([^"]+)"/,
      title: /<h3[^>]*><a [^>]*>([\s\S]*?)<\/a>/,
      when: /events__item-date">([\s\S]*?)<\/div>/,
      about: /<\/h3>\s*<p>([\s\S]*?)<\/p>/,
      // (two spaces in the page's own markup: "<div  class")
      where: /<div\s+class="tags">([\s\S]*?)<\/div>/,
    },
  }),
  site({
    // a month a page
    id: "new-westminster",
    name: "City of New Westminster",
    url: "https://www.newwestcity.ca/calendar-of-events",
    pages: { at: (page, w) => `https://www.newwestcity.ca/calendar-of-events?calendar_timestamp=${monthOf(w, page)}`, perPart: 1, parts: 2 },
    home: { name: null, city: "New Westminster" },
    recipe: {
      each: "calendar-view-day__row",
      link: /views-field-title">[\s\S]*?<a href="([^"]+)"/,
      title: /views-field-title">[\s\S]*?<a [^>]*>([\s\S]*?)<\/a>/,
      when: /<time datetime="([^"]+)"/,
      not: /\b(council|committee|public hearing|holiday hours|closed)\b/i,
      nothing: /calendar-view-day/,
    },
  }),
  site({
    id: "burnaby",
    name: "City of Burnaby",
    url: "https://www.burnaby.ca/recreation-and-arts/events",
    pages: { at: (page) => `https://www.burnaby.ca/recreation-and-arts/events?page=${page}`, perPart: 2, parts: 1 },
    home: { name: null, city: "Burnaby" },
    places: true,
    recipe: {
      each: '<article class="events-item">',
      link: /events-item__title">\s*<a href="([^"]+)"/,
      title: /events-item__title">\s*<a [^>]*>([\s\S]*?)<\/a>/,
      when: /events-item__date">([\s\S]*?<\/div>)\s*<\/div>\s*<\/div>/,
      about: /<\/h2>([\s\S]*?)<div class="events-item__details">/,
      label: /events-item__tags__tag">([^<]*)</,
      where: /events-item__location">[\s\S]*?<\/svg>([\s\S]*?)<\/div>/,
      // "Free admission", "Free tickets", "Register"
      price: /events-item__cta__text">([^<]*)</,
      image: /<img [^>]*src="([^"]+)"/,
    },
    category: (label) => (/\b(exhibition|gallery|arts?)\b/i.test(label ?? "") ? "arts" : null),
    // "Jazz Jam, 3 November to 4 May" is one night a month: the list doesn't say which. An exhibition
    // is there every day.
    fix: (e) => (e.category === "arts" || !e.end || Date.parse(e.end) - Date.parse(e.start) < 60 * 86_400_000 ? e : null),
  }),
  site({
    // Surrey's tourism association: what's on for weeks (the light festival, the rink), and its fairs
    id: "discover-surrey",
    name: "Discover Surrey",
    url: "https://discoversurreybc.com/events",
    home: { name: null, city: "Surrey" },
    recipe: {
      each: "<rs-griditem",
      link: /<a href="([^"]+)"/,
      title: /<h2[^>]*>([\s\S]*?)<\/h2>/,
      when: /<rs-eventdates[^>]*>([\s\S]*?)<\/rs-eventdates>/,
      image: /<img [^>]*src="([^"]+)"/,
      price: /<span tag><overline[^>]*>([^<]*)</,
    },
  }),
  site({
    // Aberdeen Centre in Richmond (Fairchild's): its festivals through the year, Lunar New Year above all
    id: "aberdeen-centre",
    name: "Aberdeen Centre",
    url: "https://www.aberdeencentre.com/en/events.php",
    // (its server and Cloudflare don't agree on a handshake: HTTP 525, 24 December 2026; from anywhere else it answers)
    handedOver: true,
    home: { name: "Aberdeen Centre", address: "4151 Hazelbridge Way", city: "Richmond", postalCode: "V6X 4J7" },
    category: "festivals",
    recipe: {
      after: '<article class="fullWidth">',
      each: "<li>",
      // (its events have no pages of their own: a name to jump to on this one)
      link: /<a name="(event\d+)"/,
      page: (name) => `#${name}`,
      title: /<h3[^>]*>([\s\S]*?)<\/h3>/,
      when: /<\/h3>(?:<\/a>)?\s*<p>([\s\S]*?)<br/,
      where: /<\/h3>[\s\S]{0,120}?<br>([^<]*)<\/p>/,
      about: /<\/div>\s*<p>([\s\S]*?)(?:<br|<\/p>)/,
      image: /<img src="([^"]+)"/,
      not: /\b(hours|hiring)\b/i,
    },
  }),
  site({
    // Park Royal in West Vancouver: its own days (Santa, a tree sale, Lunar New Year), not its shops' offers
    id: "park-royal",
    name: "Park Royal",
    url: "https://parkroyal.ca/events-offers/",
    home: { name: "Park Royal", address: "2002 Park Royal South", city: "West Vancouver", postalCode: "V7T 2W4" },
    recipe: {
      after: 'id="events-panel"',
      each: '<article class="happening-card">',
      link: /<a class="happening-card__link" href="([^"]+)"/,
      title: /<h3>([\s\S]*?)<\/h3>/,
      when: /happening-card__date">([\s\S]*?)<\/p>/,
      image: /<img [^>]*src="([^"]+)"/,
      not: /\b(hours|hiring|gift card|bracelet|offers?)\b/i,
      nothing: /data-happening-panel="events"/,
    },
  }),
  {
    // The BC Ale Trail (src/parsers/aletrail.ts): what the breweries have on, all the province's on one
    // page, 45 KB as sent: trivia nights, live bands, paint nights, New Year's Eve
    id: "ale-trail",
    name: "BC Ale Trail",
    kind: "html",
    tier: 1,
    lang: "en",
    url: "https://bcaletrail.ca/events/",
    maxParts: 1,
    request() {
      return this.url;
    },
    parse(raw, _part, w) {
      return { events: here(parseAleTrail(raw, { source: this.id, base: "https://bcaletrail.ca", fromMs: w.fromMs, toMs: w.toMs })), more: false };
    },
  },
];

/** A cinema on the Barker Events plugin (src/parsers/barker.ts): the two weeks in one answer. */
function barker(id: string, name: string, base: string, place: Place): SourceDef {
  return {
    id,
    name,
    kind: "json",
    tier: 1,
    lang: "en",
    url: `${base}/wp-json/barker/v1/listings`,
    maxParts: 1,
    request(_part, _env, w) {
      return `${this.url}?start_date=${firstDay(w)}&end_date=${dayOf(w.toMs)}`;
    },
    parse(raw) {
      return { events: here(parseBarker(raw, { source: this.id, place })), more: false };
    },
  };
}

const CINEMAS: SourceDef[] = [
  {
    // The Cinematheque's calendar (src/parsers/cinematheque.ts): two months of screenings, a page
    id: "cinematheque",
    name: "The Cinematheque",
    kind: "html",
    tier: 1,
    lang: "en",
    url: "https://thecinematheque.ca/films/calendar",
    maxParts: 1,
    request() {
      return this.url;
    },
    parse(raw) {
      return { events: here(parseCinematheque(raw, this.id)), more: false };
    },
  },
  // three screenings or a show a day, and what isn't a film: bands, comedy, New Year's Eve
  barker("rio-theatre", "Rio Theatre", "https://riotheatre.ca", { name: "Rio Theatre", address: "1660 East Broadway", city: "Vancouver", postalCode: "V5N 1W1" }),
  // the Rio's other one, on Cambie: new films on 35 and 70 mm
  barker("park-theatre", "The Park Theatre", "https://www.theparktheatre.ca", { name: "The Park Theatre", address: "3440 Cambie Street", city: "Vancouver", postalCode: "V5Z 2W8" }),
];

/** A department's own list of events at UBC, all on one design of the university's: the coming ones marked so, among years of past ones. */
function ubc(id: string, name: string, url: string, home: Place, category: Category): SourceDef {
  return site({
    id,
    name,
    url,
    home,
    category,
    recipe: {
      each: "data-date='upcoming-event'",
      link: /<a class="event-a-tag" href=["']?([^"'\s>]+)/,
      title: /<h2 class="event-title">([\s\S]*?)<\/h2>/,
      when: /<div class='event-date'>([\s\S]*?)<\/div>/,
      where: /<div class='event-location'>(?:<i[^>]*>[^<]*<\/i>)?([\s\S]*?)<\/div>/,
      label: /<div class="event-type">([^<]*)</,
      image: /event-item-image"[^>]*src=["']([^"']+)/,
      not: /\b(online|zoom|webinar|graduate|info(rmation)? session|deadline)\b/i,
      nothing: /data-date='past-event'/,
    },
  });
}

/** A stage's evening by its name and hour: comedy and drag are shows (The Sunday Service is the Fox's improv), music from 9 pm a club night. */
const nightOf = (title: string, start: string): Category =>
  /\b(comedy|comedians?|improv|stand.?up|drag|burlesque|cabaret|sketch|theatre|podcast|the sunday service)\b/i.test(title) ? "shows" : start.slice(11, 13) >= "21" ? "nightlife" : "concerts";

const STAGES: SourceDef[] = [
  site({
    // the Fox Cabaret on Main Street: bands, dance nights, improv every Sunday (its home page; what it
    // sells on Eventbrite is there too, and what others sell)
    id: "fox-cabaret",
    name: "Fox Cabaret",
    url: "https://www.foxcabaret.com/",
    home: { name: "Fox Cabaret", address: "2321 Main Street", city: "Vancouver", postalCode: "V5T 3C9" },
    category: (_label, title, start) => nightOf(title, start),
    recipe: {
      each: "summary-item-record-type-event",
      link: /<a\s+href="([^"]+)"\s+class="\s*summary-thumbnail-container/,
      title: /data-title="([^"]*)"/,
      // (a night past midnight is given as two days: the first is when it starts)
      when: [/summary-metadata-item--date">\s*([A-Za-z]+ \d+, \d{4})/, /event-time-12hr">([^<]*)</],
      about: /summary-excerpt[^>]*>([\s\S]*?)<\/div>/,
      image: /data-image="([^"]+)"/,
      not: /\b(private event|closed)\b/i,
    },
  }),
  site({
    // Frankie's: jazz five nights a week, each with its band
    id: "frankies-jazz",
    name: "Frankie's Jazz Club",
    url: "https://frankiesjazzclub.turntabletickets.com/",
    home: { name: "Frankie's Jazz Club", address: "755 Beatty Street", city: "Vancouver", postalCode: "V6B 2M4" },
    category: "concerts",
    recipe: {
      each: "show-card border-b",
      link: /<a href="(\/shows\/[^"]+)"/,
      title: /<h2 [^>]*-name">([\s\S]*?)<\/h2>/,
      when: [/class="day-of-week"[^>]*>([^<]*)</, /aria-label="Book tickets for (\d\d?:\d\d [AP]M)/],
      about: /-description"[^>]*>([\s\S]*?)<\/p>/,
      image: /<img src="([^"]+)"/,
      not: /\b(private event|closed)\b/i,
    },
  }),
  site({
    // the Rogue Folk Club: folk, roots and Celtic bands at St. James Hall in Kitsilano
    id: "rogue-folk",
    name: "The Rogue Folk Club",
    url: "https://www.roguefolk.bc.ca/concerts/",
    home: { name: "Mel Lehan Hall at St. James", address: "3214 West 10th Avenue", city: "Vancouver", postalCode: "V6K 2L2" },
    placeOf: (hall) => (hall && !/st\. james/i.test(hall) ? { name: hall, city: "Vancouver" } : null),
    category: "concerts",
    recipe: {
      each: '<div class="show-desc desc-event-concert">',
      link: /<h2><a href="([^"]+)"/,
      title: /<h2><a [^>]*>([\s\S]*?)<\/a>/,
      when: /show-datetime">([\s\S]*?)<\/p>/,
      where: /show-venue">([^<]*)</,
      price: /show-tickets">([\s\S]*?)<\/div>/,
      image: /<img src="([^"]+)"/,
    },
  }),
  site({
    id: "firehall",
    name: "Firehall Arts Centre",
    url: "https://www.firehallartscentre.ca/whats-on/",
    home: { name: "Firehall Arts Centre", address: "280 East Cordova Street", city: "Vancouver", postalCode: "V6A 1L3" },
    category: "shows",
    recipe: {
      each: '<div class="event-preview',
      link: /<a href="([^"]+)"/,
      title: /<h[23][^>]*>([\s\S]*?)<\/h[23]>/,
      when: /class="subtitle">([\s\S]*?)<\/span>/,
      image: /<img [^>]*src="([^"]+)"/,
    },
  }),
  site({
    // New Westminster's: the Massey Theatre's season, at its own hall, the Anvil Centre and the Michael J. Fox
    id: "massey-theatre",
    name: "Massey Theatre",
    url: "https://www.masseytheatre.com/events/",
    home: { name: "Massey Theatre", address: "735 Eighth Avenue", city: "New Westminster", postalCode: "V3M 2R2" },
    category: "shows",
    recipe: {
      each: 'single-event">',
      link: /<a class="url" href="([^"]+)"/,
      title: /<a class="url"[^>]*>([\s\S]*?)<\/a>/,
      when: /time-details">([\s\S]*?)<\/div>/,
      image: /<img [^>]*src="([^"]+)"/,
    },
    fix: (e) => {
      const at = /^(?:cancell?ed: )?(anvil theatre|michael j\.? fox theatre): (.+)$/i.exec(e.title);
      if (!at) return e;
      const place: Place = /anvil/i.test(at[1])
        ? { name: "Anvil Centre Theatre", address: "777 Columbia Street", city: "New Westminster", postalCode: "V3M 1B6" }
        : { name: "Michael J. Fox Theatre", address: "7373 MacPherson Avenue", city: "Burnaby", postalCode: "V5J 2B6" };
      return { ...e, title: at[2], place };
    },
  }),
  site({
    // the little theatre by Jericho Beach: its companies' runs
    id: "jericho-arts",
    name: "Jericho Arts Centre",
    url: "https://jerichoartscentre.com/",
    home: { name: "Jericho Arts Centre", address: "1675 Discovery Street", city: "Vancouver", postalCode: "V6R 4K5" },
    category: "shows",
    recipe: {
      each: '<div class="feature-wrapper hm-feature-wrapper">',
      // (its tickets' page: the shows have none of their own here)
      link: /hm-feature-pg-txt">[\s\S]*?<a href="(https?:[^"]+)"/,
      title: /hm-feature-title">([\s\S]*?)<\/h2>/,
      when: /hm-feature-date">([\s\S]*?)<\/p>/,
      image: /<img src="([^"]+)"/,
    },
  }),
  site({
    id: "chan-centre",
    name: "Chan Centre",
    url: "https://chancentre.com/events/",
    home: { name: "Chan Centre", address: "6265 Crescent Road", city: "Vancouver", postalCode: "V6T 1Z1" },
    category: "shows",
    recipe: {
      each: '<div class="events-grid--item',
      link: /<a href="(https:\/\/chancentre\.com\/events\/[^"]+)"/,
      title: /event-item--title">([\s\S]*?)<\/div>/,
      when: /event-item--meta-date">([\s\S]*?)<\/div>/,
      where: /event-item--location">([\s\S]*?)<\/div>/,
      image: /background-image:\s*url\(['"]?([^'")]+)/,
    },
  }),
  site({
    id: "cultch",
    name: "The Cultch",
    url: "https://thecultch.com/whats-on/",
    home: { name: "The Cultch", address: "1895 Venables Street", city: "Vancouver", postalCode: "V5L 2H6" },
    placeOf: (stage) => (/york theatre/i.test(stage) ? { name: "York Theatre", address: "639 Commercial Drive", city: "Vancouver", postalCode: "V5L 3W3" } : null),
    category: "shows",
    recipe: {
      each: "e-loop-item ",
      link: /<h1 class="elementor-heading-title[^>]*><a href="([^"]+)"/,
      title: /<h1 class="elementor-heading-title[^>]*><a [^>]*>([\s\S]*?)<\/a>/,
      when: /<h2 class="elementor-heading-title[^>]*>([\s\S]*?)(?:<br|<\/h2>)/,
      // (the stage is under the dates: "YORK THEATRE")
      where: /<h2 class="elementor-heading-title[^>]*>[^<]*<br\s*\/?>([\s\S]*?)<\/h2>/,
      image: /<img [^>]*src="([^"]+)"/,
      not: /\b(travel package|season|subscri|gift|donat|you complete the picture|passport)/i,
    },
  }),
  site({
    id: "kay-meek",
    name: "Kay Meek Arts Centre",
    url: "https://www.kaymeek.com/events",
    home: { name: "Kay Meek Arts Centre", address: "1700 Mathers Avenue", city: "West Vancouver", postalCode: "V7V 2G7" },
    category: "shows",
    recipe: {
      each: '<div class="mpspx-event-griditem-wrapper',
      link: /griditem-title">\s*<a href="([^"]+)"/,
      title: /griditem-title">\s*<a [^>]*>([\s\S]*?)<\/a>/,
      when: /griditem-time"[^>]*>([\s\S]*?)<div class="mpspx-event-griditem-buttonwrap/,
      where: /<span class="venue">([^<]*)</,
      image: /<img [^>]*src="([^"]+)"/,
    },
  }),
  site({
    id: "arts-club",
    name: "Arts Club Theatre Company",
    url: "https://artsclub.com/shows",
    home: { name: "Arts Club", city: "Vancouver" },
    placeOf: (stage) =>
      /stanley/i.test(stage)
        ? { name: "Stanley BFL CANADA Stage", address: "2750 Granville Street", city: "Vancouver", postalCode: "V6H 3J3" }
        : /granville island/i.test(stage)
          ? { name: "Lindsay Family Stage at Granville Island", address: "1585 Johnston Street", city: "Vancouver", postalCode: "V6H 3R9" }
          : /bmo|olympic village/i.test(stage)
            ? { name: "Olympic Village Stage at the BMO Theatre Centre", address: "162 West 1st Avenue", city: "Vancouver", postalCode: "V5Y 0H6" }
            : null,
    category: "shows",
    recipe: {
      each: '<div class="play-content">',
      link: /<a [^>]*href="([^"]+)"/,
      title: /play-title[^>]*>([\s\S]*?)<\/div>/,
      when: /play-date[^>]*>([\s\S]*?)<\/div>/,
      where: /stage-name">([^<]{3,60})</,
      // (what tours is on other theatres' lists)
      not: /\b(season tickets?|gift|subscri|on tour)/i,
    },
  }),
  site({
    id: "hollywood-theatre",
    name: "Hollywood Theatre",
    url: "https://www.hollywoodtheatre.ca/",
    home: { name: "Hollywood Theatre", address: "3123 West Broadway", city: "Vancouver", postalCode: "V6K 2H2" },
    recipe: {
      each: '<div class="event_item-2">',
      link: /<a href="([^"]+)"/,
      title: /heading-small-3">([\s\S]*?)<\/div>/,
      when: /event7_date-wrapper">([\s\S]*?<\/div>[\s\S]*?)<\/div>/,
      image: /<img [^>]*src="([^"]+)"/,
    },
  }),
  site({
    // Burnaby's theatre for hire: school shows, dance, touring comedians and singers, many of them Chinese
    id: "michael-j-fox-theatre",
    name: "Michael J. Fox Theatre",
    url: "https://michaeljfoxtheatre.ca/",
    home: { name: "Michael J. Fox Theatre", address: "7373 MacPherson Avenue", city: "Burnaby", postalCode: "V5J 2B6" },
    category: "shows",
    recipe: {
      each: '<article class="mec-event-article',
      link: /mec-event-carousel-title"><a [^>]*href="([^"]+)"/,
      title: /mec-event-carousel-title"><a [^>]*>([\s\S]*?)<\/a>/,
      when: /mec-event-date-info">([\s\S]*?)<h4/,
      image: /<img [^>]*src="([^"]+)"/,
      not: /\b(closed|rehearsals?|private|maintenance|load.?in|set.?up)\b/i,
    },
  }),
  // UBC's: concerts at the School of Music, its students' and its guests', most of them free; plays at
  // the Frederic Wood; the Department of Asian Studies' talks, concerts and film nights
  ubc("ubc-music", "UBC School of Music", "https://music.ubc.ca/events/", { name: "UBC School of Music", address: "6361 Memorial Road", city: "Vancouver", postalCode: "V6T 1Z2" }, "shows"),
  ubc("ubc-theatre", "UBC Theatre & Film", "https://theatrefilm.ubc.ca/events/event/", { name: "UBC Theatre & Film", address: "6354 Crescent Road", city: "Vancouver", postalCode: "V6T 1Z2" }, "shows"),
  ubc("ubc-asia", "UBC Asian Studies", "https://asia.ubc.ca/events/event/", { name: "UBC Asian Centre", address: "1871 West Mall", city: "Vancouver", postalCode: "V6T 1Z2" }, "arts"),
  site({
    // the Improv Centre on Granville Island: its nights with a date (New Year's Eve, a festival, a guest);
    // which nights its weekly shows are on is only in a PDF
    id: "improv-centre",
    name: "The Improv Centre",
    url: "https://theimprovcentre.ca/shows/",
    home: { name: "The Improv Centre", address: "1502 Duranleau Street", city: "Vancouver", postalCode: "V6H 3S4" },
    category: "shows",
    recipe: {
      each: "<h3>",
      link: /<a class="elementor-button[^>]*href="([^"]+)"/,
      title: /^([\s\S]*?)<\/h3>/,
      when: [/<(?:strong|b)>([\s\S]*?)<\/(?:strong|b)>/],
      about: /<\/(?:strong|b)>([\s\S]*?)<\/div>/,
      not: /\b(pass(es)?|prices?|gift)\b/i,
    },
  }),
  site({
    // Christ Church Cathedral downtown: carols, choirs, concerts (not its Sunday services)
    id: "cathedral",
    name: "Christ Church Cathedral",
    url: "https://www.thecathedral.ca/events",
    home: { name: "Christ Church Cathedral", address: "690 Burrard Street", city: "Vancouver", postalCode: "V6C 2L1" },
    category: "shows",
    recipe: {
      each: '<div class="relative mb-3 border-bottom pb-3">',
      link: /<a class="row d-sm-flex" href="([^"]+)"/,
      title: /<h2[^>]*>([\s\S]*?)<\/h2>/,
      when: /<\/h2>([\s\S]*?)<div class="mt-auto/,
      image: /<img [^>]*src="([^"]+)"/,
      not: /\b(eucharist(ie)?|bible|prayers?|meditation|parish|vestry|compline|confirmation|baptism)\b/i,
      nothing: /id="events_anchor"/,
    },
  }),
];

const MOUNTAINS: SourceDef[] = [
  site({
    // (Cypress's terms keep programs off its site)
    id: "grouse-mountain",
    name: "Grouse Mountain",
    url: "https://www.grousemountain.com/events",
    home: { name: "Grouse Mountain", address: "6400 Nancy Greene Way", city: "North Vancouver", postalCode: "V7R 4K9" },
    category: "festivals",
    recipe: {
      each: "<div class='post--teaser'>",
      link: /<a [^>]*href="(\/events\/[^"]+)"/,
      title: /post__title'>([\s\S]*?)<\/h2>/,
      when: /post__date'>([\s\S]*?)<\/span>/,
      about: /post__body'>\s*<p>([\s\S]*?)<\/p>/,
      image: /<img [^>]*src="([^"]+)"/,
      nothing: /class='post__|Events/,
    },
  }),
];

const GALLERIES_AND_STREETS: SourceDef[] = [
  site({
    id: "vancouver-art-gallery",
    name: "Vancouver Art Gallery",
    url: "https://www.vanartgallery.bc.ca/events",
    home: { name: "Vancouver Art Gallery", address: "750 Hornby Street", city: "Vancouver", postalCode: "V6Z 2H7" },
    category: (label) => (/famil/i.test(label ?? "") ? "family" : "arts"),
    recipe: {
      // (its pages are squeezed: no quotes round most values, a line break between any two)
      each: "class=event-card>",
      link: /<a\s+href="?([^"\s>]+)/,
      title: /class="?event-title"?>[\s\S]*?<a\s[^>]*>([\s\S]*?)<\/a>/,
      when: /<div\s+class="?event-date"?>([\s\S]*?)<\/div>/,
      where: /<div\s+class="?event-location"?>([\s\S]*?)<\/div>/,
      label: /<div\s+class="?event-type"?>([^<]*)</,
      image: /<img\s[^>]*?\bsrc="?([^"\s>]+)/,
      not: /\b(holiday hours|closed|members?' (only|preview))\b/i,
    },
  }),
  site({
    id: "pomo-arts",
    name: "PoMoArts",
    url: "https://pomoarts.ca/events",
    home: { name: "PoMoArts", address: "2425 St. Johns Street", city: "Port Moody", postalCode: "V3H 2B2" },
    category: "arts",
    recipe: {
      each: '<div class="blog40_item">',
      link: /<a href="([^"]+)"/,
      title: /<h3 class="heading-xs">([\s\S]*?)<\/h3>/,
      // (each has a day and a range, the one that isn't meant hidden)
      when: /<div class="(?:single|multi)-day-event-date">([\s\S]*?)<\/div><\/div>/,
      about: /<div class="body-s">([\s\S]*?)<\/div>/,
      image: /<img [^>]*src="([^"]+)"/,
    },
  }),
  site({
    // the mall at Brentwood SkyTrain: its skating, markets, movies, and its restaurants' nights
    id: "amazing-brentwood",
    name: "The Amazing Brentwood",
    url: "https://theamazingbrentwood.com/events/",
    home: { name: "The Amazing Brentwood", address: "4567 Lougheed Highway", city: "Burnaby", postalCode: "V5C 3Z6" },
    recipe: {
      each: '<a class="Card_root__',
      link: /^[^>]*href="([^"]+)"/,
      title: /Card_title__[^>]*>([\s\S]*?)<\/h3>/,
      when: /Card_date__[^>]*>([\s\S]*?)<\/p>/,
      image: /<img [^>]*src="([^"]+)"/,
      not: /\b(hours|hiring|now open)\b/i,
    },
  }),
];

const COMMUNITIES: SourceDef[] = [
  {
    // BC + AI, Vancouver's AI community: happy hours, talks, hack nights; its page carries their facts
    // for search engines (schema.org)
    id: "bc-ai",
    name: "BC + AI",
    kind: "html",
    tier: 1,
    lang: "en",
    url: "https://bc-ai.ca/events",
    maxParts: 1,
    request() {
      return this.url;
    },
    async parse(raw) {
      return { events: here(await parseJsonLd(raw, { source: this.id, pageUrl: this.url })), more: false };
    },
  },
];

/**
 * The lists that give a day and no hour, or a run of days: in a merge (src/merge.ts) one of their
 * events is one with a ticket seller's of the same name, place and day, and the seller's is kept.
 */
export const DAYS_ONLY_LISTS = [
  ...["surrey", "new-westminster", "burnaby", "discover-surrey", "aberdeen-centre", "park-royal", "cultch", "kay-meek", "arts-club", "firehall", "massey-theatre", "jericho-arts"],
  ...["hollywood-theatre", "pomo-arts", "amazing-brentwood", "grouse-mountain"],
];

export const SITE_LISTS: SourceDef[] = [...LIBRARIES, ...CITIES, ...CINEMAS, ...STAGES, ...MOUNTAINS, ...GALLERIES_AND_STREETS, ...COMMUNITIES];
