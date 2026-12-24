// The day's run, on the free plan: each source's each part (a page) is one step, and each step is a
// request of its own (10 ms of CPU each; waiting on the network doesn't count). One trigger makes at
// most 31 of them (Cloudflare allows 32 Worker invocations per request): up to 30 steps, then
// publish. The morning has a trigger every five minutes from 06:00 to 07:40, each going on where the
// last stopped with up to 27 steps, so a run has room for 540 steps (`morningTurn`). The libraries that refuse the Worker's requests are read
// by a GitHub job and handed over (src/handoff.ts): their steps read those pages when they're in
// before the run gets to them; pages that come later are read as they come (src/arrival.ts).
import { readCapped } from "./body";
import { takeHandoff } from "./handoff";
import { ensureSchema } from "./schema";
import { MAX_BYTES, nextPart, requestOf, SOURCE_BY_ID, SOURCES, type SourceDef, type Window } from "./sources";
import { endMs, seenAgain, startMs, storeEvents } from "./store";
import { vanParts, windowOf } from "./time";
import type { FetchLog, NormalizedEvent } from "./types";

/**
 * Raw responses are kept this long (KV), to rerun a parser without fetching again. A day's are 16 MB
 * (22 December 2026), and twice that with the sources of the 23rd: a month of them wouldn't fit in the
 * free plan's 1 GB, and with KV full the list itself couldn't be published.
 */
export const RAW_TTL = 7 * 86_400;
/** Steps in one trigger, leaving room for a publish's four (src/worker.ts, Steps) under Cloudflare's 32. */
export const MAX_STEPS = 27;
/** How long a site has to answer: one that hangs holds up the run, and the next trigger is five minutes away. */
const FETCH_MS = 25_000;
/** Pages of one list a step asks for, at most (an organizer with a show every night). */
const LIST_PAGES = 4;

export interface StepArgs {
  runId: string;
  source: string;
  part: number;
  /** A page handed over after the run went past its library, read when it came (src/arrival.ts). */
  arrived?: boolean;
}
export interface StepResult {
  /** The next part to fetch, or null. */
  next: number | null;
  log: FetchLog;
}

/**
 * Every part of a source before `part` read today, as the log says (a step that failed ends its
 * source for the day, except one list of a source read list by list: see `nextKey`).
 */
async function everyPartBefore(db: D1Database, runId: string, source: string, part: number): Promise<boolean> {
  if (part === 0) return true;
  const row = await db
    .prepare("SELECT count(DISTINCT part) AS n FROM fetch_log WHERE run_id = ?1 AND source = ?2 AND part < ?3 AND error IS NULL")
    .bind(runId, source, part)
    .first<{ n: number }>();
  return (row?.n ?? 0) === part;
}

async function writeLog(db: D1Database, l: FetchLog): Promise<void> {
  await db
    .prepare(
      `INSERT INTO fetch_log (run_id, source, part, started_at, ms, via, http_status, not_modified, bytes, raw_key, found, in_window, added, updated, error, note)
       VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15, ?16)`,
    )
    .bind(l.runId, l.source, l.part, l.startedAt, l.ms, l.via, l.httpStatus, l.notModified ? 1 : 0, l.bytes, l.rawKey, l.found, l.inWindow, l.added, l.updated, l.error, l.note)
    .run();
}

/**
 * The next lists of a source read list by list (`keys`, `perStep` a part), or null after its last. A
 * list that fails is logged, and the ones after it are still read.
 */
function nextKey(keys: string[], src: SourceDef, part: number): number | null {
  return part + 1 < Math.min(Math.ceil(keys.length / (src.perStep ?? 1)), src.maxParts) ? part + 1 : null;
}

/** One of a part's lists as it was read (a followed one's, or a page of the source's own): its events, or why not. */
interface ReadList {
  /** What the log calls it: its key, or "page 3". */
  name: string;
  status: number | null;
  raw: string;
  events: NormalizedEvent[];
  more: boolean;
  note?: string;
  error?: string;
}

/** Read one list, page after page while its source says there's more of it in the window (`again`). */
async function readList(env: Env, src: SourceDef, page: number, win: Window, name: string, key?: string): Promise<ReadList> {
  const list: ReadList = { name, status: null, raw: "", events: [], more: false };
  try {
    const { url, headers } = requestOf(src, page, env, win, key);
    let again = "";
    for (let n = 0; n < LIST_PAGES; n++) {
      const res = await fetch(url + again, { headers, redirect: "follow", signal: AbortSignal.timeout(FETCH_MS) });
      list.status = res.status;
      if (!res.ok) throw new Error(`HTTP ${res.status}${await refusal(res, env)}`);
      const raw = await readCapped(res, MAX_BYTES);
      list.raw += raw;
      const read = await src.parse(raw, page, win, env);
      list.events.push(...read.events);
      list.more = read.more;
      if (read.note) list.note = read.note;
      if (!read.again) break;
      again = read.again;
    }
  } catch (e) {
    list.error = e instanceof Error ? e.message : String(e);
  }
  return list;
}

