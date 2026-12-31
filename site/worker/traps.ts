/**
 * 陷阱 (Steve, 2026-12-25): fourteen addresses of changle.ca that no page leads to, and a box in four forms that
 * nobody sees. Whoever goes there is looking for a way in. They get what any unknown address gets, so they
 * can't tell; one line is written in the owner's back office (安全); and their network is shut out for a day,
 * for a week if it comes back. That's all there is to it: nobody is written to, and nothing is ever done to
 * the other side. (It's a crime here, and the machine that comes is most often somebody else's, taken over.)
 *
 * Nobody who means no harm is to pay for it:
 *  - Whoever opens one by hand, in a browser, is only written down the first time in a day. A friend who
 *    writes code tries such an address at a party, and the whole room is on that network.
 *  - Whoever is brought to one by somebody else's page (a picture that isn't one, a link) isn't even that:
 *    their browser went, not they. Otherwise anyone could have anyone shut out (`weightOf`).
 *  - Shut out is from the servers, without a sign-in (index.ts, `api`). The pages still open, the tables
 *    still play, and anyone signed in goes on as before.
 *  - Search engines, and the cloud our own checks come from, are written down and never shut out.
 *  - While the list can't be read, everyone is let in (shut.ts).
 *
 * Plain functions on the hub's SQL, so tests/traps.test.ts runs them on Node's SQLite.
 */

type Value = string | number | null;
type Row = Record<string, unknown>;
type Sql = { exec(query: string, ...args: Value[]): { toArray(): Row[] } };

const DAY = 24 * 3600_000;

/* ---------------- where they are ---------------- */

/** What scanners ask any site for, and this one doesn't have. (Those Cloudflare's own rules turn away, like /.env and /backup.sql, never get as far as this.) */
export const PATHS = ["/api/users", "/api/export", "/api/admin", "/api/v1", "/api/keys", "/graphql", "/debug", "/metrics", "/swagger", "/backup.zip", "/users.csv", "/config.json"] as const;
/** The two robots.txt asks robots to leave alone: only one that reads it to find what's hidden goes there. */
export const HIDDEN = ["/admin-backup", "/api/internal"] as const;
/** The forms with a box nobody sees: signing in here, sending in an event (玩什么), asking to open a shop (温村好物), a new ledger (两清). */
export const FORMS = ["sign-in", "event", "shop", "ledger"] as const;
export type FormTrap = (typeof FORMS)[number];
export type Trap = (typeof PATHS)[number] | (typeof HIDDEN)[number] | FormTrap;

/** The routes that bring them here (wrangler.jsonc has the same, and tests/traps.test.ts looks). */
export const ROUTES = [...PATHS, ...HIDDEN].map((path) => `changle.ca${path}*`);

/** The trap an address of changle.ca is, or null: /api/users, and what goes on from there (/api/users/1, /api/users.json), not /api/usersmanual. */
export function trapAt(pathname: string): Trap | null {
  const path = pathname.toLowerCase();
  return [...PATHS, ...HIDDEN].find((trap) => path.startsWith(trap) && !/^[a-z0-9]/.test(path.slice(trap.length))) ?? null;
}

/** The box nobody sees, as the forms name it (ui/BlankBox.tsx): what a robot takes for a place to write, and no phone fills in by itself from its owner's card. */
export const BOX = "subject";
/** Whether a form came with something in it. */
export function filled(body: unknown): boolean {
  const said = body && typeof body === "object" ? (body as Row)[BOX] : undefined;
  return typeof said === "string" && said.trim() !== "";
}

/* ---------------- who came ---------------- */

/** `weight`: what their coming says of them (`weightOf`); `spared`: never shut out, whatever it does. */
export type Hit = { net: string; trap: Trap; ua: string; place: string; weight: number; spared: boolean };

/** Opened by hand; and by a script. */
const BY_HAND = 1;
const SCRIPT = 2;
/** Shut out at so much within a day: a script's first time, a person's second. */
const ENOUGH = 2;

