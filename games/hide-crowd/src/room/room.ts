// One game room: who's in it, the lobby (arena votes, the penalty switch), the round that's on, its
// result and penalty, and what each phone or big screen is shown. No networking and no clock of its
// own (every call says what time it is), so the tests drive it directly; the Durable Object in
// src/server/worker.ts runs it.
import {
  ARENA,
  ARENAS,
  BITE_MS,
  GLANCE_MS,
  MATCH_PLACES,
  THIN_MS,
  MAX_PLAYERS,
  MIN_PLAYERS,
  SCORE_TO_WIN,
  INPUT_STALE_MS,
  READY_MS,
  STALLS,
  advanceMatch,
  characterForOwner,
  characterMaxSpeed,
  createMatch,
  driftAt,
  knockoutCut,
  knockoutPath,
  LIGHT_SWITCHES,
  momentAt,
  normalizeVector,
  pullSwitch,
  pulledDark,
  switchNear,
  switchReady,
  SWITCH_RESET_MS,
  rideBike,
  roundAwards,
  stageRanking,
  roundPenalty,
  sweepSpot,
  startBlend,
  startDistract,
  startPunch,
  type ArenaId,
  type AwardKey,
  type Character,
  type MatchState,
  type RoundPenalty,
  type Vector
} from "../engine";
import type { AvatarView, ClientMsg, EventView, Lang, Role, RoomInfo, RoomView, ServerMsg, TallyView } from "./protocol";

const ROOM_TTL_MS = 3 * 60 * 60_000;
/** a room nobody ever came into is let go sooner */
const EMPTY_TTL_MS = 30 * 60_000;
/** How long a room opened from a changle.ca table keeps the host role for the table's host. */
export const HOST_HOLD = 90_000;
/** How long a host who drops off (a reload, a tunnel) stays the host. */
export const HOST_GRACE = 30_000;
const MAX_SCREENS = 6;
const TABLE_RE = /^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{4}$/;
const ID_RE = /^[A-Za-z0-9-]{8,64}$/;
/**
 * A screen follows what happened by the events' numbers, each higher than the last it saw. A round's
 * start at one again, so a frame numbers them through the whole room: this many apart, round by round
 * (Steve, 2026-12-04: a second round with no calls, no notices and no sounds, until its numbers had
 * passed the first round's).
 */
export const EVENTS_A_ROUND = 100_000;
const WARM_EVERY_MS = 25;
const r2 = (value: number) => Math.round(value * 100) / 100;
const r1 = (value: number) => Math.round(value * 10) / 10;

/** Who opened the room from a changle.ca table, which table, and its own penalty. Anything that doesn't look right is ignored. */
export interface Opening {
  host?: unknown;
  table?: unknown;
  penalty?: unknown;
}

/**
 * For the browser tests only (the Worker accepts it with ALLOW_TEST_SETTINGS=1, never set on
 * changle.ca): a short round, the first two players starting face to face, the first player
 * starting at one of the side quest's spots (0 to 3: a night market stall, a view, a door, a lantern)
 * with nobody else near it, or by the transit hall's left light switch; a shorter overtime.
 */
export interface TestSettings {
  roundMs?: number;
  duel?: boolean;
  stall?: number;
  lights?: boolean;
  overtimeMs?: number;
  /** the time to get ready before a round (engine READY_MS): none in a test's room unless it says so */
  readyMs?: number;
}

export interface Member {
  id: string;
  name: string;
  role: Role;
  lang: Lang;
  online: boolean;
  joinedAt: number;
  lastSeen: number;
  /** a big screen: its sound can be heard (it says so once it has been clicked, `ears`) */
  heard?: boolean;
  /** a big screen: it has a warm-up for the lobby (it says so, `stage`) */
  stage?: boolean;
  /** a player: their colour, which 团子 they are (0 to 7): given as they come in, theirs until they're gone */
  seat?: number;
}

export interface RoundResult {
  round: number;
  winnerId: string | null;
  penalty: RoundPenalty | null;
  /** the round's nicknames (missing in a room saved before they existed) */
  awards?: { owner: string; award: AwardKey }[];
  /** who spotted whom (engine MatchState.spottedBy; missing in a room saved before it existed) */
  spottedBy?: Record<string, Record<string, number>>;
  /** it went to overtime (a knockout's dead tie at the cut) */
  overtime?: boolean;
  /** a knockout's stage: its tricksters (捣蛋鬼) and the punches each drew, most first */
  tricksters?: { owner: string; fooled: number }[];
}

/** A player's match so far, added up over its rounds, for the match's titles. */
export interface MatchStats {
  score: number;
  feasts: number;
  tagged: number;
  fouls: number;
  swings: number;
  snacks: number;
  /** the best row of tags in any of its rounds */
  best: number;
  /** a knockout: punches drawn as a trickster (捣蛋鬼), after going out */
  fooled?: number;
  /** a knockout: only ever played it as a trickster (came during it): no player's titles for them */
  tricksterOnly?: boolean;
}

/** A match under way: its places in order, how many have been played, everyone's points and stats so far. */
export interface MatchProgress {
  places: ArenaId[];
  played: number;
  totals: Record<string, number>;
  stats: Record<string, MatchStats>;
}

/**
 * A knockout under way (settings.match, with 4 or more players: Steve, 2026-11-26): each stage is a
 * whole round, its best players (`stageRanking`) go through (`knockoutCut`), the rest are out, until
 * one is left.
 */
export interface Knockout {
  /** a place per stage, in order */
  places: ArenaId[];
  /** stages played */
  played: number;
  /** how many began each stage played or under way (8, 5, 3) */
  sizes: number[];
  /** who's still in: the next stage's players */
  alive: string[];
  /** who's out, and in which stage (1 is the first) */
  out: Record<string, number>;
  /** the stage just played: its players best first, and how many of them went through */
  last: { order: string[]; through: number } | null;
  /** the last one in, once the final is played (or nobody, if the room emptied) */
  champion: string | null;
  done: boolean;
  /** everyone's doings over the knockout, for its titles */
  stats: Record<string, MatchStats>;
}

