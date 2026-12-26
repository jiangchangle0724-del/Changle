// The libraries' hand-over. Vancouver's and Richmond's public libraries are on BiblioCommons, whose
// load balancer (AWS, "awselb/2.0") has answered 403 to the Worker since the first live run
// (2 November 2026). It refuses requests made by the Workers runtime, not cloud addresses: from one
// and the same address, with the same URL and headers, workerd got 403 and Node 200 (2 November).
// So a GitHub job (.github/workflows/events-libraries.yml, scripts/libraries.ts) reads each library's
// events feed with exactly the request the run's step makes (fetchPages; it asks again after a 5xx),
// as far as the runs' two weeks go, cuts it into parts of some 50 events (the source's `handoff`) and
// hands each to the Worker (receiveHandoff), which keeps it in KV for that day's run. At 06:00 a step
// of such a source reads its part from there (takeHandoff) and parses it as if it had fetched it;
// only for a part nothing was handed over for does it ask the library itself, and the run log says
// so (src/run.ts). GitHub starts scheduled jobs 8 to 10 hours late most days (25 November to 2
// December), so the job is set for 18:00 the evening before as well as 05:50: whenever it starts, it
// hands over the pages of the run still to come (handoffDates: before 06:00 today's; in the evening
// tomorrow's, kept for it), and a page that comes after the run went past its library is read when
// it comes, the list published again after the library's last page (src/arrival.ts).
//
//   POST /go/api/handoff?source=vpl&date=2026-11-03&part=0
//   Authorization: Bearer <GitHub's sign-in token for the job (src/oidc.ts)>
//   body: the page, as the library sent it
//
// The job signs in with GitHub's own token, which the Worker checks against GitHub's public keys: no
// secret to set anywhere. A key (EVENTS_HANDOFF_KEY) also works, when the Worker has one: for runs
// outside GitHub (`npm run dev`, or by hand).
//
// One part a request, as one part is one step of the run: 100 to 200 KB, a small share of the free
// plan's 10 ms (a library's whole feed, half a year of events, is 3 to 4 MB).
import type { Arrival } from "./arrival";
import { readCapped, TooLarge } from "./body";
import { canAskGithub, githubToken, looksLikeToken, verifyGithubToken, type SignInVars } from "./oidc";
import { isLibraryFeed } from "./parsers/bibliocommons";
import { MAX_BYTES, requestOf, SOURCE_BY_ID, SOURCES, type SourceDef, type Window } from "./sources";
import { endMs, startMs } from "./store";
import { addDays, vanIso, vanParts, windowOf } from "./time";

/** The sources whose pages are handed over: Vancouver's and Richmond's libraries, and Aberdeen Centre. */
export const HANDOFF_SOURCES: SourceDef[] = SOURCES.filter((s) => s.handoff);
/** A page handed over is kept two days: the run reads it the same morning; yesterday's stays to look at. */
export const HANDOFF_TTL = 2 * 86_400;
/** A larger part is refused (413): 50 events take 100 to 200 KB. */
export const HANDOFF_MAX_BYTES = 2_000_000;

/**
 * The runs a job starting now hands pages over for: before 06:00 in Vancouver, today's (still to come);
 * from 06:00 to 15:00, today's (late: read at once) and tomorrow's; later, tomorrow's only.
 */
export function handoffDates(now: number): string[] {
  const { date, hour } = vanParts(now);
  const tomorrow = addDays(date, 1);
  return hour < 6 ? [date] : hour < 15 ? [date, tomorrow] : [tomorrow];
}

/** Where a source's page is kept for a day's run (KV): `handoff:2026-11-03:vpl:0`. */
export const handoffKey = (date: string, source: string, part: number) => `handoff:${date}:${source}:${part}`;

interface Kept {
  /** When the Worker got it: Vancouver time, "2026-11-03T05:51:07-07:00". */
  at: string;
}

/** Keep a page for the day's run. Handing the same page over again the same day replaces it. */
export async function keepHandoff(kv: KVNamespace, date: string, source: string, part: number, raw: string, now = Date.now()): Promise<void> {
  const meta: Kept = { at: vanIso(now) };
  await kv.put(handoffKey(date, source, part), raw, { expirationTtl: HANDOFF_TTL, metadata: meta });
}

