/**
 * 开席 rooms: one Durable Object per table. It holds the authoritative game state,
 * hands each phone only what that phone may see, and survives phones locking or dropping.
 */
import { DurableObject } from "cloudflare:workers";
import { VIDEO } from "../src/shared/dj/step";
import { youtube } from "./youtube";
import { freshRoom, RoomEngine, type Output, type Profile, type RoomData } from "../src/shared/engine/room";
import { CODE_RE, LINE_ASK, LINE_OK, type ClientMsg, type ErrorCode, type ServerMsg } from "../src/shared/protocol";
import { drawPicture, drawReady, type Pic } from "./draw";
import { aiScene, type SceneEnv } from "./aiScene";
import { aiTag, type TagEnv } from "./aiTag";
import { Hub, type Reply } from "./hub";
import { LyriaRelay, type LyriaEnv, type LyriaWhy, type RelayMsg } from "./lyria";
import { cleanChoices, drawPrompt, LIMITED } from "../src/shared/draw";
import { decodeGot, decodePiece, encodeGot, encodePiece, PHONE_BYTES_MIN } from "../src/shared/dj/songwire";
import { isWire, openWire, signWire, TALK } from "../src/shared/strike/wire";
import type { StrikeState } from "../src/shared/engine/games/strike";
import { songRows } from "./songRows";
import { skyRoute } from "./sky";
import { ANSWER_HEADERS, cutOff, isLocal, keyPrint, mayPass, networkOf, Pace, strangerId, type Limiter } from "./guard";
import { ShutOut } from "./shut";
import { filled, hitOf, trapAt, type Trap } from "./traps";

export { Hub };
// the door other changle.ca Workers send mail through (a named entrypoint: service bindings only)
export { Mail } from "./mail";
export { Handoff } from "./handoff";
export { Member } from "./member";
export { SignIn } from "./signIn";
export { Tool } from "./tool";
export { Traps } from "./trapsDoor";

export interface Env extends LyriaEnv, SceneEnv, TagEnv {
  ROOMS: DurableObjectNamespace<Room>;
  HUB: DurableObjectNamespace<Hub>;
  RESEND_API_KEY?: string;
  MAIL_FROM?: string;
  ADMIN_EMAILS?: string;
  /** the owner's account: the back office, and the one way in while the site is paused */
  MASTER_EMAIL?: string;
  DEV_SHOW_CODES?: string;
  /** YouTube Data API key: 打碟's song search on the phones (a secret; without it, links still work) */
  YOUTUBE_API_KEY?: string;
  /** Google AI key for drawing anime avatars (a secret: set-ai-key.cmd) */
  GEMINI_API_KEY?: string;
  GEMINI_IMAGE_MODEL?: string;
  /** local runs without a key: "drawing" answers with the picture it was sent */
  DEV_FAKE_DRAW?: string;
  /** local runs only: every table may try Lyria (the DJ booth's private test), not just the owner's */
  DEV_LYRIA_ANYONE?: string;
  /** local runs only: the DJ booth takes a new year's midnight on any day (scripts/dj_midnight_check.py) */
  DEV_ANY_DAY?: string;
  /** the DJ booth's Lyria test: hours a month, all tables together (default 20) */
  DJ_LYRIA_HOURS?: string;
  DEV_COUNT_WRITES?: string;
  /** how fast one network may ask (guard.ts): the API, signing in, a table's door */
  ASKS?: Limiter;
  SIGNS?: Limiter;
  DOORS?: Limiter;
}

/**
 * `screen`: a TV or computer showing the table, with no seat at it; `late`: a phone let in to its seat by its name (Room.opens);
 * `mute`: it says nothing can be heard from it (a big screen, or a phone that is one: Room.listen)
 */
type Attachment = { pid: string; screen?: boolean; late?: boolean; mute?: boolean; /** it takes a list of messages in one */ many?: boolean };

const IDLE_RECHECK = 30 * 60 * 1000; // a table that is over (RoomEngine.over: five hours without playing) but for someone still connected: check every half hour
const LIGHT_SAVE_MS = 10_000; // a light change (a 🔥) is stored with the next save, or after this long
const ALARM_SLACK_MS = 60_000; // an alarm wanted this little later than the one set is left where it is
/**
 * How the table is stored. Cloudflare holds back whatever a table says until what it stored before is safe on several
 * machines: 40 to 60 ms on every tap, more when twenty people tap at once, a third of a second now and then (measured
 * 2026-12-31). A game has no money in it: the phones hear first. Should the machine die in that blink, the table comes
 * back as it was one tap earlier.
 */
const AT_ONCE = { allowUnconfirmed: true } as const;
/**
 * A big table (more lines than FEW) hears what comes thick and fast at most this often, all of it since the last time in one
 * message: twenty votes in half a second, twenty fingers throwing roses. Everything else, and the first of those, goes out
 * at once. On a home's Wi-Fi it is the number of messages that clogs, twenty-one for every tap, not their size: twenty
 * people at the fireworks were four thousand a second.
 */
const BEAT_MS = 40;
const FEW = 8;
/** What only passes by: nothing on a screen waits for it, or goes by the order it comes in. */
const PASSING = new Set<string>(["spark", "react", "loud", "turn", "poke", "drank", "toss", "throw", "cheer", "lean", "pull"]);
/** With a big screen what is thrown at a celebration is seen there alone: a phone hears this often that it goes on (online/fire/FireShow.tsx). */
const SPARK_MS = 700;
// what one phone may send: a finger drawing or turning the table sends 10 to 25 messages a second
const BURST = 160;
const PER_SECOND = 45;
/** Sitting down asks the hub who this is: it counts as this many messages, so nobody does it all day. */
const HELLO_COST = 12;
/** Among a seat's keys: its first phone was put out by one let in after it, and hasn't been back since. */
const PUT_OUT = "put-out";
/** The lines one table takes: twenty phones and their big screens, with room for the ones coming back. */
const LINES_MAX = 100;
/** 趁热打铁 through here: messages a table may pass on in a day, and how many between two words with the hub (strikeWire). */
const WIRES_TABLE = 300_000;
const WIRES_TOLD = 4_000;
const ORIGINS = [/^https:\/\/(www\.)?changle\.ca$/, /^https:\/\/([a-z0-9-]+\.)?changle-ets\.pages\.dev$/];
/** The site running on a computer by itself: only a server running there too answers it. */
const LOCAL_PAGE = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;

const ours = (origin: string, req: Request) => ORIGINS.some((r) => r.test(origin)) || (LOCAL_PAGE.test(origin) && isLocal(req));

function originOk(req: Request) {
  const o = req.headers.get("Origin");
  return !o || ours(o, req); // (none: non-browser health checks)
}

/**
 * Who may read a response. A picture of someone's face is public: any page may draw it (`*`).
 * Everything else answers our own pages only, with their sign-in cookie; and says it varies by
 * page, so a copy cached for an <img> is never handed to a script that needs permission.
 */
function cors(res: Response, req: Request, cache = "no-store", open = false) {
  const h = new Headers(res.headers);
  const o = req.headers.get("Origin");
  if (open) h.set("Access-Control-Allow-Origin", "*");
  else {
    h.set("Vary", "Origin");
    if (o && ours(o, req)) {
      h.set("Access-Control-Allow-Origin", o);
      h.set("Access-Control-Allow-Credentials", "true");
    }
  }
  h.set("Cache-Control", cache);
  for (const [k, v] of Object.entries(ANSWER_HEADERS)) h.set(k, v);
  return new Response(res.body, { status: res.status, headers: h });
}

