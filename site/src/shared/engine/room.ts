import type { T } from "../../i18n";
import {
  INK_BEFORE,
  INK_COLORS,
  INK_ERASER,
  MAX_SEATS,
  ONLINE_GAMES,
  ONLINE_MIN,
  FIRE_AGAIN_MS,
  FIRE_IN_MS,
  FIRE_SAYS,
  THROWS,
  REACTIONS,
  GAME_NOISE,
  isNoise,
  OFFS,
  type Action,
  type ErrorCode,
  type Fx,
  type GameId,
  type NightView,
  type Off,
  type PenaltyKind,
  type RoomEvent,
  type RoomView,
  type SpinScope,
  type Stroke,
  type StrokeOp,
} from "../protocol";
import { maskDanmu } from "../dj/danmu";
import { midnightOk } from "../dj/midnight";
import { EVE_STEPS, EVE_TOLD_MS, eveKey, eveView, FILM_LATE_S, FILM_MOST, FILM_TELLS_MS, isNye, LAMP_CHARS, lampCut, SOON_S, STEP_IN_MS, stepAfter, TEST_FILM_MS, TEST_IN_MS, type EveData, type EveHas, type EveStep } from "../eve";
import { SFX, SFX_TIMES } from "../dj/sfx";
import { freeColor, isHat, SEAT_COLORS, seedColor, type Hat } from "../looks";
import { FEELS, LOUD, READY, STYLES, VOICED, type Feel } from "../loud";
import { needed, VOTE, type VoteData, type VoteView } from "../vote";
import { clean, intIn, num, t, type Api, type GameDef } from "./api";
import { GAMES } from "./games";

/**
 * `fg`: the version of the seat's figure cut out for the stages (0 or missing: none). `owner`: signed
 * in with one of the site owner's accounts, as the rooms server found (`setOwner`); never sent to
 * a phone (the DJ booth's private Lyria test listens to it). `boss`: really one of them (a local run
 * makes everybody an `owner`), so any table is his when he likes, and no host has a say over him.
 * `c`, `h`, `want`: see SeatView.
 */
export type SeatData = { id: string; name: string; on: boolean; at: number; uid?: string; av?: number; ac?: number; fg?: number; fr?: string; watch?: boolean; owner?: boolean; boss?: boolean; c?: number; h?: Hat; want?: GameId; feel?: { f: Feel; until: number } };
/** How a phone asks to look (its hello, or `look`): checked here, never trusted. */
export type Look = { c?: unknown; h?: unknown };
export type Profile = { uid: string; name: string; av: number; ac: number; fg?: number; fr?: string };
export type GameRecord = { game: string; room: string; started: number; ended: number; players: { pid: string; uid?: string; name: string; drinks: number }[] };
export type TimerData = { at: number; key: string; data?: unknown };
export type PenRecord = { id: string; who: string[]; buddy?: string; buddyUsed?: boolean; drank: string[]; at: number };

export type RoomData = {
  code: string;
  host: string;
  seats: SeatData[];
  banned: string[];
  penalty: string;
  /** the same in both languages (RoomView.penaltyBoth) */
  penaltyBoth?: T;
  front: number;
  /** who is known to sit where, as a clock goes round the table (RoomView.placed) */
  placed?: string[];
  /** 报数: who has counted off so far (RoomView.line) */
  line?: string[];
  /** the host is off at a game's own page with the others, and somebody here has the table meanwhile: whose it is again once back */
  lent?: string;
  game: { id: GameId; s: unknown } | null;
  timers: TimerData[];
  pens: PenRecord[];
  strokes: Stroke[];
  /** the game being played now: when it started, how many penalties each seat took, how many matches it won */
  play?: { game: GameId; started: number; tally: Record<string, number>; won?: Record<string, number> } | null;
  /** tonight's record, over every game this table has finished (NightView) */
  night?: NightView;
  /** a big screen opened this table (it can exist before anyone sits down) */
  tv?: { id: string; at: number } | null;
  /** big screens connected right now */
  screens?: number;
  /** none of them can be heard (setMute) */
  mute?: boolean;
  /** what the host has turned off for everybody (RoomView.off). `hush`: a table stored before 2027-01-02, both */
  off?: Off;
  hush?: boolean;
  /** 禁言: who the host keeps quiet, as long as the table lasts (getting up and sitting down again changes nothing) */
  quiet?: string[];
  /** 零点节目, on New Year's Eve (shared/eve.ts) */
  eve?: EveData;
  /** 投票请离桌, while it is on (shared/vote.ts); and whom the table has let stay, until when nobody asks about them again */
  vote?: VoteData;
  spared?: Record<string, number>;
  v: number;
  seq: number;
  created: number;
  touched: number;
  /** when somebody last did something here, or a game went on with somebody there: a phone that only wakes up isn't playing (`over`) */
  played?: number;
};

export interface Host {
  now(): number;
  rand(): number;
  /** local runs only: a new year's midnight on any day (the DJ booth's countdown, checked before it comes) */
  anyDay?: boolean;
}

export type Output = {
  /** Room state changed: persist and send fresh views to everyone. */
  changed: boolean;
  /**
   * Changed, but only in a way that can wait for the next save (a 🔥 tap, which comes many times a
   * minute): send fresh views now, keep it in storage with the next save.
   */
  light: boolean;
  /** Persist only (drawing finished a stroke). */
  persist: boolean;
  /** Nothing to send, and no hurry: store it with the next save, or after a while (how often someone cheered). */
  soon: boolean;
  events: RoomEvent[];
  /** Drawing ops to relay to everyone except `from`. */
  relay: { op: StrokeOp; from: string }[];
  /** Everyone should reload the full stroke list (cleared). */
  strokesReset: boolean;
  /** Players removed by the host: close their sockets. */
  kicked: string[];
  /** ...this one of them by the table's own vote */
  voted?: string;
  /** Finished games to write into the players' histories. */
  records: GameRecord[];
};

/** Nobody has played here for so long, and nobody is here: the table is over (Steve, 2026-12-25: 「这个桌子没有玩超过五小时后就可以关闭了」). */
const OVER_AFTER = 5 * 3600_000;
/** Nobody has been here for so long: the table's clocks stand still, and go on from there when somebody is again. */
const STILL_AFTER = 10 * 60_000;
const HOST_GRACE = 25_000;
/** A seat left by 回大厅 is kept this long, as if its phone had only dropped: sometimes it was a slip (Steve, 2026-12-24). */
const LEAVE_GRACE = 30_000;
/** 报数: every phone waits for the next one to say so this long; then the host has wandered off, and nobody waits any more */
const COUNT_MS = 75_000;
/** What the host has a hand on, or has only just put at the front, stays there this long before somebody's 想玩 turns the table. */
const HANDS_OFF = 4000;
/** And one person's 想玩 turns it this often at most, however quickly they change their mind. */
const WISH_EVERY = 1500;
/** Coordinates (two per point) kept for one drawing: about 240 KB of JSON at most. */
const MAX_INK = 40_000;
const REUSE_AFTER = 10 * 60_000;
const N_LOBBY = ONLINE_GAMES.length;
/** a game shorter than this was opened by mistake: it isn't in tonight's record */
const NIGHT_MIN_MS = 20_000;
const NIGHT_GAMES = 60;
const NIGHT_PEOPLE = 40;
/** phones kept quiet, at most (the latest): many more than a table seats */
const QUIET_MOST = 60;

const BUDDY_NOTE: T = t("陪酒：谢谢老板！", "Drinking buddy: thank you, boss!");
const BUDDY_NOTE_CUSTOM: T = t("陪罚：谢谢老板！", "Penalty buddy: thank you, boss!");

/**
 * Player ids become keys in the games' score and vote maps, so they are plain letters, digits,
 * "-" and "_", and never a name that objects already have ("constructor", "__proto__", ...).
 */
export function validPid(pid: unknown): pid is string {
  return typeof pid === "string" && /^[A-Za-z0-9_-]{1,48}$/.test(pid) && !(pid in Object.prototype);
}

/** A place in a list, as a phone says it: one a newer phone knows and this room doesn't is none. */
const placeIn = (list: readonly unknown[], i: unknown) => (typeof i === "number" && Number.isInteger(i) && i >= 0 && i < list.length ? i : null);

/** Names compared as a table hears them: any case, full-width or not, spaces squeezed. */
const nameKey = (n: string) => n.normalize("NFKC").replace(/\s+/g, " ").trim().toLowerCase();

/**
 * The name a seat goes by: the one asked for, unless someone else at the table already has it
 * (in any case, or in full-width letters); then "Steve 2", "Steve 3"... so turns, votes and
 * penalties never leave a table guessing which Steve. Still 14 characters at most.
 */
export function uniqueName(seats: { id: string; name: string }[], pid: string, name: string): string {
  const taken = new Set(seats.filter((s) => s.id !== pid).map((s) => nameKey(s.name)));
  if (!taken.has(nameKey(name))) return name;
  const chars = Array.from(name);
  for (let n = 2; n <= MAX_SEATS + 1; n++) {
    const tail = ` ${n}`;
    const next = chars.slice(0, 14 - tail.length).join("").trimEnd() + tail;
    if (!taken.has(nameKey(next))) return next;
  }
  return name;
}

function blankOut(): Output {
  return { changed: false, light: false, persist: false, soon: false, events: [], relay: [], strokesReset: false, kicked: [], records: [] };
}

export function freshRoom(code: string, now: number): RoomData {
  return {
    code,
    host: "",
    seats: [],
    banned: [],
    penalty: "",
    front: 0,
    game: null,
    timers: [],
    pens: [],
    strokes: [],
    v: 0,
    seq: 0,
    created: now,
    touched: now,
    played: now,
    // (a code that is used again: nothing of the table before it is still being voted on)
    vote: undefined,
    spared: undefined,
  };
}

/**
 * The whole table, as pure logic. The Durable Object (or a test) owns the IO:
 * it calls these methods, then reads `flush()` to persist, broadcast views and relay events.
 */
