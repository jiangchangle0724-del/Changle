/** C56: anonymous registry rows; quota state never leaves the account database. */
import type { Db } from "./chunks";
import type { ResearchRow, ResearchQuery } from "./research-schema";

export const USAGE_EVENTS = ["vault-opened", "import-saved", "sort-done", "lines-opened", "ask", "budget-set", "goal-set", "review-opened", "report-opened", "export-done", "feedback-sent", "signup", "survey-done", "research-joined", "research-left"] as const;
export type UsageEvent = typeof USAGE_EVENTS[number];
export type Usage = { day: string; event: UsageEvent; source: string; n: number };
export type Feedback = { day: string; text: string; contact: string; lang: "zh" | "en"; version: string };
export type RegistryWork = { kind: "usage"; rows: Usage[] } | { kind: "feedback"; row: Feedback } | { kind: "owner" } | {kind:"research-delete";id:string} | {kind:"research-send";id:string;revision:number;rows:ResearchRow[]} | {kind:"research-report";query:ResearchQuery} | { kind: "inbox-set"; hash: string; account: string; key: string } | { kind: "inbox-forget"; account: string };
export const utcDay = (now: number): string => new Date(now).toISOString().slice(0, 10);
export const sourceOf = (value: unknown): string => typeof value === "string" && /^[A-Za-z0-9-]{1,20}$/.test(value) ? value : "";