/** Asked too fast from one network: come back in a minute. */
const slowDown = (req: Request) => {
  const res = cors(json({ error: "slow-down" }, 429), req);
  res.headers.set("Retry-After", "60");
  return res;
};

const json = (data: unknown, status = 200) => Response.json(data, { status });

/* ---------------- staying signed in ---------------- */

// A phone keeps its session in local storage, which Safari wipes after a week away. The same
// session also rides in a cookie only this server can read (HttpOnly, sent only to /api/auth), so
// a wiped phone gets its sign-in back without a new code.
const SESSION_COOKIE = "cs";
// And a phone that has signed in to an account keeps a second one, for 400 days, signed out or not:
// the account knows its own phones by it (signGates.ts), so a stranger trying codes all day shuts
// only strangers out. It opens nothing by itself.
const PHONE_COOKIE = "kp";

function cookieOf(req: Request, name: string) {
  const m = new RegExp(`(?:^|;\\s*)${name}=([A-Za-z0-9_-]{20,80})`).exec(req.headers.get("Cookie") ?? "");
  return m ? m[1] : "";
}

function withCookie(res: Response, req: Request, name: string, value: string | null) {
  const secure = new URL(req.url).protocol === "https:" ? "; Secure" : "";
  const h = new Headers(res.headers);
  h.append("Set-Cookie", `${name}=${value ?? ""}; Max-Age=${value ? 400 * 86400 : 0}; Path=/api/auth; HttpOnly; SameSite=Lax${secure}`);
  return new Response(res.body, { status: res.status, headers: h });
}
const withSessionCookie = (res: Response, req: Request, token: string | null) => withCookie(res, req, SESSION_COOKIE, token);