export class RoomEngine {
  private out: Output = blankOut();
  private lastReact = new Map<string, number>();
  private lastLady = 0;
  private lastPoke = new Map<string, number>();
  private lastWish = new Map<string, number>();
  /** when each of them last asked for a vote */
  private lastAsk = new Map<string, number>();
  /** until then the table is the host's: a hand of theirs is on it, or they have only just turned it (in memory only) */
  private theirs = 0;
  /** phones with 叫人 open, and since when */
  private calling = new Map<string, number>();
  private lastSpark = new Map<string, number>();
  /** when somebody's next 弹幕, sound or mood may come, and when each voice and sound was last heard here */
  private nextLoud = new Map<string, number>();
  private heard = new Map<string, number>();
  /** when the next fireworks may start (kept in memory only: nothing is lost with it) */
  private nextFire = 0;
  private lastTurn = 0;
  /** the game action being run asked to be light (see Output.light) */
  private lightAct = false;
  /** the game action being run changed nothing to send now (see Api.quiet) */
  private quietAct = false;
  /** what is going on now is somebody playing, not a phone waking up or dropping off (RoomData.played) */
  private playing = false;
  /** what is going on now is the table's own clock */
  private ticked = false;

  constructor(
    public d: RoomData,
    private h: Host,
  ) {
    // a table stored before seats had colours
    for (const s of d.seats) s.c ??= freeColor(this.colorsBut(s.id), s.uid ? (s.ac ?? 0) : seedColor(s.id));
    // ... or before lines and sounds were two things
    if (d.hush) d.off ??= { say: true, sound: true };
    delete d.hush;
    // ... or left in the middle of a game the site no longer has: back to the lobby
    if (d.game && !GAMES[d.game.id as GameId]) d.game = null;
  }

  /** The colours of everyone at the table but this one. */
  private colorsBut(pid: string) {
    return this.d.seats.flatMap((s) => (s.id !== pid && s.c !== undefined ? [s.c] : []));
  }

  flush(): Output {
    const o = this.out;
    this.out = blankOut();
    if (this.playing && (o.changed || o.light || o.persist || o.events.length || o.relay.length)) this.d.played = this.h.now();
    this.playing = false;
    if (o.changed) o.light = false;
    if (o.changed || o.light) {
      this.d.v += 1;
      // (what its own clocks do with nobody there, nobody has done)
      if (!this.ticked || !this.empty) this.d.touched = this.h.now();
    }
    this.ticked = false;
    return o;
  }

  get exists() {
    return (this.d.seats.length > 0 || !!this.d.tv) && !this.over;
  }

  /** When the table is over, if nobody plays until then. (one stored before 2026-12-25 only knows when anything last changed) */
  get overAt() {
    return (this.d.played ?? this.d.touched) + OVER_AFTER;
  }

  /**
   * The table is over: nobody has played for five hours, and neither a phone nor a big screen is here. A phone that
   * wakes up on the table's page and goes back to sleep kept it alive for days, and the home page went on offering it.
   */
  get over() {
    return this.h.now() >= this.overAt && this.empty;
  }

  /** Nobody is here: neither a phone nor a big screen. */
  private get empty() {
    return !this.onlineCount() && !(this.d.screens ?? 0);
  }

  onlineCount() {
    return this.d.seats.filter((s) => s.on).length;
  }

  /* ---------------- seats ---------------- */

  hello(pid: string, rawName: string, create: boolean, who?: Profile | null, look?: Look | null): ErrorCode | null {
    const d = this.d;
    const now = this.h.now();
    const name = clean(rawName, 14) || "?";
    if (!validPid(pid)) return "bad";
    if (d.banned.includes(pid)) return "kicked";

    if (create) {
      const others = d.seats.filter((s) => s.id !== pid);
      const busy = !this.over && (others.some((s) => s.on) || (others.length > 0 && now - d.touched < REUSE_AFTER));
      if (busy) return "exists";
      if (this.over || !d.seats.some((s) => s.id === pid)) {
        // a new table (or an abandoned one being reused)
        const code = d.code;
        Object.assign(d, freshRoom(code, now));
      }
    } else if (!this.exists) {
      return "no-room";
    }

    let seat = d.seats.find((s) => s.id === pid);
    let back = false;
    if (!seat) {
      if (d.seats.length >= MAX_SEATS) return "full";
      seat = { id: pid, name: uniqueName(d.seats, pid, name), on: true, at: now };
      this.playing = true;
      if (who) Object.assign(seat, { uid: who.uid, av: who.av, ac: who.ac, fg: who.fg ?? 0, fr: who.fr });
      // the colour this phone wore last time, or its account's, if nobody here has it
      seat.c = freeColor(this.colorsBut(pid), intIn(look?.c, 0, SEAT_COLORS.length - 1) ?? who?.ac ?? seedColor(pid));
      if (isHat(look?.h)) seat.h = look.h;
      d.seats.push(seat);
      // (someone who left and sits down again may have taken another chair)
      if (d.placed) d.placed = d.placed.filter((id) => id !== pid);
      this.event({ k: "join", pid });
      const g = this.gameDef();
      if (g && d.game) g.def.join?.(d.game.s, pid, this.api());
    } else {
      // (back within the half minute after 回大厅: they never left)
      this.clearTimer(`leave:${pid}`);
      back = !seat.on;
      seat.on = true;
      seat.name = uniqueName(d.seats, pid, name);
      if (who) Object.assign(seat, { uid: who.uid, av: who.av, ac: who.ac, fg: who.fg ?? 0, fr: who.fr });
      else if (seat.uid) Object.assign(seat, { uid: undefined, av: undefined, ac: undefined, fg: undefined, fr: undefined });
    }
    if (!d.host || !d.seats.some((s) => s.id === d.host)) {
      d.host = pid;
      this.letSpeak(pid);
    }
    if (back) this.takeBack(pid);
    if (pid === d.host) this.clearTimer("host-away");
    else this.hostAway();
    if (back) {
      this.presence(pid, true);
      this.voteHeard(pid);
    }
    this.out.changed = true;
    return null;
  }

  /**
   * A phone the table doesn't know, sitting down with the name of a seat whose phone has dropped,
   * or signed in to the same account as one: it's that person back, on another browser or on a
   * phone that forgot this table (a private tab, WeChat's own browser, a tab the phone closed). They
   * get their own seat back, game and all, instead of a second one called "Ashley 2" (Steve
   * 2026-11-23). Only a seat nobody is using; a seat with an account goes only to that account.
   * Returns the seat's id, for the phone to say hello as (worker/index.ts sends `adopt`).
   */
  claim(pid: string, rawName: string, create: boolean, who?: Profile | null): string | null {
    const d = this.d;
    if (create || !this.exists || !validPid(pid) || d.banned.includes(pid) || d.seats.some((s) => s.id === pid)) return null;
    const away = d.seats.filter((s) => !s.on);
    if (who?.uid) {
      const mine = away.find((s) => s.uid === who.uid);
      if (mine) return mine.id;
    }
    const k = nameKey(clean(rawName, 14));
    if (!k) return null;
    const same = away.find((s) => nameKey(s.name) === k && (!s.uid || s.uid === who?.uid));
    return same && !d.banned.includes(same.id) ? same.id : null;
  }

  /** Said to the table: someone sat down there (a seat its own person took again on another phone, too). */
  satDown(pid: string) {
    this.event({ k: "join", pid });
  }

  /**
   * Whether a phone that knows a seat's id but not its key (worker/index.ts) is still plainly the
   * person who sat there, by `claim`'s own rule: the seat's phone has dropped, and it's the same
   * account, or (a seat without one) the same name.
   */
  sameSitter(pid: string, rawName: string, who?: Profile | null): "account" | "name" | null {
    const s = this.d.seats.find((x) => x.id === pid);
    if (!s || s.on) return null;
    if (s.uid) return s.uid === who?.uid ? "account" : null;
    const k = nameKey(clean(rawName, 14));
    return k && nameKey(s.name) === k ? "name" : null;
  }

  /**
   * The host's phone is away (locked, or off at another game's page): if it stays away for a while,
   * the table passes to a player who is here. Started when the host drops, and again whenever
   * someone arrives or comes back while the host is still away (the clock may have run out with
   * nobody here to take over: everyone was off at 到此一游 or 藏在人群里).
   */
  private hostAway() {
    const d = this.d;
    const cur = d.seats.find((s) => s.id === d.host);
    if (!cur || cur.on || d.timers.some((x) => x.key === "host-away")) return;
    this.setTimer("host-away", this.h.now() + HOST_GRACE);
  }

  /**
   * Back from a game's own page (到此一游, 藏在人群里, 一起跳, 抓紧了), where the host was playing with the others: with ten
   * at a table and six in the game somebody had stayed here, and after the grace period had the table. It is the
   * host's again. (Merely away, a locked phone, it stays with whoever took it: 换主人 in docs/briefs/rooms.md.)
   */
  private takeBack(pid: string) {
    const d = this.d;
    if (d.lent !== pid) return;
    delete d.lent;
    if (d.host !== pid) this.crown(pid);
  }

  /** The table is theirs from now on, and every phone hears so. Whoever was to be quiet may speak again: it's their table. */
  private crown(pid: string) {
    this.d.host = pid;
    this.letSpeak(pid);
    this.clearTimer("host-away");
    this.event({ k: "host", pid });
    this.hostAway();
    this.out.changed = true;
  }

  /** 禁言: does the host keep them quiet? */
  isQuiet(pid: string) {
    return !!this.d.quiet?.includes(pid);
  }
  private letSpeak(pid: string) {
    if (!this.isQuiet(pid)) return;
    this.d.quiet = this.d.quiet!.filter((id) => id !== pid);
    this.out.changed = true;
  }

  /**
   * Who takes the table from a host who is gone: a player who is here (sooner one who isn't kept quiet), else
   * (the host left the table for good, `forGood`) a player who is away, then someone who only watches. A seat that
   * just watches is never chosen while the host is merely away: it may be the phone mirrored to
   * the TV, and it would leave the table the moment it opened a game's big screen.
   */
  private nextHost(forGood: boolean): SeatData | undefined {
    const others = this.d.seats.filter((s) => s.id !== this.d.host);
    const players = others.filter((s) => !s.watch);
    const here = players.filter((s) => s.on);
    return here.find((s) => !this.isQuiet(s.id)) ?? here[0] ?? (forGood ? players[0] ?? others.find((s) => s.on) ?? others[0] : undefined);
  }

