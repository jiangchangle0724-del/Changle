// One party room's session around party-base's state machine: who is connected, the speaker's
// clock, the host's actions turned into RoomEvents (stamped in speaker time) and through reduce(),
// the routine being played (src/shared/show.ts: when its warm-up, teaching, dance and cool-down
// are), the beats the phones send while it is danced, and what to tell whom. Pure: no sockets, no
// storage, no real clock (the room's clock is passed in), so the tests drive it directly.
// src/server/worker.ts is the Durable Object around it.
import { createRoom, reduce, RoomError, type Difficulty, type RoomEvent, type RoomState } from "../../../party-base/src/index";
import { METRONOME_ID, TEST_ROUTINE } from "../shared/catalog";
import { againAt, onAt } from "../shared/lesson";
import { LOOKS, freeLook, lookName } from "../shared/looks";
import { MAX_BEATS_PER_MSG, REST_AFTER_MS, SONG_SYNC_MS, WATER_EVERY, type ClientMsg, type HostAction, type Lang, type Person, type Results, type RoutineInfo, type ServerMsg } from "../shared/protocol";
import { beatAt, buildShow, introOf, msAt, phraseStart, type Anchors, type Show } from "../shared/show";
import { addBeats, clearFrom, emptyScores, floorOf, learnedShift, liveTeams, resultsOf, type Scores } from "./tally";
import { dealTeams, joinTeam, leaveTeam, swapTeam, teamSizes, type Teams } from "./teams";

/** Each dancer's first beat of the dance being danced (0: there from the start), for 分两队比赛. */
export type Arrivals = Record<string, number>;

/** A speaker page that drops gets this long to come back before the room goes back to the lobby. */
export const SPEAKER_GRACE_MS = 8_000;
/** A phone that drops (screen locked, bad Wi-Fi) keeps its seat this long. */
export const PLAYER_GRACE_MS = 45_000;
/**
 * The host's page said goodbye (closed, or gone to another page): the room ends for everyone this
 * long after, unless the page is back by then (a reload). Without a goodbye (a dropped connection),
 * PLAYER_GRACE_MS. Steve (12-04): the host gone, the other phones and the TV go too.
 */
export const HOST_BYE_MS = 8000;
/** A room nobody has used for this long is cleared away. */
export const IDLE_MS = 12 * 3_600_000;
/** A routine's first warm-up beat comes this long after the host starts it: time for every page to hear of it. */
export const LEAD_IN_MS = 3_000;
/** The speaker gets a phone's movement at most this often (a little dancer on the TV needs no more). */
export const PULSE_GAP_MS = 80;
/** A camera player's joints go on to the speaker at most this often (ms): a dozen a second is plenty. */
export const POSE_GAP_MS = 60;
/** How many numbers a pose has (15 joints, x and y), and how far from the middle of the floor one may be (cm) */
export const POSE_LEN = 30;
const POSE_MAX = 300;
/** 继续 after a pause: the run picks up this long after the tap, its last moments before the pause played again first. */
export const RESUME_LEAD_MS = 1_500;
export { SONG_SYNC_MS };
/**
 * 开始跳 and 这一段再来: the count-in's first beat comes this long after the tap, so the speaker
 * hears of it in time to play it (else the TV counts "3, 2, 1").
 */
export const COUNT_LEAD_MS = 600;
/** In a lesson, a part taken again (or the next one) starts counting in this long after it's asked for. */
export const LESSON_LEAD_MS = 500;
/** After a routine's last beat is heard, this long before the room finishes it. */
const FINISH_MARGIN_MS = 500;
/** 看结果 waits this long after the dance's last beat is heard: the phones' last bar is on its way. */
const LAST_BAR_MS = 1_000;
/** The TV's delay learned from a dance moves only when the moves say it's this far off (ms). */
export const LEARN_MIN_SHIFT_MS = 40;
/** ...and never past this (a TV mirrored over AirPlay is a fraction of a second behind, not seconds). */
export const LEARN_MAX_MS = 1_000;

/** What the room keeps (Durable Object storage). Times are the room's clock unless they say speaker. */
export interface SessionData {
  state: RoomState;
  routine: RoutineInfo | null;
  /** The last dance's results, while the room shows them. */
  results: Results | null;
  /** The speaker's clock minus the room's: speaker time = room time + speakerOffset. */
  speakerOffset: number;
  /** speakerOffset is from the speaker's own pings (not just the guess made when the room was opened). */
  speakerSynced: boolean;
  /** When the speaker page went away (room time), while it has the grace period to come back. */
  speakerGoneAt: number | null;
  /** Phones gone away, and when (room time) they lose their seat. */
  leaving: Record<string, number>;
  /** Speaker time the part before the dance (warm-up, teaching) runs out and the dance follows on. */
  danceAt: number | null;
  /** Speaker time the routine being danced is over, its cool-down too. */
  finishAt: number | null;
  lastActive: number;
  /** The TV's delay was measured in this room (CALIBRATED). */
  calibrated?: boolean;
  /** The TV's delay was learned from how everyone danced (DELAY_LEARNED). */
  learned?: boolean;
  /** Each phone's language (the TV speaks its host's). */
  langs?: Record<string, Lang>;
  /** Each player's 团子, how their phone follows them, the song they'd like. Kept up with who is in the room (apply). */
  people?: Record<string, Person>;
  /** The dances this room has finished (FINISH): every WATER_EVERY, its results say to have some water. */
  danced?: number;
  /**
   * Speaker time the first dance since the room's last rest started (its START_LEARNING or
   * START_DANCING): REST_AFTER_MS on, the results say to rest a few minutes, and the next dance
   * starts this again. Absent: no dance since.
   */
  restFrom?: number | null;
  /** 分两队比赛 is on: who is on which team (teams.ts). Kept up with who is in the room (apply). */
  teams?: Teams;
  /** The dances [Red, Blue] have won since the teams were dealt. */
  teamWins?: [number, number];
  /**
   * Everyone on a team at any time during the dance being danced, those gone since too: they still
   * count for their team's score (leaving can't lift a team). Cleared between dances.
   */
  danceTeams?: Teams;
  /**
   * When each player came into the dance being danced, its beat (0: there before it started): a
   * team counts a dancer from there, not from their first move (sitting out the start can't help a
   * team). Cleared between dances.
   */
  danceArrive?: Arrivals;
  /** The host would rather the teacher said nothing out loud. */
  quiet?: boolean;
}

