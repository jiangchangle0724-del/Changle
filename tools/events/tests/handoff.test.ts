// The libraries' hand-over (src/handoff.ts): the Worker's endpoint, and the GitHub job's side, which
// must ask the libraries exactly what the run's steps ask. In the Workers runtime (local KV and D1),
// the libraries answering with their saved pages. No network.
import { env } from "cloudflare:workers";
import vpl from "./fixtures/bibliocommons/vpl-2026-10-31.xml?raw";
import rpl from "./fixtures/bibliocommons/rpl-2026-11-01.xml?raw";
import aberdeen from "./fixtures/lists/aberdeen-centre.html?raw";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { feedParts } from "../src/parsers/bibliocommons";
import { fetchPages, handOver, HANDOFF_MAX_BYTES, HANDOFF_SOURCES, handoffDates, handoffKey, takeHandoff, whatCameOf, type Get, type Page } from "../src/handoff";
import { fetchStep } from "../src/run";
import { addDays, vanIso, vanParts } from "../src/time";
import worker from "../src/worker";

/** A stand-in for the Worker's secret, in these tests only. */
const KEY = "test-only-stand-in-key";
const keyed: Env = { ...env, EVENTS_HANDOFF_KEY: KEY };
const ENDPOINT = "https://changle.ca/go/api/handoff";
const today = () => vanParts(Date.now()).date;
const call = (req: Request, e: Env = keyed) => worker.fetch(req as Request<unknown, IncomingRequestCfProperties>, e);
const post = (query: string, body: BodyInit, headers: Record<string, string> = { authorization: `Bearer ${KEY}` }, e: Env = keyed) =>
  call(new Request(`${ENDPOINT}?${query}`, { method: "POST", headers, body }), e);

/** The libraries' feeds and Aberdeen Centre's page, as they answered; anything else 404. */
function library(url: string): Response {
  if (url === "https://www.aberdeencentre.com/en/events.php") return new Response(aberdeen, { headers: { "content-type": "text/html;charset=UTF-8" } });
  const feed = url === "https://vpl.bibliocommons.com/events/rss/all" ? vpl : url === "https://yourlibrary.bibliocommons.com/events/rss/all" ? rpl : null;
  return feed ? new Response(feed, { headers: { "content-type": "application/rss+xml;charset=UTF-8" } }) : new Response("not found", { status: 404 });
}

/** Vancouver's feed with `n` events, an hour apart from noon on `date`, each of them its first storytime again. */
function longFeed(date: string, n: number): string {
  const [head, first] = vpl.split("<item>");
  const at = (h: number) => vanIso(Date.parse(`${date}T12:00:00-07:00`) + h * 3_600_000).slice(0, 16);
  const items = Array.from({ length: n }, (_, i) =>
    first
      .replace(/events\/[0-9a-f]{24}/g, `events/${i.toString(16).padStart(24, "0")}`)
      .replace(/(<bc:start_date_local>)[^<]+/, `$1${at(i)}`)
      .replace(/(<bc:end_date_local>)[^<]+/, `$1${at(i + 1)}`),
  );
  return [head, ...items].join("<item>");
}

/** What a request asks: its URL, method, headers and redirects. */
const asked = (url: string, init?: RequestInit) => ({
  url,
  method: init?.method ?? "GET",
  headers: Object.fromEntries(new Headers(init?.headers).entries()),
  redirect: init?.redirect,
});

beforeEach(async () => {
  for (const { name } of (await env.CACHE.list({ prefix: "handoff:" })).keys) await env.CACHE.delete(name);
});
afterEach(() => vi.restoreAllMocks());

