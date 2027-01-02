/**
 * MoneyLens's server: one Worker on money.changle.ca (D2), and nothing else on that origin.
 *
 * What is decided is not decided here. This file reads a request, refuses what may not come in
 * at all, and hands the rest to the plain functions that hold the rules: request.ts (cookies,
 * the Origin), gate.ts (who is let in, and the quotas), account.ts (one person's sessions, vault
 * and events), sessions.ts, chunks.ts, registry.ts. Those are tested on Node's SQLite; this file
 * is tested on Cloudflare's own runtime (tests/platform/server.test.ts).
 *
 * A request's way in:
 *
 * - `GET /.well-known/security.txt` and `/.well-known/security-policy.txt`: how to report a security problem
 *   (SEC-14, disclosure.ts), whatever the gate says.
 * - `GET /`, `/manifest.webmanifest`, `/version`, `/assets/...` and `/licences.txt` hand out the app (web/app, built into
 *   dist/app): one page, its script, styles, fonts and icon, and the licences of the fonts and
 *   the code in it. They hold nobody's data. With the gate shut, the page is two lines saying so
 *   and nothing else is handed out.
 * - `GET /rates/2026` hands out a year of public exchange rates (rates.ts): the Bank of Canada is asked from here, so
 *   that the page asks nobody but this server. The answer is kept at the edge; a request that finds none kept is counted.
 * - `GET /enter` starts a sign-in: a nonce in a cookie only this origin can set, and on to the
 *   main site, which asks the accounts service for a handoff code bound to that nonce and sends
 *   the browser back with it (ARCH-3). Only from this origin's own page: a browser sent to
 *   /enter from anywhere else is shown the page.
 * - Everything else is `POST /api/...`, and is refused unless its `Origin` is exactly the one
 *   this Worker is set to answer on (SEC-4; the expected origin is a setting, never read off the
 *   request), the gate is open (SEC-10), its body is of the stated kind and no longer than that
 *   kind may be (SEC-5).
 * - `POST /api/session` trades the code, here, server to server, and checks the nonce the code
 *   was bound to against the cookie. Then the account is noted in the registry, and a session is
 *   opened in that account's own Durable Object with a token made here (flows.ts has the steps
 *   and why they come in that order). The code, the nonce and the token are never logged.
 * - Any other request names its account in its cookie. That name is an address and nothing more
 *   (ISO-2): the request goes to that account's object, which checks the token. The body is
 *   handed on unread, as a stream: a Worker on the Free plan has ten milliseconds of processor
 *   time for a request (LIM-1), and a push can be eight megabytes.
 * - What a stranger can make this server do is kept small before it is done (the review of
 *   #814, finding 1). An account id that is not on the gate's list goes no further than the
 *   Worker. And whatever would ask something of an object, the registry or the accounts service
 *   is first counted by the address it came from, by Cloudflare's own rate limiter (`TRADES`
 *   for the trading of codes, `ASKS` for everything else; `ratelimits` in wrangler.jsonc). With
 *   the gate open and no limiter bound, nothing is answered.
 *
 * No answer may be kept by anything in between (`no-store`) or rewritten on the way (`no-transform`: Cloudflare's
 * visitor statistics, on for changle.ca, would add their script to the page; OBS-2), framed by anyone, or read as
 * anything but what it says it is (SEC-1). No `Access-Control-*` header is ever sent.
 *
 * The inbox (assessment 1.33) is the third way in, for statements the person sends: `POST /inbox`, from a phone's
 * share sheet (an iPhone Shortcut), with the inbox's secret as `Authorization: Bearer`, and email to
 * `money+<secret>@changle.ca`, which Cloudflare's Email Routing hands to `email` below (subaddressing, and a rule
 * sending `money@changle.ca` to this Worker). Neither has a session or an
 * Origin: the secret is what lets a PDF in, the registry finds whose it is by its hash, and that person's object seals
 * it at once and decides whether it is taken (inbox.ts). The gate and the address limiter count as for everything.
 * A phone's notice of a payment comes the same way, as JSON, to `/inbox/note` (1.39): looked at here once, and let go at
 * once when it is of no payment.
 *
 * `Internal` is the other way in, for the accounts service alone, over a service binding: an
 * account deleted there is emptied here, and an account whose email changed is signed out
 * (flows.ts again).
 */
import { DurableObject, WorkerEntrypoint } from "cloudflare:workers";
import { newId } from "../core/ids";
import { LIMITS } from "../vault/protocol";
import { ACTIONS, accountOf, act, admitted, finishInboxStart, prepareAccountKey, sessionFor, signEveryoneOut, signIn, type Answer, type SignIn } from "./account";
import { mailSent, mailToSend, mailWaiting, type Facts, type What } from "./mail";
import { vaultHeld, type Db } from "./chunks";
import { accountChanged, accountGone, signInHere, tradeCode, type Doors, type Entered } from "./flows";
import { configOf, listed, NOTICE, type Config, type Settings } from "./gate";
import { disclosure } from "./disclosure";
import { accountsAfter, closingSeen, countAccounts, forgetAccount, forgetClosing, foundAgain, inboxFind, inboxForget, inboxSet, missingSince, noteAccount, noteMissing, registryTables, serverKey, setStamp, stampOf } from "./registry";
import { canNote, canTake, earOf, expireDrops, forgetInbox, inboxKey, INBOX, isStatement, nextExpiry, noteLast, noticeOf, NOTES, putDrop, putNote, sentNote } from "./inbox";
import type { Notice } from "../core/notice";
import { FROM_CHARS, inboxHash, NAME_CHARS, sealDrop, type Via } from "../core/inbox-seal";
import { statementsIn } from "./mailin";
import { sweep, windDown, type SweepDoors, type Swept } from "./sweep";
import { addressKey, fromOurOrigin, isAccount, labelOf, noCookie, NONCE_COOKIE, nonceCookie, readNonce, readSession, SESSION_COOKIE, sessionCookie } from "./request";
import { hashOf, newToken } from "./sessions";
import { addUsage, addFeedback, ownerView, pruneUsage, type Usage, type Feedback } from "./usage";
import { askBank, keptFor, yearAsked } from "./rates";
import { HEAD_MAX } from "./wire";
import { addSurvey, pendingSurvey, saveSurvey, surveyDelivered, surveyTotals, type PendingSurvey } from "./survey";
import { forOwner } from "./survey-schema";
import { researchOf, leavingResearch, researchDeleted, storeResearch, deleteResearch, researchReport, pruneResearch, pendingResearchProfile, profileDelivered, updateResearchProfile, pendingResearchConsent, consentDelivered, setResearchConsent } from "./research";
import type { ResearchRow, ResearchQuery, Demographics } from "./research-schema";

/** What the accounts service offers MoneyLens (site/worker, the `Handoff` entrypoint; docs/moneylens/accounts-requests.md). */
type Accounts = {
  redeem(code: string, aud: string): Promise<{ id: string; master: boolean; nonce: string } | null>;
  exists(ids: string[]): Promise<string[]>;
  /** A letter about an erasing, to the account's addresses (item 6; mail.ts). True: taken, now or before; false: no such account; throws when it cannot. */
  mailErase(account: string, what: What, facts: Facts): Promise<boolean>;
};

export interface Env extends Settings {
  VAULTS: DurableObjectNamespace<VaultDO>;
  REGISTRY: DurableObjectNamespace<Registry>;
  ACCOUNTS: Accounts;
  /** The app's pages, as files (dist/app; `assets` in wrangler.jsonc). Every request comes to this Worker first, and it asks for a file here. */
  ASSETS: Fetcher;
  /** Cloudflare's rate limiter, twice (`ratelimits` in wrangler.jsonc): the trading of handoff codes, and every other request with a session's cookie. Counted by the address a request came from. */
  TRADES: Limiter;
  ASKS: Limiter;
}

/** What Cloudflare's rate limiter offers: one more for this key, and whether that is still within the limit. */
type Limiter = { limit(options: { key: string }): Promise<{ success: boolean }> };
const isLimiter = (x: unknown): x is Limiter => typeof x === "object" && x !== null && typeof (x as Limiter).limit === "function";