export type Role = "speaker" | "player";
export interface From {
  role: Role;
  playerId: string | null;
}
/** A message for one player (by id), for the speaker, or for everyone; or a player's phone to close. */
export type Out = { to: "all" | "speaker" | { player: string }; msg: ServerMsg } | { close: string };

/**
 * A phone's id: what its page makes (letters, digits, - and _), and never the name of something
 * every object has ("toString", "__proto__"), which would go wrong as a key in the room's records.
 */
export function validPlayerId(id: string): boolean {
  return /^[A-Za-z0-9_-]{8,64}$/.test(id) && !(id in Object.prototype);
}

const HOST_ACTIONS = new Set(["START_CALIBRATION", "SKIP_CALIBRATION", "START_LEARNING", "START_DANCING", "RESTART_SECTION", "LESSON", "VOICE", "FINISH_NOW", "PAUSE", "RESUME", "BACK_TO_LOBBY", "END_ROOM", "KICK", "TEAMS", "TEAMS_SHUFFLE", "TEAM_SWAP"]);
const fin = (x: unknown): x is number => typeof x === "number" && Number.isFinite(x);

export class Session {
  private out: Out[] = [];
  private changed = false;
  private scored = false;

  /**
   * `scores`: the beats of the dance being danced (kept apart from `d`: they change with every
   * bar, and the Durable Object stores them less often). `testRoutines`: the short routine of the
   * browser check can be started (local checks only).
   */
  constructor(
    public d: SessionData,
    private readonly now: () => number,
    public scores: Scores = emptyScores(),
    private readonly opts: { testRoutines?: boolean } = {},
  ) {
    // (a room stored before the dances were wired in)
    d.results ??= null;
    d.danceAt ??= null;
    if (d.routine) d.routine = { ...d.routine, mode: d.routine.mode ?? null, leadStartAt: d.routine.leadStartAt ?? null, fromBeat: d.routine.fromBeat ?? 0 };
  }

  /** A new room. `speakerAt`: the speaker page's clock when it asked, a first guess at its offset. */
  static create(code: string, now: number, speakerAt?: number): SessionData {
    const offset = fin(speakerAt) ? speakerAt - now : 0;
    return { state: createRoom(code, now + offset), routine: null, results: null, speakerOffset: offset, speakerSynced: false, speakerGoneAt: null, leaving: {}, danceAt: null, finishAt: null, lastActive: now };
  }

  /** The speaker's clock now, as well as the room knows it. */
  speakerNow(): number {
    return this.now() + this.d.speakerOffset;
  }

  expired(): boolean {
    return this.d.state.phase === "ended" || this.now() - this.d.lastActive >= IDLE_MS;
  }

  /** The look a phone coming in asked for, until apply() has given it one. */
  private wish: { id: string; look: number } | null = null;

  /** A page connected: the speaker, or a player's phone (with its id and name, the 团子 it would like, its language). */
  connect(from: From, name?: string, opts: { look?: number; lang?: string } = {}): void {
    this.d.lastActive = this.now();
    if (from.role === "speaker") {
      this.d.speakerGoneAt = null;
      if (!this.d.state.speakerConnected) this.apply({ type: "SPEAKER_CONNECTED", at: this.speakerNow() });
      // (a speaker page reloaded mid-dance: the floor so far)
      if (this.d.state.phase === "dancing" && this.d.state.difficulty) this.out.push({ to: "speaker", msg: this.floorMsg(this.d.state.difficulty) });
      return;
    }
    if (!from.playerId || !validPlayerId(from.playerId)) return;
    delete this.d.leaving[from.playerId];
    const people = this.d.people ?? {};
    const mine = Object.hasOwn(people, from.playerId) ? people[from.playerId] : undefined;
    const asked = Number.isInteger(opts.look) && opts.look! >= 0 && opts.look! < LOOKS.length ? opts.look! : this.now() % LOOKS.length;
    const look = mine?.look ?? freeLook(asked, new Set(Object.values(people).map((p) => p.look)));
    this.wish = { id: from.playerId, look };
    // (nobody has to type a name: without one they're called after their 团子)
    const lang = opts.lang === "en" ? "en" : "zh";
    const player = { id: from.playerId, name: (name ?? "").trim() || opts.look === undefined ? cleanName(name) : lookName(look, lang), isHost: false };
    this.apply({ type: "PLAYER_JOINED", at: this.speakerNow(), player }, from);
    this.wish = null;
  }

  /** A page's last connection closed. The seat (or the speaker) waits a while before it's gone. */
  disconnect(from: From): void {
    if (from.role === "speaker") {
      this.d.speakerGoneAt = this.now();
      this.changed = true;
    } else if (from.playerId && this.d.state.players.some((p) => p.id === from.playerId)) {
      // (a goodbye before it keeps its earlier deadline)
      this.d.leaving[from.playerId] = Math.min(this.d.leaving[from.playerId] ?? Infinity, this.now() + PLAYER_GRACE_MS);
      this.changed = true;
    }
  }

  /** A phone's page going away (closed, or gone to another page). The host's: the room ends soon after, unless it's back. */
  private bye(from: From): void {
    if (from.role !== "player" || !from.playerId || !this.isHost(from.playerId) || this.d.state.phase === "ended") return;
    const until = this.now() + HOST_BYE_MS;
    this.d.leaving[from.playerId] = Math.min(this.d.leaving[from.playerId] ?? until, until);
    this.changed = true;
  }

  /** The room over for everyone (the TV and the phones show it ended), as the host's 结束房间 does. */
  private endRoom(by: string): void {
    const r = this.d.routine;
    if (r) {
      const { pausedAt: _paused, ...rest } = r;
      this.d.routine = { ...rest, leadStartAt: null, fromBeat: 0 };
    }
    this.d.results = null;
    if (this.apply({ type: "END_ROOM", at: this.speakerNow(), byPlayerId: by })) {
      this.d.danceAt = null;
      this.d.finishAt = null;
      this.resetScores();
    }
  }

