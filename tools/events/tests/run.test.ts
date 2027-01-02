// A whole morning run inside the Workers runtime (local D1 and KV), the sources answering with
// what they said on 2026-10-31 and 2026-11-01 (tests/fixtures). No network.
import { env } from "cloudflare:workers";
import luma from "./fixtures/luma/vancouver-2026-10-31.ics?raw";
import vpl from "./fixtures/bibliocommons/vpl-2026-10-31.xml?raw";
import rpl from "./fixtures/bibliocommons/rpl-2026-11-01.xml?raw";
import ubc from "./fixtures/ical/ubc-2026-10-31.ics?raw";
import { NOTHING_ON } from "./fakes";
import bpl from "./fixtures/bpl/events-2026-11-01.json?raw";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useArrival } from "../src/arrival";
import { keepHandoff } from "../src/handoff";
import { lastStatus } from "../src/lastStatus";
import { feedParts } from "../src/parsers/bibliocommons";
import { LIVE_KEY, publish } from "../src/publish";
import { fetchStep, morningTurn, runDay as trigger, type RunOptions, type StepRunner } from "../src/run";
import { MEETUP_GROUPS } from "../src/follows";
import { SITE_LISTS } from "../src/lists";
import { SOURCES } from "../src/sources";
import { vanParts } from "../src/time";
import worker from "../src/worker";
import type { Published } from "../src/types";

/** The fake morning's steps, in order: one a source, more of the ones with more to read (Meetup's groups are read five a step). */
const PARTS: Record<string, number> = { ubc: 2, langara: 2, meetup: Math.ceil(MEETUP_GROUPS.length / 5) };
const MORNING = SOURCES.flatMap((s) => Array.from({ length: PARTS[s.id] ?? 1 }, (_, part) => `${s.id}:${part}`));

const steps: StepRunner = { fetchSource: (a) => fetchStep(env, a), publish: (a) => publish(env, a.runId, a.note ?? null) };
/**
 * One trigger of a morning's run; unless a test says how many steps it takes, enough for the whole
 * fake morning (a real trigger takes up to 30, src/run.ts MAX_STEPS).
 */
const runDay = (s: StepRunner, db: D1Database, runId: string, opts: RunOptions = {}) => trigger(s, db, runId, { maxSteps: 200, ...opts });

/** Vancouver's feed as the GitHub job hands it over, had it 25 events a part: 25, and the 15 after them. */
const vplParts = feedParts(vpl, Date.parse("2026-12-01T00:00:00Z"), 25);
/** Its first 25 events alone: what the library has once it takes the others off its list. */
const vplLess = feedParts(vplParts[0], Date.parse("2026-12-01T00:00:00Z"))[0];

/**
 * The sources, as they answered: Luma's feed; the libraries' feeds; UBC's first two days, then nothing.
 * `librariesRefuse`: BiblioCommons answers the Worker 403, as since 2 November.
 */
const SFU_EMPTY = JSON.stringify({ meta: { page: 1, total_pages: 0, total_results: 0 }, data: [] });
const SHOWPASS_EMPTY = JSON.stringify({ count: 0, next: null, previous: null, results: [] });

function sources(opts: { lumaDown?: boolean; librariesRefuse?: boolean } = {}) {
  const calls: string[] = [];
  vi.spyOn(globalThis, "fetch").mockImplementation(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input instanceof Request ? input.url : input);
    calls.push(url);
    if (url.includes("events.ubc.ca")) {
      const first = url.endsWith("tribe-bar-date=2026-10-31");
      return new Response(first ? ubc : "BEGIN:VCALENDAR\r\nVERSION:2.0\r\nEND:VCALENDAR\r\n", { headers: { "content-type": "text/calendar" } });
    }
    if (url.includes("bpl.bc.ca")) return new Response(bpl, { headers: { "content-type": "application/json" } });
    // SFU's calendar, nothing in these days (its own tests read real pages: tests/sources.test.ts)
    if (url.includes("events.sfu.ca")) return new Response(SFU_EMPTY, { headers: { "content-type": "application/json" } });
    // Showpass, nothing either (its own tests read real pages: tests/parsers/showpass.test.ts)
    if (url.includes("www.showpass.com")) return new Response(SHOWPASS_EMPTY, { headers: { "content-type": "application/json" } });
    for (const [host, empty] of NOTHING_ON) if (host.test(url)) return new Response(empty);
    if (url.includes("lu.ma")) {
      if (opts.lumaDown) return new Response("busy", { status: 503 });
      // asked again with the tag it gave: "not changed", as Luma's own server answers
      if (new Headers(init?.headers).get("if-none-match") === '"luma-1"') return new Response(null, { status: 304, headers: { etag: '"luma-1"' } });
      return new Response(luma, { headers: { "content-type": "text/calendar", etag: '"luma-1"' } });
    }
    const feed = url === "https://vpl.bibliocommons.com/events/rss/all" ? vpl : url === "https://yourlibrary.bibliocommons.com/events/rss/all" ? rpl : null;
    if (feed) return opts.librariesRefuse ? new Response("Forbidden", { status: 403 }) : new Response(feed, { headers: { "content-type": "application/rss+xml;charset=UTF-8" } });
    return new Response("not found", { status: 404 });
  });
  return calls;
}

