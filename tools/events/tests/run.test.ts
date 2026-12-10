// A whole morning run inside the Workers runtime (local D1 and KV), the sources answering with
// what they said on 2026-10-31 and 2026-11-01 (tests/fixtures). No network.
import { env } from "cloudflare:workers";
import luma from "./fixtures/luma/vancouver-2026-10-31.ics?raw";
import vpl from "./fixtures/bibliocommons/vpl-2026-10-31-p1.json?raw";
import rpl from "./fixtures/bibliocommons/rpl-2026-11-01-p1.json?raw";
import ubc from "./fixtures/ical/ubc-2026-10-31.ics?raw";
import { NOTHING_ON } from "./fakes";
import bpl from "./fixtures/bpl/events-2026-11-01.json?raw";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useArrival } from "../src/arrival";
import { keepHandoff } from "../src/handoff";
import { LIVE_KEY, publish } from "../src/publish";
import { fetchStep, morningTurn, runDay as trigger, type RunOptions, type StepRunner } from "../src/run";
import { SOURCES } from "../src/sources";
import { vanParts } from "../src/time";
import worker from "../src/worker";
import type { Published } from "../src/types";

const steps: StepRunner = { fetchSource: (a) => fetchStep(env, a), publish: (a) => publish(env, a.runId, a.note ?? null) };
/**
 * One trigger of a morning's run; unless a test says how many steps it takes, enough for the whole
 * fake morning (35 steps; a real trigger takes up to 30, src/run.ts MAX_STEPS).
 */
const runDay = (s: StepRunner, db: D1Database, runId: string, opts: RunOptions = {}) => trigger(s, db, runId, { maxSteps: 100, ...opts });

/** A library's next page once the events run out: the first page with no events on it. */
function emptyAfter(page: string): string {
  const empty = JSON.parse(page);
  empty.events.results = [];
  return JSON.stringify(empty);
}

/** A library's second page: the first one's events again, as other events (other ids, "(page 2)" titles). */
function secondPage(page: string): string {
  const p = JSON.parse(page);
  const ids: string[] = p.events.results;
  p.entities.events = Object.fromEntries(
    ids.map((id) => {
      const ev = structuredClone(p.entities.events[id]);
      ev.id = `${id}-2`;
      ev.definition.title = `${ev.definition.title} (page 2)`;
      return [ev.id, ev];
    }),
  );
  p.events.results = ids.map((id) => `${id}-2`);
  p.events.pagination.page = 2;
  return JSON.stringify(p);
}

/**
 * The sources, as they answered: Luma's feed; each library's first page, then nothing; UBC's first
 * two days, then nothing. `librariesRefuse`: BiblioCommons answers the Worker 403, as since 2 November.
 * `vplSecond`: Vancouver's library lists a second page of events ("listed"), or that page fails ("fails").
 */
const SFU_EMPTY = JSON.stringify({ meta: { page: 1, total_pages: 0, total_results: 0 }, data: [] });
const SHOWPASS_EMPTY = JSON.stringify({ count: 0, next: null, previous: null, results: [] });


function sources(opts: { lumaDown?: boolean; librariesRefuse?: boolean; vplSecond?: "listed" | "fails" } = {}) {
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
    const lib = /\/libraries\/(\w+)\/events/.exec(url)?.[1];
    if (lib) {
      if (opts.librariesRefuse) return new Response("Forbidden", { status: 403 });
      const page = lib === "vpl" ? vpl : lib === "yourlibrary" ? rpl : null;
      if (!page) return new Response("not found", { status: 404 });
      if (url.includes("page=1")) return new Response(page, { headers: { "content-type": "application/json" } });
      if (lib === "vpl" && url.endsWith("page=2") && opts.vplSecond === "fails") return new Response("oops", { status: 500 });
      if (lib === "vpl" && url.endsWith("page=2") && opts.vplSecond) return new Response(secondPage(page), { headers: { "content-type": "application/json" } });
      return new Response(emptyAfter(page), { headers: { "content-type": "application/json" } });
    }
    return new Response("not found", { status: 404 });
  });
  return calls;
}