/** the phone's own cookie, or a new one for it (given once it has signed in) */
const phoneOf = (req: Request) => cookieOf(req, PHONE_COOKIE) || btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(24)))).replace(/\+/g, "-").replace(/\//g, "_");

/** Where a request comes from, as the owner's alarm says it: "Vancouver, CA · iPhone Safari". */
function placeOf(req: Request): string {
  const cf = req.cf as { city?: string; country?: string } | undefined;
  const ua = req.headers.get("User-Agent") ?? "";
  const on = /iPhone|iPad/.test(ua) ? "iPhone" : /Android/.test(ua) ? "Android" : /Mac OS X/.test(ua) ? "Mac" : /Windows/.test(ua) ? "Windows" : "";
  const by = /MicroMessenger/.test(ua) ? "微信" : /Edg\//.test(ua) ? "Edge" : /Chrome|CriOS/.test(ua) ? "Chrome" : /Firefox|FxiOS/.test(ua) ? "Firefox" : /Safari/.test(ua) ? "Safari" : "";
  return [[cf?.city, cf?.country].filter(Boolean).join(", "), [on, by].filter(Boolean).join(" ")].filter(Boolean).join(" · ");
}

/* ---------------- exchange rates ---------------- */

type Fx = { rates: Record<string, number>; at: number; source: string };
/** the currency tool's eleven, then the ones of places people go, for a 两清 ledger (src/split/currencies.ts) */
const KEEP = ["USD", "CAD", "CNY", "HKD", "EUR", "GBP", "JPY", "AUD", "TWD", "KRW", "SGD", "MXN", "THB", "VND", "MYR", "PHP", "IDR", "MOP", "NZD", "CHF", "ISK", "NOK", "SEK", "DKK", "CZK", "HUF", "PLN", "TRY", "AED", "EGP", "MAD", "INR", "DOP", "CRC", "PEN", "BRL"];

async function fetchRates(): Promise<Fx> {
  const pick = (r: Record<string, unknown>) => {
    const out: Record<string, number> = {};
    for (const k of KEEP) {
      const v = Number(r[k]);
      if (Number.isFinite(v) && v > 0) out[k] = v;
    }
    out.USD = 1;
    if (!out.CAD || !out.CNY || !out.HKD) throw new Error("missing");
    return out;
  };
  try {
    const r = await fetch("https://api.coinbase.com/v2/exchange-rates?currency=USD", { headers: { Accept: "application/json" } });
    const d = (await r.json()) as { data?: { rates?: Record<string, unknown> } };
    return { rates: pick(d.data?.rates ?? {}), at: Date.now(), source: "coinbase" };
  } catch {
    /* next source */
  }
  try {
    const r = await fetch("https://open.er-api.com/v6/latest/USD");
    const d = (await r.json()) as { rates?: Record<string, unknown>; time_last_update_unix?: number };
    return { rates: pick(d.rates ?? {}), at: (d.time_last_update_unix ?? Date.now() / 1000) * 1000, source: "open.er-api.com" };
  } catch {
    /* next source */
  }
  const r = await fetch("https://api.frankfurter.dev/v1/latest?base=USD");
  const d = (await r.json()) as { rates?: Record<string, unknown> };
  return { rates: pick(d.rates ?? {}), at: Date.now(), source: "frankfurter" };
}

/** where the edge keeps the owner's edits to the site's words (GET /copy) */
const copyKey = () => new Request("https://rooms.changle.ca/__copy/v1");
const doorsKey = () => new Request("https://rooms.changle.ca/__doors/v1");
const stepKey = (video: string) => new Request(`https://rooms.changle.ca/__step/${encodeURIComponent(video)}`);

async function fx(req: Request, ctx: ExecutionContext) {
  const cache = (caches as unknown as { default: Cache }).default;
  const key = new Request("https://rooms.changle.ca/__fx/v1");
  const hit = await cache.match(key);
  if (hit) return cors(hit, req, "public, max-age=30");
  try {
    const data = await fetchRates();
    const res = new Response(JSON.stringify(data), { headers: { "Content-Type": "application/json", "Cache-Control": "public, max-age=60" } });
    ctx.waitUntil(cache.put(key, res.clone()));
    return cors(res, req, "public, max-age=30");
  } catch {
    return cors(json({ error: "unavailable" }, 503), req);
  }
}

/* ---------------- the traps (traps.ts) ---------------- */

const shutOut = new ShutOut("https://rooms.changle.ca/__shut/v1");
const hubOf = (env: Env) => env.HUB.get(env.HUB.idFromName("hub"));
const isShut = (net: string, env: Env, ctx: ExecutionContext) => shutOut.has(net, () => hubOf(env).shutNets(), (p) => ctx.waitUntil(p));

/** Somebody came to one: written down, once a network while it's shut out. */
async function rung(req: Request, env: Env, ctx: ExecutionContext, trap: Trap): Promise<void> {
  const net = networkOf(req.headers.get("CF-Connecting-IP"));
  const hit = hitOf(req, net, trap);
  if (!hit || !(await mayPass(env.ASKS, net)) || (await isShut(net, env, ctx))) return;
  const nets = await hubOf(env).trap(hit);
  if (nets) await shutOut.learn(nets);
}

/** An address of changle.ca that brings nobody anywhere (wrangler.jsonc sends only those here): they get what the site gives for any address it doesn't know. */
async function trapped(req: Request, env: Env, ctx: ExecutionContext, url: URL): Promise<Response> {
  const trap = trapAt(url.pathname);
  if (trap) ctx.waitUntil(rung(req, env, ctx, trap).catch((e) => console.error("trap", e)));
  const res = await fetch(req).catch(() => null);
  if (!res || res.status >= 500) return new Response("not found", { status: 404, headers: { ...ANSWER_HEADERS, "Cache-Control": "no-store" } });
  // (to a program that can't unpack an answer, the site itself doesn't say how it may be packed)
  if ((req.cf as { clientAcceptEncoding?: string } | undefined)?.clientAcceptEncoding) return res;
  const plain = new Response(res.body, res);
  plain.headers.delete("Vary");
  return plain;
}

/**
 * What a network that's shut out still gets without a sign-in: what's the same for everyone (a page or a game opens as
 * ever); people's pictures, which a browser asks for by themselves; the ways a sign-in comes back or ends; the links
 * in our letters that undo what somebody else did; and Stripe, on nobody's network.
 */
const STILL = /^\/(status|copy|doors|time|live|fx|sky|songs|yt\/.*|(avatar|figure)\/u.*|auth\/(restore|keep|logout)|(delete|email)\/cancel|stripe\/webhook)$/;

/* ---------------- the API ---------------- */

async function api(req: Request, env: Env, ctx: ExecutionContext, url: URL): Promise<Response> {
  const path = url.pathname.replace(/^\/api/, "");
  // (Stripe's events aren't a phone's: they come from its own machines, signed)
  const net = networkOf(req.headers.get("CF-Connecting-IP"));
  if (path !== "/stripe/webhook") {
    if (!(await mayPass(env.ASKS, net))) return slowDown(req);
    if (/^\/auth\/(code|verify|signup|google)$/.test(path) && !(await mayPass(env.SIGNS, net))) return slowDown(req);
  }
  const auth = req.headers.get("Authorization") ?? "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7).trim() : "";
  if (!STILL.test(path) && (await isShut(net, env, ctx)) && !(token && (await hubOf(env).knows(token)))) return cors(json({ error: "shut-out" }, 403), req);
  if (path === "/fx" && req.method === "GET") return fx(req, ctx);
  // the weather outside the world clock's windows
  if (path === "/sky" && req.method === "GET") {
    const { res, cache } = await skyRoute(url, ctx);
    return cors(res, req, cache);
  }
  // the time, so every phone and TV plays the background music on the same beat (lib/station.ts)
  if (path === "/time" && req.method === "GET") return cors(json({ now: Date.now() }), req);
  // 猜歌名's 一人一首 on one phone: the few songs its players found
  if (path === "/songs" && req.method === "GET") return cors(songRows(url), req, "public, max-age=3600");
  // 打碟's songs from YouTube: a link's title, a search (the owner's key)
  if (path.startsWith("/yt/") && req.method === "GET") {
    const res = await youtube(path, url, env, ctx);
    if (res) return cors(res, req, res.headers.get("Cache-Control") ?? "no-store");
  }
  const hub = env.HUB.get(env.HUB.idFromName("hub"));
  // Stripe's events (worker/stripe.ts): the body handed over exactly as it came, for its signature
  if (path === "/stripe/webhook" && req.method === "POST") {
    if (Number(req.headers.get("Content-Length") ?? 0) > 1_000_000) return new Response("size", { status: 413 });
    const r = await hub.stripeWebhook(await req.text(), req.headers.get("Stripe-Signature") ?? "");
    return new Response(r.body, { status: r.status, headers: { "Content-Type": "text/plain" } });
  }
  if (path === "/live") {
    if (!originOk(req)) return new Response("forbidden", { status: 403 });
    return hub.fetch(req);
  }
  if (req.method !== "GET" && !originOk(req)) return new Response("forbidden", { status: 403 });
  const type = req.headers.get("Content-Type") ?? "";
  // (the largest body is a photo for drawing, as base64: about 1 MB)
  if (Number(req.headers.get("Content-Length") ?? 0) > 1_500_000) return cors(json({ error: "size" }, 413), req);

  // is the site open? every phone asks now and then: answered from the edge for 10 seconds
  if (path === "/status" && req.method === "GET") {
    const cache = (caches as unknown as { default: Cache }).default;
    const key = new Request("https://rooms.changle.ca/__status/v1");
    const hit = await cache.match(key);
    if (hit) return cors(hit, req);
    const res = json(await hub.status());
    const keep = new Response(res.clone().body, { headers: { "Content-Type": "application/json", "Cache-Control": "public, max-age=10" } });
    ctx.waitUntil(cache.put(key, keep));
    return cors(res, req);
  }
  // the owner's edits to the site's words, the same for everyone (lib/copy.ts): from the edge for a
  // minute, and dropped from it here when he saves one
  if (path === "/copy" && req.method === "GET") {
    const cache = (caches as unknown as { default: Cache }).default;
    const hit = await cache.match(copyKey());
    if (hit) return cors(hit, req, "public, max-age=60");
    const res = json(await hub.copy());
    const keep = new Response(res.clone().body, { headers: { "Content-Type": "application/json", "Cache-Control": "public, max-age=60" } });
    ctx.waitUntil(cache.put(copyKey(), keep));
    return cors(res, req, "public, max-age=60");
  }
  // 打碟: where a song's beats fall, as somebody tapped them (steps.ts): from the edge for a few minutes
  if (path === "/step" && req.method === "GET") {
    const video = url.searchParams.get("v") ?? "";
    if (!VIDEO.test(video)) return cors(json({ error: "v" }, 400), req);
    const cache = (caches as unknown as { default: Cache }).default;
    const key = stepKey(video);
    const hit = await cache.match(key);
    if (hit) return cors(hit, req, "public, max-age=60");
    const res = json(await hub.step(video));
    ctx.waitUntil(cache.put(key, new Response(res.clone().body, { headers: { "Content-Type": "application/json", "Cache-Control": "public, max-age=300" } })));
    return cors(res, req, "public, max-age=60");
  }
  // which tools ask for a sign-in at the door (src/shared/doors.ts): kept and dropped as the words are
  if (path === "/doors" && req.method === "GET") {
    const cache = (caches as unknown as { default: Cache }).default;
    const hit = await cache.match(doorsKey());
    if (hit) return cors(hit, req, "public, max-age=30");
    const res = json(await hub.doors());
    const keep = new Response(res.clone().body, { headers: { "Content-Type": "application/json", "Cache-Control": "public, max-age=60" } });
    ctx.waitUntil(cache.put(doorsKey(), keep));
    return cors(res, req, "public, max-age=30");
  }
  // a sign-in kept in the cookie, for a phone whose storage was wiped (no body, no headers:
  // asked without a preflight)
  if (path === "/auth/restore" && req.method === "POST") {
    // (nothing kept is the usual answer for a visitor: 204, not an error)
    const kept = cookieOf(req, SESSION_COOKIE);
    if (!kept) return cors(new Response(null, { status: 204 }), req);
    const phone = phoneOf(req);
    const r = await hub.restore(kept, phone);
    const res = withSessionCookie(r ? json(r) : new Response(null, { status: 204 }), req, r ? kept : null);
    return cors(r ? withCookie(res, req, PHONE_COOKIE, phone) : res, req);
  }
  // a phone signed in from before the cookie (or whose cookie is getting old) asks for a fresh one
  if (path === "/auth/keep" && req.method === "POST") {
    const phone = phoneOf(req);
    const r = token ? await hub.restore(token, phone) : null;
    return cors(r ? withCookie(withSessionCookie(json({ ok: true }), req, token), req, PHONE_COOKIE, phone) : json({ error: "signin" }, 401), req);
  }
  if (path === "/avatar/allowance" && req.method === "POST") {
    let b: Record<string, unknown> = {};
    try {
      b = (await req.json()) as Record<string, unknown>;
    } catch {
      /* none */
    }
    const r = await hub.drawAllowance({ token, ticket: typeof b.ticket === "string" ? b.ticket : "" });
    return cors("error" in r ? json(r, 401) : json(r), req);
  }
  if (path === "/avatar/draw" && req.method === "POST") return cors(await drawAvatar(req, env, hub, token), req);
  // 现编一出: a scene for 戏精大赏, written while the table watches (a line of JSON at a time)
  if (path === "/ai/scene" && req.method === "POST") return cors(await aiScene(await req.json().catch(() => null), env, hub, { token, device: (req.headers.get("X-Device") ?? "").slice(0, 48) }, ctx), req);
  // 拍价签: price tags read off a photo for 哪个更划算 (/tools/price)
  if (path === "/ai/tag" && req.method === "POST") return cors(await aiTag(req, env, hub, { token, device: (req.headers.get("X-Device") ?? "").slice(0, 48) }), req);
  let body: unknown = undefined;
  let bytes: ArrayBuffer | undefined;
  if (req.method === "GET") body = Object.fromEntries(url.searchParams);
  else if (type.startsWith("image/")) {
    const len = Number(req.headers.get("Content-Length") ?? 0);
    if (len > 450_000) return cors(json({ error: "size" }, 413), req);
    bytes = await req.arrayBuffer();
    if (bytes.byteLength > 450_000) return cors(json({ error: "size" }, 413), req);
  } else {
    try {
      body = await req.json();
    } catch {
      body = {};
    }
  }
  // (a box nobody sees, on the sign-in form: a robot filled it in, and does so again; a person's page empties it and asks them once more)
  if (path === "/auth/code" && filled(body)) {
    ctx.waitUntil(rung(req, env, ctx, "sign-in"));
    return cors(json({ error: "again" }, 400), req);
  }
  // signing out ends the session in the cookie too, even when the phone had lost its own copy
  const kept = path === "/auth/logout" ? cookieOf(req, SESSION_COOKIE) : "";
  const signing = /^\/auth\/(code|verify|google|signup)$/.test(path);
  const phone = signing ? phoneOf(req) : "";
  const r = (await hub.call({
    method: req.method,
    path,
    token: token || kept,
    device: (req.headers.get("X-Device") ?? "").slice(0, 48),
    ip: net,
    body,
    bytes,
    type,
    ...(signing ? { phone } : {}),
    // (where from: for the owner's alarms and his log)
    ...(signing || /^\/(admin|me\/passkeys)\//.test(path) ? { place: placeOf(req) } : {}),
  })) as unknown as Reply;
  if (r.bytes)
    return cors(
      new Response(r.bytes, { status: r.status, headers: { "Content-Type": r.type ?? "application/octet-stream", "X-Content-Type-Options": "nosniff" } }),
      req,
      r.cache ?? "no-store",
      r.status === 200 && /^\/(avatar|figure)\//.test(path),
    );
  if (path === "/admin/copy" && req.method === "POST" && r.status === 200) ctx.waitUntil((caches as unknown as { default: Cache }).default.delete(copyKey()));
  if (path === "/step" && r.status === 200) ctx.waitUntil((caches as unknown as { default: Cache }).default.delete(stepKey(String((body as { v?: unknown }).v))));
  if (path === "/admin/doors" && r.status === 200) ctx.waitUntil((caches as unknown as { default: Cache }).default.delete(doorsKey()));
  if (path === "/admin/traps/in" && r.status === 200) ctx.waitUntil(hub.shutNets().then((nets) => shutOut.learn(nets)));
  let res = json(r.json ?? {}, r.status);
  // a new session (signed in, or signed up) goes into the cookie as well; signing out clears it
  const fresh = (r.json as { token?: unknown } | undefined)?.token;
  if (/^\/auth\/(verify|google|signup)$/.test(path) && typeof fresh === "string") res = withCookie(withSessionCookie(res, req, fresh), req, PHONE_COOKIE, phone);
  if (path === "/auth/logout") res = withSessionCookie(res, req, null);
  return cors(res, req);
}

/**
 * POST /api/avatar/draw: { image (base64), mime, from, choices, ticket? }. `from` is "photo" (a
 * photo of you), "figure" (a drawing, sent back to change it) or "saved" (the figure you chose
 * before: no image sent, the hub has it). The hub says whether this person may draw now; the
 * picture goes to the image model with words built only from the choice lists, and the drawing
 * comes straight back. Nothing is kept.
 */
async function drawAvatar(req: Request, env: Env, hub: DurableObjectStub<Hub>, token: string): Promise<Response> {
  let b: Record<string, unknown>;
  try {
    b = (await req.json()) as Record<string, unknown>;
  } catch {
    return json({ error: "bad" }, 400);
  }
  if (!drawReady(env)) return json({ error: "not-ready" }, 503);
  const from = b.from === "figure" || b.from === "saved" ? b.from : "photo";
  let pic: Pic;
  if (from === "saved") {
    const saved = token ? await hub.savedFigure(token) : null;
    if (!saved) return json({ error: "signin" }, 401);
    pic = saved;
  } else {
    const image = typeof b.image === "string" ? b.image : "";
    const mime = typeof b.mime === "string" && /^image\/(jpeg|png|webp)$/.test(b.mime) ? b.mime : "";
    if (!image || !mime || image.length > 1_400_000 || !/^[A-Za-z0-9+/]+=*$/.test(image)) return json({ error: "size" }, 400);
    pic = { mime, b64: image };
  }
  const ip = networkOf(req.headers.get("CF-Connecting-IP"));
  const choices = cleanChoices(b.choices);
  const gate = await hub.drawGate({ token, ticket: typeof b.ticket === "string" ? b.ticket : "", ip, limited: LIMITED.includes(choices.outfit) });
  if ("error" in gate) {
    const status = gate.error === "signin" ? 401 : gate.error === "paused" ? 503 : ["banned", "locked", "members"].includes(gate.error) ? 403 : 429;
    return json({ error: gate.error }, status);
  }
  const r = await drawPicture(env, pic, drawPrompt(choices, from === "photo" ? "photo" : "figure"));
  if (!r.ok) {
    // (a refusal still counts: the same photo would be refused again)
    if (r.code !== "blocked") await hub.drawRefund({ key: gate.key, ip });
    console.log("draw failed", r.code, r.detail ?? "");
    const left = gate.left === null ? null : gate.left + (r.code === "blocked" ? 0 : 1);
    return json({ error: r.code, left }, r.code === "blocked" ? 422 : 502);
  }
  return json({ image: r.pic.b64, mime: r.pic.mime, left: gate.left });
}

export default {
  async fetch(req: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(req.url);
    if (url.hostname === "changle.ca") return trapped(req, env, ctx, url);
    if (req.method === "OPTIONS") {
      return cors(
        new Response(null, {
          status: 204,
          headers: {
            "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
            "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Device",
            "Access-Control-Max-Age": "86400",
          },
        }),
        req,
      );
    }
    if (url.pathname.startsWith("/api/")) return api(req, env, ctx, url);
    if (url.pathname === "/" || url.pathname === "/health") return cors(new Response("changle rooms ok"), req);
    const m = /^\/room\/([A-Za-z0-9]{4})\/(ws|info|lyria|data|show)$/.exec(url.pathname);
    if (!m) return cors(new Response("not found", { status: 404 }), req);
    if (!originOk(req)) return new Response("forbidden", { status: 403 });
    if (!(await mayPass(env.DOORS, networkOf(req.headers.get("CF-Connecting-IP"))))) return slowDown(req);
    const code = m[1].toUpperCase();
    if (!CODE_RE.test(code)) return cors(new Response("bad code", { status: 400 }), req);
    if (m[2] === "show") return cors(req.method === "POST" ? await showHere(env, code, (url.searchParams.get("table") ?? "").toUpperCase()) : new Response("POST", { status: 405 }), req);
    const stub = env.ROOMS.get(env.ROOMS.idFromName(code));
    const inner = new URL(req.url);
    inner.searchParams.set("code", code);
    const res = await stub.fetch(new Request(inner.toString(), req));
    return m[2] === "info" || m[2] === "data" ? cors(res, req) : res;
  },
} satisfies ExportedHandler<Env>;

/**
 * POST /room/SCREEN/show?table=TABLE: someone at a table has scanned the code on a big screen (SCREEN). If
 * nobody is sitting at that one, the screen shows their table instead. Whoever can read a screen's code is
 * standing in front of it, and the worst they can do is show it another table: no more is asked of them.
 */
async function showHere(env: Env, screen: string, table: string): Promise<Response> {
  if (!CODE_RE.test(table) || table === screen) return json({ error: "table" }, 400);
  const room = (code: string, path: string, init?: RequestInit) => env.ROOMS.get(env.ROOMS.idFromName(code)).fetch(`https://rooms.changle.ca/room/${code}/${path}`, init);
  const there = (await (await room(table, `info?code=${table}`)).json()) as { exists: boolean; seated: number };
  if (!there.exists || !there.seated) return json({ error: "table" }, 404);
  return room(screen, `show?code=${screen}&table=${table}`, { method: "POST" });
}

export class Room extends DurableObject<Env> {
  private engine: RoomEngine | null = null;
  /** the DJ booth's Lyria stream for this table, while there is one (worker/lyria.ts) */
  private lyria: LyriaRelay | null = null;
  /** when the table was last stored (light changes wait for the next save, or this long) */
  private savedAt = 0;
  /** when the alarm was last set for (unknown after a cold start) */
  private alarmAt: number | undefined = undefined;
  /** the DJ booth's song files from phones: the bytes each phone sent the big screen this minute (songPiece) */
  private songBytes = new Map<string, { at: number; bytes: number }>();
  /** 趁热打铁: what its phones have passed each other through here today (strikeWire) */
  private wires = { day: "", n: 0, told: 0, off: false };
  /** how fast each line may talk (see PER_SECOND) */
  private pace = new Pace(BURST, PER_SECOND);
  /**
   * The keys to each seat, as fingerprints. A seat's id is no secret (everyone at the table is sent
   * it, to say whose turn it is), so the id alone doesn't open the seat: the phone that sat down there
   * shows its key every time it comes back. First its key, then those of phones let in later under the
   * same name (`opens`). Kept beside the table's own data, and never sent to anyone.
   */
  private keys: Record<string, string[]> = {};

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    // a phone asks every few seconds whether its line is still up: answered without waking the table,
    // which costs nothing, so a dropped line shows within seconds and not after the better part of a minute
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair(LINE_ASK, LINE_OK));
  }

  /** False once a line has sent far more than any finger can: the rest is dropped until it calms down, and a line that never does is closed. */
  private mayTalk(ws: WebSocket, cost = 1) {
    const how = this.pace.next(ws, Date.now(), cost);
    if (how === "cut") cutOff(ws);
    return how === "take";
  }

  private async load(code?: string): Promise<RoomEngine> {
    if (this.engine) return this.engine;
    const data = (await this.ctx.storage.get<RoomData>("room")) ?? freshRoom(code ?? "", Date.now());
    this.keys = (await this.ctx.storage.get<Record<string, string[]>>("keys")) ?? {};
    if (!data.code && code) data.code = code;
    if (!data.strokes) data.strokes = (await this.ctx.storage.get("strokes")) ?? [];
    // after a cold start, presence comes from the sockets that are actually still open
    const socks = this.sockets();
    const live = new Set(socks.filter((s) => !s.screen).map((s) => s.pid));
    for (const seat of data.seats) seat.on = live.has(seat.id);
    data.screens = socks.filter((s) => s.screen).length;
    data.mute = this.nothingHeard(data) || undefined;
    this.engine = new RoomEngine(data, { now: () => Date.now(), rand: () => Math.random(), anyDay: this.env.DEV_ANY_DAY === "1" });
    return this.engine;
  }

  private sockets() {
    const out: { ws: WebSocket; pid: string; screen: boolean; late: boolean; mute: boolean; many: boolean }[] = [];
    for (const ws of this.ctx.getWebSockets()) {
      const a = ws.deserializeAttachment() as Attachment | null;
      if (a?.pid) out.push({ ws, pid: a.pid, screen: !!a.screen, late: !!a.late, mute: !!a.mute, many: !!a.many });
    }
    return out;
  }

  /** There is a big screen here, or a phone that is one, and all of them say nothing can be heard from them. `except`: a line that is closing. */
  private nothingHeard(d: RoomData, except?: WebSocket) {
    const phones = new Set(d.seats.filter((s) => s.watch && s.on).map((s) => s.id));
    const all = this.sockets().filter((s) => s.ws !== except && (s.screen || phones.has(s.pid)));
    return all.length > 0 && all.every((s) => s.mute);
  }

  private screenCount(except?: WebSocket) {
    return this.sockets().filter((s) => s.screen && s.ws !== except).length;
  }

  private send(ws: WebSocket, msg: ServerMsg) {
    this.say(ws, JSON.stringify(msg));
  }

  private say(ws: WebSocket, words: string) {
    try {
      ws.send(words);
    } catch {
      /* socket already gone */
    }
  }

  async fetch(req: Request): Promise<Response> {
    const url = new URL(req.url);
    const code = url.searchParams.get("code") ?? "";
    const engine = await this.load(code);
    if (url.pathname.endsWith("/lyria")) return this.lyriaSocket(req, url);
    // a game's big data (the DJ booth's song list): fetched once, not sent with every view
    if (url.pathname.endsWith("/data")) return Response.json(engine.gameData(), { headers: { "Cache-Control": "no-store" } });
    if (url.pathname.endsWith("/show")) {
      const may = engine.handOver;
      if (may !== "ok") return json({ error: may }, may === "taken" ? 409 : 404);
      for (const s of this.sockets()) if (s.screen) this.send(s.ws, { t: "show", code: url.searchParams.get("table") ?? "" });
      return json({ ok: true });
    }
    if (req.headers.get("Upgrade") !== "websocket") return Response.json(engine.info());
    if (this.ctx.getWebSockets().length >= LINES_MAX) {
      // (lines that never said who they are make room first)
      for (const ws of this.ctx.getWebSockets())
        if (!(ws.deserializeAttachment() as Attachment | null)?.pid)
          try {
            ws.close(4008, "say hello");
          } catch {
            /* gone */
          }
      if (this.sockets().length >= LINES_MAX) return new Response("full", { status: 503 });
    }
    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair) as [WebSocket, WebSocket];
    this.ctx.acceptWebSocket(server);
    server.serializeAttachment({ pid: "" } satisfies Attachment);
    return new Response(null, { status: 101, webSocket: client });
  }

  /**
   * The keys that open a seat once this phone is in it, or null: it isn't its seat. Its own key, or one
   * the seat has none of yet. Else only someone plainly the same person (RoomEngine.sameSitter): the
   * account the seat belongs to, whose key then comes first; or, the first phone gone, the same name,
   * after the first, which still opens the seat (and, put out by the other, shuts it out for good).
   * `late`: let in after the first; `fresh`: only now.
   */
  private opens(engine: RoomEngine, pid: string, print: string, name: string, who: Profile | null): { keys: string[]; late?: boolean; fresh?: boolean } | null {
    const held = this.keys[pid] ?? [];
    if (!held.length || !engine.d.seats.some((s) => s.id === pid)) return { keys: print ? [print] : [] };
    if (print && held[0] === print) return { keys: held[1] === PUT_OUT ? [print] : held };
    if (print && held.includes(print)) return { keys: held, late: true };
    const by = engine.sameSitter(pid, name, who);
    if (!by) return null;
    if (by === "account") return { keys: print ? [print, ...held.filter((k) => k !== PUT_OUT)].slice(0, 3) : held };
    return { keys: print ? [held[0], ...[...held.slice(1).filter((k) => k !== PUT_OUT), print].slice(-2)] : held, late: true, fresh: true };
  }

  /** A seat's keys from now on; the seats that are gone take theirs with them. */
  private async keepKeys(pid: string, list: string[]) {
    const seats = new Set((this.engine?.d.seats ?? []).map((s) => s.id));
    const keys = Object.fromEntries(Object.entries(this.keys).filter(([id]) => id !== pid && seats.has(id)));
    if (list.length && seats.has(pid)) keys[pid] = list;
    if (JSON.stringify(Object.entries(keys).sort()) === JSON.stringify(Object.entries(this.keys).sort())) return;
    this.keys = keys;
    await this.ctx.storage.put("keys", keys, AT_ONCE);
  }

  async webSocketMessage(ws: WebSocket, raw: string | ArrayBuffer) {
    if (typeof raw !== "string") return isWire(raw) ? this.strikeWire(ws, raw) : this.songPiece(ws, raw);
    if (raw.length > 32_000 || !this.mayTalk(ws)) return;
    let msg: ClientMsg;
    try {
      msg = JSON.parse(raw) as ClientMsg;
    } catch {
      return;
    }
    const engine = await this.load();
    const att = (ws.deserializeAttachment() as Attachment | null) ?? { pid: "" };

    if (msg.t === "ping") {
      // (its answer says that whatever was on its way has come: socket.ts)
      this.flush();
      this.send(ws, { t: "pong", c: Number(msg.c) || 0, s: Date.now() });
      return;
    }

    if (msg.t === "hello") {
      if (!this.mayTalk(ws, HELLO_COST)) return;
      const pid = String(msg.pid ?? "").slice(0, 48);
      const print = await keyPrint(msg.key);
      let who: Profile | null = null;
      let block: ErrorCode | undefined;
      let owner = false;
      // who this is, and whether they may sit down (the site paused, a banned phone)
      try {
        const a = await this.hub().admit({ auth: typeof msg.auth === "string" ? msg.auth : "", pid });
        who = a.who;
        block = a.block;
        owner = !!a.owner;
      } catch {
        who = null;
      }
      const screen = msg.screen === true;
      // someone back on a phone the table doesn't know, as the seat that dropped: that seat is theirs
      const mine = !block && !screen ? engine.claim(pid, String(msg.name ?? ""), !!msg.create, who) : null;
      if (mine) {
        await this.keepKeys(mine, this.opens(engine, mine, print, String(msg.name ?? ""), who)?.keys ?? []);
        // (said to the table, like anyone sitting down: if it isn't them, their friends see it)
        engine.satDown(mine);
        await this.commit(engine.flush());
        this.send(ws, { t: "adopt", pid: mine });
        return;
      }
      // someone else's seat, by its id but without its key: they sit down as somebody new
      const seat = block || screen ? { keys: [] } : this.opens(engine, pid, print, String(msg.name ?? ""), who);
      if (!seat) {
        this.send(ws, { t: "adopt", pid: strangerId() });
        return;
      }
      const look = msg.look && typeof msg.look === "object" ? msg.look : null;
      const err = block ?? (screen ? engine.screenHello(pid, !!msg.create, typeof msg.game === "string" ? msg.game : undefined) : engine.hello(pid, String(msg.name ?? ""), !!msg.create, who, look));
      if (err) {
        this.send(ws, { t: "error", code: err });
        try {
          ws.close(4004, err);
        } catch {
          /* gone */
        }
        engine.flush();
        return;
      }
      if (seat.fresh) engine.satDown(pid);
      ws.serializeAttachment({ pid, screen, ...(seat.late ? { late: true } : {}), ...(att.mute ? { mute: true } : {}), ...(msg.many === true ? { many: true } : {}) } satisfies Attachment);
      const putsOut = !!seat.late && this.sockets().some((s) => s.pid === pid && s.ws !== ws && !s.late);
      if (!screen) await this.keepKeys(pid, putsOut ? [seat.keys[0], PUT_OUT, ...seat.keys.slice(1).filter((k) => k !== PUT_OUT)] : seat.keys);
      // one of the site owner's accounts: any table is his when he likes (the DJ booth's private Lyria test listens to it too)
      if (!screen) engine.setOwner(pid, owner || this.env.DEV_LYRIA_ANYONE === "1", owner);
      // one socket per phone (or screen): an older one for the same id is retired
      for (const s of this.sockets()) if (s.pid === pid && s.ws !== ws) {
        try {
          s.ws.serializeAttachment({ pid: "" } satisfies Attachment);
          s.ws.close(4000, "replaced");
        } catch {
          /* gone */
        }
      }
      engine.setScreens(this.screenCount());
      engine.setMute(this.nothingHeard(engine.d));
      await this.commit(engine.flush());
      this.send(ws, { t: "strokes", list: engine.d.strokes });
      return;
    }

    if (!att.pid) return;
    if (msg.t === "mute") {
      ws.serializeAttachment({ ...att, mute: msg.on === true || undefined } satisfies Attachment);
      engine.setMute(this.nothingHeard(engine.d));
      await this.commit(engine.flush());
      return;
    }
    // a big screen only watches, except what the game on it listens to (the DJ booth's speaker);
    // anything the game didn't take costs nothing
    if (att.screen) {
      if (msg.t === "act" && msg.a?.a === "g") {
        const took = engine.screenAct(att.pid, msg.a.g);
        const out = engine.flush();
        if (took) await this.commit(out);
      } else if (msg.t === "act" && msg.a?.a === "tv") {
        engine.screenEve(msg.a, att.pid);
        await this.commit(engine.flush());
      }
      return;
    }
    if (msg.t === "act") {
      engine.act(att.pid, msg.a);
      // (a phone becomes the big screen, or stops being it)
      if (engine.d.mute || msg.a?.a === "watch") engine.setMute(this.nothingHeard(engine.d));
      await this.commit(engine.flush());
      return;
    }
    if (msg.t === "stroke") {
      engine.stroke(att.pid, msg.op);
      await this.commit(engine.flush());
    }
  }

  /**
   * A piece of a song file a player's phone sends the big screen (the DJ booth's songs from a phone,
   * songwire.ts; anyone seated at the booth since Nov 13, Steve: "要允许所有玩家都可以上传自己的歌上去，
   * 不仅是host"): a minute's worth a phone at a time; checked, marked as theirs, passed straight on
   * to the big screens, and never kept.
   */
  private async songPiece(ws: WebSocket, raw: ArrayBuffer) {
    const att = ws.deserializeAttachment() as Attachment | null;
    // (the big screen's word on how much of a phone's file it has: to that phone, nobody else)
    if (att?.screen) {
      const got = decodeGot(raw);
      if (!got?.by || !this.mayTalk(ws)) return;
      const out = encodeGot({ id: got.id, got: got.got });
      for (const s of this.sockets())
        if (!s.screen && s.pid === got.by)
          try {
            s.ws.send(out);
          } catch {
            /* gone */
          }
      return;
    }
    if (!att?.pid) return;
    const piece = decodePiece(raw);
    if (!piece) return;
    const engine = await this.load();
    if (engine.d.game?.id !== "dj" || !engine.d.seats.some((x) => x.id === att.pid)) return;
    // (禁言: their songs still play; their photos don't go up)
    if (piece.h.type.startsWith("image/") && engine.isQuiet(att.pid)) return;
    const now = Date.now();
    for (const [pid, m] of this.songBytes) if (now - m.at > 60_000) this.songBytes.delete(pid);
    const mine = this.songBytes.get(att.pid) ?? { at: now, bytes: 0 };
    if (mine.bytes + piece.bytes.length > PHONE_BYTES_MIN) return;
    mine.bytes += piece.bytes.length;
    this.songBytes.set(att.pid, mine);
    const out = encodePiece({ ...piece.h, by: att.pid }, piece.bytes);
    for (const s of this.sockets())
      if (s.screen)
        try {
          s.ws.send(out);
        } catch {
          /* gone */
        }
  }

  /**
   * 趁热打铁's phones to each other (shared/strike/wire.ts): the words two of them need to talk straight from phone to
   * phone, and the hands of whoever can't. Read only as far as whose it is and whom it is for; nothing is kept, stored
   * or sent to anyone else. A seat reaches the hub's phone alone; the hub reaches everybody. A day has a limit.
   */
  private async strikeWire(ws: WebSocket, raw: ArrayBuffer) {
    const att = ws.deserializeAttachment() as Attachment | null;
    const w = att?.pid ? openWire(raw) : null;
    if (!att?.pid || !w || !this.mayTalk(ws)) return;
    const engine = await this.load();
    if (engine.d.game?.id !== "strike") return;
    const s = engine.d.game.s as StrikeState;
    const from = s.lines.indexOf(att.pid);
    if (from < 0 || w.term !== (s.term & 255) || (w.kind !== TALK && !(await this.mayPass()))) return;
    const hub = s.lines.indexOf(s.hub);
    const to = new Set((from === hub ? w.to.filter((i) => i !== from) : [hub]).flatMap((i) => s.lines[i] ?? []));
    if (!to.size) return;
    const out = signWire(raw, from);
    for (const x of this.sockets())
      if (to.has(x.pid))
        try {
          x.ws.send(out);
        } catch {
          /* gone */
        }
  }

  /**
   * One more of those today? Counted here, and every so often with the hub, which counts for all tables together: phones
   * that can't reach each other mustn't use up the day of the whole site.
   */
  private async mayPass(): Promise<boolean> {
    const w = this.wires;
    const day = new Date().toISOString().slice(0, 10);
    if (w.day !== day) this.wires = { day, n: 0, told: 0, off: false };
    const c = this.wires;
    c.n += 1;
    if (c.n - c.told >= WIRES_TOLD) {
      const add = c.n - c.told;
      c.told = c.n;
      try {
        c.off = !(await this.hub().wireMeter(add));
      } catch {
        // (the hub is busy: asked again with the next lot)
      }
    }
    return !c.off && c.n <= WIRES_TABLE;
  }

  async webSocketClose(ws: WebSocket, code: number) {
    await this.drop(ws, code);
  }

  async webSocketError(ws: WebSocket) {
    await this.drop(ws, 1011);
  }

  private async drop(ws: WebSocket, code: number) {
    const att = ws.deserializeAttachment() as Attachment | null;
    try {
      ws.close(code === 1005 || code === 1006 ? 1000 : code, "bye");
    } catch {
      /* already closed */
    }
    if (!att?.pid) return;
    const engine = await this.load();
    if (att.screen) {
      // (back on another line already: it never went)
      const back = this.sockets().some((s) => s.screen && s.pid === att.pid && s.ws !== ws);
      engine.setScreens(this.screenCount(ws), back ? undefined : att.pid);
      engine.setMute(this.nothingHeard(engine.d, ws));
      await this.commit(engine.flush());
      return;
    }
    if (this.sockets().some((s) => s.pid === att.pid && s.ws !== ws)) return;
    engine.setOnline(att.pid, false);
    engine.setMute(this.nothingHeard(engine.d, ws));
    await this.commit(engine.flush());
  }

  async alarm() {
    const engine = await this.load();
    // (before its clocks: one that is over has nothing left to do)
    if (engine.over) {
      const code = engine.d.code;
      await this.ctx.storage.deleteAll();
      this.engine = null;
      this.keys = {};
      if (code) await this.hub().roomReport({ code, game: "", screens: 0, seats: [] }).catch(() => {});
      return;
    }
    engine.due();
    await this.commit(engine.flush(), true);
  }

  private hub() {
    return this.env.HUB.get(this.env.HUB.idFromName("hub"));
  }

  /**
   * Why this table may not stream Lyria now (null: it may): the DJ booth up with music playing,
   * one of the owner's accounts seated, and the asking speaker a big screen at this table.
   */
  private lyriaWhyNot(sid?: string): LyriaWhy | null {
    const d = this.engine?.d;
    if (!d || d.game?.id !== "dj") return "game";
    const phase = (d.game.s as { phase?: string }).phase;
    if (phase === "wait" || phase === "end") return "set";
    const owner = this.env.DEV_LYRIA_ANYONE === "1" ? d.seats.length > 0 : d.seats.some((s) => s.owner);
    if (!owner) return "private";
    if (sid !== undefined && !this.sockets().some((s) => s.screen && s.pid === sid)) return "screen";
    return null;
  }

  /**
   * A big screen at this table asking for the Lyria stream (the DJ booth's speaker): checked here,
   * then handed to the relay. A plain socket, not a hibernating one: while a stream plays, the
   * table stays awake anyway.
   */
  private async lyriaSocket(req: Request, url: URL): Promise<Response> {
    if (req.headers.get("Upgrade") !== "websocket") return new Response("websocket only", { status: 426 });
    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair) as [WebSocket, WebSocket];
    server.accept();
    const no = (why: LyriaWhy) => {
      try {
        server.send(JSON.stringify({ t: "no", why } satisfies RelayMsg));
        server.close(1000, "no");
      } catch {
        /* gone */
      }
      return new Response(null, { status: 101, webSocket: client });
    };
    const sid = url.searchParams.get("sid") ?? "";
    const why = sid ? this.lyriaWhyNot(sid) : "screen";
    if (why) return no(why);
    if (!LyriaRelay.configured(this.env)) return no("off");
    // the month's cap: without an answer from the meter, no new stream (an experimental model with
    // no published price)
    try {
      const m = await this.hub().lyriaMeter(0);
      if (m.used >= m.cap) return no("cap");
    } catch {
      return no("off");
    }
    this.lyria ??= new LyriaRelay(this.env, {
      whyNot: (s) => this.lyriaWhyNot(s),
      meter: (add) => this.hub().lyriaMeter(add),
    });
    this.lyria.join(server, sid);
    return new Response(null, { status: 101, webSocket: client });
  }

  /** The owner's back office takes someone off this table (and, banned, keeps them off it). */
  async adminKick(pid: string, ban: boolean): Promise<boolean> {
    const engine = await this.load();
    const gone = engine.adminKick(pid, ban);
    await this.commit(engine.flush());
    return gone;
  }

  /** The site is paused: everyone leaves the table, except the owner. */
  async pauseAll(keepUid: string) {
    const engine = await this.load();
    for (const s of this.sockets()) {
      const seat = engine.d.seats.find((x) => x.id === s.pid);
      if (!s.screen && seat?.uid && seat.uid === keepUid) continue;
      this.send(s.ws, { t: "error", code: "paused" });
      try {
        s.ws.serializeAttachment({ pid: "" } satisfies Attachment);
        s.ws.close(4004, "paused");
      } catch {
        /* gone */
      }
      if (s.screen) continue;
      if (seat) engine.setOnline(seat.id, false);
    }
    engine.setScreens(this.screenCount());
    await this.commit(engine.flush());
  }

  /** Tell the hub who is at this table, whenever that changes (for the back office). */
  private lastReport = "";
  private report() {
    const d = this.engine?.d;
    if (!d?.code) return;
    const seats = d.seats.map((s) => ({ pid: s.id, name: s.name, on: s.on, ...(s.uid ? { uid: s.uid } : {}) }));
    const game = d.game?.id ?? "";
    const screens = d.screens ?? 0;
    const sig = JSON.stringify([game, seats, screens]);
    if (sig === this.lastReport) return;
    this.lastReport = sig;
    void this.hub()
      .roomReport({ code: d.code, game, screens, seats })
      .catch(() => {
        this.lastReport = "";
      });
  }

  /** What is still to be said: how the table looks, if that has changed, and what happened, in order. */
  private pile: { view: boolean; words: { json: string; but?: string; spark?: boolean }[] } = { view: false, words: [] };
  /** when the table last spoke, and when the phones last heard of a spark */
  private spoke = 0;
  private sparked = 0;
  private later: ReturnType<typeof setTimeout> | null = null;

  /** What came of it, to every line: who has to go, how the table looks to each of them now, what happened. */
  private tell(out: Output) {
    const socks = this.sockets();
    for (const s of socks) if (out.kicked.includes(s.pid)) {
      this.send(s.ws, { t: "error", code: "kicked", ...(out.voted === s.pid ? { voted: true as const } : {}) });
      try {
        s.ws.serializeAttachment({ pid: "" } satisfies Attachment);
        s.ws.close(4001, "kicked");
      } catch {
        /* gone */
      }
    }
    if (out.changed || out.light) this.pile.view = true;
    for (const e of out.events) this.pile.words.push({ json: `{"t":"event","e":${JSON.stringify(e)},"now":`, spark: e.k === "spark" });
    for (const r of out.relay) this.pile.words.push({ json: JSON.stringify({ t: "stroke", op: r.op } satisfies ServerMsg), but: r.from });
    if (out.strokesReset) this.pile.words.push({ json: JSON.stringify({ t: "strokes", list: [] } satisfies ServerMsg) });
    const passing = out.events.every((e) => PASSING.has(e.k === "fx" ? e.fx : e.k));
    const wait = this.spoke + BEAT_MS - Date.now();
    if (!passing || out.kicked.length || out.strokesReset || socks.length <= FEW || wait <= 0 || wait > BEAT_MS) this.flush();
    else this.later ??= setTimeout(() => this.flush(), wait);
  }

  /** Say what there is to say. */
  private flush() {
    if (this.later !== null) clearTimeout(this.later);
    this.later = null;
    const { view, words } = this.pile;
    this.pile = { view: false, words: [] };
    const engine = this.engine;
    if (!engine || (!view && !words.length)) return;
    const now = Date.now();
    this.spoke = now;
    // (what they all see alike, and what happened, is put into words once)
    const views = view ? engine.views() : null;
    const said = words.map((w) => (w.json.endsWith(":") ? `${w.json}${now}}` : w.json));
    const lines = this.sockets();
    const watching = new Set(engine.d.seats.filter((s) => s.watch && s.on).map((s) => s.id));
    const big = (s: { screen: boolean; pid: string }) => s.screen || watching.has(s.pid);
    // with a big screen the phones hear of one spark now and then, and none of the rest
    let one = -1;
    if (words.some((w) => w.spark) && lines.some(big)) {
      one = now - this.sparked >= SPARK_MS ? words.findIndex((w) => w.spark) : words.length;
      if (one < words.length) this.sparked = now;
    }
    for (const s of lines) {
      const mine = views ? [`{"t":"room","room":${views(s.pid)},"now":${now}}`] : [];
      const all = one < 0 || big(s);
      for (const [i, w] of words.entries()) if (w.but !== s.pid && (all || !w.spark || i === one)) mine.push(said[i]);
      if (mine.length > 1 && s.many) this.say(s.ws, `[${mine.join(",")}]`);
      else for (const x of mine) this.say(s.ws, x);
    }
  }

  /**
   * Persist, broadcast, relay, and re-arm the alarm after any change. `fired`: the alarm itself
   * called, so the next one is always set, whatever happened (it was used up).
   */
  private async commit(out: Output, fired = false) {
    const engine = this.engine;
    if (!engine) return;
    // nothing happened (a tap the game turned away, or kept to add a moment later: Api.quiet):
    // nothing to send, store or re-arm
    if (!fired && !out.changed && !out.light && !out.persist && !out.soon && !out.events.length && !out.relay.length && !out.kicked.length && !out.strokesReset && !out.records.length) return;
    // everybody hears first; what the table keeps for itself, and what it tells the hub, comes after
    this.tell(out);
    // a light change (a 🔥) goes out at once but is stored at most every LIGHT_SAVE_MS: a party
    // pressing it all night mustn't write to storage every time
    const save = out.changed || out.persist || ((out.light || out.soon) && Date.now() - this.savedAt >= LIGHT_SAVE_MS);
    if (save) {
      this.savedAt = Date.now();
      await this.ctx.storage.put("room", engine.d, AT_ONCE);
      if (this.env.DEV_COUNT_WRITES === "1") console.log("COUNT put");
    }
    if (out.changed) this.report();
    // the booth closed, its set ended, the owner left: its Lyria stream goes with it
    if (this.lyria?.open && out.changed) {
      const why = this.lyriaWhyNot();
      if (why) this.lyria.end(why);
    }
    await this.arm(engine, fired);
    for (const rec of out.records) {
      try {
        await this.hub().recordGame(rec);
      } catch (e) {
        console.error("record", e);
      }
    }
  }

  /** The alarm for whatever the table has to do by itself next. */
  private async arm(engine: RoomEngine, fired: boolean) {
    const next = engine.nextAlarm();
    let forget = engine.overAt;
    // someone is still here (a phone, or a TV left on overnight): look again later instead of
    // re-arming the alarm in the past, which would fire it over and over
    if (forget <= Date.now()) forget = Date.now() + IDLE_RECHECK;
    const at = Math.max(Date.now() + 50, Math.min(next ?? forget, forget));
    // Setting the alarm is a storage write like any other, and a table drawing or pressing 🔥 all
    // evening sends hundreds of messages a minute: it is set again only when it has to move. Sooner:
    // always. Later by less than a minute (the idle clock creeping forward with every change, a
    // countdown nudged): left alone; the alarm fires a little early, finds nothing due, and is set
    // for the right time then (`fired`). Unknown after a cold start, or just fired: set.
    if (!fired && this.alarmAt !== undefined && at >= this.alarmAt && at - this.alarmAt < ALARM_SLACK_MS) return;
    this.alarmAt = at;
    await this.ctx.storage.setAlarm(at, AT_ONCE);
    if (this.env.DEV_COUNT_WRITES === "1") console.log("COUNT alarm");
  }
}