/** An iPhone, iPad or Mac from before 16.4, whose browser (WeChat's too) doesn't say how an address was opened. */
const OLD_APPLE = /^Mozilla\/5\.0 \((?:i(?:Phone|Pad|Pod)[^)]* OS (?:\d|1[0-5]|16_[0-3])(?:_\d+)* |Macintosh;.* Version\/(?:\d|1[0-5]|16\.[0-3])(?:\.\d+)* )/;

/** What a browser says of how an address was opened: by a script (0 for nothing at all: another page had the browser do it, and whoever is looking at that page knows nothing of it). */
export function weightOf(h: Headers): number {
  const site = h.get("Sec-Fetch-Site");
  if (site === null) {
    // (no browser of the last years, so a script; or a phone that old, where a picture asks for pictures)
    if (!OLD_APPLE.test(h.get("User-Agent") ?? "")) return SCRIPT;
    return /^image\//.test(h.get("Accept") ?? "") ? 0 : BY_HAND;
  }
  if (site === "cross-site" || site === "same-site") return 0;
  if (h.get("Sec-Fetch-Mode") === "navigate" && h.get("Sec-Fetch-Dest") === "document") return BY_HAND;
  // (on a page of our own: a script of its console; or a picture whose address somebody typed in as theirs)
  return h.get("Sec-Fetch-Dest") === "empty" ? SCRIPT : 0;
}

/** The cloud our own checks come from (docs: AGENTS.md, "Checking the live site"). */
const OURS = /^(?:160\.79\.1(?:0[4-9]|1[01])|153\.61\.2(?:0[89]|1\d|2[0-3]))\.\d+$/;
const word = (x: unknown, most: number) => (typeof x === "string" ? x.replace(/[^\x20-\x7e\u00a0-\uffff]/g, " ").trim().slice(0, most) : "");

/** What's written of whoever came to `trap`: the network, the browser it says it is, and whose machine Cloudflare says that is; null: nobody came, another page sent them. `net`: guard.ts, `networkOf`. */
export function hitOf(req: Request, net: string, trap: Trap): Hit | null {
  const cf = (req as { cf?: Record<string, unknown> }).cf ?? {};
  // (a form is sent by the page it's on, whoever filled it in; a phone that did it by itself gets a second try)
  const weight = (FORMS as readonly string[]).includes(trap) ? BY_HAND : weightOf(req.headers);
  if (!net || !weight) return null;
  return {
    net,
    trap,
    ua: word(req.headers.get("User-Agent"), 160),
    place: [[word(cf.city, 40), word(cf.country, 2)].filter(Boolean).join(", "), word(cf.asOrganization, 60)].filter(Boolean).join(" · "),
    weight,
    spared: OURS.test(net) || !!word(cf.verifiedBotCategory, 40),
  };
}

/* ---------------- what is kept, in the hub ---------------- */

/** A line is kept this long, for what comes after (a report to whoever runs that network); and this many at most. */
export const KEPT = 90 * DAY;
export const LINES_MOST = 5000;
/** Shut out for so long: the first time, and when it comes back within KEPT. */
export const FIRST = DAY;
export const AGAIN = 7 * DAY;
/** The most networks shut out at a time (those with the longest to go). */
export const SHUT_MOST = 1000;

/** One line for each network at each trap on each day. */
export function trapTables(sql: Sql) {
  sql.exec(`CREATE TABLE IF NOT EXISTS trap_log (id INTEGER PRIMARY KEY AUTOINCREMENT, net TEXT NOT NULL, trap TEXT NOT NULL, day TEXT NOT NULL, n INTEGER NOT NULL, weight INTEGER NOT NULL, first INTEGER NOT NULL, last INTEGER NOT NULL, ua TEXT NOT NULL, place TEXT NOT NULL, UNIQUE (net, trap, day))`);
  sql.exec(`CREATE TABLE IF NOT EXISTS shut_nets (net TEXT PRIMARY KEY, until INTEGER NOT NULL)`);
  sql.exec(`CREATE INDEX IF NOT EXISTS shut_nets_until ON shut_nets (until)`);
}

/** The day in Vancouver (UTC-7 all year since March 2026). */
const dayOf = (now: number) => new Date(now - 7 * 3600_000).toISOString().slice(0, 10);

