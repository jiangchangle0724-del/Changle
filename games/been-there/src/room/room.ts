// One game room: who is here, which team they're on, and the running game.
// It knows nothing about networks. The Cloudflare Durable Object (server/worker.ts) and the
// single-device demo (local/) both wrap it: they pass messages in, call tick() when nextWake()
// comes due, and send each person their view().
import * as E from "../engine";
import {
  DICE,
  MAX_TEAMS,
  MAX_TEAM_SIZE,
  REACTIONS,
  TIMING,
  TRIVIA_PRIZE,
  TRIVIA_WRONG,
  type ClientMsg,
  type DiceId,
  type FeedItem,
  type GameView,
  type Lang,
  type Role,
  type RoomView,
  type ServerMsg,
  type Settings,
  type PartyWhy,
  type ReactionId,
  type TeamView,
  type TriviaView,
  type Tally,
  countEvent,
  emptyTally,
} from "./protocol";
import { BEAT, playMs, type Quick } from "./beats";
import { readCarry, type Carried } from "./carry";
import { DROP, botCatch, dropLook, readCatch, worthOf, type DropLook } from "./drop";
import { FORFEITS } from "./party";
import { readSetup, setRules, targetMore } from "./setup";
import { LEGACY_ORDER, SEEN_KEEP, TRIVIA_BY_ID, cleanSeen, pickTrivia } from "./trivia";

export interface RoomEnv {
  now(): number;
  /** Unpredictable numbers in [0, 1) for seat order, quiz items, seeds. */
  random(): number;
}

interface Member {
  id: string;
  key: string;
  name: string;
  team: string | null;
  role: Role;
  /** Open connections right now. */
  online: number;
  lastSeen: number;
  joinedAt: number;
  lang: Lang;
  /** Spectator betting score. */
  score: number;
  /** A big screen that still waits for the tap that lets it be heard (`ears`). */
  deaf?: boolean;
  /** The waiting teams' questions this phone has been asked (ids, oldest first): what it sent when it joined, and those asked here since. */
  seen?: string[];
}

interface Team {
  id: string;
  name: string;
  bot: E.StyleId | null;
  autoplay: boolean;
  color: number;
  /** The dice it throws (protocol.ts DICE). Missing: ivory. */
  dice?: DiceId;
}

interface LiveAuction {
  id: number;
  at: number;
  price: number;
  leader: number | null;
  endsAt: number;
  botAt: number;
  bids: number;
  /** Seats that said they're out (不要了). Missing in an auction from before it could be said. */
  out?: number[];
  /** Nobody is left to outbid the leader, or to bid at all: its last moment (endsAt) is set. */
  going?: boolean;
}

interface Quiz {
  id: number;
  visitor: number;
  owner: number;
  item: number;
  endsAt: number;
  botAt: number;
}

/** The waiting players' quiz in progress (see trivia.ts). */
interface Trivia {
  id: number;
  /** The question's id in the bank (TRIVIA_BY_ID). */
  qid: string;
  /** Option order shown; the bank's options[0] is the right one. */
  order: number[];
  /**
   * Seats the question is for: everyone in the game but the team on turn when it came up, and that
   * team too once its turn is over (if there's time left to answer; see joinTrivia).
   */
  eligible: number[];
  /** Seat → the option it picked (as shown). */
  answers: Record<number, number>;
  /** Seat → when a computer team answers. */
  botAt: Record<number, number>;
  endsAt: number;
  winner: number | null;
  closed: boolean;
  revealUntil: number;
  /** Phones (member ids) that said 这题不答. Missing in rooms from before skipping. */
  skipped: string[];
}

interface Trade {
  id: number;
  from: number;
  to: number;
  give: E.Offer;
  get: E.Offer;
  createdAt: number;
  byBot?: boolean;
}

interface Bets {
  turns: number;
  seat: number;
  open: boolean;
  bets: Record<string, boolean>;
  paidRent: boolean;
}

/** A party forfeit: who does it, why, which one (an index into FORFEITS), and when it came up. */
interface HeldForfeit {
  id: number;
  seat: number;
  why: PartyWhy;
  dare: number;
  at: number;
}

/** A drop that's on (drop.ts). */
interface Fall {
  id: number;
  seed: number;
  look: DropLook;
  /** When the first parcel sets out (till then the plane comes over). */
  at: number;
  /** What each phone has caught (by member), and the phones that have said that's all. */
  by: Record<string, number[]>;
  done: string[];
  /** What the computer catches for each seat it plays for. */
  bots: number[];
}

/**
 * Rio's dance for the `scores` decision up now. A person's team gets a ready card and starts the
 * lesson itself (Start, then a countdown on every screen); a computer team's is short and starts at once.
 */
interface DancePlan {
  /** The lesson's length. */
  len: number;
  /** The countdown before it (0 for a computer team: nobody to get ready). */
  count: number;
  /** A computer team's: two figures and the pose. */
  short: boolean;
  /** While it waits for Start: when it starts by itself, or null if it never does (the one-phone demo). */
  auto: number | null;
}

interface Game {
  s: E.GameState;
  seats: string[];
  brains: E.Brain[];
  startedAt: number;
  endsAt: number | null;
  timeUp: boolean;
  /** The host paused the game. */
  paused: boolean;
  /** …or it's new to this room (moved here from one phone, or read back from a save) and has yet to go on: until
   * the host says so, people are taking their places. */
  gather?: boolean;
  /** When the game stopped (paused, or held by a forfeit), or null while it runs. */
  pausedAt: number | null;
  /** The party forfeit holding the game until it's done (see party()), and the ones waiting their turn. Missing in older rooms. */
  forfeit?: HeldForfeit | null;
  forfeits?: HeldForfeit[];
  /** Bumped whenever the game waits on a new decision; actions must quote it. */
  decision: number;
  sig: string;
  progress: number;
  pendingSince: number;
  /** The turn clock counts from here: the decision's start, or the last move of the team it waits for (see turnClock). */
  idleFrom?: number;
  /** When the last throw or move was made (its ride and landing play before the turn clock starts). */
  moveAt?: number;
  deadline: number | null;
  silenceUntil: number | null;
  /** Seoul with nobody at the table to hear: the computer that will make a sound (null: none), and when (a page is
   * never told), or till when they'd all keep quiet. */
  slip?: { by: number | null; at: number; until: number } | null;
  /**
   * Rio: when the lesson of the dance up now starts (the judges wait until it's over), or null while
   * its team hasn't pressed Start. Missing in older saves.
   */
  danceAt?: number | null;
  /** Rio: the dance up now (see openDance). Missing in rooms from before the ready step. */
  dancePlan?: DancePlan | null;
  auction: LiveAuction | null;
  quiz: Quiz | null;
  trivia: Trivia | null;
  /** Questions asked this game (ids): never again in it (see openTrivia). */
  triviaAsked: string[];
  /** Turn number at the last check for a team joining the question that is up (see joinTrivia). */
  triviaTurn: number;
  /**
   * When the last question came up (the game's start, before its first): the next one is at least
   * TIMING.triviaEvery after it (TIMING.triviaFirst for the first). Missing in rooms from before
   * questions came with landings.
   */
  triviaAt?: number;
  /**
   * A landing that brings a question: the city, the team that landed there, and when its move has
   * played and the question may come up (see landedOn). `busy`: teams that are waiting have had a
   * part in what the game has been busy with since (an auction, a vote, Rio's scores): when that is
   * over, the question gives them a moment to see how it came out (see afterMove). `nobody`: its
   * time came with nobody there to answer it (see dueTrivia), so a newer landing takes its place.
   */
  triviaDue?: { city: string; seat: number; at: number; busy?: boolean; nobody?: boolean } | null;
  trades: Trade[];
  bets: Bets | null;
  /** What each seat has done (the finale's report card). Missing in games saved before it: counted from then on. */
  tally?: Tally[];
  /**
   * When the next world event is due (engine/world.ts; null: no more this game), how many have come,
   * and until when the last one's 号外 card holds the table. Missing in rooms from before them.
   */
  worldAt?: number | null;
  worldCount?: number;
  /** (…and so do a drop, from the plane till everybody has seen who caught what.) */
  worldHold?: number;
  /** 空投 (drop.ts): the turn of the game the next one is due at (null: none), and the one that's on. Missing in
   * games from before them: none comes. */
  dropTurn?: number | null;
  drop?: Fall | null;
  /** When every screen has played the last throw (its ride and stamp, or a first visit's landing scene). */
  playedAt?: number;
  /** When its token is down on every screen and what came of it is showing (beats.ts): computer teams
   * decide nothing before it, so two moves never play on top of each other, and the turn (and every
   * camera with it) never goes over to the next team in the middle of a walk. */
  movedAt?: number;
  /** When the thrower's own phone has its board back after a person's move (the camera pulls out of it once the
   * token is down): a computer that threw before it would have its dice come and go unseen. */
  backAt?: number;
  /** When what came of the last move, or of an answer, has been seen on the phones: a drop that's due waits for it, and
   * everybody for the drop, so it's no longer than it has to be (an end pressed has seen it all). */
  seenAt?: number;
  /** When each human seat's last phone went away. */
  awaySince: Record<number, number>;
  /** Seats the computer was covering at the last check (to announce changes). */
  covered: Record<number, boolean>;
}

export interface RoomState {
  v: 1;
  code: string;
  createdAt: number;
  lastActive: number;
  hostId: string | null;
  /** Until when a host chosen at the start keeps the role before they arrive (see claimHost). */
  hostHold?: number;
  /** Who opened the room, if it said: the role comes back to them when they do. Missing in rooms from before it. */
  ownerId?: string;
  /** Their team in the game they moved here from one phone, kept for them until they come in (carry.ts). */
  ownerTeam?: string;
  /** How many teams it was opened for (Setup.seats). Missing: as many as come. */
  places?: number;
  /** The changle.ca table this game was started from: where everyone goes back to. */
  table?: string | null;
  settings: Settings;
  members: Record<string, Member>;
  teams: Team[];
  game: Game | null;
  nextId: number;
  feed: FeedItem[];
  /** The last few party forfeits dealt (FORFEITS indices), so they don't come round again soon. */
  dares?: number[];
  /** 快进: the computers' turns go by in a moment, from one game to the next, until it's turned off. */
  hurry?: boolean;
}

export interface SaveFile {
  v: 1;
  savedAt: number;
  settings: Settings;
  teams: Team[];
  game: (Omit<Game, "awaySince" | "covered" | "trades"> & { remaining: number | null; worldIn?: number | null }) | null;
}

export interface Flush {
  /** Direct messages for particular people (toasts, save codes). */
  direct: [string, ServerMsg][];
  /** Something changed: persist and send everyone a fresh view. */
  changed: boolean;
  /** The host asked to save; store this and answer them with a code. */
  save: { member: string; file: SaveFile } | null;
}

const FEED_KEEP = 120;
/** How long a room opened from a changle.ca table keeps the host role for the table's host. */
export const HOST_HOLD = 90_000;
const TABLE_RE = /^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{4}$/;
const ID_RE = /^[0-9a-f]{8,64}$/;

/** Who opened the room from a changle.ca table, and which table. Anything that doesn't look right is ignored. */
export interface Opening {
  host?: unknown;
  table?: unknown;
}
const FEED_SEND = 60;
const QUIZ_ITEMS = E.TRASH_QUIZ.flatMap((b, bin) => b.items.map((_, item) => ({ bin, item })));
export const quizItem = (i: number) => QUIZ_ITEMS[i];

const clampName = (x: unknown, fallback: string) => {
  const s = typeof x === "string" ? x.replace(/\s+/g, " ").trim().slice(0, 16) : "";
  return s || fallback;
};
/** Deep copy of plain data (JSON is enough, and works in every browser). */
const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x));
const isInt = (x: unknown): x is number => typeof x === "number" && Number.isInteger(x);

function validOffer(o: unknown): o is E.Offer {
  if (!o || typeof o !== "object") return false;
  const { cash, deeds, cards } = o as E.Offer;
  return (
    isInt(cash) &&
    cash >= 0 &&
    cash <= 1_000_000 &&
    Array.isArray(deeds) &&
    deeds.length <= 28 &&
    new Set(deeds).size === deeds.length &&
    deeds.every((at) => isInt(at) && at >= 0 && at < E.BOARD_SIZE && E.OWNABLE[at]) &&
    Array.isArray(cards) &&
    cards.length <= 8 &&
    new Set(cards).size === cards.length &&
    cards.every((c) => typeof c === "string" && c.length <= 16)
  );
}
const emptyOffer = (o: E.Offer) => o.cash === 0 && !o.deeds.length && !o.cards.length;
/** The questions asked in a room or save from before ids, which counted them by their place in the list of 22. */
const askedBefore = (used: number[] | undefined): string[] => (used ?? []).map((i) => LEGACY_ORDER[i]).filter((id): id is string => !!id);

export class Room {
  st: RoomState;
  private env: RoomEnv;
  private direct: [string, ServerMsg][] = [];
  /** When what each phone has caught of the drop that's on was last told to the others, and what of it. */
  private toldOf = new Map<string, { at: number; got: number[] }>();
  /** When each member last reacted (表情), in this copy of the room only: reactions aren't kept. */
  private reactAt = new Map<string, number>();
  private reactId = 0;
  private dirty = false;
  private saveReq: Flush["save"] = null;

