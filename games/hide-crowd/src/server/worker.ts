// Cloudflare Worker: the online server for 藏在人群里 · Hide in the Crowd, one of changle.ca's games.
// It answers on changle.ca/hide (routes on the changle.ca zone, in wrangler.jsonc); everything below
// is under /hide.
//
//   POST /api/rooms            → { code }        a new room with a free 4-digit code; a changle.ca
//                                                table sends { host, table, penalty } (see Opening)
//   GET  /api/rooms/:code      → { exists, ... } check a code before joining
//   GET  /api/rooms/:code/ws   → WebSocket       play (cid, key, name, lang, role in the query)
//   /r/:code, /tv/:code        → the game's page (a phone, the big screen)
//   /practice, /credits        → the same page: one phone against the crowd, and where the art comes from
//   /today                     → practice, open on 今日一关, with words of its own for a chat (today.ts)
//   anything else              → the game's files (dist/client/hide)
//
// Each room is one Durable Object, the nearest of a dozen (nearest.ts). While a round is on it moves the crowd 20 times
// a second in memory and sends every screen the new frame, and a punch has a step and a frame of its own
// as it begins and as it lands (`plan`); it stores the room only when something worth keeping
// changes (someone joins, a vote, a tag, the end of a round), so a round costs a few dozen writes, not
// a write per frame. An alarm every few seconds keeps the round going if the object was restarted.
import { DurableObject } from "cloudflare:workers";
import { fileOf } from "../../../../site/worker/files";
import { cutOff, doorOf, mayPass, Pace, pageFor, sealed, SeatKeys, smallBody, tooFast, type Limiter } from "../../../../site/worker/guard";
import { SIMULATION_STEP_MS } from "../engine";
import type { ClientMsg, Lang, Role } from "../room/protocol";
import { Room, type Opening, type RoomState, type TestSettings } from "../room/room";
import { nearest, type Found } from "./nearest";
import { withCard } from "./today";

export interface Env {
  ROOMS: DurableObjectNamespace<HideRoom>;
  ASSETS: Fetcher;
  /** the guard at the door (site/worker/guard.ts): how often one network may ask, and open a room */
  ASKS?: Limiter;
  OPENS?: Limiter;
  /** "1" on a computer running the game by itself (npm run dev, the browser tests): keeps the game's own start page */
  STANDALONE?: string;
  /** "1" only for the browser tests: a new room may ask for a short round and a face-to-face start */
  ALLOW_TEST_SETTINGS?: string;
}

interface Attachment {
  id: string;
  role: Role;
}

/**
 * Where the rooms live. A Durable Object stays for good where it was first asked for, and the 9,000 codes
 * come round again: a room whose code a test in another part of the world had tried first was 60 ms further
 * from everyone here (2026-12-22: one code answered in 38 ms, the next in 100). So a new room is the nearest
 * of a dozen to whoever opens it (nearest.ts), and its codes have new names (`near:`), to leave the old
 * places behind. A code nobody has used is asked for in the west of North America, where most of us are,
 * unless `beside` whoever's asking.
 */
const roomOf = (env: Env, code: string, beside = false) => env.ROOMS.get(env.ROOMS.idFromName(`near:${code}`), beside ? undefined : { locationHint: "wnam" });
/** the codes a new room is offered (every third beside whoever opens it), again if none of them is free */
const DOZEN = 12;
const DOZENS_MOST = 4;
async function freeRooms(env: Env): Promise<Found<ReturnType<typeof roomOf>>[]> {
  for (let dozen = 0; dozen < DOZENS_MOST; dozen++) {
    const codes = Array.from({ length: DOZEN }, roomCode);
    const found = await nearest(codes.map((code, index) => ({ code, room: roomOf(env, code, index % 3 === 0) })));
    if (found.length) return found;
  }
  return [];
}
const BASE = "/hide";
/** the game's card on changle.ca */
const CARD = "/g/hide-in-the-crowd";
const WATCHDOG_MS = 5_000;
/** a screen's ping (net.ts: how far away the room is) and the room's answer, given without waking it */
const PING = JSON.stringify({ t: "ping" } satisfies ClientMsg);
const PONG = JSON.stringify({ t: "pong" });
const ROOM_KEY = "room";
/** what one phone may send: a burst, then this many a second (a thumb on the stick sends up to 20) */
const BURST = 240;
const PER_SECOND = 60;

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });

const randomUnit = () => crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32;
const roomCode = () => String(1000 + Math.floor(randomUnit() * 9000));

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);
    if (url.pathname !== BASE && !url.pathname.startsWith(`${BASE}/`)) return Response.redirect(new URL(`${BASE}/`, url).toString(), 302);
    const path = url.pathname.slice(BASE.length) || "/";
    // On changle.ca a game starts from a table: the bare /hide leads to the game's card, and /hide/tv
    // to changle.ca's big screen. (A computer running the game by itself keeps its own start page.)
    if (env.STANDALONE !== "1") {
      if (path === "/") return Response.redirect(new URL(CARD, url).toString(), 302);
      if (/^\/tv\/?$/.test(path)) return Response.redirect(new URL("/tv", url).toString(), 302);
    }
    // The page itself, for every address that is the game (served directly: older iPhones don't send
    // Sec-Fetch-Mode, and a scanned link must always open).
    if (path === "/" || /^\/(r\/\d{4}|tv\/\d{4}|practice|today|credits)\/?$/.test(path)) {
      const today = /^\/today/.test(path);
      // (今日一关's page isn't quite the file: always the whole of it, never "the same as you have")
      const page = await env.ASSETS.fetch(today ? new URL(`${BASE}/app`, url) : new Request(new URL(`${BASE}/app`, url), req));
      const headers = new Headers(page.headers);
      headers.set("cache-control", "no-cache");
      if (today) headers.delete("etag");
      const sent = pageFor(req, new Response(page.body, { status: page.status, headers }));
      return today ? withCard(sent, url.searchParams.get("c"), Date.now()) : sent;
    }
    const parts = path.split("/").filter(Boolean);
    // (one of the game's files; one that isn't there is never remembered as missing: site/worker/files.ts)
    if (parts[0] !== "api") return fileOf(env.ASSETS, req);
    // The guard at the door: before a room is woken, or a code tried.
    const net = doorOf(req);
    if (!(await mayPass(env.ASKS, net))) return tooFast();
    if (parts[1] === "rooms" && parts.length === 2 && req.method === "POST" && !(await mayPass(env.OPENS, net))) return tooFast();
    return sealed(await answer(req, env, parts));
  }
} satisfies ExportedHandler<Env>;