export function usageTables(db: Db): void {
  // No index on n: adding a count writes exactly one row, including an existing row.
  db.sql.exec('CREATE TABLE IF NOT EXISTS usage (day TEXT NOT NULL, event TEXT NOT NULL, source TEXT NOT NULL, n INTEGER NOT NULL, PRIMARY KEY (day, event, source)) WITHOUT ROWID');
  db.sql.exec('CREATE TABLE IF NOT EXISTS feedback (id INTEGER PRIMARY KEY, day TEXT NOT NULL, text TEXT NOT NULL, contact TEXT NOT NULL, lang TEXT NOT NULL, version TEXT NOT NULL)');
  db.sql.exec('CREATE INDEX IF NOT EXISTS feedback_by_day ON feedback (day)');
}
/** UTC calendar months, clamped at month end. Retain a row through its anniversary day. */
export function monthsAgo(now: number, months: number): string {
  const date = new Date(now);
  const end = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() - months + 1, 0));
  return utcDay(Date.UTC(end.getUTCFullYear(), end.getUTCMonth(), Math.min(date.getUTCDate(), end.getUTCDate())));
}
export function pruneUsage(db: Db, now: number): void {
  usageTables(db);
  db.sql.exec('DELETE FROM usage WHERE day < ?', monthsAgo(now, 13));
  db.sql.exec('DELETE FROM feedback WHERE day < ?', monthsAgo(now, 24));
}
export function addUsage(db: Db, rows: readonly Usage[]): void {
  usageTables(db);
  db.atomically(() => {
    for (const row of rows) db.sql.exec('INSERT INTO usage (day, event, source, n) VALUES (?, ?, ?, ?) ON CONFLICT (day, event, source) DO UPDATE SET n = n + excluded.n', row.day, row.event, row.source, row.n);
  });
}
export function addFeedback(db: Db, row: Feedback): void {
  usageTables(db);
  db.sql.exec('INSERT INTO feedback (day, text, contact, lang, version) VALUES (?, ?, ?, ?, ?)', row.day, row.text, row.contact, row.lang, row.version);
}
export function ownerView(db: Db, now: number): { usage: Usage[]; feedback: Feedback[] } {
  usageTables(db);
  const from = utcDay(now - 29 * 86_400_000), to = utcDay(now);
  const usage = db.sql.exec('SELECT day, event, source, n FROM usage WHERE day >= ? AND day <= ? ORDER BY day, event, source', from, to).toArray() as Usage[];
  const feedback = db.sql.exec('SELECT day, text, contact, lang, version FROM feedback WHERE day >= ? AND day <= ? ORDER BY id DESC LIMIT 200', monthsAgo(now, 24), to).toArray() as Feedback[];
  return { usage, feedback };
}
/** Only totals beside sessions, for abuse prevention, never event names or sources. */
export function tidyUsageLimits(db: Db): void {
  if (db.sql.exec("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'usage_limits'").toArray().length) db.sql.exec('DELETE FROM usage_limits WHERE session NOT IN (SELECT id FROM sessions)');
}
function quota(db: Db, session: string, now: number): { day: string; usage: number; feedback: number } {
  db.sql.exec('CREATE TABLE IF NOT EXISTS usage_limits (session TEXT PRIMARY KEY, day TEXT NOT NULL, usage INTEGER NOT NULL, feedback INTEGER NOT NULL)');
  db.sql.exec('DELETE FROM usage_limits WHERE session NOT IN (SELECT id FROM sessions)');
  const row = db.sql.exec('SELECT day, usage, feedback FROM usage_limits WHERE session = ?', session).toArray()[0];
  const day = utcDay(now);
  return row && String(row.day) >= day ? { day: String(row.day), usage: Number(row.usage), feedback: Number(row.feedback) } : { day, usage: 0, feedback: 0 };
}
function saveQuota(db: Db, session: string, held: {day: string; usage: number; feedback: number}): void {
  db.sql.exec('INSERT INTO usage_limits (session, day, usage, feedback) VALUES (?, ?, ?, ?) ON CONFLICT (session) DO UPDATE SET day = excluded.day, usage = excluded.usage, feedback = excluded.feedback', session, held.day, held.usage, held.feedback);
}
/** A singleton anti-replay flag, with neither day nor source. */
export function signupReady(db: Db, first: boolean): void {
  db.sql.exec('CREATE TABLE IF NOT EXISTS usage_signup (one INTEGER PRIMARY KEY CHECK (one = 1), ready INTEGER NOT NULL)');
  db.sql.exec('INSERT OR IGNORE INTO usage_signup (one, ready) VALUES (1, ?)', first ? 1 : 0);
}
export function takeUsage(db: Db, session: string, body: Record<string, unknown>, now: number): Usage[] {
  return db.atomically(() => {
    const held = quota(db, session, now);
    const rows: Usage[] = [];
    for (const event of USAGE_EVENTS) {
      const asked = body[event];
      if (typeof asked !== "number" || !Number.isSafeInteger(asked) || asked < 1) continue;
      let n = Math.min(asked, Math.max(0, 1000 - held.usage));
      if (n === 0) continue;
      if (event === "signup") {
        if (!db.sql.exec("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'usage_signup'").toArray().length) continue;
        if (db.sql.exec('SELECT ready FROM usage_signup WHERE one = 1').toArray()[0]?.ready !== 1) continue;
        n = 1;
        db.sql.exec('UPDATE usage_signup SET ready = 0 WHERE one = 1');
      }
      rows.push({day: utcDay(now), event, source: event === "signup" ? sourceOf(body.from) : "", n});
      held.usage += n;
    }
    if (rows.length > 0) saveQuota(db, session, held);
    return rows;
  });
}
export function feedbackOf(body: Record<string, unknown>, now: number): Feedback | null {
  const { text, contact = "", lang, version } = body;
  if (typeof text !== "string" || text.trim().length < 1 || text.length > 1000 || typeof contact !== "string" || contact.length > 100 || (lang !== "zh" && lang !== "en") || typeof version !== "string" || !/^[A-Za-z0-9.+_-]{1,64}$/.test(version)) return null;
  return { day: utcDay(now), text: text.trim(), contact: contact.trim(), lang, version };
}
export function takeFeedback(db: Db, session: string, now: number): boolean {
  return db.atomically(() => {
    const held = quota(db, session, now);
    if (held.feedback >= 5) return false;
    held.feedback++;
    saveQuota(db, session, held);
    return true;
  });
}