  handle(from: From, msg: ClientMsg): void {
    if (!msg || typeof msg !== "object") return;
    // (a deadline gone by while the alarm was late, say the lead running out: dealt with before the
    // message, so a phone's first bar of the dance isn't turned away for coming before it)
    this.tick();
    switch (msg.t) {
      case "ping":
        // (not "activity": the speaker pings every second, and an idle room should still expire)
        this.send(from, { t: "pong", id: Number(msg.id) || 0, serverAt: this.now(), speakerAt: this.d.speakerSynced || from.role === "speaker" ? this.speakerNow() : null });
        return;
      case "clock":
        // (it moves by a millisecond or two every second: the Durable Object stores it when it has
        // moved enough, not on every report)
        if (from.role !== "speaker" || !fin(msg.offsetMs)) return;
        if (!this.d.speakerSynced) this.changed = true;
        this.d.speakerOffset = msg.offsetMs;
        this.d.speakerSynced = true;
        return;
      case "act":
        this.d.lastActive = this.now();
        if (from.role === "player" && from.playerId) this.act(from, msg.action);
        return;
      case "tap":
        this.tap(from, msg.at);
        return;
      case "bye":
        this.bye(from);
        return;
      case "calibrated": {
        if (from.role !== "speaker" || !fin(msg.audioOffsetMs)) return;
        // (set first: the state message that goes out with the change says so)
        const was = this.d.calibrated;
        this.d.calibrated = true;
        if (!this.apply({ type: "CALIBRATED", at: this.speakerNow(), audioOffsetMs: Math.round(msg.audioOffsetMs) }, from)) this.d.calibrated = was;
        return;
      }
      case "lang":
        this.lang(from, msg.lang);
        return;
      case "how":
      case "look":
      case "want":
        this.person(from, msg);
        return;
      case "here":
        this.d.lastActive = this.now();
        if (from.role === "player" && from.playerId && this.d.state.players.some((p) => p.id === from.playerId)) {
          this.out.push({ to: "all", msg: { t: "here", playerId: from.playerId } });
        }
        return;
      case "beats":
        this.beats(from, msg.from, msg.offs);
        return;
      case "pulse":
        this.pulse(from, msg.e, msg.v, msg.g, msg.r, msg.o);
        return;
      case "pose":
        this.pose(from, msg.p);
        return;
      case "songAt":
        this.songAt(from, msg.startAt);
        return;
      case "songStall":
        this.songStall(from);
        return;
      case "songReady":
        this.songReady(from);
        return;
      case "songFailed":
        this.songFailed(from, msg.why);
        return;
    }
  }

  /** The host's tap while the TV's delay is measured: on to the speaker, which pairs it with its click. */
  private tap(from: From, at: unknown): void {
    if (from.role !== "player" || !from.playerId || !fin(at) || this.d.state.phase !== "calibrating" || !this.isHost(from.playerId)) return;
    this.out.push({ to: "speaker", msg: { t: "tap", at, playerId: from.playerId } });
  }

  /**
   * A phone's language: kept, and when it's the host's and it changed, the TV hears of it (the TV
   * has no buttons: it speaks its host's language).
   */
  private lang(from: From, l: unknown): void {
    if (from.role !== "player" || !from.playerId || (l !== "zh" && l !== "en") || !this.d.state.players.some((p) => p.id === from.playerId)) return;
    const langs = (this.d.langs ??= {});
    if (langs[from.playerId] === l) return;
    langs[from.playerId] = l;
    this.changed = true;
    if (this.isHost(from.playerId)) this.out.push({ to: "speaker", msg: this.stateMsg() });
  }

  /** A player's own business: how their phone follows them, another 团子, the song they'd like. Everyone hears of it. */
  private person(from: From, m: Extract<ClientMsg, { t: "how" | "look" | "want" }>): void {
    const people = this.d.people;
    if (from.role !== "player" || !from.playerId || !people || !Object.hasOwn(people, from.playerId)) return;
    const was = people[from.playerId]!;
    let next: Person = was;
    if (m.t === "how") {
      if (m.how !== "hand" && m.how !== "camera" && m.how !== "none") return;
      next = { ...was, how: m.how };
    } else if (m.t === "look") {
      if (!Number.isInteger(m.look) || m.look < 0 || m.look >= LOOKS.length) return;
      next = { ...was, look: freeLook(m.look, new Set(Object.entries(people).flatMap(([id, p]) => (id === from.playerId ? [] : [p.look])))) };
    } else {
      const { want: _was, ...rest } = was;
      if (m.id === null) next = rest;
      else {
        if (typeof m.id !== "string" || m.id === TEST_ROUTINE.id || m.id === METRONOME_ID || m.id.length > 64 || !buildShow(m.id, "dance")) return;
        next = { ...rest, want: m.id };
      }
    }
    if (next.how === was.how && next.look === was.look && next.want === was.want) return;
    this.d.people = { ...people, [from.playerId]: next };
    this.d.lastActive = this.now();
    this.changed = true;
    this.out.push({ to: "all", msg: this.stateMsg() });
  }

  /** The speaker has the song's video held at its start: the song starts (its teaching, or its video) after the lead-in. */
  private songReady(from: From): void {
    const r = this.d.routine;
    const show = this.show();
    if (from.role !== "speaker" || this.d.state.phase !== "learning" || !r || !show || show.kind !== "song" || r.leadStartAt !== null) return;
    const leadStartAt = Math.round(this.speakerNow() + LEAD_IN_MS);
    this.d.routine = { ...r, leadStartAt };
    this.d.danceAt = leadStartAt + show.leadMs;
    this.changed = true;
    this.out.push({ to: "all", msg: this.stateMsg() });
  }

  /** YouTube won't play the song here: back to the lobby, and everyone is told why. */
  private songFailed(from: From, why: unknown): void {
    const show = this.show();
    const st = this.d.state;
    if (from.role !== "speaker" || !show || show.kind !== "song" || (st.phase !== "learning" && st.phase !== "dancing")) return;
    const host = st.players.find((p) => p.isHost);
    if (!host) return;
    this.act({ role: "player", playerId: host.id }, { type: "BACK_TO_LOBBY" });
    this.out.push({ to: "all", msg: { t: "error", code: why === "offline" ? "song_offline" : "song_blocked", message: "the song's video won't play here" } });
  }

