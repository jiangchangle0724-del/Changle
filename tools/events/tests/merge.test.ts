// One event listed by two sources, published once (src/merge.ts), on what was published on
// 29 November 2026: six such pairs, and listings that only look alike (the libraries' storytimes
// and babytimes at the same hour, two games at one arena on one night).
import { describe, expect, it } from "vitest";
import alike from "./fixtures/published/2026-11-29-alike.json";
import { mergeDuplicates } from "../src/merge";
import { doorOf } from "../src/towns";
import { renderEventPage } from "../src/hub";
import { slugOf } from "../src/share";
import type { PublicEvent, Published } from "../src/types";

const events = alike.events as PublicEvent[];
const named = (list: PublicEvent[], title: string) => list.filter((e) => e.title === title);
const sourceOf = (id: string) => id.slice(0, id.indexOf(":"));

describe("one event listed by two sources", () => {
  const { events: out, merges } = mergeDuplicates(events);

  it("merges the six pairs of 29 November into the organizer's own listing, Ticketmaster's before Showpass's", () => {
    const byId = new Map(events.map((e) => [e.id, e]));
    expect(merges.map((m) => [byId.get(m.keep)!.title, sourceOf(m.keep), sourceOf(m.drop)]).sort()).toEqual(
      [
        ["Incite: Tales of Christmas", "vpl", "showpass"],
        ["Meet the Author: Mac Barnett", "rpl", "vpl"],
        ["Olivia Rodrigo: The Unraveled Tour", "ticketmaster", "showpass"],
        ["UBC Men's Hockey vs Trinity Western University", "ubc-thunderbirds", "ticketmaster"],
        ["UBC Women's Basketball at Trinity Western University", "ubc-thunderbirds", "showpass"],
        ["UBC Women's Hockey at Trinity Western University", "ubc-thunderbirds", "showpass"],
      ].sort(),
    );
    expect(out).toHaveLength(events.length - 6);
    // why, for the log: "TWU" is Trinity Western, "LEC" the Langley Events Centre
    expect(merges.find((m) => m.drop === "showpass:1550723")?.why).toBe('same place ("arenas langley events centre"), 0 min apart, name 5/5');
  });

  it("keeps the others' links, and takes from them what the one kept lacks", () => {
    const olivia = named(out, "Olivia Rodrigo: The Unraveled Tour")[0];
    expect(olivia.alsoOn).toEqual([{ source: "Showpass", url: "https://www.showpass.com/olivia-rodrigo-rogers-arena-dec01-affp3/" }]);
    expect(named(out, "Olivia Rodrigo - Rogers Arena")).toEqual([]);
    // the team's own listing has no price; the tickets on Showpass are $2
    const hockey = named(events, "UBC Women's Hockey at Trinity Western University")[0];
    expect([hockey.priceMin, hockey.isFree]).toEqual([null, null]);
    expect(named(out, "UBC Women's Hockey at Trinity Western University")[0]).toMatchObject({ priceMin: 2, isFree: false, alsoOn: [{ source: "Showpass" }] });
    // nothing else of the one kept changes
    const incite = named(out, "Incite: Tales of Christmas");
    expect(incite).toHaveLength(1);
    expect({ ...incite[0], alsoOn: undefined }).toEqual({ ...named(events, "Incite: Tales of Christmas").find((e) => e.id.startsWith("vpl:")), alsoOn: undefined });
  });

  it("leaves what only looks alike: storytimes at the same hour in two cities, the night's second game, a show elsewhere", () => {
    expect(named(out, "Babytime")).toHaveLength(3);
    expect(named(out, "Family Storytime")).toHaveLength(3);
    expect(named(out, "UBC Men's Basketball at Trinity Western University")).toHaveLength(1);
    expect(named(out, "Isaiah Jones and the Seekers of The Lost Christmas Treasure")).toHaveLength(1);
    expect(out.filter((e) => !e.alsoOn).every((e) => events.includes(e))).toBe(true);
  });

  it("one source's two listings of one event (same time, place, name) are published once; a doubleheader isn't merged", () => {
    const vpl = named(events, "Incite: Tales of Christmas").find((e) => e.id.startsWith("vpl:"))!;
    const twice = mergeDuplicates([vpl, { ...vpl, id: "vpl:another" }]);
    expect(twice.merges).toEqual([{ keep: vpl.id < "vpl:another" ? vpl.id : "vpl:another", drop: vpl.id < "vpl:another" ? "vpl:another" : vpl.id, why: expect.stringMatching(/^listed twice by vpl: same time, same place/) }]);
    expect(twice.events).toHaveLength(1);
    expect(twice.events[0].alsoOn).toBeUndefined();
    // the same name an hour later, at the same branch: a second session, not merged
    expect(mergeDuplicates([vpl, { ...vpl, id: "vpl:later", start: vpl.start.replace(/T(\d\d)/, (_, h) => `T${String(+h + 1).padStart(2, "0")}`) }]).merges).toEqual([]);
    // a second listing by the team at the doubleheader's hour: which one Showpass's is can't be told
    const women = named(events, "UBC Women's Basketball at Trinity Western University")[0];
    const showpass = named(events, "TWU vs. UBC (Men's and Women's Basketball)")[0];
    const both = mergeDuplicates([women, { ...women, id: "ubc-thunderbirds:men-same-hour", title: "UBC Men's Basketball at Trinity Western University" }, showpass]);
    expect(both.merges).toEqual([]);
    expect(both.events).toHaveLength(3);
  });

  it("the event's page says where else it's listed, with the links", () => {
    const pub: Published = { runId: "2026-11-29", generatedAt: "2026-11-29T13:40:00Z", from: "2026-11-29", to: "2026-12-12", count: out.length, events: out };
    const slug = slugOf(named(out, "Olivia Rodrigo: The Unraveled Tour")[0].id);
    const link = '<a href="https://www.showpass.com/olivia-rodrigo-rogers-arena-dec01-affp3/" target="_blank" rel="noopener noreferrer">Showpass</a>';
    const now = Date.parse("2026-11-29T16:00:00Z");
    expect(renderEventPage(pub, slug, "zh", now).html).toContain(`<p class="fine">来自 Ticketmaster，也在 ${link}。时间`);
    expect(renderEventPage(pub, slug, "en", now).html).toContain(`<p class="fine">From Ticketmaster, also on ${link}. Check the organiser`);
  });
});