  /**
   * A big screen (a TV or a computer) shows the table: no seat, no say in the game. It can open
   * a fresh table, with a game queued up front; the first phone to sit down hosts.
   */
  screenHello(sid: string, create: boolean, game?: string): ErrorCode | null {
    const d = this.d;
    const now = this.h.now();
    if (!validPid(sid)) return "bad";
    if (d.banned.includes(sid)) return "kicked";
    if (create && d.tv?.id !== sid) {
      const busy = d.seats.some((s) => s.on) || (d.seats.length > 0 && now - d.touched < REUSE_AFTER) || (d.screens ?? 0) > 0;
      if (busy) return "exists";
      Object.assign(d, freshRoom(d.code, now));
      d.tv = { id: sid, at: now };
      const gi = ONLINE_GAMES.indexOf(game as GameId);
      if (gi >= 0) d.front = gi;
      // a game the screen runs by itself (the DJ booth) is on before anyone sits down
      if (gi >= 0 && GAMES[game as GameId]?.auto) this.startGame(game as GameId);
    } else if (!create && !this.exists) {
      return "no-room";
    }
    this.out.changed = true;
    return null;
  }

  /** How many big screens are watching (the phones go quiet and point at the TV). `gone`: the one whose line just closed. */
  setScreens(n: number, gone?: string) {
    if ((this.d.screens ?? 0) !== n) {
      this.d.screens = n;
      this.out.changed = true;
    }
    const def = gone && this.d.game ? this.gameDef()?.def : null;
    if (def?.screenGone) {
      def.screenGone(this.d.game!.s, gone!, this.api());
      this.out.changed = true;
    }
  }

  /** Whether nothing can be heard from any big screen here: they say so themselves (worker/index.ts counts them, and the phones that are one). */
  setMute(on: boolean) {
    if (!!this.d.mute === on) return;
    this.d.mute = on || undefined;
    this.out.changed = true;
  }

  /** Whether this table's big screen can show another table instead: there is one (else "screen"), and nobody is at the table it shows (else "taken"; who was there last week doesn't count). */
  get handOver(): "ok" | "taken" | "screen" {
    return !(this.d.screens ?? 0) ? "screen" : this.onlineCount() ? "taken" : "ok";
  }

  /** Whether a seat is signed in with one of the site owner's accounts (the rooms server checks), and `boss`, whether it truly is (SeatData). */
  setOwner(pid: string, owner: boolean, boss = owner) {
    const seat = this.d.seats.find((s) => s.id === pid);
    if (!seat || (!!seat.owner === owner && !!seat.boss === boss)) return;
    if (owner) seat.owner = true;
    else delete seat.owner;
    if (boss) seat.boss = true;
    else delete seat.boss;
    if (boss) this.letSpeak(pid);
    // (it was somebody like the others they were voting on)
    if (boss && this.d.vote?.who === pid) this.voteOver("gone");
    this.out.changed = true;
  }

  setOnline(pid: string, on: boolean) {
    const seat = this.d.seats.find((s) => s.id === pid);
    if (!seat || seat.on === on) return;
    seat.on = on;
    if (on) this.takeBack(pid);
    if (!on && pid === this.d.host) this.setTimer("host-away", this.h.now() + HOST_GRACE);
    if (on && pid === this.d.host) this.clearTimer("host-away");
    if (on && pid !== this.d.host) this.hostAway();
    this.presence(pid, on);
    this.voteHeard(on ? pid : "");
    this.out.changed = true;
  }

  /** The game in play hears when a phone drops or comes back (a turn it waits on can stop waiting). */
  private presence(pid: string, on: boolean) {
    const g = this.gameDef();
    if (g && this.d.game) g.def.presence?.(this.d.game.s, pid, on, this.api());
    this.recount();
  }

  /**
   * The site owner takes someone off the table (from the back office): their seat goes, as if
   * they had left, and banned, they can't sit at this table again.
   */
  adminKick(pid: string, ban: boolean): boolean {
    const d = this.d;
    if (ban && validPid(pid) && !d.banned.includes(pid)) d.banned.push(pid);
    if (!d.seats.some((s) => s.id === pid)) return false;
    const g = this.gameDef();
    d.seats = d.seats.filter((s) => s.id !== pid);
    if (g && d.game) g.def.leave?.(d.game.s, pid, this.api());
    this.out.kicked.push(pid);
    this.event({ k: "left", pid });
    this.voteHeard();
    this.handOn(pid);
    if (!d.seats.length && d.game && !this.screenRun()) {
      this.finishPlay();
      d.game = null;
      this.clearGameTimers();
    }
    this.out.changed = true;
    return true;
  }

  /* ---------------- 投票请离桌 (shared/vote.ts) ---------------- */

  /** `by` asks the table whether `who` should leave it. */
  private askVote(by: SeatData, pid: unknown) {
    const d = this.d;
    const now = this.h.now();
    const who = d.seats.find((s) => s.id === pid);
    if (!who || who === by || (who.boss && !by.boss) || by.watch || d.vote || now < (d.spared?.[who.id] ?? 0) || now - (this.lastAsk.get(by.id) ?? -Infinity) < VOTE.askMs) return;
    const others = this.players().filter((s) => s !== who);
    // (somebody who is here isn't sent off by one other person: that is the host's to do)
    if (who.on && others.filter((s) => s.on).length < 2) return;
    this.lastAsk.set(by.id, now);
    d.vote = { n: ++d.seq, who: who.id, by: by.id, can: others.map((s) => s.id), yes: [by.id], no: [], until: now + VOTE.ms, ...(who.on ? {} : { away: true as const }) };
    this.setTimer("vote", d.vote.until);
    this.event({ k: "vote", pid: who.id, by: by.id });
    this.out.changed = true;
    this.voteHeard();
  }

  /** Who of those asked is here to answer now (a phone that was asleep and woke up, too), or has answered. */
  private voters(v: VoteData) {
    return this.players().filter((s) => v.can.includes(s.id) && (s.on || v.yes.includes(s.id) || v.no.includes(s.id))).map((s) => s.id);
  }

  /** Somebody has answered, come (`back`) or gone: is it settled? */
  private voteHeard(back = "") {
    const v = this.d.vote;
    if (!v) return;
    if (!this.d.seats.some((s) => s.id === v.who)) return this.voteOver("gone");
    if (v.away && v.who === back) return this.voteOver("back");
    const voters = this.voters(v);
    const need = needed(voters.length);
    const say = (list: string[]) => list.filter((id) => voters.includes(id)).length;
    if (say(v.yes) >= need) this.voteOver("out");
    else if (say(v.no) > voters.length - need) this.voteOver("stays");
  }

  private voteOver(how: "out" | "stays" | "back" | "gone") {
    const d = this.d;
    const v = d.vote;
    if (!v) return;
    delete d.vote;
    this.clearTimer("vote");
    this.out.changed = true;
    if (how === "gone") return;
    if (how === "out") {
      this.out.kicked.push(v.who);
      this.out.voted = v.who;
      return this.goodbye(v.who, true);
    }
    const now = this.h.now();
    if (how === "stays") d.spared = { ...Object.fromEntries(Object.entries(d.spared ?? {}).filter(([, until]) => until > now)), [v.who]: now + VOTE.spareMs };
    this.event({ k: "stays", pid: v.who, ...(how === "back" ? { back: true as const } : {}) });
  }

  private voteView(v: VoteData): VoteView {
    const voters = this.voters(v);
    const answered = (id: string) => v.yes.includes(id) || v.no.includes(id);
    return { n: v.n, who: v.who, by: v.by, yes: v.yes.filter((id) => voters.includes(id)).length, need: needed(voters.length), can: voters, voted: voters.filter(answered), until: v.until };
  }

  /** Off the table on purpose: the seat goes, the game hears of it, and a host hands the table on. */
  private goodbye(pid: string, voted = false) {
    const d = this.d;
    const g = this.gameDef();
    d.seats = d.seats.filter((s) => s.id !== pid);
    if (g && d.game) g.def.leave?.(d.game.s, pid, this.api());
    this.recount();
    this.event({ k: "left", pid, ...(voted ? { voted: true as const } : {}) });
    this.handOn(pid);
    // the last one out ends the game, except one a big screen runs (the DJ booth plays on)
    if (!d.seats.length && !this.screenRun()) {
      this.finishPlay();
      d.game = null;
      this.clearGameTimers();
    }
    this.voteHeard();
  }

  /** Whoever has just left for good had the table: somebody else has it now. */
  private handOn(pid: string) {
    if (this.d.host !== pid) return;
    const next = this.nextHost(true);
    if (next) return this.crown(next.id);
    this.d.host = "";
    this.clearTimer("host-away");
  }

  /* ---------------- actions ---------------- */