  /**
   * The speaker, while a song plays: where the dance's first beat really is, from its video's
   * clock. The room moves the beat there (BEAT_MOVED) when it's more than SONG_SYNC_MS off, however
   * far that is; a dance held for its video (songStall) starts again from there.
   */
  private songAt(from: From, startAt: unknown): void {
    const st = this.d.state;
    const r = this.d.routine;
    const show = this.show();
    if (from.role !== "speaker" || typeof startAt !== "number" || !fin(startAt)) return;
    if (st.phase !== "dancing" || !show || show.kind !== "song" || st.routineStartAt === null || !r || r.fromBeat !== 0 || r.pausedAt !== undefined) return;
    const to = Math.round(startAt);
    const held = r.heldAt !== undefined;
    if (!held && Math.abs(to - st.routineStartAt) < SONG_SYNC_MS) return;
    if (held) {
      const { heldAt: _was, ...rest } = r;
      this.d.routine = rest;
      this.changed = true;
    }
    if (to !== st.routineStartAt && this.apply({ type: "BEAT_MOVED", at: this.speakerNow(), routineStartAt: to }, from)) this.d.finishAt = this.endOf(show);
    else if (held) {
      this.d.finishAt = this.endOf(show);
      this.out.push({ to: "all", msg: this.stateMsg() });
    }
  }

  /**
   * The speaker: the song's video should be playing and isn't (stalled, an ad, stopped till someone
   * taps it). The dance waits for it (heldAt): the coach and the phones stop with the song, and the
   * next songAt starts them again from where the video is, however long that took.
   */
  private songStall(from: From): void {
    const st = this.d.state;
    const r = this.d.routine;
    const show = this.show();
    if (from.role !== "speaker" || !r || !show || show.kind !== "song" || st.phase !== "dancing" || st.routineStartAt === null) return;
    if (r.pausedAt !== undefined || r.heldAt !== undefined || r.fromBeat !== 0) return;
    this.d.routine = { ...r, heldAt: Math.round(this.speakerNow()) };
    this.changed = true;
    this.out.push({ to: "all", msg: this.stateMsg() });
  }

  /** When each phone's last pulse went on to the speaker (not kept: a pulse is only for now). */
  private readonly pulsedAt = new Map<string, number>();

  /**
   * A phone's pulse: on to the speaker, at most one movement-only pulse every PULSE_GAP_MS from a
   * phone (one with a verdict always goes: there's one a beat). Between dances too, without a verdict:
   * somebody shaking their phone in the lobby sees their 团子 hop on the TV.
   */
  private pulse(from: From, e: unknown, v: unknown, g: unknown, r: unknown, o: unknown): void {
    const st = this.d.state;
    const playing = st.phase === "learning" || st.phase === "dancing";
    if (from.role !== "player" || !from.playerId || (!playing && st.phase !== "lobby" && st.phase !== "results")) return;
    if (!st.players.some((p) => p.id === from.playerId) || typeof e !== "number" || !Number.isFinite(e)) return;
    const verdict = playing && (v === "hit" || v === "close" || v === "miss") ? v : null;
    const now = this.now();
    const before = this.pulsedAt.get(from.playerId);
    if (!verdict && before !== undefined && now - before < PULSE_GAP_MS) return;
    this.pulsedAt.set(from.playerId, now);
    // (with a verdict: how well it was danced, and the parts a camera saw wrong)
    const rating = verdict && Number.isInteger(r) && (r as number) >= 0 && (r as number) <= 4 ? (r as number) : null;
    const wrong = verdict && Number.isInteger(o) && (o as number) > 0 && (o as number) < 1 << 11 ? (o as number) : null;
    this.out.push({
      to: "speaker",
      msg: { t: "pulse", playerId: from.playerId, e: Math.round(Math.min(1, Math.max(0, e)) * 100) / 100, v: verdict, ...(verdict && g === true ? { g: true as const } : {}), ...(rating !== null ? { r: rating } : {}), ...(wrong !== null ? { o: wrong } : {}) },
    });
  }

  /** When each camera player's last pose went on to the speaker. */
  private readonly posedAt = new Map<string, number>();

  /** A camera player's joints, while a dance plays: on to the speaker (not kept), at most one every POSE_GAP_MS. */
  private pose(from: From, p: unknown): void {
    const st = this.d.state;
    if (from.role !== "player" || !from.playerId || (st.phase !== "learning" && st.phase !== "dancing")) return;
    if (!st.players.some((pl) => pl.id === from.playerId)) return;
    if (!Array.isArray(p) || p.length !== POSE_LEN || !p.every((n) => Number.isInteger(n) && Math.abs(n) <= POSE_MAX)) return;
    const now = this.now();
    const before = this.posedAt.get(from.playerId);
    if (before !== undefined && now - before < POSE_GAP_MS) return;
    this.posedAt.set(from.playerId, now);
    this.out.push({ to: "speaker", msg: { t: "pose", playerId: from.playerId, p: p as number[] } });
  }

  /** A phone's beats of the dance being danced: kept, and the floor so far goes to the speaker. */
  private beats(from: From, first: unknown, offs: unknown): void {
    const st = this.d.state;
    const r = this.d.routine;
    if (from.role !== "player" || st.phase !== "dancing" || !r || st.routineStartAt === null || !st.difficulty) return;
    const player = st.players.find((p) => p.id === from.playerId);
    if (!player || !Array.isArray(offs) || offs.length > MAX_BEATS_PER_MSG || !Number.isInteger(first)) return;
    let f = first as number;
    let list: unknown[] = offs;
    let took = false;
    // beats before the one 这一段再来 went back to were danced before it, and stay: a bar of them
    // that comes in late still counts, whatever the time now
    if (f < r.fromBeat) {
      const before = Math.min(list.length, r.fromBeat - f);
      if (!addBeats(this.scores, player.id, player.name, f, list.slice(0, before), r.totalBeats, st.difficulty)) return;
      took = true;
      list = list.slice(before);
      f = r.fromBeat;
    }
    // the rest: only beats of this run that the room has heard (a beat of slack for the clocks)
    const heard = this.beatHeard(this.speakerNow());
    if (list.length && f + list.length - 1 <= heard + 1) took = addBeats(this.scores, player.id, player.name, f, list, r.totalBeats, st.difficulty) || took;
    if (!took) return;
    this.scored = true;
    this.out.push({ to: "speaker", msg: this.floorMsg(st.difficulty) });
  }

  /** The floor so far, for the TV: with 分两队比赛 on, the two teams' scores too. */
  private floorMsg(difficulty: Difficulty): ServerMsg {
    const teams = this.teamsFor();
    return { t: "floor", ...floorOf(this.scores, difficulty), ...(teams ? { teams: liveTeams(this.scores, difficulty, teams, this.d.danceArrive) } : {}) };
  }