  constructor(st: RoomState, env: RoomEnv) {
    this.st = st;
    this.env = env;
    // Bot styles hold Infinity, which JSON turns into null: always restore them by id.
    if (st.game) for (const b of st.game.brains) b.style = E.STYLES[b.style.id] ?? E.STYLES.balanced;
    // A room from before Rio's ready step, read back mid-dance: that dance is the 10.6 s one of then, already on.
    if (st.game && st.game.danceAt != null && !st.game.dancePlan && st.game.s.pending?.k === "scores")
      st.game.dancePlan = { len: 10_600 * (st.settings.speed ?? 1), count: 0, short: true, auto: null };
    // Rooms and saves from before the waiting players' quiz, and from before its questions had ids.
    if (st.game) {
      const g = st.game as Game & { triviaUsed?: number[] };
      g.triviaAsked ??= askedBefore(g.triviaUsed);
      delete g.triviaUsed;
      g.triviaTurn ??= -1;
      // …and from before travel news.
      g.s.news ??= null;
      g.s.newsSeen ??= [];
      // A question from an older list of questions: drop it rather than show the wrong one.
      if (g.trivia && !TRIVIA_BY_ID.has(g.trivia.qid)) g.trivia = null;
      if (g.trivia) g.trivia.skipped ??= [];
    }
  }

  /** `setup`: what the page that opens it says about the table (protocol.ts Setup), and `game`: the one that's on
   * there, for this room to go on with (Carry). Both read with care: a game that isn't one leaves the room without. */
  static create(code: string, env: RoomEnv, settings: Partial<Settings> = {}, opening: Opening = {}, setup?: unknown, game?: unknown): Room {
    const now = env.now();
    const host = typeof opening.host === "string" && ID_RE.test(opening.host) ? opening.host : null;
    const table = typeof opening.table === "string" && TABLE_RE.test(opening.table) ? opening.table : null;
    const room = new Room(
      {
        v: 1,
        code,
        createdAt: now,
        lastActive: now,
        hostId: host,
        ...(host ? { hostHold: now + HOST_HOLD, ownerId: host } : {}),
        table,
        settings: { mode: "target", party: false, news: false, trivia: true, hotseat: false, ...settings },
        members: {},
        teams: [],
        game: null,
        nextId: 1,
        feed: [],
      },
      env,
    );
    const as = readSetup(setup);
    if (as) {
      setRules(room.st.settings, as.rules);
      room.st.places = as.seats;
    }
    const on = game === undefined ? null : readCarry(game, room.st.settings.mode, (n) => room.numbers(n), Math.floor(env.random() * 2 ** 31));
    if (on) room.goOnWith(on);
    else for (const c of as?.computers ?? []) room.addComputer(c.style, c.color);
    // Not saved yet: the server must store it now, not wait for the first phone. (If the room's
    // server process were unloaded before anyone joined, the code would lead nowhere.)
    room.dirty = true;
    return room;
  }

  /** A new room continuing a saved game. It starts paused so people can take their seats again. */
  static fromSave(code: string, save: SaveFile, env: RoomEnv, opening: Opening = {}): Room {
    const room = Room.create(code, env, { ...save.settings, hotseat: false }, opening);
    const now = env.now();
    room.st.teams = save.teams.map((t) => ({ ...t, autoplay: false }));
    room.st.nextId = 1000;
    if (save.game) {
      const { remaining, worldIn, ...g } = save.game;
      room.st.game = {
        ...g,
        endsAt: remaining === null ? null : now + remaining,
        // (the next world event as long after the restart as it was due after the save; saves from before them start counting now)
        worldAt: room.st.settings.world === false ? null : worldIn === null ? null : now + (worldIn ?? TIMING.worldEvery * (room.st.settings.speed ?? 1)),
        worldHold: undefined,
        dropTurn: room.st.settings.drops === false ? null : (g.dropTurn ?? g.s.turns + DROP.first),
        drop: null,
        playedAt: undefined,
        movedAt: undefined,
        backAt: undefined,
        seenAt: undefined,
        paused: true,
        gather: true,
        pausedAt: now,
        forfeit: null,
        forfeits: [],
        trades: [],
        awaySince: {},
        covered: {},
        // A question that was up when the game was saved has long timed out; saves from before the quiz lack these.
        trivia: null,
        triviaAsked: g.triviaAsked ?? askedBefore((g as { triviaUsed?: number[] }).triviaUsed),
        triviaTurn: g.triviaTurn ?? -1,
        // (the next question waits its time from here: the save's times are another room's)
        triviaAt: now,
        triviaDue: null,
        // (the turn clock starts afresh: the save's times are another room's)
        idleFrom: now,
        moveAt: undefined,
      };
      delete (room.st.game as { triviaUsed?: unknown }).triviaUsed;
      room.st.game.s.news ??= null;
      room.st.game.s.newsSeen ??= [];
      room.refreshAway();
    }
    return room;
  }

  private get now() {
    return this.env.now();
  }

  private speed() {
    return this.st.settings.speed ?? 1;
  }

  private ms(k: keyof typeof TIMING) {
    return TIMING[k] * this.speed();
  }

  // ---------- Rio's dance ----------

  /**
   * Rio: a team has said it will dance, and the judges' scores are up. A person's team gets a ready
   * card: the lesson starts when it presses Start (startDance), or by itself after TIMING.danceReady,
   * so that nobody holds the game (not in the one-phone demo, as with the turn clock). A computer
   * team, or a team the computer is covering, has nobody to get ready: it dances the short one at
   * once. The judges' time (the decision's deadline) is set when the dance starts.
   */
  private openDance(dancer: number) {
    const g = this.st.game!;
    g.danceAt = null;
    if (this.botControlled(dancer)) {
      g.dancePlan = { len: this.danceBot(), count: 0, short: true, auto: null };
      this.startDance();
      return;
    }
    g.dancePlan = {
      len: this.ms("dance"),
      count: this.ms("danceCount"),
      short: false,
      auto: this.st.settings.hotseat ? null : this.now + this.ms("danceReady"),
    };
  }

  /** The dance begins: the countdown from now, then the lesson. The judges' 25 s start when it's over. */
  private startDance() {
    const g = this.st.game!;
    const plan = g.dancePlan;
    if (!plan) return;
    plan.auto = null;
    g.danceAt = this.now + plan.count;
    g.deadline = g.danceAt + plan.len + this.ms("vote");
    this.dirty = true;
  }

  /** The dance is over now, danced or not: the judges score it (their 25 s from now). */
  private endDance() {
    const g = this.st.game!;
    if (!g.dancePlan) return;
    g.dancePlan = { ...g.dancePlan, count: 0, short: true, auto: null };
    g.danceAt = this.now - g.dancePlan.len;
    g.deadline = this.now + this.ms("vote");
    this.dirty = true;
  }

  /** When Rio's dance is over: Infinity while its team hasn't started it, 0 when none is up. */
  private danceEnd(g: Game): number {
    if (g.s.pending?.k !== "scores" || !g.dancePlan) return 0;
    return g.danceAt == null ? Infinity : g.danceAt + g.dancePlan.len;
  }

  /** Rio's dance isn't over yet (the judges wait for it): not started, counting down, or being danced. */
  private dancing() {
    const g = this.st.game;
    return !!g && this.now < this.danceEnd(g);
  }

  // ---------- output ----------

  /**
   * A reaction (表情) from a team's player, to every page in the room as it happens: never kept, and
   * nothing else changes. One a player at most every 1.5 s.
   */
  private react(m: Member, r: unknown) {
    if (!m.team || m.role !== "player" || !REACTIONS.includes(r as ReactionId)) return;
    const last = this.reactAt.get(m.id);
    if (last !== undefined && this.now - last < TIMING.reactEvery) return;
    this.reactAt.set(m.id, this.now);
    const out: ServerMsg = { t: "react", id: ++this.reactId, team: m.team, r: r as ReactionId };
    for (const x of Object.values(this.st.members)) if (x.online > 0) this.direct.push([x.id, out]);
  }

  /** A computer's traveler acts something out by itself. */
  private jump(seat: number) {
    const team = this.teamAt(seat);
    if (!team) return;
    const out: ServerMsg = { t: "react", id: ++this.reactId, team: team.id, r: "shock" };
    for (const x of Object.values(this.st.members)) if (x.online > 0) this.direct.push([x.id, out]);
  }

  private toast(member: string, key: string, vars?: Record<string, string | number>) {
    this.direct.push([member, { t: "toast", key, vars }]);
  }

  private push(item: Omit<FeedItem, "id" | "at"> & Record<string, unknown>) {
    this.st.feed.push({ ...(item as object), id: this.st.nextId++, at: this.now } as FeedItem);
    if (this.st.feed.length > FEED_KEEP) this.st.feed.splice(0, this.st.feed.length - FEED_KEEP);
    this.dirty = true;
  }

  /** Collect what happened since the last flush. */
  flush(): Flush {
    const out: Flush = { direct: this.direct, changed: this.dirty, save: this.saveReq };
    if (this.dirty) this.st.lastActive = this.now;
    this.direct = [];
    this.dirty = false;
    this.saveReq = null;
    return out;
  }

  // ---------- people ----------

  /** Someone opened a connection. `id` and `key` come from their phone's storage; the key proves the id is theirs. */
  join(id: string, key: string, opts: { name?: string; lang?: Lang; role?: Role } = {}): boolean {
    if (typeof id !== "string" || id.length < 8 || id.length > 64 || typeof key !== "string" || key.length < 8 || key.length > 128)
      return false;
    let m = this.st.members[id];
    if (m && m.key !== key) return false;
    const now = this.now;
    if (!m) {
      // A phone that didn't say its name gets one in its own language.
      const n = Object.keys(this.st.members).length + 1;
      const en = opts.lang === "en";
      m = {
        id,
        key,
        name: clampName(opts.name, opts.role === "screen" ? (en ? "Big screen" : "大屏") : en ? `Player ${n}` : `玩家${n}`),
        team: null,
        role: opts.role === "screen" ? "screen" : "player",
        online: 0,
        lastSeen: now,
        joinedAt: now,
        lang: opts.lang === "en" ? "en" : "zh",
        score: 0,
      };
      this.st.members[id] = m;
      if (m.role === "player") this.push({ t: "joined", name: m.name });
    } else {
      if (opts.role) m.role = opts.role === "screen" ? "screen" : "player";
      if (opts.lang) m.lang = opts.lang === "en" ? "en" : "zh";
    }
    // Whoever moved their game here is back on their own team in it, by the name they go by here.
    const own = id === this.st.ownerId && m.role === "player" ? this.st.teams.find((t) => t.id === this.st.ownerTeam) : undefined;
    if (own) {
      delete this.st.ownerTeam;
      if (!m.team) {
        own.name = m.name;
        m.team = own.id;
      }
    }
    m.online += 1;
    m.lastSeen = now;
    // (its page is a new one: it says again if it can't be heard)
    delete m.deaf;
    this.claimHost();
    this.refreshAway();
    // (a phone of the team the game waits for, back: someone's there)
    if (this.st.game) this.stir(this.seatsFor(m));
    this.dirty = true;
    return true;
  }

  leave(id: string) {
    const m = this.st.members[id];
    if (!m) return;
    m.online = Math.max(0, m.online - 1);
    m.lastSeen = this.now;
    this.refreshAway();
    this.dirty = true;
  }

  /** After a server restart: these are the people actually connected. */
  presence(ids: string[]) {
    for (const m of Object.values(this.st.members)) m.online = 0;
    for (const id of ids) if (this.st.members[id]) this.st.members[id].online += 1;
    this.claimHost();
    this.refreshAway();
    this.dirty = true;
  }

  /**
   * The host is the first person in; if they've been gone two minutes, the next person who joins takes
   * over. A room that says who opened it (from a changle.ca table, or with 邀请好友) keeps the role for
   * them for a while, in case another phone gets here before theirs; and they have it back whenever they
   * are here: looking for more friends in another app takes longer than two minutes.
   */
  private claimHost() {
    const owner = this.st.ownerId ? this.st.members[this.st.ownerId] : undefined;
    if (owner && owner.role === "player" && owner.online > 0) return void (this.st.hostId = owner.id);
    const host = this.st.hostId ? this.st.members[this.st.hostId] : null;
    if (this.st.hostId && !host && this.now < (this.st.hostHold ?? 0)) return;
    if (host && host.role === "player" && (host.online > 0 || this.now - host.lastSeen < 120_000)) return;
    const candidate = Object.values(this.st.members)
      .filter((m) => m.role === "player" && m.online > 0)
      .sort((a, b) => a.joinedAt - b.joinedAt)[0];
    if (candidate) this.st.hostId = candidate.id;
    else if (!host) this.st.hostId = Object.values(this.st.members).sort((a, b) => a.joinedAt - b.joinedAt)[0]?.id ?? null;
  }

  private teamMembers(teamId: string) {
    return Object.values(this.st.members).filter((m) => m.team === teamId && m.role === "player");
  }

  private seatOf(teamId: string | null): number {
    if (!teamId || !this.st.game) return -1;
    return this.st.game.seats.indexOf(teamId);
  }

  private teamAt(seat: number): Team | undefined {
    const id = this.st.game?.seats[seat];
    return this.st.teams.find((t) => t.id === id);
  }

  /** Seats this person may act for. */
  private seatsFor(m: Member | undefined): number[] {
    const g = this.st.game;
    if (!g || !m || m.role !== "player") return [];
    if (this.st.settings.hotseat)
      return g.seats.map((_, i) => i).filter((i) => !this.teamAt(i)?.bot && !g.s.ps[i].out);
    const seat = this.seatOf(m.team);
    return seat >= 0 && !g.s.ps[seat].out ? [seat] : [];
  }

  private refreshAway() {
    const g = this.st.game;
    if (!g) return;
    const now = this.now;
    g.seats.forEach((teamId, seat) => {
      const team = this.st.teams.find((t) => t.id === teamId);
      if (!team || team.bot) return;
      const here = this.st.settings.hotseat
        ? Object.values(this.st.members).some((m) => m.role === "player" && m.online > 0)
        : this.teamMembers(teamId).some((m) => m.online > 0);
      if (here) delete g.awaySince[seat];
      else if (g.awaySince[seat] === undefined) g.awaySince[seat] = now;
    });
  }