/** Everything under /hide/api. */
async function answer(req: Request, env: Env, parts: string[]): Promise<Response> {
  if (parts[1] === "rooms" && parts.length === 2 && req.method === "POST") {
    const opening = ((await smallBody(req)) ?? {}) as Opening & {
      test?: { roundMs?: unknown; duel?: unknown; stall?: unknown; lights?: unknown; overtimeMs?: unknown; readyMs?: unknown; first?: unknown };
    };
    // (a new room opens on 淘汰挑战赛; a test's room on 混战, unless it asks for something else)
    let play: unknown = "gauntlet";
    let test: TestSettings | undefined;
    if (env.ALLOW_TEST_SETTINGS === "1" && opening.test && typeof opening.test === "object") {
      play = opening.play ?? "classic";
      const roundMs = Number(opening.test.roundMs);
      const overtimeMs = Number(opening.test.overtimeMs);
      const readyMs = Number(opening.test.readyMs);
      const stall = opening.test.stall;
      test = {
        ...(roundMs >= 1_000 && roundMs <= 600_000 ? { roundMs } : {}),
        ...(overtimeMs >= 1_000 && overtimeMs <= 120_000 ? { overtimeMs } : {}),
        ...(readyMs > 0 && readyMs <= 10_000 ? { readyMs } : {}),
        ...(opening.test.duel === true ? { duel: true } : {}),
        ...(opening.test.lights === true ? { lights: true } : {}),
        ...(opening.test.first === true ? { first: true } : {}),
        ...(typeof stall === "number" && Number.isInteger(stall) && stall >= 0 && stall < 4 ? { stall } : {})
      };
    }
    for (const { code, room } of await freeRooms(env)) {
      if (await room.init(code, { host: opening.host, table: opening.table, penalty: opening.penalty, play }, test)) return json({ code });
    }
    return json({ error: "busy" }, 503);
  }

  if (parts[1] === "rooms" && parts[2] && /^\d{4}$/.test(parts[2])) {
    const stub = roomOf(env, parts[2]);
    if (parts.length === 3 && req.method === "GET") return json(await stub.info());
    if (parts[3] === "ws") {
      if (req.headers.get("Upgrade")?.toLowerCase() !== "websocket") return new Response("expected websocket", { status: 426 });
      return stub.fetch(req);
    }
  }
  return json({ error: "notFound" }, 404);
}