/** A knockout starts with this many players or more; fewer play a match of places. */
export const KNOCKOUT_FROM = 4;

/** A player's round added to their match or knockout so far (a trickster's: the punches they drew). */
function addUp(stats: Record<string, MatchStats>, game: MatchState): void {
  for (const player of game.characters) {
    if (player.kind === "npc" || !player.ownerId) continue;
    const id = player.ownerId;
    const so = stats[id] ?? { score: 0, feasts: 0, tagged: 0, fouls: 0, swings: 0, snacks: 0, best: 0 };
    if (player.kind === "trickster") {
      stats[id] = { ...so, fooled: (so.fooled ?? 0) + (player.fooled ?? 0), ...(!stats[id] || stats[id].tricksterOnly ? { tricksterOnly: true } : {}) };
      continue;
    }
    stats[id] = {
      ...(so.fooled ? { fooled: so.fooled } : {}),
      score: so.score + player.score,
      feasts: so.feasts + (player.feasts ?? 0),
      tagged: so.tagged + player.tagged,
      fouls: so.fouls + player.fouls,
      swings: so.swings + (player.swings ?? 0),
      snacks: so.snacks + (player.snacks ?? 0),
      best: Math.max(so.best, game.runs?.[id]?.best ?? 0)
    };
  }
}

/** The match's titles: the round's titles, worked out over everything its players did in it. */
export function matchAwards(stats: Record<string, MatchStats>): { owner: string; award: AwardKey }[] {
  // (one who only ever played as a trickster can have the trickster's title, and no player's)
  const characters = Object.entries(stats).map(
    ([owner, item]) =>
      ({ kind: item.tricksterOnly ? "trickster" : "player", ownerId: owner, score: item.score, feasts: item.feasts, tagged: item.tagged, fouls: item.fouls, swings: item.swings, snacks: item.snacks, fooled: item.fooled ?? 0 }) as unknown as Character
  );
  const runs = Object.fromEntries(Object.entries(stats).map(([owner, item]) => [owner, { streak: 0, best: item.best }]));
  return roundAwards({ characters, runs });
}

export interface RoomState {
  code: string;
  createdAt: number;
  lastActivityAt: number;
  hostId: string | null;
  /** until when a host chosen at the start keeps the role before they arrive */
  hostHold?: number;
  table: string | null;
  members: Member[];
  game: MatchState | null;
  inputs: Record<string, Vector>;
  inputUpdatedAt: Record<string, number>;
  arenaVotes: Record<string, ArenaId>;
  seed: number;
  settings: { penalties: boolean; custom: string; match?: boolean };
  /** the match under way (settings.match, 2 or 3 players), or null */
  match?: MatchProgress | null;
  /** the knockout under way or just won (settings.match, 4 or more players), or null */
  knockout?: Knockout | null;
  round: number;
  result: RoundResult | null;
  ended: boolean;
  test?: TestSettings;
}

export type JoinResult = "ok" | "full" | "identity" | "noRoom";

/** Something said on to some of the room at once, without a new view of it: to these members. */
export interface Relay {
  to: string[];
  message: ServerMsg;
}

export function cleanName(value: unknown, fallback: string): string {
  const text = typeof value === "string" ? value.replace(/[<>\u0000-\u001f\u007f]/g, "").replace(/\s+/g, " ").trim().slice(0, 16) : "";
  return text || fallback;
}

export class Room {
  /** something that must be stored changed (not a frame of movement) */
  private dirty = false;
  /** said on since the last `takeRelays` */
  private relays: Relay[] = [];
  /** the warm-up: when each phone's stick was last said on */
  private readonly warmAt = new Map<string, number>();

  constructor(readonly st: RoomState) {
    this.st.arenaVotes ??= {};
    this.st.inputUpdatedAt ??= {};
    this.st.settings ??= { penalties: true, custom: "" };
    // (a whole match unless the host turns it off; a room saved before matches existed gets one too)
    this.st.settings.match ??= true;
    this.st.match ??= null;
    this.st.knockout ??= null;
    this.st.round ??= 0;
    this.st.result ??= null;
    this.st.ended ??= false;
    this.st.table ??= null;
    // (a room saved before players had colours)
    for (const member of this.st.members) if (member.role === "player" && member.seat === undefined) member.seat = this.freeSeat();
  }

  static create(code: string, now: number, seed = Math.floor(Math.random() * 0x7fffffff), opening: Opening = {}, test?: TestSettings): Room {
    const host = typeof opening.host === "string" && ID_RE.test(opening.host) ? opening.host : null;
    const table = typeof opening.table === "string" && TABLE_RE.test(opening.table) ? opening.table : null;
    const custom = typeof opening.penalty === "string" ? opening.penalty.replace(/[<>\u0000-\u001f\u007f]/g, "").trim().slice(0, 60) : "";
    const room = new Room({
      code,
      createdAt: now,
      lastActivityAt: now,
      hostId: host,
      ...(host ? { hostHold: now + HOST_HOLD } : {}),
      table,
      members: [],
      game: null,
      inputs: {},
      inputUpdatedAt: {},
      arenaVotes: {},
      seed,
      settings: { penalties: true, custom, match: true },
      match: null,
      round: 0,
      result: null,
      ended: false,
      ...(test ? { test } : {})
    });
    room.dirty = true;
    return room;
  }

  /** Whether something worth storing changed since the last call. */
  takeDirty(): boolean {
    const dirty = this.dirty;
    this.dirty = false;
    return dirty;
  }

  /** The lobby's warm-up: a stick, a punch, a knock-out, to say on to whom it concerns (nothing to store, no view to send). */
  takeRelays(): Relay[] {
    const relays = this.relays;
    this.relays = [];
    return relays;
  }

