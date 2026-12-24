// What the pages and the room say to each other over the room's WebSocket. Every time in here is
// speaker time (the speaker page's timeOrigin + performance.now(), the room's one clock: client's
// common.ts pageClock, games/party-base/CONTRACTS.md), except `serverAt`, the room's own clock.
import type { Difficulty, RoomState } from "../../../party-base/src/index";
import type { Mode } from "./show";
import type { Verdict } from "./taps";

/** Host actions a phone may ask for. The room stamps `at` and fills in what's its to decide. */
export type HostAction =
  | { type: "START_CALIBRATION" }
  | { type: "SKIP_CALIBRATION" }
  /** Pick a routine and start it: the warm-up (and the teaching, unless mode is "dance"), then the dance by itself. */
  | { type: "START_LEARNING"; routineId: string; mode?: Mode }
  /** Skip what is left before the dance; from the results: the same dance again. */
  | { type: "START_DANCING" }
  /** 这一段再来: back to the start of the 8-count the room is in, after a count-in. */
  | { type: "RESTART_SECTION" }
  /** In the lesson: this part once more (再来一遍), or on to the next move (会了，下一个; after the last one, the dance). */
  | { type: "LESSON"; to: "again" | "next" }
  /** The teacher's voice, on or off (it's on to start with). */
  | { type: "VOICE"; on: boolean }
  /** 看结果: skip the cool-down. Only once the whole dance has been heard. */
  | { type: "FINISH_NOW" }
  /** 暂停: everything stops where it is (the music, the video, the coach, the phones' judging). */
  | { type: "PAUSE" }
  /** 继续: after a moment's run-up the dance carries on from where it stopped. */
  | { type: "RESUME" }
  /** Stop: from the results, or in the middle of anything. */
  | { type: "BACK_TO_LOBBY" }
  | { type: "END_ROOM" }
  | { type: "KICK"; playerId: string }
  /** 分两队比赛, on or off (between dances): on deals everyone into Red and Blue, as even as can be. */
  | { type: "TEAMS"; on: boolean }
  /** Deal the teams again, shuffled (and the dances won start again). */
  | { type: "TEAMS_SHUFFLE" }
  /** Move someone to the other team. */
  | { type: "TEAM_SWAP"; playerId: string };

/** 分两队比赛: 0 is 红队 (Red), 1 is 蓝队 (Blue). */
export type Team = 0 | 1;

/**
 * How a phone follows its player: in their hand (the motion sensor), its camera on them, or not at
 * all yet (none: nobody has given it leave), and then nothing it says is a miss.
 */
export type How = "hand" | "camera" | "none";

/** What the room knows of each player besides party-base's: their 团子 (shared/looks.ts), how their phone follows them, the song they'd like. */
export interface Person {
  look: number;
  how: How;
  want?: string;
}