/** The page handed over for this day's run and part, or null when none was. */
export async function takeHandoff(kv: KVNamespace, date: string, source: string, part: number): Promise<{ raw: string; at: string | null } | null> {
  const { value, metadata } = await kv.getWithMetadata<Kept>(handoffKey(date, source, part), "text");
  return value === null ? null : { raw: value, at: metadata?.at ?? null };
}

// ---- The Worker's side: POST /go/api/handoff ----

const reply = (body: Record<string, unknown>, status: number, headers: Record<string, string> = {}) =>
  Response.json(body, { status, headers: { "cache-control": "no-store", ...headers } });

/** A refusal: the answer says why (never anything of the key or token itself), and so does the Worker's log. */
function refuse(status: number, error: string, headers: Record<string, string> = {}): Response {
  console.warn(JSON.stringify({ message: "handoff refused", status, error }));
  return reply({ error }, status, headers);
}

/** The request's key against the Worker's, in constant time: both are hashed first, so not even the length shows. */
async function keyMatches(given: string, expected: string): Promise<boolean> {
  const enc = new TextEncoder();
  const [a, b] = await Promise.all([crypto.subtle.digest("SHA-256", enc.encode(given)), crypto.subtle.digest("SHA-256", enc.encode(expected))]);
  return crypto.subtle.timingSafeEqual(a, b);
}

/** Who signed in: the GitHub job (and its run, for the log), or someone with the Worker's key; or why no one did. */
type SignedIn = { by: "github"; run: string | null } | { by: "key" } | { status: 401 | 503; error: string };

/**
 * Who hands a page over: GitHub's events-libraries job, by GitHub's sign-in token (src/oidc.ts), or
 * anyone with the Worker's key, when it has one. A credential with a token's shape that isn't the key
 * is checked as a token; any other is a key.
 */
async function signIn(given: string | undefined, env: Env, now: number): Promise<SignedIn> {
  if (!given) return { status: 401, error: "no key or GitHub token" };
  if (env.EVENTS_HANDOFF_KEY && (await keyMatches(given, env.EVENTS_HANDOFF_KEY))) return { by: "key" };
  if (looksLikeToken(given)) {
    const verdict = await verifyGithubToken(given, env.CACHE, now);
    if (!verdict.ok) return { status: verdict.status, error: `GitHub token: ${verdict.error}` };
    return { by: "github", run: typeof verdict.claims.run_id === "string" ? verdict.claims.run_id : null };
  }
  return { status: 401, error: env.EVENTS_HANDOFF_KEY ? "wrong key" : "EVENTS_HANDOFF_KEY is not set on the Worker" };
}

/** What's done with a page once it's kept (src/arrival.ts): read it now, or leave it for the run. */
export type UsePage = (page: { runId: string; source: string; part: number }) => Promise<Arrival>;

/**
 * A page from the GitHub job. 401 without GitHub's sign-in token for the job, or the Worker's key
 * (when it has one), saying which check failed; 503 while GitHub's keys can't be had to check a token;
 * 400 for a source that isn't handed over, a date that isn't today or tomorrow in Vancouver, a part out of range,
 * or a body that isn't a library's events feed (or the source's own page, when it isn't a library); 413 above HANDOFF_MAX_BYTES. Otherwise it's kept for
 * the day's run (200), and `use` says whether it was read at once: the answer has `read`, and when
 * it's true, what the step found and whether the list was published again.
 */