describe("POST /go/api/handoff", () => {
  it("keeps a library's page for today's run; handing it over again replaces it", async () => {
    const d = today();
    const res = await post(`source=vpl&date=${d}&part=0`, vpl);
    expect(res.status).toBe(200);
    // (no run yet today: kept for the run, not read now; src/arrival.ts and tests/run.test.ts)
    expect(await res.json()).toEqual({ ok: true, source: "vpl", date: d, part: 0, bytes: vpl.length, read: false });
    const kept = await takeHandoff(env.CACHE, d, "vpl", 0);
    expect(kept?.raw).toBe(vpl);
    expect(kept?.at).toMatch(new RegExp(`^${d}T\\d{2}:\\d{2}:\\d{2}-0[78]:00$`));
    // kept two days, then gone by itself
    const [listed] = (await env.CACHE.list({ prefix: handoffKey(d, "vpl", 0) })).keys;
    expect(listed.expiration! - Date.now() / 1000).toBeGreaterThan(2 * 86_400 - 120);
    expect(listed.expiration! - Date.now() / 1000).toBeLessThanOrEqual(2 * 86_400 + 1);
    // the job run again the same day: its page replaces the first
    expect((await post(`source=vpl&date=${d}&part=0`, rpl)).status).toBe(200);
    expect((await takeHandoff(env.CACHE, d, "vpl", 0))?.raw).toBe(rpl);
    // another page and the other library, each under its own key
    expect((await post(`source=rpl&date=${d}&part=3`, rpl)).status).toBe(200);
    expect((await env.CACHE.list({ prefix: `handoff:${d}:` })).keys.map((k) => k.name).sort()).toEqual([handoffKey(d, "rpl", 3), handoffKey(d, "vpl", 0)]);
  });

  it("401 without the key or with a wrong one, and keeps nothing", async () => {
    const d = today();
    const tries: [Record<string, string>, string][] = [
      [{}, "no key or GitHub token"],
      [{ authorization: KEY }, "no key or GitHub token"], // not "Bearer <key>"
      [{ authorization: `Bearer ${KEY}-not` }, "wrong key"],
      [{ authorization: `Bearer ${KEY.slice(0, -1)}` }, "wrong key"],
      [{ authorization: "Bearer " }, "no key or GitHub token"],
    ];
    for (const [headers, error] of tries) {
      const res = await post(`source=rpl&date=${d}&part=0`, rpl, headers);
      expect(res.status).toBe(401);
      expect(res.headers.get("www-authenticate")).toBe("Bearer");
      expect(await res.json()).toEqual({ error });
    }
    expect(await takeHandoff(env.CACHE, d, "rpl", 0)).toBeNull();
  });

  it("401 for a key while the Worker has none of its own (GitHub's token is what it takes then: tests/oidc.test.ts)", async () => {
    const res = await post(`source=vpl&date=${today()}&part=0`, vpl, { authorization: `Bearer ${KEY}` }, env);
    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ error: "EVENTS_HANDOFF_KEY is not set on the Worker" });
    expect(await takeHandoff(env.CACHE, today(), "vpl", 0)).toBeNull();
  });

  it("takes Aberdeen Centre's page, which isn't a feed, and the run reads it (Cloudflare can't fetch it itself)", async () => {
    // (the job's first night, 25 December 2026: refused as "not a library's events feed", and the job failed)
    const d = today();
    const res = await post(`source=aberdeen-centre&date=${d}&part=0`, aberdeen);
    expect([res.status, await res.json()]).toEqual([200, { ok: true, source: "aberdeen-centre", date: d, part: 0, bytes: aberdeen.length, read: false }]);
    const asked = vi.spyOn(globalThis, "fetch").mockRejectedValue(new Error("asked the site"));
    const { log } = await fetchStep(keyed, { runId: d, source: "aberdeen-centre", part: 0 });
    expect(log).toMatchObject({ via: "handoff", error: null, found: 3 });
    expect(asked).not.toHaveBeenCalled();
  });

  it("413 above the size limit, whether the body says its length or not", async () => {
    const d = today();
    const declared = await post(`source=vpl&date=${d}&part=0`, "{}", { authorization: `Bearer ${KEY}`, "content-length": String(HANDOFF_MAX_BYTES + 1) });
    expect(declared.status).toBe(413);
    const big = new TextEncoder().encode(`{"events":{},"entities":{},"padding":"${"x".repeat(HANDOFF_MAX_BYTES)}"}`);
    const streamed = new ReadableStream({
      start(c) {
        for (let at = 0; at < big.length; at += 65_536) c.enqueue(big.slice(at, at + 65_536));
        c.close();
      },
    });
    const res = await post(`source=vpl&date=${d}&part=0`, streamed);
    expect(res.status).toBe(413);
    expect(await res.json()).toEqual({ error: `body: over ${HANDOFF_MAX_BYTES} bytes` });
    expect(await takeHandoff(env.CACHE, d, "vpl", 0)).toBeNull();
  });

  it("400 for a body that isn't a library's events page, or a source, date or part that doesn't fit", async () => {
    const d = today();
    const bad: [query: string, body: string, error: string][] = [
      [`source=vpl&date=${d}&part=0`, "<html>Access denied</html>", "body: not a library's events feed"],
      [`source=vpl&date=${d}&part=0`, "", "body: not a library's events feed"],
      [`source=vpl&date=${d}&part=0`, JSON.stringify([vpl]), "body: not a library's events feed"],
      [`source=vpl&date=${d}&part=0`, '<?xml version="1.0"?><rss version="2.0"><channel><title>News</title></channel></rss>', "body: not a library's events feed"],
      [`source=aberdeen-centre&date=${d}&part=0`, "<html>Checking your browser</html>", "body: not Aberdeen Centre's events page"],
      [`source=aberdeen-centre&date=${d}&part=0`, vpl, "body: not Aberdeen Centre's events page"],
      [`source=luma-vancouver&date=${d}&part=0`, vpl, "source: one of vpl, rpl, aberdeen-centre"],
      [`source=constructor&date=${d}&part=0`, vpl, "source: one of vpl, rpl, aberdeen-centre"],
      [`date=${d}&part=0`, vpl, "source: one of vpl, rpl, aberdeen-centre"],
      [`source=vpl&date=2026-10-31&part=0`, vpl, `date: today or tomorrow in Vancouver, ${d} or ${addDays(d, 1)}`],
      [`source=vpl&date=${addDays(d, 2)}&part=0`, vpl, `date: today or tomorrow in Vancouver, ${d} or ${addDays(d, 1)}`],
      [`source=vpl&part=0`, vpl, `date: today or tomorrow in Vancouver, ${d} or ${addDays(d, 1)}`],
      [`source=vpl&date=${d}&part=24`, vpl, "part: 0 to 23"],
      [`source=vpl&date=${d}&part=-1`, vpl, "part: 0 to 23"],
      [`source=vpl&date=${d}&part=1.5`, vpl, "part: 0 to 23"],
      [`source=vpl&date=${d}`, vpl, "part: 0 to 23"],
    ];
    for (const [query, body, error] of bad) {
      const res = await post(query, body);
      expect(res.status, query).toBe(400);
      expect(await res.json(), query).toEqual({ error });
    }
    expect((await env.CACHE.list({ prefix: "handoff:" })).keys).toEqual([]);
  });

  it("tomorrow's pages (a job started the evening before) are kept for tomorrow's run, not read now", async () => {
    const d = addDays(today(), 1);
    const res = await post(`source=vpl&date=${d}&part=0`, vpl);
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ ok: true, source: "vpl", date: d, part: 0, read: false });
    expect((await takeHandoff(env.CACHE, d, "vpl", 0))?.raw).toBe(vpl);
  });

  it("a job hands over the run still to come: before 06:00 today's, late in the morning today's and tomorrow's, in the evening tomorrow's", () => {
    // (B.C. keeps UTC-7: 12:50 UTC is 05:50, 20:00 UTC is 13:00, 01:00 UTC the next day is 18:00)
    expect(handoffDates(Date.parse("2026-12-03T12:50:00Z"))).toEqual(["2026-12-03"]);
    expect(handoffDates(Date.parse("2026-12-03T20:00:00Z"))).toEqual(["2026-12-03", "2026-12-04"]);
    expect(handoffDates(Date.parse("2026-12-04T01:00:00Z"))).toEqual(["2026-12-04"]);
    // started at 18:00 as set, or in the small hours as GitHub does: either way, the 06:00 run's
    expect(handoffDates(Date.parse("2026-12-04T10:30:00Z"))).toEqual(["2026-12-04"]);
  });

  it("answers POST only, with the key; the rest of the API is unchanged", async () => {
    const get = await call(new Request(ENDPOINT));
    expect(get.status).toBe(405);
    expect(get.headers.get("allow")).toBe("POST");
    expect((await call(new Request("https://changle.ca/go/api/status", { method: "POST", body: "{}" }))).status).toBe(405);
    expect((await call(new Request("https://changle.ca/go/api/handoff/vpl"))).status).toBe(404);
  });

  it("on the Worker's own workers.dev address, serves the hand-over and the status, nothing else", async () => {
    const own = "https://changle-events.jiangchangle0724.workers.dev";
    // The hand-over is reached there (here refused for sending no credential, as on changle.ca).
    const handoff = await call(new Request(`${own}/go/api/handoff?source=vpl&date=2026-11-05&part=0`, { method: "POST", body: vpl }));
    expect(handoff.status).toBe(401);
    // The daily health check reads the status there (GitHub's machines get a challenge on changle.ca).
    expect((await call(new Request(`${own}/go/api/status`))).status).toBe(200);
    // Everything people use stays on changle.ca/go.
    for (const path of ["/go", "/go/api/events", "/go/api/events.ics", "/go/preview", "/"]) {
      const res = await call(new Request(`${own}${path}`));
      expect(res.status, path).toBe(404);
    }
    const res = await call(new Request("https://changle.ca/go/api/status"));
    // (and the same again within the minute, without asking the database)
    const again = await worker.fetch(new Request("https://changle.ca/go/api/status"), { ...env, DB: null as unknown as D1Database });
    expect(await again.json()).toEqual(await res.clone().json());
    expect(res.status).toBe(200);
    // whether each key is set, never the key (the tests set neither)
    expect(((await res.json()) as { keys: unknown }).keys).toEqual({ EVENTBRITE_TOKEN: false, TICKETMASTER_KEY: false });
  });
});

