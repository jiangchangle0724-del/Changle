/** C57: personal answers stay in VaultDO; registry receives independent count deltas only. */
import { newId } from "../core/ids";
import type { Db } from "./chunks";
import { answerCounts, totalsOf, type Answers, type Count, type SurveyTotals } from "./survey-schema";
export type PendingSurvey = { id: string; counts: Count[] };
const DAY = 86_400_000;

function tables(db: Db): void {
  db.sql.exec('CREATE TABLE IF NOT EXISTS survey (one INTEGER PRIMARY KEY CHECK (one = 1), answers TEXT NOT NULL, day TEXT, invitation TEXT NOT NULL, later INTEGER NOT NULL)');
  db.sql.exec('CREATE TABLE IF NOT EXISTS survey_pending (one INTEGER PRIMARY KEY CHECK (one = 1), id TEXT NOT NULL, counts TEXT NOT NULL)');
}
export function surveyOf(db: Db): { answers: Answers; day: string | null; invitation: string; later: number } {
  tables(db);
  const row = db.sql.exec('SELECT answers, day, invitation, later FROM survey WHERE one = 1').toArray()[0];
  return row ? { answers: JSON.parse(String(row.answers)) as Answers, day: row.day === null ? null : String(row.day), invitation: String(row.invitation), later: Number(row.later) } : { answers: {}, day: null, invitation: "", later: 0 };
}
export function invitationDue(made: number, imports: number, invitation: string, later: number, now: number): boolean {
  return invitation !== "never" && now >= later && (imports >= 2 || now >= made + 14 * DAY);
}
export function inviteSurvey(db: Db, choice: "answer" | "later" | "never", now: number): void {
  const kept = surveyOf(db);
  db.sql.exec('INSERT INTO survey (one, answers, day, invitation, later) VALUES (1, ?, ?, ?, ?) ON CONFLICT (one) DO UPDATE SET invitation = excluded.invitation, later = excluded.later', JSON.stringify(kept.answers), kept.day, choice === "later" ? "later" : "never", choice === "later" ? now + 7 * DAY : 0);
}
/** Caller retries an outstanding delta before accepting another mutation. No raw answers enter the registry. */
export function saveSurvey(db: Db, answers: Answers, now: number, deleting = false): boolean {
  tables(db);
  return db.atomically(() => {
    if (pendingSurvey(db)) return false;
    const before = surveyOf(db);
    const deltas = new Map<string, Count>();
    for (const row of [...answerCounts(before.answers, -1), ...answerCounts(answers, 1)]) {
      const key = JSON.stringify([row.question, row.answer]);
      deltas.set(key, {...row, n: (deltas.get(key)?.n ?? 0) + row.n});
    }
    const counts = [...deltas.values()].filter(c => c.n !== 0);
    if (counts.length) db.sql.exec('INSERT INTO survey_pending (one, id, counts) VALUES (1, ?, ?)', newId(), JSON.stringify(counts));
    db.sql.exec('INSERT INTO survey (one, answers, day, invitation, later) VALUES (1, ?, ?, ?, 0) ON CONFLICT (one) DO UPDATE SET answers = excluded.answers, day = excluded.day, invitation = excluded.invitation, later = 0', JSON.stringify(answers), deleting ? null : new Date(now).toISOString().slice(0,10), "never");
    return true;
  });
}
export function pendingSurvey(db: Db): PendingSurvey | null {
  if (!db.sql.exec("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'survey_pending'").toArray().length) return null;
  const row = db.sql.exec('SELECT id, counts FROM survey_pending WHERE one = 1').toArray()[0];
  return row ? { id: String(row.id), counts: JSON.parse(String(row.counts)) as Count[] } : null;
}
export function surveyDelivered(db: Db, id: string): void {
  db.sql.exec('DELETE FROM survey_pending WHERE id = ?', id);
}
function registryTables(db: Db): void {
  db.sql.exec('CREATE TABLE IF NOT EXISTS survey_totals (question TEXT NOT NULL, answer TEXT NOT NULL, n INTEGER NOT NULL, PRIMARY KEY (question, answer)) WITHOUT ROWID');
  // Random delivery receipts only: no person, answers, date, or link between successive edits.
  // Retained so even an uncertain/late RPC replay cannot apply a delta twice.
  db.sql.exec('CREATE TABLE IF NOT EXISTS survey_receipts (id TEXT PRIMARY KEY) WITHOUT ROWID');
}
export function addSurvey(db: Db, work: PendingSurvey): void {
  registryTables(db);
  db.atomically(() => {
    if (db.sql.exec('SELECT 1 FROM survey_receipts WHERE id = ?', work.id).toArray().length) return;
    for (const row of work.counts) {
      db.sql.exec('INSERT INTO survey_totals (question, answer, n) VALUES (?, ?, ?) ON CONFLICT (question, answer) DO UPDATE SET n = n + excluded.n', row.question, row.answer, row.n);
      const n = Number(db.sql.exec('SELECT n FROM survey_totals WHERE question = ? AND answer = ?', row.question, row.answer).toArray()[0]?.n);
      // Below zero means the totals lost a count somewhere (a deletion that couldn't wait for them): it stays at zero
      // rather than refusing every later change, so nobody is ever kept from changing or deleting their answers.
      if (n < 0) console.error("moneylens: a survey total went below zero and was set to zero");
      if (n <= 0) db.sql.exec('DELETE FROM survey_totals WHERE question = ? AND answer = ?', row.question, row.answer);
    }
    db.sql.exec('INSERT INTO survey_receipts (id) VALUES (?)', work.id);
  });
}
export function surveyTotals(db: Db): SurveyTotals {
  registryTables(db);
  return totalsOf(db.sql.exec('SELECT question, answer, n FROM survey_totals ORDER BY question, answer').toArray() as Count[]);
}
