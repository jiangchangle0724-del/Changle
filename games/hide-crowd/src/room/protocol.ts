// What the room's server and the pages say to each other. Every word a player reads is chosen by
// the page (src/client/i18n.ts) from these keys and numbers, in its own language.
import type { ArenaId, AwardKey, MatchEvent, Mode, MomentKind, Pose, TagCall } from "../engine";
import type { GoalNow, Twist } from "./levels";

export type Lang = "zh" | "en";
/** a phone in someone's hand, or a big screen (a TV, a computer, a phone mirrored to a TV) */
export type Role = "player" | "screen";
/** what the room plays: 淘汰挑战赛 (a stage each of the ways to play, a few out in each), or one of them by itself */
export type Play = "gauntlet" | Mode;

export type ClientMsg =
  | { t: "move"; x: number; y: number }
  | { t: "punch" }
  | { t: "blend" }
  /** a passer-by across the crowd throws a punch at nothing (twice a round) */
  | { t: "distract" }
  /** the transit hall: pull the light switch you stand by (twice a round) */
  | { t: "lights" }
  | { t: "vote"; arena: ArenaId }
  /** between rounds: another flavour for your 团子 (the next one nobody has) */
  | { t: "seat" }
  /** the hat your 团子 has on, won in 闯关 (0: none): only for show, so the phone's word is good enough */
  | { t: "hat"; hat: number }
  /** the host: start a round (from the lobby, or again after one) */
  | { t: "start" }
  /** the host: back to the lobby after a round (to pick another arena) */
  | { t: "lobby" }
  /** the host: turn the round's penalty on or off */
  | { t: "penalties"; on: boolean }
  /** the host: play a whole match (several places in a row, points add up) or one place at a time */
  | { t: "match"; on: boolean }
  /** the host: what to play */
  | { t: "play"; play: Play }
  /** practice only (client practice.ts; a room on the server takes no notice): play this level, its card first or straight on; the level of a day: which go at it this is (0 the first) */
  | { t: "level"; id: number; card: boolean; go?: number }
  /** the host: everyone goes back to the changle.ca table */
  | { t: "end" }
  | { t: "leave" }
  /** a big screen: whether its sound can be heard (unlocked by a click, and on); the phones speak for one that can't */
  | { t: "ears"; on: boolean }
  /** the lobby's warm-up, played on the big screen's page (playground.ts): your stick, and a punch */
  | { t: "warm"; x: number; y: number }
  | { t: "warmPunch" }
  /** a big screen: whether it has a warm-up for the phones to play in */
  | { t: "stage"; on: boolean }
  /** a big screen: in the warm-up, whoever has the colour `by` just knocked out whoever has `who` */
  | { t: "bonk"; by: number; who: number }
  /**
   * a phone in a round, now and then: how its line to the room is, in ms (how late it sees what happens
   * there; its round trip; how late frames come), and how many pictures a second it draws. Its punches get
   * that much of their wind-up back (engine WINDUP_LEAST_MS)
   */
  | { t: "line"; behind: number; trip: number; late: number; fps: number }
  | { t: "ping" };

export type ServerMsg =
  | { t: "view"; view: RoomView }
  | { t: "fatal"; key: "noRoom" | "full" | "identity" }
  | { t: "pong" }
  /** to the big screens: a phone's stick or punch in the lobby's warm-up, by its colour */
  | { t: "warm"; seat: number; x: number; y: number }
  | { t: "warmPunch"; seat: number }
  /** to the two phones it's about: you got them, or they got you, in the warm-up */
  | { t: "bonk"; down: boolean; name: string; seat: number };

export interface PlayerView {
  name: string;
  /** their colour: which 团子 they are (0 to 14, src/client/dango.ts), the same for as long as they're in the room */
  seat: number;
  online: boolean;
  host: boolean;
  /** playing the round that's on (false: joined during it, plays the next) */
  inRound: boolean;
  /** this phone */
  you: boolean;
  /** tags landed this round */
  score: number;
  /** times spotted (tagged) this round */
  tagged: number;
  /** in a match: points so far (once a round is over, with that round's) */
  total?: number;
  /**
   * in a knockout's stage: where they stand (1 the best; live while it's on), and whether that goes
   * through (once it's over, whether it did)
   */
  rank?: number;
  through?: boolean;
  /** in a knockout: the stage they went out in */
  out?: number;
  /**
   * a trickster (捣蛋鬼) this round, in a passer-by's body: out of a knockout (or come during it), or waiting for
   * their turn with more people here than a round takes; the punches they've drawn
   */
  trickster?: number;
  /** 淘汰挑战赛: as it stands, the trickster who drew the most punches: the last place that goes through is theirs */
  wild?: true;
  /** a computer, filling an empty place (room/computers.ts) */
  bot?: true;
  /** the hat their 团子 has on (闯关's, client/dango.ts: 1 to 4; missing: none) */
  hat?: number;
  /** 烫手团子: how many more times it can go off in their hands; 抢皇冠: how long they've worn it (tenths of a second); 木头人: how many times across */
  lives?: number;
  kept?: number;
  laps?: number;
  /** out of the round that's on (烫手团子), or home already (木头人: which place) */
  fallen?: true;
  home?: number;
}