describe("more listings of one event (2 December 2026)", () => {
  const base: PublicEvent = {
    id: "ubc:1", title: "UBC Opera presents Prodaná nevěsta (The Bartered Bride)", titleZh: null, summaryZh: null, summaryEn: null,
    start: "2026-12-03T19:30:00-07:00", end: "2026-12-03T22:00:00-07:00", allDay: false, timeTBD: false, status: "scheduled",
    venue: "Old Auditorium", address: "6344 Memorial Rd", area: "vancouver", areaCheck: false, category: "shows", tags: [], priceMin: null, isFree: null,
    lang: "en", url: "https://events.ubc.ca/event/1", imageUrl: null, sourceName: "UBC", featured: false, updatedAt: "2026-12-02T13:00:00Z",
  };

  it("UBC's calendar listing one opera twice, for two departments: published once", () => {
    const r = mergeDuplicates([base, { ...base, id: "ubc:2", title: "UBC Opera: Prodaná nevěsta (The Bartered Bride)", url: "https://events.ubc.ca/event/2", imageUrl: "https://events.ubc.ca/i.jpg" }]);
    expect(r.events).toHaveLength(1);
    // the fuller one kept (it has the picture), no "also on" itself
    expect(r.events[0]).toMatchObject({ id: "ubc:2", imageUrl: "https://events.ubc.ca/i.jpg" });
    expect(r.events[0].alsoOn).toBeUndefined();
  });

  it("a day the AI read off North Shore Tourism's words and Showpass's time for the same show: Showpass's kept", () => {
    const read: PublicEvent = { ...base, id: "north-shore-tourism:55001", title: "BCMFF World Tour", start: "2026-12-04", end: null, allDay: true, venue: "Centennial Theatre", address: null, area: "north-shore", category: null, sourceName: "Vancouver's North Shore Tourism", url: "https://www.vancouversnorthshore.com/events/bcmff/" };
    const sold: PublicEvent = { ...base, id: "showpass:9", title: "BCMFF World Tour", start: "2026-12-04T19:30:00-07:00", end: "2026-12-04T22:10:00-07:00", venue: "Centennial Theatre", address: "2300 Lonsdale Ave", area: "north-shore", priceMin: 25, sourceName: "Showpass", url: "https://www.showpass.com/bcmff-world-tour-2/" };
    const r = mergeDuplicates([read, sold]);
    expect(r.events).toHaveLength(1);
    expect(r.events[0]).toMatchObject({ id: "showpass:9", alsoOn: [{ source: "Vancouver's North Shore Tourism", url: read.url }] });
    expect(r.merges[0].why).toMatch(/a day read and a time/);
    // the same name somewhere else that day isn't the same show; nor is a day read from a ticket seller's own listing
    expect(mergeDuplicates([read, { ...sold, venue: "Kay Meek Arts Centre" }]).merges).toEqual([]);
    expect(mergeDuplicates([{ ...read, id: "showpass:8", sourceName: "Showpass" }, { ...sold, id: "ticketmaster:7", sourceName: "Ticketmaster" }]).merges).toEqual([]);
  });

  it("one street and number, whatever each calls the place: the Convention Centre's festival and Showpass's tickets for it (26 December 2026)", () => {
    const hall: PublicEvent = { ...base, id: "convention-centre:1295", title: "Vancouver Tattoo & Arts Festival", start: "2027-01-08", end: "2027-01-10", allDay: true, venue: "East Building", address: "999 Canada Place", area: "vancouver", category: "festivals", sourceName: "Vancouver Convention Centre", url: "https://vancouverconventioncentre.com/events/vancouver-tattoo-arts-festival/" };
    const sold: PublicEvent = { ...base, id: "showpass-season:1529329", title: "Vancouver Tattoo & Arts Festival 2027", start: "2027-01-08T17:00:00-07:00", end: "2027-01-10T19:00:00-07:00", venue: "999 Canada Place", address: "999 Canada Pl", area: "vancouver", priceMin: 30, sourceName: "Showpass", url: "https://www.showpass.com/vancouver-tattoo-arts-festival-2027/" };
    const r = mergeDuplicates([hall, sold]);
    // Showpass's hours and price kept, with the place by its name
    expect(r.events).toHaveLength(1);
    expect(r.events[0]).toMatchObject({ id: sold.id, start: sold.start, venue: "East Building", address: "999 Canada Pl", alsoOn: [{ source: "Vancouver Convention Centre", url: hall.url }] });
    // next door isn't there
    expect(mergeDuplicates([hall, { ...sold, venue: "1055 Canada Place", address: "1055 Canada Pl" }]).merges).toEqual([]);
  });

  it("a pier's parties of one night stay apart: two boats and a hall share its number and the night's words (31 December 2026)", () => {
    const nye = (id: string, title: string, hour: string, venue: string, address: string, category: PublicEvent["category"] = "nightlife"): PublicEvent => ({ ...base, id, title, start: `2026-12-31T${hour}:00-07:00`, end: null, venue, address, area: "vancouver", category, sourceName: id.split(":")[0] });
    const three = [
      nye("eventbrite:1", "New Year's Eve Dinner & Dance Boat Party Vancouver", "20:30", "M.V. Queen of Diamonds", "750 Pacific Boulevard", "festivals"),
      nye("showpass:1572107", "Vancouver New Year's Eve Boat Party Cruise 2027: On the Water", "20:30", "Burrard Queen", "760 Pacific Blvd"),
      nye("harbour:215612", "NAZAARA NEW YEAR'S EVE 2027", "21:00", "Harbour Event & Convention Centre", "760 Pacific Blvd"),
    ];
    expect(mergeDuplicates(three).merges).toEqual([]);
    // nor two parties of one night in one hall, by two sellers
    expect(mergeDuplicates([three[2], nye("ticketmaster:r", "New Year's Eve with Andrew Rayel", "21:00", "Harbour Event Centre", "760 Pacific Blvd")]).merges).toEqual([]);
    // the same party by two sellers is one
    expect(mergeDuplicates([three[2], nye("eventbrite:n", "Nazaara: New Year's Eve", "21:00", "Harbour Event Centre", "760 Pacific Blvd")]).events).toHaveLength(1);
    expect(mergeDuplicates([nye("fox:1", "New Year's Eve", "21:00", "Fox Cabaret", "2321 Main St"), nye("eventbrite:f", "New Year's Eve at the Fox Cabaret", "21:00", "The Fox Cabaret", "2321 Main Street")]).events).toHaveLength(1);
  });

  it("a tourism board's listing of the same hours, whatever it calls the event and its place (9 January 2027)", () => {
    const at: Record<string, [number, number]> = { "Lafarge Lake": [49.2868, -122.7915], "Town Centre Park Community Plaza (outdoor stage)": [49.2909, -122.7921], "City Centre Library": [49.2869, -122.7925], "Poirier Library": [49.2484, -122.8422] };
    const on = (source: string, title: string, from: string, to: string, venue: string, category: PublicEvent["category"] = "family"): PublicEvent => ({ ...base, id: `${source}:1`, title, start: `2027-01-09T${from}:00-07:00`, end: `2027-01-09T${to}:00-07:00`, venue, address: null, area: "tri-cities", category, sourceName: source, url: `https://${source}.example/1`, ...(at[venue] ? { lat: at[venue][0], lon: at[venue][1] } : {}) });
    const lights = mergeDuplicates([on("visit-coquitlam", "Light up the Lake – Lights at Lafarge", "17:00", "20:00", "Lafarge Lake"), on("coquitlam", "Park Spark: Light up the Lake!", "17:00", "20:00", "Town Centre Park Community Plaza (outdoor stage)", "outdoors")]);
    expect(lights.events.map((e) => [e.id, e.alsoOn?.[0].source])).toEqual([["coquitlam:1", "visit-coquitlam"]]);
    const circus = mergeDuplicates([on("evergreen", "Family Series: Luminarium", "15:00", "16:00", "Evergreen Cultural Centre"), on("visit-coquitlam", "Luminarium: Presented by Cause & Effect Circus – Evergreen Arts", "15:00", "16:00", "Evergreen Arts")]);
    expect(circus.events.map((e) => e.id)).toEqual(["evergreen:1"]);
    // the organizer's own page is the one shown, whatever picture the board has (its words still fill in what's missing)
    const pictured = mergeDuplicates([{ ...on("visit-coquitlam", "Light up the Lake – Lights at Lafarge", "17:00", "20:00", "Lafarge Lake"), imageUrl: "https://visit-coquitlam.example/lake.jpg", titleZh: "拉法叶湖灯光秀", isFree: true }, on("coquitlam", "Park Spark: Light up the Lake!", "17:00", "20:00", "Town Centre Park Community Plaza (outdoor stage)", "outdoors")]);
    expect(pictured.events.map((e) => [e.id, e.imageUrl, e.titleZh, e.isFree])).toEqual([["coquitlam:1", "https://visit-coquitlam.example/lake.jpg", "拉法叶湖灯光秀", true]]);
    // other hours; one word in common a walk apart; two branches with one story time; a place not on the map; two of the
    // organizers' own
    const plaza = "Town Centre Park Community Plaza (outdoor stage)";
    for (const [a, b] of [
      [on("visit-coquitlam", "Light up the Lake – Lights at Lafarge", "17:00", "21:00", "Lafarge Lake"), on("coquitlam", "Park Spark: Light up the Lake!", "17:00", "20:00", plaza)],
      [on("visit-coquitlam", "Kin Club Tree Chipping", "09:00", "16:00", "Lafarge Lake"), on("coquitlam", "Holiday Tree Lighting", "09:00", "16:00", plaza)],
      [on("visit-coquitlam", "Family Storytime", "10:30", "11:00", "City Centre Library"), on("coquitlam-library", "Family Storytime", "10:30", "11:00", "Poirier Library")],
      [on("visit-coquitlam", "Light up the Lake", "17:00", "20:00", "Lafarge Lake"), on("coquitlam", "Park Spark: Light up the Lake!", "17:00", "20:00", "Town Centre Park")],
      [on("evergreen", "Light up the Lake", "17:00", "20:00", "Lafarge Lake"), on("coquitlam", "Park Spark: Light up the Lake!", "17:00", "20:00", plaza)],
    ]) expect(mergeDuplicates([a, b]).merges).toEqual([]);
  });

  it("reads a street and its number the ways sellers write them", () => {
    for (const same of ["254 E Hastings St", "254 E. Hastings Street", "254 East Hastings Street, Vancouver, BC"]) expect(doorOf(same)).toBe("254 e hastings");
    expect(doorOf("200-116 W Hastings St")).toBe("116 w hastings");
    expect(doorOf("#130 - 22470 Dewdney Trunk Road")).toBe("22470 dewdney");
    expect(doorOf("7888 200 Street")).toBe("7888 200");
    for (const none of ["Granville Island", "West Gym, Burnaby, BC", "Unit 12", "", null]) expect(doorOf(none)).toBeNull();
  });

  it("a day a list gives that the others show as two shows that day: the day's listing left out, both shows kept, each with its link", () => {
    // the Civic Theatres' "Chelsea Handler" on 6 December 2026, and Ticketmaster's shows at 7 and 9:30
    const day: PublicEvent = { ...base, id: "civic-theatres:chelsea-handler-dec-6-2026", title: "Chelsea Handler: The High and Mighty Tour", start: "2026-12-06", end: null, allDay: true, timeTBD: true, venue: "Queen Elizabeth Theatre", address: "630 Hamilton St", sourceName: "Vancouver Civic Theatres", url: "https://vancouvercivictheatres.com/events/chelsea-handler-dec-6-2026/", imageUrl: "https://vancouvercivictheatres.com/media/chelsea.jpg" };
    const seven: PublicEvent = { ...base, id: "ticketmaster:1", title: "CHELSEA HANDLER: THE HIGH AND MIGHTY TOUR", start: "2026-12-06T19:00:00-07:00", end: null, venue: "Queen Elizabeth Theatre", sourceName: "Ticketmaster", url: "https://www.ticketmaster.ca/event/1" };
    const late: PublicEvent = { ...seven, id: "ticketmaster:2", start: "2026-12-06T21:30:00-07:00", url: "https://www.ticketmaster.ca/event/2" };
    const r = mergeDuplicates([day, seven, late]);
    expect(r.events.map((e) => e.id)).toEqual(["ticketmaster:1", "ticketmaster:2"]);
    for (const e of r.events) expect(e).toMatchObject({ alsoOn: [{ source: "Vancouver Civic Theatres", url: day.url }], imageUrl: day.imageUrl });
    expect(r.merges).toEqual([{ keep: "ticketmaster:1", drop: day.id, why: "a day listed, and 2 shows that day: the day's listing left out" }]);
    // one show that day: the day's listing merged into it, as before
    expect(mergeDuplicates([day, seven]).events.map((e) => e.id)).toEqual(["ticketmaster:1"]);
  });
});