/**
 * The lists of one part, side by side. Of a source that follows many (`keys`), one that's gone (HTTP
 * 404 or 410: a Meetup group closed, an organizer that left) or turned private (401 or 403, while the
 * ones beside it answer) has no events any more, and that's no failure: the log's note says so. Any
 * other that fails is the part's error, once the rest are in: until every list is read, what was
 * there yesterday stays up. Returns their events, and whether every one of them has more after it.
 */
async function readLists(env: Env, src: SourceDef, part: number, win: Window, lists: ReadList[], log: FetchLog): Promise<{ events: NormalizedEvent[]; more: boolean }> {
  const answered = lists.some((l) => !l.error);
  const gone = src.keys ? lists.filter((l) => l.error && (l.status === 404 || l.status === 410 || (answered && (l.status === 401 || l.status === 403)))) : [];
  const failed = lists.filter((l) => l.error && !gone.includes(l));
  // every one of several gone at once: the site changed, not they
  if (gone.length === lists.length && lists.length > 2) throw new Error(`none of ${lists.length} lists is there any more: ${gone[0].error}`);
  log.httpStatus = failed[0]?.status ?? lists.find((l) => !l.error)?.status ?? lists[0]?.status ?? null;
  const notes = [...lists.flatMap((l) => (l.note ? [l.note] : [])), ...(gone.length ? [`gone or private: ${gone.map((l) => l.name).join(", ")}`] : [])];
  if (notes.length) log.note = notes.join("; ");
  if (failed.length) log.error = `${failed.length === lists.length ? "" : `${failed.length} of ${lists.length} lists: `}${failed.map((l) => (lists.length > 1 ? `${l.name} ${l.error}` : l.error)).join("; ")}`.slice(0, 300);
  const raw = lists.map((l) => (lists.length > 1 ? `=== ${l.name}\n${l.raw}\n` : l.raw)).join("");
  log.bytes = raw.length;
  if (raw) {
    log.rawKey = `raw:${log.runId}:${src.id}:${part}`;
    await env.CACHE.put(log.rawKey, raw, { expirationTtl: RAW_TTL });
  }
  return { events: lists.flatMap((l) => l.events), more: lists.every((l) => !l.error && l.more) };
}

/**
 * What a site said when it turned a request down (Eventbrite: "NOT_AUTHORIZED", and why), from the
 * start of its answer. It goes into the step's error, which the status page and the daily check
 * show, so anything from the settings in it (a key, a token) is taken out.
 */