export class HideRoom extends DurableObject<Env> {
  private room: Room | null = null;
  private loop: ReturnType<typeof setInterval> | null = null;
  /** the round's last step on the beat, and the timer for a punch that begins or lands before the next one */
  private beatAt = 0;
  private between: ReturnType<typeof setTimeout> | null = null;
  private readonly pace = new Pace(BURST, PER_SECOND);
  /** the phones' keys to their seats: an id alone (everyone in the room is sent it) opens none */
  private readonly keys: SeatKeys;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    this.keys = new SeatKeys(ctx.storage);
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair(PING, PONG));
    ctx.blockConcurrencyWhile(async () => {
      const saved = await ctx.storage.get<RoomState>(ROOM_KEY);
      if (!saved) return;
      this.room = new Room(saved);
      // woken from hibernation, or restarted: count who is actually connected
      this.room.presenceFromSockets(this.connectedIds(), Date.now());
      if (this.room.playing) this.startLoop();
    });
  }

  private connectedIds(): string[] {
    return this.ctx
      .getWebSockets()
      .map((socket) => (socket.deserializeAttachment() as Attachment | null)?.id)
      .filter((id): id is string => typeof id === "string");
  }

  /** Claim this code for a new room. False if a live room already has it. */
  async init(code: string, opening: Opening, test?: TestSettings): Promise<boolean> {
    if (this.room && !this.room.expired(Date.now())) return false;
    this.stopLoop();
    this.room = Room.create(code, Date.now(), Math.floor(randomUnit() * 0x7fffffff), opening, test);
    await this.keys.forget();
    await this.commit();
    return true;
  }

  /** whether there's a room here to come to */
  async here(): Promise<boolean> {
    return !!this.room && !this.room.expired(Date.now());
  }

  async info() {
    return this.room?.info(Date.now()) ?? { exists: false };
  }

  async fetch(req: Request): Promise<Response> {
    const url = new URL(req.url);
    const id = url.searchParams.get("cid") ?? "";
    const role: Role = url.searchParams.get("role") === "screen" ? "screen" : "player";
    const lang: Lang = url.searchParams.get("lang") === "en" ? "en" : "zh";
    const name = url.searchParams.get("name") ?? "";
    const key = url.searchParams.get("key");
    const opens = await this.keys.opens(id, key);
    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);
    this.ctx.acceptWebSocket(server);
    const joined = !this.room ? "noRoom" : opens ? this.room.join(id, name, lang, role, Date.now()) : "identity";
    if (joined !== "ok") {
      server.send(JSON.stringify({ t: "fatal", key: joined }));
      server.close(4004, "room unavailable");
      return new Response(null, { status: 101, webSocket: client });
    }
    server.serializeAttachment({ id, role } satisfies Attachment);
    await this.keys.keep(id, key, (seat) => !!this.room?.has(seat));
    await this.commit();
    return new Response(null, { status: 101, webSocket: client });
  }

  async webSocketMessage(socket: WebSocket, data: string | ArrayBuffer): Promise<void> {
    const how = this.pace.next(socket);
    if (how === "cut") return cutOff(socket);
    const attachment = socket.deserializeAttachment() as Attachment | null;
    if (how === "skip" || !this.room || !attachment || typeof data !== "string" || data.length > 2_048) return;
    let message: ClientMsg;
    try {
      message = JSON.parse(data) as ClientMsg;
    } catch {
      return;
    }
    if (!message || typeof message !== "object" || typeof message.t !== "string") return;
    if (message.t === "ping") {
      socket.send(PONG);
      return;
    }
    const wasPlaying = this.room.playing;
    this.room.handle(attachment.id, message, Date.now());
    // a held stick: the next frame carries it (and a phone's word on its line is only for the room)
    if (message.t === "move" || message.t === "line") return;
    // the lobby's warm-up: said on to the big screen (or back to the two phones), nothing else changes
    if (message.t === "warm" || message.t === "warmPunch" || message.t === "bonk") {
      this.sayOn();
      return;
    }
    if (this.room.playing && !wasPlaying) this.startLoop();
    // a punch is seen to begin at once, and to land when it's due
    if (this.room.takeNews()) {
      this.broadcast();
      this.plan();
    }
    await this.commit();
  }

  async webSocketClose(socket: WebSocket, code: number): Promise<void> {
    this.drop(socket);
    try {
      socket.close(code === 1005 || code === 1006 ? 1000 : code, "bye");
    } catch {
      // already closed
    }
    await this.commit();
  }

  async webSocketError(socket: WebSocket): Promise<void> {
    this.drop(socket);
    await this.commit();
  }

  async alarm(): Promise<void> {
    const room = this.room;
    if (!room) return;
    const now = Date.now();
    if (room.expired(now)) {
      this.stopLoop();
      this.room = null;
      await this.ctx.storage.deleteAll();
      return;
    }
    room.claimHost(now);
    // a gauntlet's next stage, by itself; and the round goes on: restart the frames if this object was
    // restarted in the middle of it
    room.goOn(now);
    if (room.playing && !this.loop) this.startLoop();
    await this.commit();
    await this.arm();
  }

  private drop(socket: WebSocket): void {
    const attachment = socket.deserializeAttachment() as Attachment | null;
    if (this.room && attachment) {
      const stillConnected = this.ctx.getWebSockets().some((other) => other !== socket && (other.deserializeAttachment() as Attachment | null)?.id === attachment.id);
      this.room.presence(attachment.id, stillConnected, Date.now());
    }
    socket.serializeAttachment(null);
  }

  private startLoop(): void {
    if (this.loop) return;
    this.loop = setInterval(() => void this.tick(), SIMULATION_STEP_MS);
  }

  private stopLoop(): void {
    if (this.loop) clearInterval(this.loop);
    if (this.between !== null) clearTimeout(this.between);
    this.loop = this.between = null;
  }

  /** The beat: a step of the round, 20 times a second. */
  private async tick(): Promise<void> {
    if (!this.room?.playing) {
      this.stopLoop();
      return;
    }
    this.beatAt = Date.now();
    await this.step(this.beatAt, true);
  }

  /** One frame of the round: move the crowd, show everyone. */
  private async step(now: number, beat = false): Promise<void> {
    const room = this.room;
    if (!room?.playing) return;
    room.advance(now, beat);
    this.broadcast();
    if (room.playing) this.plan();
    else {
      this.stopLoop();
      this.note(room);
    }
    if (room.takeDirty()) await this.store();
  }

  /**
   * A punch that begins or lands before the round's next step gets a step and a frame of its own, right then:
   * waiting for the beat cost it up to 50 ms, 25 on average. (The beat itself goes on, on its own timer.)
   */
  private plan(): void {
    if (this.between !== null) clearTimeout(this.between);
    this.between = null;
    const at = this.room?.nextPunch() ?? null;
    if (at === null || !this.loop || at >= this.beatAt + SIMULATION_STEP_MS) return;
    this.between = setTimeout(() => {
      this.between = null;
      void this.step(Math.max(at, Date.now()));
    }, Math.max(0, at - Date.now()));
  }

  /** How the phones' lines were in the round just over, for the Worker's log: numbers only, never whose or which room. */
  private note(room: Room): void {
    const lines = room.roundLines();
    if (lines.length) console.log(JSON.stringify({ round: "lines", phones: lines.length, lines }));
  }

  /** What the room says on to some of its screens at once (Room.takeRelays). */
  private sayOn(): void {
    const relays = this.room?.takeRelays() ?? [];
    if (!relays.length) return;
    const sockets = this.ctx.getWebSockets().map((socket) => ({ socket, id: (socket.deserializeAttachment() as Attachment | null)?.id }));
    for (const { to, message } of relays) {
      const text = JSON.stringify(message);
      for (const { socket, id } of sockets) {
        if (!id || !to.includes(id)) continue;
        try {
          socket.send(text);
        } catch {
          // a closing socket is tidied up by its close handler
        }
      }
    }
  }

  private broadcast(): void {
    const room = this.room;
    if (!room) return;
    // (a frame says when its bodies were there: what's said between two steps, someone coming in say, shows
    // them as the last step left them, and used to put everyone back by as much)
    const now = room.playing ? Math.min(Date.now(), room.st.game?.lastTickAt ?? Infinity) : Date.now();
    for (const socket of this.ctx.getWebSockets()) {
      const attachment = socket.deserializeAttachment() as Attachment | null;
      if (!attachment) continue;
      try {
        socket.send(JSON.stringify({ t: "view", view: room.view(attachment.id, attachment.role, now) }));
      } catch {
        // a closing socket is tidied up by its close handler
      }
    }
  }

  private async store(): Promise<void> {
    if (!this.room) return;
    await this.put(this.room);
    await this.arm();
  }

  /** (in a round the frames don't wait for the disk to say it has it: a round is no bank account) */
  private async put(room: Room): Promise<void> {
    await this.ctx.storage.put(ROOM_KEY, room.st, { allowUnconfirmed: room.playing });
  }

  /** The next wake-up: a watchdog while a round is on, a host to hand over, or the room's expiry. */
  private async arm(): Promise<void> {
    const room = this.room;
    if (!room) return;
    const now = Date.now();
    const check = room.nextCheck(now);
    let at = room.playing ? now + WATCHDOG_MS : now + 3 * 60 * 60_000 + 1_000;
    if (check !== null) at = Math.min(at, check + 50);
    const current = await this.ctx.storage.getAlarm();
    // (setting an alarm is a write: only when it moves)
    if (current === null || Math.abs(current - at) > 1_000 && (at < current || !room.playing)) await this.ctx.storage.setAlarm(at, { allowUnconfirmed: room.playing });
  }

  /**
   * Store what changed, tell everyone, and set the next wake-up. (In a round the next frame tells them, within
   * 50 ms: each is the whole picture. One sent between two steps shows everyone where the last step left
   * them: the watchdog's, every five seconds, put the whole crowd back by up to a step.)
   */
  private async commit(): Promise<void> {
    const room = this.room;
    if (!room) return;
    const told = room.playing && !!this.loop;
    const changed = room.takeDirty();
    if (changed) await this.put(room);
    if (!told) this.broadcast();
    if (changed || !told) await this.arm();
  }
}