describe("what's listed without a place, and a tourism board's runs (24 December 2026)", () => {
  const base = events[0];
  const of = (id: string, title: string, start: string, end: string | null, venue: string | null, more: Partial<PublicEvent> = {}): PublicEvent => ({ ...base, id, title, start, end, allDay: start.length === 10, venue, address: null, area: "tri-cities", category: "shows", sourceName: sourceOf(id), url: `https://example.com/${id}`, imageUrl: null, lat: undefined, lon: undefined, ...more });
  const massey = of("massey-theatre:1", "Jack and the Beanstalk", "2026-12-31", "2027-01-03", "Anvil Centre Theatre");
  const board = of("new-west-tourism:1", "Jack and the Beanstalk", "2026-12-18", "2027-01-03", "New Westminster", { imageUrl: "https://example.com/jack.jpg" });
  const panto = of("new-west-tourism:2", "Jack and the Beanstalk (Panto)", "2027-01-02T14:00:00-07:00", "2027-01-03T14:00:00-07:00", "New Westminster");

  it("leaves out the board's run of what the theatre lists itself, its link and picture kept", () => {
    const r = mergeDuplicates([board, massey, panto]);
    expect(r.events).toEqual([{ ...massey, imageUrl: board.imageUrl, alsoOn: [{ source: "new-west-tourism", url: board.url }, { source: "new-west-tourism", url: panto.url }] }]);
    expect(r.merges.map((m) => m.drop)).toEqual([board.id, panto.id]);
  });

  it("keeps it when the names, the towns or the days aren't the same, and when nobody else lists it", () => {
    const alone = (e: PublicEvent) => expect(mergeDuplicates([board, e]).merges).toEqual([]);
    alone({ ...massey, title: "Jack and the Giant" });
    alone({ ...massey, title: "Jack and the Beanstalk Storytime" });
    alone({ ...massey, area: "surrey" });
    alone({ ...massey, start: "2027-01-05", end: "2027-01-06" });
    alone({ ...massey, id: "langley-tourism:1" });
    expect(mergeDuplicates([board, panto]).events).toHaveLength(2);
  });

  it("a run the board names by its place, and Showpass by its sponsor", () => {
    const noel = of("discover-surrey:1", "Noel Holiday Light Festival & Bright Nights", "2026-11-26", "2026-12-28", null, { area: "surrey" });
    const sold = of("showpass-season:1", "Noel Surrey with the Magic of Bright Nights", "2026-12-26T15:00:00-07:00", "2026-12-29T20:30:00-07:00", "Noël Holiday Light Festival", { area: "surrey", allDay: false });
    expect(mergeDuplicates([noel, sold]).events.map((e) => e.id)).toEqual([sold.id]);
    // one evening there isn't the festival
    expect(mergeDuplicates([noel, { ...sold, title: "Bright Nights Noel Choir", end: "2026-12-26T20:30:00-07:00" }]).events).toHaveLength(2);
  });

  it("the swim the West End lists with no place and Showpass at English Bay: one, where it is", () => {
    const at = { start: "2027-01-01T11:30:00-07:00", end: "2027-01-01T16:00:00-07:00", area: "vancouver" as const, allDay: false };
    const west = of("west-end:1", "Polar Bear Swim", at.start, at.end, "West End", at);
    const swim = of("showpass:1", "Vancouver Polar Bear Swim 2027", at.start, at.end, "English Bay Beach", { ...at, address: "Beach Avenue", lat: 49.2869, lon: -123.1432 });
    const r = mergeDuplicates([west, swim]);
    expect(r.events).toHaveLength(1);
    expect(r.events[0]).toMatchObject({ id: west.id, venue: "English Bay Beach", address: "Beach Avenue", lat: 49.2869, alsoOn: [{ source: "showpass", url: swim.url }] });
    // two groups' evenings in the same town at the same hour stay two
    const group = (id: string, title: string) => of(`meetup:${id}`, title, at.start, at.end, "Vancouver", at);
    expect(mergeDuplicates([group("1", "Friday Board Games"), { ...group("2", "Friday Board Games Downtown"), id: "luma-vancouver:2" }]).events).toHaveLength(1);
    expect(mergeDuplicates([group("1", "Friday Social"), { ...group("2", "Friday Hike"), id: "luma-vancouver:2" }]).events).toHaveLength(2);
  });

  it("a brewery's night typed twice, once in the plural, is one", () => {
    const night = (id: string, title: string) => of(id, title, "2026-12-28T18:30:00-07:00", null, "Sidekick Brewing", { allDay: false });
    expect(mergeDuplicates([night("ale-trail:1", "Trivia Night at Sidekick Brewing"), night("ale-trail:2", "Trivia Nights at Sidekick Brewing")]).events).toHaveLength(1);
  });
});

