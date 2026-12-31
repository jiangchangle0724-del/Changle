// The sites read by a recipe (src/lists.ts), each against a page it gave on 22 December 2026, cut down
// to a few events: what's read of them, a line each. When a site changes its page, save it again and
// put its recipe right here first.
import { describe, expect, it } from "vitest";
import { priceOf, readList, type Recipe } from "../src/parsers/list";
import { SITE_LISTS } from "../src/lists";
import { requestOf, type Window } from "../src/sources";
import { windowOf } from "../src/time";
import { readWhen } from "../src/parsers/when";
import { calm, shown } from "../src/title";
import type { NormalizedEvent } from "../src/types";

const pages = import.meta.glob<string>("./fixtures/lists/*", { query: "?raw", import: "default", eager: true });
const page = (id: string) => pages[`./fixtures/lists/${id}.html`] ?? pages[`./fixtures/lists/${id}.json`];
const at: Window = { runId: "2026-12-23", ...windowOf("2026-12-23") };

/** "2026-12-31T21:00 → 2027-01-01T01:00 | NYE Bash 2026 | Strange Fellows Brewing, 1345 Clark Dr, Vancouver |  | $20-20" */
const line = (e: NormalizedEvent) =>
  [
    e.start.slice(0, 16) + (e.end ? ` → ${e.end.slice(0, 16)}` : ""),
    e.title,
    [e.place?.name, e.place?.address, e.place?.city].filter(Boolean).join(", "),
    e.category ?? "",
    e.isFree ? "free" : e.priceMin != null ? `$${e.priceMin}-${e.priceMax}` : "",
    e.status === "scheduled" ? "" : e.status,
    (e.tags ?? []).filter((t) => t !== "free").join(" "),
  ]
    .join(" | ")
    .replace(/( \| )+$/, "");