  /**
   * 分两队比赛's teams for the dance being danced: whoever was on a team during it, those gone since
   * too (leaving can't lift a team). Not the metronome (a timing test, not a dance).
   */
  private teamsFor(): Teams | undefined {
    if (!this.d.teams || this.d.routine?.routineId === METRONOME_ID) return undefined;
    return { ...(this.d.danceTeams ?? {}), ...this.d.teams };
  }

  /**
   * 分两队比赛, the host's: on or off, the teams dealt again, someone moved across. Between dances
   * only (the lobby, the results): nobody changes sides in the middle of one.
   */
  private teamsAct(from: From, a: Extract<HostAction, { type: "TEAMS" | "TEAMS_SHUFFLE" | "TEAM_SWAP" }>): void {
    const by = from.playerId!;
    if (!this.isHost(by)) return this.send(from, { t: "error", code: "not_host", message: `player ${by} is not the host` });
    const phase = this.d.state.phase;
    if (phase !== "lobby" && phase !== "results") return this.send(from, { t: "error", code: "bad_phase", message: `teams change between dances, not while ${phase}` });
    const order = this.d.state.players.map((p) => p.id);
    if (a.type === "TEAMS") {
      if (a.on === true) {
        if (this.d.teams) return;
        this.d.teams = dealTeams(order);
        this.d.teamWins = [0, 0];
      } else {
        if (!this.d.teams) return;
        delete this.d.teams;
        delete this.d.teamWins;
      }
    } else if (!this.d.teams) return;
    else if (a.type === "TEAMS_SHUFFLE") {
      this.d.teams = dealTeams(order, Math.random);
      this.d.teamWins = [0, 0];
    } else {
      const id = String(a.playerId);
      if (!Object.hasOwn(this.d.teams, id)) return;
      // (not the last one on a team, with two or more in the room: there'd be nobody to play against)
      const sizes = teamSizes(this.d.teams);
      if (sizes[this.d.teams[id]!] === 1 && sizes[0] + sizes[1] >= 2) return this.send(from, { t: "error", code: "team_empty", message: "a team can't be left with nobody" });
      this.d.teams = swapTeam(this.d.teams, id);
    }
    this.changed = true;
    this.out.push({ to: "all", msg: this.stateMsg() });
  }