  /** The big screens with a warm-up up, while everyone's in the lobby. */
  private stages(): string[] {
    if (this.st.game || this.st.ended) return [];
    return this.st.members.filter((member) => member.role === "screen" && member.online && member.stage).map((member) => member.id);
  }

  get playing(): boolean {
    return this.st.game?.phase === "playing";
  }

  info(now = Date.now()): RoomInfo {
    if (this.expired(now)) return { exists: false };
    const players = this.st.members.filter((member) => member.role === "player").length;
    // (for the table: "over" means the host took everyone back; between rounds is the lobby)
    const phase = this.st.ended ? "over" : this.playing ? "playing" : "lobby";
    return { exists: true, phase, players, full: players >= MAX_PLAYERS };
  }

  /** whether that id still has a place here (its key is kept as long as it does) */
  has(id: string): boolean {
    return !!this.member(id);
  }

  private member(id: string | null | undefined): Member | undefined {
    return id ? this.st.members.find((member) => member.id === id) : undefined;
  }

  /** The next colour nobody has, from `from` on (`but`: a player whose own doesn't count: with none free they keep it). */
  private freeSeat(from = 0, but?: Member): number {
    const taken = new Set(this.st.members.filter((member) => member.role === "player" && member !== but).map((member) => member.seat));
    for (let step = 0; step < MAX_PLAYERS; step++) if (!taken.has((from + step) % MAX_PLAYERS)) return (from + step) % MAX_PLAYERS;
    return from % MAX_PLAYERS;
  }

  private seatOf(id: string | null | undefined): number | undefined {
    return this.member(id)?.seat;
  }

  private inRound(id: string): boolean {
    return !!this.st.game && !!characterForOwner(this.st.game, id);
  }

  join(id: string, name: string, lang: Lang, role: Role, now: number): JoinResult {
    if (this.expired(now)) return "noRoom";
    if (!ID_RE.test(id)) return "identity";
    const existing = this.member(id);
    if (existing && existing.role !== role) return "identity";
    if (!existing) {
      const same = this.st.members.filter((member) => member.role === role);
      if (role === "screen" && same.length >= MAX_SCREENS) {
        const gone = same.find((member) => !member.online);
        if (!gone) return "full";
        this.st.members = this.st.members.filter((member) => member !== gone);
      }
      if (role === "player" && same.length >= MAX_PLAYERS) {
        // a seat left by someone who went away (and isn't in the round on now) is free again
        const gone = same.filter((member) => !member.online && !this.inRound(member.id)).sort((a, b) => a.lastSeen - b.lastSeen)[0];
        if (!gone) return "full";
        this.st.members = this.st.members.filter((member) => member !== gone);
        delete this.st.arenaVotes[gone.id];
      }
    }
    const fallback = lang === "zh" ? "玩家" : "Player";
    const safeName = role === "screen" ? "TV" : cleanName(name, fallback);
    if (existing) {
      existing.name = safeName;
      existing.lang = lang;
      existing.online = true;
      existing.lastSeen = now;
      // (a big screen back after a reload starts silent again, with no warm-up, until it says otherwise)
      delete existing.heard;
      delete existing.stage;
    } else {
      this.st.members.push({ id, name: safeName, role, lang, online: true, joinedAt: now, lastSeen: now, ...(role === "player" ? { seat: this.freeSeat() } : {}) });
    }
    this.st.lastActivityAt = now;
    this.claimHost(now);
    this.dirty = true;
    return "ok";
  }

  presence(id: string, online: boolean, now: number): void {
    const member = this.member(id);
    if (!member) return;
    if (member.online === online) return;
    member.online = online;
    member.lastSeen = now;
    if (!online) {
      delete this.st.inputs[id];
      delete this.st.inputUpdatedAt[id];
    }
    this.st.lastActivityAt = now;
    this.claimHost(now);
    this.dirty = true;
  }

  /** After a restart: who is actually connected. */
  presenceFromSockets(connectedIds: string[], now: number): void {
    const connected = new Set(connectedIds);
    for (const member of this.st.members) {
      const online = connected.has(member.id);
      if (member.online && !online) member.lastSeen = now;
      member.online = online;
      if (!online) {
        delete this.st.inputs[member.id];
        delete this.st.inputUpdatedAt[member.id];
      }
    }
    this.claimHost(now);
  }

  /**
   * The host is the table's host when the room came from a table (they have HOST_HOLD to arrive),
   * else the first player in. A host who has been gone HOST_GRACE hands over to the player who has
   * been here longest.
   */
  claimHost(now: number): void {
    const host = this.member(this.st.hostId);
    if (this.st.hostId && !host && now < (this.st.hostHold ?? 0)) return;
    if (host && host.role === "player" && (host.online || now - host.lastSeen < HOST_GRACE)) return;
    const next = this.st.members.filter((member) => member.role === "player" && member.online).sort((a, b) => a.joinedAt - b.joinedAt)[0];
    if (next && next.id !== this.st.hostId) {
      this.st.hostId = next.id;
      this.dirty = true;
    }
  }

  /** The next moment the room must look at itself with nobody saying anything (a host to hand over). */
  nextCheck(now: number): number | null {
    const host = this.member(this.st.hostId);
    if (this.st.hostId && !host && this.st.hostHold && now < this.st.hostHold) return this.st.hostHold;
    if (host && !host.online && now - host.lastSeen < HOST_GRACE) return host.lastSeen + HOST_GRACE;
    return null;
  }