const api = async (path: string) => {
  lastStatus.at = 0;
  const res = await worker.fetch(new Request(`https://changle.ca${path}`) as Request<unknown, IncomingRequestCfProperties>, env);
  return { status: res.status, body: (await res.json()) as Record<string, unknown> };
};

const logOf = async (runId: string) =>
  (await env.DB.prepare("SELECT source, part, via, http_status, found, in_window, added, error, note FROM fetch_log WHERE run_id = ?1 ORDER BY id").bind(runId).all()).results;

/** (Each test starts from an empty database and cache.) */
async function reset() {
  await env.CACHE.delete(LIVE_KEY);
  for (const { name } of (await env.CACHE.list({ prefix: "handoff:" })).keys) await env.CACHE.delete(name);
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS schema_migrations (name TEXT PRIMARY KEY, applied_at TEXT NOT NULL)").run();
  for (const t of ["events", "venues", "sources", "fetch_log", "review_queue", "runs", "eventbrite_follows"]) await env.DB.prepare(`DROP TABLE IF EXISTS ${t}`).run();
  await env.DB.prepare("DELETE FROM schema_migrations").run();
}
beforeEach(reset);
afterEach(() => vi.restoreAllMocks());

describe("a morning run", () => {
  it("fetches every source part by part, keeps the raw answers, stores and publishes the next 14 days", async () => {
    const calls = sources();
    const r = await runDay(steps, env.DB, "2026-10-31");
    // (the sites read by a recipe answer 404 here: their own test is tests/lists.test.ts; the posts the
    // AI reads are none; Eventbrite and Ticketmaster are skipped: no key)
    expect(r).toEqual({ steps: MORNING.length, done: true, published: true });
    expect(calls.some((u) => u.includes("ticketmaster"))).toBe(false);
    const log = await logOf("2026-10-31");
    // (nothing was handed over for the libraries, and they answer: they're fetched as they always were)
    const direct = { via: "fetch", note: "nothing handed over for this page today: fetched directly" };
    const empty = (source: string) => ({ source, part: 0, via: "fetch", http_status: 200, found: 0, error: null });
    expect(log).toMatchObject([
      { source: "luma-vancouver", part: 0, via: "fetch", http_status: 200, found: 15, error: null, note: null },
      { source: "vpl", part: 0, ...direct, http_status: 200, found: 40, in_window: 40, added: 40, error: null },
      { source: "rpl", part: 0, ...direct, http_status: 200, found: 25, in_window: 25, added: 25, error: null },
      // Burnaby: 113 programs still to come, 27 of them in the window
      { source: "bpl", part: 0, http_status: 200, found: 113, in_window: 27, added: 27, error: null },
      // UBC: 30 in its answer, 6 anyone can walk into (all 6 overlap the window), then an empty answer
      { source: "ubc", part: 0, http_status: 200, found: 6, in_window: 6, added: 6, error: null },
      { source: "ubc", part: 1, http_status: 200, found: 0, error: null },
      { source: "sfu", part: 0, http_status: 200, found: 0, error: null },
      { source: "ubc-thunderbirds", part: 0, http_status: 200, found: 0, error: null },
      { source: "sfu-red-leafs", part: 0, http_status: 200, found: 0, error: null },
      { source: "capu", part: 0, http_status: 200, found: 0, error: null },
      { source: "langara", part: 0, http_status: 200, found: 0, error: null },
      { source: "langara", part: 1, http_status: 200, found: 0, error: null },
      { source: "douglas", part: 0, http_status: 200, found: 0, error: null },
      { source: "vcc", part: 0, found: 0, error: null, note: "nothing coming up" },
      ...Array.from({ length: PARTS.meetup }, (_, part) => ({ source: "meetup", part, via: "fetch", http_status: 200, found: 0, error: null })),
      ...["roundhouse", "dance-centre", "evergreen", "lonsdale-quay", "visit-coquitlam", "west-end", "coquitlam", "mosaic", "issofbc", "success", "harbour", "pne", "fortune", "celebrities", "civic-theatres", "viff"].map(empty),
      ...SITE_LISTS.map((s) => ({ source: s.id, part: 0, via: "fetch", http_status: 404, error: expect.stringContaining("HTTP 404: not found") })),
      ...["north-shore-tourism", "new-west-tourism", "langley-tourism", "richmond-tourism", "capilano-bridge", "convention-centre", "chinese-canadian-museum", "push-festival", "gateway-theatre", "music-on-main", "vancouver-opera"].map(empty),
      { source: "showpass", part: 0, http_status: 200, found: 0, error: null },
      { source: "showpass-season", part: 0, http_status: 200, found: 0, error: null },
      { source: "eventbrite", error: "skipped: EVENTBRITE_TOKEN is not set" },
      { source: "ticketmaster", error: "skipped: TICKETMASTER_KEY is not set" },
      { source: "publish", error: null },
    ]);
    // Luma's events in the window, 31 October to 13 November
    expect((log[0] as { in_window: number }).in_window).toBe(5);
    expect(await env.CACHE.get("raw:2026-10-31:luma-vancouver:0")).toContain("BEGIN:VCALENDAR");
    const pub = (await env.CACHE.get<Published>(LIVE_KEY, "json"))!;
    // (two of Burnaby's library's are online only: not somewhere to go)
    expect(pub.count).toBe(101);
    expect(pub.from).toBe("2026-10-31");
    expect(pub.to).toBe("2026-11-13");
    const bios = pub.events.find((e) => e.title.startsWith("BIOS SPHERE"))!;
    expect(bios).toMatchObject({ venue: "Science World", area: "vancouver", areaCheck: false, sourceName: "Luma", url: "https://luma.com/biossphere" });
    const hunt = pub.events.find((e) => e.title === "Cambie Scavenger Hunt")!;
    expect(hunt).toMatchObject({ start: "2026-10-28", end: "2026-11-03", allDay: true, area: "richmond", sourceName: "Richmond Public Library" });
  });

  it("run again: nothing new, nothing changed, but for the day that comes into the two weeks", async () => {
    sources();
    await runDay(steps, env.DB, "2026-10-31");
    const luma = async () => (await env.CACHE.get<Published>(LIVE_KEY, "json"))!.events.filter((e) => e.sourceName === "Luma").map((e) => `${e.start.slice(0, 10)} ${e.title}`);
    expect((await luma()).at(-1)).toBe("2026-11-12 Defence in 2027: From Commitment to Capability");
    sources();
    await runDay(steps, env.DB, "2026-11-01");
    const log = (await env.DB.prepare("SELECT source, part, added, updated FROM fetch_log WHERE run_id = '2026-11-01' AND source = 'vpl' AND part = 0").first())!;
    expect(log).toMatchObject({ added: 0, updated: 0 });
    // Luma's calendar is the same as yesterday, and says so to whoever asks: it's read all the same, and
    // 14 November's two are in (a page that hadn't changed gave nothing new until 25 December 2026)
    expect(await env.DB.prepare("SELECT http_status, found, added FROM fetch_log WHERE run_id = '2026-11-01' AND source = 'luma-vancouver'").first()).toEqual({ http_status: 200, found: 15, added: 2 });
    expect((await luma()).slice(-2)).toEqual(["2026-11-14 Ladies Cafe Chat", "2026-11-14 Vol. 004: One Day Choir x Vancouver"]);
    // every source read to the end has its number for the health check, each day
    const counts = (await api("/go/api/status")).body.counts as { run: string; source: string; found: number }[];
    for (const source of ["luma-vancouver", "vpl"]) expect(counts.filter((c) => c.source === source).map((c) => c.run).sort()).toEqual(["2026-10-31", "2026-11-01"]);
  });

  it("takes turns at 06:xx and 07:xx in Vancouver; from 07:40 (14:40 UTC) on, they publish what it has", () => {
    const turn = (utc: string) => morningTurn(Date.parse(`2026-12-02T${utc}:00Z`));
    expect(turn("12:40")).toEqual({ runs: false, last: false }); // 05:40
    expect(turn("13:00")).toEqual({ runs: true, last: false }); // 06:00
    expect(turn("13:40")).toEqual({ runs: true, last: false }); // 06:40: no longer the last (2 December)
    expect(turn("14:00")).toEqual({ runs: true, last: false }); // 07:00
    expect(turn("14:35")).toEqual({ runs: true, last: false }); // 07:35
    expect(turn("14:40")).toEqual({ runs: true, last: true }); // 07:40
    expect(turn("14:55")).toEqual({ runs: true, last: true }); // 07:55: nothing left to do, once published
    expect(turn("15:00")).toEqual({ runs: false, last: false }); // 08:00
  });

  it("goes on over several triggers where the last stopped, publishes once when done, then rests", async () => {
    sources();
    const morning = (o: { final?: boolean } = {}) => runDay(steps, env.DB, "2026-10-31", { maxSteps: 2, ...o });
    expect(await morning()).toEqual({ steps: 2, done: false, published: false });
    expect(await env.CACHE.get(LIVE_KEY)).toBeNull();
    // two a trigger until the last one or two are left; that trigger publishes
    const triggers = Math.ceil(MORNING.length / 2);
    for (let i = 0; i < triggers - 2; i++) expect(await morning()).toEqual({ steps: 2, done: false, published: false });
    expect(await morning()).toEqual({ steps: MORNING.length - 2 * (triggers - 1), done: true, published: true });
    expect(await morning({ final: true })).toEqual({ steps: 0, done: true, published: false });
    // each step once, in order, then one publish
    const log = await logOf("2026-10-31");
    expect(log.map((l) => `${l.source}:${l.part}`)).toEqual([...MORNING, "publish:0"]);
    const run = (await env.DB.prepare("SELECT next_source, steps, triggers, published_at FROM runs WHERE run_id = '2026-10-31'").first())!;
    expect(run).toMatchObject({ next_source: null, steps: MORNING.length, triggers: triggers + 1 }); // (and the one with nothing left to do)
    expect(run.published_at).toBeTruthy();
    expect((await env.CACHE.get<Published>(LIVE_KEY, "json"))!.count).toBe(101);
  });

  it("the morning's last trigger publishes what it has; the sources not reached keep yesterday's", async () => {
    sources();
    await runDay(steps, env.DB, "2026-10-31");
    sources();
    const r = await runDay(steps, env.DB, "2026-11-01", { maxSteps: 2, final: true });
    expect(r).toEqual({ steps: 2, done: false, published: true });
    const pub = (await env.CACHE.get<Published>(LIVE_KEY, "json"))!;
    expect(pub.runId).toBe("2026-11-01");
    // Richmond wasn't reached today: its events from yesterday stay up
    expect(pub.events.some((e) => e.title === "Cambie Scavenger Hunt")).toBe(true);
    const status = await api("/go/api/status");
    expect(status.body.progress).toMatchObject({ nextSource: "rpl", nextPart: 0, steps: 2, triggers: 1 });
  });

  it("a source that fails keeps yesterday's events; under half of yesterday's isn't published", async () => {
    sources();
    await runDay(steps, env.DB, "2026-10-31");
    sources({ lumaDown: true });
    await runDay(steps, env.DB, "2026-11-01");
    const failed = (await env.DB.prepare("SELECT error FROM fetch_log WHERE run_id = '2026-11-01' AND source = 'luma-vancouver'").first<{ error: string }>())!;
    expect(failed.error).toBe("HTTP 503: busy");
    const pub = (await env.CACHE.get<Published>(LIVE_KEY, "json"))!;
    expect(pub.runId).toBe("2026-11-01");
    expect(pub.events.some((e) => e.title.startsWith("BIOS SPHERE"))).toBe(true);
    // everything gone at once: yesterday's list stays up
    await env.DB.prepare("UPDATE events SET status = 'cancelled'").run();
    const r = await publish(env, "2026-11-02");
    expect(r).toMatchObject({ kept: true, count: 0 });
    expect((await env.CACHE.get<Published>(LIVE_KEY, "json"))!.runId).toBe("2026-11-01");
  });

  it("a source that fails part-way keeps what it listed on the pages it couldn't read; read to the end, it drops what it stopped listing", async () => {
    const vancouver = (p: Published) => p.events.filter((e) => e.sourceName === "Vancouver Public Library");
    const second = new Set([...vplParts[1].matchAll(/<link>([^<]+\/events\/[0-9a-f]{24})</g)].map((m) => m[1]));
    const onPart2 = (p: Published) => vancouver(p).filter((e) => second.has(e.url)).length;
    const live = async () => (await env.CACHE.get<Published>(LIVE_KEY, "json"))!;
    // 31 October: Vancouver's library, in two parts
    sources({ librariesRefuse: true });
    for (const [part, raw] of vplParts.entries()) await keepHandoff(env.CACHE, "2026-10-31", "vpl", part, raw);
    await runDay(steps, env.DB, "2026-10-31");
    expect([vancouver(await live()).length, onPart2(await live())]).toEqual([40, 15]);
    // 1 November: its first part came, the second didn't, and the library won't say
    await keepHandoff(env.CACHE, "2026-11-01", "vpl", 0, vplParts[0]);
    await runDay(steps, env.DB, "2026-11-01");
    expect((await logOf("2026-11-01")).filter((l) => l.source === "vpl")).toMatchObject([
      { part: 0, found: 25, error: null },
      { part: 1, via: "fetch", http_status: 403, error: "HTTP 403: Forbidden" },
    ]);
    // the second part's events stay up (they were there yesterday), with today's first part
    expect((await live()).runId).toBe("2026-11-01");
    expect(onPart2(await live())).toBe(15);
    expect(vancouver(await live()).length).toBeGreaterThan(15);
    // 2 November: read to the end, and those are gone from the library: so are they from the list
    await keepHandoff(env.CACHE, "2026-11-02", "vpl", 0, vplLess);
    await runDay(steps, env.DB, "2026-11-02");
    expect((await live()).runId).toBe("2026-11-02");
    expect(onPart2(await live())).toBe(0);
    expect(vancouver(await live()).length).toBeGreaterThan(0);
  });
});