/**
 * One body in the crowd, as every screen draws it. Nothing here says who is a player: the list is
 * in a shuffled order, and only a phone's own body is marked (`me`), on that phone.
 */
export interface AvatarView {
  x: number;
  y: number;
  /** facing, in radians */
  f: number;
  /** velocity */
  vx: number;
  vy: number;
  p: Pose;
  /** stunned by a wrong punch of its own (a passer-by's as well as a player's): dizzy, but on its feet, and anyone can hit it (engine isDown) */
  z?: 1;
  me?: 1;
  /** once the round is over: the player in this body (no body has one while the round is on) */
  n?: string;
  /** once the round is over: this body won it */
  w?: 1;
  /** the lobby's warm-up: the name (n) of whoever is in this body, while it goes on (nobody hides there) */
  live?: 1;
  /** once the round is over, with the name (n): that player's colour */
  s?: number;
  /**
   * on a tagged player's phone only, for a moment (engine TAGGER_SHOWN_MS): the player in this body,
   * who just tagged them
   */
  by?: string;
  /** with `by`: the tagger's colour */
  bs?: number;
  /** a passer-by that has walked off at the end of the round (engine THIN_MS): drawn no more */
  o?: 1;
  /** once the round is over: the name (n) is a trickster's (捣蛋鬼) */
  k?: 1;
}

export interface EventView {
  /** higher than every event before it in this room, a round's on from the round before's */
  id: number;
  t: MatchEvent["t"];
  /** the other modes (engine modes.ts): the body it happened to (its number in the crowd), and a number (lives left, laps to go, which place) */
  body?: number;
  n?: number;
  /** bite: the night market's stall that was tasted (everyone sees which; only the taster's phone sees byYou) */
  stall?: number;
  /** this phone did it (a tag, a foul, a miss) or it happened to this phone's player (slipped away) */
  byYou: boolean;
  /** this phone's player was tagged (or, a blast or the bike: knocked down by it) */
  onYou: boolean;
  /**
   * a tag, on the two phones it concerns: who tagged this phone's player, or whom they tagged (a
   * punch a trickster drew, likewise: who threw it, or which trickster it was)
   */
  name?: string;
  /** with `name`, `who`, `whom`: their colours */
  nameSeat?: number;
  whoSeat?: number;
  whomSeat?: number;
  /** a tag: what the announcer calls out (engine TagCall; every tag has one), on every screen */
  call?: TagCall;
  /** a tag that ended a run of two or more (a shutdown): how long it was */
  ended?: number;
  /** with a call: whom it was (every screen: who got whom) */
  whom?: string;
  /**
   * with a call: who made it (every screen sees it, as every screen sees the score go up); a punch a
   * trickster drew: the trickster (never who threw it)
   */
  who?: string;
}

/** A rival and a count: who spotted you, or whom you spotted, how many times this round. */
export interface TallyView {
  name: string;
  seat: number;
  n: number;
}

/**
 * The seawall's bike: the line it rides along (y), which way (1: left to right), and how long ago it
 * set off from out past the side of the floor (its front wheel is at engine/bikeX from then on).
 */
export interface BikeView {
  y: number;
  dir: 1 | -1;
  sinceMs: number;
}

/** The theatre's follow spot: its sweep (engine/spotAt), and how long ago it began. */
export interface SpotView {
  dir: 1 | -1;
  y: number;
  wave: number;
  phase: number;
  sinceMs: number;
}

/** A firecracker thrown into the night market's crowd: where it lands, and how long until it lands and bangs. */
export interface CrackerView {
  x: number;
  y: number;
  landsInMs: number;
  bangsInMs: number;
}

export interface MeView {
  /** this phone plays the round as a trickster (捣蛋鬼): its punches are feints, it scores by drawing them */
  trickster?: true;
  punchReadyAt: number;
  blendReadyAt: number;
  /** top speed now, for predicting your own body between frames */
  maxSpeed: number;
  /** distractions left this round */
  distracts: number;
  /** the transit hall: pulls of the light switches left this round, and whether you can pull one now (you stand by one, they're ready) */
  switches: number;
  canPull: boolean;
  /** the night market: the stalls you've tasted since your last feast (one bit each), the one you're tasting now (-1: none) and how far along (0 to 1) */
  bites: number;
  at: number;
  tasting: number;
  /** 烫手团子, in this phone's hands: how hot it is (0 to 1), and which way its flame leans (one of eight, as an angle; null: right beside someone) */
  heat?: number;
  lean?: number | null;
}