/** The start (and end), the name, where, its kind, what it costs, how it stands, its tags. */
const READ: Record<string, string[]> = {
  "surrey-library": [
    "2026-12-22T18:00 → 2026-12-22T20:30 | Craft 'N' Yarn | City Centre Branch, 10350 University Drive, Surrey |  | free",
    "2026-12-23T10:00 → 2026-12-23T11:00 | Practice Speaking English | Fleetwood Branch, 15996 84 Avenue, Surrey |  | free",
    "2026-12-23T10:00 → 2026-12-23T12:00 | BC Newcomer Services | Semiahmoo Branch, 1815 152 Street, Surrey |  | free",
  ],
  "coquitlam-library": [
    "2026-12-23T10:00 → 2026-12-23T11:00 | Senior Tech Clinic | Coquitlam Public Library, City Centre, 1169 Pinetree Way, Coquitlam |  | free",
    "2026-12-27T10:00 → 2026-12-27T11:00 | Senior Tech Clinic | Coquitlam Public Library, City Centre, 1169 Pinetree Way, Coquitlam |  | free",
    "2026-12-28T10:00 → 2026-12-28T11:00 | Senior Tech Clinic | Coquitlam Public Library, City Centre, 1169 Pinetree Way, Coquitlam |  | free",
    "2026-12-29T10:00 → 2026-12-29T11:00 | Senior Tech Clinic | Coquitlam Public Library, City Centre, 1169 Pinetree Way, Coquitlam |  | free",
  ],
  "north-van-library": [
    "2026-12-23T09:00 → 2026-12-23T12:00 | Open door community hub | North Vancouver City Library, 120 West 14th Street, North Vancouver |  | free",
    "2026-12-23T15:00 → 2026-12-23T18:00 | Teen open space | North Vancouver City Library, 120 West 14th Street, North Vancouver |  | free",
    "2026-12-23T19:00 → 2026-12-23T20:00 | Recording Station tour: Video | North Vancouver City Library, 120 West 14th Street, North Vancouver |  | free",
    "2026-12-27T13:00 → 2026-12-27T16:00 | Open door community hub | North Vancouver City Library, 120 West 14th Street, North Vancouver |  | free",
  ],
  "fraser-valley-library": [
    "2026-12-23T09:00 → 2026-12-23T20:00 | Christmas Break Fun - Jigsaw Puzzle Jazz! | Abbotsford Community Library, 33355 Bevan Avenue, Abbotsford |  | free",
    "2026-12-23T10:00 → 2026-12-23T11:30 | Board Games for Everyone | Chilliwack Library, 45860 First Avenue, Chilliwack |  | free",
    "2026-12-23T10:00 → 2026-12-23T11:00 | Baby Sensory Play | City of Langley Library, 20399 Douglas Crescent, Langley |  | free |  | kids",
    "2026-12-23T10:30 → 2026-12-23T11:00 | Adult Sensory Storytime | City of Langley Library, 20399 Douglas Crescent, Langley |  | free",
  ],
  surrey: [
    "2026-12-26 | Game Night at Skating at Civic Plaza | Surrey Civic Plaza, 13450 104 Avenue, Surrey",
    "2026-12-26 | Jack and the Beanstalk | Whalley and City Centre, Surrey",
    "2026-12-31 | New Years Eve Family Disco | Cloverdale, Surrey",
    "2026-12-31 | The Cheesecake Burlesque Revue | Surrey Civic Theatres, Surrey",
  ],
  "new-westminster": [
    "2026-11-27 → 2027-02-08 | Bright in the Park | New Westminster",
    "2026-12-19 → 2027-01-03 | Winter Discovery Days | New Westminster",
  ],
  burnaby: [
    "2026-10-21 → 2027-01-11 | Lauraine Mak: 42 folds | Burnaby | arts",
    "2026-11-25 → 2027-01-04 | Festive Village | Burnaby Village Museum, Burnaby |  | free",
    "2026-11-27 → 2027-11-26 | Jiangang Su: A Thousand Years in One… | Burnaby | arts",
  ],
  "discover-surrey": [
    "2026-11-26 → 2026-12-28 | Noel Holiday Light Festival & Bright Nights | Surrey",
    "2026-12-01 → 2027-01-03 | Bear Creek Christmas Train | Surrey",
    "2026-12-18 → 2026-12-27 | Jack & the Beanstalk Panto | Surrey",
  ],
  "aberdeen-centre": [
    "2026-11-19 → 2027-01-03 | Gingerbread Sprinkles & Holiday Twinkles! | Aberdeen Centre · Central Atrium, 4151 Hazelbridge Way, Richmond | festivals",
    "2026-12-05 → 2026-12-19 | Musical Performance Schedule | Aberdeen Centre · Central Atrium, 4151 Hazelbridge Way, Richmond | festivals",
    "2026-12-12 | Winter Warm Wave 2026 | Aberdeen Centre · Fairchild Radio, 4151 Hazelbridge Way, Richmond | festivals",
  ],
  "park-royal": [
    "2026-11-18 → 2026-12-24 | Photos with Santa | Park Royal, 2002 Park Royal South, West Vancouver",
    "2026-11-28 → 2026-12-24 | Scouts – Christmas Trees Sale | Park Royal, 2002 Park Royal South, West Vancouver",
  ],
  "ale-trail": [
    "2026-12-29T12:00 → 2026-12-29T15:00 | Babies & Brews at Mariner Brewing | Mariner Brewing, H-1100 Lansdowne Drive, Coquitlam |  | free",
    "2027-01-05T12:00 → 2027-01-05T15:00 | Babies & Brews at Mariner Brewing | Mariner Brewing, H-1100 Lansdowne Drive, Coquitlam |  | free",
    "2026-12-31T19:00 → 2027-01-01T01:00 | Latin Dance Night: New Year's Eve at Farm Country Brewing | Farm Country Brewing, 5 - 20555 56th Avenue, Langley |  | free",
    "2026-12-31T21:00 → 2027-01-01T01:00 | NYE Bash 2026 | Strange Fellows Brewing, 1345 Clark Dr, Vancouver |  | $20-20",
  ],
  cinematheque: [
    "2026-12-23T18:30 | Three Colours: Red | The Cinematheque, 1131 Howe Street, Vancouver | arts",
    "2026-12-23T20:40 | Morvern Callar | The Cinematheque, 1131 Howe Street, Vancouver | arts",
    "2026-12-26T14:30 | Marketa Lazarová | The Cinematheque, 1131 Howe Street, Vancouver | arts",
    "2026-12-26T18:00 | The Piano | The Cinematheque, 1131 Howe Street, Vancouver | arts",
    "2026-12-26T20:30 | Dekalog | The Cinematheque, 1131 Howe Street, Vancouver | arts",
    "2026-12-27T16:00 | Dekalog | The Cinematheque, 1131 Howe Street, Vancouver | arts",
    "2026-12-27T18:30 | Morvern Callar | The Cinematheque, 1131 Howe Street, Vancouver | arts",
    "2026-12-27T20:40 | Three Colours: Blue | The Cinematheque, 1131 Howe Street, Vancouver | arts",
  ],
  "rio-theatre": [
    "2026-12-23T18:15 | Tokyo Godfathers | Rio Theatre, 1660 East Broadway, Vancouver | arts",
    "2026-12-26T20:00 | Petunia & The Vipers | Rio Theatre, 1660 East Broadway, Vancouver",
    "2026-12-27T11:00 | The Lord of the Rings: The Fellowship of the Rings | Rio Theatre, 1660 East Broadway, Vancouver | arts |  | soldout",
    "2026-12-31T21:00 | Kevin McDonald Superstar (A Rock Opera): New Year's Eve Spectacular | Rio Theatre, 1660 East Broadway, Vancouver",
  ],
  "fox-cabaret": [
    "2026-12-26T22:30 | Millennium - Foxing Day Edition! | Fox Cabaret, 2321 Main Street, Vancouver | nightlife",
    "2026-12-27T19:00 → 2026-12-27T22:00 | The Sunday Service | Fox Cabaret, 2321 Main Street, Vancouver | shows",
    "2026-12-31T19:00 | Stardust Soirée - New Year's Eve at the Fox Cabaret | Fox Cabaret, 2321 Main Street, Vancouver | shows",
    "2027-01-02T22:30 | Guilty Pleasures: 90s-Now Dance Party | Fox Cabaret, 2321 Main Street, Vancouver | nightlife",
  ],
  "frankies-jazz": [
    "2026-12-23T19:00 | WEEDS/WINE/WEDNESDAY | Frankie's Jazz Club, 755 Beatty Street, Vancouver | concerts |  | soldout",
    "2026-12-26T19:00 | Jennifer Hayes Quartet | Frankie's Jazz Club, 755 Beatty Street, Vancouver | concerts |  | soldout",
    "2026-12-27T18:00 | Evan Arntzen Quintet | Frankie's Jazz Club, 755 Beatty Street, Vancouver | concerts |  | soldout",
    "2026-12-30T19:00 | WEEDS/WINE/WEDNESDAY | Frankie's Jazz Club, 755 Beatty Street, Vancouver | concerts |  | soldout",
    "2026-12-31T21:00 | Ring in 2027 at Frankie's Jazz Club with BILLY DIXON & HIS SOULTRAIN EXPRESS | Frankie's Jazz Club, 755 Beatty Street, Vancouver | concerts |  | soldout",
  ],
  "rogue-folk": [
    "2027-01-08T20:00 | Jake Soberlak Trio | Mel Lehan Hall at St. James, 3214 West 10th Avenue, Vancouver | concerts | $26-31",
    "2027-01-15T20:00 | John Reischman & the Jaybirds | Mel Lehan Hall at St. James, 3214 West 10th Avenue, Vancouver | concerts | $35-40",
  ],
  firehall: [
    "2026-12-16 → 2026-12-24 | A Holly Jolly Jamboree | Firehall Arts Centre, 280 East Cordova Street, Vancouver | shows",
    "2027-01-06 → 2027-01-09 | BLOCKING | Firehall Arts Centre, 280 East Cordova Street, Vancouver | shows",
  ],
  "massey-theatre": [
    "2026-12-31 → 2027-01-03 | Jack and the Beanstalk | Anvil Centre Theatre, 777 Columbia Street, New Westminster | shows",
    "2027-01-15T19:00 → 2027-01-15T21:00 | The Elvis Concert with Pete Paquette | Anvil Centre Theatre, 777 Columbia Street, New Westminster | shows",
    "2027-01-31T19:30 → 2027-01-31T21:30 | International Guitar Night | Michael J. Fox Theatre, 7373 MacPherson Avenue, Burnaby | shows",
    "2027-02-06T16:00 → 2027-02-06T18:00 | Cancelled: Ballet Jörgen’s Swan Lake | Massey Theatre, 735 Eighth Avenue, New Westminster | shows |  | cancelled",
  ],
  "jericho-arts": [
    "2026-11-27 → 2026-12-20 | A Small Miracle | Jericho Arts Centre, 1675 Discovery Street, Vancouver | shows",
    "2027-01-02 → 2027-01-03 | In My Father’s Voice | Jericho Arts Centre, 1675 Discovery Street, Vancouver | shows",
  ],
  "chan-centre": [
    "2027-01-16T19:30 | Seong-Jin Cho | Chan Centre · Chan Shun Concert Hall, 6265 Crescent Road, Vancouver | shows |  | soldout",
    "2027-01-17T19:30 | Grouper | Chan Centre · Chan Shun Concert Hall, 6265 Crescent Road, Vancouver | shows",
  ],
  cultch: [
    "2027-01-03 | Idol Symphony: Volume 1 | The Cultch · Christopher Wootten Stage, 1895 Venables Street, Vancouver | shows",
    "2026-12-01 → 2027-01-02 | Artworks by Ed Hunt and Natalie Mussell | The Cultch · The Cultch Gallery, 1895 Venables Street, Vancouver | shows",
  ],
  "kay-meek": [
    "2027-01-07 → 2027-01-08 | Summer, 1976 | Kay Meek Arts Centre · Grosvenor Theatre, 1700 Mathers Avenue, West Vancouver | shows",
    "2027-01-11T19:00 | National Theatre Live: Les Liaisons Dangereuses | Kay Meek Arts Centre · Grosvenor Theatre, 1700 Mathers Avenue, West Vancouver | shows",
    "2027-01-16T19:30 | Élisabeth Pion | Kay Meek Arts Centre · Grosvenor Theatre, 1700 Mathers Avenue, West Vancouver | shows",
  ],
  "arts-club": [
    "2026-12-23 → 2027-01-03 | Elf: The Musical | Stanley BFL CANADA Stage, 2750 Granville Street, Vancouver | shows",
    "2026-12-23 → 2026-12-27 | The Elvis Christmas Comeback Special | Olympic Village Stage at the BMO Theatre Centre, 162 West 1st Avenue, Vancouver | shows",
    "2026-12-23 → 2026-12-27 | A Wonderheads Christmas Carol | Lindsay Family Stage at Granville Island, 1585 Johnston Street, Vancouver | shows",
  ],
  "hollywood-theatre": [
    "2026-12-22 | Tokyo Godfathers | Hollywood Theatre, 3123 West Broadway, Vancouver",
    "2026-12-31 | Daft Disko: New Year's Eve - Open Till 3am | Hollywood Theatre, 3123 West Broadway, Vancouver",
    "2027-01-08 | Music Video Party with DJ Flipout - Best Of The 90's & 00's - Spice Girls vs Backstreet Boys Edition | Hollywood Theatre, 3123 West Broadway, Vancouver",
  ],
  "michael-j-fox-theatre": [
    "2027-01-08 | Burnaby School District presents VPA Showcase: South for the Winter – Semester 1 Collaborative Dance Show | Michael J. Fox Theatre, 7373 MacPherson Avenue, Burnaby | shows",
    "2027-01-10 | Kzemos Events presents Ballet of Lights: Sleeping Beauty in a Sparkling Show | Michael J. Fox Theatre, 7373 MacPherson Avenue, Burnaby | shows",
    "2027-01-23 | Canada Arts Alliance 加拿大藝術聯盟 presents The 2nd Canada Lunar New Year Charity Gala 第二屆加拿大春節慈善晚會 | Michael J. Fox Theatre, 7373 MacPherson Avenue, Burnaby | shows",
    "2027-01-29 | Brazilian Stage presents Luana Zucoloto – “Esse Show Poderia Ter Sido um E-mail” | Michael J. Fox Theatre, 7373 MacPherson Avenue, Burnaby | shows",
    "2027-01-30 | North America Artist Association presents 10th Burnaby Spring Festival Gala 2027 | Michael J. Fox Theatre, 7373 MacPherson Avenue, Burnaby | shows",
  ],
  "ubc-music": [
    "2027-01-10T17:00 → 2027-01-10T18:30 | Sandy Wang, DMA Recital | UBC School of Music · Roy Barnett Recital Hall, 6361 Memorial Road, Vancouver | shows",
    "2027-01-23T18:00 → 2027-01-23T21:00 | UBC Concerto Competition | UBC School of Music · Roy Barnett Recital Hall, 6361 Memorial Road, Vancouver | shows",
    "2027-02-01T12:00 → 2027-02-01T13:00 | UBC Jazz Ensemble | UBC School of Music · Roy Barnett Recital Hall, 6361 Memorial Road, Vancouver | shows",
  ],
  "grouse-mountain": [
    "2026-11-20 → 2026-12-24 | The Peak of Christmas 2026 | Grouse Mountain, 6400 Nancy Greene Way, North Vancouver | festivals",
    "2026-12-31 | New Year’s Eve at Grouse Mountain | Grouse Mountain, 6400 Nancy Greene Way, North Vancouver | festivals",
  ],
  "ubc-theatre": [
    "2027-03-17 → 2027-04-03 | Twelfth Night | UBC Theatre & Film · Frederic Wood Theatre, 6354 Crescent Road, Vancouver | shows",
    "2027-04-06 → 2027-04-14 | Orlando | UBC Theatre & Film · Dorothy Somerset Studio, 6354 Crescent Road, Vancouver | shows",
  ],
  "ubc-asia": [
    "2027-04-22 → 2027-04-24 | 6th International Conference on Teaching Persian Language & Literature | UBC Asian Centre · Theatre Room (C300), UBC Robson Square, 1871 West Mall, Vancouver | arts",
  ],
  "improv-centre": [
    "2027-02-18T19:00 | Blockbuster: Musical Edition | The Improv Centre, 1502 Duranleau Street, Vancouver | shows",
    "2026-12-26T13:00 | Guest Production: Sparks! LIVE! | The Improv Centre, 1502 Duranleau Street, Vancouver | shows",
    "2026-12-31T19:00 | NYE at TIC | The Improv Centre, 1502 Duranleau Street, Vancouver | shows",
    "2027-01-26 → 2027-01-31 | THE HEAT International Improv Comedy Festival | The Improv Centre, 1502 Duranleau Street, Vancouver | shows",
  ],
  "cathedral": [
    "2026-12-24T13:00 → 2026-12-24T15:00 | Gospel for the City | Christ Church Cathedral, 690 Burrard Street, Vancouver | shows",
    "2026-12-24T16:00 → 2026-12-24T17:00 | Carols for the City | Christ Church Cathedral, 690 Burrard Street, Vancouver | shows",
    "2026-12-24T20:00 → 2026-12-25T00:00 | Christmas for the City | Christ Church Cathedral, 690 Burrard Street, Vancouver | shows",
    "2027-01-09 | Sanctuary Dungeons & Dragons (D&D) | Christ Church Cathedral, 690 Burrard Street, Vancouver | shows",
  ],
  "vancouver-art-gallery": [
    "2027-01-03 | Gallery Tours | Vancouver Art Gallery · 2nd Floor, 750 Hornby Street, Vancouver | arts",
    "2027-01-06T12:15 | Lunchtime Look in Mandarin 午間藝賞 | 中文導覽 | Vancouver Art Gallery · 3rd Floor, 750 Hornby Street, Vancouver | arts",
  ],
  "pomo-arts": [
    "2027-01-10 → 2027-01-17 | ARTsBirthday | PoMoArts, 2425 St. Johns Street, Port Moody | arts",
    "2027-02-25 | Artistry Uncorked: An Evening of Fine Wine, Cheeses and Art with Sommelier Sean Nelson | PoMoArts, 2425 St. Johns Street, Port Moody | arts",
    "2026-12-04 | Sip N' Shop at Blackberry Winter Arts Market | PoMoArts, 2425 St. Johns Street, Port Moody | arts",
  ],
  "amazing-brentwood": [
    "2026-12-19 → 2026-12-24 | Holiday Movies | The Amazing Brentwood, 4567 Lougheed Highway, Burnaby",
    "2026-12-31 | NYE Games and Glam | The Amazing Brentwood, 4567 Lougheed Highway, Burnaby",
    "2026-12-13 | Shop & Scribe | The Amazing Brentwood, 4567 Lougheed Highway, Burnaby",
    "2026-12-11 → 2026-12-24 | Gift Wrap Benefitting Burnaby Hospital Foundation | The Amazing Brentwood, 4567 Lougheed Highway, Burnaby",
    "2026-11-14 → 2026-12-23 | Brentwood Bliss Holiday Market | The Amazing Brentwood, 4567 Lougheed Highway, Burnaby",
  ],
  "bc-ai": [
    "2027-01-08T16:00 → 2027-01-08T19:00 | AI Happy Hour at FriendsQuarters #9: Come Out of Hibernation | FriendsQuarters, 116 W Hastings St Unit 200, Vancouver",
    "2027-02-12T16:00 → 2027-02-12T19:00 | AI Happy Hour at FriendsQuarters #10: Leave the Small Talk to the Bots | FriendsQuarters, 116 W Hastings St Unit 200, Vancouver",
    "2027-03-12T16:00 → 2027-03-12T19:00 | AI Happy Hour at FriendsQuarters #11: Mind the Puddles | FriendsQuarters, 116 W Hastings St Unit 200, Vancouver",
  ],
};