  /** Is the computer making this seat's decisions right now? */
  private botControlled(seat: number): boolean {
    const g = this.st.game!;
    const team = this.teamAt(seat);
    if (!team || team.bot || team.autoplay) return true;
    const away = g.awaySince[seat];
    return away !== undefined && this.now - away >= this.ms("takeover");
  }

  /** How much quicker than a person's `seat`'s moves go: a computer team's do, and in a hurry a great deal. */
  private quick(seat: number): Quick | undefined {
    return this.teamAt(seat)?.bot ? (this.st.hurry ? 2 : 1) : undefined;
  }

  /**
   * 快进, on or off. On, what is going on goes on at the same pace from here: the computer whose token is still
   * walking has nothing more to wait for it.
   */
  private setHurry(on: boolean) {
    if (!!this.st.hurry === on) return;
    this.st.hurry = on;
    this.dirty = true;
    const g = this.st.game;
    if (!on || !g || g.s.over) return;
    const soon = this.now + this.ms("botHurry");
    if (this.botControlled(g.s.turn)) g.movedAt = Math.min(g.movedAt ?? 0, soon);
    if (g.auction) g.auction.botAt = Math.min(g.auction.botAt, soon);
  }

  /** How long a computer team dances in Rio (ms). */
  private danceBot(): number {
    return this.ms(this.st.hurry ? "botShort" : "danceBot");
  }

  /** How long Seoul's silence lasts for the team at `seat` (ms): on one phone, with a computer there, it's nobody's
   * to keep, and it's only for the look of it. */
  private hush(seat: number): number {
    if (!this.botControlled(seat)) return this.ms("silence");
    return this.st.hurry ? this.ms("botHurry") : this.ms(this.st.settings.hotseat ? "botShort" : "silence");
  }

  /**
   * Seoul, a person's turn, and everybody else at the table is a computer: there's nobody to keep quiet and nobody to
   * hear. So they try to, five seconds of it from when the token is down (`from`), and six times in ten one of them can't:
   * a sneeze, at any moment, and it pays. Null: somebody is there, and it's theirs to play.
   */
  private slips(who: number, from: number): Game["slip"] {
    const others = E.activePlayers(this.st.game!.s).filter((q) => q !== who);
    if (this.botControlled(who) || !others.every((q) => this.botControlled(q))) return null;
    const all = this.ms("hush");
    const until = from + all;
    if (this.env.random() >= 0.6) return { by: null, at: until, until };
    return { by: others[Math.floor(this.env.random() * others.length)], at: from + all * (0.3 + 0.6 * this.env.random()), until };
  }

  /** How long the computer takes over this decision (ms). */
  private think(k: E.PendingKind): number {
    const ms = this.ms(k === "roll" ? "botRoll" : k === "end" ? "botEnd" : k === "bags" ? "botBag" : "bot");
    return this.st.hurry ? Math.min(ms, this.ms("botHurry")) : ms;
  }

  /** When the board is clear for a computer's decision of this kind: the last token is down, and to throw, the
   * board is back on the phone of a person who has just moved. */
  private clearAt(k: E.PendingKind): number {
    const g = this.st.game!;
    return Math.max(g.movedAt ?? 0, k === "roll" ? (g.backAt ?? 0) : 0);
  }

  // ---------- messages ----------

  handle(id: string, msg: ClientMsg) {
    const m = this.st.members[id];
    if (!m || !msg || typeof msg !== "object") return;
    m.lastSeen = this.now;
    this.claimHost();
    const host = this.st.hostId === id;
    const g = this.st.game;
    switch (msg.t) {
      case "ping":
        this.direct.push([id, { t: "pong", now: this.now }]);
        return;
      case "react":
        return this.react(m, msg.r);
      case "catch":
        return this.caught(m, msg);
      case "ears":
        if (m.role !== "screen" || !!m.deaf === (msg.on === false)) return;
        if (msg.on === false) m.deaf = true;
        else delete m.deaf;
        this.dirty = true;
        return;
      case "name": {
        const name = clampName(msg.name, m.name);
        if (name !== m.name) {
          // (a phone has a team before its player has typed a name: a team of one still called by the old
          // name goes by the new one too, till the game is on)
          const team = g && !g.gather ? undefined : this.st.teams.find((t) => t.id === m.team);
          if (team && team.name === m.name && this.teamMembers(team.id).length === 1) team.name = name;
          m.name = name;
          this.dirty = true;
        }
        return;
      }
      case "lang":
        m.lang = msg.lang === "en" ? "en" : "zh";
        this.dirty = true;
        return;
      case "team":
        return this.teamOp(m, msg);
      case "bot":
        if (!host) return this.toast(id, "hostOnly");
        return this.botOp(msg);
      case "settings":
        if (!host) return this.toast(id, "hostOnly");
        if (g) return;
        setRules(this.st.settings, msg);
        this.dirty = true;
        return;
      case "seen": {
        const ids = cleanSeen(msg.ids);
        if (ids) {
          m.seen = ids;
          this.dirty = true;
        }
        return;
      }
      case "trivia-skip":
        return this.skipTrivia(m, msg.id);
      case "hurry":
        if (!host) return this.toast(id, "hostOnly");
        return this.setHurry(!!msg.on);
      case "start":
        if (!host) return this.toast(id, "hostOnly");
        return this.start(id);
      case "again":
        if (!host) return this.toast(id, "hostOnly");
        if (!g || !g.s.over) return;
        this.st.game = null;
        // (one phone's other teams of people have nobody of their own on them)
        this.st.teams = this.st.teams.filter((t) => t.bot || this.st.settings.hotseat || this.teamMembers(t.id).length > 0).map((t) => ({ ...t, autoplay: false }));
        this.dirty = true;
        return;
      case "pause":
        if (!host) return this.toast(id, "hostOnly");
        return this.pause(!!msg.on);
      case "save":
        if (!host) return this.toast(id, "hostOnly");
        this.saveReq = { member: id, file: this.exportSave() };
        return;
      case "autoplay": {
        if (!g || g.s.over) return;
        const seat = isInt(msg.seat) ? msg.seat : this.seatOf(m.team);
        const team = this.teamAt(seat);
        if (!team || team.bot) return;
        if (!host && !this.seatsFor(m).includes(seat)) return this.toast(id, "notYours");
        team.autoplay = !!msg.on;
        this.push({ t: "autoplay", seat, on: team.autoplay, why: "chosen" });
        g.covered[seat] = this.botControlled(seat);
        this.stir([seat]);
        return;
      }
      case "bet":
        return this.bet(m, !!msg.yes);
      case "forfeit": {
        const f = g?.forfeit;
        if (!g || !f || f.id !== msg.id) return;
        // Its own team says when it's done; the host can move the game on.
        if (msg.op === "skip" ? !host : !this.seatsFor(m).includes(f.seat)) return this.toast(id, msg.op === "skip" ? "hostOnly" : "notYours");
        return this.endForfeit(msg.op === "skip" ? "skip" : "done");
      }
    }
    // Everything below is a move in the running game.
    if (!g || g.s.over) return;
    if (g.forfeit) return this.toast(id, "forfeitWait");
    if (g.paused) return this.toast(id, "paused");
    const mine = this.seatsFor(m);
    this.stir(mine);
    const pickSeat = (want: unknown, fallback: number[]) => (isInt(want) ? (mine.includes(want) ? want : -1) : (fallback[0] ?? -1));
    switch (msg.t) {
      case "act": {
        if (msg.d !== g.decision) return this.toast(id, "tooLate");
        const pd = g.s.pending;
        // (the sky is full of parcels, or about to be: nobody throws)
        if (!pd || g.drop || this.dropWaits(g)) return;
        const waiting = E.whoMustAct(g.s);
        const seat = pickSeat(
          msg.seat,
          mine.filter((x) => waiting.includes(x)),
        );
        if (seat < 0 || !waiting.includes(seat)) return this.toast(id, "notYourTurn");
        if (pd.k === "auction" || pd.k === "quiz") return;
        if (pd.k === "silence" && g.silenceUntil !== null && this.now < g.silenceUntil) return this.toast(id, "stillQuiet");
        // (a person's dance is watched to its end; a computer's short one waits for nobody: below)
        if (pd.k === "scores" && this.dancing() && !g.dancePlan?.short) return this.toast(id, "stillDancing");
        const a = msg.a && typeof msg.a === "object" ? msg.a : {};
        if (!E.act(g.s, seat, a)) return this.toast(id, "cantDoThat");
        // Every person has scored a dance nobody is really dancing: it's over.
        if (pd.k === "scores" && g.s.pending === pd && this.dancing() && E.whoMustAct(g.s).every((x) => this.botControlled(x))) this.endDance();
        return this.afterMove(pd.k === "end");
      }
      case "dance-go": {
        // Rio: the dancing team is ready (any of its phones says so), while its dance waits for that.
        const pd = g.s.pending;
        if (pd?.k !== "scores" || !g.dancePlan || g.danceAt != null) return;
        if (!mine.includes(pd.dancer)) return this.toast(id, "notYours");
        return msg.skip ? this.endDance() : this.startDance();
      }
      case "manage": {
        const seat = pickSeat(msg.seat, mine);
        if (seat < 0 || !isInt(msg.at)) return;
        if (!["build", "sell", "mortgage", "unmortgage"].includes(msg.k)) return;
        if (!E.manage(g.s, seat, { k: msg.k, at: msg.at })) return this.toast(id, "cantDoThat");
        return this.afterMove();
      }
      case "bid": {
        const seat = pickSeat(msg.seat, mine);
        if (seat < 0) return this.toast(id, "notYours");
        return this.bid(id, seat, msg.aid, msg.amount);
      }
      case "pass": {
        const seat = pickSeat(msg.seat, mine);
        if (seat < 0) return this.toast(id, "notYours");
        return this.pass(id, seat, msg.aid);
      }
      case "quiz": {
        const q = g.quiz;
        if (!q || q.id !== msg.qid || !mine.includes(q.visitor)) return;
        if (this.now > q.endsAt + 1500) return this.toast(id, "tooLate");
        return this.answerQuiz(isInt(msg.choice) ? msg.choice : -1);
      }
      case "trivia": {
        const tv = g.trivia;
        if (!tv || tv.id !== msg.id || tv.closed) return this.toast(id, "tooLate");
        if (!isInt(msg.choice) || msg.choice < 0 || msg.choice >= tv.order.length) return;
        if (tv.skipped.includes(m.id)) return;
        const can = (x: number) => tv.eligible.includes(x) && !(x in tv.answers) && !g.s.ps[x].out;
        const seat = pickSeat(msg.seat, mine.filter(can));
        if (seat < 0 || !can(seat)) return;
        return this.answerTrivia(seat, msg.choice);
      }
      case "offer": {
        const seat = pickSeat(msg.seat, mine);
        if (seat < 0) return this.toast(id, "notYours");
        return this.offer(id, seat, msg.to, msg.give, msg.get);
      }
      case "offer-reply":
        return this.offerReply(id, mine, msg.id, !!msg.accept);
      case "offer-cancel": {
        const t = g.trades.find((x) => x.id === msg.id);
        if (!t || !mine.includes(t.from)) return;
        g.trades = g.trades.filter((x) => x !== t);
        this.push({ t: "offer-done", from: t.from, to: t.to, accepted: false, why: "cancelled" });
        return;
      }
    }
  }

  private teamOp(m: Member, msg: Extract<ClientMsg, { t: "team" }>) {
    const g = this.st.game;
    if (m.role !== "player") return;
    if (msg.op === "create") {
      if (g) return this.toast(m.id, "gameRunning");
      // Single-device demo: one person plays several human teams, so extra teams start empty.
      const extra = this.st.settings.hotseat && m.team !== null;
      // Somebody who comes in once the table is as big as it was set up for (or as it can be) takes the
      // place of a computer team, the last one: the computers only keep the seats warm.
      const most = Math.min(this.st.places ?? MAX_TEAMS, MAX_TEAMS);
      const gives = !this.st.settings.hotseat && !m.team && this.st.teams.length >= most ? this.st.teams.filter((t) => t.bot).pop() : undefined;
      if (!gives && this.st.teams.length >= MAX_TEAMS) {
        // (six teams of people: one more plays along with the smallest of them)
        const size = (t: Team) => this.teamMembers(t.id).length;
        const mates = m.team || this.st.settings.hotseat ? [] : this.st.teams.filter((t) => size(t) < MAX_TEAM_SIZE).sort((a, b) => size(a) - size(b));
        if (!mates.length) return this.toast(m.id, "tableFull");
        this.moveTo(m, mates[0].id);
        this.dirty = true;
        return;
      }
      const color = this.lookFor(msg.color, gives);
      const n = this.st.teams.filter((t) => !t.bot).length + 1;
      const name = extra ? (m.lang === "en" ? `Team ${n}` : `第 ${n} 队`) : m.name;
      const team: Team = { id: `t${this.st.nextId++}`, name, bot: null, autoplay: false, color };
      if (this.st.places !== undefined) {
        // (whose table it is first, then their friends as they come, the computers after them)
        this.st.teams = this.st.teams.filter((t) => t !== gives);
        this.st.teams.splice(this.st.teams.filter((t) => !t.bot).length, 0, team);
      } else if (gives) this.st.teams[this.st.teams.indexOf(gives)] = team;
      else this.st.teams.push(team);
      if (!extra) this.moveTo(m, team.id);
    } else if (msg.op === "join") {
      const team = this.st.teams.find((t) => t.id === msg.team);
      if (!team || team.bot) return;
      if (g && this.seatOf(team.id) < 0) return;
      if (m.team === team.id) return;
      if (this.teamMembers(team.id).length >= MAX_TEAM_SIZE) return this.toast(m.id, "teamFull");
      this.moveTo(m, team.id);
    } else if (msg.op === "take") {
      // The game is on: somebody who comes in late plays on for a computer team, or one of people that nobody's
      // on (the others of a game that was on one phone, or read back from a save). Its money and its cities are
      // theirs from here. (Its brain stays, for when their phone is away.)
      const team = this.st.teams.find((t) => t.id === msg.team);
      const seat = team ? this.seatOf(team.id) : -1;
      if (!g || g.s.over || m.team || !team || seat < 0) return;
      const somebodys = !team.bot && (this.teamMembers(team.id).length > 0 || team.id === this.st.ownerTeam);
      if (somebodys || g.s.ps[seat].out) return this.toast(m.id, "takenAlready");
      team.bot = null;
      team.autoplay = false;
      team.name = m.name;
      this.moveTo(m, team.id);
      this.push({ t: "took", seat });
      this.stir([seat]);
    } else if (msg.op === "leave") {
      this.moveTo(m, null);
    } else if (msg.op === "rename") {
      const teamId = typeof msg.team === "string" && this.st.hostId === m.id ? msg.team : m.team;
      const team = this.st.teams.find((t) => t.id === teamId);
      if (!team || team.bot) return;
      team.name = clampName(msg.name, team.name);
    } else if (msg.op === "look") {
      if (g || !isInt(msg.color) || msg.color < 0 || msg.color >= MAX_TEAMS) return;
      const host = this.st.hostId === m.id;
      const teamId = typeof msg.team === "string" && host ? msg.team : m.team;
      const team = this.st.teams.find((t) => t.id === teamId);
      const other = this.st.teams.find((t) => t.color === msg.color);
      if (!team || other === team) return;
      if (other && !other.bot && !host) return this.toast(m.id, "lookTaken");
      if (other) other.color = team.color;
      team.color = msg.color;
    } else if (msg.op === "dice") {
      // (a phone that several people share: all of theirs)
      if (!DICE.includes(msg.dice)) return;
      for (const t of this.st.teams) if (!t.bot && (this.st.settings.hotseat || t.id === m.team)) t.dice = msg.dice;
    } else if (msg.op === "drop") {
      const team = this.st.teams.find((t) => t.id === msg.team);
      if (g || this.st.hostId !== m.id || !team || team.bot || this.teamMembers(team.id).length) return;
      this.st.teams = this.st.teams.filter((t) => t !== team);
    }
    this.dirty = true;
  }