/**
 * One more request from this address: is it within the limit? Asked only when the request is about to cost something
 * beyond itself. The count is Cloudflare's, kept per place and brought together in the background, so it is a lid
 * on what one address can spend and not an exact number. A limiter that fails lets the request through: it guards
 * what the server spends, and who is let in does not rest on it.
 */
async function within(limiter: Limiter, request: Request): Promise<boolean> {
  try {
    // (the address is Cloudflare's own word for where the request came from; a caller cannot set it. One machine's IPv6 addresses are one key: request.ts)
    return (await limiter.limit({ key: addressKey(request.headers.get("CF-Connecting-IP")) })).success !== false;
  } catch (e) {
    console.error("moneylens: the limiter failed", e instanceof Error ? e.name : typeof e);
    return true;
  }
}

/** One more under `key`, for what comes with no address to count by (mail to the inbox). Fails closed, unlike `within`. */
async function withinKey(limiter: Limiter, key: string): Promise<boolean> {
  try {
    return (await limiter.limit({ key })).success !== false;
  } catch (e) {
    console.error("moneylens: the limiter failed", e instanceof Error ? e.name : typeof e);
    return false;
  }
}

/** The objects as flows.ts reaches them: the registry (one for all), the accounts service, and each account's own. */
function doorsOf(env: Env): Doors {
  const registry = () => env.REGISTRY.get(env.REGISTRY.idFromName("registry"));
  const vault = (account: string) => env.VAULTS.get(env.VAULTS.idFromName(account));
  return {
    stampNow: () => registry().stampNow(),
    newStamp: () => registry().newStamp(),
    note: (account) => registry().note(account),
    forget: (account) => registry().forget(account),
    redeem: (code) => env.ACCOUNTS.redeem(code, "moneylens"),
    exists: async (account) => (await env.ACCOUNTS.exists([account])).includes(account),
    signIn: (made, stamp) => vault(made.account).signIn({ ...made, stamp }),
    signEveryoneOut: (account) => vault(account).signEveryoneOut(),
    erase: (account) => vault(account).erase(),
  };
}

/** The longest body of a request that is not a push: a code, an id, a vault's name. */
const SMALL = 4096;
/** The largest push: the frame's four bytes of length, its head, and a batch's worth of blobs (wire.ts). */
const PUSH_MAX = 4 + HEAD_MAX + LIMITS.batchBytes;
const JSON_TYPE = "application/json";
const BYTES_TYPE = "application/octet-stream";

/**
 * On every answer (SEC-1). The policy is that of an answer with nothing to load: the app's page has its own (`PAGE_POLICY`).
 * A page that opened this one, or that this one opened, has no hold on it (the opener policy); and nothing here asks the
 * phone for its camera, microphone or place (a picture of a statement comes from the phone's own picker), so nothing can.
 */
const HEADERS: Readonly<Record<string, string>> = {
  "Cache-Control": "no-store, no-transform",
  "Content-Security-Policy": "default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
  "Cross-Origin-Opener-Policy": "same-origin",
  "Cross-Origin-Resource-Policy": "same-origin",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=(), gyroscope=(), accelerometer=(), payment=(), usb=(), serial=(), hid=(), midi=(), browsing-topics=()",
  "Referrer-Policy": "no-referrer",
  "Strict-Transport-Security": "max-age=31536000; includeSubDomains",
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
};

/**
 * What the app's page may load and talk to (SEC-2): its own script, styles, fonts and pictures, from this origin, and
 * this origin's /api; and workers of its own, the files' readers', PDF.js's, which takes a PDF's text out (IMP-4,
 * src/web/pdfload.ts), and the one for pictures (`ocrPolicy`). No script or style written into the page, no worker from
 * a blob or a data URL, nothing from anywhere else, no frames, no forms.
 */
const PAGE_POLICY = "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; font-src 'self'; connect-src 'self'; worker-src 'self'; manifest-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'";
/**
 * The worker that reads what is written on a picture (web/app/ocr.ts) is the one script that runs WebAssembly, and only
 * its own answer lets it: the page's policy stays as it is, and PDF.js's worker's too. It fetches what it needs from
 * /assets/ here and can reach nothing else, neither /api nor another origin: a picture's words can only go back to the page.
 */
const ocrPolicy = (origin: string): string => `default-src 'none'; script-src 'wasm-unsafe-eval'; connect-src ${origin}/assets/; frame-ancestors 'none'; base-uri 'none'; form-action 'none'`;
const OCR = /^\/assets\/ocr-[A-Za-z0-9]+\.js$/;
/** A file under /assets never changes under one name (scripts/build-app.mjs), so it may be kept for a year. It holds nobody's data. */
const KEPT = "public, max-age=31536000, immutable";
/** What the page loads: a file under /assets, in one folder at most, with a plain name and one ending. No other path is ever asked of where the files are kept. */
const FILE = /^\/assets\/(?:[a-z0-9-]+\/)?[A-Za-z0-9-]+\.[a-z0-9]+$/;

function reply(status: number, body: BodyInit | null, type: string | null, cookies: readonly string[] = [], more: Readonly<Record<string, string>> = {}): Response {
  const headers = new Headers({ ...HEADERS, ...more });
  if (type) headers.set("Content-Type", type);
  for (const cookie of cookies) headers.append("Set-Cookie", cookie);
  return new Response(body, { status, headers });
}
const json = (status: number, value: object, cookies: readonly string[] = []): Response => reply(status, JSON.stringify(value), `${JSON_TYPE}; charset=utf-8`, cookies);
const refuse = (status: number, why: string, cookies: readonly string[] = []): Response => json(status, { ok: false, why }, cookies);

/** The page for a gate that is shut: two lines of text, and nothing to load. */
const SHUT = `<!doctype html><html lang="zh-Hans"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>心里有数 · MoneyLens</title><p>心里有数还没有开放。</p><p lang="en">MoneyLens is not open yet.</p></html>`;

/** The body's stated length, as a count; null when it states none or states nonsense. */
function lengthOf(request: Request): number | null {
  const stated = request.headers.get("Content-Length");
  return stated !== null && /^\d{1,9}$/.test(stated) ? Number(stated) : null;
}
const typed = (request: Request, type: string): boolean => (request.headers.get("Content-Type") ?? "").split(";")[0]!.trim().toLowerCase() === type;

/** What is wrong with a body's kind and length, or null. */
function unfit(request: Request, type: string, most: number): Response | null {
  if (!typed(request, type)) return refuse(415, "content-type");
  const length = lengthOf(request);
  if (length === null) return refuse(411, "length");
  return length > most ? refuse(413, "too-big") : null;
}