describe("the sites read by a recipe", () => {
  // (the Park Theatre's list is the Rio's plugin again)
  it.each(SITE_LISTS.filter((s) => s.id !== "park-theatre").map((s) => [s.id, s] as const))("%s", async (id, source) => {
    const { events } = await source.parse(page(id), 0, at, {} as never);
    expect(events.map(line)).toEqual(READ[id]);
    // each has a page of its own to go to, and an id no other has
    for (const e of events) expect(e.url).toMatch(/^https?:\/\//);
    expect(new Set(events.map((e) => e.sourceEventId)).size).toBe(events.length);
  });

  it("ask for the two weeks where the site can", () => {
    const asked = (id: string, part = 0) => decodeURIComponent(requestOf(SITE_LISTS.find((s) => s.id === id)!, part, {} as never, at).url);
    expect(asked("surrey-library", 2)).toBe("https://www.surreylibraries.ca/events?field_date_value[min]=12/23/2026&field_date_value[max]=01/06/2027&page=2");
    expect(asked("coquitlam-library")).toContain('"date":"2026-12-23","days":14');
    expect(asked("rio-theatre")).toBe("https://riotheatre.ca/wp-json/barker/v1/listings?start_date=2026-12-23&end_date=2027-01-06");
    // New Westminster's calendar is a month a page: December's, then January's first midnight in Vancouver
    expect(asked("new-westminster", 1)).toBe(`https://www.newwestcity.ca/calendar-of-events?calendar_timestamp=${Date.UTC(2027, 0, 1, 7) / 1000}`);
    // the Fraser Valley library keeps each page of its list for hours: the run's day has them made in one go, with no gap
    // between two of them
    expect(asked("fraser-valley-library", 7)).toBe("https://www.fvrl.bc.ca/events?page=7&day=2026-12-23");
  });
});

describe("a recipe", () => {
  const recipe: Recipe = { each: "<li>", link: /href="([^"]+)"/, title: /<b>([\s\S]*?)<\/b>/, when: /<i>([^<]*)<\/i>/ };
  const read = (html: string, r: Partial<Recipe> = {}) => readList(html, { ...recipe, ...r }, { source: "x", url: "https://x.ca/events/", today: "2026-12-23", home: { name: "The Hall", city: "Vancouver" } });

  it("says when a page has nothing it knows any more: a rebuilt site isn't an empty day", () => {
    expect(() => read("<p>Welcome to our new site</p>")).toThrow("no event found on the page");
    expect(() => read('<li><a href="/a"><h2>One</h2></a><li><a href="/b"><h2>Two</h2></a><li><a href="/c"><h2>Three</h2></a>')).toThrow("none of the 3 events on the page has a name");
    expect(() => read('<li><a href="/a"><b>One</b></a><li><a href="/b"><b>Two</b></a><li><a href="/c"><b>Three</b></a>')).toThrow("none of the 3 events on the page has a day");
    // a page that says itself nothing's on is fine
    expect(read("<p>No upcoming events</p>", { nothing: /No upcoming events/ })).toEqual([]);
  });

  it("keeps a night of a series apart from the next, and one run of days as one event", () => {
    const events = read('<li><a href="/jam"><b>Jam</b></a><i>Dec 24, 8pm</i><li><a href="/jam"><b>Jam</b></a><i>Dec 31, 8pm</i><li><a href="/show?id=7"><b>Show</b></a><i>Dec 3 – Jan 4</i>');
    expect(events.map((e) => e.sourceEventId)).toEqual(["/jam@2026-12-24T20:00", "/jam@2026-12-31T20:00", "/show?id=7"]);
    expect(events[0].start).toBe("2026-12-24T20:00:00-07:00");
  });

  it("a year of days with its last month left out, the one that's on now; the day after a month's end isn't one", () => {
    expect(readWhen("Nov 27 - 26", "2026-12-24")).toEqual({ start: "2026-11-27", end: "2027-11-26", allDay: true });
    expect(readWhen("Nov 27 - 26", "2027-08-01")).toEqual({ start: "2026-11-27", end: "2027-11-26", allDay: true });
    expect(readWhen("Nov 27 - 29", "2026-11-20")).toEqual({ start: "2026-11-27", end: "2026-11-29", allDay: true });
    expect(readWhen("Dec 31 - 1", "2026-12-24")).toMatchObject({ start: "2026-12-31", end: null });
  });

  it("reads what it costs", () => {
    expect(priceOf("Tickets $26 Advance - $31 at the Door")).toEqual({ isFree: false, priceMin: 26, priceMax: 31 });
    expect(priceOf("$1,250.50")).toEqual({ isFree: false, priceMin: 1250.5, priceMax: 1250.5 });
    expect(priceOf("Free")).toEqual({ isFree: true, priceMin: 0, priceMax: 0 });
    expect(priceOf("By Donation")).toEqual({ isFree: null });
  });
});