  private moveTo(m: Member, teamId: string | null) {
    const old = m.team;
    m.team = teamId;
    if (old && !this.st.game && !this.st.settings.hotseat) {
      const team = this.st.teams.find((t) => t.id === old);
      if (team && !team.bot && this.teamMembers(old).length === 0) this.st.teams = this.st.teams.filter((t) => t.id !== old);
    }
    this.refreshAway();
  }

  private botOp(msg: Extract<ClientMsg, { t: "bot" }>) {
    if (this.st.game) return;
    const styles = Object.keys(E.STYLES) as E.StyleId[];
    if (msg.op === "add") {
      if (this.st.teams.length >= MAX_TEAMS) return;
      this.addComputer(msg.style && styles.includes(msg.style) ? msg.style : "balanced");
    } else if (msg.op === "remove") {
      this.st.teams = this.st.teams.filter((t) => !(t.id === msg.team && t.bot));
    } else if (msg.op === "style") {
      const team = this.st.teams.find((t) => t.id === msg.team && t.bot);
      if (team && styles.includes(msg.style)) team.bot = msg.style;
    }
    this.dirty = true;
  }

  private addComputer(style: E.StyleId, color?: number) {
    this.st.teams.push({ id: `t${this.st.nextId++}`, name: "", bot: style, autoplay: false, color: this.lookFor(color) });
  }

  /** The traveler of a new team: the one it would like, if nobody's playing it (a computer team takes another),
   * else that of the computer team that `gives` it its place, else the first that's free. */
  private lookFor(wanted: unknown, gives?: Team): number {
    const others = this.st.teams.filter((t) => t !== gives);
    const free = [0, 1, 2, 3, 4, 5].filter((c) => !others.some((t) => t.color === c));
    const next = gives && free.includes(gives.color) ? gives.color : (free[0] ?? 0);
    if (!isInt(wanted) || wanted < 0 || wanted >= MAX_TEAMS) return next;
    if (free.includes(wanted)) return wanted;
    const has = others.find((t) => t.color === wanted);
    if (!has?.bot) return next;
    has.color = next;
    return wanted;
  }

  // ---------- starting, pausing, saving ----------

  private start(id: string) {
    if (this.st.game) return;
    const teams = this.st.teams.filter((t) => t.bot || this.st.settings.hotseat || this.teamMembers(t.id).length > 0);
    if (teams.length < 2) return this.toast(id, "needTwo");
    // Random seat order (a test can keep the order the teams were made); later seats get the step-3 catch-up cash.
    const order = [...teams];
    if (!this.st.settings.inOrder)
      for (let i = order.length - 1; i > 0; i--) {
        const j = Math.floor(this.env.random() * (i + 1));
        [order[i], order[j]] = [order[j], order[i]];
      }
    const { mode, testRounds } = this.st.settings;
    const seed = Math.floor(this.env.random() * 2 ** 31);
    const s = E.newGame(
      this.numbers(order.length),
      order.map((t) => t.id),
      seed,
      { events: true },
    );
    const now = this.now;
    this.st.teams = [...order, ...this.st.teams.filter((t) => !order.includes(t))];
    this.st.game = {
      ...this.gameOf(s, order),
      endsAt: mode === "target" || testRounds ? null : now + mode * 60_000 * this.speed(),
      worldAt: this.worldFirst(now),
      dropTurn: this.dropNext(0, this.st.settings.dropEvery ?? DROP.first),
    };
    this.refreshAway();
    this.afterMove();
  }

  /** The numbers a game of so many teams runs on, by this room's rules. */
  private numbers(teams: number): E.GameConfig {
    const { mode, testRounds, cash, auctions, news, pot, bags } = this.st.settings;
    // (the host's starting cash moves a game's target with it)
    const cfg = E.withStartCash(E.defaultConfig(teams), E.START_CASH_CHOICES[cash ?? "normal"] ?? E.START_CASH);
    if (auctions === false) cfg.auctions = false;
    cfg.pot = pot !== false;
    cfg.bags = bags !== false;
    if (cfg.end.kind === "target") cfg.end = { kind: "target", amount: cfg.end.amount + targetMore(this.st.settings) };
    if (mode !== "target") {
      // Timed games end on the clock (see tick); 15-minute games deal two cities each.
      cfg.end = { kind: "rounds", rounds: 9999 };
      cfg.dealCities = mode === 15 ? 2 : 0;
    }
    if (testRounds) cfg.end = { kind: "rounds", rounds: testRounds };
    cfg.news = !!news;
    return cfg;
  }

  /** A game on this table from now, `order` its teams by seat: nothing going on in the room around it yet. */
  private gameOf(s: E.GameState, order: Team[]): Game {
    if (this.st.settings.dice?.length) s.forced = [...this.st.settings.dice];
    const now = this.now;
    return {
      s,
      seats: order.map((t) => t.id),
      brains: order.map((t) => E.newBrain(E.STYLES[t.bot ?? "balanced"], Math.floor(this.env.random() * 2 ** 31))),
      startedAt: now,
      endsAt: null,
      timeUp: false,
      paused: false,
      pausedAt: null,
      forfeit: null,
      forfeits: [],
      decision: 0,
      sig: "",
      progress: 0,
      pendingSince: now,
      idleFrom: now,
      deadline: null,
      silenceUntil: null,
      auction: null,
      quiz: null,
      trivia: null,
      triviaAsked: [],
      triviaTurn: -1,
      triviaAt: now,
      triviaDue: null,
      trades: [],
      bets: null,
      awaySince: {},
      covered: {},
      worldAt: null,
      worldCount: 0,
      dropTurn: null,
      drop: null,
    };
  }

  /**
   * A one-phone game goes on in this room (carry.ts): everything on its table as it was, its own team kept for
   * whoever opened the room. It stands still until the host says go on: their friends have yet to come, and
   * take over a computer team each; and so may be the host, still sending them the link.
   */
  private goOnWith(on: Carried) {
    const now = this.now;
    const { st } = this;
    st.teams = on.teams.map((t, i) => ({ id: `t${st.nextId++}`, name: t.bot ? "" : clampName(t.name, `${i + 1}`), bot: t.bot, autoplay: false, color: t.color, ...(t.dice ? { dice: t.dice } : {}) }));
    st.places = st.teams.length;
    if (on.me !== null && st.ownerId) st.ownerTeam = st.teams[on.me].id;
    on.s.ps.forEach((p, i) => (p.name = st.teams[i].id));
    if (on.timeUp) E.endAfterThisRound(on.s);
    const g: Game = {
      ...this.gameOf(on.s, st.teams),
      startedAt: now - on.since,
      endsAt: on.left === null ? null : now + on.left,
      timeUp: on.timeUp,
      paused: true,
      gather: true,
      pausedAt: now,
      triviaAsked: on.asked,
      worldAt: st.settings.world === false || on.worldIn === null ? null : now + on.worldIn,
      worldCount: on.worlds,
      dropTurn: on.dropIn === null ? null : this.dropNext(on.s.turns, on.dropIn),
      ...(on.tally ? { tally: on.tally } : {}),
    };
    st.game = g;
    this.refreshAway();
    this.afterMove();
    // (its dice are thrown already: nothing left to bet on in this turn)
    if (g.bets) g.bets.open = on.s.pending?.k === "roll" && on.s.ps[on.s.turn].dbl === 0;
  }

  /** When a game's first world event comes: 20 minutes in (8 in a 15-minute game); never with the switch off. */
  private worldFirst(now: number): number | null {
    const st = this.st.settings;
    if (st.world === false) return null;
    if (st.worldEvery) return now + st.worldEvery;
    return now + this.ms(st.mode === 15 ? "worldShort" : "worldEvery");
  }

  /** …and the next, after one: 20 minutes on (a 15-minute game has had its one). */
  private worldNext(now: number): number | null {
    const st = this.st.settings;
    if (st.worldEvery) return now + st.worldEvery;
    return st.mode === 15 ? null : now + this.ms("worldEvery");
  }

  /**
   * A world event, once its time has come and the table is free for it: at the start of a turn (a
   * team about to throw, not again after doubles), once the last move has played on every screen and
   * with no question up, the game running. Every screen shows its 号外 card, and the table waits
   * for it a moment (the computer's moves, the turn clock).
   */
  private dueWorld(): boolean {
    const g = this.st.game;
    if (!g || !this.worldWaits(g) || this.now < (g.playedAt ?? 0)) return false;
    const s = g.s;
    const order = this.st.settings.worldOrder;
    const count = g.worldCount ?? 0;
    E.worldEvent(s, order?.length ? order[count % order.length] : undefined);
    g.worldCount = count + 1;
    g.worldAt = this.worldNext(this.now);
    this.holdTable(g, this.now + this.ms("worldCard"));
    // (and a drop that would have come right after it comes a round later)
    if (g.dropTurn != null && !this.st.settings.dropEvery) g.dropTurn = Math.max(g.dropTurn, s.turns + E.activePlayers(s).length);
    this.afterMove();
    return true;
  }

  /**
   * A world event's time has come and this is the start of a turn with no question up: it comes as
   * soon as the last throw has played on every screen, and the computer waits for it (a person
   * throwing sooner puts it off to the next turn).
   */
  private worldWaits(g: Game): boolean {
    return g.worldAt != null && this.now >= g.worldAt && this.betweenTurns(g);
  }

  /** The start of a turn with no question up and nothing on every screen already, the game running. */
  private betweenTurns(g: Game): boolean {
    const s = g.s;
    return (
      !s.over &&
      !g.timeUp &&
      !this.stopped(g) &&
      s.pending?.k === "roll" &&
      s.ps[s.turn].dbl === 0 &&
      !g.trivia &&
      !g.drop &&
      this.now >= (g.worldHold ?? 0)
    );
  }

  // ---------- 空投 (drop.ts) ----------

  /** The turn the next drop is due at, `after` so many more than `turns`; never with the switch off. */
  private dropNext(turns: number, after: number): number | null {
    return this.st.settings.drops === false ? null : turns + after;
  }

  /**
   * A drop is due, and the table is free for one: it comes once the last move has been seen, and everybody waits for it, the
   * team to throw too. (Quick hands put it off turn after turn, and never saw one. It's a second or two at most, and mostly
   * none: a turn that ends with a question has been seen by the time it's answered.)
   */
  private dropWaits(g: Game): boolean {
    return g.dropTurn != null && g.s.turns >= g.dropTurn && this.betweenTurns(g) && !this.worldWaits(g);
  }

  /** When the last move has been seen, and what came of it. */
  private seenAt(g: Game): number {
    return g.seenAt ?? -Infinity;
  }

  /** The plane comes over. Nothing else goes on till everybody has seen who caught what. */
  private dueDrop(): boolean {
    const g = this.st.game;
    if (!g || !this.dropWaits(g) || this.now < this.seenAt(g)) return false;
    const { settings } = this.st;
    g.dropTurn = this.dropNext(g.s.turns, settings.dropEvery ?? DROP.every);
    // (one thing after another: the last landing's question gives way, and a world event isn't on its heels)
    g.triviaDue = null;
    const at = this.now + DROP.fly * this.speed();
    g.drop = {
      id: this.st.nextId++,
      seed: Math.floor(this.env.random() * 2 ** 31),
      look: settings.dropLook ?? dropLook(this.now),
      at,
      by: {},
      done: [],
      bots: g.seats.map((_, seat) => (g.s.ps[seat].out ? 0 : botCatch(() => this.env.random()))),
    };
    this.holdTable(g, at + (DROP.fall + DROP.late + DROP.show) * this.speed());
    if (g.worldAt != null && !settings.worldEvery) g.worldAt = Math.max(g.worldAt, g.worldHold! + DROP.quiet * this.speed());
    this.dirty = true;
    return true;
  }