  act(pid: string, a: Action) {
    const d = this.d;
    const seat = d.seats.find((s) => s.id === pid);
    if (!seat || !a || typeof a !== "object") return;
    const host = pid === d.host;
    // (the invitation's page says by itself that it is open: a lone phone waking up on it isn't playing either)
    this.playing = a.a !== "leave" && a.a !== "call";
    // (禁言: however it is sent, it goes nowhere)
    if (isNoise(a) && this.isQuiet(pid)) return;
    switch (a.a) {
      case "spin": {
        if (a.scope === "lobby") {
          if (!host || d.game) return;
          const index = intIn(a.index, 0, N_LOBBY - 1);
          const duration = num(a.duration, 0.2, 6.5);
          const delta = num(a.delta, -4000, 4000);
          if (index === null || duration === null || delta === null) return;
          d.front = index;
          this.theirs = this.h.now() + duration * 1000 + HANDS_OFF;
          this.event({ k: "spin", scope: "lobby", by: pid, index, delta, duration });
          this.out.changed = true;
          return;
        }
        // in-game spins go to the game
        this.gameAct(pid, { x: "spin", index: a.index, delta: a.delta, duration: a.duration, scope: a.scope });
        return;
      }
      case "start": {
        // (a second tap on the lobby's Start, or one sent again after a reconnect, would deal the
        // game that has just begun all over again)
        if (!host || d.game?.id === a.game || !(a.game in GAMES)) return;
        if (this.players().length < ONLINE_MIN[a.game]) return;
        this.startGame(a.game);
        return;
      }
      case "end": {
        if (!host || !d.game) return;
        this.finishPlay();
        d.game = null;
        this.clearGameTimers();
        d.strokes = [];
        this.out.strokesReset = true;
        this.out.changed = true;
        return;
      }
      case "watch": {
        // just watching: still at the table, out of the games (no turns, no penalties); the phone
        // shows the big screen's view. Anyone for themselves, the host for anyone.
        const target = d.seats.find((x) => x.id === (a.pid ?? pid));
        if (!target || (target.id !== pid && !host) || !!target.watch === !!a.on) return;
        target.watch = !!a.on || undefined;
        const g = this.gameDef();
        if (g && d.game) {
          if (a.on) g.def.leave?.(d.game.s, target.id, this.api());
          else g.def.join?.(d.game.s, target.id, this.api());
        }
        this.recount();
        this.out.changed = true;
        return;
      }
      case "kick": {
        // off the table, not shut out: the code still lets them back in (Steve 2026-11-23); the
        // site owner's kick from the back office is the one that can ban (adminKick)
        if (!host || a.pid === pid) return;
        const target = d.seats.find((s) => s.id === a.pid);
        if (!target || (target.boss && !seat.boss)) return;
        const g = this.gameDef();
        d.seats = d.seats.filter((s) => s.id !== a.pid);
        if (g && d.game) g.def.leave?.(d.game.s, a.pid, this.api());
        this.recount();
        this.out.kicked.push(a.pid);
        this.event({ k: "left", pid: a.pid });
        this.voteHeard();
        this.out.changed = true;
        return;
      }
      case "vote": {
        this.askVote(seat, a.pid);
        return;
      }
      case "ballot": {
        const v = d.vote;
        if (!v || v.n !== a.n || !v.can.includes(pid) || (a.yes === true ? v.yes : v.no).includes(pid)) return;
        const rest = (list: string[]) => list.filter((id) => id !== pid);
        v.yes = a.yes === true ? [...v.yes, pid] : rest(v.yes);
        v.no = a.yes === true ? rest(v.no) : [...v.no, pid];
        this.out.changed = true;
        this.voteHeard();
        return;
      }
      case "leave": {
        // a player gives up their seat (not banned: the link still works later). With `hold` it is theirs a little
        // longer, their part in the game and the table they host with it; the phone hangs up right after, so the
        // others see them away (hello takes the seat back, due() lets it go)
        if (a.hold) this.setTimer(`leave:${pid}`, this.h.now() + LEAVE_GRACE);
        else this.goodbye(pid);
        this.out.changed = true;
        return;
      }
      case "makeHost": {
        if (!host || !d.seats.some((s) => s.id === a.pid)) return;
        this.crown(a.pid);
        return;
      }
      case "takeHost": {
        // the site owner, at anybody's table (Steve, 2027-01-01: 「我这个号有绝对的权限，如果我不是房主后，我可以抢回来」)
        if (host || !seat.boss) return;
        delete d.lent;
        this.crown(pid);
        return;
      }
      case "quiet": {
        // 禁言 (Steve, 2027-01-01: 「房主也可以去禁言某个玩家比如不让他发弹幕音效之类的」)
        const target = d.seats.find((s) => s.id === a.pid);
        if (!host || !target || target === seat || (target.boss && !seat.boss) || this.isQuiet(target.id) === !!a.on) return;
        if (!a.on) return this.letSpeak(target.id);
        d.quiet = [...(d.quiet ?? []), target.id].slice(-QUIET_MOST);
        delete target.feel;
        this.out.changed = true;
        return;
      }
      case "sit": {
        // everyone where they really sit, for this game and those after it: the seats are put in that
        // order, and turns, rings and rounds all go by it. Never under a game that isn't ready for it
        const list: unknown[] = Array.isArray(a.order) ? a.order : [];
        const here = this.players();
        if (!host || list.length !== here.length || !here.every((s) => list.includes(s.id)) || !this.mayMove()) return;
        this.uncount();
        this.sit(here.map((s) => s.id).sort((p, q) => list.indexOf(p) - list.indexOf(q)), true);
        return;
      }
      /* 报数 (Jan 1; Steve, after a party: 左边右边都很不明确): everybody says "here" in turn, on their own phone, each on the right of
         the one before, and the table sits as the room does, in every game from then on. The host starts it, may say it for
         somebody who isn't holding their phone, and may leave it at that */
      case "line": {
        if (!host) return;
        if (a.on === false) this.uncount();
        else if (this.players().length > 2 && this.mayMove()) this.counting(this.players().some((s) => s.id === pid) ? [pid] : []);
        this.out.changed = true;
        return;
      }
      case "here": {
        const who = host && typeof a.who === "string" ? a.who : pid;
        // (`after`: whom they say they sit beside. Two at once: the second of them is beside somebody else by now)
        if (!d.line || d.line.includes(who) || !this.players().some((s) => s.id === who) || (a.after ?? "") !== (d.line[d.line.length - 1] ?? "")) return;
        this.counting([...d.line, who]);
        this.out.changed = true;
        return;
      }
      case "oops": {
        if (!d.line?.length || (d.line[d.line.length - 1] !== pid && !host)) return;
        this.counting(d.line.slice(0, -1));
        this.out.changed = true;
        return;
      }
      case "seated": {
        if (!host || !d.line) return;
        this.counted();
        this.out.changed = true;
        return;
      }
      /* somebody who came after that says who is on their left: as a clock goes, that is who comes after them (nobody named: between the last and the first) */
      case "beside": {
        if (!this.late().includes(pid) || !this.maySqueeze()) return;
        const known = (d.placed ?? []).filter((id) => id !== pid);
        const i = typeof a.of === "string" ? known.indexOf(a.of) : -1;
        // (before the first is after the last: the first of them stays the first)
        known.splice(i > 0 ? i : known.length, 0, pid);
        this.sit(known, false);
        return;
      }
      case "look": {
        // a colour someone else has stays theirs
        const c = a.c === undefined ? null : intIn(a.c, 0, SEAT_COLORS.length - 1);
        if (c !== null && !this.colorsBut(pid).includes(c)) seat.c = c;
        if (a.h === null) delete seat.h;
        else if (isHat(a.h)) seat.h = a.h;
        this.out.changed = true;
        return;
      }
      case "want": {
        const game = a.game !== null && ONLINE_GAMES.includes(a.game) ? a.game : undefined;
        if (seat.want === game) return;
        if (game) seat.want = game;
        else delete seat.want;
        this.out.changed = true;
        if (game && !host) this.wished(pid, game);
        return;
      }
      case "poke": {
        const now = this.h.now();
        if (a.pid === pid || !d.seats.some((s) => s.id === a.pid) || now - (this.lastPoke.get(pid) ?? 0) < 180) return;
        this.lastPoke.set(pid, now);
        this.nightOf(pid).pokes += 1;
        this.out.soon = true;
        this.event({ k: "poke", by: pid, pid: a.pid });
        return;
      }
      case "call": {
        // 叫人, opened or closed on a phone: passed on for the big screens, nothing kept
        const now = this.h.now();
        const since = this.calling.get(pid);
        if (a.on === true && (since === undefined || now - since > 600)) this.calling.set(pid, now);
        else if (a.on === false && since !== undefined) this.calling.delete(pid);
        else return;
        this.event({ k: "call", pid, on: a.on });
        return;
      }
      case "fire": {
        const now = this.h.now();
        // (零点节目 has the sky, and every screen)
        if (d.game || d.eve?.show || now < this.nextFire || !FIRE_SAYS.includes(a.say) || (a.pid !== undefined && !d.seats.some((s) => s.id === a.pid))) return;
        const at = now + FIRE_IN_MS;
        this.nextFire = at + FIRE_AGAIN_MS;
        this.out.soon = true;
        this.event({ k: "fire", by: pid, say: a.say, at, ...(a.pid !== undefined ? { pid: a.pid } : {}) });
        return;
      }
      case "eve": {
        // midnight is the host's; over a game too, except 打碟, which has a countdown of its own
        if (pid === d.host) this.midnight(pid, a);
        return;
      }
      case "lamp": {
        const show = d.eve?.show;
        const mine = d.eve?.lamps[pid];
        if (!eveKey(this.h.now(), this.h.anyDay) || mine?.up) return;
        const t = a.t === undefined ? mine?.t : maskDanmu(lampCut(clean(a.t, LAMP_CHARS)));
        // (it goes up when everybody's do, and not before)
        const up = a.up === true && show?.step === "lamps" && !!t;
        if (t === mine?.t && !up) return;
        const e = (d.eve ??= { lamps: {} });
        if (t) e.lamps[pid] = { t, ...(up ? { up: true as const } : {}) };
        else delete e.lamps[pid];
        if (up) this.event({ k: "lamp", pid });
        this.out.changed = true;
        return;
      }
      case "show": {
        const key = eveKey(this.h.now(), this.h.anyDay);
        if (!host || !key || (a.n !== undefined && a.n !== d.eve?.show?.n)) return;
        const e = (d.eve ??= { lamps: {} });
        if (a.song === "voice" || a.song === "music") {
          if (e.song === a.song) return;
          e.song = a.song;
          this.out.changed = true;
        }
        const now = this.h.now();
        const film = (this.bigScreen() && e.has?.film) || 0;
        if (a.go === "stop") this.stopShow();
        else if (a.go === "rest") this.lampsUp();
        else if (a.go === "next") this.showNext();
        else if (a.go === "test") {
          // (not over somebody's night at the decks, nor over the real one)
          if (d.game?.id === "dj" || (e.show && !e.show.test)) return;
          if (film) return this.roll(key, now + TEST_FILM_MS, film, true);
          this.showOver();
          const at = now + TEST_IN_MS;
          e.show = { key, step: "sky", at, n: this.showN(), test: true };
          this.countIn(e.show);
          this.out.changed = true;
        } else if (a.go === "film" && d.game?.id !== "dj") {
          if (!film || (e.show && !e.show.test && e.show.step !== "film" && e.show.at > now)) return;
          // the night itself, and less of it left than the film is long: it joins it, and ends on time
          const at = typeof a.at === "number" && midnightOk(key, now, this.h.anyDay) ? a.at : 0;
          if (at > now + FILM_LATE_S * 1000 && at < now + (film + SOON_S) * 1000) {
            e.rolled = at;
            this.roll(key, at, film);
          } else if (at ? at <= now : e.done !== undefined && e.done < now) {
            // (the year has begun: only to see it once more)
            this.showOver();
            e.show = { key, step: "film", at: now + STEP_IN_MS, film: true, n: this.showN() };
            this.out.changed = true;
          } else this.roll(key, now + STEP_IN_MS + film * 1000, film, true);
        } else if (a.go && EVE_STEPS.includes(a.go) && a.go !== "sky" && a.go !== "film" && d.game?.id !== "dj") {
          e.show ??= { key, step: "sky", at: now, n: this.showN(), ...(e.done !== undefined && e.done < now ? {} : { test: true as const }) };
          this.showOn(a.go);
        }
        return;
      }
      case "tv":
        // (a phone that is the big screen: it has a seat)
        if (seat.watch) this.screenEve(a);
        return;
      case "spark": {
        // a finger on the sky: passed on as it comes, nothing kept
        const x = num(a.x, 0, 1);
        const y = num(a.y, 0, 1);
        const now = this.h.now();
        if (x === null || y === null || now - (this.lastSpark.get(pid) ?? 0) < 110) return;
        this.lastSpark.set(pid, now);
        this.event({ k: "spark", pid, x: Math.round(x * 1000) / 1000, y: Math.round(y * 1000) / 1000, ...(a.w && a.w !== "rocket" && THROWS.includes(a.w) ? { w: a.w } : {}) });
        return;
      }
      case "turn": {
        // the host's hand on the table: passed on as it comes, nothing kept
        const f = num(a.f, -1, 1);
        const v = num(a.v, -60, 60);
        const now = this.h.now();
        if (!host || d.game || !ONLINE_GAMES.includes(a.g) || f === null || v === null || now - this.lastTurn < 40) return;
        this.lastTurn = now;
        this.theirs = now + HANDS_OFF;
        this.event({ k: "turn", by: pid, g: a.g, f: Math.round(f * 1000) / 1000, v: Math.round(v * 100) / 100 });
        return;
      }
      case "rename": {
        const name = clean(a.name, 14);
        if (!name) return;
        seat.name = uniqueName(d.seats, pid, name);
        this.out.changed = true;
        return;
      }
      case "react": {
        if (!REACTIONS.includes(a.r)) return;
        const now = this.h.now();
        if (now - (this.lastReact.get(pid) ?? 0) < 350) return;
        this.lastReact.set(pid, now);
        this.nightOf(pid).reacts += 1;
        this.out.soon = true;
        this.event({ k: "react", pid, r: a.r });
        return;
      }
      case "loud": {
        // 弹幕 (shared/loud.ts): passed on as it comes, nothing kept. 打碟 has its own, on its own page
        const now = this.h.now();
        if (d.game?.id === "dj" || now < (this.nextLoud.get(pid) ?? 0)) return;
        const voice = VOICED.find((x) => x.id === a.v);
        if (voice ? d.off?.sound : d.off?.say) return;
        const group = Array.isArray(a.r) ? READY.find((x) => x.id === a.r![0]) : undefined;
        const place = group ? placeIn(group.lines, a.r![1]) : null;
        const words = voice || place !== null ? "" : maskDanmu([...clean(a.t, 4 * LOUD.chars)].slice(0, LOUD.chars).join("").trim());
        if (!voice && place === null && !words) return;
        if (voice && !this.fresh(voice.id, now, LOUD.roomMs)) return;
        this.nextLoud.set(pid, now + (voice ? LOUD.voiceMs : LOUD.gapMs) - LOUD.slackMs);
        this.nightOf(pid).reacts += 1;
        this.out.soon = true;
        const s = a.s && STYLES.includes(a.s) ? a.s : "plain";
        this.event({ k: "loud", pid, s: voice ? voice.style : s, ...(voice ? { v: voice.id, at: now + LOUD.aheadMs } : group && place !== null ? { r: [group.id, place] } : { t: words }) });
        return;
      }
      case "sound": {
        // 打碟's sound board, at any table: as loud says, and as 打碟 minds it
        const i = placeIn(SFX, a.i);
        const now = this.h.now();
        if (i === null || d.off?.sound || d.game?.id === "dj" || now < (this.nextLoud.get(pid) ?? 0) || !this.fresh(SFX[i].id, now, SFX_TIMES.roomGapMs)) return;
        this.nextLoud.set(pid, now + SFX_TIMES.takeMs);
        this.nightOf(pid).reacts += 1;
        this.out.soon = true;
        this.fx("sfx", pid, [i, now + LOUD.aheadMs]);
        return;
      }
      case "feel": {
        const now = this.h.now();
        if (a.f === null) {
          if (!seat.feel) return;
          delete seat.feel;
        } else {
          if (!FEELS.includes(a.f) || !this.fresh(`feel ${pid}`, now, LOUD.feelGapMs)) return;
          seat.feel = { f: a.f, until: now + LOUD.feelMs };
          this.event({ k: "feel", pid, f: a.f });
        }
        this.out.changed = true;
        return;
      }
      case "hush": {
        const off: Off = { ...d.off };
        for (const w of OFFS) if (a.what === undefined || a.what === w) off[w] = a.on ? true : undefined;
        if (!host || OFFS.every((w) => off[w] === d.off?.[w])) return;
        d.off = OFFS.some((w) => off[w]) ? off : undefined;
        this.out.changed = true;
        return;
      }
      case "drank": {
        const pen = d.pens.find((p) => p.id === a.pen);
        if (!pen || !pen.who.includes(pid) || pen.drank.includes(pid)) return;
        pen.drank.push(pid);
        this.event({ k: "drank", pid, pen: pen.id });
        this.out.persist = true;
        if (d.game && this.gameDef()?.def.drank?.(d.game.s, pid, this.api(), pen.at)) this.out.changed = true;
        return;
      }
      case "buddy": {
        const pen = d.pens.find((p) => p.id === a.pen);
        if (!pen || !pen.who.includes(pid) || !pen.buddy) return;
        if (!d.seats.some((s) => s.id === pen.buddy)) return;
        // (another of them had called already: they get her next line, and nobody drinks twice)
        if (!pen.buddyUsed) {
          pen.buddyUsed = true;
          this.fx("buddy", pen.buddy);
          this.penalty([pen.buddy], "sip", (d.penalty ?? "").trim() ? BUDDY_NOTE_CUSTOM : BUDDY_NOTE);
          this.out.persist = true;
        }
        this.lady(pen, a.line, pid);
        return;
      }
      case "lady": {
        // whoever drew the 2 is her (Steve, 12-26): her own phone may, and those she drinks with, once they have called her
        const pen = d.pens.find((p) => p.id === a.pen);
        if (pen && (pen.buddy === pid || (pen.buddyUsed && pen.who.includes(pid)))) this.lady(pen, a.line, pid);
        return;
      }
      case "penalty": {
        if (!host) return;
        d.penalty = clean(a.text, 24);
        const both = { zh: clean(a.both?.zh, 48), en: clean(a.both?.en, 48) };
        d.penaltyBoth = both.zh && both.en && (both.zh === d.penalty || both.en === d.penalty) ? both : undefined;
        this.out.changed = true;
        return;
      }
      case "g": {
        if (!a.g || typeof a.g !== "object" || typeof a.g.x !== "string") return;
        this.gameAct(pid, a.g);
        return;
      }
    }
  }