export type ClientMsg =
  /** Anyone: answered at once with a pong. Phones use its speakerAt, the speaker its serverAt. */
  | { t: "ping"; id: number }
  /**
   * The speaker, every second: its clock minus the room's (speakerAt = serverAt + offsetMs),
   * from its own pings, and the round trip of the probes it used.
   */
  | { t: "clock"; offsetMs: number; rttMs: number }
  /** The host. */
  | { t: "act"; action: HostAction }
  /** The host's tap while the room measures the TV's delay, in speaker time: passed on to the speaker. */
  | { t: "tap"; at: number }
  /** A phone's language, when it connects and when it's switched: the TV speaks its host's. */
  | { t: "lang"; lang: Lang }
  /** How this phone follows its player, when it connects and when that changes. */
  | { t: "how"; how: How }
  /** Another 团子, please: this one, or the next one round nobody has. */
  | { t: "look"; look: number }
  /** 点歌: a song (or a dance) this player would like next; null: never mind. */
  | { t: "want"; id: string | null }
  /** The speaker after calibrateFromTaps(): how late the room hears its sound. */
  | { t: "calibrated"; audioOffsetMs: number }
  /** (was a phone's 我在 button, gone 12-10; old pages may still send it: the big screen lights the name up) */
  | { t: "here" }
  /**
   * A phone, while the dance plays: how its player did on dance beats `from`, `from + 1`, … (at most
   * MAX_BEATS_PER_MSG, each once it has been heard). A number: how far the move was from the beat as
   * the room heard it, in ms (negative: early); null: no move near it. The phone scores (party-base's
   * scoreBeats); the room keeps the beats and works out the floor and the results.
   */
  | { t: "beats"; from: number; offs: (number | null)[] }
  /**
   * A phone, a few times a second while a dance plays (and between dances when it's shaken: its 团子
   * on the TV hops with it): how much its player is moving (0 to 1), and with the first one after a
   * beat is judged, that beat's verdict (g: the beat is a gold move).
   * Passed on to the speaker (each player's little dancer on the TV, the gold moves' cheer) and not
   * kept: the beats above are what counts.
   */
  | { t: "pulse"; e: number; v?: Verdict | null; g?: true; r?: number; o?: number }
  /** A camera player's joints for the TV, a dozen times a second (client/camera/body.ts liveJoints: 15 joints, x then y, cm). */
  | { t: "pose"; p: number[] }
  /** The page going away (closed, or another page): the host's ends the room soon after, unless it's back (HOST_BYE_MS). */
  | { t: "bye" }
  /**
   * The speaker, while a song plays from YouTube: when the dance's first beat is (speaker time), as
   * its video is really playing. The room moves the beat there if it's off.
   */
  | { t: "songAt"; startAt: number }
  /**
   * The speaker, while a song plays: its video should be playing and isn't (stalled, an ad, or
   * stopped till someone taps it). The room holds the dance (RoutineInfo.heldAt) till the video
   * plays again; the next songAt starts it from where the video is.
   */
  | { t: "songStall" }
  /** The speaker: the song picked is loaded and held at its start; the room starts it (after the lead-in). */
  | { t: "songReady" }
  /** The speaker: YouTube won't play the song here (bad), or can't be reached (offline). Back to the lobby. */
  | { t: "songFailed"; why: "bad" | "offline" };

/** The pages' two languages. */
export type Lang = "zh" | "en";

export type ServerMsg =
  | { t: "welcome"; role: "speaker" | "player"; you: string | null }
  /**
   * calibrated: this room has measured its TV's delay (校准). learned: it has learned it from how
   * everyone danced instead. lang: the host's phone's language, which the TV speaks (it has no
   * buttons of its own); absent until the host's phone has said. teams: 分两队比赛 is on, and who is
   * on which team; teamWins: the dances [Red, Blue] have won since the teams were dealt. people: each
   * player's 团子, how their phone follows them, and the song they'd like. `quiet`: the teacher says
   * nothing out loud.
   */
  | { t: "state"; state: RoomState; routine: RoutineInfo | null; results: Results | null; people?: Record<string, Person>; calibrated?: boolean; learned?: boolean; lang?: Lang; teams?: Record<string, Team>; teamWins?: [number, number]; quiet?: boolean }
  /** serverAt: the room's clock when the ping came in; speakerAt: the speaker's then (null: no speaker yet). */
  | { t: "pong"; id: number; serverAt: number; speakerAt: number | null }
  | { t: "tap"; at: number; playerId: string }
  | { t: "here"; playerId: string }
  /**
   * To the speaker: a phone's pulse (its player's movement now, a beat's verdict, g: on a gold move,
   * r: how well it was danced (shared/taps.ts ratingOf), o: the parts a camera saw wrong (a bit each,
   * client/camera/body.ts PARTS)).
   */
  | { t: "pulse"; playerId: string; e: number; v: Verdict | null; g?: true; r?: number; o?: number }
  /** To the speaker: a camera player's joints, to draw them on the floor as they dance. */
  | { t: "pose"; playerId: string; p: number[] }
  /** To the speaker, each time a phone's beats come in: the floor so far. */
  | ({ t: "floor" } & Floor)
  | { t: "error"; code: string; message: string }
  /** The connection is refused or the room is over; the page says so and stops. */
  | { t: "fatal"; key: "noRoom" | "full" | "ended" | "badRequest" };

/**
 * The routine a room is on: with RoomState, everything a page needs to know which beat is when
 * (src/shared/show.ts builds the beats from the id and the mode).
 */
