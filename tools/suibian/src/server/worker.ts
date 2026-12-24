// Cloudflare Worker: the server for 随便 · Whatever's Fine, one of changle.ca's tools. It answers on
// changle.ca/eat (a route on the changle.ca zone); everything below is under /eat.
//
//   GET  /api/me                 → { user, loginEnabled, card, last }
//   PUT  /api/me/card            ← Limits           save my diet card (signed in)
//   POST /api/me/last            ← { code, name, meal }   remember my last table, to ask how it was (once it's eaten)
//   DELETE /api/me               → 204              forget everything about me
//   GET  /auth/google, /auth/callback, POST /auth/logout
//   POST /api/rooms              ← { cid, center, range, at, occasion } → { code }   (signed in: 10 a day; not: a few a day for the whole site, guests.ts; `at`: a planned meal, or none for now)
//                                  with { key, name, likes, bans, words, limits } too (`go`: said in a line): the
//                                  table opens with its search already running
//   POST /api/rooms/:code/ask    ← the same: another line at a table I still have to myself → { ok }, or 409
//   GET  /api/rooms/:code        → { exists, phase, winner, place, born, ratings }   (also asked by the ticket in 约时间 it's for: client/ticket.ts)
//   GET  /api/rooms/:code/ws     → WebSocket (cid, key, name, lang in the query)
//   POST /api/rooms/:code/rate   ← { cid, overall, liked, wait }
//   /, /r/:code, /r/:code/rate   → the app's page (home, a phone at a table, rating the meal)
//   anything else                → the app's files (static assets in dist/client/eat)
//
// Signed in means a changle.ca account (the site's session, sent as `Authorization: Bearer …`; who.ts)
// or, for a while longer, Google sign-in (auth.ts; docs/membership.md, 2026-11-26).
//
// Real Google data needs both the Places key and Google login set up (so that what it costs can be
// counted). Without them the server runs on made-up demo restaurants.
import { DurableObject } from "cloudflare:workers";
import { fileOf } from "../../../../site/worker/files";
import { cutOff, doorOf, mayPass, networkOf, Pace, sealed, smallBody, tooFast, type Limiter } from "../../../../site/worker/guard";
import { BASE } from "../base";
import { NEIGHBOURHOODS, areaOf, cleanAt, cleanIntent, cleanLimits, distanceMeters, isOccasion, isRange, vancouverWall, type Center, type Limits, type Place, type PlaceStats, type RangeId, type Rating } from "../engine";
import { type ClientMsg, type WireView } from "../room/protocol";
import { Room, cleanRating, type Ask, type RoomEnv, type RoomState, type Want } from "../room/room";
import { currentUser, finishLogin, loginEnabled, logout, startLogin, testSession, type AuthEnv } from "./auth";
import { oneMore, type GuestDay } from "./guests";
import { doorShut, sessionOf, whoIs } from "./who";
import { demoFound, detailsGoogle, digGoogle, searchGoogle, type Found, type Kept } from "./places";
import { placePhoto } from "./photo";
import { INTENTS_PER_DAY, askClaude } from "./intent";

export interface Env {
  ROOMS: DurableObjectNamespace<RoomDO>;
  USERS: DurableObjectNamespace<UserDO>;
  PLACES: DurableObjectNamespace<PlaceDO>;
  ASSETS: Fetcher;
  /** The guard at the door (site/worker/guard.ts): how often one network may ask, and open a table. */
  ASKS?: Limiter;
  OPENS?: Limiter;
  /** changle.ca's rooms server: whose site session this is (who.ts). */
  SITE?: Fetcher;
  /** Its door for AI features: for members only (docs/membership.md). */
  MEMBER?: { use(uid: string, tool: string): Promise<{ ok: boolean }> };
  /** Its door for signing in to changle.ca itself with Google (auth.ts). */
  SIGNIN?: AuthEnv["SIGNIN"];
  /** Tables a day without signing in, on the whole site (guests.ts). */
  GUEST_TABLES_A_DAY?: string;
  GOOGLE_PLACES_KEY?: string;
  GOOGLE_CLIENT_ID?: string;
  GOOGLE_CLIENT_SECRET?: string;
  SESSION_SECRET?: string;
  /** "1" only for local tests: allows /api/test/login. */
  ALLOW_TEST_SETTINGS?: string;
  /** The one-line start (Claude Haiku). Without it the home page shows no box. */
  ANTHROPIC_API_KEY?: string;
}

