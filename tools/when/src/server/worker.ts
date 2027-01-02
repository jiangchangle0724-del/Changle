// 约时间 · When Works: the server. One Worker at changle.ca/when.
//   /when/                 the home page (a file)
//   /when/<8-char code>    a gathering's page: the same file, with what its link says in a chat filled in
//   /when/share/…          the icon, and the pictures links show (files)
//   /when/api/…            making a gathering, reading it, saving answers, the host's moves, the live feed,
//                          Vancouver's weather
// Each gathering is one Durable Object (EventDO) with its own small SQLite database. It keeps the
// rows, tells every open phone when something changes and who else has the page open, and deletes
// itself 60 days after it was made (one that is every week: after it was last opened).
import { DurableObject } from "cloudflare:workers";
import { fileOf } from "../../../../site/worker/files";
import { cutOff, doorOf, mayPass, networkOf, Pace, sealed, smallBytes, tooFast, type Limiter } from "../../../../site/worker/guard";
import { BASE, ours } from "../base";
import { linkCard } from "../engine/card";
import { toIcs } from "../engine/ics";
import { isNamed, SPOT_MAX } from "../engine/spot";
import { cleanText } from "../engine/text";
import { ADMIN_RE, CODE_RE, KEY_RE, makeAdminCode, makeCode } from "../engine/ids";
import { vancouverDay } from "../engine/time";
import { homeZone, offAfter, spotOnce, turnOf } from "../engine/weekly";
import type { EventState, Here } from "../engine/types";
import { NO_FORECAST, readForecast, WEATHER_SOURCE, type Forecast } from "../engine/weather";
import { EventRoom, KEEP_MS, QUIET_MS, type ErrorCode, type Fail, type HostAction, type Meta, type Row, type Store } from "../room/event";
import { GIVEN, KEY_HEADER, type ApiError, type Came, type Claimed, type Created, type Given, type Hello, type Hosted, type LedgerPut, type LedgerWay, type Push, type Saved, type Snapshot, type Voted } from "../room/protocol";
import { keptKey, withKey } from "./phone";

export interface Env {
  ASSETS: Fetcher;
  EVENTS: DurableObjectNamespace<EventDO>;
  GATES: DurableObjectNamespace<GateDO>;
  /** the guard at the door (site/worker/guard.ts): how often one network may ask */
  ASKS?: Limiter;
  /** local runs and tests only: "1" lifts the daily allowances below */
  ALLOW_TEST_SETTINGS?: string;
}

/** Gatherings one network may make in a day, and admin codes it may try. */
const MAKES_PER_DAY = 30;
const CLAIMS_PER_DAY = 20;
const BODY_MAX = 16_000;

const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });
const refuse = (error: ApiError["error"], status: number) => json({ error } satisfies ApiError, status);
const STATUS: Record<ErrorCode, number> = { gone: 404, exists: 409, bad: 400, name: 400, full: 409, forbidden: 403, locked: 429, wrong: 403 };
const failed = (f: Fail) => refuse(f.error, STATUS[f.error]);