  /**
   * A big screen talks to the game it shows: only games that listen to screens (the DJ booth's
   * speaker saying the music has started), and only game actions; it can't touch the table.
   */
  screenAct(sid: string, g: unknown): boolean {
    const d = this.d;
    if (!validPid(sid) || d.banned.includes(sid) || d.seats.some((s) => s.id === sid)) return false;
    if (!g || typeof g !== "object" || typeof (g as { x?: unknown }).x !== "string") return false;
    const gd = this.gameDef();
    if (!gd?.def.screen || !d.game || this.unheard((g as { x: string }).x)) return false;
    // a screen can't be kicked and anyone with the code can open one: only what the game took counts
    if (!gd.def.screen(d.game.s, sid, g as { x: string; [k: string]: unknown }, this.api())) return false;
    this.playing = true;
    this.out.changed = true;
    return true;
  }

  /** Midnight is near where the table is: every screen counts it in together, and on New Year's Eve there is more after it (shared/eve.ts). */
  private midnight(pid: string, a: { key: string; at: number }) {
    const { d } = this;
    const now = this.h.now();
    if (d.game?.id === "dj" || !midnightOk(a.key, now, this.h.anyDay) || !(a.at > now + 1000 && a.at < now + EVE_TOLD_MS) || this.nextFire === a.at + FIRE_AGAIN_MS || Math.abs((d.eve?.done ?? 0) - a.at) < 600_000) return;
    if (isNye(a.key)) {
      // (the film is on, and counts down to it: it goes on)
      const on = d.eve?.show;
      if (on?.step === "film" && !on.test && on.zero && Math.abs(on.zero - a.at) < 5000) return this.countIn({ key: on.key, at: on.zero });
      this.showOver();
      const e = (d.eve ??= { lamps: {} });
      e.show = { key: a.key, step: "sky", at: a.at, n: this.showN() };
      this.out.changed = true;
    }
    this.countIn({ key: a.key, at: a.at }, pid);
  }

  /** Every screen hears of a midnight, or of one that is tried out: once. */
  private countIn(m: { key: string; at: number; test?: true }, by = this.d.host) {
    if (this.nextFire === m.at + FIRE_AGAIN_MS) return;
    this.nextFire = m.at + FIRE_AGAIN_MS;
    this.out.soon = true;
    if (!m.test && isNye(m.key)) (this.d.eve ??= { lamps: {} }).done = m.at;
    this.event({ k: "fire", by, say: "newyear", at: m.at, eve: m.key, ...(m.test ? { test: true as const } : {}) });
  }

  /** The big screen's film, `secs` long, so that it ends at `zero`: the midnight, or one that is tried out. */
  private roll(key: string, zero: number, secs: number, test = false) {
    this.showOver();
    const e = (this.d.eve ??= { lamps: {} });
    e.show = { key, step: "film", at: Math.round(zero - secs * 1000), zero, film: true, n: this.showN(), ...(test ? { test: true as const } : {}) };
    this.setTimer("eve", Math.max(this.h.now(), zero - FILM_TELLS_MS));
    this.out.changed = true;
  }

  /** The end of the film is near: every screen is told of it; and at its last second the year begins. */
  private filmDue() {
    const show = this.d.eve?.show;
    if (show?.step !== "film" || !show.zero) return;
    this.countIn({ key: show.key, at: show.zero, ...(show.test ? { test: true as const } : {}) });
    if (this.h.now() < show.zero) return this.setTimer("eve", show.zero);
    this.toSky();
  }
  private toSky() {
    const e = this.d.eve;
    if (!e?.show?.zero) return;
    this.clearTimer("eve");
    const { zero, ...show } = e.show;
    e.show = { ...show, step: "sky", at: zero, n: this.showN() };
    this.out.changed = true;
  }