async function route(request: Request, env: Env): Promise<Response> {
  const config = configOf(env);
  if (!config) return refuse(503, "not-set-up");
  const path = new URL(request.url).pathname;
  if (path === "/enter") return enter(request, config);
  if (path === "/inbox") return inboxPost(request, env, config);
  if (path === "/inbox/note") return notePost(request, env, config);
  if (path.startsWith("/rates/")) return rates(request, env, config, path);
  if (!path.startsWith("/api/")) return page(request, env, config, path);
  if (request.method !== "POST") return reply(405, JSON.stringify({ ok: false, why: "post-only" }), `${JSON_TYPE}; charset=utf-8`, [], { Allow: "POST" });
  if (!fromOurOrigin(request.headers, config.origin)) return refuse(403, "origin");
  // (shut: and the session's cookie goes, so that a browser that comes by meanwhile is signed out when it opens again;
  // the sessions themselves idle out within half an hour: ADM-5, assessment 1.10)
  if (config.gate.mode === "closed") return refuse(403, "closed", [noCookie(SESSION_COOKIE)]);
  // (open, and nothing to count by: the server is not set up to be open)
  if (!isLimiter(env.TRADES) || !isLimiter(env.ASKS)) return refuse(503, "not-set-up");
  const action = path.slice("/api/".length);
  if (action === "session") return trade(request, env, config);
  if (!ACTIONS.includes(action)) return refuse(404, "no-such-thing");
  const signedOut = [noCookie(SESSION_COOKIE)];
  const cookie = readSession(request.headers.get("Cookie"));
  if (!cookie) return refuse(401, "signed-out", signedOut);
  // (an account that is not on the gate's list reaches no database at all)
  if (!listed(config.gate, cookie.account)) return refuse(403, "not-admitted", signedOut);
  const push = action === "sync/push";
  const wrong = unfit(request, push ? BYTES_TYPE : JSON_TYPE, push ? PUSH_MAX : action === "research/send" ? 65_536 : action === "feedback" ? 16_384 : SMALL);
  if (wrong) return wrong;
  const hash = await hashOf(cookie.token);
  if (!hash) return refuse(401, "signed-out", signedOut);
  // (from here the request reaches an object: counted first)
  if (!(await within(env.ASKS, request))) return refuse(429, "slow-down");
  // To that account's own database, and no other. The body goes on as it came, unread.
  const answer = await env.VAULTS.get(env.VAULTS.idFromName(cookie.account)).fetch(`https://vault.internal/${action}`, {
    method: "POST",
    headers: { "x-ml-account": cookie.account, "x-ml-hash": hash, "Content-Length": String(lengthOf(request)) },
    body: request.body,
  });
  return reply(answer.status, answer.body, answer.headers.get("Content-Type"), answer.headers.get("x-ml-signed-out") ? signedOut : []);
}

/** App and demo, their assets, the install manifest, build id and licences. */
async function page(request: Request, env: Env, config: Config, path: string): Promise<Response> {
  // (how to report a security problem: from here, whatever the gate says, and nothing asked of the file store: SEC-14)
  const told = disclosure(path);
  if (told !== null) {
    if (request.method !== "GET" && request.method !== "HEAD") return reply(405, JSON.stringify({ ok: false, why: "get-only" }), `${JSON_TYPE}; charset=utf-8`, [], { Allow: "GET, HEAD" });
    return reply(200, request.method === "HEAD" ? null : told, "text/plain; charset=utf-8");
  }
  const file = FILE.test(path);
  const front = path === "/" || path === "/demo";
  if (!front && path !== "/licences.txt" && path !== "/manifest.webmanifest" && path !== "/version" && !file) return refuse(404, "no-such-thing");
  if (request.method !== "GET" && request.method !== "HEAD") return reply(405, JSON.stringify({ ok: false, why: "get-only" }), `${JSON_TYPE}; charset=utf-8`, [], { Allow: "GET, HEAD" });
  // with the gate shut, nobody is handed the app: the page says so, and there is nothing else
  if (config.gate.mode === "closed") return front ? reply(403, SHUT, "text/html; charset=utf-8") : refuse(404, "no-such-thing");
  // (asked for by its path alone: nothing of the request goes with it, not its cookies and not its conditions)
  const asset = path === "/demo" ? "/demo.html" : path === "/version" ? "/version.txt" : path;
  const found = await env.ASSETS.fetch(new Request(`https://assets.invalid${asset}`, { method: request.method }));
  // (the file, whole, or nothing: a redirect, a part or "not changed" from there is not passed on, and neither is any header but the kind)
  if (found.status !== 200) return refuse(404, "no-such-thing");
  // (words in two languages: without the letters they are in, a browser guesses at the first line)
  const type = path === "/manifest.webmanifest" ? "application/manifest+json" : path === "/licences.txt" ? "text/plain; charset=utf-8" : found.headers.get("Content-Type");
  return reply(200, found.body, type, [], file ? { "Cache-Control": KEPT, ...(OCR.test(path) ? { "Content-Security-Policy": ocrPolicy(config.origin) } : {}) } : front ? { "Content-Security-Policy": PAGE_POLICY } : {});
}

/** A year of exchange rates (rates.ts): from the edge's copy, or else asked of the Bank of Canada and kept there. */
async function rates(request: Request, env: Env, config: Config, path: string): Promise<Response> {
  const now = new Date(), year = yearAsked(path, now);
  if (year === null || config.gate.mode === "closed") return refuse(404, "no-such-thing");
  if (request.method !== "GET") return reply(405, JSON.stringify({ ok: false, why: "get-only" }), `${JSON_TYPE}; charset=utf-8`, [], { Allow: "GET" });
  // (public figures, the same for everyone: they may be kept, as a file under /assets is)
  const told = (body: BodyInit | null): Response => reply(200, body, `${JSON_TYPE}; charset=utf-8`, [], { "Cache-Control": "public, max-age=3600, no-transform" });
  const edge = caches.default, key = new Request(`${config.origin}/rates/${year}`);
  const kept = await edge.match(key);
  if (kept) return told(kept.body);
  if (!isLimiter(env.ASKS)) return refuse(503, "not-set-up");
  if (!(await within(env.ASKS, request))) return refuse(429, "slow-down");
  const found = await askBank(year);
  if (!found) return refuse(503, "unavailable");
  const body = JSON.stringify(found);
  await edge.put(key, new Response(body, { headers: { "Content-Type": JSON_TYPE, "Cache-Control": `public, max-age=${keptFor(year, now)}` } }));
  return told(body);
}

/** Starts a sign-in: the nonce goes into a cookie here and, with the browser, to the main site. */
function enter(request: Request, config: Config): Response {
  if (request.method !== "GET" && request.method !== "HEAD") return reply(405, JSON.stringify({ ok: false, why: "get-only" }), `${JSON_TYPE}; charset=utf-8`, [], { Allow: "GET, HEAD" });
  if (config.gate.mode === "closed") return reply(403, SHUT, "text/html; charset=utf-8");
  // A sign-in starts at a press on this origin's own page. Come to from anywhere else (another site, a link in a
  // message, an address typed in), the browser is shown that page instead: nobody is signed in without having pressed
  // anything (the review of the door, finding 6). A browser that does not say where a request came from is let on.
  const from = request.headers.get("Sec-Fetch-Site");
  if (from !== null && from !== "same-origin") return reply(302, null, null, [], { Location: `${config.origin}/` });
  const nonce = newToken();
  const cookie = nonceCookie(nonce);
  if (!cookie) return refuse(500, "unavailable");
  return reply(302, null, null, [cookie], { Location: `${config.home}/tools/finance?handoff=${nonce}` });
}

/** Trades a handoff code for a session (ARCH-3, T-3). */
async function trade(request: Request, env: Env, config: Config): Promise<Response> {
  const wrong = unfit(request, JSON_TYPE, SMALL);
  if (wrong) return wrong;
  // a sign-in starts at /enter: without the cookie from there, nothing is traded
  const nonce = readNonce(request.headers.get("Cookie"));
  if (!nonce) return refuse(400, "no-nonce");
  const over = [noCookie(NONCE_COOKIE)];
  let code: unknown;
  try {
    const bytes = new Uint8Array(await request.arrayBuffer());
    code = bytes.length <= SMALL ? (JSON.parse(new TextDecoder("utf-8", { fatal: true, ignoreBOM: false }).decode(bytes)) as { code?: unknown } | null)?.code : undefined;
  } catch {
    code = undefined;
  }
  if (typeof code !== "string" || !/^[A-Za-z0-9_-]{20,128}$/.test(code)) return refuse(400, "bad-request", over);
  // (from here the trade asks the registry and the accounts service: counted first. Nothing was traded, so the nonce stays)
  if (!(await within(env.TRADES, request))) return refuse(429, "slow-down");
  // The token is made here and its hash goes on; the token itself goes to the browser, and only if the trade says ok.
  const token = newToken();
  const hash = await hashOf(token);
  if (!hash) return refuse(500, "unavailable", over);
  const traded = await tradeCode(doorsOf(env), { code, nonce, gate: config.gate, session: newId(), hash, label: labelOf(request.headers.get("User-Agent")) });
  if (!traded.ok) return refuse(traded.status, traded.why, over);
  const cookie = sessionCookie(traded.account, token);
  return cookie ? json(200, { ok: true }, [cookie, ...over]) : refuse(500, "unavailable", over);
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    try {
      return await route(request, env);
    } catch (e) {
      // (the kind of error only: a message can quote what was being handled, OBS-1)
      console.error("moneylens: request failed", e instanceof Error ? e.name : typeof e);
      return refuse(500, "unavailable");
    }
  },
  async email(message: ForwardableEmailMessage, env: Env): Promise<void> {
    try {
      const said = await mailIn(message, env);
      if (said !== null) turnAway(message, said);
    } catch (e) {
      console.error("moneylens: mail failed", e instanceof Error ? e.name : typeof e);
      turnAway(message, "MoneyLens could not take this message now. Please try again later.");
    }
  },
} satisfies ExportedHandler<Env>;