const api = async (path: string) => {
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
    // Luma, Vancouver's two pages, Richmond's two, Burnaby's feed, UBC's two, SFU's one, the two teams'
    // calendars, Capilano's page, Langara's two lists, Douglas's page, VCC's list (nothing coming
    // up), the 11 Meetup groups followed from the start, the three venues' calendars and
    // Coquitlam's, the newcomers' organizations', Harbour's, the PNE's, the clubs', the Civic Theatres' and VIFF's, the four tourism boards', Capilano Suspension Bridge's and Vancouver Opera's posts (none: nothing for the AI to read), Showpass's two
    // answers, one each, Eventbrite and Ticketmaster (skipped: no key)
    expect(r).toEqual({ steps: 50, done: true, published: true });
    expect(calls.some((u) => u.includes("ticketmaster"))).toBe(false);
    const log = await logOf("2026-10-31");
    // (nothing was handed over for the libraries, and they answer: they're fetched as they always were)
    const direct = { via: "fetch", note: "nothing handed over for this page today: fetched directly" };
    expect(log).toMatchObject([
      { source: "luma-vancouver", part: 0, via: "fetch", http_status: 200, found: 15, error: null, note: null },
      { source: "vpl", part: 0, ...direct, http_status: 200, found: 40, in_window: 40, added: 40, error: null },
      { source: "vpl", part: 1, ...direct, http_status: 200, found: 0, error: null },
      { source: "rpl", part: 0, ...direct, http_status: 200, found: 25, in_window: 25, added: 25, error: null },
      { source: "rpl", part: 1, ...direct, http_status: 200, found: 0, error: null },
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
      ...Array.from({ length: 11 }, (_, part) => ({ source: "meetup", part, via: "fetch", http_status: 200, found: 0, error: null })),
      ...["roundhouse", "dance-centre", "evergreen", "coquitlam", "mosaic", "issofbc", "success", "harbour", "pne", "fortune", "celebrities", "civic-theatres", "viff", "north-shore-tourism", "new-west-tourism", "langley-tourism", "richmond-tourism", "capilano-bridge", "vancouver-opera"].map((source) => ({ source, part: 0, via: "fetch", http_status: 200, found: 0, error: null })),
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
    expect(pub.count).toBe(103);
    expect(pub.from).toBe("2026-10-31");
    expect(pub.to).toBe("2026-11-13");
    const bios = pub.events.find((e) => e.title.startsWith("BIOS SPHERE"))!;
    expect(bios).toMatchObject({ venue: "Science World", area: "vancouver", areaCheck: false, sourceName: "Luma", url: "https://luma.com/biossphere" });
    const hunt = pub.events.find((e) => e.title === "Cambie Scavenger Hunt")!;
    expect(hunt).toMatchObject({ start: "2026-10-28", end: "2026-11-03", allDay: true, area: "richmond", sourceName: "Richmond Public Library" });
  });

  it("run again: nothing new, nothing changed; Luma says not modified", async () => {
    sources();
    await runDay(steps, env.DB, "2026-10-31");
    sources();
    await runDay(steps, env.DB, "2026-11-01");
    const log = (await env.DB.prepare("SELECT source, part, added, updated FROM fetch_log WHERE run_id = '2026-11-01' AND source = 'vpl' AND part = 0").first())!;
    expect(log).toMatchObject({ added: 0, updated: 0 });
    // the day Luma's calendar said "not changed" it wasn't counted: no "0 events" for the health check
    // to take for a broken site (Fortune and Harbour, 7 and 8 December 2026); a day it was read has its number
    expect(await env.DB.prepare("SELECT not_modified, found FROM fetch_log WHERE run_id = '2026-11-01' AND source = 'luma-vancouver'").first()).toEqual({ not_modified: 1, found: 0 });
    const counts = (await api("/go/api/status")).body.counts as { run: string; source: string; found: number }[];
    expect(counts.filter((c) => c.source === "luma-vancouver").map((c) => c.run)).toEqual(["2026-10-31"]);
    expect(counts.filter((c) => c.source === "vpl").map((c) => c.run).sort()).toEqual(["2026-10-31", "2026-11-01"]);
  });

  it("takes turns at 06:xx and 07:xx in Vancouver; the last, 07:40 (14:40 UTC), publishes what it has", () => {
    const turn = (utc: string) => morningTurn(Date.parse(`2026-12-02T${utc}:00Z`));
    expect(turn("12:40")).toEqual({ runs: false, last: false }); // 05:40
    expect(turn("13:00")).toEqual({ runs: true, last: false }); // 06:00
    expect(turn("13:40")).toEqual({ runs: true, last: false }); // 06:40: no longer the last (2 December)
    expect(turn("14:00")).toEqual({ runs: true, last: false }); // 07:00
    expect(turn("14:40")).toEqual({ runs: true, last: true }); // 07:40
    expect(turn("15:00")).toEqual({ runs: false, last: false }); // 08:00
  });

  it("goes on over several triggers where the last stopped, publishes once when done, then rests", async () => {
    sources();
    const morning = (o: { final?: boolean } = {}) => runDay(steps, env.DB, "2026-10-31", { maxSteps: 2, ...o });
    expect(await morning()).toEqual({ steps: 2, done: false, published: false });
    expect(await env.CACHE.get(LIVE_KEY)).toBeNull();
    // fifty steps, two a trigger: twenty-three more triggers of two, then one with the last two, which publishes
    for (let i = 0; i < 23; i++) expect(await morning()).toEqual({ steps: 2, done: false, published: false });
    expect(await morning()).toEqual({ steps: 2, done: true, published: true });
    expect(await morning({ final: true })).toEqual({ steps: 0, done: true, published: false });
    // each step once, in order, then one publish
    const log = await logOf("2026-10-31");
    expect(log.map((l) => `${l.source}:${l.part}`)).toEqual(["luma-vancouver:0", "vpl:0", "vpl:1", "rpl:0", "rpl:1", "bpl:0", "ubc:0", "ubc:1", "sfu:0", "ubc-thunderbirds:0", "sfu-red-leafs:0", "capu:0", "langara:0", "langara:1", "douglas:0", "vcc:0", ...Array.from({ length: 11 }, (_, i) => `meetup:${i}`), "roundhouse:0", "dance-centre:0", "evergreen:0", "coquitlam:0", "mosaic:0", "issofbc:0", "success:0", "harbour:0", "pne:0", "fortune:0", "celebrities:0", "civic-theatres:0", "viff:0", "north-shore-tourism:0", "new-west-tourism:0", "langley-tourism:0", "richmond-tourism:0", "capilano-bridge:0", "vancouver-opera:0", "showpass:0", "showpass-season:0", "eventbrite:0", "ticketmaster:0", "publish:0"]);
    const run = (await env.DB.prepare("SELECT next_source, steps, triggers, published_at FROM runs WHERE run_id = '2026-10-31'").first())!;
    expect(run).toMatchObject({ next_source: null, steps: 50, triggers: 26 });
    expect(run.published_at).toBeTruthy();
    expect((await env.CACHE.get<Published>(LIVE_KEY, "json"))!.count).toBe(103);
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
    expect(status.body.progress).toMatchObject({ nextSource: "vpl", nextPart: 1, steps: 2, triggers: 1 });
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
    const onPage2 = (p: Published) => vancouver(p).filter((e) => e.title.endsWith("(page 2)")).length;
    // 31 October: Vancouver's library has two pages of events
    sources({ vplSecond: "listed" });
    await runDay(steps, env.DB, "2026-10-31");
    expect(onPage2((await env.CACHE.get<Published>(LIVE_KEY, "json"))!)).toBe(40);
    // 1 November: its first page reads, the second fails
    sources({ vplSecond: "fails" });
    await runDay(steps, env.DB, "2026-11-01");
    expect((await logOf("2026-11-01")).filter((l) => l.source === "vpl")).toMatchObject([
      { part: 0, found: 40, error: null },
      { part: 1, http_status: 500, error: "HTTP 500: oops" },
    ]);
    // the second page's events still to come stay up (they were there yesterday), with today's first page
    const { n: upcoming } = (await env.DB.prepare("SELECT count(*) AS n FROM events WHERE source = 'vpl' AND title LIKE '%(page 2)' AND end_utc >= ?1").bind(Date.parse("2026-11-01T07:00:00Z")).first<{ n: number }>())!;
    expect(upcoming).toBeGreaterThan(0);
    const failedPartWay = (await env.CACHE.get<Published>(LIVE_KEY, "json"))!;
    expect(failedPartWay.runId).toBe("2026-11-01");
    expect(onPage2(failedPartWay)).toBe(upcoming);
    expect(vancouver(failedPartWay).length).toBeGreaterThan(upcoming);
    // 2 November: read to the end, and the second page is gone from the library: so are its events
    sources();
    await runDay(steps, env.DB, "2026-11-02");
    const readToTheEnd = (await env.CACHE.get<Published>(LIVE_KEY, "json"))!;
    expect(readToTheEnd.runId).toBe("2026-11-02");
    expect(onPage2(readToTheEnd)).toBe(0);
    expect(vancouver(readToTheEnd).length).toBeGreaterThan(0);
  });
});