describe("a shouted title", () => {
  it("is set as anyone else's, its own capitals kept", () => {
    const quiet = {
      "ELF: THE MUSICAL": "Elf: The Musical",
      "LOUISA MAY ALCOTT’S LITTLE WOMEN": "Louisa May Alcott’s Little Women",
      "NYE PARTY WITH DJ FLIPOUT": "NYE Party with DJ Flipout",
      "TLC: UP CLOSE AND PERSONAL": "TLC: Up Close and Personal",
      "UBC SCHOOL OF MUSIC": "UBC School of Music",
      "NEW YEAR'S EVE WITH SINÉAD O'CONNOR'S BAND": "New Year's Eve with Sinéad O'Connor's Band",
      "'90S NIGHT — ROCK/POP DANCE-OFF": "'90S Night — Rock/Pop Dance-Off",
    };
    for (const [loud, set] of Object.entries(quiet)) expect(calm(loud)).toBe(set);
    // one word may be a name written so, and a title with small letters in it is as its organizer meant it
    for (const same of ["BLOCKING", "KOOZA 2027", "THE SHiNiNG", "Rio Theatre NYE", "ABBA tribute"]) expect(calm(same)).toBe(same);
  });

  it("loses what's hung round it, and keeps what's part of it", () => {
    expect(shown("‼️ MAN UP’S BOXING DAY BLOWOUT ‼️️")).toBe("Man Up’s Boxing Day Blowout");
    expect(shown("Canada’s Drag Race Season 7    //EPISODE 6\\\\")).toBe("Canada’s Drag Race Season 7 · EPISODE 6");
    expect(shown("Sip & Strip // NYE Burlesque & Wine Tasting")).toBe("Sip & Strip · NYE Burlesque & Wine Tasting");
    expect(shown("🎨Parallel play - Quiet Art & Journalling🖋️")).toBe("Parallel play - Quiet Art & Journalling");
    for (const same of ["Xperience™ 3D Lab", "PixelJoy Media ©", "THE SHiNiNG", "Behemoth!", "2027", "《不言而喻》", "🎄"]) expect(shown(same)).toBe(same);
  });
});