export async function receiveHandoff(req: Request, env: Env, now = Date.now(), use?: UsePage): Promise<Response> {
  if (req.method !== "POST") return reply({ error: "method not allowed" }, 405, { allow: "POST" });
  const given = /^Bearer\s+(\S+)\s*$/i.exec(req.headers.get("authorization") ?? "")?.[1];
  const who = await signIn(given, env, now);
  if ("error" in who) return refuse(who.status, who.error, who.status === 401 ? { "www-authenticate": "Bearer" } : {});

  const q = new URL(req.url).searchParams;
  const src = SOURCE_BY_ID[q.get("source") ?? ""];
  if (!src?.handoff) return refuse(400, `source: one of ${HANDOFF_SOURCES.map((s) => s.id).join(", ")}`);
  // today's run, or tomorrow's (a job that started the evening before: kept for it)
  const today = vanParts(now).date;
  const tomorrow = addDays(today, 1);
  const date = q.get("date") ?? "";
  if (date !== today && date !== tomorrow) return refuse(400, `date: today or tomorrow in Vancouver, ${today} or ${tomorrow}`);
  const partText = q.get("part") ?? "";
  const part = Number(partText);
  if (!/^\d{1,3}$/.test(partText) || part >= src.maxParts) return refuse(400, `part: 0 to ${src.maxParts - 1}`);

  let raw: string;
  try {
    raw = await readCapped(req, HANDOFF_MAX_BYTES);
  } catch (e) {
    return e instanceof TooLarge ? refuse(413, `body: over ${HANDOFF_MAX_BYTES} bytes`) : refuse(400, "body: couldn't be read");
  }
  if (!(src.isPage ?? isLibraryFeed)(raw)) return refuse(400, src.isPage ? `body: not ${src.name}'s events page` : "body: not a library's events feed");
  try {
    await keepHandoff(env.CACHE, date, src.id, part, raw, now);
  } catch (e) {
    return refuse(503, `couldn't keep it: ${(e instanceof Error ? e.message : String(e)).slice(0, 200)}`);
  }
  console.log(JSON.stringify({ message: "handoff kept", source: src.id, date, part, bytes: raw.length, by: who.by, ...("run" in who ? { run: who.run } : {}) }));
  let used: Arrival | { read: false; error: string } = { read: false };
  // (tomorrow's run hasn't begun: nothing to read it into yet)
  if (use && date === today) {
    try {
      used = await use({ runId: date, source: src.id, part });
    } catch (e) {
      // (it's kept all the same: handed over again, it's read again)
      used = { read: false, error: `couldn't read it now: ${(e instanceof Error ? e.message : String(e)).slice(0, 200)}` };
    }
  }
  return reply({ ok: true, source: src.id, date, part, bytes: raw.length, ...used }, 200);
}

// ---- The GitHub job's side (scripts/libraries.ts) ----

/** How the job reaches a site: fetch, or a test's stand-in. */
export type Get = (url: string, init: RequestInit) => Promise<Response>;

export interface Page {
  part: number;
  /** The part of the feed, as the run reads it. */
  raw: string;
  /** Events on it, and how many of them the run would store (in its 14 days), as its log counts them. */
  found: number;
  inWindow: number;
}

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));
const message = (e: unknown) => (e instanceof Error ? e.message : String(e));

/**
 * Tries for a feed that fails for now (HTTP 5xx or 429, or no answer), 5 and then 10 seconds apart:
 * the library answers 500 now and then (2 November). A refusal (403 and other 4xx) isn't asked again.
 */
export const TRIES = 3;

/**
 * A source's pages for each of these days' runs: its answer, asked for once with the request the
 * run's step makes (requestOf), read as far as the last of the days needs, and cut for each into the
 * parts its run reads (the source's `handoff`). Or why there are none.
 */
export async function fetchPages(src: SourceDef, dates: string[], get: Get, pause: (ms: number) => Promise<void> = wait): Promise<{ days: { date: string; pages: Page[] }[]; error: string | null }> {
  const windows = dates.map((date): Window => ({ runId: date, fromMs: windowOf(date).fromMs, toMs: windowOf(date).toMs }));
  const last = windows.reduce((a, b) => (b.toMs > a.toMs ? b : a));
  const { url, headers } = requestOf(src, 0, {}, last);
  const enough = src.enough && ((newest: string) => src.enough!(newest, last));
  let raw: string | null = null;
  let why = "";
  let tries = 0;
  while (raw === null && tries < TRIES) {
    if (tries) await pause(5000 * tries);
    tries++;
    try {
      const res = await get(url, { headers, redirect: "follow" });
      if (res.ok) {
        raw = await readCapped(res, MAX_BYTES, enough);
      } else {
        why = `HTTP ${res.status} from ${new URL(url).host}`;
        await res.body?.cancel();
        if (res.status < 500 && res.status !== 429) break;
      }
    } catch (e) {
      why = message(e);
      if (e instanceof TooLarge) break;
    }
  }
  if (raw === null) return { days: [], error: `${src.id}: ${why}${tries > 1 ? ` (${tries} tries)` : ""}` };
  try {
    const days: { date: string; pages: Page[] }[] = [];
    for (const w of windows) {
      const pages: Page[] = [];
      for (const part of src.handoff?.(raw, w) ?? [raw]) {
        const { events } = await src.parse(part, pages.length, w);
        pages.push({ part: pages.length, raw: part, found: events.length, inWindow: events.filter((e) => startMs(e) < w.toMs && endMs(e) >= w.fromMs).length });
      }
      days.push({ date: w.runId, pages });
    }
    return { days, error: null };
  } catch (e) {
    return { days: [], error: `${src.id}: ${message(e)}` };
  }
}