async function refusal(res: Response, env: Env): Promise<string> {
  let said: string;
  try {
    said = (await readCapped(res, 4096)).slice(0, 600);
  } catch {
    return "";
  }
  said = said.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
  for (const v of Object.values(env)) if (typeof v === "string" && v.length >= 8) for (const form of [v, encodeURIComponent(v)]) said = said.split(form).join("…");
  said = said.replace(/\b(token|key|apikey|api_key|secret)=[^&\s"']+/gi, "$1=…").slice(0, 160);
  return said ? `: ${said}` : "";
}

/**
 * One step: fetch a part of a source (or take the page handed over for it today), keep the raw
 * answer, read it, store what's in the window.
 */
export async function fetchStep(env: Env, args: StepArgs): Promise<StepResult> {
  const started = Date.now();
  const log: FetchLog = { runId: args.runId, source: args.source, part: args.part, startedAt: new Date(started).toISOString(), ms: 0, via: null, note: null, httpStatus: null, notModified: false, bytes: 0, rawKey: null, found: 0, inWindow: 0, added: 0, updated: 0, error: null };
  let next: number | null = null;
  let keys: string[] | null = null;
  await ensureSchema(env.DB);
  const src = SOURCE_BY_ID[args.source];
  try {
    if (!src) throw new Error("unknown source");
    await env.DB.prepare("INSERT INTO sources (id, name, kind, url, tier) VALUES (?1, ?2, ?3, ?4, ?5) ON CONFLICT(id) DO UPDATE SET name = excluded.name, kind = excluded.kind, url = excluded.url, tier = excluded.tier")
      .bind(src.id, src.name, src.kind, src.url, src.tier)
      .run();
    if (src.needs && !env[src.needs]) {
      log.error = `skipped: ${src.needs} is not set`;
      return { next: null, log };
    }
    const w = windowOf(args.runId);
    const win: Window = { runId: args.runId, fromMs: w.fromMs, toMs: w.toMs };
    // a source read list by list (each organizer followed): this part's lists, if there are any left
    const per = src.perStep ?? 1;
    keys = src.keys ? await src.keys(env, args.part) : null;
    const mine = keys?.slice(args.part * per, (args.part + 1) * per) ?? null;
    let raw: string | null = null;
    let etag: string | null = null;
    let lastModified: string | null = null;
    const store = async (events: NormalizedEvent[]) => {
      log.found = events.length;
      const inWindow = events.filter((e) => startMs(e) < win.toMs && endMs(e) >= win.fromMs);
      log.inWindow = inWindow.length;
      const stored = await storeEvents(env.DB, args.runId, inWindow);
      log.added = stored.added;
      log.updated = stored.updated;
    };
    // A library that refuses the Worker: its page as the GitHub job read it this morning, if it came.
    const handed = src.handoff ? await takeHandoff(env.CACHE, args.runId, src.id, args.part) : null;
    if (keys && mine) {
      // (none left: nothing to ask, the source is done for today)
      if (!mine.length) log.note = keys.length ? `${keys.length} read` : (src.noKeys ?? "nothing to read");
      else {
        log.via = "fetch";
        const lists = await Promise.all(mine.map((key) => readList(env, src, args.part, win, key, key)));
        await store((await readLists(env, src, args.part, win, lists, log)).events);
        next = nextKey(keys, src, args.part);
      }
    } else if (per > 1) {
      // a site's own list, several of its pages a part
      log.via = "fetch";
      const pages = Array.from({ length: per }, (_, i) => args.part * per + i);
      const lists = await Promise.all(pages.map((page) => readList(env, src, page, win, `page ${page + 1}`)));
      const read = await readLists(env, src, args.part, win, lists, log);
      await store(read.events);
      next = nextPart(src, args.part, read.more);
    } else if (handed) {
      log.via = "handoff";
      log.note = `handed over at ${handed.at ?? "an unknown time"}${args.arrived ? ", read when it came" : ""}`;
      raw = handed.raw;
    } else {
      log.via = "fetch";
      if (src.handoff) log.note = "nothing handed over for this page today: fetched directly";
      const { url, headers } = requestOf(src, args.part, env, win);
      // A single-part source answers "not changed" when it hasn't (ETag / Last-Modified).
      const single = src.maxParts === 1;
      if (single) {
        const prev = await env.DB.prepare("SELECT etag, last_modified, last_ok_run FROM sources WHERE id = ?1").bind(src.id).first<{ etag: string | null; last_modified: string | null; last_ok_run: string | null }>();
        if (prev?.etag) headers["if-none-match"] = prev.etag;
        if (prev?.last_modified) headers["if-modified-since"] = prev.last_modified;
      }
      const res = await fetch(url, { headers, redirect: "follow", signal: AbortSignal.timeout(FETCH_MS) });
      log.httpStatus = res.status;
      if (res.status === 304) {
        log.notModified = true;
        await seenAgain(env.DB, src.id, args.runId, win.fromMs);
      } else {
        if (!res.ok) throw new Error(`HTTP ${res.status}${await refusal(res, env)}`);
        raw = await readCapped(res, MAX_BYTES, src.enough && ((newest) => src.enough!(newest, win)));
      }
      if (single) {
        etag = res.headers.get("etag");
        lastModified = res.headers.get("last-modified");
      }
    }
    if (raw !== null) {
      log.bytes = raw.length;
      log.rawKey = `raw:${args.runId}:${src.id}:${args.part}`;
      await env.CACHE.put(log.rawKey, raw, { expirationTtl: RAW_TTL });
      const { events, more, note } = await src.parse(raw, args.part, win, env);
      if (note) log.note = log.note ? `${log.note}; ${note}` : note;
      await store(events);
      next = nextPart(src, args.part, more);
    }
    // The source is done for today only once its last page is read, and every page before it was.
    // Until then (a later page failed) publish keeps its events from before today (src/publish.ts):
    // otherwise everything on the pages it couldn't read would drop off the list for the day.
    const done = next === null && log.error === null && (await everyPartBefore(env.DB, args.runId, src.id, args.part));
    if (log.error) await env.DB.prepare("UPDATE sources SET last_error = ?2 WHERE id = ?1").bind(src.id, log.error).run();
    await env.DB.prepare(
      `UPDATE sources SET etag = coalesce(?3, etag), last_modified = coalesce(?4, last_modified),
         last_ok_run = CASE WHEN ?5 THEN ?2 ELSE last_ok_run END, last_error = CASE WHEN ?5 THEN NULL ELSE last_error END
       WHERE id = ?1`,
    )
      .bind(src.id, args.runId, etag, lastModified, done ? 1 : 0)
      .run();
  } catch (e) {
    log.error = (e instanceof Error ? e.message : String(e)).slice(0, 300);
    if (src && keys) next = nextKey(keys, src, args.part);
    if (src) await env.DB.prepare("UPDATE sources SET last_error = ?2 WHERE id = ?1").bind(src.id, log.error).run();
  } finally {
    log.ms = Date.now() - started;
    await writeLog(env.DB, log);
  }
  return { next, log };
}

/** What a run calls for each step: the loopback binding in production, the functions in tests. */
export interface StepRunner {
  fetchSource(args: StepArgs): Promise<StepResult>;
  /** `note`: said in the log, for a publish that isn't the morning's own (src/arrival.ts). */
  publish(args: { runId: string; note?: string }): Promise<unknown>;
}

export interface RunOptions {
  /** Steps this trigger may take (default MAX_STEPS). */
  maxSteps?: number;
  /** The morning's last trigger: publish even if steps remain (sources not reached keep yesterday's). */
  final?: boolean;
}
export interface RunResult {
  /** Steps taken by this trigger. */
  steps: number;
  /** Every source done. */
  done: boolean;
  /** This trigger published the run. */
  published: boolean;
}
type Cursor = { source: string; part: number } | null;

/** After a source's last part: the next source's first, or null when it was the last one. */
function after(source: string): Cursor {
  const i = SOURCES.findIndex((s) => s.id === source);
  const next = i < 0 ? undefined : SOURCES[i + 1];
  return next ? { source: next.id, part: 0 } : null;
}

/**
 * Which of the morning's crons (every five minutes from 13:00 to 14:55 UTC) take a turn at the run:
 * those at 06:xx and 07:xx in Vancouver, all of them while B.C. keeps UTC-7. The run publishes as soon
 * as every source is done (about 170 steps, some two seconds each: at about half past six); from
 * 14:40 UTC on, whatever it has.
 * (Until 2 December 2026 only the three at 06:xx ran: that morning the run needed more than their
 * 90 steps, and Eventbrite and Ticketmaster, the last two sources, weren't read. Until 23 December
 * they were 20 minutes apart: with 91 steps the list was out at 07:01.)
 */
export function morningTurn(scheduledTime: number): { runs: boolean; last: boolean } {
  const hour = vanParts(scheduledTime).hour;
  const utc = new Date(scheduledTime);
  return { runs: hour === 6 || hour === 7, last: utc.getUTCHours() === 14 && utc.getUTCMinutes() >= 40 };
}

/**
 * One trigger of the morning's run: every source, part after part, from where the last trigger
 * stopped (table `runs`), at most `maxSteps` steps; then, once every source is done (or on the
 * last trigger), publish. A step that fails is logged and skipped. A published run does nothing more.
 */
export async function runDay(steps: StepRunner, db: D1Database, runId: string, opts: RunOptions = {}): Promise<RunResult> {
  const max = opts.maxSteps ?? MAX_STEPS;
  await ensureSchema(db);
  const now = new Date().toISOString();
  await db.prepare("INSERT INTO runs (run_id, next_source, next_part, started_at) VALUES (?1, ?2, 0, ?3) ON CONFLICT(run_id) DO NOTHING")
    .bind(runId, SOURCES[0]?.id ?? null, now)
    .run();
  const row = (await db.prepare("UPDATE runs SET triggers = triggers + 1 WHERE run_id = ?1 RETURNING next_source, next_part, published_at").bind(runId).first<{ next_source: string | null; next_part: number | null; published_at: string | null }>())!;
  if (row.published_at) return { steps: 0, done: true, published: false };
  let at: Cursor = row.next_source ? { source: row.next_source, part: row.next_part ?? 0 } : null;
  let n = 0;
  while (at && n < max) {
    n++;
    let next: number | null = null;
    try {
      next = (await steps.fetchSource({ runId, source: at.source, part: at.part })).next;
    } catch {
      // (the step logs its own failures; one that couldn't even start ends this source for today)
    }
    at = next !== null ? { source: at.source, part: next } : after(at.source);
    await db.prepare("UPDATE runs SET next_source = ?2, next_part = ?3, steps = steps + 1 WHERE run_id = ?1").bind(runId, at?.source ?? null, at?.part ?? null).run();
  }
  const done = at === null;
  if (!done && !opts.final) return { steps: n, done, published: false };
  await steps.publish({ runId });
  await db.prepare("UPDATE runs SET published_at = ?2 WHERE run_id = ?1").bind(runId, new Date().toISOString()).run();
  return { steps: n, done, published: true };
}