  /** No more of it. Of the film alone, when midnight is less than a minute away: every phone has heard of that, and it is counted in without the film. */
  private stopShow() {
    const show = this.d.eve?.show;
    if (show?.step !== "film" || show.test || !show.zero || show.zero - this.h.now() > 61_500) return this.showOver();
    this.countIn({ key: show.key, at: show.zero });
    delete show.film;
    this.toSky();
  }

  /** On to what comes after this step, said by the host's hand. The film: tried out, to its last seconds; on the night, enough of it (the countdown comes by itself). */
  private showNext() {
    const e = this.d.eve;
    const show = e?.show;
    if (!e || !show) return;
    if (show.step !== "film") return this.showOn(stepAfter(show.step, e, this.bigScreen()));
    if (!show.test || !show.zero) return this.stopShow();
    if (show.zero - this.h.now() > TEST_IN_MS + 1000) this.roll(show.key, this.h.now() + TEST_IN_MS, (show.zero - show.at) / 1000, true);
  }

  private lastShow = 0;
  /** A number no step here has had. */
  private showN() {
    this.lastShow = Math.max(this.lastShow, this.d.eve?.show?.n ?? 0, Math.floor(this.h.now() / 1000)) + 1;
    return this.lastShow;
  }

  /** Is there a screen for everybody here: a TV, or a phone that is one? */
  private bigScreen() {
    return (this.d.screens ?? 0) > 0 || this.d.seats.some((s) => s.on && s.watch);
  }

  /** 零点节目 goes on to `step` (null: it is over). */
  private showOn(step: EveStep | null) {
    const e = this.d.eve;
    if (!e?.show) return;
    if (!step) return this.showOver();
    const at = this.h.now() + STEP_IN_MS;
    e.show = { ...e.show, step, at, n: this.showN() };
    if (step === "toast") {
      const from = at + FIRE_IN_MS - STEP_IN_MS;
      this.nextFire = from + FIRE_AGAIN_MS;
      this.event({ k: "fire", by: this.d.host, say: "toast", at: from, over: true });
    }
    this.out.changed = true;
  }

  /** A phone asleep, or in a pocket: its wish goes up with the last of them. */
  private lampsUp() {
    const e = this.d.eve;
    if (e?.show?.step !== "lamps") return;
    for (const [id, l] of Object.entries(e.lamps)) {
      if (l.up) continue;
      l.up = true;
      this.event({ k: "lamp", pid: id });
      this.out.changed = true;
    }
  }

  private showOver() {
    const e = this.d.eve;
    if (!e?.show) return;
    this.clearTimer("eve");
    // (tried out: the wishes are still to go up)
    if (e.show.test) for (const l of Object.values(e.lamps)) delete l.up;
    this.showN();
    delete e.show;
    this.out.changed = true;
  }

  /** A big screen's word on 零点节目: what it has ready, that its film begins, that midnight is near, that the last wishes may go, that a step is over on it. */
  screenEve(a: { key?: unknown; at?: unknown; roll?: unknown; has?: unknown; done?: unknown; rest?: unknown }, sid = "") {
    const { d } = this;
    if (sid && (!validPid(sid) || d.banned.includes(sid) || d.seats.some((s) => s.id === sid))) return;
    if (!d.seats.length || !eveKey(this.h.now(), this.h.anyDay)) return;
    if (typeof a.key === "string" && typeof a.at === "number") {
      if (a.roll === undefined) return this.midnight(d.host, { key: a.key, at: a.at });
      // its own film of the year, so long before midnight that it ends with the year. Once: the host may have had enough of it
      const now = this.h.now();
      const secs = num(a.roll, 5, FILM_MOST);
      if (!secs || d.game?.id === "dj" || !isNye(a.key) || !midnightOk(a.key, now, this.h.anyDay) || (d.eve?.show && !d.eve.show.test)) return;
      if (a.at > now + (secs + SOON_S + 5) * 1000 || a.at < now + FILM_LATE_S * 1000 || Math.abs((d.eve?.rolled ?? 0) - a.at) < 600_000) return;
      (d.eve ??= { lamps: {} }).rolled = a.at;
      return this.roll(a.key, a.at, secs);
    }
    if (a.has !== undefined) {
      const h = (a.has ?? {}) as { film?: unknown; sing?: unknown };
      const film = num(h.film, 1, FILM_MOST);
      const has: EveHas = { ...(film ? { film: Math.round(film * 100) / 100 } : {}), ...(h.sing === true ? { sing: true } : {}) };
      if (JSON.stringify(has) !== JSON.stringify(d.eve?.has ?? {})) {
        (d.eve ??= { lamps: {} }).has = has;
        this.out.changed = true;
      }
    }
    const show = d.eve?.show;
    if (a.rest === true) this.lampsUp();
    if (!show || a.done !== show.n) return;
    if (show.step !== "film") return this.showOn(stepAfter(show.step, d.eve!, this.bigScreen()));
    // over before its time: it won't play. In the last minute the site's own countdown takes its place, sooner the table is back
    if (!show.zero || show.zero - this.h.now() > 2000) this.stopShow();
  }

  /** The game on now is one a big screen runs (it stays on with nobody seated). */
  private screenRun() {
    const g = this.d.game;
    return !!g && !!(GAMES[g.id] as GameDef<unknown> | undefined)?.auto;
  }

  /**
   * Somebody said 想玩: the table turns to that game by itself, on every phone and the TV, and all the host has left to do
   * is start it (Steve, 2026-12-25: 「别的玩家点了想玩后，转盘会自动转到那个游戏，并且显示是谁想玩，我主持人这边可以开始」).
   * Not from under the host's hand, nor off what they have only just picked: it waits for that. Of several meanwhile, the last.
   */
  private wished(pid: string, game: GameId) {
    const { d } = this;
    // (a game is on, or they have changed their mind or left while it waited)
    if (d.game || !d.seats.some((s) => s.id === pid && s.want === game)) return;
    const now = this.h.now();
    const at = Math.max(this.theirs, (this.lastWish.get(pid) ?? 0) + WISH_EVERY);
    if (at > now) return this.setTimer("wish", at, { pid, game });
    this.clearTimer("wish");
    this.lastWish.set(pid, now);
    d.front = ONLINE_GAMES.indexOf(game);
    this.event({ k: "spin", scope: "lobby", by: pid, index: d.front, delta: 0, duration: 0.2 });
    this.out.changed = true;
  }

  private startGame(id: GameId) {
    const d = this.d;
    const def = GAMES[id] as GameDef<unknown>;
    this.clearGameTimers();
    this.clearTimer("wish");
    this.uncount();
    this.finishPlay();
    d.strokes = [];
    this.out.strokesReset = true;
    d.game = { id, s: null };
    d.play = { game: id, started: this.h.now(), tally: {} };
    d.game.s = def.init(this.api());
    d.front = Math.max(0, ONLINE_GAMES.indexOf(id));
    // whoever asked for it has got it
    for (const s of d.seats) if (s.want === id) delete s.want;
    // (the DJ booth's phones stay silent: its sound is the speaker's)
    if (!def.auto) this.fx("start");
    this.out.changed = true;
  }

  private gameAct(pid: string, g: { x: string; [k: string]: unknown }) {
    const gd = this.gameDef();
    if (!gd || !this.d.game) return;
    // someone just watching makes no moves in the game (no vote, answer, guess or grab), except the
    // few a game opens to them (watcherActs); a host who watches still runs the table (skip, next, reveal...)
    if (pid !== this.d.host && this.d.seats.some((s) => s.id === pid && s.watch) && !gd.def.watcherActs?.includes(g.x)) return;
    if (this.unheard(g.x, pid)) return;
    this.lightAct = false;
    this.quietAct = false;
    gd.def.act(this.d.game.s, pid, g, this.api());
    // games mutate in place; assume a change whenever an action reached them (a light one if the
    // game said so, none if it said quiet)
    if (this.quietAct) {
      /* nothing to send: what it kept goes out with the next change */
    } else if (this.lightAct) this.out.light = true;
    else this.out.changed = true;
    this.lightAct = false;
    this.quietAct = false;
    // (the game has gone on, from a page that knows nothing of it: nobody counts off over that)
    if (this.d.line && !this.mayMove()) this.uncount();
  }

  /** A line or a sound (or, from somebody kept quiet, anything thrown about for fun) that the host doesn't want now: this game's own move, by its name. */
  private unheard(x: string, pid = "") {
    const kind = GAME_NOISE[`${this.d.game?.id}.${x}`];
    return !!kind && (this.isQuiet(pid) || (kind !== "fun" && !!this.d.off?.[kind]));
  }

  /* ---------------- drawing ---------------- */

  stroke(pid: string, op: StrokeOp) {
    const gd = this.gameDef();
    if (!gd || !this.d.game || !gd.def.canStroke?.(this.d.game.s, pid)) return;
    this.playing = true;
    const list = this.d.strokes;
    // the whole drawing travels in every save: keep it well under the storage value limit
    const full = () => list.reduce((n, s) => n + s.p.length, 0) > MAX_INK;
    switch (op?.o) {
      case "b": {
        if (list.length >= 400 || full()) return;
        const c = INK_COLORS.includes(op.c) || INK_BEFORE.includes(op.c) || op.c === INK_ERASER ? op.c : INK_COLORS[0];
        const w = num(op.w, 0.003, 0.06) ?? 0.012;
        const p = points(op.p, 2);
        if (!p.length || typeof op.id !== "string") return;
        const s: Stroke = { id: op.id.slice(0, 16), c, w, p };
        list.push(s);
        this.out.relay.push({ op: { o: "b", id: s.id, c, w, p }, from: pid });
        return;
      }
      case "p": {
        const s = list.find((x) => x.id === op.id);
        if (!s || s.p.length > 6000 || full()) return;
        const p = points(op.p, 400);
        if (!p.length) return;
        s.p.push(...p);
        this.out.relay.push({ op: { o: "p", id: s.id, p }, from: pid });
        return;
      }
      case "e": {
        this.out.persist = true;
        this.out.relay.push({ op: { o: "e", id: String(op.id).slice(0, 16) }, from: pid });
        return;
      }
      case "u": {
        list.pop();
        this.out.persist = true;
        this.out.relay.push({ op: { o: "u" }, from: pid });
        return;
      }
      case "c": {
        this.d.strokes = [];
        this.out.persist = true;
        this.out.relay.push({ op: { o: "c" }, from: pid });
        return;
      }
    }
  }

  /* ---------------- time ---------------- */