const ROOMS_PER_DAY = 10;
/** What one phone may send: a burst of taps, then this many a second. */
const BURST = 80;
const PER_SECOND = 12;

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });

const randomUnit = () => crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32;
const roomCode = () => String(1000 + Math.floor(randomUnit() * 9000));
const usesGoogle = (env: Env) => !!env.GOOGLE_PLACES_KEY && loginEnabled(env);
const user = (env: Env, sub: string) => env.USERS.get(env.USERS.idFromName(sub));
const today = () => vancouverWall(Date.now()).toISOString().slice(0, 10);

/** Someone signed in: `sub` names what 随便 keeps about them; `account` is their changle.ca account, when that's how. */
interface Me {
  sub: string;
  name: string;
  account?: string;
}

/** Who is asking: their changle.ca account, or their Google sign-in here, or nobody. */
async function whoAsks(req: Request, env: Env): Promise<Me | null> {
  const token = env.SITE ? sessionOf(req) : null;
  if (token) {
    const got = await whoIs(token, env.SITE!);
    if (got.ok) return { sub: `site:${got.who.id}`, name: got.who.name, account: got.who.id };
  }
  return currentUser(req, env);
}

function cleanCenter(x: unknown): Center | null {
  const o = (x && typeof x === "object" ? x : {}) as Record<string, unknown>;
  const lat = Number(o.lat);
  const lng = Number(o.lng);
  // Greater Vancouver and a generous margin around it.
  if (!(lat > 48.9 && lat < 49.6 && lng > -123.6 && lng < -122.2)) return null;
  // An area is where it is, whatever point a phone sends with its name.
  const area = areaOf(o.label);
  return area ? { lat: area.lat, lng: area.lng, label: area.en } : { lat, lng };
}

const CID = /^[a-f0-9]{8,64}$/;

/** A line said on the home page, as the phone understood it: only what the room knows, nothing else. */
function cleanAsk(body: Record<string, unknown>): Ask | null {
  const center = cleanCenter(body.center);
  if (!center) return null;
  const { likes = [], bans = [], words, has } = cleanIntent(body);
  return {
    center,
    range: isRange(body.range) ? body.range : "drive10",
    at: cleanAt(body.at, Date.now()),
    occasion: isOccasion(body.occasion) ? body.occasion : "casual",
    likes,
    bans,
    words,
    has,
    limits: body.limits,
    lang: body.lang === "en" ? "en" : "zh",
    name: typeof body.name === "string" ? body.name : undefined,
  };
}

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);
    // On changle.ca only /eat reaches this Worker (the routes in wrangler.jsonc); on a computer running
    // it by itself, the bare address leads to /eat/ too.
    if (url.pathname !== BASE && !url.pathname.startsWith(`${BASE}/`)) return Response.redirect(new URL(`${BASE}/`, url).toString(), 302);
    const path = url.pathname.slice(BASE.length) || "/";
    // Room and rating links are app pages; serve the app for them directly (old phones don't send
    // Sec-Fetch-Mode). The page is dist/client/eat/index.html, served at /eat/.
    // Picking alone (/solo, its picks rated at /rate) went on 2026-11-11: "一个人" is an occasion at a
    // table now. Its old addresses go home.
    if (/^\/(solo|rate)\/?$/.test(path)) return Response.redirect(new URL(`${BASE}/`, url).toString(), 302);
    if (path === "/" || /^\/r\/\d{4}(\/rate)?\/?$/.test(path)) return page(await env.ASSETS.fetch(new Request(new URL(`${BASE}/`, url), req)), path);

    if (path === "/auth/google") return loginEnabled(env) ? startLogin(req, env) : json({ error: "loginOff" }, 404);
    if (path === "/auth/callback") {
      if (!loginEnabled(env)) return json({ error: "loginOff" }, 404);
      const { res, session } = await finishLogin(req, env);
      if (session) await user(env, session.sub).setName(session.name);
      return res;
    }
    if (path === "/auth/logout" && req.method === "POST") return logout(req);

    const parts = path.split("/").filter(Boolean);
    if (parts[0] !== "api") return fileOf(env.ASSETS, req);
    // The guard at the door: before a table is woken, or a code tried.
    const net = doorOf(req);
    if (!(await mayPass(env.ASKS, net))) return tooFast();
    if (parts[1] === "rooms" && parts.length === 2 && req.method === "POST" && !(await mayPass(env.OPENS, net))) return tooFast();
    return sealed(await answer(req, env, url, parts));
  },
} satisfies ExportedHandler<Env>;