  private act(from: From, a: HostAction): void {
    if (!a || typeof a !== "object" || !HOST_ACTIONS.has(a.type)) return;
    const by = from.playerId!;
    const at = this.speakerNow();
    const r = this.d.routine;
    switch (a.type) {
      case "START_LEARNING": {
        if (!this.isHost(by)) return this.send(from, { t: "error", code: "not_host", message: `player ${by} is not the host` });
        const id = String(a.routineId).slice(0, 64);
        const show = id === TEST_ROUTINE.id && !this.opts.testRoutines ? null : buildShow(id, a.mode === "dance" ? "dance" : "learn");
        if (!show) return this.send(from, { t: "error", code: "no_routine", message: `unknown routine ${id}` });
        // (the dance starts at once: measuring the TV's delay is the host's to choose, from the
        // lobby, 校准电视延迟. Steve, 2026-11-12: pick a song, and it plays)
        // the first warm-up beat a moment from now, on a whole millisecond (the metronome has none:
        // it waits for the host's START_DANCING; a song waits for the speaker to have its video
        // ready, songReady)
        const leadStartAt = show.lead.length && show.kind !== "song" ? Math.round(at + LEAD_IN_MS) : null;
        // (every song's beat was measured in its video: its intro is the show's)
        const introMs = Math.round(show.introMs);
        // (set first: the state message that goes out with the change carries them)
        const results = this.d.results;
        this.d.routine = { routineId: show.id, bpm: show.bpm, beatsPerBar: 4, totalBeats: show.dance.length, mode: show.mode, leadStartAt, fromBeat: 0, introMs };
        this.d.results = null;
        if (this.apply({ type: "START_LEARNING", at, byPlayerId: by, routineId: show.id, difficulty: show.difficulty, bpm: show.bpm }, from)) {
          this.d.danceAt = leadStartAt === null ? null : leadStartAt + show.leadMs;
          this.d.finishAt = null;
          this.d.restFrom ??= at;
          this.resetScores();
        } else {
          this.d.routine = r;
          this.d.results = results;
        }
        return;
      }
      case "START_DANCING":
      case "RESTART_SECTION": {
        const show = this.show();
        if (!show || !r) return this.send(from, { t: "error", code: "no_routine", message: "pick a routine first" });
        // (a song plays on in its video: no going back a phrase in it)
        if (a.type === "RESTART_SECTION" && show.kind === "song") return this.send(from, { t: "error", code: "not_for_songs", message: "a song can't go back a phrase" });
        // 这一段再来 goes back to the start of the 8-count the room is hearing (the metronome, and a
        // dance that hasn't begun: to the top); 开始跳 starts the dance from its first beat
        const fromBeat = a.type === "RESTART_SECTION" && show.routine && this.d.state.phase === "dancing" ? phraseStart(show, this.anchors(), at - this.d.state.audioOffsetMs) : 0;
        // the beat comes after a moment and a count-in (a song: its video from the start, and its
        // intro), on a whole millisecond
        const routineStartAt = Math.round(at + COUNT_LEAD_MS + introOf(show, this.anchors()));
        const results = this.d.results;
        const { pausedAt: _go, ...unpaused } = r;
        this.d.routine = { ...unpaused, leadStartAt: null, fromBeat };
        this.d.results = null;
        if (this.apply({ type: a.type, at, byPlayerId: by, routineStartAt }, from)) {
          this.d.danceAt = null;
          this.d.finishAt = this.endOf(show);
          this.d.restFrom ??= at;
          if (fromBeat > 0) {
            clearFrom(this.scores, fromBeat);
            this.scored = true;
            if (this.d.state.difficulty) this.out.push({ to: "speaker", msg: this.floorMsg(this.d.state.difficulty) });
          } else {
            this.resetScores();
            // (the TV's floor, team bar and combo start again at once, not when the next bar comes in)
            if (this.d.state.difficulty) this.out.push({ to: "speaker", msg: this.floorMsg(this.d.state.difficulty) });
          }
        } else {
          this.d.routine = r;
          this.d.results = results;
        }
        return;
      }
      case "LESSON": {
        const show = this.show();
        const st = this.d.state;
        if (!this.isHost(by)) return this.send(from, { t: "error", code: "not_host", message: `player ${by} is not the host` });
        if (!show || !r || st.phase !== "learning" || r.leadStartAt === null || r.pausedAt !== undefined || !show.lead.some((b) => b.part)) return this.send(from, { t: "error", code: "bad_phase", message: `no lesson going on in phase ${st.phase}` });
        // the beat everyone hears as it's asked for
        const heard = at - st.audioOffsetMs - r.leadStartAt;
        let i = 0;
        while (i + 1 < show.lead.length && show.lead[i + 1]!.at <= heard) i++;
        const to = a.to === "next" ? onAt(show.lead, i) : againAt(show.lead, i);
        // (the last move learned: on with the dance)
        if (to === null) return this.act(from, { type: "START_DANCING" });
        const leadStartAt = Math.round(at + LESSON_LEAD_MS - show.lead[to]!.at);
        this.d.routine = { ...r, leadStartAt };
        this.d.danceAt = leadStartAt + show.leadMs;
        this.changed = true;
        this.out.push({ to: "all", msg: this.stateMsg() });
        return;
      }
      case "VOICE": {
        if (!this.isHost(by)) return this.send(from, { t: "error", code: "not_host", message: `player ${by} is not the host` });
        const quiet = a.on === false;
        if (quiet === !!this.d.quiet) return;
        if (quiet) this.d.quiet = true;
        else delete this.d.quiet;
        this.changed = true;
        this.out.push({ to: "all", msg: this.stateMsg() });
        return;
      }
      case "FINISH_NOW": {
        const show = this.show();
        const st = this.d.state;
        if (!this.isHost(by)) return this.send(from, { t: "error", code: "not_host", message: `player ${by} is not the host` });
        if (st.phase !== "dancing" || !show || !r || st.routineStartAt === null) return this.send(from, { t: "error", code: "bad_phase", message: `FINISH_NOW not allowed in phase ${st.phase}` });
        const danceOver = st.routineStartAt + show.danceMs - msAt(show, r.fromBeat) + st.audioOffsetMs + LAST_BAR_MS;
        if (at < danceOver) return this.send(from, { t: "error", code: "too_early", message: "the dance isn't over yet" });
        this.finish();
        return;
      }
      case "PAUSE": {
        const st = this.d.state;
        if (!this.isHost(by)) return this.send(from, { t: "error", code: "not_host", message: `player ${by} is not the host` });
        // (something has to be playing: the lead, or the dance)
        const playing = r && ((st.phase === "learning" && r.leadStartAt !== null) || st.phase === "dancing");
        if (!r || !playing || r.pausedAt !== undefined) return this.send(from, { t: "error", code: "bad_phase", message: `nothing to pause in phase ${st.phase}` });
        this.d.routine = { ...r, pausedAt: Math.round(at) };
        this.changed = true;
        this.out.push({ to: "all", msg: this.stateMsg() });
        return;
      }
      case "RESUME": {
        const st = this.d.state;
        if (!this.isHost(by)) return this.send(from, { t: "error", code: "not_host", message: `player ${by} is not the host` });
        if (!r || r.pausedAt === undefined) return this.send(from, { t: "error", code: "bad_phase", message: "not paused" });
        // everything moves later by the time paused: it picks up a moment from now, the last
        // moments before the pause first again (a run-up)
        const shift = Math.max(0, Math.round(at + RESUME_LEAD_MS - r.pausedAt));
        // (held for the video too: 继续 tells the video to play again; if it doesn't, it's held again)
        const { pausedAt: _was, heldAt: _held, ...rest } = r;
        if (st.phase === "dancing" && st.routineStartAt !== null) {
          this.d.routine = rest;
          if (!this.apply({ type: "RESUMED", at, byPlayerId: by, routineStartAt: st.routineStartAt + shift }, from)) {
            this.d.routine = r;
            return;
          }
          if (this.d.finishAt !== null) this.d.finishAt += shift;
          return;
        }
        this.d.routine = { ...rest, leadStartAt: rest.leadStartAt === null ? null : rest.leadStartAt + shift };
        if (this.d.danceAt !== null) this.d.danceAt += shift;
        this.changed = true;
        this.out.push({ to: "all", msg: this.stateMsg() });
        return;
      }
      case "SKIP_CALIBRATION":
        this.apply({ type: "SKIP_CALIBRATION", at, byPlayerId: by }, from);
        return;
      case "TEAMS":
      case "TEAMS_SHUFFLE":
      case "TEAM_SWAP":
        this.teamsAct(from, a);
        return;
      case "KICK":
        if (this.apply({ type: "KICK", at, byPlayerId: by, playerId: String(a.playerId) }, from)) {
          delete this.d.leaving[String(a.playerId)];
          if (this.d.langs) delete this.d.langs[String(a.playerId)];
          this.out.push({ close: String(a.playerId) });
        }
        return;
      case "BACK_TO_LOBBY":
      case "END_ROOM": {
        const results = this.d.results;
        const { pausedAt: _paused, ...rest } = r ?? ({} as RoutineInfo);
        this.d.routine = r ? { ...rest, leadStartAt: null, fromBeat: 0 } : null;
        this.d.results = null;
        if (this.apply({ type: a.type, at, byPlayerId: by }, from)) {
          this.d.danceAt = null;
          this.d.finishAt = null;
          this.resetScores();
        } else {
          this.d.routine = r;
          this.d.results = results;
        }
        return;
      }
      default:
        this.apply({ type: a.type, at, byPlayerId: by }, from);
    }
  }