  handle(id: string, message: ClientMsg, now: number): void {
    const member = this.st.members.find((item) => item.id === id && item.online);
    if (!member || !message || typeof message !== "object") return;
    this.st.lastActivityAt = now;
    member.lastSeen = now;
    if (message.t === "ping") return;
    if (message.t === "leave") {
      if (member.role === "player" && !this.inRound(id)) {
        this.st.members = this.st.members.filter((item) => item !== member);
        delete this.st.arenaVotes[id];
        this.claimHost(now);
        this.dirty = true;
      } else this.presence(id, false, now);
      return;
    }
    if (message.t === "ears") {
      // a big screen's sound came on, or went off: the phones are told, and speak for a silent one
      const heard = member.role === "screen" && message.on === true;
      if (!!member.heard !== heard) {
        member.heard = heard;
        this.dirty = true;
      }
      return;
    }
    if (message.t === "stage") {
      const stage = member.role === "screen" && message.on === true;
      if (!!member.stage !== stage) {
        member.stage = stage;
        this.dirty = true;
      }
      return;
    }
    if (message.t === "bonk") {
      // (a big screen says who knocked whom out in its warm-up: only those two phones hear of it. With two
      // screens up each walks a crowd of its own: the first one's word counts)
      if (this.stages()[0] !== id) return;
      const of = (seat: unknown) => this.st.members.find((item) => item.role === "player" && item.online && item.seat === seat);
      const by = of(message.by);
      const who = of(message.who);
      if (!by || !who || by === who) return;
      this.relays.push({ to: [by.id], message: { t: "bonk", down: false, name: who.name, seat: who.seat ?? 0 } });
      this.relays.push({ to: [who.id], message: { t: "bonk", down: true, name: by.name, seat: by.seat ?? 0 } });
      return;
    }
    if (member.role !== "player") return;
    const host = id === this.st.hostId;
    switch (message.t) {
      case "warm":
      case "warmPunch": {
        const to = this.stages();
        if (!to.length || member.seat === undefined) return;
        if (message.t === "warmPunch") {
          this.relays.push({ to, message: { t: "warmPunch", seat: member.seat } });
          return;
        }
        if (typeof message.x === "object" || typeof message.y === "object") return;
        const stick = normalizeVector({ x: Number(message.x), y: Number(message.y) });
        // (a held stick is said on 40 times a second at the most; letting go of it always is)
        if ((stick.x || stick.y) && now - (this.warmAt.get(id) ?? 0) < WARM_EVERY_MS) return;
        this.warmAt.set(id, now);
        this.relays.push({ to, message: { t: "warm", seat: member.seat, x: r2(stick.x), y: r2(stick.y) } });
        return;
      }
      case "move": {
        if (!this.playing || !this.inRound(id)) return;
        if (typeof message.x === "object" || typeof message.y === "object") return;
        this.st.inputs[id] = normalizeVector({ x: Number(message.x), y: Number(message.y) });
        this.st.inputUpdatedAt[id] = now;
        return;
      }
      case "punch":
      case "blend":
      case "distract":
      case "lights": {
        if (!this.playing || !this.inRound(id)) return;
        this.advance(now);
        if (!this.st.game || this.st.game.phase !== "playing") return;
        const start = message.t === "punch" ? startPunch : message.t === "blend" ? startBlend : message.t === "lights" ? pullSwitch : startDistract;
        this.st.game = start(this.st.game, id, now);
        return;
      }
      case "vote": {
        if (this.playing || !ARENAS.includes(message.arena)) return;
        this.st.arenaVotes[id] = message.arena;
        this.dirty = true;
        return;
      }
      case "seat": {
        if (this.playing) return;
        member.seat = this.freeSeat((member.seat ?? 0) + 1, member);
        this.dirty = true;
        return;
      }
      case "penalties": {
        if (!host) return;
        this.st.settings.penalties = message.on === true;
        this.dirty = true;
        return;
      }
      case "match": {
        if (!host || this.playing) return;
        this.st.settings.match = message.on === true;
        // (turning it off, or on again, starts over: the next round is a fresh start)
        this.st.match = null;
        this.st.knockout = null;
        this.dirty = true;
        return;
      }
      case "start": {
        if (!host || this.playing || this.st.ended) return;
        this.startRound(now);
        return;
      }
      case "lobby": {
        if (!host || this.playing) return;
        this.st.game = null;
        this.st.result = null;
        // (back to the lobby: a match or a knockout under way is over)
        this.st.match = null;
        this.st.knockout = null;
        this.st.inputs = {};
        this.st.inputUpdatedAt = {};
        this.dirty = true;
        return;
      }
      case "end": {
        if (!host) return;
        this.st.ended = true;
        if (this.st.game?.phase === "playing") this.st.game = null;
        this.dirty = true;
        return;
      }
    }
  }

