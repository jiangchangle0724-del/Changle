import { env } from "cloudflare:test";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import raw from "./fixtures/wordpress/north-shore-2026-12-01.json?raw";
import bridgeRaw from "./fixtures/wordpress/capbridge-2026-12-02.json?raw";
import operaRaw from "./fixtures/wordpress/vancouver-opera-2026-12-02.json?raw";
import { datesIn, eventOf, grounded, postsOf, READ_BATCH, READ_PER_STEP, readPosts, readingsOf, splitTitle, timeIn, wordsOf as plainWords, type Reading } from "../src/aiRead";
import { fetchStep } from "../src/run";
import { ensureSchema } from "../src/schema";
import { SOURCE_BY_ID } from "../src/sources";
import { windowOf } from "../src/time";

// Vancouver's North Shore Tourism's events as its WordPress API gave them on 1 December 2026
// (EventON's posts: the dates are only in the words, when they're anywhere)
const RUN = "2026-12-01";
const w = { runId: RUN, ...windowOf(RUN) };
const posts = postsOf(raw);
const post = (id: string) => posts.find((p) => p.id === id)!;
const wordsOf = (id: string) => `${post(id).title}\n${post(id).words}`;
const dated = posts.filter((p) => datesIn(`${p.title}\n${p.words}`).size > 0);

async function reset() {
  for (const t of ["events", "venues", "sources", "fetch_log", "review_queue", "runs", "submissions", "eventbrite_follows", "ai_reads"]) await env.DB.prepare(`DROP TABLE IF EXISTS ${t}`).run();
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS schema_migrations (name TEXT PRIMARY KEY, applied_at TEXT NOT NULL)").run();
  await env.DB.prepare("DELETE FROM schema_migrations").run();
  await ensureSchema(env.DB);
}
beforeEach(reset);
afterEach(() => vi.restoreAllMocks());

/** What the AI answers for each post, as it would (anything else: no date found). */
const ANSWERS: Record<string, Record<string, unknown>> = {
  // the words: "November 27 – December 21; ... December 24 – 11:00 to 20:00" (no address, no "free")
  "54839": { start: "2026-11-27T11:00", end: "2026-12-24T20:00", place: "The Shipyards", address: "125 Victory Ship Way", city: "North Vancouver", free: true },
  // "Date: Sat, Dec 5 2026, 6:30 – 8:15pm Date: Sun, Dec 6 2026, 11:30am – 1:15pm || 3 – 4:45pm || 6:30 – 8:15pm"
  "55604": { start: "2026-12-05T18:30", end: "2026-12-06T20:15", place: "Centennial Theatre", city: "North Vancouver", free: false },
  // "December 26th from 12PM–Late ... Tickets are just $3"
  "55572": { start: "2026-12-26T12:00", end: null, place: "Shipyards Brewing District", price_min: 3 },
};

/** A fake AI: answers each request from ANSWERS, and keeps what it was asked. */
function fakeAi(fail = false) {
  const asked: string[][] = [];
  const run = vi.fn(async (_model: string, input: { messages: { role: string; content: string }[] }) => {
    if (fail) throw new Error("capacity exceeded");
    const list = JSON.parse(input.messages[1].content.replace(/\n\/no_think$/, "")) as { id: string }[];
    asked.push(list.map((p) => p.id));
    return { response: JSON.stringify(list.map((p) => ({ id: p.id, start: null, end: null, ...ANSWERS[p.id] }))) };
  });
  return { ai: { run } as unknown as Ai, asked };
}

