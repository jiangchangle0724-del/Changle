// What phones, the big screen and the server say to each other.
import type { Action, CashChoice, GameEvent, GameState, ManageKind, Mode, Offer, Pending, Player, StyleId, Text, WorldId } from "../engine";
import type { DropLook } from "./drop";

export type Lang = "zh" | "en";
export type Role = "player" | "screen";

/** Room timings in milliseconds (scaled down by settings.speed in tests). */
export const TIMING = {
  /** Computer players think this long before they decide something… */
  bot: 900,
  /** …this long before they throw, and this long before they end their turn: nobody is waiting to see those. */
  botRoll: 450,
  botEnd: 250,
  /** …and this long over each suitcase (拿错行李), so the table sees it open; the first once the carousel is up on
   * every screen (`bagsUp`: client/world3d/claim.ts); and once three are alike, the table waits this long
   * for what came of it. */
  botBag: 380,
  bagsUp: 1_250,
  bagsShow: 2_200,
  /** With the table in a hurry (快进: RoomState.hurry) a computer thinks no longer than this about anything. */
  botHurry: 60,
  /** What is only a show when a computer does it: its dance in a hurry, Seoul's silence on one phone. */
  botShort: 3_000,
  /** A player's reactions (表情): one at most this often (ms); quicker ones are dropped. */
  reactEvery: 1_500,
  /** First bid window of a live auction. */
  auctionOpen: 10_000,
  /** "Count to five": each bid restarts this countdown… */
  auctionStep: 5_000,
  /** …but with nobody left who wants it (or can pay more), it's gone this long after the last bid. */
  auctionGone: 1_100,
  /** Whole-table votes and sealed bids: people who haven't answered get the default after this. */
  vote: 25_000,
  /**
   * Rio: a team that says it will dance gets a ready card, and the lesson starts when it presses
   * Start. Left alone this long, it starts by itself (nobody holds the game; not in the one-phone demo)…
   */
  danceReady: 60_000,
  /** …with a countdown of this long on every screen first… */
  danceCount: 5_000,
  /**
   * …and then the lesson every screen plays before the judges score it: eight figures of eight beats
   * at 100 a minute, and the pose (ui/Samba.tsx). The judges' 25 s start after it.
   */
  dance: 40_000,
  /** A computer team's dance (nobody to get ready, nobody to teach): two figures and the pose, straight away. */
  danceBot: 10_000,
  /** Shanghai: time to answer the trash quiz. */
  quiz: 5_000,
  /** Seoul: the silent ten seconds. */
  silence: 10_000,
  /** …and with only computers to keep them: so long, unless one of them can't. */
  hush: 5_000,
  /**
   * Waiting players' quiz: at least this long between two questions. Once it has passed, the next
   * team to land on a city brings one, about that city.
   */
  triviaEvery: 8 * 60_000,
  /** …and this long from the start of a game to its first: a short game sees the quiz before it's half over. */
  triviaFirst: 4 * 60_000,
  /**
   * …which comes up this long after the landing, once every screen has played the move and its stamp
   * (beats.ts: 5.9 s at the most), so the question never says where a token is going to land.
   * After a team's first visit to the city it waits for `landing` instead: the landing scene plays first.
   * What the landing asks of the table comes first too (a purchase, an auction, a vote, Rio's dance):
   * after one the waiting teams had a part in, the question leaves them this long again to see how
   * it came out. And one that had to wait never comes up sooner than this after a team's throw.
   */
  triviaLand: 6_000,
  /** Waiting players' quiz: time to answer. */
  trivia: 12_000,
  /** …then the answer and its source stay up this long. */
  triviaReveal: 6_000,
  /**
   * The team on turn when a question came up joins in once its turn is over, if at least this long
   * is left to read and answer it.
   */
  triviaJoin: 4_000,
  /** 世界大动荡 (engine/world.ts): one this often, the first this long after the start… */
  worldEvery: 20 * 60_000,
  /** …except in a 15-minute game, which has one, this long after its start. */
  worldShort: 8 * 60_000,
  /**
   * Its moment on every screen: the board plays it, then its 号外 card is up (ui/World.tsx), this long
   * in all; the table waits for it (the computer's moves, the turn clock).
   */
  worldCard: 7_000,
  /** 空投 (drop.ts has its own times): a phone tells what it has caught this often at most. */
  catchEvery: 220,
  /**
   * The turn clock: when the team the game is waiting for does nothing on a decision for this long,
   * everyone sees a countdown…
   */
  idle: 60_000,
  /** …of this long, and then the computer makes that one move for the team (as for a dropped phone). */
  idleWarn: 15_000,
  /**
   * A throw's ride and a first visit's landing scene play on the team's phone for up to this long
   * (ui/ridePlan.ts, ui/Touchdown.tsx): the turn clock starts after them.
   */
  landing: 11_500,
  /** A team whose phones have all dropped off is played by the computer after this. */
  takeover: 15_000,
  /** Open trade offers expire. */
  offer: 90_000,
  /** A party forfeit holds the game until it's done or skipped, but never longer than this. */
  forfeitMax: 120_000,
  /** Rooms are deleted after this long with nobody around. */
  roomTtl: 3 * 24 * 3600_000,
};