describe("the libraries' hand-over (src/handoff.ts)", () => {
  /** What the GitHub job hands over for a day's run: each library's feed, in its parts. */
  async function handedOver(date: string, libraries: [source: string, parts: string[]][]) {
    for (const [source, parts] of libraries) for (const [part, raw] of parts.entries()) await keepHandoff(env.CACHE, date, source, part, raw);
  }
  const libraryRows = (log: Record<string, unknown>[]) => log.filter((l) => l.source === "vpl" || l.source === "rpl");
  /** What's published, in a stable order, without the time each row was stored. */
  const published = (p: Published) => p.events.map(({ updatedAt: _, ...e }) => e).sort((a, b) => a.id.localeCompare(b.id));

  it("the run reads the parts handed over instead of asking the libraries, and publishes the very same", async () => {
    sources();
    await runDay(steps, env.DB, "2026-10-31");
    const direct = (await env.CACHE.get<Published>(LIVE_KEY, "json"))!;
    await reset();
    // Since 2 November the libraries refuse the Worker; at 05:50 the job handed their pages over.
    const calls = sources({ librariesRefuse: true });
    await handedOver("2026-10-31", [["vpl", vplParts], ["rpl", [rpl]]]);
    // (Vancouver's in two parts: a step more)
    expect(await runDay(steps, env.DB, "2026-10-31")).toEqual({ steps: MORNING.length + 1, done: true, published: true });
    expect(calls.filter((u) => u.includes("bibliocommons"))).toEqual([]);
    const log = await logOf("2026-10-31");
    const handed = { via: "handoff", http_status: null, error: null };
    expect(libraryRows(log)).toMatchObject([
      { source: "vpl", part: 0, ...handed, found: 25, in_window: 25, added: 25 },
      { source: "vpl", part: 1, ...handed, found: 15, in_window: 15, added: 15 },
      { source: "rpl", part: 0, ...handed, found: 25, in_window: 25, added: 25 },
    ]);
    for (const row of libraryRows(log)) expect(row.note).toMatch(/^handed over at \d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}-0[78]:00$/);
    // the same raw answers kept, and the same 101 events published, field for field
    expect(await env.CACHE.get("raw:2026-10-31:rpl:0")).toBe(rpl);
    const fromHandoff = (await env.CACHE.get<Published>(LIVE_KEY, "json"))!;
    expect(fromHandoff.count).toBe(101);
    expect(published(fromHandoff)).toEqual(published(direct));
    // /go/api/status says how each step got its answer
    const status = await api("/go/api/status");
    expect((status.body.steps as { source: string; via: string | null }[]).map((s) => `${s.source}:${s.via}`)).toEqual([
      ...MORNING.flatMap((step) => (step === "vpl:0" ? [step, "vpl:1"] : [step])).map((step) => {
        const source = step.split(":")[0];
        // (VCC has nothing coming up, two have no key: they asked for nothing, nor did the publish)
        return `${source}:${source === "vpl" || source === "rpl" ? "handoff" : ["vcc", "eventbrite", "ticketmaster"].includes(source) ? null : "fetch"}`;
      }),
      "publish:null",
    ]);
  });

  it("with nothing handed over for today, the run asks the library itself and the log says why", async () => {
    const calls = sources({ librariesRefuse: true });
    await handedOver("2026-10-31", [["vpl", vplParts]]); // today's, for Vancouver only
    await handedOver("2026-10-30", [["rpl", [rpl]]]); // yesterday's, for Richmond: not today's run
    await runDay(steps, env.DB, "2026-10-31");
    expect(calls.filter((u) => u.includes("bibliocommons"))).toEqual(["https://yourlibrary.bibliocommons.com/events/rss/all"]);
    expect(libraryRows(await logOf("2026-10-31"))).toMatchObject([
      { source: "vpl", part: 0, via: "handoff", found: 25, added: 25, error: null },
      { source: "vpl", part: 1, via: "handoff", found: 15, added: 15, error: null },
      { source: "rpl", part: 0, via: "fetch", http_status: 403, found: 0, error: "HTTP 403: Forbidden", note: "nothing handed over for this page today: fetched directly" },
    ]);
    const pub = (await env.CACHE.get<Published>(LIVE_KEY, "json"))!;
    expect(pub.events.some((e) => e.sourceName === "Vancouver Public Library")).toBe(true);
    expect(pub.events.some((e) => e.sourceName === "Richmond Public Library")).toBe(false);
  });
});

