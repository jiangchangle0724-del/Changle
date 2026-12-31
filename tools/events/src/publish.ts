// Publish: the next 14 days, from the database to one JSON in KV that the page and the API read.
// Cancelled ones are left out, and so is anything its source stopped listing today. A source that
// failed today, or didn't get to its last page, keeps its events from before today (its
// sources.last_ok_run is today's run only once every page of it was read: src/run.ts). A run that
// comes out with less than half of yesterday's is not published: yesterday's stays up and the log
// says why. The page is never empty. One event listed by several sources is published once, with
// the others' links (src/merge.ts). A pass, a package, a listing over a year or one with no name is
// held back, and an end before its start dropped (src/quality.ts); the log's note says how many.
import { storedLabels, withCareer } from "./career";
import { keepEdition } from "./edition";
import { LANGS } from "./evs";
import { stageWords, withFilmName } from "./films";
import { gameInChinese } from "./games";
import { withName } from "./kind";
import { withMusic } from "./music";
import { inRegion } from "./geo";
import { mergeDuplicates } from "./merge";
import { gate, heldNote, placeShown } from "./quality";
import { ensureSchema } from "./schema";
import { SOURCE_BY_ID } from "./sources";
import { windowOf } from "./time";
import type { Area, Category, EventStatus, Lang, PublicEvent, Published, Tag } from "./types";

export const LIVE_KEY = "events:live";
export const STATUS_KEY = "status";
/** The last publish's merges (src/merge.ts), each with why: shown by /go/api/status to check them. */
export const MERGES_KEY = "events:merges";

interface Row {
  id: string;
  source: string;
  title: string;
  title_zh: string | null;
  summary_zh: string | null;
  summary_en: string | null;
  start_at: string;
  end_at: string | null;
  all_day: number;
  time_tbd: number;
  status: EventStatus;
  venue_name: string | null;
  venue_address: string | null;
  venue_area: Area | null;
  venue_area_check: number | null;
  venue_lat: number | null;
  venue_lon: number | null;
  category: Category | null;
  category_by: string | null;
  source_categories: string | null;
  tags: string;
  price_min: number | null;
  is_free: number | null;
  online: number;
  lang: Lang | null;
  url: string;
  image_url: string | null;
  featured: number;
  updated_at: string;
}

export interface PublishResult {
  runId: string;
  count: number;
  previous: number;
  kept: boolean;
}

/** The second half of a publish: what the first found, as JSON, and what it needs to know. */
export interface Found {
  runId: string;
  from: string;
  to: string;
  /** The events that passed the last look, a JSON list. */
  events: string;
  /** How many the list that's up has. */
  previous: number;
}

export interface PutOut {
  count: number;
  /** Less than half of what's up: that stays. */
  kept: boolean;
  /** Listings merged into another. */
  merged: number;
  /** What went wrong with the editions, if anything: the pages show the list before. */
  behind: string | null;
}

/** What comes after the list is stored: its editions for the pages (src/edition.ts), given the list as stored. */
export type Editions = (json: string) => Promise<unknown>;

/**
 * One event listed by several sources published once, the list stored, its editions made. A step of
 * its own (the Worker's, src/worker.ts), and so is each edition: with 1,000 events and more, reading
 * the database, merging and wording them in one took three times what a step has.
 */
export async function putOut(env: Pick<Env, "CACHE">, f: Found, editions: Editions = (json) => Promise.all(LANGS.map((lang) => keepEdition(env, lang, json)))): Promise<PutOut> {
  const { events, merges } = mergeDuplicates(JSON.parse(f.events) as PublicEvent[]);
  // Yesterday had a real list and today has under half of it: something broke. Keep yesterday's.
  if (f.previous >= 20 && events.length < f.previous / 2) return { count: events.length, kept: true, merged: merges.length, behind: null };
  const out: Published = { runId: f.runId, generatedAt: new Date().toISOString(), from: f.from, to: f.to, count: events.length, events };
  const json = JSON.stringify(out);
  await env.CACHE.put(LIVE_KEY, json);
  await env.CACHE.put(MERGES_KEY, JSON.stringify({ runId: f.runId, merges }));
  // (one that fails leaves the pages on the list before: said in the log, seen by the daily check)
  let behind: string | null = null;
  await editions(json).catch((e: unknown) => (behind = `the pages' editions: ${e instanceof Error ? e.message : String(e)}`));
  return { count: events.length, kept: false, merged: merges.length, behind };
}

/** Its Chinese, a game by its teams' (src/games.ts), a film by the name it's known by and three words of the stage put right (src/films.ts). */
function inGoodChinese(e: PublicEvent): PublicEvent {
  const game = gameInChinese(e.title);
  if (game) return { ...e, titleZh: game };
  if (!e.titleZh) return e;
  const film = withFilmName(e.id.slice(0, e.id.indexOf(":")), e.category, e);
  return { ...film, titleZh: stageWords(film.titleZh!, e.title), summaryZh: film.summaryZh && stageWords(film.summaryZh, e.title) };
}