describe("the GitHub job (scripts/libraries.ts)", () => {
  const now = async () => {};

  it("asks each library once, exactly what the run's step asks, and counts what the run counts", async () => {
    const runId = "2026-10-31";
    const run: ReturnType<typeof asked>[] = [];
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input instanceof Request ? input.url : input);
      run.push(asked(url, init));
      return library(url);
    });
    for (const src of HANDOFF_SOURCES) expect((await fetchStep(env, { runId, source: src.id, part: 0 })).next).toBeNull();
    vi.restoreAllMocks();
    const job: ReturnType<typeof asked>[] = [];
    const pages: Page[] = [];
    for (const src of HANDOFF_SOURCES) {
      const read = await fetchPages(src, [runId], async (url, init) => (job.push(asked(url, init)), library(url)), now);
      expect(read.error).toBeNull();
      pages.push(...read.days[0].pages);
    }
    expect(job).toEqual(run);
    expect(job.map((r) => r.url)).toEqual(["https://vpl.bibliocommons.com/events/rss/all", "https://yourlibrary.bibliocommons.com/events/rss/all", "https://www.aberdeencentre.com/en/events.php"]);
    expect(job[0]).toEqual({
      url: "https://vpl.bibliocommons.com/events/rss/all",
      method: "GET",
      headers: { "user-agent": "changle.ca events (+https://changle.ca/go)", accept: "application/json, text/calendar, text/html;q=0.8, */*;q=0.5" },
      redirect: "follow",
    });
    const logged = (await env.DB.prepare("SELECT found, in_window FROM fetch_log WHERE run_id = ?1 AND source IN ('vpl', 'rpl', 'aberdeen-centre') ORDER BY id").bind(runId).all()).results;
    expect(pages.map((p) => ({ found: p.found, in_window: p.inWindow }))).toEqual(logged);
  });

  it("a long feed: in parts of 50, as far as the two weeks go; read once for today's run and tomorrow's; the run reads them all", async () => {
    const [d, next] = [today(), addDays(today(), 1)];
    // 400 hours from noon today: 324 of them start in today's 14 days (to midnight on the 14th), 24 more in tomorrow's
    let asks = 0;
    const { days, error } = await fetchPages(HANDOFF_SOURCES[0], [d, next], async () => (asks++, new Response(longFeed(d, 400))), now);
    expect([asks, error]).toEqual([1, null]);
    expect(days.map((x) => [x.date, ...x.pages.map((p) => p.found)])).toEqual([
      [d, 50, 50, 50, 50, 50, 50, 24],
      [next, 50, 50, 50, 50, 50, 50, 48],
    ]);
    expect(days[0].pages.map((p) => p.inWindow)).toEqual([50, 50, 50, 50, 50, 50, 24]);
    const toWorker: Get = (url, init) => call(new Request(url, init));
    for (const p of days[0].pages) expect(await handOver(toWorker, ENDPOINT, KEY, "vpl", d, p)).toEqual({ read: false });
    let found = 0;
    let steps = 0;
    for (let part: number | null = 0; part !== null; steps++) {
      const r: Awaited<ReturnType<typeof fetchStep>> = await fetchStep(env, { runId: d, source: "vpl", part });
      expect(r.log).toMatchObject({ via: "handoff", error: null });
      found += r.log.found;
      part = r.next;
    }
    expect([steps, found]).toEqual([7, 324]);
  });

  it("hands each part to the Worker, which keeps it for the run; a refusal fails loudly", async () => {
    const d = today();
    const toWorker: Get = (url, init) => call(new Request(url, init));
    // (the saved feeds are of November: all of it, as a run in October would have it)
    for (const [source, feed] of [["vpl", vpl], ["rpl", rpl]] as const) {
      const [raw] = feedParts(feed, Date.parse("2026-12-01T00:00:00Z"));
      expect(await handOver(toWorker, ENDPOINT, KEY, source, d, { part: 0, raw, found: 0, inWindow: 0 })).toEqual({ read: false });
      expect((await takeHandoff(env.CACHE, d, source, 0))?.raw).toBe(raw);
    }
    const page = { part: 0, raw: vpl, found: 40, inWindow: 40 };
    await expect(handOver(toWorker, ENDPOINT, "not-the-key", "vpl", d, page)).rejects.toThrow('vpl part 0: the Worker said 401 {"error":"wrong key"}');
  });

  it("a library that refuses the job too: asked once, it fails, naming the library and the answer", async () => {
    let asks = 0;
    const refuses: Get = async () => (asks++, new Response("Forbidden", { status: 403 }));
    expect(await fetchPages(HANDOFF_SOURCES[0], ["2026-10-31"], refuses, now)).toEqual({ days: [], error: "vpl: HTTP 403 from vpl.bibliocommons.com" });
    expect(asks).toBe(1);
    expect(await fetchPages(HANDOFF_SOURCES[0], ["2026-10-31"], async () => new Response("<html>Checking your browser</html>"), now)).toEqual({ days: [], error: "vpl: not a library's events feed" });
  });

  it("asks again, 5 and 10 seconds later, for a feed that fails for now (500, 429, no answer)", async () => {
    const waits: number[] = [];
    const pause = async (ms: number) => void waits.push(ms);
    // a 500, then the feed
    let asks = 0;
    const read = await fetchPages(HANDOFF_SOURCES[0], ["2026-10-31"], async (url) => (++asks === 1 ? new Response("oops", { status: 500 }) : library(url)), pause);
    expect(read.error).toBeNull();
    expect(read.days[0].pages.map((p) => p.found)).toEqual([40]);
    expect([asks, waits]).toEqual([2, [5000]]);
    // busy, no answer, busy: three tries, then it gives up
    let n = 0;
    const down: Get = async () => {
      n++;
      if (n === 2) throw new Error("socket hang up");
      return new Response("slow down", { status: 429 });
    };
    waits.length = 0;
    expect(await fetchPages(HANDOFF_SOURCES[0], ["2026-10-31"], down, pause)).toEqual({ days: [], error: "vpl: HTTP 429 from vpl.bibliocommons.com (3 tries)" });
    expect([n, waits]).toEqual([3, [5000, 10_000]]);
  });

  it("says in its log what the Worker did with a library's pages", () => {
    const read = (inWindow: number, added: number, published: { count: number; kept: boolean } | null = null) => ({ read: true as const, found: inWindow, inWindow, added, updated: 0, error: null, published });
    expect(whatCameOf([{ read: false }, { read: false }])).toBe("kept for the morning's run (it hadn't got to this library yet)");
    expect(whatCameOf([read(25, 3), read(25, 0), read(3, 1, { count: 431, kept: false })])).toBe(
      "read as they came (the morning's run had gone past this library): 53 in the 14 days, 4 new; the list published again: 431 events",
    );
    expect(whatCameOf([read(25, 25), read(25, 25)])).toBe(
      "read as they came (the morning's run had gone past this library): 50 in the 14 days, 50 new; not published again yet (the run publishes it, or the library's last page didn't come)",
    );
    expect(whatCameOf([read(25, 0, { count: 12, kept: true })])).toContain("under half of yesterday's (12): yesterday's stays up");
    expect(whatCameOf([{ read: false, error: "couldn't read it now: D1 is busy" }])).toBe("kept for the morning's run (it hadn't got to this library yet); part 0: couldn't read it now: D1 is busy");
  });
});
