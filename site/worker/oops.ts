/**
 * What went wrong on people's pages (src/lib/oopsSend.ts): an error, a page that stood still, one the phone
 * closed on somebody. One row for each kind of problem, how often on which day, on which pages and browsers.
 * Nothing says who it was: no address, account or phone, and whatever a person may have typed is taken out of the
 * message before it is kept. The back office lists them (src/account/AdminOops.tsx).
 */
import type { Reply } from "./hub";

const KINDS = ["error", "promise", "screen", "file", "freeze", "killed", "webgl", "copy"];
/** what "copy" says, and nothing else: the address somebody opened a copy of the site at (src/lib/address.ts) */
const HOST = /^(?=.{4,253}$)[a-z0-9-]+(\.[a-z0-9-]+)+$/;
/** how long one is remembered, and how many kinds at most (the ones seen longest ago go first) */
const DAYS = 60;
const MOST = 200;
/** names a tally keeps; the rest are "other" */
const NAMES = 12;
const calendar = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Vancouver" });
const before = (day: string, n: number) => new Date(Date.parse(day) - n * 86_400_000).toISOString().slice(0, 10);

// ten minutes' allowance, for one address and for everybody, and the day's (no address goes into the database)
const counters = new WeakMap<SqlStorage, { until: number; counts: Map<string, number>; all: number; day: string; whole: number }>();
const A_DAY = 3000;

export function oopsSchema(sql: SqlStorage) {
  sql.exec(`CREATE TABLE IF NOT EXISTS oops (
    id TEXT PRIMARY KEY, k TEXT NOT NULL, m TEXT NOT NULL, s TEXT NOT NULL, w TEXT NOT NULL, b TEXT NOT NULL, v TEXT NOT NULL,
    first INTEGER NOT NULL, last INTEGER NOT NULL)`);
  sql.exec(`CREATE TABLE IF NOT EXISTS oops_days (day TEXT NOT NULL, id TEXT NOT NULL, n INTEGER NOT NULL, PRIMARY KEY (day, id))`);
  counters.set(sql, { until: 0, counts: new Map(), all: 0, day: "", whole: 0 });
}

/**
 * A browser's own messages are plain English, a name or a line somebody typed can only be inside quotation marks or in
 * another script. What is quoted stays when it is a word of the code's (reading 'length'), the rest goes, and so do
 * addresses, emails, codes and long numbers.
 */
export function scrub(text: string, max: number): string {
  return text
    .replace(/^.*is not valid JSON.*$/gm, "not valid JSON")
    // (the quotation mark in "can't" opens nothing)
    .replace(/(?<!\w)(["'“‘`])((?:(?!\1)[^\n”’]){0,400}?)(\1|”|’)(?!\w)/g, (all, _q, inside: string) => (/^[\w$.-]{0,40}$/.test(inside) ? all : "'…'"))
    .replace(/(https?|wss?|blob|capacitor):\/\/[^\s/)]*/g, "")
    .replace(/\?[^\s):]*/g, "")
    .replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, "…")
    .replace(/\/(t|tv|dj|u|chat|join)\/[\w-]+/g, "/$1/…")
    .replace(/[^\x20-\x7e\n…]+/g, "…")
    .replace(/\d{7,}/g, "#")
    .trim()
    .slice(0, max);
}

/** Its file, without what changes from one version to the next: "Draw-BxYz12ab.js:1:2345" is Draw.js. */
export const fileOf = (stack: string) =>
  (/([\w.-]+?)(?:-[\w-]{8})?\.(m?js|css)\b/.exec(stack.split("\n")[0] ?? "") ?? []).slice(1, 3).join(".");

/** The same message from the same file is one problem; a page that stood still or was closed is one for each place, a copy of the site one for each address. */
function idOf(k: string, m: string, s: string, w: string) {
  const sig = k === "freeze" || k === "killed" || k === "webgl" ? `${k}|${w}` : k === "file" ? k : k === "copy" ? `${k}|${m}` : `${k === "promise" ? "error" : k}|${m.replace(/\d+/g, "#").slice(0, 160)}|${fileOf(s)}`;
  let h = 0x811c9dc5;
  for (let i = 0; i < sig.length; i++) h = Math.imul(h ^ sig.charCodeAt(i), 0x01000193) >>> 0;
  return h.toString(36);
}

const tally = (json: unknown, name: string) => {
  const names = JSON.parse(String(json ?? "{}")) as Record<string, number>;
  const key = name in names || Object.keys(names).length < NAMES ? name : "other";
  names[key] = (names[key] ?? 0) + 1;
  return JSON.stringify(names);
};
const plain = (x: unknown, ok: RegExp, or: string) => (typeof x === "string" && ok.test(x) ? x : or);
// index.ts otherwise serializes the reply as JSON. Workers turns an empty buffer into a null body on 204.
const empty = (): Reply => ({ status: 204, bytes: new ArrayBuffer(0) });