/** The address a page is handed over to: the endpoint, with the source, the run's date and the part. */
export function handoffUrl(endpoint: string, source: string, date: string, part: number): string {
  const u = new URL(endpoint);
  u.searchParams.set("source", source);
  u.searchParams.set("date", date);
  u.searchParams.set("part", String(part));
  return u.toString();
}

/**
 * How the job signs in to the Worker: with the key, when one is set (a run outside GitHub); else with
 * GitHub's sign-in token, on GitHub; null when it can't.
 */
export function signInWith(vars: SignInVars): "key" | "github" | null {
  return vars.EVENTS_HANDOFF_KEY ? "key" : canAskGithub(vars) ? "github" : null;
}

/**
 * What the job hands pages over with: the key when one is set, else a token GitHub gives it now (a
 * token lasts minutes: the job asks for one for each library, just before handing its pages over).
 */
export async function handoffCredential(vars: SignInVars, get: Get): Promise<string> {
  return vars.EVENTS_HANDOFF_KEY || githubToken(vars, get);
}

/** What the Worker answers a page it kept: whether it read it at once (src/arrival.ts), and what came of it. */
export type Handed = { read: false; error?: string } | Extract<Arrival, { read: true }>;

/** What the Worker did with a library's pages, in a line for the job's log. */
export function whatCameOf(answers: Handed[]): string {
  const read = answers.filter((a): a is Extract<Handed, { read: true }> => a.read);
  const notes = answers.flatMap((a, part) => (a.error ? [`part ${part}: ${a.error}`] : []));
  if (read.length === 0) return ["kept for the morning's run (it hadn't got to this library yet)", ...notes].join("; ");
  const n = (f: (a: (typeof read)[number]) => number) => read.reduce((sum, a) => sum + f(a), 0);
  const pub = read.map((a) => a.published).filter((p) => p !== null).at(-1);
  const out = [`read as they came (the morning's run had gone past this library): ${n((a) => a.inWindow)} in the 14 days, ${n((a) => a.added)} new`];
  if (pub) out.push(pub.kept ? `the list published again, but under half of yesterday's (${pub.count}): yesterday's stays up` : `the list published again: ${pub.count} events`);
  else out.push("not published again yet (the run publishes it, or the library's last page didn't come)");
  return [...out, ...notes].join("; ");
}

/**
 * Hand a page to the Worker, signed in with `credential`: what it did with it. Throws, with the
 * Worker's answer, when it's refused.
 */
export async function handOver(post: Get, endpoint: string, credential: string, source: string, date: string, page: Page): Promise<Handed> {
  const res = await post(handoffUrl(endpoint, source, date, page.part), {
    method: "POST",
    headers: { authorization: `Bearer ${credential}`, "content-type": "application/rss+xml; charset=utf-8" },
    body: page.raw,
  });
  const answer = await res.text();
  if (!res.ok) throw new Error(`${source} part ${page.part}: the Worker said ${res.status} ${answer.slice(0, 300)}`);
  try {
    const said = JSON.parse(answer) as Partial<Handed>;
    return said.read === true ? (said as Handed) : { read: false, ...(typeof said.error === "string" ? { error: said.error } : {}) };
  } catch {
    return { read: false };
  }
}