/** What set off a party forfeit: a huge rent, Immigration, going broke, Seoul's silence broken, Shanghai's trash sorted wrong. */
export type PartyWhy = "rent" | "jail" | "broke" | "sound" | "quiz";

/** First right answer in the waiting players' quiz wins this. */
export const TRIVIA_PRIZE = 20;
/**
 * A wrong answer costs this (never more than the team has). Two wrong options to one right one, so
 * guessing at random breaks even: knowing pays.
 */
export const TRIVIA_WRONG = 10;

/** How many of the waiting teams' questions a phone remembers having been asked (their ids), and sends when it joins. */
export const SEEN_KEEP = 200;

/** The preset reactions (表情): each is one of the characters' moods, with its word (i18n `react_*`). */
export const REACTIONS = ["happy", "shock", "sad", "curious", "smug"] as const;
export type ReactionId = (typeof REACTIONS)[number];

/** The dice a team throws: ivory, or a pair its player has earned (client/album.ts says how). Only how they look. */
export const DICE = ["ivory", "ebony", "carnival", "turquoise", "casino", "porcelain", "mango", "marble", "onyx", "gold"] as const;
export type DiceId = (typeof DICE)[number];

export const MAX_TEAMS = 6;
/** (six teams of them: a full table at changle.ca, twenty people) */
export const MAX_TEAM_SIZE = 4;

export interface Settings {
  mode: Mode;
  /** Party forfeits (派对惩罚), off by default. */
  party: boolean;
  /** Travel news (旅行快讯), off by default. Missing in rooms and saves from before it. */
  news?: boolean;
  /** The waiting teams' quiz (城市抢答), on unless the host turns it off. Missing (on) in rooms and saves from before the switch. */
  trivia?: boolean;
  /** More rules (更多规则), each missing in rooms and saves from before them: the starting cash ("normal", the step-3 game's $1,500), */
  cash?: CashChoice;
  /** whether a city its visitor doesn't buy goes to auction (on), */
  auctions?: boolean;
  /** and whether each team sees only its own cash and worth until the end (off). */
  hideCash?: boolean;
  /** 世界大动荡 (engine/world.ts): on unless the host turns it off. Missing (on) in rooms and saves from before it. */
  world?: boolean;
  /** 休息室奖池 and 拿错行李 (engine/fortune.ts): on unless the host turns them off. Missing (on) in rooms and
   * saves from before them. */
  pot?: boolean;
  bags?: boolean;
  /** 空投 (room/drop.ts): on unless the host turns it off. Missing (on) in rooms and saves from before it. */
  drops?: boolean;
  /** Tests only: turns between drops (and before the first) instead of DROP's, and what falls instead of what's in season. */
  dropEvery?: number;
  dropLook?: DropLook;
  /** Tests only: ms between world events (the first too) instead of TIMING's, and which come, in turn. */
  worldEvery?: number;
  worldOrder?: WorldId[];
  /** Tests only: ms between two of the quiz's questions instead of TIMING.triviaEvery (0: every landing on a city brings one). */
  triviaEvery?: number;
  /** One device controls every human team (the single-device demo). */
  hotseat: boolean;
  /** Tests only: end after this many rounds. */
  testRounds?: number;
  /** Tests only: multiply all room timings by this. */
  speed?: number;
  /** Tests only: the game's first dice, in order (the same throws for a before-and-after film). */
  dice?: number[];
  /** Tests only: seats in the order the teams were made, instead of drawn (the first team made throws first). */
  inOrder?: boolean;
}