  /** Every screen has something to see till `at`: the computer's moves and the turn clock wait for it, and so does a question. */
  private holdTable(g: Game, at: number) {
    g.worldHold = at;
    g.idleFrom = Math.max(g.idleFrom ?? 0, at);
  }

  /**
   * What a phone has caught so far (all of it each time, `done` with the last): kept for its team, and told to everybody
   * else, whose screens show how each team is doing. A few times a second at most.
   */
  private caught(m: Member, msg: Extract<ClientMsg, { t: "catch" }>) {
    const g = this.st.game;
    const d = g?.drop;
    if (!g || !d || msg.id !== d.id || this.stopped(g)) return;
    const seats = this.seatsFor(m);
    const got = readCatch(msg.got);
    if (!seats.length || !got) return;
    const had = d.by[m.id] ?? [];
    const all = [...new Set([...had, ...got])];
    d.by[m.id] = all;
    // (Told a few times a second at most; what's caught counts however soon it comes. On a phone that's held up, two of its
    // words come at once, and the second was lost with what was new in it.)
    const last = this.toldOf.get(m.id);
    if (msg.done || !last || this.now - last.at >= TIMING.catchEvery) {
      const fresh = all.filter((i) => !(last?.got ?? had).includes(i));
      this.toldOf.set(m.id, { at: this.now, got: all });
      if (fresh.length)
        for (const x of Object.values(this.st.members))
          if (x.online > 0 && x.id !== m.id) for (const seat of seats) this.direct.push([x.id, { t: "caught", id: d.id, seat, sum: this.catchOf(g, seat), got: fresh }]);
    }
    if (!msg.done || d.done.includes(m.id)) return;
    d.done.push(m.id);
    this.dirty = true;
  }

  /** What a team has caught: its best phone's. The computer's share, when it's the computer that plays for it and no phone of its own caught anything. */
  private catchOf(g: Game, seat: number): number {
    const d = g.drop!;
    if (g.s.ps[seat].out) return 0;
    const phones = this.st.settings.hotseat ? Object.values(this.st.members) : this.teamMembers(g.seats[seat]);
    const best = this.teamAt(seat)?.bot ? 0 : Math.max(0, ...phones.map((x) => worthOf(d.by[x.id] ?? [])));
    return !best && this.botControlled(seat) ? d.bots[seat] : best;
  }

  /** When it's over: the last parcel is down and every phone that could catch has said what it has, or no more can come in. */
  private dropOver(g: Game): number {
    const d = g.drop!;
    const down = d.at + DROP.fall * this.speed();
    const all = Object.values(this.st.members).every((m) => !m.online || !this.seatsFor(m).length || d.done.includes(m.id));
    return all ? down : down + DROP.late * this.speed();
  }

  /** The last one is down: the bank pays, every screen shows who caught what, and then the game goes on. */
  private shareDrop() {
    const g = this.st.game!;
    const got = g.seats.map((_, seat) => this.catchOf(g, seat));
    g.drop = null;
    this.toldOf.clear();
    E.drop(g.s, got, DROP.most);
    g.worldHold = this.now + DROP.show * this.speed();
    this.afterMove();
  }

  private pause(on: boolean) {
    const g = this.st.game;
    if (!g || g.s.over || g.paused === on) return;
    this.stopping(g, () => (g.paused = on));
    // (a dance waits for the team as it is now: a friend may have taken it over meanwhile)
    const dancer = g.gather && g.s.pending?.k === "scores" ? g.s.pending.dancer : null;
    delete g.gather;
    if (dancer !== null) this.openDance(dancer);
    this.push({ t: on ? "paused" : "resumed" });
  }

  /** The one-phone game, opened again: the time since it was put away (`left`) doesn't count, on its clock
   * or any other. (A paused one's stood still already.) */
  cameBack(left: number) {
    const g = this.st.game;
    if (!g || g.s.over || this.stopped(g) || !(left < this.now)) return;
    this.shiftTimers(g, this.now - left);
    this.dirty = true;
  }

  /** Is the game standing still: paused by the host, or held by a party forfeit? */
  private stopped(g: Game) {
    return g.paused || !!g.forfeit;
  }

  /**
   * Make a change that may stop or restart the game. The clock stops when the first reason to stand
   * still comes (a pause, a forfeit) and starts again when the last one goes; then every timer moves
   * on by the time stood still, once, however the reasons overlapped.
   */
  private stopping(g: Game, change: () => void) {
    const was = this.stopped(g);
    change();
    const is = this.stopped(g);
    if (!was && is) g.pausedAt = this.now;
    else if (was && !is) {
      this.shiftTimers(g, this.now - (g.pausedAt ?? this.now));
      g.pausedAt = null;
    }
  }

  private shiftTimers(g: Game, shift: number) {
    const later = (x: number | null) => (x === null ? null : x + shift);
    g.endsAt = later(g.endsAt);
    g.deadline = later(g.deadline);
    g.silenceUntil = later(g.silenceUntil);
    if (g.slip) g.slip = { ...g.slip, at: g.slip.at + shift, until: g.slip.until + shift };
    g.danceAt = later(g.danceAt ?? null);
    if (g.dancePlan && g.dancePlan.auto !== null) g.dancePlan.auto += shift;
    g.pendingSince += shift;
    if (g.idleFrom !== undefined) g.idleFrom += shift;
    if (g.moveAt !== undefined) g.moveAt += shift;
    if (g.auction) {
      g.auction.endsAt += shift;
      g.auction.botAt += shift;
    }
    if (g.quiz) {
      g.quiz.endsAt += shift;
      g.quiz.botAt += shift;
    }
    if (g.trivia) {
      g.trivia.endsAt += shift;
      g.trivia.revealUntil += shift;
      for (const k of Object.keys(g.trivia.botAt)) g.trivia.botAt[Number(k)] += shift;
    }
    // (time stood still doesn't count toward the next question)
    if (g.triviaAt !== undefined) g.triviaAt += shift;
    if (g.triviaDue) g.triviaDue.at += shift;
    if (g.worldAt != null) g.worldAt += shift;
    if (g.worldHold !== undefined) g.worldHold += shift;
    if (g.drop) g.drop.at += shift;
    if (g.playedAt !== undefined) g.playedAt += shift;
    if (g.movedAt !== undefined) g.movedAt += shift;
    if (g.backAt !== undefined) g.backAt += shift;
    if (g.seenAt !== undefined) g.seenAt += shift;
    for (const t of g.trades) t.createdAt += shift;
    for (const k of Object.keys(g.awaySince)) g.awaySince[Number(k)] += shift;
  }

  private exportSave(): SaveFile {
    const g = this.st.game;
    let game: SaveFile["game"] = null;
    if (g) {
      const { awaySince: _a, covered: _c, trades: _t, forfeit: _f, forfeits: _q, ...rest } = g;
      const now = this.stopped(g) && g.pausedAt ? g.pausedAt : this.now;
      game = {
        ...clone(rest),
        remaining: g.endsAt === null ? null : Math.max(0, g.endsAt - now),
        worldIn: g.worldAt == null ? null : Math.max(0, g.worldAt - now),
      };
    }
    return { v: 1, savedAt: this.now, settings: { ...this.st.settings }, teams: clone(this.st.teams), game };
  }

  // ---------- the running game ----------

  /** Call after anything changed the engine state: log events, notice new decisions, start sub-steps. (`ended`: a person
   * pressed the end of their turn, and has seen what there was to see.) */
  private afterMove(ended = false) {
    const g = this.st.game;
    if (!g) return;
    const s = g.s;
    const now = this.now;
    // Where the team on turn has come to rest in this step, if it landed anywhere: a city, or null for
    // any other space; and whether it's the team's first time there (a new stamp: its landing scene plays).
    let landed: string | null | undefined;
    let firstVisit = false;
    const mover = (s.events ?? []).find((e) => e.t === "roll" || e.t === "move") as { p: number } | undefined;
    const quick = mover && this.quick(mover.p);
    // (and whether anything but the turn's going round came of it: that's to be seen too)
    let came = false;
    const plays = mover ? playMs(s.events!, (s.ps[mover.p]?.turns ?? 0) + (s.turn === mover.p ? 1 : 0), quick) : 0;
    if (plays) {
      g.movedAt = now + plays * this.speed();
      g.backAt = quick ? undefined : g.movedAt + BEAT.pull * this.speed();
    }
    for (const e of s.events ?? []) {
      // (every screen plays a computer's throw as quickly as the table waits for it)
      const q = e.t === "roll" && this.quick(e.p);
      this.push({ t: "game", e: q ? { ...e, q } : e });
      countEvent((g.tally ??= s.ps.map(() => emptyTally())), e);
      // Side events don't make anyone's pending decision stale.
      if (e.t !== "manage" && e.t !== "trade" && e.t !== "bonus" && e.t !== "fine" && e.t !== "world" && e.t !== "drop") g.progress += 1;
      if (e.t !== "turn" && e.t !== "news" && e.t !== "world" && e.t !== "drop") came = true;
      // (every screen plays a throw's ride and landing from now: the turn clock waits for them)
      if (e.t === "roll" || e.t === "move") {
        g.moveAt = now;
        g.playedAt = Math.max(g.playedAt ?? 0, now + this.ms("triviaLand"));
      }
      // (what came out of the suitcases is seen first: a computer's next move waits for it)
      if (e.t === "bags") g.movedAt = Math.max(g.movedAt ?? 0, now + (this.st.hurry ? this.ms("botHurry") * 6 : this.ms("bagsShow")));
      if (e.t === "land" && e.p === s.turn) {
        const sp = E.BOARD[e.at];
        landed = sp.k === "city" && s.ps[e.p].pos === e.at ? sp.id : null;
        firstVisit = false;
      } else if (e.t === "stamp" && e.p === s.turn && e.city === landed) {
        firstVisit = true;
        g.playedAt = Math.max(g.playedAt ?? 0, now + this.ms("landing"));
      }
      else if (e.t === "jail" && e.p === s.turn) landed = null; // (sent to Immigration from wherever it stood)
      this.watch(e);
    }
    if (came) {
      const from = plays ? g.movedAt! : Math.max(now, (s.events ?? []).some((e) => e.t === "bags") ? g.movedAt! : 0);
      const seen = from + (firstVisit && !quick ? DROP.stamp : DROP.after) * this.speed();
      g.seenAt = plays ? seen : Math.max(g.seenAt ?? 0, seen);
    }
    if (ended) g.seenAt = now;
    if (s.events) s.events = [];
    const pd = s.pending;
    const who = pd ? ("who" in pd ? pd.who : pd.k === "scores" ? pd.dancer : -1) : -1;
    const sig = pd ? `${pd.k}|${who}|${g.progress}` : `none|${g.progress}`;
    if (sig !== g.sig) {
      g.sig = sig;
      g.decision += 1;
      g.pendingSince = now;
      g.idleFrom = now;
      g.deadline = null;
      g.silenceUntil = null;
      g.slip = null;
      g.danceAt = null;
      g.dancePlan = null;
      if (pd?.k !== "auction") g.auction = null;
      if (pd?.k !== "quiz") g.quiz = null;
      if (pd?.k === "auction") {
        g.auction = {
          id: this.st.nextId++,
          at: pd.at,
          price: 0,
          leader: null,
          endsAt: now + this.ms("auctionOpen"),
          botAt: now + (this.st.hurry ? 100 : 1000 + this.env.random() * 800) * this.speed(),
          bids: 0,
          out: [],
        };
      } else if (pd?.k === "quiz") {
        g.quiz = {
          id: this.st.nextId++,
          visitor: pd.visitor,
          owner: pd.who,
          item: Math.floor(this.env.random() * QUIZ_ITEMS.length),
          endsAt: now + this.ms("quiz"),
          botAt: now + (1500 + this.env.random() * 1500) * this.speed(),
        };
      } else if (pd?.k === "silence") {
        g.slip = this.slips(pd.who, Math.max(now, g.movedAt ?? 0));
        g.silenceUntil = g.slip ? g.slip.until : now + this.hush(pd.who);
      }
      // (a claim comes up once the token is down and the camera home; the computer waits for it: in fast forward
      // there's none to see)
      else if (pd?.k === "bags") g.movedAt = Math.max(g.movedAt ?? 0, now) + (this.st.hurry && this.botControlled(pd.who) ? 0 : this.ms("bagsUp"));
      else if (pd?.k === "scores") {
        // Rio: every screen plays the dance first, once its team is ready; the judges' time starts when it's over.
        this.openDance(pd.dancer);
      } else if (pd && E.SIMULTANEOUS.has(pd.k)) g.deadline = now + this.ms("vote");
    }
    // A new turn: settle the spectators' bets on the last one and open betting on this one.
    if (!s.over && (!g.bets || g.bets.turns !== s.turns)) {
      this.settleBets();
      g.bets = { turns: s.turns, seat: s.turn, open: true, bets: {}, paidRent: false };
    }
    // …and if a quiz question is still up, the team that was on turn when it came up is one of the
    // waiting teams now: it joins in.
    if (!s.over && g.triviaTurn !== s.turns) {
      g.triviaTurn = s.turns;
      if (g.trivia && !g.trivia.closed) this.joinTrivia(g.trivia);
    }
    // A landing on a city may bring the waiting teams a question about it (see landedOn).
    if (!s.over && landed) this.landedOn(landed, firstVisit);
    // What a landing asks of the table comes before its question. When teams that are waiting have a
    // part in it (an auction, a vote, Rio's dance to watch and score), the question also leaves them
    // time to see how it came out, once the game is back to a team ending its turn or about to throw.
    const due = g.triviaDue;
    if (!s.over && due) {
      if (this.othersBusy(s)) due.busy = true;
      else if (due.busy && !this.busy(s)) {
        due.busy = false;
        due.at = Math.max(due.at, now + this.ms("triviaLand"));
      }
    }
    // …and one that was waiting (for that, or for someone to answer it) comes up when it can: a
    // decision has been made, a turn has passed.
    if (!s.over) this.dueTrivia();
    if (s.over) {
      this.settleBets();
      g.bets = null;
      g.trades = [];
      g.auction = null;
      g.quiz = null;
      g.trivia = null;
      g.triviaDue = null;
    }
    // Drop trade offers that can no longer happen.
    g.trades = g.trades.filter((t) => {
      const ok = E.canTrade(s, t.from, t.to, t.give, t.get);
      if (!ok) this.push({ t: "offer-done", from: t.from, to: t.to, accepted: false, why: "invalid" });
      return ok;
    });
    this.dirty = true;
    // A world event, or a drop, that was waiting for the start of a turn (when its move hasn't to play first).
    if (!s.over && !this.dueWorld()) this.dueDrop();
  }