/** Everything under /eat/api. */
async function answer(req: Request, env: Env, url: URL, parts: string[]): Promise<Response> {
  if (parts[1] === "photo" && parts.length === 2 && req.method === "GET") return placePhoto(url.searchParams.get("u"));
  const me = await whoAsks(req, env);

  if (parts[1] === "test" && parts[2] === "login" && req.method === "POST" && env.ALLOW_TEST_SETTINGS === "1" && env.SESSION_SECRET) {
    const body = ((await smallBody(req)) ?? {}) as { sub?: string; name?: string };
    const sub = body.sub ?? "test";
    await user(env, sub).setName(body.name ?? "Test");
    return new Response(null, { status: 204, headers: { "set-cookie": await testSession(req, env, sub, body.name ?? "Test") } });
  }

  if (parts[1] === "me") {
    if (parts.length === 2 && req.method === "GET") {
      const data = me ? await user(env, me.sub).me() : { card: null, last: null };
      // The first time with a changle.ca account on a phone that is signed in here with Google too:
      // the diet card and the last table come along.
      if (me?.account && !data.card && !data.last) {
        const old = await currentUser(req, env);
        const kept = old ? await user(env, old.sub).me() : null;
        if (kept && (kept.card || kept.last)) {
          await user(env, me.sub).adopt(kept);
          Object.assign(data, kept);
        }
      }
      // Cards saved before a field existed (e.g. typed items) come back filled in.
      const card = data.card ? cleanLimits(data.card) : null;
      return json({ user: me ? { name: me.name, via: me.account ? "site" : "google" } : null, near: nearest(req), loginEnabled: loginEnabled(env), demo: !usesGoogle(env), ai: !!env.ANTHROPIC_API_KEY && !!env.MEMBER && !!me?.account, ...data, card });
    }
    if (!me) return json({ error: "login" }, 401);
    if (parts.length === 2 && req.method === "DELETE") {
      await user(env, me.sub).wipe();
      return logout(req);
    }
    if (parts[2] === "card" && req.method === "PUT") {
      await user(env, me.sub).setCard(cleanLimits((await smallBody(req)) ?? {}));
      return json({ ok: true });
    }
    if (parts[2] === "last" && req.method === "POST") {
      const body = ((await smallBody(req)) ?? {}) as { code?: string; name?: string; meal?: unknown };
      if (typeof body.name !== "string" || !/^\d{4}$/.test(body.code ?? "")) return json({ error: "bad" }, 400);
      const meal = cleanAt(body.meal, Date.now()) ?? undefined;
      await user(env, me.sub).setLast({ code: body.code!, name: body.name.slice(0, 80), at: Date.now(), ...(meal ? { meal } : {}) });
      return json({ ok: true });
    }
  }

  // The one-line start: the line goes to Claude, the home page's choices come back.
  if (parts[1] === "intent" && parts.length === 2 && req.method === "POST") {
    // Each line costs a little money, so it's counted against a changle.ca account like the site's
    // other AI features (docs/membership.md); anyone else's page reads the line by itself.
    if (!env.ANTHROPIC_API_KEY || !env.MEMBER) return json({ error: "off" }, 503);
    if (!me?.account) return json({ error: "login" }, 401);
    const body = ((await smallBody(req)) ?? {}) as { text?: unknown };
    if (typeof body.text !== "string" || !body.text.trim()) return json({ error: "bad" }, 400);
    if (!(await user(env, me.sub).take("intents", today(), INTENTS_PER_DAY))) return json({ error: "quota" }, 429);
    const may = await env.MEMBER.use(me.account, "ai").catch(() => null);
    if (!may?.ok) return json({ error: may ? "quota" : "off" }, may ? 429 : 503);
    try {
      return json({ intent: await askClaude(env.ANTHROPIC_API_KEY, body.text, Date.now()) });
    } catch (e) {
      console.error("intent", e instanceof Error ? e.message : e);
      return json({ error: "missed" }, 502);
    }
  }

  if (parts[1] === "rooms" && parts.length === 2 && req.method === "POST") {
    const body = ((await smallBody(req)) ?? {}) as { cid?: string; key?: unknown; go?: unknown } & Record<string, unknown>;
    const ask = cleanAsk(body);
    if (!ask) return json({ error: "badPlace" }, 400);
    if (!CID.test(body.cid ?? "")) return json({ error: "bad" }, 400);
    const denied = await takeUse(env, me, req, body.cid!);
    if (denied) return denied;
    const range: RangeId = isRange(body.range) ? body.range : "walk20";
    const go = body.go === true && typeof body.key === "string" ? { key: body.key, ask } : undefined;
    for (let i = 0; i < 40; i++) {
      const code = roomCode();
      if (await env.ROOMS.get(env.ROOMS.idFromName(code)).init(code, { host: body.cid!, center: ask.center, range, demo: !usesGoogle(env), lang: ask.lang, at: ask.at, occasion: ask.occasion }, go)) return json({ code });
    }
    return json({ error: "busy" }, 503);
  }

  const code = parts[2];
  if (parts[1] === "rooms" && code && /^\d{4}$/.test(code)) {
    const stub = env.ROOMS.get(env.ROOMS.idFromName(code));
    if (parts.length === 3 && req.method === "GET") return json(await stub.info());
    if (parts[3] === "ask" && req.method === "POST") {
      const body = ((await smallBody(req)) ?? {}) as { cid?: string; key?: unknown } & Record<string, unknown>;
      const ask = cleanAsk(body);
      if (!ask || !CID.test(body.cid ?? "") || typeof body.key !== "string") return json({ error: "bad" }, 400);
      // 409: the table is gone, isn't theirs alone any more, or has run its searches: open another.
      return (await stub.ask(body.cid!, body.key, ask)) ? json({ ok: true }) : json({ error: "new" }, 409);
    }
    if (parts[3] === "rate" && req.method === "POST") {
      const body = ((await smallBody(req)) ?? {}) as Record<string, unknown>;
      const r = cleanRating(body);
      if (!r || typeof body.cid !== "string") return json({ error: "bad" }, 400);
      const status = await stub.rate(body.cid, r);
      // 409: this phone already rated it. 410: nothing to rate here, or the table's ratings are full.
      return status === "new" ? json({ ok: true }) : json({ error: status }, status === "again" ? 409 : 410);
    }
    if (parts[3] === "ws") {
      if (req.headers.get("Upgrade")?.toLowerCase() !== "websocket") return new Response("expected websocket", { status: 426 });
      return stub.fetch(req);
    }
  }

  return json({ error: "notFound" }, 404);
}