/** Turns a message away, saying why. (Cloudflare ends the line with a full stop of its own: with ours the sender read two.) */
const turnAway = (message: ForwardableEmailMessage, why: string): void => message.setReject(why.replace(/\.$/, ""));

/** What a sender is told when a message is turned away (in English: it goes back to whatever mail server sent it). */
const MAIL_SAYS: Readonly<Record<string, string>> = {
  closed: "MoneyLens is not taking statements now.",
  "no-inbox": "There is no MoneyLens inbox at this address.",
  "too-big": "Each file can be at most 4 MB.",
  full: "This MoneyLens inbox is full. Import or delete what is waiting first.",
  "too-many": "This MoneyLens inbox has taken enough statements for today. Please try again tomorrow.",
  "not-statement": "MoneyLens takes statements as PDF, Excel, CSV, OFX (QFX, QBO) or QIF files, or in a zip. Attach one of those. Photos and screenshots are chosen in the app itself.",
  later: "MoneyLens is taking too many messages just now. Please try again in a few minutes.",
};
/** The largest message read: five statements of 4 MB, as base64, with room for the rest of the message. */
const MAIL_MAX = 30 * 1024 * 1024;
/** At most so many files are taken from one message. */
const MAIL_FILES = 5;

/**
 * A message to `money+<secret>@changle.ca` (Email Routing's subaddressing, to the rule for `money@`): each statement
 * attached goes to its owner's inbox. Null when one was taken, or what the
 * sender is told. Nothing of the message is logged: not who sent it, its subject, or its files' names (OBS-1).
 */
async function mailIn(message: ForwardableEmailMessage, env: Env): Promise<string | null> {
  const config = configOf(env);
  if (!config || config.gate.mode === "closed") return MAIL_SAYS.closed!;
  const secret = /^money\+([a-z2-7]{32})@/.exec(message.to.toLowerCase())?.[1];
  const hash = await inboxHash(secret);
  if (!hash) return MAIL_SAYS["no-inbox"]!;
  if (message.rawSize > MAIL_MAX) return MAIL_SAYS["too-big"]!;
  // (mail has no address to count by: all of it shares one count, before the registry is asked; the review of #1794,
  // finding 2. A limiter that is not there, or says no, turns the message away for now)
  if (!isLimiter(env.ASKS) || !(await withinKey(env.ASKS, "inbox-mail"))) return MAIL_SAYS.later!;
  const account = await registryOf(env).inboxFind(hash);
  if (!account || !listed(config.gate, account)) return MAIL_SAYS["no-inbox"]!;
  // (whether a file would come in, asked before the message is read and its files taken out)
  const room = await env.VAULTS.get(env.VAULTS.idFromName(account)).inboxRoom(hash);
  if (room !== "ok") return MAIL_SAYS[room] ?? MAIL_SAYS["no-inbox"]!;
  const { from: said, files } = await statementsIn(await new Response(message.raw).arrayBuffer(), MAIL_FILES);
  const from = (said || message.from).slice(0, FROM_CHARS);
  if (files.length === 0) return MAIL_SAYS["not-statement"]!;
  const vault = env.VAULTS.get(env.VAULTS.idFromName(account));
  let taken = 0, why = "";
  for (const file of files) {
    const took = await vault.inboxDrop({ hash, via: "email", from, name: file.name, bytes: file.bytes });
    if (took === "taken") taken++;
    else why ||= took;
  }
  return taken > 0 ? null : MAIL_SAYS[why] ?? MAIL_SAYS["no-inbox"]!;
}

const registryOf = (env: Env) => env.REGISTRY.get(env.REGISTRY.idFromName("registry"));

/** What a Shortcut sends when its request's body is set to anything but the file itself. */
const NOT_A_FILE = /^(?:multipart\/|application\/(?:json|x-www-form-urlencoded)$|text\/html$)/;

/**
 * `POST /inbox`: a statement from a phone's share sheet. The body is the file itself; the secret comes as
 * `Authorization: Bearer <secret>`, and the file's name, if sent, as `X-Name` (percent-encoded). No cookie, no Origin.
 * What the file is, its bytes say: a phone calls the same file by one type today and another tomorrow.
 */
async function inboxPost(request: Request, env: Env, config: Config): Promise<Response> {
  if (request.method !== "POST") return reply(405, JSON.stringify({ ok: false, why: "post-only" }), `${JSON_TYPE}; charset=utf-8`, [], { Allow: "POST" });
  if (config.gate.mode === "closed") return refuse(403, "closed");
  if (!isLimiter(env.ASKS)) return refuse(503, "not-set-up");
  const secret = /^Bearer ([a-z2-7]{32})$/.exec(request.headers.get("Authorization") ?? "")?.[1];
  const hash = await inboxHash(secret);
  if (!hash) return refuse(401, "no-inbox");
  const type = (request.headers.get("Content-Type") ?? "").split(";")[0]!.trim().toLowerCase();
  if (NOT_A_FILE.test(type)) return refuse(415, "content-type");
  const length = lengthOf(request);
  if (length !== null && length > INBOX.fileBytes) return refuse(413, "too-big");
  // (from here the request asks the registry: counted first, by the address it came from)
  if (!(await within(env.ASKS, request))) return refuse(429, "slow-down");
  const account = await registryOf(env).inboxFind(hash);
  if (!account || !listed(config.gate, account)) return refuse(401, "no-inbox");
  const bytes = await bodyAtMost(request, INBOX.fileBytes);
  if (bytes === null) return refuse(413, "too-big");
  if (!isStatement(bytes)) return refuse(415, "not-statement");
  let name = "";
  try { name = decodeURIComponent(request.headers.get("X-Name") ?? ""); } catch { name = ""; }
  const took = await env.VAULTS.get(env.VAULTS.idFromName(account)).inboxDrop({ hash, via: "shortcut", name, bytes });
  if (took === "taken") return json(201, { ok: true });
  return refuse(took === "no-inbox" ? 401 : took === "too-big" ? 413 : took === "not-statement" ? 415 : took === "closed" ? 403 : 429, took);
}

/**
 * `POST /inbox/note`: a notice of a payment, passed on by an iPhone's Shortcut as it came. The body is JSON with the parts
 * of the notice, or of the wallet's own word of it (src/core/notice.ts, `PARTS`), and `secret`, `<one>.<two>`: the
 * inbox's secret, which finds whose it is, and one made for this alone, which is in no email address. (In the body, where
 * a person setting a Shortcut up puts the rest: a header is one more thing to find there, and to spell.) One that is of no
 * payment is not kept: the answer says so, with 200, so that the Shortcut ends quietly.
 */
