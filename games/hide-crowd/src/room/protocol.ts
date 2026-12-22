// What the room's server and the pages say to each other. Every word a player reads is chosen by
// the page (src/client/i18n.ts) from these keys and numbers, in its own language.
import type { ArenaId, AwardKey, MomentKind, Pose, TagCall } from "../engine";

export type Lang = "zh" | "en";
/** a phone in someone's hand, or a big screen (a TV, a computer, a phone mirrored to a TV) */
export type Role = "player" | "screen";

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
  /** the host: start a round (from the lobby, or again after one) */
  | { t: "start" }
  /** the host: back to the lobby after a round (to pick another arena) */
  | { t: "lobby" }
  /** the host: turn the round's penalty on or off */
  | { t: "penalties"; on: boolean }
  /** the host: play a whole match (several places in a row, points add up) or one place at a time */
  | { t: "match"; on: boolean }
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
  /** their colour: which 团子 they are (0 to 7, src/client/dango.ts), the same for as long as they're in the room */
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
   * a knockout's trickster (捣蛋鬼) this round: out of it (or come during it), in a passer-by's body;
   * the punches they've drawn
   */
  trickster?: number;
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
  t: "tag" | "foul" | "fooled" | "swing" | "hide" | "bite" | "feast" | "decoy" | "lights" | "blast" | "bike" | "overtime" | "over";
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
  /** this phone plays the round as a knockout's trickster (捣蛋鬼): its punches are feints, it scores by drawing them */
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
}

export interface GameView {
  phase: "playing" | "over";
  arena: ArenaId;
  drift: { x: number; y: number };
  endsAt: number;
  remainingMs: number;
  /** getting ready: how long until the round starts (engine READY_MS), 0 once it has */
  readyMs: number;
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

/** The round's penalty, once it's over: who takes it, by name. */
export interface PenaltyView {
  kind: "sip" | "everyone";
  who: string[];
  /** their colours, in the same order */
  seats: number[];
  /** how many times they were spotted */
  times: number;
}

export interface ResultView {
  round: number;
  winner: string | null;
  winnerSeat: number | null;
  youWon: boolean;
  /** null when the host turned penalties off */
  penalty: PenaltyView | null;
  /** it went to overtime (a knockout's stage, tied at its cut) */
  overtime?: boolean;
  /** a knockout's stage: its tricksters (捣蛋鬼), by name, and the punches each drew, most first */
  tricksters?: { name: string; seat: number; n: number; you: boolean }[];
  awards: AwardView[];
  /** a player's own round: who spotted them and whom they spotted, most first (a big screen: null) */
  mine?: { by: TallyView[]; got: TallyView[] } | null;
  /** in a match: the place this was, the next one (null after the last), and, after the last, who won it and its titles */
  match?: { index: number; of: number; next: ArenaId | null; done: boolean; winner: string | null; winnerSeat: number | null; youWon: boolean; awards: AwardView[] } | null;
  /**
   * in a knockout: the stage just played (and whether it was the final), how many went through, this
   * phone's lot (through, out, or champion; null on the big screen or for someone watching), the next
   * stage's place and players, and once it's won, the champion and the knockout's titles
   */
  knockout?: {
    stage: number;
    final: boolean;
    through: number;
    you: "through" | "out" | "champion" | null;
    next: ArenaId | null;
    nextPlayers: number;
    /** how many will play the next stage as tricksters (everyone here who's out) */
    nextTricksters?: number;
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
   * the big screens whose sound can be heard (they say so: `ears`). A phone beside one leaves the
   * announcer to it; with none, a big screen nobody has clicked or a muted one, every phone says
   * every call itself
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
  };
  /** a match under way: which place this round is (1 the first) of how many */
  match: { index: number; of: number } | null;
  /**
   * a knockout under way or just won: the stage on or just played (1 the first) of how many, how many
   * go through from it (1 in the final), the road (8, 5, 3, 1), and this phone: out in which stage, if it is
   */
  knockout: { stage: number; stages: number; through: number; final: boolean; path: number[]; out: number | null; done: boolean } | null;
  game: GameView | null;
  result: ResultView | null;
  /** the host took everyone back to the table: every page goes there */
  ended: boolean;
  /** the server's clock when it sent this */
  now: number;
}

export interface RoomInfo {
  exists: boolean;
  phase?: "lobby" | "playing" | "over";
  players?: number;
  full?: boolean;
}