/**
 * `note`: said in the log's publish row (a publish later in the day: src/arrival.ts). `finish`: the
 * second half, a step of its own in the Worker.
 */
export async function publish(env: Env, runId: string, note: string | null = null, finish: (f: Found) => Promise<PutOut> = (f) => putOut(env, f)): Promise<PublishResult> {
  const started = Date.now();
  await ensureSchema(env.DB);
  const w = windowOf(runId);
  const { results } = await env.DB.prepare(
    `SELECT e.id, e.source, e.title, e.title_zh, e.summary_zh, e.summary_en, e.start_at, e.end_at, e.all_day, e.time_tbd, e.status,
            v.name AS venue_name, v.address AS venue_address, v.area AS venue_area, v.area_check AS venue_area_check, v.lat AS venue_lat, v.lon AS venue_lon,
            e.category, e.category_by, e.source_categories, e.tags, e.price_min, e.is_free, e.online, e.lang, e.url, e.image_url, e.featured, e.updated_at
       FROM events e
       LEFT JOIN venues v ON v.id = e.venue_id
       LEFT JOIN sources s ON s.id = e.source
      WHERE e.start_utc < ?2 AND e.end_utc >= ?1
        AND e.status != 'cancelled' AND e.visibility = 'live' AND e.duplicate_of IS NULL
        AND (e.last_seen = ?3 OR s.last_ok_run IS NOT ?3)
      ORDER BY e.featured DESC, e.start_utc, e.title`,
  )
    .bind(w.fromMs, w.toMs, runId)
    .all<Row>();
  const listed: PublicEvent[] = results.map((r) => ({
    id: r.id,
    title: r.title,
    titleZh: r.title_zh,
    summaryZh: r.summary_zh,
    summaryEn: r.summary_en,
    start: r.start_at,
    end: r.end_at,
    allDay: !!r.all_day,
    timeTBD: !!r.time_tbd,
    status: r.status,
    ...placeShown(r.venue_name, r.venue_address),
    area: r.venue_area,
    areaCheck: !!r.venue_area_check,
    // one nobody gave a category: what its name says, if it says (src/kind.ts); then
    // about work, by its name or its source's labels: 求职就业, whatever the AI chose (src/career.ts)
    // and music, by the source's label, the name, the place and the hour (src/music.ts)
    category: withMusic(withCareer(withName(r.category, r.title, r.category_by, r.title_zh, r.start_at), r.title, storedLabels(r.source_categories), r.category_by), r.title, storedLabels(r.source_categories), r.venue_name, r.start_at, r.all_day === 1, r.end_at),
    tags: JSON.parse(r.tags) as Tag[],
    priceMin: r.price_min,
    isFree: r.is_free == null ? null : !!r.is_free,
    lang: r.lang,
    url: r.url,
    imageUrl: r.image_url,
    sourceName: SOURCE_BY_ID[r.source]?.name ?? r.source,
    featured: !!r.featured,
    updatedAt: r.updated_at,
    // on a screen only (a library's Zoom class), not one that can be watched too: the last look decides (src/quality.ts)
    ...(r.online && !r.venue_name ? { online: true as const } : {}),
    // where it is, for the map: only a point inside the region (src/geo.ts)
    ...(r.venue_lat != null && r.venue_lon != null && inRegion(r.venue_lat, r.venue_lon) ? { lat: r.venue_lat, lon: r.venue_lon } : {}),
  })).map((e) => inGoodChinese(e));
  // the last look: no pass, no package, nothing without a name or running more than a year (src/quality.ts)
  const { events: passed, held } = gate(listed);
  // how many the list that's up has: the last publish that was written (its log row; reading the
  // list itself back would take a sixth of the step's 10 ms of CPU)
  const last = await env.DB.prepare("SELECT found FROM fetch_log WHERE source = 'publish' AND error IS NULL ORDER BY id DESC LIMIT 1").first<{ found: number }>();
  const previous = last?.found ?? 0;
  const { count, kept, merged, behind } = await finish({ runId, from: w.from, to: w.to, events: JSON.stringify(passed), previous });
  await env.DB.prepare(
    `INSERT INTO fetch_log (run_id, source, part, started_at, ms, found, in_window, error, note) VALUES (?1, 'publish', 0, ?2, ?3, ?4, ?4, ?5, ?6)`,
  )
    .bind(
      runId,
      new Date(started).toISOString(),
      Date.now() - started,
      count,
      kept ? `kept yesterday's ${previous}: today had only ${count}` : null,
      [note, behind, merged ? `${merged} listed twice, published once` : null, heldNote(held)].filter(Boolean).join("; ") || null,
    )
    .run();
  return { runId, count, previous, kept };
}