/** The rules a host may change before a game (any of them). */
export type Rules = Partial<Pick<Settings, "mode" | "party" | "news" | "trivia" | "cash" | "auctions" | "hideCash" | "world" | "pot" | "bags" | "drops">>;

/** A room opened by 邀请好友 on the one-phone game's start page: the table as it was set there. */
export interface Setup {
  rules: Rules;
  /** How many teams it's for. Up to there somebody who comes in is one more; from there on they take a computer team's place. */
  seats: number;
  computers: { style: StyleId; color: number }[];
}

/**
 * A one-phone game that's on, moved into a room of friends (邀请好友 in the middle of it): what its page sends,
 * and all the server needs to go on with it (room/carry.ts). The rules it's played by come with it as a Setup.
 */
export interface Carry {
  /** By seat. */
  teams: { name: string; bot: StyleId | null; color: number; dice?: DiceId }[];
  /** The seat of whoever opens the room, or null: their team went broke, and they were only watching. */
  me: number | null;
  /** The table as it stands. Not in it, since the room has its own: the rules' numbers, the dice to come, the teams' ids. */
  s: Pick<GameState, "deeds" | "turn" | "dir" | "decks" | "fx" | "news" | "newsSeen" | "world" | "worldSeen" | "struck" | "pot" | "turns" | "stack" | "dice"> & {
    ps: Omit<Player, "name">[];
    pending: Pending | null;
    /** From its statistics, what a screen still shows: landings by space, rent by owner. */
    landings: number[];
    rents: number[];
  };
  /** What's left on its clock (ms; null: a game to the target), and whether that ran out: the last round. */
  left: number | null;
  timeUp: boolean;
  /** How long it's been on (ms), how soon its next world event is due (ms; null: none), and how many have come. */
  since: number;
  worldIn: number | null;
  worlds: number;
  /** In how many turns its next drop is due (null: none). */
  dropIn: number | null;
  /** The waiting teams' questions it has asked (ids), and what each seat has done (the finale's report card). */
  asked: string[];
  tally: Tally[] | null;
}

export type ClientMsg =
  /** a big screen: whether it can be heard. Off while its browser still wants a tap; one muted on purpose says nothing */
  | { t: "ears"; on: boolean }
  | { t: "name"; name: string }
  | { t: "lang"; lang: Lang }
  /** `color`: the traveler it would like (a computer team that has it takes another). */
  | { t: "team"; op: "create"; color?: number }
  /** The game is on already: somebody without a team plays on for a computer one, or one nobody's on. */
  | { t: "team"; op: "take"; team: string }
  | { t: "team"; op: "join"; team: string }
  | { t: "team"; op: "leave" }
  | { t: "team"; op: "rename"; name: string; team?: string }
  /** The traveler a team plays as (its colour, 0 to 5): its own, or any team's from the host. One a computer
   * team has, or that the host gives away, is swapped. */
  | { t: "team"; op: "look"; color: number; team?: string }
  /** The dice this phone's team throws from here on, the game on or not. */
  | { t: "team"; op: "dice"; dice: DiceId }
  /** The host takes away a team nobody is on (the one-phone game's extra teams of people). */
  | { t: "team"; op: "drop"; team: string }
  | { t: "bot"; op: "add"; style?: StyleId }
  | { t: "bot"; op: "remove"; team: string }
  | { t: "bot"; op: "style"; team: string; style: StyleId }
  | ({ t: "settings" } & Rules)
  | { t: "start" }
  | { t: "act"; d: number; a: Action; seat?: number }
  | { t: "manage"; k: ManageKind; at: number; seat?: number }
  | { t: "bid"; aid: number; amount: number; seat?: number }
  /** 不要了: this team is out of the auction. With only computers left in it they settle it at once. */
  | { t: "pass"; aid: number; seat?: number }
  /** 快进: the computers' turns go by in a moment, until it's turned off again (the host's, or the one phone's). */
  | { t: "hurry"; on: boolean }
  | { t: "quiz"; qid: number; choice: number }
  | { t: "trivia"; id: number; choice: number; seat?: number }
  /** 这题不答: this phone passes on the waiting teams' question `id` (no charge). */
  | { t: "trivia-skip"; id: number }
  /** The waiting teams' questions this phone has been asked in earlier games (their ids), sent when it connects. */
  | { t: "seen"; ids: string[] }
  | { t: "offer"; to: number; give: Offer; get: Offer; seat?: number }
  | { t: "offer-reply"; id: number; accept: boolean }
  | { t: "offer-cancel"; id: number }
  | { t: "bet"; yes: boolean }
  | { t: "autoplay"; on: boolean; seat?: number }
  | { t: "pause"; on: boolean }
  /** The party forfeit `id` is over: done (its team), or skipped (the host). */
  | { t: "forfeit"; id: number; op: "done" | "skip" }
  /** Rio: the dancing team is ready (its Start button): the countdown begins, then the lesson. */
  /** Rio's dance: its team is ready; or (`skip`) would rather not after all, and the judges score it as it is. */
  | { t: "dance-go"; skip?: true }
  /** 空投: everything this phone has caught of the drop `id` so far (drop.ts: places in its fall); `done`: it's down. */
  | { t: "catch"; id: number; got: number[]; done?: boolean }
  /** A preset reaction (表情): the team's character with a mood and its word. No typing. */
  | { t: "react"; r: ReactionId }
  | { t: "save" }
  | { t: "again" }
  | { t: "ping" };