async function notePost(request: Request, env: Env, config: Config): Promise<Response> {
  if (request.method !== "POST") return reply(405, JSON.stringify({ ok: false, why: "post-only" }), `${JSON_TYPE}; charset=utf-8`, [], { Allow: "POST" });
  if (config.gate.mode === "closed") return refuse(403, "closed");
  if (!isLimiter(env.ASKS)) return refuse(503, "not-set-up");
  if (!typed(request, JSON_TYPE)) return refuse(415, "content-type");
  const length = lengthOf(request);
  if (length !== null && length > NOTES.bytes) return refuse(413, "too-big");
  const body = await bodyAtMost(request, NOTES.bytes);
  if (body === null) return refuse(413, "too-big");
  const sent = sentNote(body);
  if (!sent) return refuse(400, "bad-request");
  const hash = await inboxHash(sent.secret), ear = await inboxHash(sent.second);
  if (!hash || !ear) return refuse(401, "no-inbox");
  // (from here the request asks the registry: counted first, by the address it came from)
  if (!(await within(env.ASKS, request))) return refuse(429, "slow-down");
  const account = await registryOf(env).inboxFind(hash);
  if (!account || !listed(config.gate, account)) return refuse(401, "no-inbox");
  const said = noticeOf(sent.parts);
  const took = await env.VAULTS.get(env.VAULTS.idFromName(account)).inboxNote({ hash, ear, notice: said.paid ? said.notice : null });
  if (took === "kept" || took === "let-go") return json(took === "kept" ? 201 : 200, { ok: true, kept: took === "kept" });
  return refuse(took === "no-inbox" ? 401 : took === "closed" ? 403 : 429, took);
}

/** The body, read up to `most` bytes; null past that (a body may say no length, or a wrong one). */
async function bodyAtMost(request: Request, most: number): Promise<Uint8Array | null> {
  if (!request.body) return new Uint8Array(0);
  const parts: Uint8Array[] = [];
  let size = 0;
  const reader = request.body.getReader();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > most) {
      await reader.cancel().catch(() => undefined);
      return null;
    }
    parts.push(value);
  }
  const out = new Uint8Array(size);
  let at = 0;
  for (const part of parts) out.set(part, (at += part.length) - part.length);
  return out;
}

const dbOf = (storage: DurableObjectStorage): Db => ({ sql: storage.sql as unknown as Db["sql"], atomically: (work) => storage.transactionSync(work) });

/** One person's MoneyLens: the object's own SQLite database, and the functions of account.ts on it (ISO-1). */
export class VaultDO extends DurableObject<Env> {
  /** How many times a notice has done its work here since this object was loaded (flows.ts, `signInHere`). */
  private noticed = 0;
  private accountServerKey?: Promise<CryptoKey>;

  private serverKey(): Promise<CryptoKey> {
    return this.accountServerKey ??= (async () => {
      const raw = await this.env.REGISTRY.get(this.env.REGISTRY.idFromName("registry")).serverKey();
      try {
        return await crypto.subtle.importKey("raw", raw, "AES-GCM", false, ["encrypt", "decrypt"]);
      } finally {
        raw.fill(0);
      }
    })().catch((error: unknown) => {
      this.accountServerKey = undefined;
      throw error;
    });
  }

  /**
   * From the Worker: a statement sent to this person's inbox (`/inbox` or email), with the hash of the secret it came
   * with. Sealed here before anything is kept; what was checked before sealing is checked again after (inbox.ts).
   */
  async inboxDrop(drop: { hash: string; via: Via; from?: string; name?: string; bytes: Uint8Array }): Promise<"taken" | "closed" | "no-inbox" | "too-big" | "full" | "too-many" | "not-statement"> {
    const config = configOf(this.env);
    if (!config || config.gate.mode === "closed") return "closed";
    const db = dbOf(this.ctx.storage);
    const now = Date.now();
    // (the account let in as for a session, and not being emptied: the review of #1794, finding 3)
    const open = (): boolean => !this.erasingSurvey && admitted(db, config.gate) && vaultHeld(db) !== null;
    const key = open() ? inboxKey(db) : null;
    if (!key) return "no-inbox";
    const first = canTake(db, drop.hash, drop.bytes.length, now);
    if (first) return first;
    if (!isStatement(drop.bytes, drop.via === "email" ? drop.name ?? "" : undefined)) return "not-statement";
    const id = newId();
    const name = drop.name?.replace(/[\u0000-\u001f\u007f]/g, "").slice(0, NAME_CHARS) || undefined;
    const from = drop.from?.replace(/[\u0000-\u001f\u007f]/g, "").slice(0, FROM_CHARS) || undefined;
    const sealed = await sealDrop(key.public, id, { v: 1, via: drop.via, at: now, ...(name ? { name } : {}), ...(from ? { from } : {}) }, drop.bytes);
    // (the inbox may have been turned off or given another key while the file was sealed, or the account emptied)
    const again = open() ? inboxKey(db) : null;
    if (!again || again.hash !== drop.hash || !again.public.every((x, i) => x === key.public[i])) return "no-inbox";
    const still = canTake(db, drop.hash, drop.bytes.length, now);
    if (still) return still;
    putDrop(db, id, sealed, drop.bytes.length, now);
    await this.alarmBy(nextExpiry(db));
    return "taken";
  }

  /**
   * From the Worker: a phone's notice of a payment (`/inbox/note`), with the hashes of the two secrets it came with; null
   * for one that is of no payment, of which only the time is kept. Checked and sealed as a statement is (`inboxDrop`).
   */
  async inboxNote({ hash, ear, notice }: { hash: string; ear: string; notice: Notice | null }): Promise<"kept" | "let-go" | "closed" | "no-inbox" | "full" | "too-many"> {
    const config = configOf(this.env);
    if (!config || config.gate.mode === "closed") return "closed";
    const db = dbOf(this.ctx.storage);
    const now = Date.now();
    const open = (): boolean => !this.erasingSurvey && admitted(db, config.gate) && vaultHeld(db) !== null;
    const key = open() ? inboxKey(db) : null;
    if (!key || key.hash !== hash || earOf(db) !== ear) return "no-inbox";
    if (!notice) {
      noteLast(db, now, false);
      return "let-go";
    }
    const first = canNote(db, hash, ear, now);
    if (first) return first;
    const id = newId();
    const sealed = await sealDrop(key.public, id, { v: 1, via: "notice", at: now }, new TextEncoder().encode(JSON.stringify(notice)));
    // (the inbox may have been turned off or given another key while it was sealed, or the account emptied)
    const again = open() ? inboxKey(db) : null;
    if (!again || again.hash !== hash || !again.public.every((x, i) => x === key.public[i])) return "no-inbox";
    const still = canNote(db, hash, ear, now);
    if (still) return still;
    putNote(db, id, sealed, now);
    await this.alarmBy(nextExpiry(db));
    return "kept";
  }

  /** From the Worker, before it reads a mailed message: would a file come in now? (the review of #1794, finding 2) */
  inboxRoom(hash: string): "ok" | "closed" | "no-inbox" | "full" | "too-many" {
    const config = configOf(this.env);
    if (!config || config.gate.mode === "closed") return "closed";
    const db = dbOf(this.ctx.storage);
    if (this.erasingSurvey || !admitted(db, config.gate) || vaultHeld(db) === null || !inboxKey(db)) return "no-inbox";
    const why = canTake(db, hash, 1, Date.now());
    return why === "too-big" ? "no-inbox" : why ?? "ok";
  }

  /** The alarm rings by `at` at the latest (an earlier one stays). */
  private async alarmBy(at: number | null): Promise<void> {
    if (at === null) return;
    const set = await this.ctx.storage.getAlarm();
    if (set === null || set > at) await this.ctx.storage.setAlarm(at);
  }

  /**
   * From the Worker, once a handoff code has been traded for this account. `stamp` is the registry's stamp as the
   * Worker read it before it traded the code: the session is opened only if no notice came since (flows.ts).
   */
  async signIn(made: SignIn & { stamp: string }): Promise<Entered> {
    const config = configOf(this.env);
    if (!config) return "refused";
    return signInHere(
      {
        noticed: () => this.noticed,
        stampNow: () => this.env.REGISTRY.get(this.env.REGISTRY.idFromName("registry")).stampNow(),
        open: () => signIn(dbOf(this.ctx.storage), made, Date.now(), config.gate),
      },
      made?.stamp,
    );
  }

