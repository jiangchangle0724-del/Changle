// The Worker applies migrations/ itself, in order and once each, before a run touches the database:
// nothing to do by hand after a deploy. Never edit a migration that has gone out; add the next one.
import m0001 from "../migrations/0001_init.sql";
import m0002 from "../migrations/0002_runs.sql";
import m0003 from "../migrations/0003_fetch_via.sql";
import m0004 from "../migrations/0004_zh.sql";
import m0005 from "../migrations/0005_twins.sql";
import m0006 from "../migrations/0006_eventbrite.sql";
import m0007 from "../migrations/0007_submissions.sql";
import m0008 from "../migrations/0008_ai_retry.sql";
import m0009 from "../migrations/0009_ai_retry_names.sql";
import m0010 from "../migrations/0010_meetup.sql";
import m0011 from "../migrations/0011_eventbrite_venues.sql";
import m0012 from "../migrations/0012_ai_reads.sql";
import m0013 from "../migrations/0013_venue_geo.sql";
import m0014 from "../migrations/0014_music_categories.sql";
import m0015 from "../migrations/0015_ai_concerts.sql";
import m0016 from "../migrations/0016_known_places.sql";
import m0017 from "../migrations/0017_saved.sql";
import m0018 from "../migrations/0018_eventbrite_organizers.sql";
import m0019 from "../migrations/0019_units.sql";
import m0020 from "../migrations/0020_submissions_day.sql";
import m0021 from "../migrations/0021_settled.sql";

const MIGRATIONS: [name: string, sql: string][] = [
  ["0001_init", m0001],
  ["0002_runs", m0002],
  ["0003_fetch_via", m0003],
  ["0004_zh", m0004],
  ["0005_twins", m0005],
  ["0006_eventbrite", m0006],
  ["0007_submissions", m0007],
  ["0008_ai_retry", m0008],
  ["0009_ai_retry_names", m0009],
  ["0010_meetup", m0010],
  ["0011_eventbrite_venues", m0011],
  ["0012_ai_reads", m0012],
  ["0013_venue_geo", m0013],
  ["0014_music_categories", m0014],
  ["0015_ai_concerts", m0015],
  ["0016_known_places", m0016],
  ["0017_saved", m0017],
  ["0018_eventbrite_organizers", m0018],
  ["0019_units", m0019],
  ["0020_submissions_day", m0020],
  ["0021_settled", m0021],
];

/** The statements in a migration file (comments dropped, split at the semicolons). */
export function statements(sql: string): string[] {
  return sql
    .split("\n")
    .map((line) => line.replace(/--.*$/, ""))
    .join("\n")
    .split(";")
    .map((s) => s.trim())
    .filter(Boolean);
}

export async function ensureSchema(db: D1Database): Promise<void> {
  await db.prepare("CREATE TABLE IF NOT EXISTS schema_migrations (name TEXT PRIMARY KEY, applied_at TEXT NOT NULL)").run();
  const done = new Set((await db.prepare("SELECT name FROM schema_migrations").all<{ name: string }>()).results.map((r) => r.name));
  for (const [name, sql] of MIGRATIONS) {
    if (done.has(name)) continue;
    await db.batch([
      ...statements(sql).map((s) => db.prepare(s)),
      db.prepare("INSERT INTO schema_migrations (name, applied_at) VALUES (?, ?)").bind(name, new Date().toISOString()),
    ]);
  }
}