/** What a page on screen sends every few seconds to find out whether its line is still up, and what comes
 * back: the server's own doing (server/worker.ts), so the room sleeps through it. */
export const LINE_ASK = "?";
export const LINE_OK = "!";

export type ServerMsg =
  | { t: "view"; view: RoomView }
  | { t: "toast"; key: string; vars?: Record<string, string | number> }
  | { t: "saved"; code: string }
  | { t: "pong"; now: number }
  | { t: "fatal"; key: string }
  /** Someone's reaction, to every page in the room as it happens (never kept in the room). */
  | { t: "react"; id: number; team: string; r: ReactionId }
  /** 空投: what another phone has just caught of the drop `id` (`got`), and what its team has now. */
  | { t: "caught"; id: number; seat: number; sum: number; got: number[] };

/** A feed item: an engine event or a room event, numbered so clients can animate new ones. */
export type FeedItem = { id: number; at: number } & (
  | { t: "game"; e: import("../engine").GameEvent }
  | { t: "joined" | "left"; name: string }
  /** Somebody who came in during the game plays on for what was a computer team, or one nobody was on. */
  | { t: "took"; seat: number }
  | { t: "autoplay"; seat: number; on: boolean; why?: "away" | "chosen" }
  | { t: "timeup" }
  | { t: "paused" | "resumed" }
  | { t: "offer"; from: number; to: number; give: Offer; get: Offer; byBot?: boolean }
  | { t: "offer-done"; from: number; to: number; accepted: boolean; why?: "invalid" | "expired" | "cancelled" }
  | { t: "bets"; seat: number; paidRent: boolean; right: number; wrong: number }
  | { t: "party"; seat: number; why: PartyWhy; /** Index into FORFEITS (party.ts); missing in rooms from before step 6. */ dare?: number }
  | { t: "party-done"; seat: number; how: "done" | "skip" | "timeout" }
  | { t: "quiz"; seat: number; item: number; bin: number; choice: number | null; right: boolean }
  /** The turn clock ran out: the computer made one move for this team. */
  | { t: "idle"; seat: number }
);

export interface MemberView {
  id: string;
  name: string;
  team: string | null;
  role: Role;
  online: boolean;
  score: number;
  /** a big screen its browser won't let be heard yet (the phones are silent for it: the host's says to go and tap it) */
  deaf?: boolean;
}

export interface TeamView {
  id: string;
  name: string;
  bot: StyleId | null;
  autoplay: boolean;
  color: number;
  members: string[];
  /** Seat in the running game, or null in the lobby. */
  seat: number | null;
  /** Computer is playing for this human team right now (all phones away or autoplay on). */
  covered: boolean;
  /** Kept for whoever moved the game here, until they're in. */
  held: boolean;
  /** The dice it throws. */
  dice: DiceId;
}

export interface TradeView {
  id: number;
  from: number;
  to: number;
  give: Offer;
  get: Offer;
  expiresAt: number;
  byBot?: boolean;
}

