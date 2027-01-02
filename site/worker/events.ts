/** Daily counts only. The hub calls this before looking at sessions or noting devices. */
import type { Reply } from "./hub";

const calendar = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Vancouver" });
const events = ["visit", "start", "again", "open", "join", "fill", "set", "share", "pay"];
/** Only through the door for tools (tool.ts): how far people get inside one, as "<tool>-<step>". */
const inside = ["step"];
const modes = ["one", "net", "tv", "-"];
const sources = ["xhs", "wx", "qr", "poster", "venue", "friend", "search", "internal", "direct"];
const paths = ["home", "g", "tools", "eat", "when", "split", "tuan", "go", "member", "t", "wish"];

function item(e: string, i: unknown, door: boolean) {
  if (typeof i !== "string") return "other";
  // (a tool on its own address isn't one of the site's paths: it goes by its own name)
  if (e === "visit" && !door) return paths.includes(i) ? i : "other";
  if (e === "join") return ["scan", "code", "link"].includes(i) ? i : "other";
  if (e === "pay") return ["month", "year", "life"].includes(i) ? i : "other";
  // start, again, share: a game id (or "invite" on share). open, fill, set: a tool's own steps, by its id.
  // step, and a visit through the door: a tool's on its own address
  return /^[a-z0-9-]{1,32}$/.test(i) ? i : "other";
}

// A minute's allowance for one network, and a day's (a party of thirty on one Wi-Fi does a few hundred things). No address goes into the database.
const counters = new WeakMap<SqlStorage, { minute: number; counts: Map<string, number>; day: string; whole: Map<string, number>; whose: string }>();
const A_MINUTE = 60;
const A_DAY = 2000;

export function eventSchema(sql: SqlStorage) {
  sql.exec(`CREATE TABLE IF NOT EXISTS events (
    day TEXT NOT NULL, e TEXT NOT NULL, i TEXT NOT NULL, m TEXT NOT NULL, s TEXT NOT NULL,
    n INTEGER NOT NULL, PRIMARY KEY (day, e, i, m, s))`);
  // A hub can wake more than once a day. The last day written has already been pruned.
  const day = String(sql.exec(`SELECT MAX(day) AS day FROM events`).one().day ?? "");
  counters.set(sql, { minute: -1, counts: new Map(), day, whole: new Map(), whose: "" });
}

// index.ts otherwise serializes the reply as JSON. Workers turns an empty buffer into a null body on 204.
const empty = (): Reply => ({ status: 204, bytes: new ArrayBuffer(0) });

/** `door`: it came from a tool's own server (tool.ts), not from a page. */
export function recordEvent(sql: SqlStorage, ip: string, b: Record<string, unknown>, door = false): Reply {
  const { e, m } = b;
  if (typeof e !== "string" || !(events.includes(e) || (door && inside.includes(e))) || typeof m !== "string" || !modes.includes(m)) return empty();
  const now = Date.now();
  const counter = counters.get(sql)!;
  const minute = Math.floor(now / 60_000);
  if (minute !== counter.minute) {
    counter.counts.clear();
    counter.minute = minute;
  }
  const day = calendar.format(now);
  if (day !== counter.whose) {
    counter.whole.clear();
    counter.whose = day;
  }
  const [n, all] = [counter.counts.get(ip) ?? 0, counter.whole.get(ip) ?? 0];
  // (a tool's own server asks for everybody who uses it)
  if (n >= A_MINUTE || (!door && all >= A_DAY)) return empty();
  counter.counts.set(ip, n + 1);
  counter.whole.set(ip, all + 1);

  if (day !== counter.day) {
    sql.exec(`DELETE FROM events WHERE day < date(?, '-400 days')`, day);
    counter.day = day;
  }
  const s = typeof b.s === "string" && sources.includes(b.s) ? b.s : "other";
  sql.exec(
    `INSERT INTO events (day, e, i, m, s, n) VALUES (?, ?, ?, ?, ?, 1)
     ON CONFLICT (day, e, i, m, s) DO UPDATE SET n = n + 1`,
    day, e, item(e, b.i, door), m, s,
  );
  return empty();
}

export function eventReport(sql: SqlStorage, requested: unknown, now: number) {
  const value = Number(requested);
  const days = Number.isInteger(value) && requested !== "" ? Math.min(120, Math.max(1, value)) : 28;
  const today = calendar.format(now);
  // Subtract calendar days from the Vancouver date, not hours from the current instant.
  const range = `WHERE day BETWEEN date(?, ?) AND ?`;
  const args = [today, `-${days - 1} days`, today];
  const rows = sql.exec(`SELECT day, e, i, m, s, n FROM events ${range} ORDER BY day, e, i, m, s`, ...args).toArray();
  const totals = sql.exec(`SELECT day, e, SUM(n) AS n FROM events ${range} GROUP BY day, e ORDER BY day, e`, ...args).toArray();
  // How far people get inside the tools, over everything that is kept: there the whole is what counts.
  const steps = sql.exec(`SELECT i, SUM(n) AS n FROM events WHERE e = 'step' GROUP BY i ORDER BY i`).toArray();
  return { today, rows, totals, steps };
}