describe("the libraries' hand-over (src/handoff.ts)", () => {
  /** What the GitHub job hands over for a day's run: each library's first page, then the empty next one. */
  async function handedOver(date: string, libraries: [source: string, page: string][]) {
    for (const [source, page] of libraries) {
      await keepHandoff(env.CACHE, date, source, 0, page);
      await keepHandoff(env.CACHE, date, source, 1, emptyAfter(page));
    }
  }
  const libraryRows = (log: Record<string, unknown>[]) => log.filter((l) => l.source === "vpl" || l.source === "rpl");
  /** What's published, in a stable order, without the time each row was stored. */
  const published = (p: Published) => p.events.map(({ updatedAt: _, ...e }) => e).sort((a, b) => a.id.localeCompare(b.id));

  it("the run reads the pages handed over instead of asking the libraries, and publishes the very same", async () => {
    sources();
    await runDay(steps, env.DB, "2026-10-31");
    const direct = (await env.CACHE.get<Published>(LIVE_KEY, "json"))!;
    await reset();
    // Since 2 November the libraries refuse the Worker; at 05:50 the job handed their pages over.
    const calls = sources({ librariesRefuse: true });
    await handedOver("2026-10-31", [["vpl", vpl], ["rpl", rpl]]);
    expect(await runDay(steps, env.DB, "2026-10-31")).toEqual({ steps: 50, done: true, published: true });
    expect(calls.filter((u) => u.includes("bibliocommons"))).toEqual([]);
    const log = await logOf("2026-10-31");
    const handed = { via: "handoff", http_status: null, error: null };
    expect(libraryRows(log)).toMatchObject([
      { source: "vpl", part: 0, ...handed, found: 40, in_window: 40, added: 40 },
      { source: "vpl", part: 1, ...handed, found: 0 },
      { source: "rpl", part: 0, ...handed, found: 25, in_window: 25, added: 25 },
      { source: "rpl", part: 1, ...handed, found: 0 },
    ]);
    for (const row of libraryRows(log)) expect(row.note).toMatch(/^handed over at \d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}-0[78]:00$/);
    // the same raw answers kept, and the same 103 events published, field for field
    expect(await env.CACHE.get("raw:2026-10-31:rpl:0")).toBe(rpl);
    const fromHandoff = (await env.CACHE.get<Published>(LIVE_KEY, "json"))!;
    expect(fromHandoff.count).toBe(103);
    expect(published(fromHandoff)).toEqual(published(direct));
    // /go/api/status says how each step got its answer
    const status = await api("/go/api/status");
    expect((status.body.steps as { source: string; via: string | null }[]).map((s) => `${s.source}:${s.via}`)).toEqual([
      "luma-vancouver:fetch",
      "vpl:handoff",
      "vpl:handoff",
      "rpl:handoff",
      "rpl:handoff",
      "bpl:fetch",
      "ubc:fetch",
      "ubc:fetch",
      "sfu:fetch",
      "ubc-thunderbirds:fetch",
      "sfu-red-leafs:fetch",
      "capu:fetch",
      "langara:fetch",
      "langara:fetch",
      "douglas:fetch",
      "vcc:null",
      ...Array.from({ length: 11 }, () => "meetup:fetch"),
      "roundhouse:fetch",
      "dance-centre:fetch",
      "evergreen:fetch",
      "coquitlam:fetch",
      "mosaic:fetch",
      "issofbc:fetch",
      "success:fetch",
      "harbour:fetch",
      "pne:fetch",
      "fortune:fetch",
      "celebrities:fetch",
      "civic-theatres:fetch",
      "viff:fetch",
      "north-shore-tourism:fetch",
      "new-west-tourism:fetch",
      "langley-tourism:fetch",
      "richmond-tourism:fetch",
      "capilano-bridge:fetch",
      "vancouver-opera:fetch",
      "showpass:fetch",
      "showpass-season:fetch",
      "eventbrite:null",
      "ticketmaster:null",
      "publish:null",
    ]);
  });

  it("with nothing handed over for today, the run asks the library itself and the log says why", async () => {
    const calls = sources({ librariesRefuse: true });
    await handedOver("2026-10-31", [["vpl", vpl]]); // today's, for Vancouver only
    await handedOver("2026-10-30", [["rpl", rpl]]); // yesterday's, for Richmond: not today's run
    await runDay(steps, env.DB, "2026-10-31");
    expect(calls.filter((u) => u.includes("bibliocommons"))).toEqual(["https://gateway.bibliocommons.com/v2/libraries/yourlibrary/events/search?limit=25&page=1"]);
    expect(libraryRows(await logOf("2026-10-31"))).toMatchObject([
      { source: "vpl", part: 0, via: "handoff", found: 40, added: 40, error: null },
      { source: "vpl", part: 1, via: "handoff", found: 0, error: null },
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
    await keepHandoff(env.CACHE, RUN, "vpl", 0, vpl);
    expect(await arrives(0, at("12:53"))).toEqual({ read: true, found: 40, inWindow: 40, added: 40, updated: 0, error: null, published: null });
    expect((await env.CACHE.get<Published>(LIVE_KEY, "json"))!.count).toBe(morning.count);
    await keepHandoff(env.CACHE, RUN, "vpl", 1, emptyAfter(vpl));
    expect(await arrives(1, at("12:53"))).toEqual({ read: true, found: 0, inWindow: 0, added: 0, updated: 0, error: null, published: { count: morning.count + 40, kept: false } });
    const later = (await env.CACHE.get<Published>(LIVE_KEY, "json"))!;
    expect(later.runId).toBe(RUN);
    expect(vancouver(later)).toHaveLength(40);
    // the log: the morning's refusal; the two pages, read as they came; the list published again
    const log = (await logOf(RUN)).filter((l) => l.source === "vpl" || l.source === "publish");
    expect(log).toMatchObject([
      { source: "vpl", part: 0, via: "fetch", http_status: 403, error: "HTTP 403: Forbidden" },
      { source: "publish", error: null, note: null },
      { source: "vpl", part: 0, via: "handoff", found: 40, added: 40, error: null },
      { source: "vpl", part: 1, via: "handoff", found: 0, error: null },
      { source: "publish", error: null, note: "again, with Vancouver Public Library's pages as they came" },
    ]);
    for (const row of log.filter((l) => l.via === "handoff")) expect(row.note).toMatch(/^handed over at .+, read when it came$/);
    // Vancouver is read to the end today: tomorrow, what it stops listing goes
    const vplRow = (await env.DB.prepare("SELECT last_ok_run FROM sources WHERE id = 'vpl'").first<{ last_ok_run: string }>())!;
    expect(vplRow.last_ok_run).toBe(RUN);
  });

  it("come before the run gets to their library: left for the run, which reads them", async () => {
    sources({ librariesRefuse: true });
    // before 06:00: no run yet
    await keepHandoff(env.CACHE, RUN, "vpl", 0, vpl);
    await keepHandoff(env.CACHE, RUN, "vpl", 1, emptyAfter(vpl));
    expect(await arrives(0, at("05:52"))).toEqual({ read: false });
    // 06:00, its first step only (Luma): the run hasn't got to Vancouver yet
    await runDay(steps, env.DB, RUN, { maxSteps: 1 });
    expect(await arrives(0, at("06:01"))).toEqual({ read: false });
    expect((await logOf(RUN)).filter((l) => l.source === "vpl")).toEqual([]);
    // the run reads them when it gets there, as it always did
    await runDay(steps, env.DB, RUN);
    expect((await logOf(RUN)).filter((l) => l.source === "vpl")).toMatchObject([
      { part: 0, via: "handoff", found: 40, error: null },
      { part: 1, via: "handoff", found: 0, error: null },
    ]);
    expect(vancouver((await env.CACHE.get<Published>(LIVE_KEY, "json"))!)).toHaveLength(40);
  });

  it("come while the run is still going, past their library: read at once; the run's own publish has them", async () => {
    sources({ librariesRefuse: true });
    // 06:00, three steps: Luma, Vancouver (refused), Richmond (refused); not published yet
    await runDay(steps, env.DB, RUN, { maxSteps: 3 });
    expect(await env.CACHE.get(LIVE_KEY)).toBeNull();
    await keepHandoff(env.CACHE, RUN, "vpl", 0, vpl);
    await keepHandoff(env.CACHE, RUN, "vpl", 1, emptyAfter(vpl));
    expect(await arrives(0, at("06:10"))).toMatchObject({ read: true, added: 40, published: null });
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
    expect(await handOver(0, vpl)).toMatchObject({ ok: true, source: "vpl", date: today, part: 0, read: true, found: 40, error: null, published: null });
    expect(await handOver(1, emptyAfter(vpl))).toMatchObject({ ok: true, part: 1, read: true, found: 0, error: null, published: { kept: false } });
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
    expect((status.body.steps as unknown[]).length).toBe(51);
    expect(status.body.progress).toMatchObject({ nextSource: null, steps: 50, triggers: 1 });
    // for the daily health check (src/health.ts): how each source last went, and what the runs published
    const ids = (status.body.sources as { id: string }[]).map((s) => s.id);
    expect(ids).toEqual(SOURCES.map((s) => s.id).sort());
    expect(status.body.sources).toContainEqual({ id: "vpl", name: "Vancouver Public Library", enabled: 1, lastOkRun: "2026-10-31", lastError: null });
    expect(status.body.history).toEqual([{ run: "2026-10-31", count: all.body.count }]);
    // and how many each source found in each run, its parts added up (VPL's two pages; not the publish row)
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