  private startRound(now: number): void {
    const online = this.st.members
      .filter((item) => item.role === "player" && item.online)
      .sort((a, b) => a.joinedAt - b.joinedAt)
      .slice(0, MAX_PLAYERS);
    // a knockout under way: its next stage is for whoever's still in and still here (one who left is out)
    let knockout = this.st.settings.match && this.st.knockout && !this.st.knockout.done ? this.st.knockout : null;
    let players = online;
    if (knockout) {
      const here = new Set(online.map((player) => player.id));
      for (const owner of knockout.alive) if (!here.has(owner)) knockout.out[owner] = knockout.played + 1;
      knockout.alive = knockout.alive.filter((owner) => here.has(owner));
      if (knockout.alive.length < MIN_PLAYERS) {
        // (everyone else left: the last one in wins it)
        knockout.champion = knockout.alive[0] ?? null;
        knockout.done = true;
        this.dirty = true;
        return;
      }
      const alive = new Set(knockout.alive);
      players = online.filter((player) => alive.has(player.id));
    }
    if (players.length < MIN_PLAYERS) return;
    this.st.seed = (this.st.seed * 48271 + now) % 0x7fffffff;
    this.st.inputs = {};
    this.st.inputUpdatedAt = {};
    const totals: Record<ArenaId, number> = { plaza: 0, metro: 0, gallery: 0, market: 0 };
    for (const player of players) {
      const vote = this.st.arenaVotes[player.id];
      if (vote && ARENAS.includes(vote)) totals[vote]++;
    }
    const highest = Math.max(...Object.values(totals));
    const leaders = ARENAS.filter((arena) => totals[arena] === highest);
    // nobody voted: each round goes to the next arena, so a table sees all four
    const voted = highest === 0 ? ARENAS[this.st.round % ARENAS.length] : leaders[this.st.seed % leaders.length];
    // a match or a knockout: its next place; a new one starts where the lobby picked, then goes where it
    // hasn't been. 4 or more players play a knockout, 2 or 3 a match of places
    const going = this.st.match && this.st.match.played < this.st.match.places.length ? this.st.match : null;
    let arena = voted;
    if (!this.st.settings.match) {
      this.st.match = null;
      this.st.knockout = null;
    } else if (knockout) {
      arena = knockout.places[knockout.played] ?? ARENAS[(this.st.round + knockout.played) % ARENAS.length];
      knockout.sizes = [...knockout.sizes.slice(0, knockout.played), players.length];
    } else if (going) arena = going.places[going.played];
    else {
      const rest = ARENAS.filter((place) => place !== voted);
      let pick = this.st.seed;
      for (let index = rest.length - 1; index > 0; index--) {
        pick = (pick * 48271) % 0x7fffffff;
        const other = pick % (index + 1);
        [rest[index], rest[other]] = [rest[other], rest[index]];
      }
      if (players.length >= KNOCKOUT_FROM) {
        const stages = knockoutPath(players.length).length - 1;
        knockout = { places: [voted, ...rest].slice(0, stages), played: 0, sizes: [players.length], alive: players.map((player) => player.id), out: {}, last: null, champion: null, done: false, stats: {} };
        this.st.knockout = knockout;
        this.st.match = null;
      } else {
        this.st.match = { places: [voted, ...rest].slice(0, MATCH_PLACES), played: 0, totals: {}, stats: {} };
        this.st.knockout = null;
      }
    }
    // (a knockout's stage runs its whole time, the best few go through, whatever their points; it
    // knows its cut: a dead tie across it when time's up plays overtime)
    // (and everyone here who isn't in it, out or come too late, plays it as a trickster: Steve, 2026-12-02)
    const tricksters = knockout ? online.filter((member) => !players.includes(member)) : [];
    this.st.game = createMatch(players.map((player) => ({ id: player.id, name: player.name })), now, this.st.seed, arena, {
      scoreToWin: knockout ? null : SCORE_TO_WIN,
      readyMs: this.st.test ? this.st.test.readyMs ?? 0 : READY_MS,
      ...(knockout ? { cut: knockoutCut(players.length) } : {}),
      ...(tricksters.length ? { tricksters: tricksters.map((member) => ({ id: member.id, name: member.name })) } : {}),
      ...(this.st.test?.overtimeMs ? { overtimeMs: this.st.test.overtimeMs } : {})
    });
    const test = this.st.test;
    if (test?.roundMs) this.st.game.endsAt = this.st.game.startedAt + test.roundMs;
    if (test?.duel) {
      const [one, two] = players.map((player) => characterForOwner(this.st.game!, player.id)!);
      Object.assign(one, { x: 40, y: 29, facing: 0 });
      Object.assign(two, { x: 45, y: 29, facing: Math.PI });
      for (const other of this.st.game.characters) if (other !== one && other !== two && Math.hypot(other.x - 42, other.y - 29) < 12) other.y = other.y < 29 ? 8 : 50;
    }
    if (test?.lights && arena === "metro") {
      const puller = characterForOwner(this.st.game, players[0].id)!;
      Object.assign(puller, { x: ARENA.marginX, y: LIGHT_SWITCHES[0].y, velocity: { x: 0, y: 0 } });
    }
    if (test?.stall !== undefined) {
      const taster = characterForOwner(this.st.game, players[0].id)!;
      Object.assign(taster, { x: STALLS[test.stall], y: ARENA.marginY + 2, velocity: { x: 0, y: 0 }, facing: -Math.PI / 2 });
      for (const other of this.st.game.characters) if (other !== taster && Math.abs(other.x - taster.x) < 14) other.y = Math.max(other.y, 40);
      // (and the other players start well clear of every stall: one standing still at one would taste it)
      for (const player of players.slice(1)) {
        const body = characterForOwner(this.st.game, player.id);
        if (body) body.y = Math.max(body.y, 40);
      }
    }
    this.st.round++;
    this.st.result = null;
    this.dirty = true;
  }

  /** Move the round on to `now`. A tag, or the end of the round, is worth storing. */
  advance(now: number): void {
    const game = this.st.game;
    if (!game || game.phase !== "playing") return;
    for (const [id, updatedAt] of Object.entries(this.st.inputUpdatedAt)) {
      if (now - updatedAt > INPUT_STALE_MS) {
        delete this.st.inputs[id];
        delete this.st.inputUpdatedAt[id];
      }
    }
    const before = game.nextEventId;
    const next = advanceMatch(game, now, this.st.inputs);
    this.st.game = next;
    if (next.events.some((event) => event.id >= before && (event.t === "tag" || event.t === "over" || event.t === "hide"))) this.dirty = true;
    if (next.phase === "over") {
      this.st.inputs = {};
      this.st.inputUpdatedAt = {};
      this.st.result = {
        round: this.st.round,
        winnerId: next.winnerId,
        penalty: this.st.settings.penalties ? roundPenalty(next) : null,
        awards: roundAwards(next),
        spottedBy: next.spottedBy ?? {},
        ...(next.overtimeAt !== undefined ? { overtime: true } : {}),
        ...(next.characters.some((body) => body.kind === "trickster")
          ? {
              tricksters: next.characters
                .filter((body) => body.kind === "trickster" && body.ownerId)
                .map((body) => ({ owner: body.ownerId!, fooled: body.fooled ?? 0 }))
                .sort((a, b) => b.fooled - a.fooled)
            }
          : {})
      };
      // a match: the round's points and doings add up
      const match = this.st.match;
      if (match) {
        for (const player of next.characters) {
          if (player.kind !== "player" || !player.ownerId) continue;
          match.totals[player.ownerId] = (match.totals[player.ownerId] ?? 0) + player.score;
        }
        addUp(match.stats, next);
        match.played++;
      }
      // a knockout: the stage's best go through, the rest are out; the final leaves one
      const knockout = this.st.knockout;
      if (knockout && !knockout.done) {
        const order = stageRanking(next);
        const through = knockoutCut(order.length);
        const stage = knockout.played + 1;
        knockout.alive = order.slice(0, through);
        for (const owner of order.slice(through)) knockout.out[owner] = stage;
        knockout.last = { order, through };
        knockout.played = stage;
        addUp(knockout.stats, next);
        if (through <= 1) {
          knockout.champion = order[0] ?? null;
          knockout.done = true;
        }
        // (the stage's crown is its best, ties and all decided, if they scored; the final's is its champion's)
        const best = order[0] ? characterForOwner(next, order[0]) : undefined;
        this.st.result.winnerId = knockout.done || (best?.score ?? 0) > 0 ? order[0] ?? null : null;
      }
      this.dirty = true;
    }
  }