  /** From `Internal`: the account's email address changed. */
  signEveryoneOut(): void {
    this.noticed++;
    signEveryoneOut(dbOf(this.ctx.storage), Date.now());
  }

  /** From `Internal`: the account is gone, and so is everything here. */
  async erase(): Promise<void> {
    this.noticed++;
    this.erasingSurvey = true;
    try {
      const db = dbOf(this.ctx.storage);
      // Financial contributions must go before their sole deletion link. A failure keeps the link for ARCH-10 retries.
      const link=researchOf(db);
      if(link) {
        leavingResearch(db,Date.now());
        const deleted=await withinMailWait(this.env.REGISTRY.get(this.env.REGISTRY.idFromName("registry")).researchDelete(link.id));
        if(deleted === "late") throw new Error("research deletion not confirmed");
        researchDeleted(db,link.id);
      }
      // The survey's totals lose this person's answers first, if the registry takes them now. A deletion is never held
      // back for a count: should that fail, everything here still goes, and the totals keep one stale answer set (C57
      // review).
      try {
        await this.deliverSurvey(db);
        if (accountOf(db) !== null && saveSurvey(db, {}, Date.now(), true)) await this.deliverSurvey(db);
      } catch (e) {
        console.error("moneylens: survey totals not updated before deletion", e instanceof Error ? e.name : typeof e);
      }
      // (the inbox's secret finds nothing any more: assessment 1.33. Never held back for the registry: an entry it kept
      // finds an object with no inbox, which takes nothing, and the sweep's `forgetAccount` takes it out)
      const account = accountOf(db);
      if (forgetInbox(db) !== null && account !== null) await registryOf(this.env).inboxForget(account).catch(() => undefined);
      await this.ctx.storage.deleteAll();
    } finally {
      this.erasingSurvey = false;
    }
  }
  private erasingSurvey = false;

  /** Undelivered versions fail closed at the Registry; retries never block ordinary vault use. */
  private async deliverResearchConsent(db:Db):Promise<void> {
    const work=pendingResearchConsent(db);if(!work)return;
    await this.surveyAgain();
    try {
      const done=await withinMailWait(this.env.REGISTRY.get(this.env.REGISTRY.idFromName("registry")).researchConsent(work.id,work.version));
      if(done!=="late") consentDelivered(db,work.delivery);
    } catch { /* the alarm retries after outages and restarts */ }
  }
  /** Survey edits remove/change research demographics too. This outbox never blocks a survey save. */
  private async deliverResearchProfile(db:Db):Promise<void> {
    const work=pendingResearchProfile(db);if(!work)return;
    await this.surveyAgain();
    try {
      const done=await withinMailWait(this.env.REGISTRY.get(this.env.REGISTRY.idFromName("registry")).researchProfile(work.id,work.answers,work.revision));
      if(done!=="late") profileDelivered(db,work.delivery);
    } catch { /* the alarm retries independently of the saved answers */ }
  }
  /** Durable outbox: retries keep exactly the same random delivery id, even after a restart. */
  private async deliverSurvey(db: Db): Promise<void> {
    if (accountOf(db) === null) return;
    const pending = pendingSurvey(db);
    if (!pending) return;
    await this.env.REGISTRY.get(this.env.REGISTRY.idFromName("registry")).survey(pending);
    surveyDelivered(db, pending.id);
  }

  /** Retry undelivered erasure letters. Set the next alarm before calling the service. */
  async alarm(): Promise<void> {
    const db = dbOf(this.ctx.storage);
    // (statements waiting longer than the inbox keeps them go: assessment 1.33; the alarm for the next is set at the
    // end, after the letters' retry, so that the earlier of the two stays: the review of #1794, finding 7)
    expireDrops(db, Date.now());
    // The survey's totals are tried first, but they never hold back the letters (C57 review).
    let surveyLeft = false;
    try { await this.deliverSurvey(db); } catch { surveyLeft = true; }
    // Optional research cleanup never delays the letters: scheduled after their work below.
    // (the retry is set before any letter is sent: a call to the accounts service that hangs cannot cost a letter its
    // alarm, the review of the letters, finding 1; and an alarm cut off before it finished is run again by the platform)
    if (mailWaiting(db) > 0) {
      await this.ctx.storage.setAlarm(Date.now() + MAIL_AGAIN);
      await this.sendMail(db);
    }
    if (surveyLeft) await this.surveyAgain();
    await this.deliverResearchConsent(db);
    await this.deliverResearchProfile(db);
    const link=researchOf(db);
    if(link?.leaving) {
      try {
        const deleted=await withinMailWait(this.env.REGISTRY.get(this.env.REGISTRY.idFromName("registry")).researchDelete(link.id));
        if(deleted === "late") await this.surveyAgain();else researchDeleted(db,link.id);
      } catch { await this.surveyAgain(); }
    }
    await this.alarmBy(nextExpiry(db));
  }

  /** The survey's count left for the registry is tried again within the hour, unless an alarm comes sooner. */
  private async surveyAgain(): Promise<void> {
    const again = Date.now() + MAIL_AGAIN;
    const set = await this.ctx.storage.getAlarm();
    if (set === null || set > again) await this.ctx.storage.setAlarm(again);
  }

  /**
   * When everything goes, MoneyLens closing on `day` (ADM-5), as the registry has it: later than the day when the
   * server first saw it set less than sixty days before. The day itself when the registry cannot say: never a later
   * time than the real one, which would have people wait too long to export.
   */
  private async closingAt(day: number): Promise<number> {
    try {
      const at: unknown = await this.env.REGISTRY.get(this.env.REGISTRY.idFromName("registry")).closingAt();
      return typeof at === "number" && Number.isSafeInteger(at) && at >= day ? at : day;
    } catch {
      return day;
    }
  }

  /**
   * Sends the letters about an erasing that wait (mail.ts) to the accounts service. True when one is left, to be tried
   * again. Never throws: a letter not sent is no failure of the request or the alarm that sends it.
   */
  private async sendMail(db: Db): Promise<boolean> {
    let left = false;
    try {
      const letters = mailToSend(db, Date.now());
      if (letters.length === 0) return false;
      const account = accountOf(db);
      for (const { what, facts } of letters) {
        try {
          // (nobody signed in here could ask for an erasing; should it be so, there is nobody to write to)
          const took: unknown = account === null ? false : await withinMailWait(this.env.ACCOUNTS.mailErase(account, what, facts));
          // true: taken, now or before (the service mails each once); false: no such account, and nobody to tell.
          // Anything else, and an answer that did not come in time, is tried again: if it was taken, it is mailed once.
          if (took === true || took === false) mailSent(db, what, facts.asked);
          else left = true;
        } catch (e) {
          left = true;
          console.error("moneylens: erase mail not taken", e instanceof Error ? e.name : typeof e);
        }
      }
    } catch (e) {
      console.error("moneylens: erase mail failed", e instanceof Error ? e.name : typeof e);
    }
    return left;
  }