/** 烫手团子: whose hands it's in (by name, never which body), how long until it goes off, and, in its last seconds, the body it's in. */
export interface HotView {
  name: string | null;
  seat: number;
  you: boolean;
  leftMs: number;
  lastsMs: number;
  body: number | null;
  /** how many lives everyone began with */
  lives: number;
}

/** 抢皇冠: who wears it (never which body), and how long wins (null: the round runs its whole time). */
export interface CrownView {
  name: string | null;
  seat: number;
  you: boolean;
  goalMs: number | null;
}

/** 木头人: what the big dumpling is doing, since when (a call also says how long it lasts: its three knocks), and how many times across. */
export interface BeatView {
  phase: "go" | "call" | "stop";
  n: number;
  sinceMs: number;
  callMs?: number;
  laps: number;
}

export interface GameView {
  phase: "playing" | "over";
  arena: ArenaId;
  /** a frame between two of the round's steps (a punch that begins or lands): how long after the last one, ms */
  off?: number;
  /** how it's played */
  mode: Mode;
  hot?: HotView;
  crown?: CrownView;
  beat?: BeatView;
  /** the other modes: how many go through (or win) */
  keep?: number;
  drift: { x: number; y: number };
  endsAt: number;
  remainingMs: number;
  /** getting ready: how long until the round starts (engine READY_MS, and CARD_MS before it), 0 once it has */
  readyMs: number;
  /** how long it has been on (less than nothing while everyone gets ready) */
  intoMs: number;
  /** the points that end the round early (null: it runs its whole time, a knockout's stage) */
  scoreToWin: number | null;
  /** a knockout's stage in overtime (a dead tie at its cut when time ran out): since how long */
  overtime: { sinceMs: number } | null;
  /** the crowd is thinning now: the round's last THIN_MS, in a round long enough (engine leavesAt) */
  thinning: boolean;
  avatars: AvatarView[];
  events: EventView[];
  /** this phone's player, when it plays this round */
  me: MeView | null;
  /**
   * the moment the whole crowd is reacting to (the ferry horn, the gong), while it lasts; the night
   * market's firecrackers come with where each lands and when it bangs, the seawall's bike with its line,
   * the theatre's follow spot with its sweep
   */
  moment: { kind: MomentKind; endsInMs: number; crackers?: CrackerView[]; bike?: BikeView; spot?: SpotView } | null;
  /**
   * someone's distraction, for a moment: where its passer-by swung (every screen but the maker's
   * turns its camera there, as the Steam game pans away; nothing says whose it was)
   */
  glance?: { x: number; y: number; endsInMs: number } | null;
  /**
   * the transit hall: the light switch pulled last, while it's down (its lever down, its lamp red) and
   * until it's reset: which one and how long ago. Every screen sees it; nothing says whose it was.
   */
  lights?: { box: number; sinceMs: number } | null;
}

/** A nickname for the round (火眼金睛 Eagle Eye...), by name; `you` on that player's own phone. */
export interface AwardView {
  name: string;
  seat: number;
  award: AwardKey;
  you: boolean;
}

/** The round's penalty, once it's over: who takes it, by name (out: whoever just went out; last: whoever came last). */
export interface PenaltyView {
  kind: "sip" | "everyone" | "out" | "last";
  who: string[];
  /** their colours, in the same order */
  seats: number[];
  /** how many times they were spotted */
  times: number;
}

/** Where someone came in a round of the other modes or a stage of 淘汰挑战赛, best first: with the number that decided it (GameView mode: handed on, tenths of a second, times across, points). */
export interface PlaceView {
  name: string;
  seat: number;
  you: boolean;
  bot?: true;
  n: number;
  /** a stage: they go through */
  through?: boolean;
  /** 淘汰挑战赛: someone who came back in this one's place, or who lost their place to them (gauntlet.ts comebacks): the other's name ("" when nobody lost one) */
  swap?: string;
  /** with it: by the punches they drew as a trickster (missing: in a computer's place, once a gauntlet) */
  wild?: true;
  /** 淘汰挑战赛's last table: the stage they went out in (missing: its champion) */
  out?: number;
}