describe("pages handed over after the run went past their library (src/arrival.ts)", () => {
  const RUN = "2026-10-31";
  /** Vancouver time that day: the morning's run going on at 06:10, GitHub's job at 12:53. */
  const at = (hhmm: string) => Date.parse(`${RUN}T${hhmm}:00-07:00`);
  const arrives = (part: number, now: number) => useArrival(steps, env.DB, { runId: RUN, source: "vpl", part }, now);
  const vancouver = (p: Published) => p.events.filter((e) => e.sourceName === "Vancouver Public Library");

  it("are read as they come, and after the library's last page the list is published again", async () => {
    // 06:00: the libraries refuse the Worker and nothing was handed over yet: published without them
    sources({ librariesRefuse: true });
    await runDay(steps, env.DB, RUN);
    const morning = (await env.CACHE.get<Published>(LIVE_KEY, "json"))!;
    expect(vancouver(morning)).toEqual([]);
    // 12:53: the job hands Vancouver's pages over, one by one
    await keepHandoff(env.CACHE, RUN, "vpl", 0, vplParts[0]);
    expect(await arrives(0, at("12:53"))).toEqual({ read: true, found: 25, inWindow: 25, added: 25, updated: 0, error: null, published: null });
    expect((await env.CACHE.get<Published>(LIVE_KEY, "json"))!.count).toBe(morning.count);
    await keepHandoff(env.CACHE, RUN, "vpl", 1, vplParts[1]);
    expect(await arrives(1, at("12:53"))).toEqual({ read: true, found: 15, inWindow: 15, added: 15, updated: 0, error: null, published: { count: morning.count + 40, kept: false } });
    const later = (await env.CACHE.get<Published>(LIVE_KEY, "json"))!;
    expect(later.runId).toBe(RUN);
    expect(vancouver(later)).toHaveLength(40);
    // the log: the morning's refusal; the two pages, read as they came; the list published again
    const log = (await logOf(RUN)).filter((l) => l.source === "vpl" || l.source === "publish");
    expect(log).toMatchObject([
      { source: "vpl", part: 0, via: "fetch", http_status: 403, error: "HTTP 403: Forbidden" },
      { source: "publish", error: null, note: "held back 2: 2 online" },
      { source: "vpl", part: 0, via: "handoff", found: 25, added: 25, error: null },
      { source: "vpl", part: 1, via: "handoff", found: 15, added: 15, error: null },
      { source: "publish", error: null, note: "again, with Vancouver Public Library's pages as they came; held back 2: 2 online" },
    ]);
    for (const row of log.filter((l) => l.via === "handoff")) expect(row.note).toMatch(/^handed over at .+, read when it came$/);
    // Vancouver is read to the end today: tomorrow, what it stops listing goes
    const vplRow = (await env.DB.prepare("SELECT last_ok_run FROM sources WHERE id = 'vpl'").first<{ last_ok_run: string }>())!;
    expect(vplRow.last_ok_run).toBe(RUN);
  });

  it("come before the run gets to their library: left for the run, which reads them", async () => {
    sources({ librariesRefuse: true });
    // before 06:00: no run yet
    await keepHandoff(env.CACHE, RUN, "vpl", 0, vplParts[0]);
    await keepHandoff(env.CACHE, RUN, "vpl", 1, vplParts[1]);
    expect(await arrives(0, at("05:52"))).toEqual({ read: false });
    // 06:00, its first step only (Luma): the run hasn't got to Vancouver yet
    await runDay(steps, env.DB, RUN, { maxSteps: 1 });
    expect(await arrives(0, at("06:01"))).toEqual({ read: false });
    expect((await logOf(RUN)).filter((l) => l.source === "vpl")).toEqual([]);
    // the run reads them when it gets there, as it always did
    await runDay(steps, env.DB, RUN);
    expect((await logOf(RUN)).filter((l) => l.source === "vpl")).toMatchObject([
      { part: 0, via: "handoff", found: 25, error: null },
      { part: 1, via: "handoff", found: 15, error: null },
    ]);
    expect(vancouver((await env.CACHE.get<Published>(LIVE_KEY, "json"))!)).toHaveLength(40);
  });

  it("come while the run is still going, past their library: read at once; the run's own publish has them", async () => {
    sources({ librariesRefuse: true });
    // 06:00, three steps: Luma, Vancouver (refused), Richmond (refused); not published yet
    await runDay(steps, env.DB, RUN, { maxSteps: 3 });
    expect(await env.CACHE.get(LIVE_KEY)).toBeNull();
    await keepHandoff(env.CACHE, RUN, "vpl", 0, vplParts[0]);
    await keepHandoff(env.CACHE, RUN, "vpl", 1, vplParts[1]);
    expect(await arrives(0, at("06:10"))).toMatchObject({ read: true, added: 25, published: null });
    expect(await arrives(1, at("06:10"))).toMatchObject({ read: true, error: null, published: null });
    expect(await env.CACHE.get(LIVE_KEY)).toBeNull();
    // 06:20: the run goes on, and publishes with Vancouver in
    await runDay(steps, env.DB, RUN);
    expect(vancouver((await env.CACHE.get<Published>(LIVE_KEY, "json"))!)).toHaveLength(40);
    // a run whose last trigger never published: after 08:00 a library's last page publishes it
    await env.DB.prepare("UPDATE runs SET published_at = NULL WHERE run_id = ?1").bind(RUN).run();
    expect(await arrives(1, at("07:05"))).toMatchObject({ read: true, published: null });
    expect(await arrives(1, at("08:05"))).toMatchObject({ read: true, published: { kept: false } });
  });

  it("through POST /go/api/handoff: the answer says the page was read, and the list published again", async () => {
    const KEY = "test-only-stand-in-key";
    const keyed: Env = { ...env, EVENTS_HANDOFF_KEY: KEY };
    const today = vanParts(Date.now()).date;
    // today's run, done and published (the libraries refused it)
    sources({ librariesRefuse: true });
    await runDay(steps, env.DB, today);
    vi.restoreAllMocks();
    const handOver = async (part: number, page: string) => {
      const res = await worker.fetch(
        new Request(`https://changle-events.jiangchangle0724.workers.dev/go/api/handoff?source=vpl&date=${today}&part=${part}`, { method: "POST", headers: { authorization: `Bearer ${KEY}` }, body: page }) as Request<unknown, IncomingRequestCfProperties>,
        keyed,
      );
      expect(res.status).toBe(200);
      return (await res.json()) as Record<string, unknown>;
    };
    expect(await handOver(0, vplParts[0])).toMatchObject({ ok: true, source: "vpl", date: today, part: 0, read: true, found: 25, error: null, published: null });
    expect(await handOver(1, vplParts[1])).toMatchObject({ ok: true, part: 1, read: true, found: 15, error: null, published: { kept: false } });
    const publishes = (await logOf(today)).filter((l) => l.source === "publish");
    expect(publishes.map((p) => p.note)).toEqual([null, "again, with Vancouver Public Library's pages as they came"]);
  });
});