export interface AuctionView {
  id: number;
  at: number;
  price: number;
  leader: number | null;
  endsAt: number;
  bids: number;
  /** The teams that said they're out of it (不要了). */
  out: number[];
  /** Nobody is left to outbid the leader (or to bid at all): it's going, going… */
  going: boolean;
}

export interface QuizView {
  id: number;
  visitor: number;
  owner: number;
  /** Index into the flattened TRASH_QUIZ items list. */
  item: number;
  endsAt: number;
  answer?: { choice: number | null; bin: number; right: boolean };
}

/** The waiting players' quiz: a question about the city a team has just landed on, for the teams whose turn it isn't. */
export interface TriviaView {
  /** This asking of it (a room-wide number). */
  id: number;
  /** The question's own id in the bank ("cairo-01"): phones remember the ones they've been asked. */
  key: string;
  city: string;
  q: Text;
  /** In the order shown. */
  options: Text[];
  endsAt: number;
  open: boolean;
  /**
   * The team this phone answers for now (one the question is for, in the game, hasn't answered), or
   * null if this phone can't answer (its team was on turn when it came up, it answered, it skipped).
   */
  answerFor: number | null;
  /** What this phone's team picked. */
  mine: number | null;
  /** This phone said 这题不答 to it. */
  skipped: boolean;
  /** This phone's team is one of the teams the question is for (it pops up on this phone). */
  forYou: boolean;
  /** Teams that have answered. While the question is still open, every one of them got it wrong. */
  answered: number[];
  winner: number | null;
  /** Shown once the question closes: the right option, the fact (你知道吗) and where it comes from. */
  correct: number | null;
  fact: Text | null;
  source: string | null;
}

/**
 * Rio's dance, as every screen plays it. A person's team gets a ready card first: the lesson starts
 * when it presses Start (or by itself at `auto`), after a countdown. A computer team dances the short
 * one straight away. Every time a screen needs is here (a test room's are shorter).
 */
export interface DanceView {
  seat: number;
  /** Server time the lesson's first beat falls, or null while the team hasn't started it. */
  at: number | null;
  /** The countdown every screen shows before `at`, in ms (0: none, a computer team's). */
  count: number;
  /** The lesson's length in ms: the judges' buttons light up at `at + ms`. */
  ms: number;
  /** The short lesson (a computer team's): two figures and the pose. */
  short: boolean;
  /** While it waits for Start: the server time it starts by itself, or null if it never does (the one-phone demo). */
  auto: number | null;
}

export interface ForfeitView {
  id: number;
  seat: number;
  why: PartyWhy;
  /** Index into FORFEITS (party.ts). */
  dare: number;
  /** Server time it came up. */
  at: number;
  /** More forfeits waiting their turn after this one. */
  waiting: number;
}

export interface GameView {
  /** The engine state with the secret parts removed (seed, card order, sealed votes and bids). */
  s: GameState;
  seats: string[];
  mustAct: number[];
  decision: number;
  startedAt: number;
  endsAt: number | null;
  timeUp: boolean;
  /** The host paused the game. */
  paused: boolean;
  /** …or it has just been moved here, or read back from a save, and stands still until the host says go on: people are taking their places. */
  gather: boolean;
  /** When the game stopped (a pause, or a party forfeit holding it), or null: countdowns stand still from here. */
  frozenAt: number | null;
  /** The party forfeit holding the game until its team has done it (or the host skips it). */
  forfeit: ForfeitView | null;
  deadline: number | null;
  /**
   * The turn clock for the decision up now: when its countdown starts (`warnAt`, server time) and
   * when the computer makes the move for `seat` (`at`). Null when there's none (computer teams, a
   * question on its own clock, the one-phone demo).
   */
  turnClock: { seat: number; warnAt: number; at: number } | null;
  silenceUntil: number | null;
  /** …and nobody will be asked who made a sound: the others at the table are all computers (Room.slips). */
  alone: boolean;
  auction: AuctionView | null;
  quiz: QuizView | null;
  trivia: TriviaView | null;
  trades: TradeView[];
  /** Seats that have answered the current whole-table decision. */
  answered: number[];
  /** Dubai: the top Journey cards, only for the seat looking. */
  peek: number[] | null;
  /** Rio: a team's dance, the judges' buttons waiting until it's over. */
  dance: DanceView | null;
  /** 空投: the one that's on (drop.ts). */
  drop: DropView | null;
  bets: { seat: number; open: boolean; yes: number; no: number; mine: boolean | null } | null;
  worth: number[];
  /** What each seat did over the game (the finale's report card, 战报): only once the game is over. */
  tally: Tally[] | null;
}