/** Somebody came to a trap: written down, and shut out if that's enough. Till when, if it is from now on; 0 if nothing has changed. */
export function ring(sql: Sql, hit: Hit, now = Date.now()): number {
  const { net, trap, ua, place } = hit;
  sql.exec(
    `INSERT INTO trap_log (net, trap, day, n, weight, first, last, ua, place) VALUES (?, ?, ?, 1, ?, ?, ?, ?, ?)
     ON CONFLICT (net, trap, day) DO UPDATE SET n = n + 1, weight = weight + excluded.weight, last = excluded.last, ua = excluded.ua, place = excluded.place`,
    net, trap, dayOf(now), hit.weight, now, now, ua, place,
  );
  // (the oldest few lines are looked at each time, never the whole list: the day's reading is counted)
  sql.exec(`DELETE FROM trap_log WHERE id <= (SELECT MAX(id) FROM trap_log) - ?`, LINES_MOST);
  sql.exec(`DELETE FROM trap_log WHERE id < (SELECT MIN(id) FROM trap_log) + 20 AND last < ?`, now - KEPT);
  sql.exec(`DELETE FROM shut_nets WHERE until < ?`, now - KEPT);
  if (hit.spared) return 0;
  const weight = Number(sql.exec(`SELECT SUM(weight) AS n FROM trap_log WHERE net = ? AND last > ?`, net, now - DAY).toArray()[0]?.n ?? 0);
  if (weight < ENOUGH) return 0;
  const was = Number(sql.exec(`SELECT until FROM shut_nets WHERE net = ?`, net).toArray()[0]?.until ?? 0);
  if (was > now) return 0;
  const until = now + (was ? AGAIN : FIRST);
  sql.exec(`INSERT INTO shut_nets (net, until) VALUES (?, ?) ON CONFLICT (net) DO UPDATE SET until = excluded.until`, net, until);
  return until;
}

/** The networks shut out now, and till when: the first to be let in first. */
export const shutNow = (sql: Sql, now = Date.now()): Map<string, number> =>
  new Map(sql.exec(`SELECT net, until FROM shut_nets WHERE until > ? ORDER BY until DESC LIMIT ?`, now, SHUT_MOST).toArray().reverse().map((r) => [String(r.net), Number(r.until)]));

/** One let in again by the owner, and what it did forgiven (the lines stay). */
export function letIn(sql: Sql, net: unknown): boolean {
  if (typeof net !== "string" || !sql.exec(`DELETE FROM shut_nets WHERE net = ? RETURNING net`, net).toArray().length) return false;
  sql.exec(`UPDATE trap_log SET weight = 0 WHERE net = ?`, net);
  return true;
}

/** The back office's list: one entry a network a day, the latest first, with each trap it came to that day. `until`: shut out till then (0: it isn't). */
export type Caught = { net: string; day: string; traps: { trap: string; n: number }[]; first: number; last: number; ua: string; place: string; until: number };
export function caught(sql: Sql, now = Date.now(), most = 60): { caught: Caught[]; shut: number } {
  const rows = sql.exec(`SELECT l.net, l.trap, l.day, l.n, l.first, l.last, l.ua, l.place, s.until FROM trap_log l LEFT JOIN shut_nets s ON s.net = l.net ORDER BY l.last DESC LIMIT ?`, most * 6).toArray();
  const out = new Map<string, Caught>();
  for (const r of rows) {
    const key = `${String(r.net)} ${String(r.day)}`;
    const until = Number(r.until ?? 0) > now ? Number(r.until) : 0;
    const one = out.get(key) ?? { net: String(r.net), day: String(r.day), traps: [], first: Number(r.first), last: Number(r.last), ua: String(r.ua), place: String(r.place), until };
    one.traps.push({ trap: String(r.trap), n: Number(r.n) });
    one.first = Math.min(one.first, Number(r.first));
    out.set(key, one);
  }
  return { caught: [...out.values()].slice(0, most), shut: Number(sql.exec(`SELECT COUNT(*) AS n FROM shut_nets WHERE until > ?`, now).toArray()[0]?.n ?? 0) };
}