describe("the API", () => {
  it("filters the published days by date, category, area and tag", async () => {
    sources();
    await runDay(steps, env.DB, "2026-10-31");
    const all = await api("/go/api/events");
    expect(all.status).toBe(200);
    const kids = await api("/go/api/events?tag=kids&cat=family");
    expect((kids.body.events as { tags: string[] }[]).every((e) => e.tags.includes("kids"))).toBe(true);
    const burnaby = await api("/go/api/events?area=burnaby");
    // Burnaby's library: 27 in the window, 2 of them online (no area); the 5 at the temporary
    // Cameron branch count too, though its postal code is Coquitlam's
    expect(burnaby.body.count).toBe(25);
    const richmond = await api("/go/api/events?area=richmond");
    expect(richmond.body.count).toBe(24); // (one of its 25 has no branch: no area)
    // a day: everything on it, the week-long scavenger hunt (28 October to 3 November) too
    const day = await api("/go/api/events?from=2026-11-02&to=2026-11-02");
    const onDay = day.body.events as { title: string; start: string; end: string | null }[];
    expect(onDay.every((e) => e.start.slice(0, 10) <= "2026-11-02" && (e.end ?? e.start).slice(0, 10) >= "2026-11-02")).toBe(true);
    expect(onDay.some((e) => e.title === "Cambie Scavenger Hunt")).toBe(true);
    const status = await api("/go/api/status");
    expect(status.body.run).toBe("2026-10-31");
    expect((status.body.steps as unknown[]).length).toBe(MORNING.length + 1); // and the publish
    expect(status.body.progress).toMatchObject({ nextSource: null, steps: MORNING.length, triggers: 1 });
    // for the daily health check (src/health.ts): how each source last went, and what the runs published
    const ids = (status.body.sources as { id: string }[]).map((s) => s.id);
    expect(ids).toEqual(SOURCES.map((s) => s.id).sort());
    expect(status.body.sources).toContainEqual({ id: "vpl", name: "Vancouver Public Library", enabled: 1, lastOkRun: "2026-10-31", lastError: null });
    expect(status.body.history).toEqual([{ run: "2026-10-31", count: all.body.count }]);
    // and how many each source found in each run, its parts added up (not the publish row)
    const counts = status.body.counts as { run: string; source: string; found: number }[];
    expect(counts.find((c) => c.source === "vpl")).toMatchObject({ run: "2026-10-31" });
    expect(counts.find((c) => c.source === "vpl")!.found).toBeGreaterThan(0);
    expect(counts.some((c) => c.source === "publish")).toBe(false);
    expect(new Set(counts.map((c) => `${c.run}:${c.source}`)).size).toBe(counts.length);
  });
  it("is honest before the first run", async () => {
    expect((await api("/go/api/events")).status).toBe(503);
  });
});