  /** Room-level reactions to game events: spectator bets and party forfeits. */
  private watch(e: E.GameEvent) {
    const g = this.st.game!;
    if (g.bets) {
      if (e.t === "roll" && e.p === g.bets.seat) g.bets.open = false;
      if (e.t === "rent" && e.p === g.bets.seat) g.bets.paidRent = true;
    }
    if (!this.st.settings.party) return;
    if (e.t === "rent" && e.amount >= 500) this.party(e.p, "rent");
    else if (e.t === "jail") this.party(e.p, "jail");
    else if (e.t === "bankrupt") this.party(e.p, "broke");
    else if (e.t === "rule" && e.city === "seoul" && typeof e.sound === "number" && e.sound >= 0) this.party(e.sound, "sound");
    else if (e.t === "rule" && e.city === "shanghai" && e.right === false) this.party(e.p, "quiz");
  }

  /**
   * A party forfeit, not one of the last few: half the time one about what just happened. It holds
   * the game (every clock stops) until the team has done it and says so, or the host skips it; one
   * that comes up meanwhile waits its turn. (The computer's own teams don't do forfeits.)
   */
  private party(seat: number, why: PartyWhy) {
    const g = this.st.game!;
    if (this.teamAt(seat)?.bot) return;
    const recent = this.st.dares ?? [];
    const all = FORFEITS.map((_, i) => i);
    const own = all.filter((i) => FORFEITS[i].why === why && !recent.includes(i));
    const any = all.filter((i) => !FORFEITS[i].why);
    const fresh = any.filter((i) => !recent.includes(i));
    const pool = own.length && this.env.random() < 0.5 ? own : fresh.length ? fresh : any;
    const dare = pool[Math.floor(this.env.random() * pool.length)];
    this.st.dares = [...recent, dare].slice(-8);
    this.push({ t: "party", seat, why, dare });
    const held: HeldForfeit = { id: this.st.nextId++, seat, why, dare, at: this.now };
    if (g.forfeit) (g.forfeits ??= []).push(held);
    else this.stopping(g, () => (g.forfeit = held));
  }

  /** The forfeit holding the game is over: the next one waiting comes up, or the game goes on. */
  private endForfeit(how: "done" | "skip" | "timeout") {
    const g = this.st.game!;
    const f = g.forfeit;
    if (!f) return;
    this.push({ t: "party-done", seat: f.seat, how });
    const next = g.forfeits?.shift();
    this.stopping(g, () => (g.forfeit = next ? { ...next, at: this.now } : null));
    this.dirty = true;
  }

  private bet(m: Member, yes: boolean) {
    const g = this.st.game;
    if (!g || g.s.over || !g.bets || !g.bets.open) return;
    if (this.seatsFor(m).length && !this.st.settings.hotseat) return this.toast(m.id, "spectatorsOnly");
    if (m.role !== "player") return;
    g.bets.bets[m.id] = yes;
    this.dirty = true;
  }

  private settleBets() {
    const g = this.st.game;
    const b = g?.bets;
    if (!g || !b) return;
    let right = 0;
    let wrong = 0;
    for (const [id, yes] of Object.entries(b.bets)) {
      const m = this.st.members[id];
      if (!m) continue;
      if (yes === b.paidRent) {
        m.score += 1;
        right += 1;
      } else wrong += 1;
    }
    if (right + wrong) this.push({ t: "bets", seat: b.seat, paidRent: b.paidRent, right, wrong });
    g.bets = null;
  }

  private bid(id: string, seat: number, aid: unknown, amount: unknown) {
    const g = this.st.game!;
    const a = g.auction;
    if (!a || a.id !== aid) return this.toast(id, "tooLate");
    if (!isInt(amount)) return;
    const r = this.placeBid(seat, amount);
    if (r !== "ok") this.toast(id, r, { price: a.price });
  }

  private placeBid(seat: number, amount: number): "ok" | "outbid" | "tooPoor" | "youLead" {
    const g = this.st.game!;
    const a = g.auction!;
    if (g.s.ps[seat].out) return "tooPoor";
    if (a.leader === seat) return "youLead";
    const min = a.price === 0 ? 10 : a.price + 10;
    if (amount < min) return "outbid";
    if (amount > g.s.ps[seat].cash) return "tooPoor";
    a.price = amount;
    a.leader = seat;
    a.bids += 1;
    const now = this.now;
    a.endsAt = now + this.ms("auctionStep");
    a.botAt = now + (this.st.hurry ? 100 : 800 + this.env.random() * 700) * this.speed();
    // (whoever bids is in it again)
    a.out = (a.out ?? []).filter((x) => x !== seat);
    a.going = false;
    this.dirty = true;
    return "ok";
  }

  /** Who could still outbid the leader: the people who haven't said they're out and have the money, and the computers that want it that much. */
  private bidders(): { people: number[]; computers: number[]; min: number } {
    const g = this.st.game!;
    const a = g.auction!;
    const min = a.price === 0 ? 10 : a.price + 10;
    const in_ = E.activePlayers(g.s).filter((seat) => seat !== a.leader);
    return {
      min,
      people: in_.filter((seat) => !this.botControlled(seat) && !(a.out ?? []).includes(seat) && g.s.ps[seat].cash >= min),
      computers: in_.filter((seat) => this.botControlled(seat) && E.auctionLimit(g.s, seat, g.brains[seat].style) >= min),
    };
  }

  /** 不要了: a team is out of the auction. */
  private pass(id: string, seat: number, aid: number) {
    const a = this.st.game!.auction;
    if (!a || a.id !== aid) return this.toast(id, "tooLate");
    if (a.leader === seat || a.out?.includes(seat)) return;
    (a.out ??= []).push(seat);
    // (what's left of it needn't wait for the next computer's thinking)
    a.botAt = Math.min(a.botAt, this.now + 250 * this.speed());
    this.dirty = true;
  }

  /**
   * The auction moves on by itself: a computer calls a price; with no person left in it, the computers settle it
   * at once, at the price they'd have got to; and with nobody left at all, it's gone in a moment. True if
   * something happened.
   */
  private auctionStep(): boolean {
    const g = this.st.game!;
    const a = g.auction!;
    const s = g.s;
    const now = this.now;
    if (now >= a.endsAt) {
      E.settleLiveAuction(s, a.leader, a.price);
      this.afterMove();
      return true;
    }
    const { people, computers, min } = this.bidders();
    if (!people.length && !computers.length) {
      if (a.going) return false;
      a.going = true;
      // (a bid that's just been called is seen first)
      a.endsAt = Math.min(a.endsAt, now + (a.leader === null ? 0 : this.st.hurry ? 150 * this.speed() : this.ms("auctionGone")));
      a.botAt = a.endsAt + 1;
      this.dirty = true;
      return true;
    }
    if (now < a.botAt) return false;
    if (!computers.length) {
      a.botAt = a.endsAt + 1;
      return false;
    }
    const limit = (seat: number) => E.auctionLimit(s, seat, g.brains[seat].style);
    const ours = a.leader !== null && this.botControlled(a.leader) ? [...computers, a.leader] : computers;
    if (!people.length && (a.leader === null || ours.length > computers.length)) {
      // Between computers only: whoever would go highest has it, ten over what the next would have paid.
      const order = [...ours].sort((x, y) => limit(y) - limit(x));
      const [top, next] = order;
      const price = Math.max(min, Math.min(Math.floor(limit(top) / 10) * 10, next === undefined ? 10 : Math.floor(limit(next) / 10) * 10 + 10));
      if (top !== a.leader) this.placeBid(top, price);
      else {
        // (the leader has it already, for what it took to shake off the rest)
        a.price = price;
        a.bids += 1;
        this.dirty = true;
      }
      a.going = true;
      a.endsAt = now + (this.st.hurry ? 150 * this.speed() : this.ms("auctionGone"));
      a.botAt = a.endsAt + 1;
      return true;
    }
    const seat = computers[Math.floor(this.env.random() * computers.length)];
    this.placeBid(seat, E.callBid(a.price, limit(seat), this.env.random()));
    return true;
  }

  private answerQuiz(choice: number) {
    const g = this.st.game!;
    const q = g.quiz!;
    const { bin, item } = QUIZ_ITEMS[q.item];
    const right = choice === bin;
    this.push({ t: "quiz", seat: q.visitor, item: q.item, bin, choice: choice >= 0 ? choice : null, right });
    void item;
    E.act(g.s, q.owner, { yes: right });
    this.afterMove();
  }

  /** How long the quiz rests before its next question: between two, or (shorter) from the game's start to its first. */
  private triviaGap() {
    const test = this.st.settings.triviaEvery;
    const every = typeof test === "number" ? test : this.ms("triviaEvery");
    return this.st.game!.triviaAsked.length ? every : Math.min(every, this.ms("triviaFirst"));
  }

  /**
   * The game is busy with what a landing asks of the table (a purchase to decide, an auction, a vote,
   * a card, Rio's dance and its scores): anything but a team ending its turn or about to throw.
   */
  private busy(s: E.GameState) {
    const k = s.pending?.k;
    return !!k && k !== "end" && k !== "roll";
  }

  /** …and people whose turn it isn't have a part in it: they bid, vote, score or answer. */
  private othersBusy(s: E.GameState) {
    const pd = s.pending;
    if (!pd || !this.busy(s)) return false;
    const part = E.SIMULTANEOUS.has(pd.k) ? E.activePlayers(s) : E.whoMustAct(s);
    return part.some((q) => q !== s.turn && !this.botControlled(q));
  }

  /**
   * The team on turn has landed on `city`. If the quiz is on and has rested long enough since its
   * last question, this landing brings one: about this city, once every screen has played the move
   * and stamped the landing (so the question doesn't say where the token is going), and after the
   * landing scene of a team's first visit, which a big screen plays for everyone.
   *
   * One for an earlier landing, on its way or waiting for the table, keeps its place: first come,
   * even when its own team has moved on since (doubles, a card, Immigration): it's about the city
   * that team has just been to. (A newer landing taking it over would put the question off again
   * each time: where teams play fast, it would never come.) Only one that waits for someone to
   * answer it gives way to this landing: by the time someone can, this is the city a team has just
   * landed on.
   */
  private landedOn(city: string, firstVisit = false) {
    const g = this.st.game!;
    if (this.st.settings.trivia === false || g.trivia) return;
    if (g.triviaDue && !g.triviaDue.nobody) return;
    if (this.now - (g.triviaAt ?? g.startedAt) < this.triviaGap()) return;
    g.triviaDue = { city, seat: g.s.turn, at: this.now + this.ms(firstVisit ? "landing" : "triviaLand") };
    this.dirty = true;
  }

  /**
   * The question a landing is owed comes up, if its time has come, the table is free for it and
   * someone is there to answer.
   *
   * Free: what the landing asks of the table is settled (the game is waiting for a team to end its
   * turn or to throw: a question never comes up over an auction, a vote or Rio's dance, see
   * afterMove), and no throw of a team of people is still being played on the screens (a question
   * that had to wait doesn't come up over the next team's move).
   *
   * Someone there: with nobody (only computer teams are waiting: a person playing against the
   * computer is on their own turn; or the people's phones have gone) it waits, and comes up when
   * there is: when that turn is over, most often, so a person alone is asked about the city they
   * have just been to. Meanwhile a newer landing takes its place (see landedOn). On one phone for
   * every team (the one-phone demo) the phone is busy with the move of the people on turn, so there
   * it comes up between two turns, before the next team has thrown, or while a computer team moves.
   */
  private dueTrivia(): boolean {
    const g = this.st.game!;
    const due = g.triviaDue;
    if (!due || this.now < due.at || g.trivia || g.drop || this.now < (g.worldHold ?? 0) || this.stopped(g)) return false;
    const s = g.s;
    const drop = () => {
      g.triviaDue = null;
      this.dirty = true;
      return false;
    };
    // (afterMove calls again when what the table is busy with is settled)
    if (this.busy(s)) return false;
    const people = !this.teamAt(s.turn)?.bot;
    const played = (g.moveAt ?? 0) + this.ms("triviaLand");
    if (people && this.now < played) {
      due.at = played;
      this.dirty = true;
      return false;
    }
    const betweenTurns = s.pending?.k === "roll" && s.ps[s.turn].dbl === 0;
    if (this.st.settings.hotseat && people && !betweenTurns) return false;
    const asked = this.openTrivia(due.city);
    if (asked === "nobody") {
      if (!due.nobody) {
        due.nobody = true;
        this.dirty = true;
      }
      return false;
    }
    drop();
    return asked === "asked";
  }