  /** Every request that comes with a session. */
  async fetch(request: Request): Promise<Response> {
    let answer: Answer;
    let queued = false;
    try {
      const config = configOf(this.env);
      const [account, hash] = [request.headers.get("x-ml-account") ?? "", request.headers.get("x-ml-hash") ?? ""];
      const action = new URL(request.url).pathname.slice(1);
      const db = dbOf(this.ctx.storage);
      if (!config) answer = { status: 503, json: { ok: false, why: "not-set-up" } };
      else {
        // Before the body is read: whoever has no session here does not get megabytes held for them.
        const first = sessionFor(db, { account, hash }, Date.now(), config.gate);
        if ("status" in first) answer = first;
        else {
          const body = new Uint8Array(await request.arrayBuffer());
          const fits = body.length <= (action === "sync/push" ? PUSH_MAX : action === "research/send" ? 65_536 : action === "feedback" ? 16_384 : SMALL);
          if (!fits) answer = { status: 413, json: { ok: false, why: "too-big" } };
          else {
            // An optional survey's unavailable registry must not block opening or syncing a vault.
            // (one left from before goes first; while it can't, a change answers 503 and the alarm keeps trying)
            if (action === "survey" || action.startsWith("survey/")) await this.deliverSurvey(db).catch(() => this.surveyAgain());
            // (MoneyLens closing: the time everything goes, as the registry has it, is what every signed-in screen is told: ADM-5)
            const told = config.closing !== null && action === "vault" ? { ...config, closing: await this.closingAt(config.closing) } : config;
            const accountKey = await prepareAccountKey(db, { account, action, body }, () => this.serverKey());
            const waited = mailWaiting(db);
            answer = this.erasingSurvey ? {status: 503, json: {ok: false, why: "try-again"}} : act(db, { account, hash, action, body, accountKey }, Date.now(), told);
            if (action === "survey/save" || action === "survey/delete") {
              // Set before the RPC; a lost response is retried by the alarm and next request.
              // (the answers are saved either way: a count the registry didn't take is the alarm's to send)
              if (pendingSurvey(db)) {
                await this.surveyAgain();
                await this.deliverSurvey(db).catch(() => undefined);
              }
              const checked = sessionFor(db, {account, hash}, Date.now(), (configOf(this.env) ?? told).gate);
              if ("status" in checked) answer = checked;
            }
            if (answer.registry) {
              const registry = this.env.REGISTRY.get(this.env.REGISTRY.idFromName("registry"));
              const work = answer.registry;
              if (work.kind === "usage") await registry.usage(work.rows);
              else if (work.kind === "feedback") await registry.feedback(work.row);
              else if (work.kind === "inbox-set") {
                // (the registry first: only a hash it takes as this account's is kept here; the review of #1794, finding 1)
                const took = await registry.inboxSet(work.hash, work.account);
                // (an erase that began while the registry answered keeps nothing new: the second review of #1794)
                answer = !took ? { status: 409, json: { ok: false, why: "address-taken" } }
                  : this.erasingSurvey ? { status: 503, json: { ok: false, why: "try-again" } }
                  : finishInboxStart(db, { account, hash }, Date.now(), configOf(this.env) ?? told, work.key, work.hash);
              }
              else if (work.kind === "inbox-forget") await registry.inboxForget(work.account);
              else if(work.kind === "research-delete") {
                await this.surveyAgain();
                const done=await withinMailWait(registry.researchDelete(work.id));
                if(done === "late") answer={status:503,json:{ok:false,why:"try-again"}};
                else {researchDeleted(db,work.id);answer={status:200,json:{ok:true}};}
              } else if(work.kind === "research-send") {
                await this.deliverResearchConsent(db);
                await this.deliverResearchProfile(db);
                const took=await withinMailWait(registry.researchSend(work.id,work.rows,work.revision));
                const link=researchOf(db);
                answer={status:took===true && link?.id===work.id && !link.leaving && !this.erasingSurvey ? 200 : 409,json:{ok:took===true && link?.id===work.id && !link.leaving && !this.erasingSurvey}};
              } else if(work.kind === "research-report") {
                const report=await registry.researchReport(work.query);
                const checked=act(db,{account,hash,action:"owner/research",body},Date.now(),configOf(this.env) ?? told);
                answer=checked.status===200 ? {status:200,json:{ok:true,report}} : checked;
              } else {
                const view = await registry.owner();
                // A sign-out or owner status change during the RPC must not disclose an answer.
                const checked = act(db, {account, hash, action: "owner", body}, Date.now(), configOf(this.env) ?? told);
                answer = checked.status === 200 ? {status: 200, json: {ok: true, ...view}} : checked;
              }
            }
            if(action === "research/join" && answer.status===200) await this.deliverResearchConsent(db);
            if(action === "survey/save" || action === "survey/delete") await this.deliverResearchProfile(db);
            if(action.startsWith("research/")) {
              const checked=sessionFor(db,{account,hash},Date.now(),(configOf(this.env) ?? told).gate);
              if("status" in checked) answer=checked;
            }
            queued = mailWaiting(db) > waited;
          }
          // Retry mail within the hour; do not rewrite an earlier alarm on every request.
          const wake = mailWaiting(db) > 0 ? Date.now() + MAIL_AGAIN : undefined;
          if (wake !== undefined) {
            try {
              const set = await this.ctx.storage.getAlarm();
              if (set === null || set > wake) await this.ctx.storage.setAlarm(wake);
            } catch (e) {
              console.error("moneylens: alarm not set", e instanceof Error ? e.name : typeof e);
            }
          }
          // Send the immediate erasure confirmation after setting the retry alarm.
          if (queued) await this.sendMail(db);
        }
      }
    } catch (e) {
      // A database that cannot be read is an answer of "unavailable", and nothing done.
      console.error("moneylens: vault failed", e instanceof Error ? e.name : typeof e);
      answer = { status: 500, json: { ok: false, why: "unavailable" } };
    }
    const headers = new Headers({ "Content-Type": answer.bytes ? BYTES_TYPE : `${JSON_TYPE}; charset=utf-8` });
    if (answer.signedOut) headers.set("x-ml-signed-out", "1");
    return new Response(answer.bytes ?? JSON.stringify(answer.json ?? {}), { status: answer.status, headers });
  }
}

/** How soon the registry wakes again while MoneyLens is closed and someone's data is still there (ADM-5). */
const CLOSE_AGAIN = 3_600_000;
/** The first midnight in Vancouver (08:00 UTC) at or after `at`. */
const nextMidnight = (at: number): number => Math.ceil((at - 8 * 3_600_000) / 86_400_000) * 86_400_000 + 8 * 3_600_000;

/** How soon a letter about an erasing that the accounts service did not take is tried again (mail.ts). */
const MAIL_AGAIN = 3_600_000;
/** How long a request or an alarm waits for the accounts service to take a letter: an answer later than this is "not taken". */
const MAIL_WAIT = 5_000;

/** The service's answer, or "late" when it has not come within `MAIL_WAIT` (the call goes on; a letter taken twice is mailed once). */
async function withinMailWait<T>(call: Promise<T>): Promise<T | "late"> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([call, new Promise<"late">((done) => (timer = setTimeout(() => done("late"), MAIL_WAIT)))]);
  } finally {
    if (timer !== undefined) clearTimeout(timer);
  }
}

/** How often the weekly sweep wakes (sweep.ts), and how soon it tries again when it could not finish. */
const SWEEP_EVERY = 7 * 24 * 3_600_000;
const SWEEP_AGAIN = 24 * 3_600_000;

/** The accounts that have signed in (registry.ts). One object for all of them, named "registry". */
export class Registry extends DurableObject<Env> {
  researchConsent(id:string,version:number):void { setResearchConsent(this.open(),id,version); }
  researchSend(id:string,rows:ResearchRow[],revision:number):boolean { return storeResearch(this.open(),id,rows,Date.now(),revision); }
  researchDelete(id:string):void { deleteResearch(this.open(),id); }
  researchProfile(id:string,answers:Demographics,revision:number):void { updateResearchProfile(this.open(),id,answers,Date.now(),revision); }
  researchReport(query:ResearchQuery) { return researchReport(this.open(),query,Date.now()); }
  survey(work: PendingSurvey): void { addSurvey(this.open(), work); }
  /** Internal RPC only: never accepts identifiers, sessions, or financial contents. */
  async usage(rows: Usage[]): Promise<void> {
    addUsage(this.open(), rows);
    await this.keepUsageAlarm();
  }
  async feedback(row: Feedback): Promise<void> {
    addFeedback(this.open(), row);
    await this.keepUsageAlarm();
  }
  /** Anonymous retention continues even if every account was deleted or a previous alarm was lost. */
  private async keepUsageAlarm(): Promise<void> {
    const wake = Date.now() + SWEEP_EVERY;
    const set = await this.ctx.storage.getAlarm();
    if (set === null || set > wake) await this.ctx.storage.setAlarm(wake);
  }
  owner(): ReturnType<typeof ownerView> & { survey: ReturnType<typeof surveyTotals> } {
    const db = this.open();
    return {...ownerView(db, Date.now()), survey: forOwner(surveyTotals(db))};
  }
  /** RPC for vault objects only; never routed by the public Worker or Internal entrypoint. */
  serverKey(): Uint8Array<ArrayBuffer> {
    return serverKey(this.open());
  }
  /** The inbox (assessment 1.33): whose a secret's hash is, set by that account's object and read by the Worker. */
  inboxSet(hash: string, account: string): boolean {
    return inboxSet(this.open(), hash, account);
  }
  inboxFind(hash: string): string | null {
    return inboxFind(this.open(), hash);
  }
  inboxForget(account: string): void {
    inboxForget(this.open(), account);
  }
  private open(): Db {
    const db = dbOf(this.ctx.storage);
    registryTables(db);
    return db;
  }
  /**
   * Notes an account; and, from the first one on, keeps the weekly sweep waking (its alarm), and no later than when
   * everything is to be erased, should MoneyLens be closing (ADM-5).
   */
  async note(id: string): Promise<boolean> {
    const db = this.open();
    const noted = noteAccount(db, id, Date.now());
    if (noted) {
      const closes = this.closesAt(db);
      const set = await this.ctx.storage.getAlarm();
      if (set === null) await this.ctx.storage.setAlarm(Math.min(Date.now() + SWEEP_EVERY, closes ?? Number.MAX_SAFE_INTEGER));
      else if (closes !== null && set > closes) await this.ctx.storage.setAlarm(closes);
    }
    return noted;
  }