  /** When one of its clocks is due next. None is once the table has stood empty for a while: a round that starts the next by itself went on for nobody, all night. */
  nextAlarm(): number | null {
    if (!this.d.timers.length || (this.empty && this.h.now() - this.d.touched >= STILL_AFTER)) return null;
    return Math.min(...this.d.timers.map((x) => x.at));
  }

  /** Run every timer that is due. */
  due() {
    const now = this.h.now();
    for (let guard = 0; guard < 50; guard++) {
      const ready = this.d.timers.filter((x) => x.at <= now).sort((a, b) => a.at - b.at)[0];
      if (!ready) return;
      this.d.timers = this.d.timers.filter((x) => x !== ready);
      this.out.changed = true;
      this.ticked = true;
      if (ready.key === "host-away") {
        // the host is still away: a player who is here takes the table. Nobody here? It waits for
        // the next one to arrive or come back (hostAway starts the clock again)
        const cur = this.d.seats.find((s) => s.id === this.d.host);
        if (cur?.on) continue;
        const next = this.nextHost(false);
        if (next) {
          // (playing at the game's own page isn't gone: see takeBack)
          if (cur && this.gameDef()?.def.out) this.d.lent ??= cur.id;
          this.crown(next.id);
        }
        continue;
      }
      if (ready.key === "eve") {
        this.filmDue();
        continue;
      }
      if (ready.key === "line") {
        // (nobody has said anything for a good while: every phone is waiting for it)
        this.d.line = undefined;
        continue;
      }
      if (ready.key === "vote") {
        // (time's up. Of somebody who isn't here: whatever most of those who answered said; of somebody who is, it takes more than half)
        const v = this.d.vote;
        this.voteOver(v?.away && v.yes.length > v.no.length ? "out" : "stays");
        continue;
      }
      if (ready.key === "wish") {
        const w = ready.data as { pid: string; game: GameId };
        this.wished(w.pid, w.game);
        continue;
      }
      if (ready.key.startsWith("leave:")) {
        const pid = ready.key.slice(6);
        if (this.d.seats.some((s) => s.id === pid && !s.on)) this.goodbye(pid);
        continue;
      }
      if (ready.key.startsWith("pen:")) {
        this.lands(ready.data);
        continue;
      }
      if (ready.key.startsWith("g:")) {
        // (a game whose clocks go on with nobody there isn't being played)
        if (this.onlineCount() || this.d.screens) this.playing = true;
        const gd = this.gameDef();
        if (gd && this.d.game) gd.def.timer?.(this.d.game.s, ready.key.slice(2), ready.data, this.api());
      }
    }
  }

  /* ---------------- views ---------------- */

  view(pid: string): RoomView {
    return { ...this.common(), ...this.own(pid) };
  }

  /**
   * How the table looks to each of them, as JSON. With twenty phones and a big screen what they all see alike (the seats,
   * most of it) is worked out and put into words once, not twenty-one times.
   */
  views(): (pid: string) => string {
    const all = JSON.stringify(this.common()).slice(1);
    const api = this.api();
    return (pid) => `${JSON.stringify(this.own(pid, api)).slice(0, -1)},${all}`;
  }

  /** What is one phone's alone: its game. */
  private own(pid: string, api = this.api()): Pick<RoomView, "you" | "game" | "eve" | "ballot" | "boss" | "above"> {
    const d = this.d;
    const gd = this.gameDef();
    // (whoever has a seat hears who the site owner is, so that nobody is offered a way to send him off; no big screen does)
    const bosses = d.seats.filter((s) => s.boss).map((s) => s.id);
    const boss = bosses.includes(pid);
    // a big screen has no seat: every game's view is drawn for one id, and a watcher's id is
    // nobody's, so it sees what the table sees and no one's secrets (each game's view keeps a
    // phone's own word, token, hand or pick to that phone)
    return {
      you: pid,
      game: gd && d.game ? gd.def.view(d.game.s, pid, api) : null,
      ...(boss ? { boss: true as const } : bosses.length && d.seats.some((s) => s.id === pid) ? { above: bosses } : {}),
      ...(d.eve && eveKey(this.h.now(), this.h.anyDay) ? { eve: eveView(d.eve, pid) } : {}),
      ...(d.vote && (d.vote.yes.includes(pid) || d.vote.no.includes(pid)) ? { ballot: d.vote.yes.includes(pid) } : {}),
    };
  }

  /** What everybody at the table sees alike. */
  private common(): Omit<RoomView, "you" | "game" | "eve" | "ballot" | "boss" | "above"> {
    const d = this.d;
    const spared = Object.entries(d.spared ?? {}).filter(([, until]) => until > this.h.now());
    return {
      code: d.code,
      host: d.host,
      seats: d.seats.map((s) => ({
        ...(s.uid ? { id: s.id, name: s.name, on: s.on, uid: s.uid, av: s.av ?? 0, ac: s.ac ?? 0, fg: s.fg ?? 0, ...(s.fr ? { fr: s.fr } : {}) } : { id: s.id, name: s.name, on: s.on }),
        ...(s.watch ? { watch: true } : {}),
        c: s.c ?? 0,
        ...(s.h ? { h: s.h } : {}),
        ...(s.want ? { want: s.want } : {}),
        ...(s.feel && s.feel.until > this.h.now() ? { feel: s.feel } : {}),
        ...(this.isQuiet(s.id) ? { quiet: true as const } : {}),
      })),
      penalty: d.penalty,
      ...(d.penaltyBoth ? { penaltyBoth: d.penaltyBoth } : {}),
      front: d.front,
      ...this.seatView(),
      playing: d.game?.id ?? null,
      screens: d.screens ?? 0,
      ...(d.mute ? { mute: true } : {}),
      ...(d.off ? { off: d.off, ...(OFFS.every((w) => d.off![w]) ? { hush: true } : {}) } : {}),
      ...(d.vote ? { vote: this.voteView(d.vote) } : {}),
      ...(spared.length ? { spared: Object.fromEntries(spared) } : {}),
      // (only the lobby shows it, and a game sends views many times a minute)
      ...(!d.game && d.night?.games.length ? { night: this.nightView(d.night) } : {}),
      v: d.v,
    };
  }

  private seatView(): Pick<RoomView, "placed" | "line" | "late"> {
    const late = this.d.line || !this.maySqueeze() ? [] : this.late();
    return { ...(this.placed() ? { placed: true } : {}), ...(this.d.line ? { line: this.d.line } : {}), ...(late.length ? { late } : {}) };
  }

  private nightView(n: NightView): NightView {
    // someone still here goes by the name and the looks they have now
    const now = (p: NightView["people"][number]) => {
      const s = this.d.seats.find((x) => x.id === p.id);
      return s ? { ...p, name: s.name, c: s.c ?? p.c, h: s.h } : p;
    };
    return { games: n.games, last: n.last, people: n.people.map(now) };
  }

  /** The game's big, rarely changing data (its `data`), for GET /room/CODE/data; null without one. */
  gameData(): unknown {
    const gd = this.gameDef();
    return gd && this.d.game && gd.def.data ? gd.def.data(this.d.game.s) : null;
  }

  info() {
    const d = this.d;
    const hostSeat = d.seats.find((s) => s.id === d.host);
    // `table`: who is there as they look, without their names, for the place card of someone who only has the code
    // `out`: they are in a game with a page of its own, so nobody's line here is open: how long since anything happened (ms)
    return {
      exists: this.exists,
      seated: d.seats.length,
      online: this.onlineCount(),
      host: hostSeat?.name ?? "",
      game: d.game?.id ?? null,
      full: d.seats.length >= MAX_SEATS,
      screens: d.screens ?? 0,
      ...(this.gameDef()?.def.out ? { out: this.h.now() - d.touched } : {}),
      table: d.seats.map((s) => ({ c: s.c ?? 0, on: s.on, ...(s.h ? { h: s.h } : {}), ...(s.id === d.host ? { host: true } : {}) })),
    };
  }

  /* ---------------- internals ---------------- */

  private gameDef(): { def: GameDef<unknown> } | null {
    const g = this.d.game;
    if (!g) return null;
    const def = GAMES[g.id] as GameDef<unknown> | undefined;
    return def ? { def } : null;
  }

  /** Is it long enough since this was last heard at the table? Then it is heard now. */
  private fresh(what: string, now: number, gap: number) {
    if (now - (this.heard.get(what) ?? -Infinity) < gap) return false;
    this.heard.set(what, now);
    return true;
  }

  private event(e: RoomEvent) {
    this.out.events.push(e);
  }

  private fx(fx: Fx, pid?: string, data?: number[]) {
    this.event({ k: "fx", fx, pid, data });
  }

  private setTimer(key: string, at: number, data?: unknown) {
    this.d.timers = this.d.timers.filter((x) => x.key !== key);
    this.d.timers.push({ key, at, data });
  }

  private clearTimer(key: string) {
    this.d.timers = this.d.timers.filter((x) => x.key !== key);
  }

  /** Close the books on the game in progress: anyone signed in gets it in their history. */
  private finishPlay() {
    const d = this.d;
    const p = d.play;
    d.play = null;
    if (!p) return;
    const now = this.h.now();
    this.remember(p, now - p.started);
    if (now - p.started < 60_000 || !d.seats.some((s) => s.uid)) return;
    this.out.records.push({
      game: p.game,
      room: d.code,
      started: p.started,
      ended: now,
      players: this.players().map((s) => ({ pid: s.id, uid: s.uid, name: s.name, drinks: p.tally[s.id] ?? 0 })),
    });
  }

  /** One person's line in tonight's record, begun the first time it's needed. */
  private nightOf(pid: string): NightView["people"][number] {
    const n = (this.d.night ??= { games: [], last: null, people: [] });
    let p = n.people.find((x) => x.id === pid);
    if (!p) {
      const s = this.d.seats.find((x) => x.id === pid);
      p = { id: pid, name: s?.name ?? "?", c: s?.c ?? 0, ...(s?.h ? { h: s.h } : {}), games: 0, won: 0, pens: 0, reacts: 0, pokes: 0 };
      n.people.push(p);
      if (n.people.length > NIGHT_PEOPLE) n.people.splice(0, n.people.length - NIGHT_PEOPLE);
    }
    return p;
  }