  /**
   * Ask the teams whose turn it isn't a question about `city`, where a team has just landed
   * (trivia.ts picks it): never one asked already this game, nor the one the city's arrival card
   * answers while a big screen has that card up, and where it can, one the phones it's for haven't
   * been asked before. "nobody": none of the teams waiting has a person with a phone here to answer
   * it. "none": every question about this city has been asked.
   */
  private openTrivia(city: string): "asked" | "nobody" | "none" {
    const g = this.st.game!;
    const s = g.s;
    if (this.st.settings.trivia === false || g.trivia) return "none";
    const eligible = E.activePlayers(s).filter((seat) => seat !== s.turn);
    const members = Object.values(this.st.members);
    const players = members.filter((m) => m.role === "player");
    const askedOf = players.filter((m) => this.seatsFor(m).some((x) => eligible.includes(x)));
    if (!askedOf.some((m) => m.online > 0)) return "nobody";
    const cardShown = members.some((m) => m.role === "screen" && m.online > 0);
    const qid = pickTrivia({ city, asked: g.triviaAsked, cardShown, seen: askedOf.map((m) => m.seen ?? []), random: () => this.env.random() });
    if (!qid) return "none";
    g.triviaAsked.push(qid);
    g.triviaAt = this.now;
    // Everyone here has been asked it now: the next game in this room starts with others.
    for (const m of players) m.seen = [...(m.seen ?? []).filter((x) => x !== qid), qid].slice(-SEEN_KEEP);
    const order = [0, 1, 2];
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(this.env.random() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }
    const now = this.now;
    const botAt: Record<number, number> = {};
    // Only real computer teams answer; the computer covering for absent people doesn't win them money.
    for (const seat of eligible) if (this.teamAt(seat)?.bot) botAt[seat] = now + (2500 + this.env.random() * 5000) * this.speed();
    g.trivia = {
      id: this.st.nextId++,
      qid,
      order,
      eligible,
      answers: {},
      botAt,
      endsAt: now + this.ms("trivia"),
      winner: null,
      closed: false,
      revealUntil: 0,
      skipped: [],
    };
    this.dirty = true;
    return "asked";
  }

  /**
   * A new turn while a question is up: the team that was on turn when it came up is waiting now, so it
   * can answer too, if there's still time to read and answer. (Its phone used to keep showing the
   * question with three answers that did nothing.)
   */
  private joinTrivia(tv: Trivia) {
    const g = this.st.game!;
    if (tv.endsAt - this.now < this.ms("triviaJoin")) return;
    for (const seat of E.activePlayers(g.s)) if (seat !== g.s.turn && !tv.eligible.includes(seat)) tv.eligible.push(seat);
  }

  /** A team answers the quiz; the first right answer wins the prize and closes it. */
  private answerTrivia(seat: number, choice: number) {
    const g = this.st.game!;
    const tv = g.trivia!;
    tv.answers[seat] = choice;
    if (tv.order[choice] === 0 && tv.winner === null) {
      tv.winner = seat;
      E.bonus(g.s, seat, TRIVIA_PRIZE, "trivia");
      this.closeTrivia();
      this.afterMove();
      return;
    }
    // A wrong answer costs a little (never more than the team has).
    const fined = tv.order[choice] !== 0 && E.fine(g.s, seat, TRIVIA_WRONG, "trivia") > 0;
    if (this.triviaDone(tv)) this.closeTrivia();
    if (fined) this.afterMove();
    this.dirty = true;
  }

  /** 这题不答: this phone passes on the question. No charge; a team is done with it once all its phones here have passed. */
  private skipTrivia(m: Member, id: unknown) {
    const g = this.st.game;
    const tv = g?.trivia;
    if (!g || g.s.over || !tv || tv.id !== id || tv.closed || tv.skipped.includes(m.id)) return;
    if (!this.seatsFor(m).some((x) => tv.eligible.includes(x))) return;
    tv.skipped.push(m.id);
    if (this.triviaDone(tv)) this.closeTrivia();
    this.dirty = true;
  }

  /** Every team the question is for has answered, is out of the game, or has passed on it on every phone it has here. */
  private triviaDone(tv: Trivia) {
    const g = this.st.game!;
    return tv.eligible.every((seat) => seat in tv.answers || g.s.ps[seat].out || this.teamSkipped(tv, seat));
  }

  private teamSkipped(tv: Trivia, seat: number) {
    if (this.teamAt(seat)?.bot) return false;
    const phones = Object.values(this.st.members).filter((m) => m.online > 0 && this.seatsFor(m).includes(seat));
    return phones.length > 0 && phones.every((m) => tv.skipped.includes(m.id));
  }

  private closeTrivia() {
    const tv = this.st.game!.trivia!;
    tv.closed = true;
    tv.revealUntil = this.now + this.ms("triviaReveal");
    this.dirty = true;
  }

  // ---------- the turn clock ----------

  /**
   * The turn clock for the decision up now. When the team the game is waiting for does nothing on it
   * for TIMING.idle, everyone sees a countdown of TIMING.idleWarn, and then the computer makes that one
   * move for the team, as it does for a phone that dropped; the team plays its next move itself. It
   * counts from the decision (once a throw's ride and landing or Seoul's silence are over)
   * or the team's last move, whichever is later, and stands still with every other clock in a pause
   * or a party forfeit. None for computer teams (or a team the computer already covers), for
   * decisions with a clock of their own (auctions, votes, Shanghai's quiz, Rio's judges: their time
   * starts when the dance is over, and the dance starts by itself if its team never does, see
   * openDance), or in the one-phone demo.
   */
  private turnClock(g: Game): { seat: number; warnAt: number; at: number } | null {
    const s = g.s;
    const pd = s.pending;
    if (!pd || s.over || this.st.settings.hotseat || E.SIMULTANEOUS.has(pd.k) || pd.k === "quiz" || g.deadline !== null) return null;
    const seat = E.whoMustAct(s)[0];
    if (seat === undefined || this.botControlled(seat)) return null;
    const from = Math.max(
      g.idleFrom ?? g.pendingSince,
      g.moveAt === undefined ? 0 : g.moveAt + this.ms("landing"),
      g.silenceUntil ?? 0,
    );
    const warnAt = from + this.ms("idle");
    return { seat, warnAt, at: warnAt + this.ms("idleWarn") };
  }

  /** Someone on the team the game is waiting for did something (or a phone of theirs came back): the turn clock starts again. */
  private stir(seats: number[]) {
    const g = this.st.game;
    if (!g || g.s.over || !seats.some((x) => E.whoMustAct(g.s).includes(x))) return;
    if ((g.idleFrom ?? 0) >= this.now) return;
    g.idleFrom = this.now;
    this.dirty = true;
  }

  private offer(id: string, from: number, to: unknown, give: unknown, get: unknown) {
    const g = this.st.game!;
    const s = g.s;
    if (!isInt(to) || to === from || !s.ps[to] || s.ps[to].out) return this.toast(id, "cantDoThat");
    if (!validOffer(give) || !validOffer(get) || (emptyOffer(give) && emptyOffer(get))) return this.toast(id, "cantDoThat");
    if (this.inDebt(from) || this.inDebt(to)) return this.toast(id, "noTradeInDebt");
    if (!E.canTrade(s, from, to, give, get)) return this.toast(id, "cantDoThat");
    if (g.trades.filter((t) => t.from === from).length >= 3) return this.toast(id, "tooManyOffers");
    const target = this.teamAt(to)!;
    if (target.bot) {
      // Computer teams answer straight away. (A person's team that dropped off decides when it's back.)
      const style = E.STYLES[target.bot];
      const yes = E.botAcceptsTrade(s, to, get, give, style);
      this.push({ t: "offer", from, to, give, get });
      if (yes && E.trade(s, from, to, give, get)) {
        this.push({ t: "offer-done", from, to, accepted: true });
        return this.afterMove();
      }
      this.push({ t: "offer-done", from, to, accepted: false });
      return;
    }
    g.trades.push({ id: this.st.nextId++, from, to, give, get, createdAt: this.now });
    this.push({ t: "offer", from, to, give, get });
  }

  private offerReply(id: string, mine: number[], tradeId: unknown, accept: boolean) {
    const g = this.st.game!;
    const t = g.trades.find((x) => x.id === tradeId);
    if (!t || !mine.includes(t.to)) return;
    g.trades = g.trades.filter((x) => x !== t);
    if (!accept) {
      this.push({ t: "offer-done", from: t.from, to: t.to, accepted: false });
      return;
    }
    if (this.inDebt(t.from) || this.inDebt(t.to) || !E.trade(g.s, t.from, t.to, t.give, t.get)) {
      this.push({ t: "offer-done", from: t.from, to: t.to, accepted: false, why: "invalid" });
      return this.toast(id, "offerGone");
    }
    this.push({ t: "offer-done", from: t.from, to: t.to, accepted: true });
    this.afterMove();
  }

  private inDebt(seat: number) {
    const pd = this.st.game?.s.pending;
    return !!pd && pd.k === "debt" && pd.who === seat;
  }

  /**
   * How a computer move may trade. A computer team trades directly with other computer teams and
   * sends offers to people's teams (even ones that dropped off: they answer when back). When the
   * computer is only covering for a person's team, it never starts trades for them.
   */
  private tradeHooks(seat: number): E.TradeHooks {
    const g = this.st.game!;
    if (!this.teamAt(seat)?.bot) return { isHuman: () => true, propose: () => {} };
    return {
      isHuman: (other) => !this.teamAt(other)?.bot,
      propose: (from, to, give, get) => {
        if (g.trades.some((t) => t.byBot && t.to === to)) return;
        g.trades.push({ id: this.st.nextId++, from, to, give, get, createdAt: this.now, byBot: true });
        this.push({ t: "offer", from, to, give, get, byBot: true });
      },
    };
  }

  /** The computer makes `seat`'s current decision. */
  private botMove(seat: number) {
    const g = this.st.game!;
    const s = g.s;
    const pd = s.pending!;
    const a = E.decide(s, seat, g.brains, this.tradeHooks(seat));
    // (nothing it could do: it tries again after a while, not at once and for ever)
    if (s.pending === pd && !E.act(s, seat, a) && !E.act(s, seat, E.fallbackAction(s, seat, pd.k))) g.pendingSince = this.now;
    // (one suitcase at a time: the next is thought about from here)
    if (pd.k === "bags") g.pendingSince = this.now;
    this.afterMove();
  }

  // ---------- time ----------

  /** When tick() next needs to run, or null. */
  nextWake(): number | null {
    const times: number[] = [this.st.lastActive + TIMING.roomTtl];
    const g = this.st.game;
    if (g && !g.s.over && g.forfeit && !g.paused) times.push(g.forfeit.at + this.ms("forfeitMax"));
    if (g && !g.s.over && !this.stopped(g)) {
      const s = g.s;
      if (g.endsAt !== null && !g.timeUp) times.push(g.endsAt);
      if (g.auction) {
        times.push(g.auction.endsAt);
        const { people, computers } = this.bidders();
        if (computers.length) times.push(g.auction.botAt);
        else if (!people.length && !g.auction.going) times.push(this.now);
      }
      if (g.quiz) times.push(this.botControlled(g.quiz.visitor) ? Math.min(g.quiz.botAt, g.quiz.endsAt) : g.quiz.endsAt + 1500);
      if (g.deadline !== null) times.push(g.deadline);
      // (one already waiting for someone to answer has no time of its own: a move brings it up)
      if (g.triviaDue && g.triviaDue.at > this.now) times.push(g.triviaDue.at);
      const tv = g.trivia;
      if (tv && !tv.closed) {
        times.push(tv.endsAt);
        for (const [seat, at] of Object.entries(tv.botAt)) if (!(Number(seat) in tv.answers) && !s.ps[Number(seat)].out) times.push(at);
      } else if (tv) times.push(tv.revealUntil);
      const pd = s.pending;
      if (pd && pd.k !== "auction" && pd.k !== "quiz") {
        // (the computer decides nothing while a world event's card is up, or before one that's due has come: woken
        // earlier, a room could only go back to sleep, every few milliseconds for as long as the card was up)
        const after = Math.max(
          g.pendingSince + this.think(pd.k),
          this.clearAt(pd.k),
          g.silenceUntil ?? 0,
          this.danceEnd(g),
          g.worldHold ?? 0,
          this.worldWaits(g) ? (g.playedAt ?? 0) : 0,
          this.dropWaits(g) ? this.seenAt(g) : 0,
        );
        for (const seat of E.whoMustAct(s)) {
          const team = this.teamAt(seat);
          if (!team || team.bot || team.autoplay) times.push(after);
          else if (g.awaySince[seat] !== undefined) times.push(Math.max(after, g.awaySince[seat] + this.ms("takeover")));
        }
        // Seoul, and only computers to keep quiet: one of them makes a sound, or none has.
        if (pd.k === "silence" && g.slip) times.push(g.slip.at);
        // Rio: a dance its team hasn't started starts by itself (at once, if the computer now plays for that team).
        if (pd.k === "scores" && g.dancePlan && g.danceAt == null) {
          if (this.botControlled(pd.dancer)) times.push(this.now);
          else if (g.dancePlan.auto !== null) times.push(g.dancePlan.auto);
        }
      }
      for (const t of g.trades) times.push(t.createdAt + this.ms("offer"));
      // A world event comes at the start of a turn once the last move has played (dueWorld); its card holds the table.
      if (g.worldAt != null && !g.timeUp) {
        const at = Math.max(g.worldAt, g.playedAt ?? 0);
        if (at > this.now) times.push(at);
      }
      if (g.worldHold !== undefined && g.worldHold > this.now) times.push(g.worldHold);
      // …and so does a drop, which is shared out once it's down.
      if (g.drop) times.push(this.dropOver(g));
      else if (this.dropWaits(g)) times.push(this.seenAt(g));
      const clock = this.turnClock(g);
      if (clock) times.push(clock.at);
      // Announce when the computer starts covering for a team that dropped off.
      for (const [seat, since] of Object.entries(g.awaySince))
        if (!g.covered[Number(seat)] && !s.ps[Number(seat)].out) times.push(since + this.ms("takeover"));
    }
    return Math.min(...times);
  }