describe("reading a tourism board's posts with the AI (src/aiRead.ts)", () => {
  it("reads the posts as plain words, with their names decoded and their pictures", () => {
    expect(posts).toHaveLength(69);
    expect(post("55591").title).toBe("A Winter’s Dream : Kay Meek Arts Centre");
    expect(post("54839").words).toContain("December 24 – 11:00 to 20:00");
    expect(post("54839").image).toMatch(/^https:\/\/www\.vancouversnorthshore\.com\/.+\.png$/);
    expect(() => postsOf('{"code":"rest_no_route"}')).toThrow("not a list of WordPress posts");
  });

  it("finds the days the words name, and not an hour after a date", () => {
    const market = datesIn(wordsOf("54839"));
    for (const d of ["11-27", "12-21", "12-22", "12-23", "12-24"]) expect(market.has(d)).toBe(true);
    expect(market.has("12-11")).toBe(false);
    expect(market.has("12-1")).toBe(false);
    expect([...datesIn("Date: Sat, Dec 5 2026, 6:30 – 8:15pm")]).toEqual(["12-5"]);
    expect([...datesIn("on the 5th of December, and Jan. 3rd")].sort()).toEqual(["1-3", "12-5"]);
    expect([...datesIn("Dec 5-6, then 2026-12-12 and 12/19/2026")].sort()).toEqual(["12-12", "12-19", "12-5", "12-6"]);
    expect(datesIn("Join us for a magical performance! Mark your calendar.").size).toBe(0);
    // a post with no date in its words isn't sent to the AI at all
    expect(dated.length).toBeGreaterThan(20);
    expect(dated.length).toBeLessThan(posts.length);
  });

  it("finds the times the words give, the way people write them", () => {
    const market = wordsOf("54839");
    expect(timeIn(market, 11, 0)).toBe(true);
    expect(timeIn(market, 21, 0)).toBe(true);
    expect(timeIn(market, 20, 0)).toBe(true);
    expect(timeIn(market, 10, 0)).toBe(false);
    const show = "Sat, Dec 5 2026, 6:30 – 8:15pm || 3 – 4:45pm || 11:30am";
    expect(timeIn(show, 18, 30)).toBe(true);
    expect(timeIn(show, 20, 15)).toBe(true);
    expect(timeIn(show, 15, 0)).toBe(true);
    expect(timeIn(show, 11, 30)).toBe(true);
    expect(timeIn(show, 19, 0)).toBe(false);
    expect(timeIn("from 12PM–Late", 12, 0)).toBe(true);
    expect(timeIn("5 to 9:30 p.m.", 17, 0)).toBe(true);
  });

  it("keeps what the words say and nothing else", () => {
    const now = w.fromMs;
    const market: Reading = { start: "2026-11-27T11:00", end: "2026-12-24T20:00", place: "The Shipyards", address: "125 Victory Ship Way", city: "North Vancouver", free: true, priceMin: null };
    expect(grounded(market, wordsOf("54839"), now)).toEqual({ ...market, address: null, free: null });
    // a first day the words don't name: not listed
    expect(grounded({ ...market, start: "2026-12-09T11:00" }, wordsOf("54839"), now)).toBeNull();
    // a time they don't give: the day; then the end is a day too
    expect(grounded({ ...market, start: "2026-11-27T10:00" }, wordsOf("54839"), now)).toMatchObject({ start: "2026-11-27", end: "2026-12-24" });
    // an end they don't name: dropped
    expect(grounded({ ...market, end: "2026-12-31T20:00" }, wordsOf("54839"), now)?.end).toBeNull();
    // a day the words give without a year, put in the year ahead: the year it's on (opened four days ago)
    expect(grounded({ ...market, start: "2027-11-27T11:00", end: "2027-12-24T20:00" }, wordsOf("54839"), now)).toMatchObject({ start: "2026-11-27T11:00", end: "2026-12-24T20:00" });
    // a year ahead, when the words say so; more than a year: not listed
    expect(grounded({ ...market, start: "2027-11-27T11:00", end: null }, "Next year: November 27, 2027, 11:00", now)?.start).toBe("2027-11-27T11:00");
    expect(grounded({ ...market, start: "2028-03-03T11:00", end: null }, "March 3, 2028 at 11:00", now)).toBeNull();
    // a price only when the words give it
    const crawl: Reading = { start: "2026-12-26T12:00", end: null, place: null, address: null, city: null, free: null, priceMin: 3 };
    expect(grounded(crawl, wordsOf("55572"), now)).toEqual(crawl);
    expect(grounded({ ...crawl, priceMin: 25 }, wordsOf("55572"), now)?.priceMin).toBeNull();
  });

  it("splits a name from the place after its last colon", () => {
    expect(splitTitle("Shipyards Christmas Market: The Shipyards")).toEqual({ name: "Shipyards Christmas Market", place: "The Shipyards" });
    expect(splitTitle("Seymour Dance Presents: The Nutcracker : Centennial Theatre")).toEqual({ name: "Seymour Dance Presents: The Nutcracker", place: "Centennial Theatre" });
    expect(splitTitle("Holiday Lights")).toEqual({ name: "Holiday Lights", place: null });
    const zoo = "Zoo Lights 2026: The Magic Returns to Greater Vancouver Zoo!";
    expect(splitTitle(zoo)).toEqual({ name: zoo, place: null });
    const dance = "NWSS Dance: “Descendance” & “Into the Runway”";
    expect(splitTitle(dance)).toEqual({ name: dance, place: null });
    expect(splitTitle("Holiday Market: St. Paul's Hall")).toEqual({ name: "Holiday Market", place: "St. Paul's Hall" });
  });

  it("reads the AI's answer: a list, each post by its id; anything else is an error", () => {
    const got = readingsOf('Sure!\n[{"id": 54839, "start": "2026-11-27 11:00", "end": null, "free": true}, {"id": "1", "start": null}, {"start": "2026-12-01"}]');
    expect(got.get("54839")).toEqual({ start: "2026-11-27T11:00", end: null, place: null, address: null, city: null, free: true, priceMin: null });
    expect(got.get("1")).toBeNull();
    expect(got.size).toBe(2);
    expect(() => readingsOf("I can't help with that.")).toThrow("no list in the AI's answer");
  });

  it("asks about the dated posts only, 6 a request and 18 a step; the next part asks the rest, then nothing", async () => {
    const { ai, asked } = fakeAi();
    const first = await readPosts({ DB: env.DB, AI: ai }, "north-shore-tourism", raw, w, "North Vancouver");
    expect(asked.map((a) => a.length)).toEqual([READ_BATCH, READ_BATCH, READ_BATCH]);
    expect(asked.flat()).toHaveLength(READ_PER_STEP);
    expect(asked.flat().every((id) => dated.some((p) => p.id === id))).toBe(true);
    expect(first.more).toBe(true);
    expect(first.setAside).toBe(posts.length - dated.length + READ_PER_STEP - first.events.length);
    const second = await readPosts({ DB: env.DB, AI: ai }, "north-shore-tourism", raw, w, "North Vancouver");
    expect(asked.flat()).toHaveLength(dated.length);
    expect(new Set(asked.flat()).size).toBe(dated.length);
    expect(second.more).toBe(false);
    expect(second.events.map((e) => e.sourceEventId).sort()).toEqual(["54839", "55572", "55604"]);
    // read before: nothing asked
    const third = await readPosts({ DB: env.DB, AI: ai }, "north-shore-tourism", raw, w, "North Vancouver");
    expect(asked.flat()).toHaveLength(dated.length);
    expect(third.events).toEqual(second.events);
    expect(third).toMatchObject({ read: 0, setAside: 0, failed: 0, more: false });
  });

  it("asks again about a post that changed, and about one the AI didn't answer for", async () => {
    const { ai, asked } = fakeAi();
    const one = JSON.stringify([JSON.parse(raw).find((p: { id: number }) => p.id === 54839)]);
    await readPosts({ DB: env.DB, AI: ai }, "north-shore-tourism", one, w, "North Vancouver");
    const changed = one.replace(/"modified_gmt":"[^"]+"/, '"modified_gmt":"2026-12-01T09:00:00"');
    await readPosts({ DB: env.DB, AI: ai }, "north-shore-tourism", changed, w, "North Vancouver");
    expect(asked).toEqual([["54839"], ["54839"]]);
    const silent = { run: vi.fn(async () => ({ response: "[]" })) } as unknown as Ai;
    const nothing = JSON.stringify([JSON.parse(raw).find((p: { id: number }) => p.id === 55604)]);
    const r = await readPosts({ DB: env.DB, AI: silent }, "north-shore-tourism", nothing, w, "North Vancouver");
    expect(r).toMatchObject({ read: 0, failed: 1, events: [] });
    const rows = (await env.DB.prepare("SELECT item_id FROM ai_reads WHERE item_id = '55604'").all()).results;
    expect(rows).toEqual([]);
  });

  it("puts the Shipyards Christmas Market on the list at the Shipyards, from 27 November to 24 December", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async () => new Response(raw, { headers: { "content-type": "application/json" } }));
    const { ai } = fakeAi();
    const withAi = { ...env, AI: ai } as unknown as Env;
    const src = SOURCE_BY_ID["north-shore-tourism"];
    expect(src.request(0, {}, w)).toBe(
      "https://www.vancouversnorthshore.com/wp-json/wp/v2/ajde_events?per_page=100&orderby=modified&order=desc&modified_after=2026-04-05T07:00:00&_fields=id,link,modified_gmt,title,content,yoast_head_json.og_image",
    );
    const first = await fetchStep(withAi, { runId: RUN, source: "north-shore-tourism", part: 0 });
    expect(first.next).toBe(1);
    expect(first.log.note).toMatch(/^the AI read 18; not listed: \d+$/);
    const second = await fetchStep(withAi, { runId: RUN, source: "north-shore-tourism", part: 1 });
    expect(second.next).toBeNull();
    // in the two weeks: the market (on since 27 November) and the Nutcracker; Boxing Day is after
    expect(second.log).toMatchObject({ found: 3, inWindow: 2, error: null });
    const market = await env.DB.prepare(
      "SELECT e.title, e.start_at, e.end_at, e.all_day, e.url, e.is_free, v.name AS venue, v.area FROM events e JOIN venues v ON v.id = e.venue_id WHERE e.id = 'north-shore-tourism:54839'",
    ).first();
    expect(market).toEqual({
      title: "Shipyards Christmas Market",
      start_at: "2026-11-27T11:00:00-07:00",
      end_at: "2026-12-24T20:00:00-07:00",
      all_day: 0,
      url: "https://www.vancouversnorthshore.com/events/shipyards-christmas-market-the-shipyards/",
      is_free: null,
      venue: "The Shipyards",
      area: "north-shore",
    });
    expect((await env.DB.prepare("SELECT last_ok_run FROM sources WHERE id = 'north-shore-tourism'").first())?.last_ok_run).toBe(RUN);
  });

  it("an AI that doesn't answer fails the step, so the list keeps what was read before", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async () => new Response(raw, { headers: { "content-type": "application/json" } }));
    const { ai } = fakeAi(true);
    const r = await fetchStep({ ...env, AI: ai } as unknown as Env, { runId: RUN, source: "north-shore-tourism", part: 0 });
    expect(r.log.error).toBe("the AI didn't answer: capacity exceeded");
    expect((await env.DB.prepare("SELECT last_ok_run FROM sources WHERE id = 'north-shore-tourism'").first())?.last_ok_run).toBeNull();
    // the posts with no date in their words are noted all the same: not asked again
    const noted = (await env.DB.prepare("SELECT count(*) AS n FROM ai_reads WHERE why = 'no date in the words'").first())?.n;
    expect(noted).toBe(posts.length - dated.length);
  });
});