export interface ResultView {
  round: number;
  mode: Mode;
  board?: PlaceView[];
  winner: string | null;
  winnerSeat: number | null;
  youWon: boolean;
  /** null when the host turned penalties off */
  penalty: PenaltyView | null;
  /** it went to overtime (a knockout's stage, tied at its cut) */
  overtime?: boolean;
  /** its tricksters (捣蛋鬼), by name, and the punches each drew, most first; the one who comes back for it */
  tricksters?: { name: string; seat: number; n: number; you: boolean; back?: true }[];
  awards: AwardView[];
  /** a player's own round: who spotted them and whom they spotted, most first (a big screen: null) */
  mine?: { by: TallyView[]; got: TallyView[] } | null;
  /** in a match: the place this was, the next one (null after the last), and, after the last, who won it and its titles */
  match?: { index: number; of: number; next: ArenaId | null; done: boolean; winner: string | null; winnerSeat: number | null; youWon: boolean; awards: AwardView[] } | null;
  /**
   * in a knockout: the stage just played (and whether it was the final), how many went through, this
   * phone's lot (through, back in a computer's place, out, or champion; null on the big screen or for someone watching), the next
   * stage's place and players, and once it's won, the champion and the knockout's titles
   */
  knockout?: {
    stage: number;
    final: boolean;
    through: number;
    you: "through" | "back" | "out" | "champion" | null;
    next: ArenaId | null;
    nextPlayers: number;
    /** 淘汰挑战赛: how the next stage is played, how long until it starts by itself, and once it's all over, where everyone came */
    nextMode?: Mode;
    nextInMs?: number;
    table?: PlaceView[];
    /** how many will play the next stage as tricksters (everyone here who's out), and whether its last place is for one of them who draws punches */
    nextTricksters?: number;
    nextWild?: true;
    done: boolean;
    champion: string | null;
    championSeat: number | null;
    awards: AwardView[];
  } | null;
}

export interface RoomView {
  code: string;
  /** the changle.ca table this game came from (its back buttons lead there), or null */
  table: string | null;
  phase: "lobby" | "playing" | "over";
  /** rounds started so far */
  round: number;
  you: { role: Role; host: boolean; vote: ArenaId | null };
  arenaVotes: Record<ArenaId, number>;
  /** who wants to go where, by their colours */
  arenaVoters: Record<ArenaId, number[]>;
  players: PlayerView[];
  screens: number;
  /**
   * the big screens whose sound can be heard (they say so: `ears`). The phones are silent beside a big
   * screen whether it can be heard or not (client/sound.ts); while none can, the host's phone says to
   * go and tap it
   */
  speakers: number;
  /** a big screen is up with a warm-up to play in while everyone's in the lobby */
  stage: boolean;
  settings: {
    /** the round ends in a penalty moment */
    penalties: boolean;
    /** the table's own penalty, set by the host on changle.ca ("" means drinking) */
    custom: string;
    /** a whole match: several places in a row, the points add up */
    match: boolean;
    /** what the room plays */
    play: Play;
  };
  /** a match under way: which place this round is (1 the first) of how many */
  match: { index: number; of: number } | null;
  /**
   * a knockout under way or just won: the stage on or just played (1 the first) of how many, how many
   * go through from it (1 in the final), the road (8, 5, 3, 1), and this phone: out in which stage, if it is
   */
  knockout: { stage: number; stages: number; through: number; final: boolean; path: number[]; out: number | null; done: boolean; /** 淘汰挑战赛: how each stage is played */ modes?: Mode[]; /** and whether this phone's player can still come back once (missing: nothing to say of it) */ spare?: boolean; /** this stage's last place that goes through is for a trickster who draws punches */ wild?: true } | null;
  /** between rounds, with more people here than the next one takes: the colours of whoever hunts in it (the others are its tricksters, and next) */
  turns?: number[];
  /** 闯关 (practice only, room/levels.ts): the level that's on, or just over */
  level?: LevelView;
  game: GameView | null;
  result: ResultView | null;
  /** the host took everyone back to the table: every page goes there */
  ended: boolean;
  /** the server's clock when it sent this */
  now: number;
}

/**
 * A level: its number (1 the first), how its goals stand, what's odd about it, the hearts and the punches left
 * if it has only so many, the look everyone wears if they all wear one, and once it's over what it came to.
 */
export interface LevelView {
  id: number;
  goals: GoalNow[];
  twists: readonly Twist[];
  hearts?: number;
  fists?: number;
  look?: number;
  end?: { passed: boolean; stars: [boolean, boolean, boolean]; /** how long it took (ms) */ ms: number };
}

export interface RoomInfo {
  exists: boolean;
  phase?: "lobby" | "playing" | "over";
  players?: number;
  full?: boolean;
}