/**
 * The area the phone seems to be in, by its network as Cloudflare places it (roughly a city), for a
 * first visit's starting point. Worked out for this answer only: nothing is kept.
 */
function nearest(req: Request): string | undefined {
  const cf = (req as Request & { cf?: { latitude?: string; longitude?: string } }).cf;
  const at = { lat: Number(cf?.latitude), lng: Number(cf?.longitude) };
  if (!cf?.latitude || !Number.isFinite(at.lat) || !Number.isFinite(at.lng)) return undefined;
  // A network is placed in a city at best, so it's a city's whole area, not one of its corners.
  const best = NEIGHBOURHOODS.filter((n) => n.cities).map((n) => ({ n, m: distanceMeters(at, n) })).sort((a, b) => a.m - b.m)[0];
  return best.m < 15_000 ? best.n.en : undefined;
}

/** Starting a table counts toward the account's ten a day; without signing in, toward the few a day guests share (none while the door is shut). */
async function takeUse(env: Env, me: Me | null, req: Request, cid: string): Promise<Response | null> {
  if (!loginEnabled(env)) return null;
  const day = today();
  if (me) return (await user(env, me.sub).takeRoom(day, ROOMS_PER_DAY)) ? null : json({ error: "quota" }, 429);
  if (await doorShut(env.SITE)) return json({ error: "login" }, 401);
  const net = await fingerprint(`${env.SESSION_SECRET}|${day}|${networkOf(req.headers.get("cf-connecting-ip"))}`);
  const site = Math.max(0, Number(env.GUEST_TABLES_A_DAY ?? 0) || 0);
  return (await user(env, "guests").takeGuest({ day, phone: cid, net }, site)) ? null : json({ error: "login" }, 401);
}