/** A drop that's on: everything else about its fall is worked out from `seed` (drop.ts fallOf). */
export interface DropView {
  id: number;
  seed: number;
  look: DropLook;
  /** When the first parcel sets out (server time). */
  at: number;
  /** How long its times are: 1 (a test's may be shorter). */
  pace: number;
  /** What the computer will have caught for each seat it plays for. */
  bots: number[];
  /** What this phone has said it caught (a page that was loaded again goes on from there). */
  mine: number[];
}

/** What one seat did over a game, kept by the room for the finale's report card (战报). */
export interface Tally {
  /** Throws of the dice, their pips in all, and how many were doubles. */
  throws: number;
  pips: number;
  doubles: number;
  /** How often each total of two dice came up: [0] is a total of 2, [10] of 12. */
  totals: number[];
  rentPaid: number;
  rentGot: number;
  /** The most rent paid at once, and on which space. */
  topRent: { amount: number; at: number } | null;
  /** Cities and routes bought outright, and won at auction. */
  bought: number;
  auctionsWon: number;
  /** Quiz questions this seat answered first. */
  quizWins: number;
  /** What it caught out of the sky, in dollars (drop.ts). Missing in games from before drops. */
  caught?: number;
  /** Times sent to Immigration. */
  jail: number;
}

export const emptyTally = (): Tally => ({
  throws: 0,
  pips: 0,
  doubles: 0,
  totals: Array(11).fill(0),
  rentPaid: 0,
  rentGot: 0,
  topRent: null,
  bought: 0,
  auctionsWon: 0,
  quizWins: 0,
  caught: 0,
  jail: 0,
});

/** One of the rules' events, counted in the seats' tallies. */
export function countEvent(tally: Tally[], e: GameEvent) {
  const of = (seat: number) => (seat >= 0 ? tally[seat] : undefined);
  switch (e.t) {
    case "roll": {
      const t = of(e.p);
      if (!t) return;
      t.throws += 1;
      t.pips += e.dice.reduce((a, b) => a + b, 0);
      if (e.dice.length === 2) {
        t.totals[e.dice[0] + e.dice[1] - 2] += 1;
        if (e.dice[0] === e.dice[1]) t.doubles += 1;
      }
      return;
    }
    case "rent": {
      const t = of(e.p);
      if (t) {
        t.rentPaid += e.amount;
        if (!t.topRent || e.amount > t.topRent.amount) t.topRent = { amount: e.amount, at: e.at };
      }
      const to = of(e.to);
      if (to) to.rentGot += e.amount;
      return;
    }
    case "buy": {
      const t = of(e.p);
      if (t) t.bought += 1;
      return;
    }
    case "auction": {
      const t = e.winner === null ? undefined : of(e.winner);
      if (t) t.auctionsWon += 1;
      return;
    }
    case "bonus": {
      const t = of(e.p);
      if (t && e.why === "trivia") t.quizWins += 1;
      return;
    }
    case "drop": {
      e.got.forEach((x, seat) => {
        const t = of(seat);
        if (t) t.caught = (t.caught ?? 0) + x;
      });
      return;
    }
    case "jail": {
      const t = of(e.p);
      if (t) t.jail += 1;
      return;
    }
  }
}

export interface RoomView {
  code: string;
  now: number;
  phase: "lobby" | "playing" | "over";
  you: { id: string; name: string; team: string | null; role: Role; host: boolean; seats: number[]; lang: Lang };
  hostId: string | null;
  /** The changle.ca table the game was started from (its 4-letter code), or null. */
  table: string | null;
  /** How many teams it was opened for (Setup.seats), or null: as many as come. */
  places: number | null;
  settings: Settings;
  members: MemberView[];
  teams: TeamView[];
  game: GameView | null;
  /** 快进: the computers' turns go by in a moment. */
  hurry: boolean;
  feed: FeedItem[];
}