  /** The room's clock reached a deadline: a speaker or a phone gone for good, the dance's turn, a routine over. */
  tick(): void {
    const now = this.now();
    if (this.d.speakerGoneAt !== null && now - this.d.speakerGoneAt >= SPEAKER_GRACE_MS) {
      this.d.speakerGoneAt = null;
      this.d.danceAt = null;
      this.d.finishAt = null;
      if (this.d.routine) this.d.routine = { ...this.d.routine, leadStartAt: null, fromBeat: 0 };
      this.apply({ type: "SPEAKER_DISCONNECTED", at: this.speakerNow() });
    }
    for (const [id, until] of Object.entries(this.d.leaving)) {
      if (now < until) continue;
      delete this.d.leaving[id];
      // the host gone for good: the room ends for everyone, the TV too (not handed to the next phone)
      if (this.isHost(id) && this.d.state.phase !== "ended") {
        this.changed = true;
        this.endRoom(id);
        continue;
      }
      if (this.d.langs) delete this.d.langs[id];
      this.changed = true;
      this.apply({ type: "PLAYER_LEFT", at: this.speakerNow(), playerId: id });
    }
    // (paused, or held for the song's video: the lead's end and the dance's end wait)
    const paused = this.d.routine?.pausedAt !== undefined || this.d.routine?.heldAt !== undefined;
    if (!paused && this.d.danceAt !== null && this.speakerNow() >= this.d.danceAt) {
      const leadEnd = this.d.danceAt;
      this.d.danceAt = null;
      const show = this.show();
      // the dance follows the lead beat for beat: its first beat a count-in after the lead's last
      // (a song's: its intro after, the video starting as the lead ends)
      if (show && this.d.state.phase === "learning" && this.apply({ type: "LEARNING_DONE", at: this.speakerNow(), routineStartAt: leadEnd + introOf(show, this.anchors()) })) this.d.finishAt = this.endOf(show);
    }
    if (!paused && this.d.finishAt !== null && this.speakerNow() >= this.d.finishAt) {
      if (this.d.state.phase === "dancing") this.finish();
      else this.d.finishAt = null;
    }
  }

  /** The room's clock time of the next deadline, or null. */
  nextWake(): number | null {
    const times: number[] = [...Object.values(this.d.leaving)];
    if (this.d.speakerGoneAt !== null) times.push(this.d.speakerGoneAt + SPEAKER_GRACE_MS);
    // (paused: the lead's end and the dance's end wait for 继续; held: for the song's video)
    if (this.d.routine?.pausedAt === undefined && this.d.routine?.heldAt === undefined) {
      if (this.d.danceAt !== null) times.push(this.d.danceAt - this.d.speakerOffset);
      if (this.d.finishAt !== null) times.push(this.d.finishAt - this.d.speakerOffset);
    }
    times.push(this.d.lastActive + IDLE_MS);
    return Math.min(...times);
  }

  /**
   * What to send since the last flush, whether the stored data changed, and whether the beats of
   * the dance did (`scores`).
   */
  flush(): { out: Out[]; changed: boolean; scored: boolean } {
    const r = { out: this.out, changed: this.changed, scored: this.scored };
    this.out = [];
    this.changed = false;
    this.scored = false;
    return r;
  }

  /** The state message every page gets (the TV takes its language from it: its host's). */
  stateMsg(): ServerMsg {
    const host = this.d.state.players.find((p) => p.isHost);
    const lang = host ? this.d.langs?.[host.id] : undefined;
    return {
      t: "state",
      state: this.d.state,
      routine: this.d.routine,
      results: this.d.results,
      ...(this.d.calibrated ? { calibrated: true } : {}),
      ...(this.d.learned ? { learned: true } : {}),
      ...(lang ? { lang } : {}),
      ...(this.d.people ? { people: this.d.people } : {}),
      ...(this.d.teams ? { teams: this.d.teams, teamWins: this.d.teamWins ?? [0, 0] } : {}),
      ...(this.d.quiet ? { quiet: true } : {}),
    };
  }

  /** The routine the room is on, as a show. */
  private show(): Show | null {
    return this.d.routine ? buildShow(this.d.routine.routineId, this.d.routine.mode) : null;
  }

  private anchors(): Anchors {
    return { leadStartAt: this.d.routine?.leadStartAt ?? null, danceStartAt: this.d.state.routineStartAt, fromBeat: this.d.routine?.fromBeat ?? 0, introMs: this.d.routine?.introMs ?? null };
  }

  /** Speaker time the routine being danced is over: its last cool-down beat heard, and a margin. */
  private endOf(show: Show): number | null {
    const start = this.d.state.routineStartAt;
    if (start === null) return null;
    return start + show.danceMs - msAt(show, this.d.routine?.fromBeat ?? 0) + show.tailMs + this.d.state.audioOffsetMs + FINISH_MARGIN_MS;
  }

  /**
   * The dance is over: the results from the beats the phones sent go out with the new state, and
   * with them, every few dances, a word to have some water or, after half an hour, a rest.
   */
  private finish(): void {
    const st = this.d.state;
    const r = this.d.routine;
    const now = this.speakerNow();
    this.d.finishAt = null;
    let results = r && st.difficulty ? resultsOf(this.scores, st.players.map((p) => p.id), r.routineId, st.difficulty, r.totalBeats, this.teamsFor(), this.d.danceArrive) : null;
    // 分两队比赛: the dance the winner has won goes on its tally
    const wins: [number, number] = [...(this.d.teamWins ?? [0, 0])];
    if (results?.teams) {
      if (results.teams.winner !== null) wins[results.teams.winner]++;
      results = { ...results, teams: { ...results.teams, wins } };
    }
    // (only with results to say it with)
    const danced = (this.d.danced ?? 0) + (results ? 1 : 0);
    const rest = !!results && this.d.restFrom != null && now - this.d.restFrom >= REST_AFTER_MS;
    const remind = !results ? null : rest ? "rest" : danced % WATER_EVERY === 0 ? "water" : null;
    this.d.results = results && remind ? { ...results, remind } : results;
    // (before the state goes out with the results: it carries the tally too)
    const wonBefore = this.d.teamWins;
    if (results?.teams && this.d.teams) this.d.teamWins = wins;
    if (r) this.granted(r.routineId);
    if (!this.apply({ type: "FINISH", at: now })) {
      this.d.results = null;
      this.d.teamWins = wonBefore;
      return;
    }
    this.d.danced = danced;
    if (rest) this.d.restFrom = null;
    this.learnDelay();
  }