/** A network's address as a short fingerprint, different every day: it counts, and says nothing. */
async function fingerprint(text: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(digest).slice(0, 8)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/**
 * The app's page, for a table with that table in its title and its link preview: the link goes to a
 * group chat, so what the chat shows is the invitation. Both languages, since a preview is made for
 * everyone at once; no name, since a code can be guessed.
 */
function page(res: Response, path: string): Response {
  const code = path.match(/^\/r\/(\d{4})(\/rate)?/);
  if (!code) return res;
  const title = code[2] ? `吃得怎么样？给第 ${code[1]} 桌评个分 · How was it?` : `来选今天吃什么 · 第 ${code[1]} 桌 · Where should we eat?`;
  const about = code[2] ? "三下点完，下次挑得更准。Three taps, and the next pick gets better." : "点开坐下，不用登录，不用下载，一起选餐厅。Sit down with one tap: no sign-in, no app. We pick a place together.";
  const set = (value: string) => ({ element: (el: Element) => void el.setAttribute("content", value) });
  return new HTMLRewriter()
    .on("title", { element: (el) => void el.setInnerContent(title) })
    .on('meta[property="og:title"]', set(title))
    .on('meta[name="description"]', set(about))
    .on('meta[property="og:description"]', set(about))
    .on('meta[property="og:url"]', set(`https://changle.ca${BASE}${path}`))
    .transform(res);
}

interface Attachment {
  id: string;
  /** The page keeps the list between views (it says v=2): it may be sent without an unchanged one. */
  keeps?: boolean;
  /** The cardsRev this phone was last sent with the cards (see commit()). */
  rev?: string;
}

export class RoomDO extends DurableObject<Env> {
  private room: Room | null = null;
  /** The alarm that is set (ms since epoch), so it isn't written again with every message. */
  private wakeAt: number | null = null;
  private readonly roomEnv: RoomEnv = { now: () => Date.now(), random: randomUnit };
  private readonly pace = new Pace(BURST, PER_SECOND);

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    // A phone's "still here?" is answered by Cloudflare itself: the table doesn't wake up for it,
    // and nothing is written.
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('{"t":"ping"}', '{"t":"pong"}'));
    ctx.blockConcurrencyWhile(async () => {
      this.wakeAt = await ctx.storage.getAlarm();
      const st = await ctx.storage.get<RoomState>("room");
      if (!st) return;
      this.room = new Room(st, this.roomEnv);
      // A socket refused before it got an attachment has no id: skip it rather than fail to start.
      this.room.presence(ctx.getWebSockets().flatMap((ws) => (ws.deserializeAttachment() as Attachment | null)?.id ?? []));
      // Restarted in the middle of a search: start it again.
      if (st.phase === "finding") void this.work(this.room.searchWant());
      else if (st.digging) void this.work(this.room.digWant());
    });
  }

  /** `go`: opened by a line, so its search starts now. */
  async init(code: string, o: Parameters<typeof Room.create>[2], go?: { key: string; ask: Ask }): Promise<boolean> {
    if (this.room && !this.room.expired()) return false;
    this.room = Room.create(code, this.roomEnv, o);
    if (go) this.room.ask(o.host, go.key, go.ask);
    await this.commit();
    return true;
  }

  /** Another line at a table someone still has to themselves (Room.ask). */
  async ask(cid: string, key: string, ask: Ask): Promise<boolean> {
    if (!this.room || this.room.expired()) return false;
    const ok = this.room.ask(cid, key, ask);
    await this.commit();
    return ok;
  }

  async info() {
    const r = this.room;
    if (!r || r.expired()) return { exists: false };
    const st = r.st;
    const chosen = st.phase === "result" && st.result ? st.places.find((p) => p.id === st.result!.winner) : undefined;
    // After "start over", the rate link in the group chat is still about the meal before it.
    const winner = chosen ? chosen.name : st.phase === "result" ? undefined : (st.last?.name ?? undefined);
    const rs = Object.values(st.ratings);
    // `place`: Google's own number for it, for a map. `born`: which table this is, since its four digits are used again once it's gone.
    return { exists: true, phase: st.phase, winner, place: chosen && !st.demo ? chosen.id : undefined, born: st.createdAt, ratings: { n: rs.length, liked: rs.filter((x) => x.liked).length } };
  }

  async rate(cid: string, rating: Rating): Promise<"new" | "again" | "closed"> {
    const r = this.room;
    if (!r || r.expired()) return "closed";
    const { status, winner } = r.rate(cid, rating);
    if (status === "new" && winner && !r.st.demo) await this.env.PLACES.get(this.env.PLACES.idFromName(winner)).add(rating);
    await this.commit();
    return status;
  }

  async fetch(req: Request): Promise<Response> {
    const q = new URL(req.url).searchParams;
    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);
    this.ctx.acceptWebSocket(server);
    const refuse = (key: string, code: number) => {
      server.send(JSON.stringify({ t: "fatal", key }));
      server.close(code, key);
      return new Response(null, { status: 101, webSocket: client });
    };
    if (!this.room || this.room.expired()) return refuse("noRoom", 4004);
    const id = q.get("cid") ?? "";
    if (this.room.full(id)) return refuse("full", 4005);
    if (!this.room.join(id, q.get("key") ?? "", { name: q.get("name") ?? undefined, lang: q.get("lang") === "en" ? "en" : "zh" })) return refuse("identity", 4003);
    server.serializeAttachment({ id, keeps: q.get("v") === "2" } satisfies Attachment);
    await this.commit();
    return new Response(null, { status: 101, webSocket: client });
  }

  async webSocketMessage(ws: WebSocket, message: string | ArrayBuffer) {
    const how = this.pace.next(ws);
    if (how === "cut") return cutOff(ws);
    const att = ws.deserializeAttachment() as Attachment | null;
    if (how === "skip" || !this.room || !att || typeof message !== "string" || message.length > 8192) return;
    let msg: ClientMsg;
    try {
      msg = JSON.parse(message);
    } catch {
      return;
    }
    this.room.handle(att.id, msg);
    await this.commit();
  }

  async webSocketClose(ws: WebSocket, code: number) {
    this.drop(ws);
    try {
      ws.close(code === 1005 || code === 1006 ? 1000 : code, "bye");
    } catch {
      // already closed
    }
    await this.commit();
  }

  async webSocketError(ws: WebSocket) {
    this.drop(ws);
    await this.commit();
  }

  private drop(ws: WebSocket) {
    const att = ws.deserializeAttachment() as Attachment | null;
    if (this.room && att) this.room.leave(att.id);
    ws.serializeAttachment(null);
  }

  async alarm() {
    this.wakeAt = null;
    if (!this.room) return;
    this.room.tick();
    if (this.room.expired()) {
      this.room = null;
      this.kept = undefined;
      await this.ctx.storage.deleteAll();
      return;
    }
    await this.commit();
  }

  /** Google searches and details run outside the room, then report back. */
  private async work(want: Want) {
    const room = this.room;
    if (!room) return;
    const key = room.st.demo ? undefined : this.env.GOOGLE_PLACES_KEY;
    try {
      if (want.k !== "details") {
        const o = { liked: want.liked, words: want.words, occasion: want.occasion, at: want.at, now: want.now, halal: want.halal, random: randomUnit };
        const got: Found = !key
          ? demoFound(want.center, want.range, Date.now(), want.lang, want.k === "dig")
          : want.k === "dig"
            ? await digGoogle(key, want.center, want.range, want.lang, want.leads, want.known, o)
            : await searchGoogle(key, want.center, want.range, want.lang, o);
        // Our own numbers, for real places only (demo ones are made up).
        if (key) await Promise.all(got.places.map(async (p: Place) => (p.ours = (await this.env.PLACES.get(this.env.PLACES.idFromName(p.id)).get()) ?? undefined)));
        if (this.room === room) {
          await this.keep(got.kept, want.k === "dig");
          if (want.k === "dig") room.dug(got, want.run);
          else room.found(got.places, want.run, got);
        }
      } else if (key) {
        const kept = await this.keptOnes();
        const got = await Promise.allSettled(want.ids.map(async (id) => [id, await detailsGoogle(key, id, room.st.lang ?? "zh", kept[id])] as const));
        const details: Record<string, Partial<Place>> = {};
        for (const g of got) if (g.status === "fulfilled") details[g.value[0]] = g.value[1];
        if (this.room === room) room.enrich(details);
      }
    } catch (e) {
      console.error("places", String(e));
      if (want.k === "search" && this.room === room) room.fail("searchFailed", want.run);
      if (want.k === "dig" && this.room === room) room.dug(null, want.run);
    }
    await this.commit();
  }

  /**
   * What only a card at the top or opened shows (what people say, its picture's name), for every place the
   * searches found. It stays on the side: the table itself is written down on every tap. Each search has its own
   * piece, because one may be 2 MB at most and a place takes about 6 KB.
   */
  private kept: Record<string, Kept> | undefined;
  private async keep(more: Record<string, Kept>, add: boolean) {
    const before = add ? await this.keptOnes() : {};
    if (!add) await this.ctx.storage.delete([...(await this.ctx.storage.list({ prefix: "kept" })).keys()]);
    this.kept = { ...before, ...more };
    await this.ctx.storage.put(`kept:${this.room?.st.searches ?? 0}`, more);
  }
  private async keptOnes(): Promise<Record<string, Kept>> {
    return (this.kept ??= Object.assign({}, ...(await this.ctx.storage.list<Record<string, Kept>>({ prefix: "kept" })).values()));
  }

  /** Persist, tell everyone, start any outside work, set the next wake-up. */
  private async commit() {
    const room = this.room;
    if (!room) return;
    const out = room.flush();
    const sockets = this.ctx.getWebSockets();
    const of = (ws: WebSocket) => (ws.deserializeAttachment() as Attachment | null)?.id;
    for (const [id, msg] of out.direct) for (const ws of sockets) if (of(ws) === id) ws.send(JSON.stringify(msg));
    if (out.changed) {
      await this.ctx.storage.put("room", room.st);
      for (const ws of sockets) {
        const att = ws.deserializeAttachment() as Attachment | null;
        if (!att?.id) continue;
        try {
          const view = room.view(att.id);
          // The list is the same for everyone and changes rarely: a phone that has it gets it once. A page
          // from before that (open while the server was updated) still gets it every time.
          const same = !!att.keeps && att.rev === view.cardsRev;
          ws.send(JSON.stringify({ t: "view", view: { ...view, cards: same ? null : view.cards } satisfies WireView }));
          if (!same) ws.serializeAttachment({ ...att, rev: view.cardsRev } satisfies Attachment);
        } catch {
          // socket closing; its close handler will tidy up
        }
      }
    }
    if (out.want) void this.work(out.want);
    await this.wake(room.nextWake());
  }

  /**
   * Set the alarm only when it has to come sooner than the one that is set. One that comes too early
   * does no harm: it finds nothing to do and sets the next. (Every message moves the table's last day
   * a little, and writing the alarm each time was a write per tap.)
   */
  private async wake(at: number | null) {
    if (at === null || (this.wakeAt !== null && this.wakeAt <= at && this.wakeAt > Date.now())) return;
    this.wakeAt = Math.max(at, Date.now() + 5);
    await this.ctx.storage.setAlarm(this.wakeAt);
  }
}