export function recordOops(sql: SqlStorage, ip: string, body: Record<string, unknown>, now = Date.now()): Reply {
  const k = KINDS.find((x) => x === body.k);
  if (!k || typeof body.m !== "string" || (k === "copy" && !HOST.test(body.m))) return empty();
  const m = k === "copy" ? body.m : scrub(body.m.slice(0, 2000), 240) || k;
  const s = typeof body.s === "string" ? scrub(body.s.slice(0, 4000), 900) : "";
  const w = plain(body.w, /^[a-z0-9/-]{1,60}$/, "other");
  const b = plain(body.b, /^[\w .?]{1,40}$/, "?");
  const v = plain(body.v, /^[\w-]{1,24}$/, "?");

  const c = counters.get(sql)!;
  if (now > c.until) Object.assign(c, { until: now + 600_000, all: 0 }), c.counts.clear();
  const mine = c.counts.get(ip) ?? 0;
  const day = calendar.format(now);
  if (mine >= 20 || c.all >= 300 || (day === c.day && c.whole >= A_DAY)) return empty();
  c.counts.set(ip, mine + 1);
  c.all++;
  c.whole = day === c.day ? c.whole + 1 : 1;

  const id = idOf(k, m, s, w);
  const old = sql.exec(`SELECT w, b, v FROM oops WHERE id = ?`, id).toArray()[0];
  if (old) sql.exec(`UPDATE oops SET m = ?, s = CASE WHEN ? = '' THEN s ELSE ? END, w = ?, b = ?, v = ?, last = ? WHERE id = ?`, m, s, s, tally(old.w, w), tally(old.b, b), tally(old.v, v), now, id);
  else sql.exec(`INSERT INTO oops (id, k, m, s, w, b, v, first, last) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`, id, k, m, s, tally(null, w), tally(null, b), tally(null, v), now, now);
  sql.exec(`INSERT INTO oops_days (day, id, n) VALUES (?, ?, 1) ON CONFLICT (day, id) DO UPDATE SET n = n + 1`, day, id);
  if (!old || day !== c.day) {
    c.day = day;
    sql.exec(`DELETE FROM oops WHERE last < ? OR id NOT IN (SELECT id FROM oops ORDER BY last DESC LIMIT ?)`, now - DAYS * 86_400_000, MOST);
    sql.exec(`DELETE FROM oops_days WHERE day < ? OR id NOT IN (SELECT id FROM oops)`, before(day, DAYS));
  }
  return empty();
}

export type Trouble = { id: string; k: string; m: string; s: string; w: Record<string, number>; b: Record<string, number>; v: Record<string, number>; first: number; last: number; /** in the last fourteen days, the oldest first */ days: number[] };

/** The problems of the last two weeks, the latest first; `late`: how often a file of the site's didn't come (an update, or no signal), which sees to itself. */
export function oopsReport(sql: SqlStorage, now: number): { problems: Trouble[]; late: number } {
  const today = calendar.format(now);
  const days = Array.from({ length: 14 }, (_, i) => before(today, 13 - i));
  const counts = new Map<string, number[]>();
  for (const r of sql.exec(`SELECT day, id, n FROM oops_days WHERE day >= ?`, days[0]).toArray()) {
    const id = String(r.id);
    if (!counts.has(id)) counts.set(id, days.map(() => 0));
    const at = days.indexOf(String(r.day));
    if (at >= 0) counts.get(id)![at] += Number(r.n);
  }
  const all = sql.exec(`SELECT * FROM oops ORDER BY last DESC`).toArray().filter((r) => counts.has(String(r.id)));
  const names = (x: unknown) => JSON.parse(String(x)) as Record<string, number>;
  return {
    problems: all
      .filter((r) => r.k !== "file")
      .slice(0, 60)
      .map((r) => ({ id: String(r.id), k: String(r.k), m: String(r.m), s: String(r.s), w: names(r.w), b: names(r.b), v: names(r.v), first: Number(r.first), last: Number(r.last), days: counts.get(String(r.id))! })),
    late: all.filter((r) => r.k === "file").reduce((n, r) => n + counts.get(String(r.id))!.reduce((a, b) => a + b, 0), 0),
  };
}

/** How many kinds of problem people met in the last week, and at how many addresses a copy of the site was opened: the back office's first page says so. */
export function oopsLately(sql: SqlStorage, now: number): { oops: number; copies: number } {
  const count = (which: string) => Number(sql.exec(`SELECT COUNT(*) AS n FROM oops WHERE ${which} AND last > ?`, now - 7 * 86_400_000).one().n);
  return { oops: count("k NOT IN ('file', 'copy')"), copies: count("k = 'copy'") };
}

/** It has been put right: gone from the list, until it happens again. */
export function oopsFixed(sql: SqlStorage, id: unknown) {
  if (typeof id !== "string") return;
  sql.exec(`DELETE FROM oops WHERE id = ?`, id);
  sql.exec(`DELETE FROM oops_days WHERE id = ?`, id);
}