const rand = () => crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32;
async function sha256(text: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
const adminHash = (salt: string, code: string) => sha256(`${salt}:${code}`);

/** The phone's key; null when it sent none or one that isn't a key. */
function keyOf(req: Request): string | null {
  const key = req.headers.get(KEY_HEADER) ?? "";
  return KEY_RE.test(key) ? key : null;
}

async function body(req: Request): Promise<Record<string, unknown> | null> {
  const bytes = await smallBytes(req, BODY_MAX * 3); // (a Chinese character is three)
  const text = bytes ? new TextDecoder().decode(bytes) : "";
  if (!text || text.length > BODY_MAX) return null;
  try {
    const value: unknown = JSON.parse(text);
    return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

/** One more use of `kind` today from this network; false when today's are used up. Networks are told apart by address, kept only as a fingerprint. */
async function allowed(req: Request, env: Env, kind: string, limit: number): Promise<boolean> {
  if (env.ALLOW_TEST_SETTINGS === "1") return true;
  const network = await sha256(`when:${networkOf(req.headers.get("cf-connecting-ip")) || "local"}`);
  return env.GATES.get(env.GATES.idFromName(network)).take(kind, limit, vancouverDay(Date.now()));
}

/**
 * One more time set, in the site's own daily totals (src/client/track.ts, which counts the rest):
 * at the deadline it sets itself, most often with nobody's page there to say so. Nothing about the
 * gathering goes with it, and whether it gets there holds nothing up.
 */
async function countSet(env: Env): Promise<void> {
  if (env.ALLOW_TEST_SETTINGS === "1") return;
  await fetch("https://rooms.changle.ca/api/ev", { method: "POST", headers: { origin: "https://changle.ca" }, body: JSON.stringify({ e: "set", i: "when", m: "net", s: "other" }) }).catch(() => undefined);
}

/** The last part of a gathering's calendar file's address: /when/api/e/CODE/calendar.ics. */
const CALENDAR_FILE = "calendar.ics";

/**
 * The page itself: never kept by a phone, and nothing on it may run but the site's own files and
 * one thing of Cloudflare's: the visitor statistics it adds to every page of changle.ca (Web
 * Analytics). That script comes from static.cloudflareinsights.com and reports to this site's own
 * /cdn-cgi/rum, or to cloudflareinsights.com when it was put in by hand. The inline bot check
 * Cloudflare also adds is still turned away. rooms.changle.ca keeps the site's own daily totals
 * (src/client/track.ts).
 */
const PAGE_HEADERS: Record<string, string> = {
  "cache-control": "no-store",
  "content-security-policy": "default-src 'self'; img-src 'self' data:; style-src 'self'; script-src 'self' https://static.cloudflareinsights.com; connect-src 'self' https://rooms.changle.ca https://cloudflareinsights.com wss://changle.ca ws://127.0.0.1:* ws://localhost:*; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
  "referrer-policy": "same-origin",
  "x-content-type-options": "nosniff",
  "strict-transport-security": "max-age=63072000; includeSubDomains",
  "cross-origin-opener-policy": "same-origin-allow-popups",
  "permissions-policy": "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
};

/**
 * Come to from another of this tool's own pages, so its script is on the phone already: the page
 * waits for that (a moment) and is whole in its first frame, which the browser needs to carry
 * things across to (src/client/carry.ts). Anyone else sees the opening screen while it loads.
 */
function fromHere(req: Request, url: URL): boolean {
  const from = req.headers.get("referer") ?? "";
  return URL.canParse(from) && new URL(from).origin === url.origin && ours(new URL(from).pathname);
}

/** `given`: the gathering the page is about, and what the phone opening it is to it, where that's known. */
async function page(req: Request, env: Env, url: URL, given: Given | null, status: number): Promise<Response> {
  const file = await env.ASSETS.fetch(new Request(new URL(`${BASE}/`, url), { headers: req.headers }));
  const headers = new Headers(file.headers);
  for (const [name, value] of Object.entries(PAGE_HEADERS)) headers.set(name, value);
  const res = new Response(file.body, { status: file.ok ? status : file.status, headers });
  const near = fromHere(req, url);
  if (!given && !near) return res;
  const out = new HTMLRewriter();
  if (near) out.on("script[src]", { element: (el) => void el.setAttribute("blocking", "render") });
  if (!given) return out.transform(res);
  // Someone opening it gets the gathering with the page (src/client/given.ts). A chat making its
  // link preview gets only what the link says: nobody's name or times are in it.
  if (req.headers.get("sec-fetch-dest") === "document") {
    const text = JSON.stringify(given).replace(/</g, "\\u003c");
    out.on("#app", { element: (el) => void el.before(`<script type="application/json" id="${GIVEN}">${text}</script>`, { html: true }) });
  }
  const card = linkCard(given.state);
  const say = (content: string) => ({ element: (el: Element) => void el.setAttribute("content", content) });
  return out
    .on("title", { element: (el) => void el.setInnerContent(card.title) })
    .on('meta[property="og:title"]', say(card.title))
    .on('meta[name="description"]', say(card.line))
    .on('meta[property="og:description"]', say(card.line))
    .on('meta[property="og:image"]', say(`https://changle.ca${BASE}/share/${card.picture}.jpg`))
    .transform(res);
}

/** How long Vancouver's forecast is kept here: it is issued a few times a day, and its hours move on every hour. */
const WEATHER_KEEP_S = 1800;

/**
 * Vancouver's forecast, in the pages' shape (src/engine/weather.ts): from Environment and Climate
 * Change Canada at most every half hour in each Cloudflare data centre, and none for a few minutes
 * when ECCC can't be reached. Under test the pages are given their own.
 */
async function weather(env: Env, ctx: ExecutionContext): Promise<Response> {
  if (env.ALLOW_TEST_SETTINGS === "1") return json(NO_FORECAST);
  // the Worker's own cache (the pages' DOM types, also in this project, don't know it)
  const cache = (caches as unknown as { default: Cache }).default;
  const key = new Request("https://changle.ca/when/api/weather");
  const kept = await cache.match(key);
  if (kept) return kept;
  let forecast: Forecast = NO_FORECAST;
  try {
    const res = await fetch(WEATHER_SOURCE, { headers: { accept: "application/json", "user-agent": "changle.ca/when" } });
    if (res.ok) forecast = readForecast(await res.json());
  } catch {
    // out of reach for now
  }
  const out = new Response(JSON.stringify(forecast), { headers: { "content-type": "application/json; charset=utf-8", "cache-control": `public, max-age=${forecast.at ? WEATHER_KEEP_S : 300}` } });
  ctx.waitUntil(cache.put(key, out.clone()));
  return out;
}

export default {
  async fetch(req: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    // the guard at the door, before a gathering is woken or a code tried
    if (!(await mayPass(env.ASKS, doorOf(req)))) return tooFast();
    return sealed(await answer(req, env, ctx));
  },
} satisfies ExportedHandler<Env>;

/** A page's script, by the names it has had. */
const APP_RE = /^\/when\/assets\/app-\w+\.js$/;

/**
 * For a page whose script this version doesn't have: while an update gets around, a phone can have the
 * page from the one version and ask the other for its script. It gets one that opens the page again
 * shortly (src/client/early.ts), and doesn't keep it.
 */
async function early(env: Env, url: URL): Promise<Response> {
  const file = await env.ASSETS.fetch(new Request(new URL(`${BASE}/assets/early.js`, url)));
  return new Response(file.body, { status: file.status, headers: { "content-type": "text/javascript; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff" } });
}

/** The fingerprint of the key this phone was given back (./phone.ts), if it has one. */
async function keptHash(req: Request): Promise<string | null> {
  const kept = keptKey(req);
  return kept && (await sha256(kept));
}

/** The pages and the API, past the guard. */
async function answer(req: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
  const url = new URL(req.url);
  if (!ours(url.pathname)) return new Response("not found", { status: 404 });
  const parts = url.pathname.slice(BASE.length).split("/").filter(Boolean);

  if (parts.length === 0) return page(req, env, url, null, 200);
  if (parts.length === 1 && CODE_RE.test(parts[0])) {
    const stub = env.EVENTS.get(env.EVENTS.idFromName(parts[0]));
    const kept = keptKey(req);
    const snap: Snapshot | null = kept ? await stub.snapshot(await sha256(kept)) : null;
    const state: EventState | null = kept ? (snap?.state ?? null) : await stub.look();
    const res = await page(req, env, url, state && { state, ...(snap?.host || snap?.me ? { host: snap.host, me: snap.me } : {}) }, state ? 200 : 404);
    // friends' plans are for whoever has the link: a search engine that comes across one leaves it out
    res.headers.set("x-robots-tag", "noindex");
    return res;
  }
  if (parts[0] !== "api") {
    const file = await fileOf(env.ASSETS, req);
    return file.status === 404 && APP_RE.test(url.pathname) ? early(env, url) : file;
  }

  // ---------- the API ----------
  const key = keyOf(req);
  const keyHash = key && (await sha256(key));

  if (parts.length === 2 && parts[1] === "events" && req.method === "POST") {
    if (!key || !keyHash) return refuse("key", 400);
    const input = await body(req);
    if (!input) return refuse("bad", 400);
    if (!(await allowed(req, env, "make", MAKES_PER_DAY))) return refuse("limit", 429);
    const now = Date.now();
    const adminCode = makeAdminCode(rand);
    const salt = makeCode(rand, 16);
    const hashed = await adminHash(salt, adminCode);
    for (let tries = 0; tries < 5; tries++) {
      const code = makeCode(rand);
      const made = await env.EVENTS.get(env.EVENTS.idFromName(code)).create({ code, title: input.title, days: input.days, grain: input.grain, places: input.places, hostHash: keyHash, adminHash: hashed, adminSalt: salt, now, today: vancouverDay(now) });
      if (made.ok) return withKey(json({ code, adminCode, state: made.state } satisfies Created, 201), key, code, made.state.expiresAt, req);
      if (made.error !== "exists") return failed(made);
    }
    return refuse("bad", 500);
  }

  if (parts.length === 2 && parts[1] === "weather" && req.method === "GET") return weather(env, ctx);

  if (parts[1] !== "e" || !CODE_RE.test(parts[2] ?? "")) return refuse("notfound", 404);
  const code = parts[2];
  const stub = env.EVENTS.get(env.EVENTS.idFromName(code));
  const what = parts[3];
  /** The answer to a phone the gathering knows by this key: it keeps the key for good (./phone.ts), unless it has already. One that is every week lasts longer each time it is opened, and so does its key. */
  const known = (res: Response, until: number, longer = false) => (key && (longer || keptKey(req) !== key) ? withKey(res, key, code, until, req) : res);

  if (parts.length === 3 && req.method === "GET") {
    const snap: Snapshot | null = await stub.snapshot(keyHash);
    if (!snap) return refuse("notfound", 404);
    if (snap.host || snap.me) return known(json(snap), snap.state.expiresAt, snap.state.weekly);
    // nobody the gathering knows, by the key it has now: maybe by the one it had
    const kept = keptKey(req);
    const was: Snapshot | null = kept && kept !== key ? await stub.snapshot(await sha256(kept)) : null;
    return json(was && (was.host || was.me) ? ({ ...was, key: kept! } satisfies Snapshot) : snap);
  }
  if (parts.length === 4 && what === "ws" && req.method === "GET") {
    if (req.headers.get("upgrade")?.toLowerCase() !== "websocket") return new Response("expected websocket", { status: 426 });
    const origin = req.headers.get("origin");
    if (origin && new URL(origin).host !== url.host) return new Response("forbidden", { status: 403 });
    return stub.fetch(req);
  }
  // The time that was set, as a calendar file. An iPhone opens it straight in its Calendar; it
  // isn't there until a time is set, and it is never kept, since the host can choose again.
  if (parts.length === 4 && what === CALENDAR_FILE && req.method === "GET") {
    const state = (await stub.snapshot(null))?.state;
    const next = state && turnOf(state, Date.now());
    if (!next) return new Response("not found", { status: 404, headers: { "cache-control": "no-store" } });
    const { day, part, at, from, to } = next.set;
    // every week; or this one alone, for somebody who comes just this once
    const alone = !!state.weekly && url.searchParams.has("alone");
    const every = state.weekly && !alone ? { weekly: homeZone(state.places), off: offAfter(state, next.n) } : { alone };
    // (every week's place is where they are as a rule, not where this one is.) What was chosen in 随便 isn't
    // known here (engine/spot.ts): the phone says its name, for this one file
    const spot = state.weekly && !alone ? state.spot : spotOnce(state, next.n);
    const where = spot && (isNamed(spot) ? spot.name : cleanText(url.searchParams.get("where"), SPOT_MAX));
    return new Response(toIcs({ code: state.code, title: state.title, day, part, setAt: at, from, to, hours: state.hours?.[part], where: where ?? undefined, ...every, changes: state.v }), {
      headers: {
        "content-type": "text/calendar; charset=utf-8",
        "content-disposition": `inline; filename="when-${state.code}.ics"`,
        "cache-control": "no-store",
        "x-content-type-options": "nosniff",
      },
    });
  }
  // what opens the ledger on its ticket, for someone who is in it
  if (parts.length === 4 && what === "ledger" && req.method === "GET") {
    const way = await stub.ledgerFor(keyHash, await keptHash(req));
    return way.ok ? json({ id: way.id, key: way.key } satisfies LedgerWay) : failed(way);
  }
  if (parts.length !== 4 || req.method !== "POST") return refuse("notfound", 404);
  if (!keyHash) return refuse("key", 400);
  const input = await body(req);
  if (!input) return refuse("bad", 400);

  if (what === "me") {
    const saved = await stub.saveMine(keyHash, input);
    return saved.ok ? known(json({ id: saved.id, state: saved.state } satisfies Saved), saved.state.expiresAt) : failed(saved);
  }
  if (what === "start") {
    const voted = await stub.vote(keyHash, input.starts);
    return voted.ok ? json({ state: voted.state } satisfies Voted) : failed(voted);
  }
  if (what === "come") {
    const said = await stub.come(keyHash, input);
    return said.ok ? json({ state: said.state } satisfies Came) : failed(said);
  }
  if (what === "ledger") {
    const put = await stub.putLedger(keyHash, input, await keptHash(req));
    return put.ok ? json({ state: put.state } satisfies LedgerPut) : failed(put);
  }
  if (what === "host") {
    const done = await stub.hostAct(keyHash, input as unknown as HostAction);
    return done.ok ? json({ state: done.state, ...(done.id ? { id: done.id } : {}) } satisfies Hosted) : failed(done);
  }
  if (what === "claim") {
    const typed = typeof input.adminCode === "string" ? input.adminCode.trim() : "";
    if (!ADMIN_RE.test(typed)) return refuse("wrong", 403);
    if (!(await allowed(req, env, "claim", CLAIMS_PER_DAY))) return refuse("limit", 429);
    const claimed = await stub.claim(keyHash, typed);
    return claimed.ok ? known(json({ host: true } satisfies Claimed), Date.now() + KEEP_MS) : failed(claimed);
  }
  return refuse("notfound", 404);
}

/** The room's store, in the Durable Object's own SQLite. Nothing is written for a gathering nobody made. */
function sqlStore(sql: SqlStorage): Store {
  const has = () => sql.exec("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'meta'").toArray().length > 0;
  const ready = () => {
    sql.exec("CREATE TABLE IF NOT EXISTS meta (id INTEGER PRIMARY KEY CHECK (id = 1), json TEXT NOT NULL)");
    sql.exec("CREATE TABLE IF NOT EXISTS people (id TEXT PRIMARY KEY, joined INTEGER NOT NULL, json TEXT NOT NULL)");
  };
  return {
    load() {
      if (!has()) return { meta: null, rows: [] };
      const meta = sql.exec("SELECT json FROM meta WHERE id = 1").toArray()[0];
      const rows = sql.exec("SELECT json FROM people ORDER BY joined, id").toArray();
      return { meta: meta ? (JSON.parse(meta.json as string) as Meta) : null, rows: rows.map((r) => JSON.parse(r.json as string) as Row) };
    },
    saveMeta(meta) {
      ready();
      sql.exec("INSERT INTO meta (id, json) VALUES (1, ?) ON CONFLICT (id) DO UPDATE SET json = excluded.json", JSON.stringify(meta));
    },
    saveRow(row) {
      ready();
      sql.exec("INSERT INTO people (id, joined, json) VALUES (?, ?, ?) ON CONFLICT (id) DO UPDATE SET json = excluded.json", row.id, row.joinedAt, JSON.stringify(row));
    },
    deleteRow(id) {
      if (has()) sql.exec("DELETE FROM people WHERE id = ?", id);
    },
    wipe() {
      sql.exec("DROP TABLE IF EXISTS people");
      sql.exec("DROP TABLE IF EXISTS meta");
    },
  };
}

type WithState<T = object> = { ok: true; state: NonNullable<ReturnType<EventRoom["state"]>> } & T;

/**
 * What a socket carries once its phone has said which key is its own (Hello): the key's
 * fingerprint, when it said so, and who it was last told has the page open (sameHere). Kept with
 * the socket, so it lasts while the gathering sleeps, and goes with it.
 */
type Watcher = { k: string; at: number; told?: string };
/** While anyone has the page open, the gathering wakes this often to drop phones that went quiet. */
const SWEEP_MS = 60_000;
/** Who is watching, without when it was worked out: what a phone already knows if it was told this. */
const sameHere = (here: Here) => JSON.stringify([here.ids, here.others, here.host]);

/** One gathering. */
export class EventDO extends DurableObject<Env> {
  private room: EventRoom;
  /** a phone says who it is once; anything like a stream of words is somebody else */
  private readonly pace = new Pace(20, 1);

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    this.room = new EventRoom(sqlStore(ctx.storage.sql));
  }

  /**
   * There is such a gathering, as it stands this moment (the alarm can be a little late): its 60
   * days are not up, and a time that sets itself at the deadline has been set.
   */
  private async live(): Promise<boolean> {
    const until = this.room.expiresAt;
    if (until === null) return false;
    const now = Date.now();
    if (now >= until) {
      await this.end();
      return false;
    }
    if (this.room.settleIfDue(now)) {
      this.changed();
      this.ctx.waitUntil(countSet(this.env));
    }
    return true;
  }

  private async end(): Promise<void> {
    this.tell({ t: "gone" });
    for (const ws of this.ctx.getWebSockets()) {
      try {
        ws.close(1000, "gone");
      } catch {
        // already closed
      }
    }
    this.room.wipe();
    await this.ctx.storage.deleteAll();
  }

  private tell(push: Push): void {
    const text = JSON.stringify(push);
    for (const ws of this.ctx.getWebSockets()) {
      try {
        ws.send(text);
      } catch {
        // a phone that just left
      }
    }
  }

  private changed(): NonNullable<ReturnType<EventRoom["state"]>> {
    const state = this.room.state()!;
    this.tell({ t: "state", state });
    // a row made or removed changes how someone watching is shown
    this.tellHere();
    return state;
  }

  /** The phones with the page open that have said who they are, with when each was last heard from (its last ping). */
  private watching(leaving?: WebSocket): { ws: WebSocket; watcher: Watcher; key: string; seen: number }[] {
    const out: { ws: WebSocket; watcher: Watcher; key: string; seen: number }[] = [];
    for (const ws of this.ctx.getWebSockets()) {
      // who's watching never stands in the way of saving or reading the gathering: a socket that
      // can't be read is left out
      try {
        if (ws === leaving || ws.readyState !== WebSocket.OPEN) continue;
        const watcher = ws.deserializeAttachment() as Watcher | null;
        if (!watcher?.k) continue;
        out.push({ ws, watcher, key: watcher.k, seen: Math.max(watcher.at, this.ctx.getWebSocketAutoResponseTimestamp(ws)?.getTime() ?? 0) });
      } catch {
        // on its way out
      }
    }
    return out;
  }

  /**
   * Tell each phone with the page open who else has it open, where that changed since it was last
   * told. A phone not heard from for a while is let go. Returns how many are still watching.
   */
  private tellHere(leaving?: WebSocket): number {
    if (!this.room.exists) return 0;
    const now = Date.now();
    const all = this.watching(leaving);
    const kept = all.map(({ key, seen }) => ({ key, seen }));
    // what each key is told: the same for all of one phone's sockets
    const byKey = new Map<string, { text: string; same: string }>();
    let left = 0;
    for (const { ws, watcher, key, seen } of all) {
      // gone quiet: it is no longer counted by anyone (room.here), and its socket is let go
      if (now - seen > QUIET_MS) {
        try {
          ws.close(1001, "quiet");
        } catch {
          // already closed
        }
        continue;
      }
      left += 1;
      let told = byKey.get(key);
      if (!told) {
        const here = this.room.here(kept, key, now);
        byKey.set(key, (told = { text: JSON.stringify({ t: "here", here } satisfies Push), same: sameHere(here) }));
      }
      if (watcher.told === told.same) continue;
      try {
        ws.send(told.text);
        ws.serializeAttachment({ ...watcher, told: told.same } satisfies Watcher);
      } catch {
        // a phone that just left
      }
    }
    return left;
  }

  /** Wake at this moment at the latest; the alarm works out the next one from there. */
  private async wakeBy(at: number): Promise<void> {
    const until = this.room.expiresAt;
    if (until === null) return;
    const soon = Math.min(until, at);
    const set = await this.ctx.storage.getAlarm();
    if (set === null || set > soon) await this.ctx.storage.setAlarm(soon);
  }

  /** The gathering as anyone with its link sees it; null when there's no such gathering. */
  async look(): Promise<EventState | null> {
    return (await this.opened()) ? this.room.state() : null;
  }

  /** The same as `live`, for somebody who has just opened it. (The alarm at the end of its 60 days finds that there are more of them.) */
  private async opened(): Promise<boolean> {
    if (!(await this.live())) return false;
    this.room.stay(Date.now());
    return true;
  }

  async create(input: Parameters<EventRoom["create"]>[0]): Promise<WithState | Fail> {
    const made = this.room.create(input);
    if (!made.ok) return made;
    await this.ctx.storage.setAlarm(this.room.expiresAt!);
    return { ok: true, state: this.room.state()! };
  }

  async snapshot(keyHash: string | null): Promise<Snapshot | null> {
    if (!(await this.opened())) return null;
    const here = this.room.here(this.watching(), keyHash, Date.now());
    return { state: this.room.state()!, host: this.room.isHost(keyHash), me: this.room.rowOf(keyHash), here };
  }

  async saveMine(keyHash: string, input: Record<string, unknown>): Promise<WithState<{ id: string }> | Fail> {
    if (!(await this.live())) return { ok: false, error: "gone" };
    const saved = this.room.saveMine({ id: input.id, keyHash, newId: () => makeCode(rand, 10), name: input.name, answers: input.answers, times: input.times, now: Date.now() });
    return saved.ok ? { ok: true, id: saved.id, state: this.changed() } : saved;
  }

  async vote(keyHash: string, starts: unknown): Promise<WithState | Fail> {
    if (!(await this.live())) return { ok: false, error: "gone" };
    const voted = this.room.vote(keyHash, starts);
    return voted.ok ? { ok: true, state: this.changed() } : voted;
  }

  async come(keyHash: string, input: Record<string, unknown>): Promise<WithState | Fail> {
    if (!(await this.live())) return { ok: false, error: "gone" };
    const said = this.room.come(keyHash, input, Date.now());
    return said.ok ? { ok: true, state: this.changed() } : said;
  }

  async hostAct(keyHash: string, action: HostAction): Promise<WithState<{ id?: string }> | Fail> {
    if (!(await this.live())) return { ok: false, error: "gone" };
    const done = this.room.hostAct(keyHash, action, Date.now(), () => makeCode(rand, 10));
    if (!done.ok) return done;
    const state = this.changed();
    if (this.room.dueAt !== null) await this.wakeBy(this.room.dueAt);
    return { ok: true, state, ...(done.id ? { id: done.id } : {}) };
  }

  async putLedger(keyHash: string, input: Record<string, unknown>, was: string | null): Promise<WithState | Fail> {
    if (!(await this.live())) return { ok: false, error: "gone" };
    const put = this.room.putLedger(keyHash, input, Date.now(), was);
    return put.ok ? { ok: true, state: this.changed() } : put;
  }

  async ledgerFor(keyHash: string | null, was: string | null): Promise<{ ok: true; id: string; key: string } | Fail> {
    if (!(await this.live())) return { ok: false, error: "gone" };
    return this.room.ledgerFor(keyHash, was);
  }

  async claim(keyHash: string, code: string): Promise<{ ok: true } | Fail> {
    if (!(await this.live())) return { ok: false, error: "gone" };
    const now = Date.now();
    const salt = this.room.adminSalt(now);
    if (!salt.ok) return salt;
    return this.room.claim({ adminHash: await adminHash(salt.salt, code), keyHash, now });
  }

  /** The live feed: a phone listens here and is sent the gathering whenever it changes. */
  async fetch(_req: Request): Promise<Response> {
    const [client, server] = Object.values(new WebSocketPair());
    const state = (await this.opened()) ? this.room.state() : null;
    // a phone's keep-alive is answered without waking the room (set only for a gathering that
    // exists, so a made-up address leaves nothing behind)
    if (state) this.ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair("ping", "pong"));
    this.ctx.acceptWebSocket(server);
    server.send(JSON.stringify(state ? ({ t: "state", state } satisfies Push) : ({ t: "gone" } satisfies Push)));
    if (!state) server.close(1000, "gone");
    return new Response(null, { status: 101, webSocket: client });
  }

  /** A phone saying which key is its own (Hello); nothing else is listened to. "ping" is answered before it gets here. */
  async webSocketMessage(ws: WebSocket, message: string | ArrayBuffer): Promise<void> {
    const how = this.pace.next(ws);
    if (how === "cut") return cutOff(ws);
    if (how === "skip" || typeof message !== "string" || message.length > 200) return;
    let said: Partial<Hello> | null;
    try {
      said = JSON.parse(message) as Partial<Hello> | null;
    } catch {
      return;
    }
    if (said?.t !== "hi" || typeof said.key !== "string" || !KEY_RE.test(said.key)) return;
    if (!(await this.live())) return;
    const k = await sha256(said.key);
    try {
      ws.serializeAttachment({ k, at: Date.now() } satisfies Watcher);
    } catch {
      return; // closed while this was on its way
    }
    this.tellHere();
    // while anyone has the page open, wake within a minute to let go of the phones that went quiet
    await this.wakeBy(Date.now() + SWEEP_MS);
  }

  async webSocketClose(ws: WebSocket, code: number): Promise<void> {
    try {
      ws.close(code === 1005 || code === 1006 ? 1000 : code);
    } catch {
      // already closed
    }
    this.tellHere(ws);
  }

  async webSocketError(ws: WebSocket): Promise<void> {
    try {
      ws.close(1011);
    } catch {
      // already closed
    }
    this.tellHere(ws);
  }

  /** The 60 days are up, or the time sets itself at the deadline (both in live()); or, while anyone has the page open, time to let go of the phones that went quiet. */
  async alarm(): Promise<void> {
    if (!(await this.live())) return;
    const left = this.tellHere();
    await this.ctx.storage.setAlarm(Math.min(this.room.expiresAt!, this.room.dueAt ?? Infinity, left > 0 ? Date.now() + SWEEP_MS : Infinity));
  }
}

/** One network's daily allowances (gatherings made, admin codes tried). Forgets everything two days after its last use. */
export class GateDO extends DurableObject<Env> {
  async take(kind: string, limit: number, day: string): Promise<boolean> {
    const key = `${kind}:${day}`;
    const used = (await this.ctx.storage.get<number>(key)) ?? 0;
    if (used >= limit) return false;
    await this.ctx.storage.put(key, used + 1);
    await this.ctx.storage.setAlarm(Date.now() + 2 * 86_400_000);
    return true;
  }

  async alarm(): Promise<void> {
    await this.ctx.storage.deleteAll();
  }
}