/** The last table someone decided at, to ask how it was; `meal`: when they eat, if that was planned. */
type Last = { code: string; name: string; at: number; meal?: number; rated?: boolean };

/** One logged-in person: their diet card, last table and today's count. */
export class UserDO extends DurableObject<Env> {
  async me(): Promise<{ card: Limits | null; last: Last | null }> {
    // Picking alone went on 2026-11-11 (its picks could be rated for three days after): what it left
    // on an account goes the next time its person opens the tool, as the privacy page says (the
    // places it showed, from 2026-11-05 to 11-11 the places it had shown lately, and a solo pick
    // kept to ask about).
    if ((await this.ctx.storage.get(["seen", "solo"])).size) await this.ctx.storage.delete(["seen", "solo"]);
    let last = (await this.ctx.storage.get<Last>("last")) ?? null;
    if (last && !last.code) {
      await this.ctx.storage.delete("last");
      last = null;
    }
    return { card: (await this.ctx.storage.get<Limits>("card")) ?? null, last };
  }

  /** What a Google sign-in here kept, taken over by the same person's changle.ca account. */
  async adopt(kept: { card: Limits | null; last: Last | null }) {
    if (kept.card) await this.ctx.storage.put("card", kept.card);
    if (kept.last) await this.ctx.storage.put("last", kept.last);
  }