  view(id: string, role: Role, now = Date.now()): RoomView {
    const me = this.member(id);
    const game = this.st.game;
    const asPlayer = role === "player" && me?.role === "player";
    const nameOf = (owner: string | null) => (owner ? this.member(owner)?.name ?? null : null);
    const seatOf = (owner: string | null | undefined) => this.seatOf(owner) ?? 0;
    // (a round numbers its events from one: on a screen they go on from the round before's, or the
    // screens of a second round would wait for a number past the first round's last, as they did)
    const round = this.st.round * EVENTS_A_ROUND;
    const match = this.st.match ?? null;
    const knockout = this.st.knockout ?? null;
    // a knockout's stage: where everyone in it stands (live while it's on; once over, as it ended)
    const staged = knockout && game ? (game.phase === "playing" ? stageRanking(game) : knockout.last?.order ?? []) : [];
    const cut = staged.length ? (game?.phase === "playing" ? knockoutCut(staged.length) : knockout?.last?.through ?? 0) : 0;
    const players = this.st.members
      .filter((member) => member.role === "player")
      .sort((a, b) => a.joinedAt - b.joinedAt)
      .map((member) => {
        const body = game ? characterForOwner(game, member.id) : undefined;
        const rank = staged.indexOf(member.id);
        const out = knockout?.out[member.id];
        return {
          ...(rank >= 0 ? { rank: rank + 1, through: rank < cut } : {}),
          ...(out !== undefined ? { out } : {}),
          ...(body?.kind === "trickster" ? { trickster: body.fooled ?? 0 } : {}),
          name: member.name,
          seat: member.seat ?? 0,
          online: member.online,
          host: member.id === this.st.hostId,
          inRound: body?.kind === "player",
          you: asPlayer && member.id === id,
          score: body?.score ?? 0,
          tagged: body?.tagged ?? 0,
          ...(match ? { total: match.totals[member.id] ?? 0 } : {})
        };
      });
    const arenaVotes: Record<ArenaId, number> = { plaza: 0, metro: 0, gallery: 0, market: 0 };
    const arenaVoters: Record<ArenaId, number[]> = { plaza: [], metro: [], gallery: [], market: [] };
    for (const member of this.st.members) {
      const vote = this.st.arenaVotes[member.id];
      if (member.role !== "player" || !member.online || !vote || !ARENAS.includes(vote)) continue;
      arenaVotes[vote]++;
      arenaVoters[vote].push(member.seat ?? 0);
    }
    let gameView: RoomView["game"] = null;
    if (game) {
      const mine = asPlayer ? characterForOwner(game, id) : undefined;
      // (whoever just tagged this phone's player: named over the body they punched from, on this phone
      // only, for a moment, and only while that body is still theirs)
      const tagger = mine && game.phase === "playing" ? game.taggers?.[id] : undefined;
      const taggerBody = tagger && now < tagger.until && game.characters[tagger.body]?.ownerId === tagger.by ? tagger.body : -1;
      const taggerName = tagger && taggerBody >= 0 ? nameOf(tagger.by) : null;
      gameView = {
        phase: game.phase,
        arena: game.arena,
        drift: driftAt(game, now),
        moment: (() => {
          const moment = game.phase === "playing" ? momentAt(game, now) : null;
          if (!moment) return null;
          if (moment.kind === "spot") {
            // (the theatre's follow spot: its sweep, by the round's dice, and how far along it is)
            const sweep = sweepSpot(game.seed, game.startedAt, moment.startsAt);
            return { kind: moment.kind, endsInMs: Math.max(0, moment.endsAt - now), spot: { dir: sweep.dir, y: r2(sweep.y), wave: r2(sweep.wave), phase: r2(sweep.phase), sinceMs: now - sweep.startsAt } };
          }
          if (moment.kind === "bike") {
            // (the seawall's bike: its line, by the round's dice, and how far along it is)
            const ride = rideBike(game.seed, game.startedAt, moment.startsAt);
            return { kind: moment.kind, endsInMs: Math.max(0, moment.endsAt - now), bike: { y: r2(ride.y), dir: ride.dir, sinceMs: now - ride.startsAt } };
          }
          if (moment.kind !== "crackers") return { kind: moment.kind, endsInMs: Math.max(0, moment.endsAt - now) };
          const crackers = (game.crackers ?? []).map((cracker) => ({
            x: r2(cracker.x),
            y: r2(cracker.y),
            landsInMs: cracker.landsAt - now,
            bangsInMs: cracker.bangsAt - now
          }));
          return { kind: moment.kind, endsInMs: Math.max(0, moment.endsAt - now), crackers };
        })(),
        // (a distraction turns every camera but its maker's: theirs stays on the whole floor, to slip away)
        glance:
          game.phase === "playing" && game.glance && now < game.glance.at + GLANCE_MS && game.glance.by !== id
            ? { x: r2(game.glance.x), y: r2(game.glance.y), endsInMs: game.glance.at + GLANCE_MS - now }
            : null,
        lights: (() => {
          const dark = pulledDark(game);
          return game.phase === "playing" && game.pull && dark && now < dark.to + SWITCH_RESET_MS ? { box: game.pull.box, sinceMs: now - game.pull.at } : null;
        })(),
        endsAt: game.endsAt,
        // (still while everyone gets ready)
        remainingMs: game.phase === "playing" ? Math.max(0, game.endsAt - Math.max(now, game.startedAt)) : 0,
        readyMs: game.phase === "playing" ? Math.max(0, game.startedAt - now) : 0,
        scoreToWin: game.scoreToWin === undefined ? SCORE_TO_WIN : game.scoreToWin,
        thinning: game.phase === "playing" && game.endsAt - game.startedAt >= THIN_MS * 2 && now >= game.endsAt - THIN_MS,
        overtime: game.phase === "playing" && game.overtimeAt !== undefined ? { sinceMs: Math.max(0, now - game.overtimeAt) } : null,
        avatars: game.characters.map((character, index) => {
          const avatar: AvatarView = {
            x: r2(character.x),
            y: r2(character.y),
            f: r2(character.facing),
            vx: r1(character.velocity?.x ?? 0),
            vy: r1(character.velocity?.y ?? 0),
            p: character.pose
          };
          if (mine && character === mine) avatar.me = 1;
          if (index === taggerBody && taggerName) {
            avatar.by = taggerName;
            avatar.bs = seatOf(character.ownerId);
          }
          if (character.gone) avatar.o = 1;
          // the round is over: every screen finds out who was who (the next round shuffles the crowd
          // again), and the winner dances
          if (game.phase === "over" && character.kind !== "npc") {
            avatar.n = nameOf(character.ownerId) ?? character.name;
            avatar.s = seatOf(character.ownerId);
            if (character.kind === "trickster") avatar.k = 1;
            if (character.ownerId === game.winnerId) {
              avatar.w = 1;
              avatar.p = "dance";
            }
          }
          return avatar;
        }),
        // (a distraction is heard of only by whoever made it: everyone else just sees a passer-by swing)
        // (a distraction and a pulled light switch: only whoever did it hears it was them)
        events: game.events.filter((event) => (event.t !== "decoy" && event.t !== "lights") || (!!mine && event.actor === id)).map((event) => {
          // (a blast tells each phone only whether it knocked down this phone's player)
          const onYou = !!mine && (event.target === id || (event.targets ?? []).includes(id));
          const item: EventView = { id: round + event.id, t: event.t, byYou: !!mine && event.actor === id, onYou };
          // (a tag names the other player on the two phones it concerns: who did it, whom it was; so
          // does a punch a trickster drew, and every screen hears which trickster drew it)
          if ((event.t === "tag" || event.t === "fooled") && (item.onYou || item.byYou)) {
            const owner = item.onYou ? event.actor : event.target;
            const other = nameOf(owner);
            if (other) Object.assign(item, { name: other, nameSeat: seatOf(owner) });
          }
          if (event.t === "fooled") {
            const who = nameOf(event.target);
            if (who) Object.assign(item, { who, whoSeat: seatOf(event.target) });
          }
          // (the announcer: every screen, with who it was and whom they got, "谁杀了谁": everyone sees
          // the score go up and the body fall anyway, and the one spotted gets up in another)
          if (event.call) {
            item.call = event.call;
            const who = nameOf(event.actor);
            if (who) Object.assign(item, { who, whoSeat: seatOf(event.actor) });
            const whom = nameOf(event.target);
            if (whom) Object.assign(item, { whom, whomSeat: seatOf(event.target) });
          }
          if (event.ended) item.ended = event.ended;
          // (which stall was tasted is for everyone; who tasted it, only for them)
          if (event.stall !== undefined) item.stall = event.stall;
          return item;
        }),
        me: mine
          ? {
              ...(mine.kind === "trickster" ? { trickster: true } : {}),
              punchReadyAt: mine.cooldownUntil,
              blendReadyAt: mine.blendCooldownUntil,
              maxSpeed: r2(characterMaxSpeed(mine, game.arena, now)),
              distracts: mine.distracts ?? 0,
              switches: mine.switches ?? 0,
              canPull:
                (mine.switches ?? 0) > 0 && now >= mine.stunnedUntil && mine.hideAt === null && switchReady(game, now) && switchNear(mine) >= 0,
              bites: mine.bites ?? 0,
              at: mine.biteStall ?? -1,
              tasting: mine.biteStall >= 0 && mine.biteStall !== undefined ? r2(Math.min(1, (now - mine.biteSince) / BITE_MS)) : 0
            }
          : null
      };
    }
    const result = this.st.result;
    // (a match's place: once its round is over, the one just played)
    const matchView = match ? { index: Math.min(match.played + (game?.phase === "playing" ? 1 : 0), match.places.length) || 1, of: match.places.length } : null;
    const done = !!match && match.played >= match.places.length;
    const top = match ? Math.max(0, ...Object.values(match.totals)) : 0;
    const leaders = match ? Object.keys(match.totals).filter((owner) => match.totals[owner] === top) : [];
    const matchWinner = done && top > 0 && leaders.length === 1 ? leaders[0] : null;
    // a knockout: the stage on (or, once a round is over, the one just played)
    const koStage = knockout ? Math.max(1, knockout.played + (game?.phase === "playing" ? 1 : 0)) : 0;
    const koPlayers = knockout ? knockout.sizes[koStage - 1] ?? knockout.alive.length : 0;
    const koThrough = knockoutCut(koPlayers);
    const koPath = knockout ? [...knockout.sizes.slice(0, koStage - 1), ...knockoutPath(koPlayers)] : [];
    const knockoutView = knockout
      ? {
          stage: koStage,
          stages: koPath.length - 1,
          through: koThrough,
          final: koThrough <= 1,
          path: koPath,
          out: asPlayer ? knockout.out[id] ?? null : null,
          done: knockout.done
        }
      : null;
    const koYou = (): "through" | "out" | "champion" | null => {
      if (!knockout || !asPlayer || !knockout.last?.order.includes(id)) return null;
      if (knockout.champion === id) return "champion";
      return knockout.alive.includes(id) ? "through" : "out";
    };
    return {
      code: this.st.code,
      table: this.st.table,
      phase: game?.phase ?? "lobby",
      round: this.st.round,
      you: { role, host: asPlayer && id === this.st.hostId, vote: asPlayer ? this.st.arenaVotes[id] ?? null : null },
      arenaVotes,
      arenaVoters,
      players,
      screens: this.st.members.filter((member) => member.role === "screen" && member.online).length,
      speakers: this.st.members.filter((member) => member.role === "screen" && member.online && member.heard).length,
      stage: this.st.members.some((member) => member.role === "screen" && member.online && !!member.stage),
      settings: { penalties: this.st.settings.penalties, custom: this.st.settings.custom, match: this.st.settings.match !== false },
      match: matchView,
      knockout: knockoutView,
      game: gameView,
      result: result
        ? {
            round: result.round,
            winner: nameOf(result.winnerId),
            winnerSeat: result.winnerId ? seatOf(result.winnerId) : null,
            youWon: asPlayer && result.winnerId === id,
            penalty: result.penalty
              ? { kind: result.penalty.kind, who: result.penalty.who.map((owner) => nameOf(owner) ?? "?"), seats: result.penalty.who.map(seatOf), times: result.penalty.times }
              : null,
            overtime: !!result.overtime,
            ...(result.tricksters ? { tricksters: result.tricksters.map((item) => ({ name: nameOf(item.owner) ?? "?", seat: seatOf(item.owner), n: item.fooled, you: asPlayer && item.owner === id })) } : {}),
            awards: (result.awards ?? []).map((item) => ({ name: nameOf(item.owner) ?? "?", seat: seatOf(item.owner), award: item.award, you: asPlayer && item.owner === id })),
            mine: asPlayer ? tallies(result.spottedBy ?? {}, id, nameOf, seatOf) : null,
            match: match
              ? {
                  index: matchView!.index,
                  of: matchView!.of,
                  next: done ? null : match.places[match.played],
                  done,
                  winner: nameOf(matchWinner),
                  winnerSeat: matchWinner ? seatOf(matchWinner) : null,
                  youWon: asPlayer && matchWinner === id,
                  awards: done ? matchAwards(match.stats).map((item) => ({ name: nameOf(item.owner) ?? "?", seat: seatOf(item.owner), award: item.award, you: asPlayer && item.owner === id })) : []
                }
              : null,
            knockout:
              knockout && knockout.last
                ? {
                    stage: knockout.played,
                    final: knockout.last.through <= 1,
                    through: knockout.last.through,
                    you: koYou(),
                    next: knockout.done ? null : knockout.places[knockout.played] ?? null,
                    nextPlayers: knockout.done ? 0 : knockout.alive.length,
                    // (everyone else here plays the next stage as a trickster)
                    nextTricksters: knockout.done
                      ? 0
                      : Math.min(
                          this.st.members.filter((member) => member.role === "player" && member.online && !knockout.alive.includes(member.id)).length,
                          Math.max(0, MAX_PLAYERS - knockout.alive.length)
                        ),
                    done: knockout.done,
                    champion: nameOf(knockout.champion),
                    championSeat: knockout.champion ? seatOf(knockout.champion) : null,
                    awards: knockout.done ? matchAwards(knockout.stats).map((item) => ({ name: nameOf(item.owner) ?? "?", seat: seatOf(item.owner), award: item.award, you: asPlayer && item.owner === id })) : []
                  }
                : null
          }
        : null,
      ended: this.st.ended,
      now
    };
  }