export interface RoutineInfo {
  routineId: string;
  /** the dance's tempo and length */
  bpm: number;
  beatsPerBar: number;
  totalBeats: number;
  /** null: the metronome, which has no warm-up, teaching or cool-down */
  mode: Mode | null;
  /** When the warm-up's first beat is, while the part before the dance plays (phase learning); else null. */
  leadStartAt: number | null;
  /** The dance beat RoomState.routineStartAt is: 0, or the 8-count a restart went back to. */
  fromBeat: number;
  /**
   * From the end of the part before the dance to its first beat (ms): the count-in, or for a song
   * its intro (the show's own).
   */
  introMs?: number;
  /** Paused by the host at this speaker time: nothing plays until 继续 (RESUME) moves the run later. */
  pausedAt?: number;
  /**
   * A song's video stopped playing at this speaker time (songStall): the dance waits, the coach and
   * the phones too, and starts again from where the video is when it plays again (songAt).
   */
  heldAt?: number;
}

/** The floor together, from the beats the phones have sent. */
export interface Floor {
  /** beats in a row, up to now, that most of those dancing hit */
  streak: number;
  /** the longest such run this dance */
  best: number;
  /** times a run filled the bar (COMBO_FULL beats): the screen sets off fireworks */
  bursts: number;
  /** phones sending beats now */
  dancers: number;
  /** each dancer's last 8 beats: the share hit, 0 to 1 */
  levels: Record<string, number>;
  /** 分两队比赛: [Red, Blue]'s scores so far, 0 to 100 (null: nobody on it dancing) */
  teams?: [number | null, number | null];
}

/** 分两队比赛: how a dance came out (server/teams.ts's teamScore). */
export interface TeamsResult {
  /** who danced for which team (the players of these results) */
  of: Record<string, Team>;
  /** [Red, Blue], 0 to 100 with one decimal: the average of the team's dancers; null: nobody counted */
  scores: [number | null, number | null];
  /** how many dancers counted for each (those there for at least half the dance) */
  counted: [number, number];
  /** null: a draw, or a team nobody counted on */
  winner: Team | null;
  /** score: the higher score. timing: level, so the team that hit more beats. draw. none: no contest. */
  by: "score" | "timing" | "draw" | "none";
  /** the dances each has won since the teams were dealt, this one too */
  wins: [number, number];
}

export interface PlayerResult {
  id: string;
  name: string;
  /** 0 to 100, party-base's summarize(): what the screens show */
  participation: number;
  hitRate: number;
  movedRate: number;
  /** over the beats hit; null when none */
  meanAbsOffsetMs: number | null;
  /** the dancer's own longest run of beats hit */
  bestStreak: number;
  /** the gold moves they got (taps.ts goldHit), of Results.golds */
  gold: number;
}

/** A dance's results: sent with the state while the room shows them. */
export interface Results {
  routineId: string;
  difficulty: Difficulty;
  /** beats in the dance */
  beats: number;
  /** everyone who sent a beat, in the order they joined */
  players: PlayerResult[];
  /** player ids. 最稳: closest to the beat; 最嗨: the longest run; 最努力: the most beats moved. */
  awards: { steady: string | null; hype: string | null; effort: string | null };
  /** the floor's longest run and how many times it filled the bar */
  bestStreak: number;
  bursts: number;
  /** the share of beats moved, over everyone who danced, 0 to 100 */
  together: number;
  /** the dance's gold moves (show.ts isGoldBeat; none in the metronome) */
  golds: number;
  /** 分两队比赛, when it's on */
  teams?: TeamsResult;
  /**
   * What the TV and the phones say with these results, the room looking after its dancers: have
   * some water (every WATER_EVERY dances it finishes), or rest a few minutes (once REST_AFTER_MS
   * have gone by since the first dance after the last such, from its start). Absent: nothing.
   */
  remind?: "water" | "rest";
}

/** Every this many dances a room finishes, its results say to have some water. */
export const WATER_EVERY = 3;
/** This long after the first dance since the last rest (from its start), the results say to rest. */
export const REST_AFTER_MS = 30 * 60_000;

/** A song's beat moves to where the speaker measured it when it's this far off (ms). */
export const SONG_SYNC_MS = 20;

/** A floor's run this long fills the bar: fireworks, and the bar starts again. */
export const COMBO_FULL = 32;
/** A beat counts for the floor when this share of those dancing hit it (party-base's groupStreak). */
export const COMBO_QUORUM = 0.6;
/** A phone sends a bar at a time; at most this many beats in one message. */
export const MAX_BEATS_PER_MSG = 16;

/** Room codes: 4 characters that can't be mistaken for each other read off a TV. */
export const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export const CODE_RE = /^[A-HJ-NP-Z2-9]{4}$/;