  /** One more table by someone not signed in (only the object named "guests" is asked). False when there are none left. */
  async takeGuest(who: { day: string; phone: string; net: string }, site: number): Promise<boolean> {
    const next = oneMore(await this.ctx.storage.get<GuestDay>("guests"), who, site);
    if (next) {
      await this.ctx.storage.put("guests", next);
      // The count is of no use once its day is over, so it goes then (the privacy page says so).
      await this.ctx.storage.setAlarm(Date.now() + 24 * 3600_000);
    }
    return !!next;
  }

  async alarm() {
    const kept = await this.ctx.storage.get<GuestDay>("guests");
    if (kept && kept.day !== today()) await this.ctx.storage.delete("guests");
  }

  async setName(name: string) {
    await this.ctx.storage.put("name", name);
  }

  async setCard(card: Limits) {
    await this.ctx.storage.put("card", card);
  }

  async setLast(last: Last) {
    await this.ctx.storage.put("last", last);
  }

  /** Count one more of something against today's limit. False when the limit is reached. */
  async take(what: string, day: string, max: number): Promise<boolean> {
    const q = (await this.ctx.storage.get<{ day: string; n: number }>(`take:${what}`)) ?? { day, n: 0 };
    const n = q.day === day ? q.n : 0;
    if (n >= max) return false;
    await this.ctx.storage.put(`take:${what}`, { day, n: n + 1 });
    return true;
  }

  /** Count a new room against today's limit. False when the limit is reached. */
  async takeRoom(day: string, max: number): Promise<boolean> {
    const q = (await this.ctx.storage.get<{ day: string; n: number }>("quota")) ?? { day, n: 0 };
    const n = q.day === day ? q.n : 0;
    if (n >= max) return false;
    await this.ctx.storage.put("quota", { day, n: n + 1 });
    return true;
  }

  /** "Delete all my data". Today's count stays until the day is over, or deleting would reset the daily limit. */
  async wipe() {
    const quota = await this.ctx.storage.get("quota");
    await this.ctx.storage.deleteAll();
    if (quota) await this.ctx.storage.put("quota", quota);
  }
}

/** Our own numbers for one Google place id: post-meal ratings and waits. Nothing from Google. */
export class PlaceDO extends DurableObject<Env> {
  async get(): Promise<PlaceStats | null> {
    return (await this.ctx.storage.get<PlaceStats>("stats")) ?? null;
  }

  async add(r: Rating) {
    const s = (await this.get()) ?? { up: 0, mid: 0, down: 0, waits: [] };
    s[r.overall] += 1;
    s.waits = [...s.waits, r.wait].slice(-20);
    await this.ctx.storage.put("stats", s);
  }
}