  /** Is the room abandoned (safe to delete)? */
  expired() {
    return this.now >= this.st.lastActive + TIMING.roomTtl && Object.values(this.st.members).every((m) => m.online === 0);
  }

  /** Do everything that has come due: computer moves, countdowns, the game clock. */
  tick() {
    for (let guard = 0; guard < 500; guard++) if (!this.tickOnce()) break;
    this.announceCover();
  }

  private tickOnce(): boolean {
    const g = this.st.game;
    if (!g || g.s.over) return false;
    const now = this.now;
    // A forfeit nobody closed lets the game go on after a while (the team may have wandered off).
    if (g.forfeit && !g.paused && now >= g.forfeit.at + this.ms("forfeitMax")) {
      this.endForfeit("timeout");
      return true;
    }
    if (this.stopped(g)) return false;
    const s = g.s;
    if (g.endsAt !== null && !g.timeUp && now >= g.endsAt) {
      g.timeUp = true;
      E.endAfterThisRound(s);
      this.push({ t: "timeup" });
      return true;
    }
    const before = g.trades.length;
    g.trades = g.trades.filter((t) => {
      const keep = now < t.createdAt + this.ms("offer");
      if (!keep) this.push({ t: "offer-done", from: t.from, to: t.to, accepted: false, why: "expired" });
      return keep;
    });
    if (g.trades.length !== before) this.dirty = true;
    // A landing's question comes up now that its move has played on every screen.
    if (this.dueTrivia()) return true;
    const tv = g.trivia;
    if (tv && !tv.closed) {
      for (const [k, at] of Object.entries(tv.botAt)) {
        const seat = Number(k);
        if (now < at || seat in tv.answers || s.ps[seat].out) continue;
        // Computer teams know the answer about as often as they sort Shanghai's trash right (55%).
        const right = this.env.random() < 0.55;
        const wrongs = tv.order.map((_, i) => i).filter((i) => tv.order[i] !== 0);
        this.answerTrivia(seat, right ? tv.order.indexOf(0) : wrongs[Math.floor(this.env.random() * wrongs.length)]);
        return true;
      }
      if (now >= tv.endsAt) {
        this.closeTrivia();
        return true;
      }
    } else if (tv && now >= tv.revealUntil) {
      g.trivia = null;
      this.dirty = true;
      return true;
    }
    if (this.dueWorld() || this.dueDrop()) return true;
    if (g.drop && now >= this.dropOver(g)) {
      this.shareDrop();
      return true;
    }
    const pd = s.pending;
    if (!pd) return false;
    if (pd.k === "auction" && g.auction) return this.auctionStep();
    if (pd.k === "quiz" && g.quiz) {
      const q = g.quiz;
      if (this.botControlled(q.visitor) && now >= Math.min(q.botAt, q.endsAt)) {
        // A computer visitor gets it right as often as the step-3 bots did (55%).
        const right = E.decide(s, q.owner, g.brains).yes === true;
        const { bin } = QUIZ_ITEMS[q.item];
        const wrong = [0, 1, 2, 3].filter((b) => b !== bin);
        this.answerQuiz(right ? bin : wrong[Math.floor(this.env.random() * wrong.length)]);
        return true;
      }
      if (now >= q.endsAt + 1500) {
        this.answerQuiz(-1);
        return true;
      }
      return false;
    }
    if (pd.k === "scores" && g.dancePlan && g.danceAt == null) {
      // Rio: the dance waits for its team's Start. Left alone long enough, it starts by itself; and if
      // the computer has taken that team over meanwhile, nobody is there to press: its short dance, now.
      if (this.botControlled(pd.dancer)) {
        g.dancePlan = { len: this.danceBot(), count: 0, short: true, auto: null };
        this.startDance();
        return true;
      }
      if (g.dancePlan.auto !== null && now >= g.dancePlan.auto) {
        this.startDance();
        return true;
      }
      return false;
    }
    const waiting = E.whoMustAct(s);
    if (g.deadline !== null && now >= g.deadline) {
      // Whole-table decision: anyone who hasn't answered gets the default.
      for (const seat of waiting) if (s.pending === pd) E.act(s, seat, E.fallbackAction(s, seat, pd.k));
      this.afterMove();
      return true;
    }
    if (now < g.pendingSince + this.think(pd.k)) return false;
    // (the last token is still walking: the computer decides once it's down, so nobody's turn comes, and
    // no camera goes over to them, in the middle of a walk)
    if (now < this.clearAt(pd.k)) return false;
    // (every screen is showing a world event's card, or one is about to come)
    if (g.worldHold !== undefined && now < g.worldHold) return false;
    if (this.worldWaits(g) || this.dropWaits(g)) return false;
    if (pd.k === "silence" && g.silenceUntil !== null && now < g.silenceUntil && !(g.slip && now >= g.slip.at)) return false;
    if (pd.k === "silence" && g.slip) {
      const { by } = g.slip;
      E.act(s, pd.who, { sound: by });
      // (and the one it was jumps, on every screen)
      if (by !== null) this.jump(by);
      this.afterMove();
      return true;
    }
    if (pd.k === "scores" && this.dancing()) return false;
    for (const seat of waiting) {
      if (this.botControlled(seat)) {
        this.botMove(seat);
        return true;
      }
    }
    // The turn clock ran out: the computer makes this one move for the team.
    const clock = this.turnClock(g);
    if (clock && now >= clock.at) {
      this.push({ t: "idle", seat: clock.seat });
      // (somebody's suitcases: all the way to three alike, not one a minute)
      const bags = pd.k === "bags";
      do this.botMove(clock.seat);
      while (bags && s.pending === pd);
      // (a whole new clock for whatever comes next, even the same decision)
      g.idleFrom = Math.max(g.idleFrom ?? 0, this.now);
      return true;
    }
    return false;
  }

  /** Tell the table when the computer starts or stops covering for a team that dropped off. */
  private announceCover() {
    const g = this.st.game;
    if (!g || g.s.over) return;
    g.seats.forEach((_, seat) => {
      const team = this.teamAt(seat);
      if (!team || team.bot || g.s.ps[seat].out) return;
      const covered = this.botControlled(seat);
      if (!!g.covered[seat] !== covered) {
        g.covered[seat] = covered;
        if (!team.autoplay) this.push({ t: "autoplay", seat, on: covered, why: "away" });
      }
    });
  }

  // ---------- views ----------

  view(id: string): RoomView {
    const st = this.st;
    const m = st.members[id];
    const g = st.game;
    const members = Object.values(st.members).sort((a, b) => a.joinedAt - b.joinedAt);
    const teams: TeamView[] = st.teams.map((t) => {
      const seat = this.seatOf(t.id);
      return {
        id: t.id,
        name: t.name,
        bot: t.bot,
        autoplay: t.autoplay,
        color: t.color,
        members: members.filter((x) => x.team === t.id && x.role === "player").map((x) => x.id),
        seat: seat >= 0 ? seat : null,
        covered: !!g && seat >= 0 && !t.bot && !g.s.over && !g.s.ps[seat].out && this.botControlled(seat),
        held: t.id === st.ownerTeam,
        dice: t.dice ?? "ivory",
      };
    });
    return {
      code: st.code,
      now: this.now,
      phase: !g ? "lobby" : g.s.over ? "over" : "playing",
      you: {
        id,
        name: m?.name ?? "",
        team: m?.team ?? null,
        role: m?.role ?? "player",
        host: st.hostId === id,
        seats: this.seatsFor(m),
        lang: m?.lang ?? "zh",
      },
      hostId: st.hostId,
      table: st.table ?? null,
      places: st.places ?? null,
      settings: {
        mode: st.settings.mode,
        party: st.settings.party,
        news: !!st.settings.news,
        trivia: st.settings.trivia !== false,
        hotseat: st.settings.hotseat,
        cash: st.settings.cash ?? "normal",
        auctions: st.settings.auctions !== false,
        hideCash: !!st.settings.hideCash,
        world: st.settings.world !== false,
        pot: st.settings.pot !== false,
        bags: st.settings.bags !== false,
        drops: st.settings.drops !== false,
      },
      members: members.map((x) => ({ id: x.id, name: x.name, team: x.team, role: x.role, online: x.online > 0, score: x.score, ...(x.deaf ? { deaf: true } : {}) })),
      teams,
      game: g ? this.gameView(g, m) : null,
      hurry: !!st.hurry,
      feed: st.feed.slice(-FEED_SEND),
    };
  }

  private gameView(g: Game, m: Member | undefined): GameView {
    const s = g.s;
    const mine = this.seatsFor(m);
    const pd = s.pending;
    let pending: E.Pending | null = pd;
    let answered: number[] = [];
    let peek: number[] | null = null;
    if (pd) {
      if ("votes" in pd) {
        answered = Object.keys(pd.votes).map(Number);
        pending = { ...pd, votes: {} } as E.Pending;
      } else if ("bids" in pd) {
        answered = Object.keys(pd.bids).map(Number);
        pending = { ...pd, bids: {} } as E.Pending;
      } else if (pd.k === "peek") {
        if (mine.includes(pd.who)) peek = pd.cards;
        pending = { ...pd, cards: [] };
      } else if (pd.k === "bags") {
        // (what's in a case nobody has opened is nobody's to know: -1)
        pending = { ...pd, bags: pd.bags.map((x, i) => (pd.open.includes(i) ? x : -1)) };
      }
    }
    // With the money hidden (更多规则), another team's cash and worth go to this page as -1 until the end.
    const hidden = (seat: number) => !!this.st.settings.hideCash && !s.over && !mine.includes(seat);
    const pub: E.GameState = {
      ...s,
      seed: 0,
      decks: { journey: [], postcard: [] },
      stack: [],
      forced: [],
      events: null,
      log: null,
      pending,
      ps: this.st.settings.hideCash && !s.over ? s.ps.map((p, i) => (hidden(i) ? { ...p, cash: -1 } : p)) : s.ps,
    };
    const q = g.quiz;
    const tv = g.trivia;
    let trivia: TriviaView | null = null;
    if (tv) {
      const Q = TRIVIA_BY_ID.get(tv.qid)!;
      const skipped = !!m && tv.skipped.includes(m.id);
      const mineAnswered = mine.find((x) => x in tv.answers);
      const answerFor = tv.closed || skipped ? undefined : mine.find((x) => tv.eligible.includes(x) && !(x in tv.answers) && !s.ps[x].out);
      trivia = {
        id: tv.id,
        key: tv.qid,
        city: Q.city,
        q: Q.q,
        options: tv.order.map((i) => Q.options[i]),
        endsAt: tv.endsAt,
        open: !tv.closed,
        answerFor: answerFor ?? null,
        mine: mineAnswered === undefined ? null : tv.answers[mineAnswered],
        skipped,
        forYou: mine.some((x) => tv.eligible.includes(x)),
        answered: Object.keys(tv.answers).map(Number),
        winner: tv.winner,
        correct: tv.closed ? tv.order.indexOf(0) : null,
        fact: tv.closed ? Q.fact : null,
        source: tv.closed ? Q.source : null,
      };
    }
    return {
      s: pub,
      seats: g.seats,
      // (while parcels fall, everybody's hands are full)
      mustAct: g.drop || this.dropWaits(g) ? [] : E.whoMustAct(s),
      decision: g.decision,
      startedAt: g.startedAt,
      endsAt: g.endsAt,
      timeUp: g.timeUp,
      paused: g.paused,
      gather: !!g.gather,
      frozenAt: this.stopped(g) ? g.pausedAt : null,
      forfeit: g.forfeit ? { ...g.forfeit, waiting: g.forfeits?.length ?? 0 } : null,
      deadline: g.deadline,
      turnClock: this.turnClock(g),
      silenceUntil: g.silenceUntil,
      alone: !!g.slip,
      auction: g.auction && { id: g.auction.id, at: g.auction.at, price: g.auction.price, leader: g.auction.leader, endsAt: g.auction.endsAt, bids: g.auction.bids, out: g.auction.out ?? [], going: !!g.auction.going },
      quiz: q && { id: q.id, visitor: q.visitor, owner: q.owner, item: q.item, endsAt: q.endsAt },
      trivia,
      trades: g.trades.map((t) => ({ id: t.id, from: t.from, to: t.to, give: t.give, get: t.get, expiresAt: t.createdAt + this.ms("offer"), byBot: t.byBot })),
      answered,
      peek,
      dance:
        g.dancePlan && s.pending?.k === "scores"
          ? { seat: s.pending.dancer, at: g.danceAt ?? null, count: g.dancePlan.count, ms: g.dancePlan.len, short: g.dancePlan.short, auto: g.danceAt == null ? g.dancePlan.auto : null }
          : null,
      drop: g.drop
        ? {
            id: g.drop.id,
            seed: g.drop.seed,
            look: g.drop.look,
            at: g.drop.at,
            pace: this.speed(),
            bots: g.seats.map((_, seat) => (this.botControlled(seat) ? g.drop!.bots[seat] : 0)),
            mine: (m && g.drop.by[m.id]) ?? [],
          }
        : null,
      bets: g.bets && {
        seat: g.bets.seat,
        open: g.bets.open,
        yes: Object.values(g.bets.bets).filter((x) => x).length,
        no: Object.values(g.bets.bets).filter((x) => !x).length,
        mine: m && m.id in g.bets.bets ? g.bets.bets[m.id] : null,
      },
      worth: s.ps.map((_, i) => (hidden(i) ? -1 : E.netWorth(s, i))),
      tally: s.over ? (g.tally ?? null) : null,
    };
  }
}