describe("a concert or a club night the venue names one way and a ticket seller another", () => {
  const night = (id: string, title: string, start: string, venue = "Fortune Sound Club", category: PublicEvent["category"] = "nightlife"): PublicEvent => ({
    id, title, titleZh: null, summaryZh: null, summaryEn: null, start, end: null, allDay: false, timeTBD: false, status: "scheduled",
    venue, address: "147 E Pender St", area: "vancouver", areaCheck: false, category, tags: [], priceMin: null, isFree: null, lang: "en",
    url: `https://example.com/${id}`, imageUrl: null, sourceName: id.startsWith("fortune") ? "Fortune Sound Club" : "Ticketmaster", featured: false, updatedAt: "2026-12-04T14:21:00Z",
  });

  it("one place, both music, within 90 minutes, a word of the name in common: one, the venue's kept (Fortune's and Ticketmaster's, 4 December 2026)", () => {
    const crush = mergeDuplicates([night("fortune:crush3d", "PROPAGATE PRES. CRUSH3d", "2026-12-12T22:00:00-07:00"), night("ticketmaster:c", "Crush3d (Free RSVP)", "2026-12-12T21:00:00-07:00")]);
    expect(crush.events.map((e) => e.id)).toEqual(["fortune:crush3d"]);
    expect(crush.merges[0].why).toBe('same place ("fortune"), 60 min apart, both music, name sharing "crush3d"');
    const why = mergeDuplicates([night("fortune:why", "WHY?", "2026-12-05T19:00:00-07:00", undefined, "concerts"), night("ticketmaster:w", "WHY? with Kitty Ray", "2026-12-05T20:00:00-07:00"), night("fortune:after", "Propagate Pres. AFTERLIFE AFTERPARTY: FROST CHILDREN", "2026-12-05T23:00:00-07:00")]);
    expect(why.events.map((e) => e.id)).toEqual(["fortune:why", "fortune:after"]);
  });

  it("not: only the kind of night in common, another place, two hours apart, or not music", () => {
    expect(mergeDuplicates([night("fortune:a", "Christmas Social", "2026-12-18T21:00:00-07:00"), night("ticketmaster:b", "Christmas Rave: Bass Edition", "2026-12-18T22:00:00-07:00")]).merges).toEqual([]);
    expect(mergeDuplicates([night("fortune:a", "CRUSH3d", "2026-12-12T22:00:00-07:00"), { ...night("ticketmaster:b", "Crush3d", "2026-12-12T22:00:00-07:00", "The Pearl"), address: "881 Granville Street" }]).merges).toEqual([]);
    expect(mergeDuplicates([night("fortune:a", "SNAK THE RIPPER", "2026-12-11T19:00:00-07:00", undefined, "concerts"), night("ticketmaster:b", "Snak the Ripper Afterparty", "2026-12-11T22:00:00-07:00")]).merges).toEqual([]);
    expect(mergeDuplicates([night("vpl:a", "Knitting Circle", "2026-12-11T14:00:00-07:00", "Central Library", "social"), night("bpl:b", "Knitting for Beginners", "2026-12-11T14:30:00-07:00", "Central Library", "arts")]).merges).toEqual([]);
  });

  it("a seller's second listing of a night already joined to the venue's stays apart, and doesn't undo the first", () => {
    const r = mergeDuplicates([
      night("fortune:2000", "2000: Y2K HITS AND FITS AT HAPPY ENDING FRIDAYS", "2026-12-11T22:00:00-07:00"),
      night("ticketmaster:a", "2000: Y2K Hits and Fits at Happy Ending Fridays", "2026-12-11T22:00:00-07:00"),
      night("ticketmaster:b", "2000s: Y2K Party", "2026-12-11T22:00:00-07:00"),
    ]);
    expect(r.events.map((e) => e.id)).toEqual(["fortune:2000", "ticketmaster:b"]);
  });
});