  expired(now: number): boolean {
    if (this.st.members.length === 0) return now - this.st.createdAt > EMPTY_TTL_MS && now - this.st.lastActivityAt > EMPTY_TTL_MS;
    return this.st.members.every((member) => !member.online) && now - this.st.lastActivityAt > ROOM_TTL_MS;
  }

  setInput(id: string, vector: Vector, now: number): void {
    this.st.inputs[id] = normalizeVector(vector);
    this.st.inputUpdatedAt[id] = now;
  }
}

/** A player's round in tags: who spotted them and whom they spotted, most first (then by name). */
function tallies(spottedBy: Record<string, Record<string, number>>, id: string, nameOf: (owner: string | null) => string | null, seatOf: (owner: string) => number): { by: TallyView[]; got: TallyView[] } {
  const order = (a: TallyView, b: TallyView) => b.n - a.n || a.name.localeCompare(b.name);
  const by = Object.entries(spottedBy[id] ?? {}).map(([owner, n]) => ({ name: nameOf(owner) ?? "?", seat: seatOf(owner), n }));
  const got = Object.entries(spottedBy)
    .filter(([victim, hunters]) => victim !== id && hunters[id])
    .map(([victim, hunters]) => ({ name: nameOf(victim) ?? "?", seat: seatOf(victim), n: hunters[id] }));
  return { by: by.sort(order), got: got.sort(order) };
}

export function createRoomView(state: RoomState, id: string, role: Role, now = Date.now()): RoomView {
  return new Room(state).view(id, role, now);
}

export const ROOM_MAX_PLAYERS = MAX_PLAYERS;