  /**
   * When everything is erased, MoneyLens closing (ADM-5; gate.ts, `closing`): the later of the day set and sixty days
   * after this server first saw it set. Null when it is not closing, and what was noted of a closing is forgotten.
   */
  private closesAt(db: Db): number | null {
    const closing = configOf(this.env)?.closing ?? null;
    if (closing === null) {
      forgetClosing(db);
      return null;
    }
    // (sixty days on from the first sight, taken to the next midnight in Vancouver, so that the day shown is the day)
    return Math.max(closing, nextMidnight(closingSeen(db, closing, Date.now()) + NOTICE));
  }

  /**
   * When everything is erased, MoneyLens closing (ADM-5), as every signed-in screen is told it (`VaultDO`): the day
   * set, or later when the server first saw it set less than sixty days before. Null when it is not closing.
   */
  closingAt(): number | null {
    return this.closesAt(this.open());
  }

  /**
   * The weekly sweep (ARCH-10, sweep.ts): the data of accounts no longer at changle.ca is erased. Said in the log by
   * its counts alone. It wakes again a week later; a day later when the accounts service gave no answer, when not all
   * that were due were erased, or when the sweep itself failed.
   */
  async alarm(): Promise<void> {
    let swept: Swept | null = null;
    let closes: number | null = null;
    let closed = false;
    try {
      const db = this.open();
      pruneUsage(db, Date.now());
      pruneResearch(db, Date.now());
      closes = this.closesAt(db);
      if (closes !== null && Date.now() >= closes) {
        closed = true;
        return await this.closeDown();
      }
      swept = await sweep(this.sweepDoors(), Date.now());
      console.log(`moneylens: the sweep: ${swept.asked} asked, ${swept.missing} missing (${swept.noted} newly), ${swept.erased} erased, ${swept.left} left${swept.stopped ? `; stopped: ${swept.stopped}` : ""}`);
      if (swept.stopped === "too-many") console.error("moneylens: the sweep did not believe the accounts service: most accounts newly missing at once; nothing noted or erased");
      if (swept.all) console.error("moneylens: the sweep found every account missing: none is erased until missing four weeks");
    } catch (e) {
      console.error("moneylens: the sweep failed", e instanceof Error ? e.name : typeof e);
    } finally {
      // (when MoneyLens closed, `closeDown` set the next waking itself; a sweep that ran past the time sets it for
      // then, which is now: the review of the closing, finding 4)
      if (!closed) {
        const soon = swept === null || swept.stopped === "service" || swept.left > 0;
        await this.ctx.storage.setAlarm(Math.min(Date.now() + (soon ? SWEEP_AGAIN : SWEEP_EVERY), closes ?? Number.MAX_SAFE_INTEGER));
      }
    }
  }

  /**
   * MoneyLens has closed (ADM-5): everyone's data is erased, so many at a waking (sweep.ts, `windDown`), waking again
   * within the hour while any is left, and then every week, in case someone signs in again before the gate is shut.
   */
  private async closeDown(): Promise<void> {
    let wake: number | null = Date.now() + CLOSE_AGAIN;
    try {
      const gate = configOf(this.env)?.gate ?? { mode: "closed" };
      if (gate.mode === "closed") {
        // Shut: nobody can export meanwhile, so nothing is erased while it is (the review of the closing, finding 2);
        // looked at again daily while account data is left, weekly otherwise for anonymous retention.
        const left = countAccounts(this.open()) > 0;
        if (left) console.error("moneylens: closed, but the gate is shut: nothing erased until it opens");
        wake = Date.now() + (left ? SWEEP_AGAIN : SWEEP_EVERY);
        return;
      }
      const done = await windDown(this.sweepDoors());
      wake = Date.now() + (done.left ? CLOSE_AGAIN : SWEEP_EVERY);
      console.log(`moneylens: closed: ${done.erased} erased${done.left ? ", some left" : ", none left"}`);
    } catch (e) {
      console.error("moneylens: closing failed", e instanceof Error ? e.name : typeof e);
    } finally {
      if (wake !== null) await this.ctx.storage.setAlarm(wake);
    }
  }

  /** The sweep's doors: this registry's own tables, the accounts service, each account's own object. */
  private sweepDoors(): SweepDoors {
    const db = this.open();
    return {
      ids: (after, n) => accountsAfter(db, after, n),
      exists: (ids) => this.env.ACCOUNTS.exists(ids),
      missingSince: (id) => missingSince(db, id),
      noteMissing: (id, now) => noteMissing(db, id, now),
      foundAgain: (id) => foundAgain(db, id),
      newStamp: () => setStamp(db, newId()),
      erase: (id) => this.env.VAULTS.get(this.env.VAULTS.idFromName(id)).erase(),
      forget: (id) => forgetAccount(db, id),
    };
  }
  forget(id: string): void {
    forgetAccount(this.open(), id);
  }
  count(): number {
    return countAccounts(this.open());
  }
  /** The stamp as it stands, and a new one (registry.ts, flows.ts). */
  stampNow(): string {
    return stampOf(this.open());
  }
  newStamp(): void {
    setStamp(this.open(), newId());
  }
}

/**
 * For the accounts service alone (a service binding to this entrypoint; no address leads here). Each notice throws
 * when the work could not be done, so that the caller tries again, and does nothing, without complaint, for an
 * account that was never here. Doing any of them twice is doing it once.
 */
export class Internal extends WorkerEntrypoint<Env> {
  /** The changle.ca account was deleted: everything MoneyLens holds of it goes (ARCH-10). */
  async accountGone(id: string): Promise<void> {
    if (!isAccount(id)) throw new Error("not an account");
    await accountGone(doorsOf(this.env), id);
  }

  /** The account's email address changed: everyone signs in again (ARCH-9). */
  async accountChanged(id: string): Promise<void> {
    if (!isAccount(id)) throw new Error("not an account");
    await accountChanged(doorsOf(this.env), id);
  }

  /** Compatibility with the accounts service (item 5): validate and acknowledge; no state changes. */
  async accountHeld(id: string, until: number): Promise<void> {
    if (!isAccount(id)) throw new Error("not an account");
    if (typeof until !== "number" || !Number.isSafeInteger(until) || until < 0) throw new Error("not a time");
    // C49 retired waiting erasures. Keep acknowledging until the caller retires these notices.
  }

  /** How many accounts have signed in to MoneyLens and are still noted: a number, and nothing about any of them (ADM-1). */
  async count(): Promise<number> {
    return this.env.REGISTRY.get(this.env.REGISTRY.idFromName("registry")).count();
  }
}