describe("more sites read by the AI (2 December 2026)", () => {
  // 07:00 in Vancouver on 3 December, the morning after they were added
  const NOW = Date.parse("2026-12-03T14:00:00Z");
  const bridge = postsOf(bridgeRaw);
  const lights = bridge.find((p) => p.title === "Canyon Lights")!;
  const HOME = { name: "Capilano Suspension Bridge Park", address: "3735 Capilano Road", city: "North Vancouver", postalCode: "V7R 4J1" };
  const none = { place: null, address: null, city: null, free: null, priceMin: null };

  it("leaves a post's styles and scripts out of its words (Vancouver Opera's posts start with their CSS)", () => {
    expect(plainWords('<style type="text/css">.hero{display:none}</style><p>Nov 21, 7pm</p><script>go()</script><!-- x -->')).toBe("Nov 21, 7pm");
    const opera = postsOf(operaRaw);
    expect(opera).toHaveLength(3);
    for (const p of opera) expect(p.words).not.toMatch(/display:none|vo-voices|\{/);
    expect(opera.every((p) => datesIn(`${p.title}\n${p.words}`).size > 0)).toBe(true);
  });

  it("an end only (\"On now until January 10, 2027\"): on from the day it's read to that day", () => {
    expect(lights.words).toMatch(/until January 10, 2027/);
    const answer = readingsOf('[{"id": "479", "start": null, "end": "2027-01-10", "place": "Capilano Suspension Bridge Park"}]').get("479")!;
    expect(answer).toMatchObject({ until: true, end: "2027-01-10" });
    // (the words don't say the park's name, so it's left out: the source puts the event there)
    expect(grounded(answer, lights.words, NOW)).toEqual({ start: "2026-12-03", end: "2027-01-10", ...none });
    // a day the words don't name, or one gone by, is no reading; nor is an end with no "until" before it
    expect(grounded({ ...answer, end: "2027-01-11" }, lights.words, NOW)).toBeNull();
    expect(grounded(answer, lights.words, Date.parse("2027-01-12T15:00:00Z"))).toBeNull();
    expect(grounded(answer, "Canyon Lights. January 10, 2027.", NOW)).toBeNull();
  });

  it("puts an attraction's event at the attraction when its words name no place", () => {
    const e = eventOf("capilano-bridge", lights, { start: "2026-12-03", end: "2027-01-10", ...none }, "North Vancouver", HOME);
    expect(e).toMatchObject({ title: "Canyon Lights", start: "2026-12-03", end: "2027-01-10", allDay: true, place: HOME });
    // one that names its place keeps it
    expect(eventOf("capilano-bridge", lights, { start: "2026-12-03", end: null, ...none, place: "Cliffwalk" }, "North Vancouver", HOME).place).toMatchObject({ name: "Cliffwalk", city: "North Vancouver" });
    // a room of the building is in it (Gateway Theatre's "Mainstage", 24 December 2026)
    const gateway = { name: "Gateway Theatre", address: "6500 Gilbert Road", city: "Richmond", postalCode: "V7C 3V4" };
    const at = (place: string) => eventOf("gateway-theatre", lights, { start: "2026-12-10", end: null, ...none, place }, "Richmond", gateway).place;
    expect(at("Mainstage")).toEqual({ ...gateway, name: "Gateway Theatre · Mainstage" });
    expect(at("Studio B")).toEqual({ ...gateway, name: "Gateway Theatre · Studio B" });
    expect(at("Minoru Chapel")).toEqual({ name: "Minoru Chapel", address: null, city: "Richmond" });
    // with its own number on the building's street too (the Convention Centre's, 26 December 2026), not one elsewhere
    const vcc = { name: "Vancouver Convention Centre", address: "1055 Canada Place", city: "Vancouver", postalCode: "V6C 0C3" };
    const there = (place: string, address: string) => eventOf("convention-centre", lights, { start: "2027-01-08", end: "2027-01-10", ...none, place, address }, "Vancouver", vcc).place;
    expect(there("East Building", "999 Canada Place")).toEqual({ ...vcc, name: "Vancouver Convention Centre · East Building", address: "999 Canada Place" });
    expect(there("East Building", "999 Canada Pl")).toEqual({ ...vcc, name: "Vancouver Convention Centre · East Building", address: "999 Canada Pl" });
    expect(there("Main Hall", "268 Keefer Street")).toEqual({ name: "Main Hall", address: "268 Keefer Street", city: "Vancouver" });
  });

  it("lists an event posted twice once (New Westminster's \"NWFM's Holiday Market\" and its copy)", async () => {
    const twice = JSON.stringify(
      ["9001", "9002"].map((id) => ({
        id: Number(id),
        link: `https://tourismnewwestminster.com/events/nwfms-holiday-market${id === "9002" ? "-2" : ""}/`,
        modified_gmt: "2026-11-30T12:00:00",
        title: { rendered: "NWFM&#8217;s Holiday Market" },
        content: { rendered: "<p>Saturday, December 5, 10am to 2pm on Belmont Street.</p>" },
      })),
    );
    ANSWERS["9001"] = ANSWERS["9002"] = { start: "2026-12-05T10:00", end: "2026-12-05T14:00", place: "Belmont Street" };
    const { ai } = fakeAi();
    const r = await readPosts({ DB: env.DB, AI: ai }, "new-west-tourism", twice, w, "New Westminster", NOW);
    expect(r.events.map((e) => [e.sourceEventId, e.title])).toEqual([["9001", "NWFM’s Holiday Market"]]);
  });
});