  /** Tonight's record: what was played, who was penalised, who won. The lobby shows it between games. */
  private remember(p: NonNullable<RoomData["play"]>, ms: number) {
    if (ms < NIGHT_MIN_MS) return;
    const won = p.won ?? {};
    for (const s of this.players()) {
      const x = this.nightOf(s.id);
      Object.assign(x, { name: s.name, c: s.c ?? x.c, h: s.h });
      x.games += 1;
      x.pens += p.tally[s.id] ?? 0;
      x.won += won[s.id] ?? 0;
    }
    const n = this.d.night;
    if (!n) return;
    n.games.push({ g: p.game, ms });
    if (n.games.length > NIGHT_GAMES) n.games.splice(0, n.games.length - NIGHT_GAMES);
    const best = Math.max(0, ...Object.values(won));
    n.last = { g: p.game, pens: { ...p.tally }, won: best ? Object.keys(won).filter((id) => won[id] === best) : [] };
  }

  private clearGameTimers() {
    this.d.timers = this.d.timers.filter((x) => !x.key.startsWith("g:") && !x.key.startsWith("pen:"));
  }

  /** 流氓十三张's 小姐, whoever is her tonight, says this to whoever is drinking: one line at a time, the same on every screen. `by`: whose phone asked. */
  private lady(pen: PenRecord, line: unknown, by: string) {
    const now = this.h.now();
    if (this.d.game?.id !== "rogue" || !pen.buddy || typeof line !== "string" || !/^[a-z0-9]{2,12}$/.test(line) || now - this.lastLady < 600) return;
    this.lastLady = now;
    this.out.soon = true;
    this.event({ k: "lady", pid: pen.buddy, pen: pen.id, line, ...(by === pen.buddy ? {} : { by }) });
  }

  private penalty(who: string[], kind: PenaltyKind, note?: T, opts?: { buddy?: string; delay?: number; say?: T; times?: number; much?: T; glass?: [number, number]; quiet?: boolean }) {
    const d = this.d;
    // (only players: someone just watching never drinks)
    const ids = new Set(this.players().map((s) => s.id));
    const list = [...new Set(who)].filter((id) => ids.has(id));
    if (!list.length) return;
    if (opts?.delay && opts.delay > 0) {
      this.setTimer(`pen:${++d.seq}`, this.h.now() + opts.delay, { who: list, kind, note, buddy: opts.buddy, say: opts.say, times: opts.times, much: opts.much, glass: opts.glass, quiet: opts.quiet });
      this.out.changed = true;
      return;
    }
    if (kind !== "safe" && d.play) for (const pid of list) d.play.tally[pid] = (d.play.tally[pid] ?? 0) + 1;
    const id = `p${++d.seq}`;
    const buddy = opts?.buddy && ids.has(opts.buddy) && !list.includes(opts.buddy) && kind !== "safe" ? opts.buddy : undefined;
    if (!opts?.quiet) d.pens.push({ id, who: list, buddy, drank: [], at: this.h.now() });
    if (d.pens.length > 30) d.pens = d.pens.slice(-30);
    this.event({ k: "penalty", id, who: list, kind, note, buddy, ...(opts?.say ? { say: opts.say } : {}), ...(opts?.times && opts.times >= 1 ? { times: Math.floor(opts.times) } : {}), ...(opts?.much ? { much: opts.much } : {}), ...(opts?.glass ? { glass: opts.glass } : {}), ...(opts?.quiet ? { quiet: true } : {}) });
    this.out.persist = true;
  }

  /** A penalty that was given a while to wait. */
  private lands(data: unknown) {
    const p = data as { who: string[]; kind: PenaltyKind; note?: T; buddy?: string; say?: T; times?: number; much?: T; glass?: [number, number]; quiet?: boolean };
    this.penalty(p.who, p.kind, p.note, { buddy: p.buddy, say: p.say, times: p.times, much: p.much, glass: p.glass, quiet: p.quiet });
  }

  /* ---------------- who really sits beside whom ---------------- */

  /** The seats, where they really are: `order`, as a clock goes round the table; whoever isn't in it comes after them, and is asked. `all`: the whole table has been, not one newcomer. */
  private sit(order: string[], all: boolean) {
    const d = this.d;
    const here = this.players();
    d.placed = order;
    d.seats = [...order.flatMap((id) => here.find((s) => s.id === id) ?? []), ...here.filter((s) => !order.includes(s.id)), ...d.seats.filter((s) => s.watch)];
    const g = this.gameDef();
    if (g && d.game) g.def.reseated?.(d.game.s, this.api(), all);
    this.out.changed = true;
  }
  /** Who is known to sit where, of those who are here; nobody, while it is only one of them. */
  private seated() {
    const here = this.players();
    const known = (this.d.placed ?? []).filter((id) => here.some((s) => s.id === id));
    return known.length > 1 ? known : [];
  }
  /** Whether that is everyone at the table (somebody whose phone is away is asked when it is back). */
  private placed() {
    const known = this.seated();
    return known.length > 0 && this.players().every((s) => known.includes(s.id) || !s.on);
  }
  /** Who has sat down since, and hasn't said where. */
  private late() {
    const known = this.seated();
    return known.length ? this.players().flatMap((s) => (known.includes(s.id) ? [] : s.id)) : [];
  }
  /** Whether the whole table may change seats now, and whether one newcomer may be put between two of them. */
  private mayMove() {
    return !this.d.game || !!this.gameDef()?.def.reseat?.(this.d.game.s);
  }
  private maySqueeze() {
    const def = this.gameDef()?.def;
    return !this.d.game || !!(def?.squeeze ?? def?.reseat)?.(this.d.game.s);
  }

  /** 报数, so far. Everyone who is here has said so: that was it. */
  private counting(line: string[]) {
    this.d.line = line;
    this.setTimer("line", this.h.now() + COUNT_MS);
    if (line.length > 1 && this.players().every((s) => line.includes(s.id) || !s.on)) this.counted();
  }
  /** They sit in that order from now on (one of them alone says nothing). */
  private counted() {
    const line = this.d.line ?? [];
    this.uncount();
    // (they counted to the right, and the seats go as a clock does, to the left)
    if (line.length < 2) return;
    this.sit([line[0], ...line.slice(1).reverse()], true);
    this.event({ k: "seated" });
  }
  private uncount() {
    this.d.line = undefined;
    this.clearTimer("line");
  }
  /** Somebody has gone, or their phone has: they aren't in it, and it may have been them the others were waiting for. */
  private recount() {
    const line = this.d.line;
    if (!line) return;
    const left = line.filter((id) => this.players().some((s) => s.id === id));
    if (left.length !== line.length || this.players().every((s) => left.includes(s.id) || !s.on)) this.counting(left);
  }

  /** The seats in the games: everyone at the table except those just watching. */
  private players() {
    return this.d.seats.filter((s) => !s.watch);
  }

  private api(): Api {
    const h = this.h;
    const ids = () => this.players().map((s) => s.id);
    const step = (from: string | null, among: string[] | undefined, dir: 1 | -1) => {
      // turns pass over phones that are away; if everyone is away, nobody is skipped
      const pool = ids().filter((id) => !among || among.includes(id));
      const here = pool.filter((id) => this.d.seats.some((s) => s.id === id && s.on));
      const order = here.length ? here : pool;
      if (!order.length) return from ?? "";
      if (from === null) return order[0];
      const all = ids();
      const pos = all.indexOf(from);
      if (pos < 0) return order[0];
      for (let i = 1; i <= all.length; i++) {
        const cand = all[(pos + dir * i + all.length * 2) % all.length];
        if (order.includes(cand)) return cand;
      }
      return order[0];
    };
    return {
      now: h.now(),
      customPenalty: !!(this.d.penalty ?? "").trim(),
      rand: () => h.rand(),
      int: (n: number) => Math.floor(h.rand() * n),
      shuffle: <X>(a: X[]) => {
        const b = a.slice();
        for (let i = b.length - 1; i > 0; i--) {
          const j = Math.floor(h.rand() * (i + 1));
          [b[i], b[j]] = [b[j], b[i]];
        }
        return b;
      },
      ids,
      // (a player, as in ids(): someone just watching is never picked, voted for or waited on)
      has: (pid: string) => this.players().some((s) => s.id === pid),
      online: (pid: string) => this.d.seats.some((s) => s.id === pid && s.on),
      name: (pid: string) => this.d.seats.find((s) => s.id === pid)?.name ?? "",
      isHost: (pid: string) => pid === this.d.host,
      nameOf: (pid: string) => this.d.seats.find((s) => s.id === pid)?.name ?? "",
      placed: this.placed(),
      seated: this.seated(),
      isOwner: (pid: string) => this.d.seats.some((s) => s.id === pid && !!s.owner),
      anyDay: !!h.anyDay,
      next: (after, among) => step(after, among, 1),
      prev: (before, among) => step(before, among, -1),
      penalty: (who, kind, note, opts) => this.penalty(who, kind, note, opts),
      land: () => {
        const waiting = this.d.timers.filter((x) => x.key.startsWith("pen:")).sort((p, q) => p.at - q.at);
        if (!waiting.length) return;
        this.d.timers = this.d.timers.filter((x) => !waiting.includes(x));
        waiting.forEach((x) => this.lands(x.data));
      },
      fx: (fx, pid, data) => this.fx(fx, pid, data),
      won: (pids) => {
        const p = this.d.play;
        if (!p) return;
        p.won ??= {};
        for (const pid of new Set(pids)) if (validPid(pid)) p.won[pid] = (p.won[pid] ?? 0) + 1;
      },
      spin: (scope: SpinScope, by: string, index: number, delta: number, duration: number) => this.event({ k: "spin", scope, by, index, delta, duration }),
      timer: (key, at, data) => this.setTimer(`g:${key}`, at, data),
      clear: (key) => this.clearTimer(`g:${key}`),
      resetStrokes: () => {
        this.d.strokes = [];
        this.out.strokesReset = true;
      },
      light: () => {
        this.lightAct = true;
      },
      quiet: (keep) => {
        this.quietAct = true;
        if (keep) this.out.persist = true;
      },
    };
  }
}

function points(raw: unknown, max: number): number[] {
  if (!Array.isArray(raw)) return [];
  const out: number[] = [];
  for (let i = 0; i + 1 < raw.length && out.length < max * 2; i += 2) {
    const x = Number(raw[i]);
    const y = Number(raw[i + 1]);
    if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
    out.push(Math.round(Math.min(1, Math.max(0, x)) * 1e4) / 1e4, Math.round(Math.min(1, Math.max(0, y)) * 1e4) / 1e4);
  }
  return out;
}