  /**
   * The TV's delay from how everyone moved in the dance just over (tally.ts's learnedShift), so the
   * phones flash and judge the next one on the beat as the room hears it, nobody tapping to measure
   * it. A room that measured it (校准电视延迟) keeps that; a small shift is left for the next dance
   * to look at again.
   */
  private learnDelay(): void {
    if (this.d.calibrated) return;
    const shift = learnedShift(this.scores);
    if (shift === null || Math.abs(shift) < LEARN_MIN_SHIFT_MS) return;
    const next = Math.min(LEARN_MAX_MS, Math.max(0, this.d.state.audioOffsetMs + shift));
    if (next === this.d.state.audioOffsetMs) return;
    // (set first: the state message that goes out with the change says so)
    const was = this.d.learned;
    this.d.learned = true;
    if (!this.apply({ type: "DELAY_LEARNED", at: this.speakerNow(), audioOffsetMs: next })) this.d.learned = was;
  }

  /** Everyone in the room has a 团子 of their own, and nobody who's gone keeps one. */
  private keepPeople(): void {
    const was = this.d.people ?? {};
    const players = this.d.state.players;
    if (players.length === Object.keys(was).length && players.every((p) => Object.hasOwn(was, p.id))) return;
    const next: Record<string, Person> = {};
    for (const p of players) if (Object.hasOwn(was, p.id)) next[p.id] = was[p.id]!;
    for (const [i, p] of players.entries()) {
      if (Object.hasOwn(next, p.id)) continue;
      const wish = this.wish?.id === p.id ? this.wish.look : i;
      next[p.id] = { look: freeLook(wish, new Set(Object.values(next).map((x) => x.look))), how: "none" };
    }
    this.d.people = next;
  }

  /** A dance somebody asked for has been danced: it's off their wish. */
  private granted(id: string): void {
    const people = this.d.people;
    if (!people || !Object.values(people).some((p) => p.want === id)) return;
    this.d.people = Object.fromEntries(
      Object.entries(people).map(([k, p]) => {
        const { want, ...rest } = p;
        return [k, want === id || want === undefined ? rest : p];
      }),
    );
  }

  /**
   * 分两队比赛 keeps up with the room: someone new goes onto the smaller team, someone gone is off
   * theirs. While a dance plays, everyone on a team during it is remembered for its score.
   */
  private keepTeams(): void {
    let t = this.d.teams;
    const phase = this.d.state.phase;
    const playing = phase === "learning" || phase === "dancing";
    // (a dance was on until now: this is its end)
    const ended = !playing && !!this.d.danceTeams;
    if (!t || !playing) {
      delete this.d.danceTeams;
      delete this.d.danceArrive;
    }
    if (!t) return;
    if (playing) this.d.danceTeams = { ...(this.d.danceTeams ?? {}), ...t };
    const here = new Set(this.d.state.players.map((p) => p.id));
    let left = false;
    for (const id of Object.keys(t)) {
      if (here.has(id)) continue;
      t = leaveTeam(t, id);
      left = true;
    }
    for (const id of here) {
      if (Object.hasOwn(t, id)) continue;
      // (back during the dance after their seat had gone: the team they danced for, so their beats stay with it)
      const was = playing ? this.d.danceTeams?.[id] : undefined;
      t = was !== undefined ? { ...t, [id]: was } : joinTeam(t, id);
    }
    if (playing) {
      // when each came into the dance (the first time: coming back doesn't move it)
      const arrive = { ...(this.d.danceArrive ?? {}) };
      for (const id of here) if (!Object.hasOwn(arrive, id)) arrive[id] = this.danceBeatNow();
      this.d.danceArrive = arrive;
    }
    // between dances, a team its last dancer left (now, or in the dance just over) gets someone from
    // the other, so the next dance is a contest: the last to come in on it, not the host when there's
    // anyone else
    if (!playing && (left || ended)) {
      const [red, blue] = teamSizes(t);
      if (Math.min(red, blue) === 0 && Math.max(red, blue) >= 2) {
        const big = red > blue ? 0 : 1;
        const mates = this.d.state.players.filter((p) => t![p.id] === big);
        const mover = [...mates].reverse().find((p) => !p.isHost) ?? mates.at(-1);
        if (mover) t = swapTeam(t, mover.id);
      }
    }
    this.d.teams = t;
    if (playing) this.d.danceTeams = { ...this.d.danceTeams, ...t };
  }

  /** The dance's beat the room hears now (0 before the dance starts, while it's learned, or with no beat yet). */
  private danceBeatNow(): number {
    const st = this.d.state;
    const r = this.d.routine;
    if (st.phase !== "dancing" || !r || st.routineStartAt === null) return 0;
    const beat = Math.floor(this.beatHeard(r.pausedAt ?? r.heldAt ?? this.speakerNow()));
    return Math.max(0, Math.min(r.totalBeats, beat));
  }

  /** Which beat of the dance (and how far through it) the room hears at speaker time `at`, while it's danced. */
  private beatHeard(at: number): number {
    const st = this.d.state;
    const r = this.d.routine!;
    const show = this.show();
    const since = at - st.audioOffsetMs - (st.routineStartAt ?? 0);
    return show ? beatAt(show, msAt(show, r.fromBeat) + since) : r.fromBeat + since / (60000 / r.bpm);
  }

  private resetScores(): void {
    if (!Object.keys(this.scores.offs).length) return;
    this.scores = emptyScores();
    this.scored = true;
  }

  private isHost(playerId: string): boolean {
    return !!this.d.state.players.find((p) => p.id === playerId)?.isHost;
  }

  private send(from: From, msg: ServerMsg): void {
    this.out.push({ to: from.role === "speaker" ? "speaker" : { player: from.playerId ?? "" }, msg });
  }

  /** Through the state machine. A refused event goes back to whoever asked, as an error. */
  private apply(ev: RoomEvent, from?: From): boolean {
    try {
      this.d.state = reduce(this.d.state, ev);
      this.keepPeople();
      this.keepTeams();
      this.changed = true;
      this.out.push({ to: "all", msg: this.stateMsg() });
      return true;
    } catch (e) {
      if (!(e instanceof RoomError)) throw e;
      if (from) this.send(from, { t: "error", code: e.code, message: e.message });
      return false;
    }
  }
}

/** A name as a person typed it: trimmed, at most 16 characters, never empty. */
export function cleanName(name: string | undefined): string {
  const n = [...(name ?? "").replace(/\s+/g, " ").trim()].slice(0, 16).join("");
  return n || "Player";
}

/** A room code from 4 random characters of the alphabet. */
export function makeCode(alphabet: string, random: (n: number) => number): string {
  let s = "";
  for (let i = 0; i < 4; i++) s += alphabet[random(alphabet.length)];
  return s;
}
