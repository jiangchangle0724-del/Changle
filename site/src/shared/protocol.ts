/**
 * Wire protocol shared by the room server (Cloudflare Durable Object) and the phones.
 * Every text a phone shows comes as a bilingual T so each phone renders its own language.
 */
import type { T } from "../i18n";
import type { House, Rank, Suit } from "../data/rogue13";
import type { Cat, Fest } from "../data/prompts";
import type { Had } from "../data/wheelNight";
import type { Pay, Ruled } from "../data/wheelPlays";
import type { ReadyId } from "../data/wheelReady";
import type { Play } from "../data/kingKit";
import type { Clip } from "../data/dramaClips";
import type { Twist } from "./prompts";
import type { Verdict, WhoTally } from "./whodid";
import type { From } from "../data/truthWorld";
import type { Guest } from "../data/truthGuests";
import type { Words } from "../data/undercover";
import type { DanmuLine } from "./dj/danmu";
import type { FirstSong } from "./dj/midnight";
import type { Plan } from "./dj/plan";
import type { RelayView } from "./dj/relay";
import type { CrateSong, DeckState, DjPhase, Mix, Source, SongReq, StyleId, Track } from "./dj/types";
import type { LcColor, LcPending } from "./lastcard/cards";
import type { PassView } from "./drawPass";
import type { BestLine, How, TitleId } from "./punchline";
import type { SongCard } from "./songs";
import type { Extra } from "../data/passphrase";
import type { Medal, Owner, Team, Three, Turn, WordLang } from "./passphrase/rules";
import type { Fall as Laugh, RoundLog as LaughLog } from "./crack/rules";
import type { Fall, RoundLog, Stretch } from "./spill/rules";
import type { Awards as ShotAwards, Pic as ShotPic, Spot as ShotSpot, Standing as ShotStanding, Turn as ShotTurn } from "./shot/rules";
import type { Awards as SaynextAwards, Kind as SaynextKind, Side as SaynextSide, Table as SaynextTable } from "./saynext/rules";
import type { Awards as TopoffAwards, Glass, Pose as TopoffPose, Side as TopoffSide, Trip as TopoffTrip } from "./topoff/rules";
import type { StraightFaceView } from "./straightface/types";
import type { Best as StrikeBest, Outcome as StrikeOutcome, StrikeMode, StrikeSide } from "./strike/rules";
import type { Feel, Style } from "./loud";
import type { Hat } from "./looks";
import type { Season } from "./season";
import type { EveHas, EveSong, EveStep, EveView } from "./eve";
import type { VoteView } from "./vote";

export const CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
export const CODE_RE = /^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{4}$/;
/** Chairs at a table, whatever is on it (Steve, 2026-12-31: twenty; it was fifteen). A game may take fewer at a time: `maxPlayers` in games/registry.ts. */
export const MAX_SEATS = 20;

export type GameId =
  | "truth"
  | "drama"
  | "rogue"
  | "superlatives"
  | "king"
  | "postit"
  | "limbo"
  | "prompts"
  | "euchre"
  | "dice"
  | "freeze"
  | "wheel"
  | "undercover"
  | "tune"
  | "punchline"
  | "draw"
  | "trip"
  | "dj"
  | "hide"
  | "lastcard"
  | "straightface"
  | "passphrase"
  | "spill"
  | "crack"
  | "topoff"
  | "saynext"
  | "shot"
  | "dance"
  | "hangon"
  | "strike";
/**
 * Every game, in the same spectrum order as the front door's board. New games that aren't on the
 * board yet go on the end (a table's `front` is an index into this list).
 */
export const ONLINE_GAMES: GameId[] = ["truth", "rogue", "trip", "superlatives", "king", "drama", "postit", "limbo", "prompts", "euchre", "dice", "freeze", "wheel", "undercover", "tune", "punchline", "draw", "dj", "hide", "lastcard", "straightface", "dance", "hangon", "passphrase", "spill", "crack", "topoff", "saynext", "shot", "strike"];
export const ONLINE_MIN: Record<GameId, number> = {
  truth: 2,
  drama: 1,
  rogue: 2,
  superlatives: 3,
  king: 3,
  postit: 2,
  limbo: 2,
  prompts: 2,
  euchre: 2,
  dice: 2,
  freeze: 2,
  wheel: 1,
  undercover: 4,
  tune: 2,
  punchline: 3,
  draw: 2,
  trip: 1,
  dj: 1,
  hide: 2,
  lastcard: 2,
  straightface: 3,
  passphrase: 2,
  spill: 2,
  crack: 2,
  topoff: 2,
  saynext: 2,
  shot: 4,
  dance: 1,
  hangon: 1,
  strike: 1,
};

export type PenaltyKind = "sip" | "two" | "full" | "everyone" | "safe";
export type Reaction = "cheers" | "nice" | "haha" | "drink";
export const REACTIONS: Reaction[] = ["cheers", "nice", "haha", "drink"];
export type SpinScope = "lobby" | "truth" | "wheel";

/** uid/av/ac: the seat's changle profile when signed in (avatar version and color). */
/** `fg`: the seat's figure cut out for the stages, by version (at /figure/:uid/cut); 0 or missing for none. */
/** `fr`: a reward frame round their face ("gold": a game they wished for went live). */
/** `c`: the seat's own colour, by number (shared/looks.ts); nobody else at the table has it. `h`: what their 团子 wears. */
/** `want`: the game they'd like next (in the lobby, over their head). */
/** `feel`: the mood they've put on, until when (server time): shared/loud.ts, FEELS. */
/** `quiet`: 禁言, the host keeps them quiet: nothing of NOISE gets out of their phone. They play on all the same. */
export type SeatView = { id: string; name: string; on: boolean; uid?: string; av?: number; ac?: number; fg?: number; fr?: string; watch?: boolean; c?: number; h?: Hat; want?: GameId; feel?: { f: Feel; until: number }; quiet?: true };

/** What the host can turn off for everybody at the table: 弹幕 (`say`), and sounds, 搞怪配音 with them (`sound`). */
export const OFFS = ["say", "sound"] as const;
export type Off = Partial<Record<(typeof OFFS)[number], true>>;
/** What somebody does at a table that is only noise. A mood can always be taken off. */
export const NOISE = ["react", "loud", "sound", "feel", "fire", "spark", "poke"] as const;
export const isNoise = (a: Action) => (NOISE as readonly string[]).includes(a.a) && !(a.a === "feel" && a.f === null);
/**
 * The same among a game's own moves (`game.move`): its 弹幕 (`say`), its sounds (`sound`), and what is thrown about for fun. The host can turn the
 * first two off, and keep one person from all three. A new one in any game goes in here: the rooms server and every phone go by it.
 */
export const GAME_NOISE: Readonly<Record<string, keyof Off | "fun" | undefined>> = {
  "dj.say": "say",
  "dj.sfx": "sound",
  "dj.pad": "sound",
  "dj.toss": "fun",
  "dj.cheer": "fun",
  "dj.fire": "fun",
  "dj.cold": "fun",
  "drama.say": "say",
  "drama.toss": "fun",
  "superlatives.throw": "fun",
};

export type Fx =
  | "start"
  | "card"
  | "shuffle"
  | "camera"
  | "nose"
  | "wc"
  | "trouble"
  | "buddy"
  | "dice"
  | "sip"
  | "reveal"
  | "correct"
  | "crown"
  | "timeup"
  | "win"
  | "collide"
  | "grab"
  | "called"
  | "buzz"
  | "wrong"
  | "award"
  | "play"
  | "trick"
  | "freeze"
  | "out"
  | "level"
  | "fire"
  | "cold"
  | "toss"
  | "boil"
  /** 打碟's 教她踩拍子: a player's taps along with the song, for the big screen (data: server times) */
  | "taps"
  | "drop"
  | "ask"
  | "req"
  /** 最佳称号: how far the presenter has the card out of its envelope (data [0 to 100]) */
  | "pull"
  /** 最佳称号: the house throws something at the stage (data [kind]) */
  | "throw"
  /** 打碟's DJ 配歌: a player had the DJ pick tonight's list */
  | "plan"
  | "pad"
  | "song"
  | "mix"
  | "sfx"
  /** 打碟's 唱歌模式: a cheer for the singer (data [kind]) */
  | "cheer"
  /** 打碟's 照片墙: a player's photo is on the big screen's wall */
  | "photo"
  /** 打碟: a player called the big screen's dancer over (she walks up to the glass) */
  | "closer"
  /** 你画我猜's 传画: somebody is laughing at the page that's up (data [so many times]) */
  | "ha"
  /** 戏精大赏: a rose (data [0, cast index, the actor's roses, tomatoes this act]) or a tomato ([1, …]) from the house */
  | "toss"
  /** 顶住了: how somebody's glass is held, several times a second (data: how far it leans to its right edge and to its bottom one, 1 standing on it; what is left in it; how near it is to running over; 1 once they are there) */
  | "lean";

/** `say`: the penalty itself when the game names it ("15 push-ups"), shown instead of the drink. */
/** `times`: with the table's own penalty, how many times it's done (7-8-9's pot); none is once ("two" is twice). */
/** `quiet`: the game says it on its own screen (猜歌名's sip, song after song): counted, no stamp over what's on. */
/** `much`: how much of it, under the big word (七八九: 喝一半，约 2 口); `glass`: the glass it is drunk from, before and after. */
export type PenaltyEvent = { k: "penalty"; id: string; who: string[]; kind: PenaltyKind; note?: T; buddy?: string; say?: T; times?: number; much?: T; glass?: [number, number]; quiet?: boolean };
/**
 * How many times the table's own penalty is done: as the game says, else twice for two sips, once
 * otherwise. A forfeit the game names itself (`say`, Drama's "10 squats") is done once.
 */
export function timesOf(p: { kind: PenaltyKind; times?: number; say?: unknown }): number {
  return p.times ?? (p.kind === "two" && !p.say ? 2 : 1);
}
/** What the table sets fireworks off for (online/fire): somebody's birthday, good news, thanks, a new face, a toast, or the season. */
export const FIRE_SAYS = ["birthday", "congrats", "thanks", "welcome", "toast", "xmas", "newyear"] as const;
export type FireSay = (typeof FIRE_SAYS)[number];
/** What there is to throw at one (online/fire/things.ts). A new one goes at the end; a phone that doesn't know it yet sends up a rocket. */
export const THROWS = ["rocket", "streamer", "beer", "champagne", "cake", "balloon", "rose", "snow", "coin", "gift"] as const;
export type Throw = (typeof THROWS)[number];
/** From the tap to the first rocket: the show's own file and pictures come in that time, and everyone counts down. */
export const FIRE_IN_MS = 4200;
/** One show at a time, and a breath after it. */
export const FIRE_AGAIN_MS = 25_000;

export type RoomEvent =
  | PenaltyEvent
  | { k: "drank"; pid: string; pen: string }
  | { k: "react"; pid: string; r: Reaction }
  /** 弹幕 (shared/loud.ts): somebody's own words (`t`), a ready line (`r`: its group, and its place there) or one with a voice (`v`), which every screen with the sound says at `at` (server time) */
  | { k: "loud"; pid: string; s: Style; t?: string; r?: [string, number]; v?: string; at?: number }
  /** `pid` has put a mood on (SeatView.feel keeps it) */
  | { k: "feel"; pid: string; f: Feel }
  /** 流氓十三张's 小姐: `pid`, who drew the 2, is her, has come over to whoever `pen` landed on, and says `line` (games/rogueLady.tsx). `by`: the drinker whose phone asked, if it wasn't hers */
  | { k: "lady"; pid: string; pen: string; line: string; by?: string }
  /** 放烟花: over every screen at the table, from `at` (server time), for `pid` or for everyone */
  | { k: "fire"; by: string; say: FireSay; at: number; pid?: string; /** 跨年, 除夕: `at` is that midnight (shared/dj/midnight.ts names it), and the last ten seconds are counted out */ eve?: string; /** that midnight only tried out beforehand (shared/eve.ts) */ test?: true; /** part of 零点节目: it comes over a game too */ over?: true }
  /** 零点节目: `pid` has let their lantern go */
  | { k: "lamp"; pid: string }
  /** `pid`'s finger on the sky: a rocket of theirs goes up there (shares of the screen, from the top left), or `w` flies there */
  | { k: "spark"; pid: string; x: number; y: number; w?: Throw }
  /** 拍一拍: `by` tapped `pid` on the head */
  | { k: "poke"; by: string; pid: string }
  /** never sent: somebody tried to make some noise on a phone kept quiet (SeatView.quiet), or a kind the host has turned `off` (online/shh.ts) */
  | { k: "shh"; off?: keyof Off }
  /** `pid` has 叫人 open on their phone, or has closed it */
  | { k: "call"; pid: string; on: boolean }
  /** the host's hand on the lazy Susan: the game nearest the front, how far past it the table is (dishes) and how fast it turns (dishes a second) */
  | { k: "turn"; by: string; g: GameId; f: number; v: number }
  /** in the lobby `by` is the host, or whoever said 想玩: the table turns to their game by itself */
  | { k: "spin"; scope: SpinScope; by: string; index: number; delta: number; duration: number }
  | { k: "join"; pid: string }
  /** `voted`: the table voted for it (shared/vote.ts) */
  | { k: "left"; pid: string; voted?: true }
  /** 投票请离桌: `by` asks the table whether `pid` should leave it (RoomView.vote has how it stands)... */
  | { k: "vote"; pid: string; by: string }
  /** ...and they stay: not enough people wanted them gone, or (`back`) their phone has come back meanwhile */
  | { k: "stays"; pid: string; back?: true }
  /** 报数 is over, and everyone is where they really sit (RoomView.placed) */
  | { k: "seated" }
  | { k: "host"; pid: string }
  | { k: "fx"; fx: Fx; pid?: string; data?: number[] };

/* ---------- per-game views (what one phone is allowed to see) ---------- */

export type RoguePhase = "draw" | "pick" | "judge" | "done" | "garden-pick" | "garden" | "grab" | "sevens-start" | "sevens";
export type RogueHolders = { buddy?: string; camera?: string; nose?: string; wc?: string; trouble?: string };
/** 抢票, how it ended: one hand was slower, one was too early, nobody slapped at all, or the holder let them have it (or never answered). */
export type SnatchEnd = "slow" | "early" | "nobody" | "given";
export type RogueView = {
  id: "rogue";
  turn: string;
  /** whose draw it is now, or once the card that is up is done with: phones that are away are passed over (rooms from before it: the one after the drawer) */
  next?: string;
  /** 慢慢来: this table takes its cards one at a time (data/rogue13.ts, PACE) */
  slow?: boolean;
  /** 慢慢来: who still has to drink before the next card, from when (the stamp) and until when at the latest */
  rest?: { who: string[]; from: number; until: number } | null;
  drawer: string | null;
  card: { rank: Rank; suit: Suit } | null;
  left: number;
  phase: RoguePhase;
  holders: RogueHolders;
  wcUsed: boolean;
  /** 抢票: who has already been after the pass of whoever has it now (one try each; rooms from before it: nobody can) */
  tried?: string[];
  reshuffled: boolean;
  /** the camera and the nose go once per card: which ones their current holder has used */
  used?: { camera?: boolean; nose?: boolean };
  /** 剩牌: how many of each rank are still in the deck, in RANKS order (the card up is not in it) */
  stock?: number[];
  /** 牌谱: this deck's cards as they came, oldest first: who drew each, who its own penalty landed on */
  log?: { rank: Rank; suit: Suit; by: string; hit: string[] }[];
  /** this deck's penalties by player, the powers' included (the recap when the deck runs out) */
  tally?: Record<string, number>;
  /** 每张牌可换玩法: the host's choice for each rank, by variant id or in the table's own words (a rank left out plays the classic way) */
  house?: House;
  /** which deck of the night this is, from 1 */
  deck?: number;
  /** the players in the order they sit (left and right are read off this) */
  order?: string[];
  /** whom the last deck landed on most: the crown is theirs for this one */
  kings?: string[];
  /** 快局: this deck is half of one, two of every rank (rooms from before it: a whole one) */
  quick?: boolean;
  /** 国王杯: how many kings have poured into the cup this deck, one that is up included (data/rogue13.ts `cupNow` says what that leaves in it) */
  cup?: number;
  /** `last`: who finished just before `speaker` (the word the judge may be reacting to) */
  garden: { kind: number; speaker: string; endsAt: number; said: number; last?: string } | null;
  /** `opens`: when the number may be tapped */
  grab: { next: number; claimed: Record<string, number>; opens?: number; endsAt: number } | null;
  sevens: { n: number; speaker: string; endsAt: number; log: { pid: string; n: number; pass: boolean }[] } | null;
  interrupt:
    | { kind: "camera"; by: string; phase: "freeze" | "judge"; endsAt: number }
    | { kind: "nose"; by: string; endsAt: number; tapped: string[] }
    /** 抢票: `by` is after the pass `holder` had. "dare": will they take it up? "set": the word comes at `opens`; "done": `won` has it, and how fast each was (ms after the word) */
    | { kind: "snatch"; by: string; holder: string; phase: "dare" | "set" | "done"; opens: number; endsAt: number; slaps: Record<string, number>; won?: string; why?: SnatchEnd }
    | null;
};

/** 悄悄话: how long the coin spins before everyone sees how it landed (ms). */
export const TRUTH_FLIP_MS = 1600;
/** Truth or dare, this game so far, per player: truths answered, dares done, whispers answered, passes, times named in a whisper. */
export type TruthTally = { t?: number; d?: number; s?: number; p?: number; n?: number };
/**
 * 串场: a piece of another game, played in the middle of this one (data/truthGuests.ts): which, where it plays (the big screens, or the
 * phone of `by`), since when, and whether somebody has asked it to get on with it (the lesson skipped).
 */
export type TruthShow = { guest: Guest; on: "tv" | "phone"; by: string; at: number; go?: boolean; /** whatever is left to chance in it, the same on every screen */ seed?: number; live?: TruthLive };
/**
 * ...and one that their phone plays while every other screen follows (你画我猜, 戏精大赏): how far along it is, as that phone says.
 * `draw`: they are drawing, until `ends`; `won`, `lost`: somebody has got it, or nobody did. `play`: the play is on; `bow`: it's over, and they take their bow.
 */
export type TruthLive = {
  step: "draw" | "won" | "lost" | "play" | "bow";
  /** since when, on the table's clock */
  at: number;
  ends?: number;
  /** how long the word is, while they guess: its characters (and letters among them), and the English as blanks */
  hint?: { zh: number; latin: number; en: string };
  /** ...and the word, once it's out */
  word?: T;
  /** the line the play is on, and who has the other part */
  line?: number;
  with?: string;
};
/** How it went: over, or (憋住别笑, 顶住了) held out or not. */
export type TruthShown = "done" | "won" | "lost";
export type TruthView = {
  id: "truth";
  /** 1 mild, 2 spicy, 3 extreme (特辣) */
  heat: 1 | 2 | 3;
  /** 只玩走心: the host has it deal only the cards that bring friends closer, of this heat */
  heart?: true;
  /** end: the host has ended it, and every screen goes through how it went (games/TruthFinale.tsx) */
  phase: "spin" | "choose" | "card" | "end";
  /** ...since when */
  endAt?: number;
  spinner: string;
  chosen: string | null;
  revealAt: number;
  /** secret: 悄悄话, a question only the one picked reads, answered with a name */
  kind: "truth" | "dare" | "secret" | null;
  /** null for a whisper this phone may not read (yet) */
  prompt: T | null;
  /** how often the bottle has picked each player this game: the spinning phone evens it out */
  picked?: Record<string, number>;
  /** ...and what those who came later start level with (shared/truthFair.ts) */
  head?: Record<string, number>;
  /** 听天由命: truth or dare was left to chance */
  rand?: boolean;
  /** the card on the table is one the table wrote */
  own?: boolean;
  /** ...in which language (its words in that one say which card it is; its other half can come a moment later) */
  wrote?: "zh" | "en";
  /** ...and it has no other half yet: the phone of whoever was picked asks for one (lib/tongues.ts) */
  bare?: true;
  /** ...or one that only comes up on a feast (data/truthFestive.ts): which */
  season?: Season;
  /** ...or one from around the world (data/truthWorld.ts): from where, and what people do there */
  from?: From;
  /** 走心: one that brings friends closer (data/truthDare.ts) */
  warm?: true;
  /** ...or one played with a piece of another game: which, and, once it has been played, how it went */
  guest?: Guest;
  shown?: TruthShown;
  /** the piece that is playing now (for a card, or because the host asked for one between two spins) */
  show?: TruthShow;
  /** ...when that's 猜歌名: the song game itself, as this phone sees it, and who is in it (the same as in 国王游戏, `KingView.play`) */
  play?: { at: number; game: "tune"; who: string[]; v: TuneView | null };
  /** ...and who won and who lost the last of those */
  raced?: { win: string[]; lose: string[] };
  /** its place in its kind's list, for the phones that see it to remember they've met it (shared/truthMet.ts) */
  card?: number;
  /** 结算: the countries this game's cards came from, by flag */
  been?: string[];
  /** the table's own cards still to come, and how many this phone wrote (never their words) */
  slips?: { truth: number; dare: number; mine: number };
  /** this phone's player still has their one free swap */
  swapLeft?: boolean;
  /** 悄悄话: whom the one picked named, how the coin landed (open: everyone sees the question), and when everyone may see it land */
  named?: string | null;
  coin?: "open" | "hidden" | null;
  flipAt?: number;
  /** this phone's own limits (每人底线); nobody else's */
  limits?: ("touch" | "phone" | "love" | "mild" | "hot")[];
  /** this game so far, by player */
  tally?: Record<string, TruthTally>;
};

export type UcRole = "civ" | "uc" | "blank";
/** 憋住别笑: everyone's phone watches its owner (engine/games/crack.ts). Times in `fell` and `log` are ms into the round. */
export type CrackView = {
  id: "crack";
  phase: "ready" | "play" | "result" | "end";
  /** who is playing, and what watches them: their phone's camera, or everybody's eyes */
  how: Record<string, "cam" | "eyes">;
  round: number;
  rounds: number;
  startAt: number;
  /** the round stands still while the table makes up its mind (`review`) */
  pausedAt: number | null;
  /** this round's lines, by their place in the deck */
  lines: number[];
  in: string[];
  fell: Laugh[];
  /** away from the game: until when they may come back */
  away: Record<string, number>;
  /** did they laugh? `by`: who says so (null: their own phone wasn't sure) */
  review: { pid: string; by: string | null; votes: Record<string, boolean>; until: number } | null;
  /** "who>whom": said so in this round already, and the table didn't agree */
  cried: string[];
  log: LaughLog[];
  points: Record<string, number>;
  wins: Record<string, number>;
  champions: string[];
  nextAt: number;
};

/** 追着镜头跑: squads, a line of poses, and what one phone's three pictures showed (engine/games/shot.ts). Never the pictures. */
export type ShotView = {
  id: "shot";
  squads: string[][];
  /** how many squads these people can make */
  range: { min: number; max: number };
  rounds: number;
  still: boolean;
  phase: "ready" | "arrange" | "learn" | "shoot" | "judge" | "board" | "end";
  /** the squad that is up (on the board: the one that just was) */
  up: number;
  /** null while the squad that is up mustn't know */
  line: ShotSpot[] | null;
  cam: string | null;
  until: number;
  snaps: number;
  marks: ShotPic[] | null;
  turns: ShotTurn[];
  table: ShotStanding[];
  awards: ShotAwards | null;
};

/** 接得上: a fuse between two teams (engine/games/saynext.ts). Times are the table's clock. */
export type SaynextView = {
  id: "saynext";
  lang: "zh" | "en";
  /** nobody has said which language yet: the host's phone says its own */
  fresh?: true;
  kind: SaynextKind | "mix";
  /** 同音也行 */
  sound: boolean;
  teams: Record<SaynextSide, string[]>;
  /** null: nobody has started yet */
  table: SaynextTable | null;
  /** how many have said whether it counts, and who said what */
  votes: number;
  voted: Record<string, boolean>;
  voteEnd: number;
  nextAt: number;
  winner: SaynextSide | null;
  awards: SaynextAwards | null;
};

/** 顶住了: a glass on a forehead, two teams and two tubs (engine/games/topoff.ts). */
export type TopoffView = {
  id: "topoff";
  phase: "ready" | "place" | "run" | "result" | "end";
  glass: Glass;
  pose: TopoffPose;
  /** seconds a trip may take */
  limit: number;
  both: boolean;
  teams: Record<TopoffSide, string[]>;
  heat: number;
  heats: number;
  /** trips each team makes */
  trips: number;
  /** who carries now. `left`: 1 as it was served, 0 empty */
  up: { side: TopoffSide; pid: string; st: "place" | "set" | "run" | "done"; left: number }[];
  next: { side: TopoffSide; pid: string }[];
  /** 起！, by the table's clock (0: somebody isn't lying still yet) */
  goAt: number;
  away: Record<string, number>;
  log: (TopoffTrip & { heat: number })[];
  tubs: Record<TopoffSide, number>;
  winner: TopoffSide | null;
  awards: TopoffAwards | null;
  nextAt: number;
};

/** 端稳了: every phone a bowl of soup (engine/games/spill.ts). Times in `fell` and `log` are ms after the music started. */
export type SpillView = {
  id: "spill";
  phase: "ready" | "play" | "result" | "end";
  teams: boolean;
  sides: Record<string, "red" | "clear">;
  /** phones that can feel themselves move: only they play */
  sensors: string[];
  round: number;
  rounds: number;
  musicAt: number;
  /** every change of gear in the round */
  stretches: Stretch[];
  in: string[];
  fell: Fall[];
  /** away from the game: until when they may come back */
  away: Record<string, number>;
  /** who has used their 上菜啦 this round, and the last one */
  shook: string[];
  shake: { by: string; at: number } | null;
  log: RoundLog[];
  points: Record<string, number>;
  wins: Record<string, number>;
  champions: string[];
  nextAt: number;
};

/** 趁热打铁: every phone runs the table by itself (party/strike); this is who stands where, and which phone hands the hands round. */
export type StrikeView = {
  id: "strike";
  phase: "ready" | "play" | "end";
  mode: StrikeMode;
  /** how well the house plays (0 to 2), does the weather turn, spouts at each end at least */
  who: number;
  sky: boolean;
  many: number;
  sides: Record<string, StrikeSide>;
  /** spouts at each end */
  n: number;
  /** the match on now, or just over: the 2n places, gold first, null where the house stands; `at`: when its clock starts (the table's) */
  match: { round: number; seed: number; at: number; lead: number; men: (string | null)[] } | null;
  /** this phone's or screen's own number, and whose each number is ("" for a screen, or somebody who has left) */
  line: number;
  lines: string[];
  hub: string;
  term: number;
  result: (StrikeOutcome & { best: { k: StrikeBest; i: number; v: number }[] }) | null;
  wins: { gold: number; jade: number; both: number };
};

/** 接头暗号 */
export type PassphraseView = {
  id: "passphrase";
  phase: "setup" | "call" | "rule" | "pick" | "cover" | "end";
  lang: WordLang;
  /** nobody has said which language yet: the host's phone says its own */
  fresh?: true;
  /** what is mixed in with the everyday words (missing: a rooms server from before 2026-12-31, which only says `van`) */
  packs?: Extra[];
  van: boolean;
  /** 午夜场: the grown-ups' words, and nothing else */
  night?: boolean;
  timer: boolean;
  /** what three people play: one team, or two captains and one agent for both */
  three: Three;
  /** one team, against nobody */
  coop: boolean;
  teams: Record<string, Team>;
  callers: Record<Team, string | null>;
  /** three people, two captains: the one who guesses for both */
  shared: string | null;
  words: string[];
  /** what everyone can see: null behind a word still open (all of them, once it's over) */
  shown: (Owner | null)[];
  /** which cards were turned over in the game */
  up: boolean[];
  /** on the two captains' phones only: who is behind each word */
  key: Owner[] | null;
  first: Team;
  team: Team;
  /** guesses this team still has */
  left: number;
  /** the captain who is up may cover one of their own first */
  gift: boolean;
  waiting: Record<Team, number>;
  turns: Turn[];
  winner: Team | null;
  why: "found" | "killer" | null;
  /** once it's over: who did what best */
  medals?: Medal[];
  /** who points at which card (-1: that'll do), and how many it takes */
  votes: Record<string, number>;
  need: number;
  /** more than half agree: this card turns over at `at` */
  flipping: { i: number; at: number } | null;
  last: { i: number; what: Owner; at: number } | null;
  /** 0: no sand-glass */
  endsAt: number;
  /** there is none, and from then on whoever has to wait may turn one over (missing: not now; or a rooms server from before 2027-01-02) */
  glassAt?: number;
  /** who has turned it over (then it runs for GLASS_MS) */
  turned?: string;
  step: number;
};

export type UndercoverView = {
  id: "undercover";
  /** guess: the blank was voted out and has one try at the civilians' word */
  phase: "setup" | "word" | "talk" | "vote" | "guess" | "reveal" | "end";
  uc: number;
  blank: boolean;
  /** where the next deal's words come from; none from a rooms server before 2026-12-22, which only says whether it's 成人档 */
  words?: Words;
  adult: boolean;
  /** 自己出题: who has a pair written and waiting, and this phone's own (nobody sees anyone else's) */
  own?: { wrote: string[]; mine: { civ: string; uc: string } | null } | null;
  /** 自己出题: whose words this game is played with: the judge, who isn't in it */
  judge?: string | null;
  /** on the judge's phone only: who is who, and both words */
  secret?: { roles: Record<string, UcRole>; civ: T; uc: T } | null;
  maxSide: number;
  round: number;
  inGame: string[];
  alive: string[];
  ready: string[];
  order: string[];
  speaker: number;
  endsAt: number;
  desc: Record<string, string>;
  /**
   * every round already voted on, oldest first (pk: a run-off between tied players): the typed
   * lines, then once counted the votes and who went (null: nobody)
   */
  said: { round: number; pk?: boolean; desc: Record<string, string>; votes?: Record<string, string>; out?: string | null; outs?: string[] }[];
  /** 平票加赛: the players tied at the top; at the reveal they are about to go again, in talk and vote they are */
  pk: string[];
  /** who votes this time: everyone still in, or everyone but a run-off's players */
  voters: string[];
  /** the blank's guess at the civilians' word, once it is in */
  guess: { text: string; right: boolean } | null;
  /** 换一组词: fresh pairs the host has dealt this game */
  redeals: number;
  voted: string[];
  myVote: string | null;
  votes: Record<string, string> | null;
  out: { pid: string; role: UcRole } | null;
  tie: boolean;
  winner: "civ" | "uc" | "blank" | null;
  myWord: T | null;
  isBlank: boolean;
  roles: Record<string, UcRole> | null;
  pair: { civ: T; uc: T } | null;
  /* ---- since 2026-12-25 (a rooms server from before it says none of these) ---- */
  /** 快局 or a round at a time: what the next deal will be */
  pace?: "quick" | "full";
  /** the game under way is a quick one: one lap, everyone writes at once, one vote, and that's it */
  quick?: boolean;
  /** 快局: who has handed in their line; nobody sees anyone else's before they're all in */
  wrote?: string[];
  /** 快局: how many are on the undercovers' side, as many are arrested, and how many of them turned out to be; how many arrested still wait for the lamp, and which this one is (1, 2…) */
  side?: number;
  caught?: number;
  held?: number;
  nth?: number;
  /** the hints on this phone's card */
  tips?: T[];
};

/** 你画我猜's awards at a lap's end: 神笔马良, 火眼金睛, 闪电手 (`n` seconds), 差一点先生, 抽象派大师 (`word` nobody got). */
export type DrawAward = { id: "artist" | "eye" | "fast" | "close" | "abstract"; pid: string; n?: number; word?: T };

export type DrawView = {
  id: "draw";
  /** "final": everyone has drawn once this lap: the podium, the awards and the lap's drawings. */
  phase: "pick" | "draw" | "result" | "final";
  drawer: string;
  d: 1 | 2 | 3;
  endsAt: number;
  /**
   * The hint: how long the word is, its Chinese characters and any letters in it (深夜emo is 2 and 3),
   * the English as blanks. More goes up as the round runs down (`step`, none from an older server):
   * from halfway the word's kind (动物) and, in a long English word, a letter in place of its blank;
   * for the last quarter the Chinese with one character shown (`zhShown`: "_鱼"; none for a word of
   * one character) and another letter.
   */
  hint: { zh: number; latin: number; en: string; step?: number; kind?: T | null; zhShown?: string | null } | null;
  /** From halfway, for the players still guessing: pieces to tap in order instead of typing, and how many make the answer (none from an older server). */
  bank?: { zh: string[]; en: string[]; zhN: number; enN: number };
  /** The word: on the drawer's phone, on the phone of whoever has got it, and everywhere once the round is over. */
  word: T | null;
  /** `n`: each guess's own number, for the screens to tell guesses apart (none from a game begun on an older server).
   * `near`: a wrong guess that's nearly right, on the phones of the one who typed it and the drawer only. */
  guesses: { pid: string; text: string; ok: boolean; n?: number; near?: boolean }[];
  solved: string[];
  scores: Record<string, number>;
  round: number;
  /** The drawer who left before their round was over: no penalty, and `drawer` already holds who draws next. */
  left: string | null;
  /** Nobody got it because nobody was left to guess (everyone else left): no penalty. */
  alone: boolean;
  /** The drawer's three words to choose from, one of each difficulty (only on the drawer's phone, while choosing). */
  choices: { zh: string; en: string; d: 1 | 2 | 3 }[] | null;
  /** The drawer has already asked for three other words this turn (once a turn). */
  rerolled: boolean;
  /** The lap (everyone draws once a lap), and who has drawn in it (none from an older server). */
  lap?: number;
  drew?: string[];
  /** After a round, who draws next (null: that was the lap's last round). */
  upnext?: string | null;
  /** One word in the middle of another game (国王游戏): no laps, no points, and then back to it. */
  once?: boolean;
  /** At the lap's end: its rounds, in order, and its awards. */
  rounds?: { round: number; drawer: string; word: T; solved: string[]; left: boolean }[] | null;
  awards?: DrawAward[] | null;
  /** 传画 is on (everyone draws at once, drawPass.ts): this is all there is to look at, and the rest of the view waits */
  pass?: PassView | null;
};

/** 你画我猜: the longest guess a phone sends and the rooms server keeps (every answer fits, with room to spare). */
export const DRAW_GUESS_MAX = 40;
/** 你画我猜: one round's clock, online as on one phone (the game's card says a minute). */
export const DRAW_ROUND_MS = 60_000;
/** ...and in 真心话大冒险, where it is borrowed for a dare: 3, 2, 1 before the clock runs, which starts with the count. */
export const TRUTH_DRAW_COUNT_MS = 2100;

/** One of the three orders a king may pick from (its words still have {a} {b} {c} in them). */
/** Where an order comes from: a flag (public/art/flags/<flag>.svg), its place, and what it's called there (data/kingWorld.ts). */
export type KingFrom = { flag: string; place: T; name: T };
/** `fate`: it's left to the reels (data/kingFate.ts), and its words only tease */
/** `dance`: they dance it (data/kingDance.ts), taught on the spot; `play`: it's a turn of another game (data/kingPlay.ts); `all`: everyone does, and no numbers are called */
export type KingOffer = { id: string; text: T; people: number; heat: number; toy: string; from?: KingFrom; fate?: boolean; dance?: string; all?: boolean; play?: Play };
/** 天意: what's said until the ones called are found, the reels, and where each of them stops (`cmd.raw` has it all written out). */
export type KingFate = { tease: T; reels: readonly (readonly T[])[]; at: number[] };
/** Where a borrowed dance is: being taught, being danced, done. */
export type KingDancing = "learn" | "dance" | "over";
/**
 * How a turn of another game came out: who won it and who lost it (nobody lost: it went right, or they drew level).
 * `word`: what was drawn. `off`: it was called off, or whoever it was about has left: it doesn't count.
 */
export type KingPlayed = { win: string[]; lose: string[]; word?: T; off?: boolean };
export type KingView = {
  id: "king";
  phase: "deal" | "crown" | "command";
  round: number;
  inRound: string[];
  ready: string[];
  pulledIds: string[];
  king: string | null;
  /** `raw`: the words with {a} {b} {c} still in them; `toy`: its picture; `own`: the king's own words; `from`: the country it comes from; `id`: which order it is, for the phones to remember they've heard it */
  cmd: { text: T; nums: number[]; raw?: T; id?: string; toy?: string; own?: boolean; from?: KingFrom; fate?: KingFate; dance?: string; all?: boolean; play?: Play } | null;
  stepped: Record<string, string>;
  refused: string[];
  myToken: number | "K" | null;
  pulled: boolean;
  count: number;
  // since King's Game 2.0 (a page that's newer than the server finds these missing)
  /** which hand this is: every deal is a new one, a round dealt again too */
  deal?: number;
  /** when this phase began (the room's clock): every screen plays the same show from it */
  at?: number;
  /** which slip each one pulled; there's one more slip than players, and the last is the king's own number */
  slots?: Record<string, number>;
  slips?: number;
  heat?: 1 | 2 | 3;
  /** the three orders, on the king's phone only */
  offer?: KingOffer[] | null;
  /** who holds the numbers called, in the order they were called */
  called?: { n: number; id: string }[];
  /**
   * 一起跳: the stage is up over the court, since `at`: on the big screen (`tv`), or on `by`'s phone. `quick`: no teaching;
   * `skip`: they've had enough of it, on with the music; `off`: that's it. `say`: how it's going, from whichever screen has it.
   */
  dance?: { at: number; by: string; tv?: boolean; quick?: boolean; skip?: boolean; off?: boolean; say?: KingDancing } | null;
  /**
   * A turn of another game, on every screen since `at`: `v` is that game as this phone sees it, played by `who` (the
   * others look on) and run by the king. Then how it came out (`over`, and `v` is gone).
   */
  play?: { at: number; game: Play["game"]; who: string[]; v: DrawView | TuneView | null; over?: KingPlayed } | null;
  /** the last revolt this round: the crown tossed between the king and one who won't */
  revolt?: { who: string; wins: boolean; at: number } | null;
  /** the king of the hand before */
  last?: string | null;
};

/** 我从来没有 so far, per player, for the titles at the end: had done it, was the only one who had, the table's most-likely pick, ran out of fingers. */
export type PromptsTally = { y?: number; o?: number; v?: number; x?: number };
/**
 * 谁干的 (12-24), as one phone hears it: everyone hands in something they've done, and the table guesses whose
 * each is (shared/whodid.ts). Whose it is only ever comes once it's out, or to the phone of whoever did it.
 */
export type HuntView = {
  phase: "hand" | "guess" | "told" | "over";
  /** who has handed something in (a bag over their head), how many things are still to be read out, and how many have been */
  gave: string[];
  left: number;
  n: number;
  /** enough of them for the host to begin without the rest */
  enough: boolean;
  /** this phone's own: how many it has handed in this round, and the last of them while it can still be taken back */
  given: number;
  last: (T & { cat?: Cat }) | null;
  /** the one that's out is this phone's: its number, to own up to */
  yours: number | null;
  /** whom this phone points at */
  pick: string | null;
  verdict: Verdict | null;
  /** at the end of a round: the ones nobody got. `by`: they owned up after all; `mine`: this phone's, and it hasn't */
  cold: (T & { id: number; by: string | null; mine: boolean })[];
  tally: Record<string, WhoTally>;
};
export type PromptsView = {
  id: "prompts";
  mode: "never" | "likely";
  /** 谁干的 is on: the rest of this says as much of it as a phone from before it can show */
  hunt?: HuntView;
  /** 分类 the cards come from (12-02; a room's view from before has none: every one but 辣) */
  packs?: Cat[];
  /** 全家版 (12-22): a card costs a finger, and nobody drinks */
  family?: boolean;
  phase: "draw" | "answer" | "reveal";
  reader: string;
  /** who reads the next one: from the reveal, their one tap deals it (12-22) */
  next?: string;
  /** cards dealt this game, with the one that's out (12-22) */
  n?: number;
  card: (T & { cat?: Cat; /** one of 限定's (12-30) */ season?: Fest }) | null;
  /** 限定 (12-30): whose nights these are, if they have cards here, and whether the host lets them in */
  fest?: Fest | null;
  festive?: boolean;
  /** the card that's out is one someone at the table wrote, or one the AI wrote for tonight; how many of those are still to come (12-22) */
  own?: boolean;
  ai?: boolean;
  aiLeft?: number;
  /** 点名卡: the player the card names ({who} in its text); they sit it out */
  who?: string | null;
  /** 加料卡 (12-22): two sips, or whoever hasn't (谁最有可能: the least likely); and whether they come at all */
  twist?: "double" | "flip" | null;
  twists?: boolean;
  /** the same with the kinds there are since 12-25 (shared/prompts.ts, TWISTS): a phone from before shows a card with one of those as a plain card */
  trick?: Twist | null;
  endsAt: number;
  answered: string[];
  mine: boolean | string | null;
  /**
   * `only`: the one player who had done it, asked to tell the story (three or more answered);
   * `all`: every player had; `out`: who just folded their last finger (数手指), so the next card
   * starts a new game; `drink`: who this one lands on (with 反转 not those who had); `act`: at a family
   * table (data/prompts.ts, isFamily), the little act whoever is `out` does, null when the table has a
   * penalty of its own for that. 加料卡: `ask`: what they're asked; `slow`: who chose last, or not at all.
   */
  result:
    | (({ yes: string[]; counts: null; votes: null; top: null; only?: string | null; all?: boolean } | { yes: null; counts: Record<string, number>; votes: Record<string, string>; top: string[] }) & { out?: string[]; drink?: string[]; act?: T | null; ask?: T; slow?: string[] })
    | null;
  left: number;
  /** the table's own cards waiting, per game, and how many of them this phone wrote (12-22) */
  slips?: { never: number; likely: number; mine: number };
  /** this phone has said which cards it has met on other nights (12-25; `false` asks for them) */
  knows?: boolean;
  /** 数手指: how many each player started with (0: not counting) and how many each has folded */
  fingers?: 0 | 5 | 10;
  lost?: Record<string, number>;
  tally?: Record<string, PromptsTally>;
};

/** 七八九: `double` is any pair but the ones and the fours (the way round turns); `ones` is snake eyes */
export type DiceOutcome = "seven" | "eight" | "nine" | "ones" | "double" | "safe";
/** How the dice left the hand: which way and how hard (−100…100 across and away), over which spot of the bowl (none: a throw from the button), and the throw's own number. */
export type DiceFling = { x: number; z: number; seed: number; from?: [number, number] };
export type DiceView = {
  id: "dice";
  turn: string;
  level: number;
  /** With the table's own penalty the glass is a pot of it: how many times it holds (from 1). */
  pot: number;
  /** `pour`: a seven, and whoever threw it is pouring (or about to) */
  phase: "roll" | "pour" | "result" | "assign";
  dice: [number, number];
  roll: number;
  rolledAt: number;
  outcome: DiceOutcome | null;
  /* (what follows came with the table's real rules, 2026-12-22: a room from before has none of it) */
  /** which way round it goes: 1 as they sit, −1 back */
  dir?: 1 | -1;
  /** the whole set of rules, or only 7, 8 and 9 */
  full?: boolean;
  /** how many times in a row whoever has the dice has just drunk */
  again?: number;
  /** pouring now: what the glass held, and since when */
  pour?: { from: number; at: number } | null;
  /** the last pour ran over */
  over?: boolean;
  fling?: DiceFling | null;
  /** whoever throws after this one, if nothing gets in the way */
  next?: string;
};

/** game, rule: something the whole table plays (data/wheelPlays.ts; its id says which) */
export type WheelSliceKind = "drink" | "safe" | "truth" | "dare" | "again" | "custom" | "game" | "rule";
/** `w`: how wide it is next to the others (data/wheel.ts WIDTHS); left out, 1 */
export type WheelSliceView = { id: string; label: T; kind: WheelSliceKind; w?: number };
export type WheelView = {
  id: "wheel";
  turn: string;
  slices: WheelSliceView[];
  /** fate: the disc has turned over to everyone's names, and a second spin picks one. write: everyone is writing the next wheel, each on their own phone */
  /** ...end: the host has ended it, and the night's summary is up on every screen */
  phase: "spin" | "spinning" | "result" | "pick" | "prompt" | "fate" | "write" | "end";
  result: number | null;
  revealAt: number;
  /** this spin, from which every phone works out the same turn (shared/wheelSpin.ts): where the disc was, how hard, and when (server time) */
  spin: { from: number; speed: number; at: number } | null;
  /** the names on the disc's other side, in order, and their own spin (from 0). `wide`: how wide each is next to the others, when somebody's phone has dropped (left out: all the same) */
  fate: { list: string[]; speed: number; at: number; why: "pick" | "doer"; wide?: number[] } | null;
  /** whose the card is, when a second spin picked someone other than the spinner */
  doer: string | null;
  /** who does what it says: the one who spun, or someone a second spin picks (the host sets it) */
  who: "self" | "fate";
  /** 再转一次: the same person spins again */
  again: boolean;
  /** an extra turn: their phone has dropped, and until it is back they get more of them than anybody else */
  extra?: true;
  /** the card that is up: a truth, a dare, how a game goes, a rule that holds from now on */
  prompt: T | null;
  promptKind: "truth" | "dare" | "game" | "rule" | null;
  /** the game or the rule on the card: which one, what getting caught costs, and who has said so far that it caught them */
  play?: { id: string; pay: Pay; in: string[] } | null;
  /** 立规矩: what holds at this table just now, and until whose next turn */
  rules?: Ruled[];
  /** the wheel on is this ready-made one (data/wheelReady.ts), whatever has been swapped on it since */
  ready?: ReadyId | null;
  /** the slice that has just been swapped for a fresh one */
  news?: number | null;
  /** the truth and dare cards: 1 mild, 2 spicy (the host sets it) */
  heat: 1 | 2;
  /** 大家来写: how many slices each person puts in, how many are in from whom, this phone's own (nobody else's words are told), and which ready-made ones needn't be offered again */
  write?: { each: number; in: Record<string, number>; mine: WheelSliceView[]; taken: string[] } | null;
  /** the wheel on is one the table wrote: which one (it counts up), 0 when it isn't */
  wrote?: number;
  /** whose slice it landed on */
  by?: string | null;
  /** this phone may put a new slice in: one of theirs has come up, or they sat down after the writing */
  due?: "hit" | "late" | null;
  /** what came down on everybody tonight, by seat: whoever isn't here had nothing (data/wheelNight.ts) */
  had?: Record<string, Had>;
  /** when it ended (server time: every screen plays the same moment of the show), and how long it had gone on */
  over?: { at: number; ms: number } | null;
  /** tonight so far, for the picture of this wheel: how many spins, which slice came up most, how often, and who put it there */
  night?: { spins: number; top: { i: number; n: number; by?: string } | null };
};

/** A title someone won: with how many votes, or (paranoia) the player who said it was them. */
export type SuperAward = T & { n?: number; by?: string };
export type SuperView = {
  id: "superlatives";
  /**
   * setup: the host picks the packs, how many awards and the mode, then starts. The vote: vote, open
   * (one of the table pulls the winner out of the envelope), reveal. Paranoia (偷偷问): ask (the asker alone reads the title), dare (someone was named: they
   * pay a sip to see it, or pass), peek (they did or didn't). Then the ceremony.
   */
  phase: "setup" | "vote" | "open" | "reveal" | "ceremony" | "ask" | "dare" | "peek";
  round: number;
  total: number;
  /** the packs of titles in play (data/superlatives.ts PACKS); empty: every title */
  packs: string[];
  /** the vote, or paranoia */
  mode: "vote" | "whisper";
  /** paranoia: who reads the title this round, whom they named, whether the one named paid to see it */
  asker: string | null;
  named: string | null;
  seen: boolean | null;
  /** the title; in paranoia "？？？" to everyone who isn't to see it */
  title: T;
  /** written by the host rather than drawn from the deck */
  custom: boolean;
  /**
   * AI 写你们的奖 (party/superlatives/oursLines.ts): this title was written about "one" of the people here, or about them "all";
   * who, only at the reveal once it has been told (`{ x: "tell" }`, or a few seconds later by itself). `made`: how many of
   * them are still to come. Absent from an older server.
   */
  ours?: "" | "one" | "all";
  about?: string | null;
  made?: number;
  /** this ballot's number: a vote names it (`g: { x: "vote", target, ballot }`), and one for an older ballot is dropped */
  ballot: number;
  endsAt: number;
  /** when the winner's stamp (or the ceremony's toast) lands, on the room's clock; 0 once it has: the host moves on only after */
  stampAt: number;
  voted: string[];
  myVote: string | null;
  /** (while the envelope is being opened: only on the presenter's own phone) */
  counts: Record<string, number> | null;
  winners: string[];
  /** who opens the envelope: `g: { x: "pull", p }` as the card comes up (fx "pull" on every other screen), `{ x: "open" }` once it is out */
  opener: string | null;
  /** the host is in family mode: no 18+ pack, no titles about drinking */
  family: boolean;
  /** no voice reads the titles out (party/superlatives/host.ts); absent from an older server */
  quiet?: boolean;
  awards: Record<string, SuperAward[]>;
  /** how often each voter voted for the winner (the mind reader of the night, at the ceremony) */
  hits: Record<string, number>;
  /** at the ceremony: every vote each of them got all night, and how many things each threw at the stage (`{ x: "throw", kind }`, fx "throw") */
  nods: Record<string, number>;
  threw: Record<string, number>;
  /** at a reveal: 来真的 (a 特辣 title). Whether the winners will prove it instead of drinking (`{ x: "real", yes }`): "asked", "on" while they are at it, then "done" (everybody else drinks) or "no" (two sips) */
  real?: "" | "asked" | "on" | "done" | "no";
  /** at the ceremony: how often each of them did */
  proved?: Record<string, number>;
  /** at the reveal: how many awards in a row this winner has taken (0 at a tie) */
  streak: number;
};

export type PunchAnswer = {
  text: string;
  /** what it says in the other language, once somebody's phone has it (party/punchline/gloss.ts) */
  gloss?: string;
  /** the rest is filled in at the result */
  by: string | null;
  votes: number | null;
  voters: string[] | null;
  points: number | null;
  safety: boolean | null;
};
export type PunchMatch = {
  k: number;
  /** matchup number within the round (1-based) and how many there are */
  n: number;
  of: number;
  final: boolean;
  prompt: T;
  /** answers show from the presentation on; names, votes and points at the result */
  answers: PunchAnswer[];
  canVote: boolean;
  /** how many answers this phone may pick (0 for a writer in this matchup) */
  maxVotes: number;
  myVotes: number[];
  /** which answer is this phone's own, if any */
  mine: number | null;
  /** who has voted so far (not what for) */
  voted: string[];
  /** how many may vote */
  voters: number;
  sweep: number | null;
  /** one writer left it blank: the other took it without a vote */
  forfeit: boolean;
  /** 开口说: nobody writes, they say it. How many have had the stage before the one on it now (all of them from the vote on); an answer's text is then whose it is, or the stock line they read out */
  turn?: number;
};
export type PunchView = {
  id: "punchline";
  phase: "write" | "present" | "vote" | "result" | "scores" | "end";
  /** 1 and 2 are head-to-head rounds; the last round everyone answers the same prompt */
  round: number;
  rounds: number;
  /** server time this phase began: the show's animations count from here */
  phaseAt: number;
  endsAt: number;
  /** counts every change of phase (a host tap names it, so a double tap can't skip one) */
  step: number;
  /** who writes this game; everyone else at the table is the audience */
  players: string[];
  audience: string[];
  mine: { k: number; prompt: T; done: boolean; text: string; safety: boolean }[];
  writing: string[];
  match: PunchMatch | null;
  scores: Record<string, number>;
  /** scores when this round started */
  before: Record<string, number>;
  winners: string[] | null;
  last: string[] | null;
  /** at the end: the night's best lines, best first, and what every writer goes home with (absent from a server not yet updated) */
  best?: BestLine[];
  titles?: Record<string, TitleId>;
  /** how this table plays it, the host's choice (absent on one phone, and from a server not yet updated) */
  how?: How;
  /** whose phone has the answers put into the other language (null: nobody's here can; absent on one phone, and from a server not yet updated) */
  glosser?: string | null;
};

export type PostitReply = "yes" | "no" | "maybe";
/** something a player has found out: their question (null: asked out loud), and how many said what. `id`: it came off a card (data/postitQuestions.ts) */
export type PostitClue = { id?: string; q: T | null; yes: number; no: number; maybe: number };
export type PostitView = {
  id: "postit";
  phase: "write" | "play" | "end";
  endsAt: number;
  order: string[];
  /** write phase: whose note this phone writes */
  myTarget: string | null;
  written: string[];
  /** everyone's note; this phone's own stays null until it is guessed (or the game ends) */
  notes: Record<string, T | null>;
  turn: string;
  /** everyone else has theirs: this is `turn`'s last chance before the glass (absent from a server not yet updated) */
  final?: boolean;
  /** at the end: who drinks the glass, or null when nobody does (absent from a server not yet updated) */
  last?: string | null;
  /** where the notes nobody writes come from: a one-phone deck's id, or "mix" (absent from a server not yet updated: the mix) */
  pick?: string;
  asking: string | null;
  replies: Record<string, PostitReply>;
  /** `spoken`: said out loud and judged by the table (`text` is then the note's own word when right, empty when wrong) */
  guess: { by: string; text: string; ok: boolean; at: number; spoken?: boolean } | null;
  solved: string[];
  tries: Record<string, number>;
  // (a server not yet updated sends none of these: the phone then keeps to what it does send)
  /** the question in both languages, when it came off a card or was asked out loud */
  askingT?: T | null;
  /** the card it came off (data/postitQuestions.ts) */
  askingId?: string | null;
  spoken?: boolean;
  /** notes drawn with a finger, by whose forehead they are on; hidden as `notes` are */
  inks?: Record<string, string>;
  /** who wrote each note, once it has been guessed */
  by?: Record<string, string>;
  clues?: Record<string, PostitClue[]>;
  /** a guess said out loud, waiting for the others to say right or wrong (`text`: typed, about a drawn note) */
  claim?: { by: string; at: number; yes: string[]; no: string[]; text?: string } | null;
  /** the table said no: when the turn moves on by itself (the server's clock) */
  moveAt?: number | null;
};

export type FreezeView = {
  id: "freeze";
  phase: "ready" | "dance" | "freeze" | "check" | "result" | "end";
  mode: "out" | "drink";
  round: number;
  /** this round's song, the next round's (to fetch meanwhile), and what the host asked for: "mix", a kind, or one song (shared/engine/games/freezeRound.ts) */
  tune?: string;
  next?: string;
  music?: string;
  /** what a page opened before Dec 23 plays instead, and one opened before Dec 21 */
  song?: string;
  groove: string;
  musicAt: number;
  stopAt: number;
  judgeAt: number;
  alive: string[];
  out: string[];
  moved: string[];
  sensors: string[];
  winner: string | null;
  /** rolls into the next round by itself */
  auto: boolean;
  /** freeze poses (定格造型) on */
  poses: boolean;
  /** this round's pose: an index into party/freeze/poses.tsx POSES, -1 for none */
  pose: number;
  /** when the next round starts by itself (server time; 0 when it won't: paused, or the game's over) */
  nextAt: number;
  /** slow motion (慢动作) on */
  slowmo: boolean;
  /** this round's slow stretch: the music at half speed (server time, on bar lines; 0 when none) */
  slowAt: number;
  slowEnd: number;
  /** caught moving fast in the slow stretch (they're in moved too) */
  fast: string[];
  /** fake stops (假停) on; this round's: the music drops out and comes back, nobody is judged (server time; 0 when none) */
  fakes?: boolean;
  fakeAt?: number;
  fakeEnd?: number;
  /** the trick this round is the first to use, to be told about */
  fresh?: "pose" | "slow" | "fake" | null;
  /** how often each has been caught so far, and the round each went out in (knockout) */
  falls?: Record<string, number>;
  outAt?: Record<string, number>;
  /** the phone judging through its camera (someone not dancing), if any */
  cam: string | null;
  /** how many the camera saw move in this hold (-1 until it says) */
  camSaw: number;
  /** check (the camera's phone naming whoever it boxed): when the judging goes ahead anyway (server time) */
  checkAt: number;
};

/** Limbo's variants of a bar: classic, hold steady (稳住), moving bar (跟着动的杆), tilt through (歪着过), walk under (走过去). */
export type LimboKind = "classic" | "steady" | "moving" | "tilt" | "walk";

/** One Limbo bar: which variant it is and what it asks for. The rules make it: shared/engine/games/limbo.ts. */
export type LimboBar = {
  kind: LimboKind;
  /** steady: how long to hold perfectly still, in ms */
  hold: number;
  /** tilt: how far to tilt sideways as well, in degrees; below 0 is to the left */
  side: number;
  /** moving: the bar sways up `swing` degrees from the bar's angle and back, once every `period` ms */
  swing: number;
  period: number;
  /** moving: how long it moves after the start, in ms; then each phone says whether it kept up */
  moveMs: number;
  /** walk under: how many steps it takes to come out on the other side */
  steps?: number;
};

export type LimboView = {
  id: "limbo";
  phase: "ready" | "go" | "result" | "end";
  /**
   * classic: lean past the bar; steady, moving, tilt, walk: those variants every bar; party: a random one
   * of the first four each bar; blind: lean to the target without seeing your own angle
   */
  mode: LimboKind | "party" | "blind";
  /** the bar now (blind: a classic one) */
  bar: LimboBar;
  /** blind: who has locked an angle this round */
  locked: string[];
  /** blind: everyone's locked angle, shown once the round is over */
  locks: Record<string, number>;
  level: number;
  /** how far back each player must lean, in degrees (blind: this round's target; moving: the deepest the bar goes) */
  angle: number;
  /** the calypso started here (server time) and keeps going level after level */
  musicAt: number;
  startAt: number;
  endsAt: number;
  alive: string[];
  passed: string[];
  failed: string[];
  /** who, of the failed, leaned much too far past the bar and went over backwards (a rooms server from before 2026-12-12 sends none) */
  fell?: string[];
  out: string[];
  best: Record<string, number>;
  /** Moving bar: mean distance in degrees; a rooms server from before this rule sends none. */
  gap?: Record<string, number>;
  /** everyone's lean right now, this bar (degrees; a phone sends it a few times a second; none in blind lean) */
  leans: Record<string, number>;
  /** walk under: how many steps each has taken under the bar now (a rooms server from before 2026-12-25 has no such bar) */
  steps?: Record<string, number>;
  sensors: string[];
  /** the hairstyle each player picked for themselves (party/limbo/scene3d/looks.ts); none: their seat's. A rooms server from before 2026-12-22 sends none. */
  looks?: Record<string, number>;
  /** whose own bar is two notches higher than `angle` (engine/games/limbo.ts `angleFor`; not in blind lean). A rooms server from before 2026-12-24 sends none. */
  ease?: string[];
  winner: string | null;
};

export type TuneView = {
  id: "tune";
  mode: "songs" | "melody" | "dj";
  /** songs mode: what the table listens to, "language:category" (see SongPool in shared/songs.ts) */
  pool: string;
  /** who's here, by what their phones read: all Chinese, none of them, some of each ("" until one has said; missing from a server from before it) */
  reads?: "zh" | "en" | "both" | "";
  /** everyone answers at once from four titles, no buzzer */
  quiz: boolean;
  /** songs mode: the four titles come without their singers, the wrong ones by the same singer */
  hard: boolean;
  /** songs mode: one second first, then three, then the rest (each from `hook`) */
  snap: boolean;
  /** gather: 一人一首, everyone putting a song of their own in */
  phase: "ready" | "gather" | "listen" | "answer" | "reveal" | "end";
  round: number;
  total: number;
  /** index into the tune list, sent at the reveal (melody mode); -1 before that */
  tune: number;
  /** the notes every phone plays (melody mode) */
  clip: { bpm: number; notes: string; up: number } | null;
  /** server times when each longer clip starts playing */
  stageAt: number[];
  endsAt: number;
  buzzer: string | null;
  answerEndsAt: number;
  /** melody mode: four tunes to pick from once you buzz (from the start in a quiz) */
  options: number[] | null;
  locked: string[];
  correct: string | null;
  scores: Record<string, number>;
  last: { pid: string; ok: boolean } | null;
  /** pauses the clock while someone answers */
  pausedAt: number | null;
  /** songs mode: the 30-second preview every phone plays (not which song it is) */
  audio: string | null;
  /** server time the preview's first second plays (moves on after a pause) */
  startAt: number;
  /** one second: ms into the preview where every snippet starts */
  hook: number;
  /** the game's seed for the four titles (a challenge link carries it) */
  seed: number;
  /** at the end of a game of real songs: each song, who scored how much on it, and whether every phone has it (b) */
  log: { id: number; pts: Record<string, number>; b: boolean; /** 一人一首: whose it was, and who saw it */ by?: string[]; saw?: string[] }[] | null;
  /** 一人一首: a record of everyone's own songs (null: any other record; missing from a server from before it) */
  ours?: {
    /** the question (data/ourThemes.ts), and how many songs each */
    theme: string;
    each: number;
    /** how many different songs they make so far */
    songs: number;
    /** how many each has put in, and this phone's own */
    count: Record<string, number>;
    mine: SongCard[];
    /** the song on now is this phone's own: it can't win it */
    isMine: boolean;
    /** whose it was: open while they guess, from `startsAt`; who has guessed, this phone's guess; then whose (`by`) and who was right */
    whose: { open: boolean; startsAt: number; endsAt: number; in: string[]; mine: string | null; by: string[] | null; right: string[] } | null;
  } | null;
  /** at the end: those songs' names and covers, in the same order (null for one the room no longer has) */
  cards: (NonNullable<TuneView["song"]> | null)[] | null;
  /** ms into the preview where the reveal picks up */
  revealPos: number;
  /** the next preview, so phones can load it while this one plays */
  pre: string | null;
  /** four titles to pick from once you buzz (from the start in a quiz) */
  choices: { id: number; t: string; a: string; ae: string }[] | null;
  /** the song, once it's revealed */
  song: SongCard | null;
  /** songs mode: who sings this one (1 a man, 2 a woman, 3 a mixed group, 0 unknown): the stage shows it */
  singer: number;
  /** songs mode: how the song feels ("sad", "love", "hype", "rock", "groove", "classic" or ""), for the stage */
  mood: string;
  /** the pool the host picked has no songs: pick another */
  noSongs: boolean;
  /** a few songs in the middle of another game (国王游戏, 真心话大冒险), and then back to it */
  once?: boolean;
  /** ...where a wrong title costs nothing: what losing does is on the dare's card */
  free?: boolean;
  /** quiz: who has answered (not what), this phone's own pick, and at the reveal everyone who got it */
  answered: string[];
  mine: number | null;
  right: string[];
};

export type ESuit = "S" | "H" | "D" | "C";
/** "9S", "10H", "JD", "QC", "KS", "AH" */
export type ECard = string;
/** `hit`: how hard a person slammed it down, 0 to 1 (a flick of the finger; none for a tap) */
export type EPlay = { seat: number; card: ECard; hit?: number };
export type EBid = { seat: number; act: "pass" | "order" | "call"; suit?: ESuit; alone?: boolean };
export type EuchreSeatView = { pid: string | null; bot: T | null };
/** the whole game by seat: tricks taken, hands named trump, how many of those were made, all five alone */
export type ETally = { taken: number[]; named: number[]; made: number[]; alone: number[] };
export type EuchreView = {
  id: "euchre";
  phase: "setup" | "bid1" | "bid2" | "discard" | "play" | "trick" | "hand" | "end";
  /** four seats; seats 0 and 2 are one team, 1 and 3 the other */
  seats: EuchreSeatView[];
  mySeat: number | null;
  hand: ECard[];
  counts: number[];
  dealer: number;
  turn: number;
  upcard: ECard | null;
  trump: ESuit | null;
  maker: number | null;
  alone: boolean;
  sitter: number | null;
  bids: EBid[];
  trick: EPlay[];
  lastTrick: { plays: EPlay[]; winner: number } | null;
  tricks: [number, number];
  score: [number, number];
  legal: ECard[];
  result: { team: 0 | 1; points: number; makers: 0 | 1; euchre: boolean; march: boolean; alone: boolean } | null;
  winner: 0 | 1 | null;
  handNo: number;
  target: number;
  /** the card turned up at the deal, all hand long (`upcard` is there only while it lies on the table) */
  turned?: ECard | null;
  /** every card of this hand's finished tricks, in the order they fell */
  seen?: EPlay[];
  /** what this seat threw away as the dealer: nobody else is told */
  buried?: ECard | null;
  tally?: ETally;
};

/**
 * 最后一张 · Last Card: what just happened at the table, newest last (`i` counts up). Only cards that
 * went face up on the pile are named; a card drawn stays unnamed to everyone.
 */
export type LcLog =
  | { i: number; k: "deal"; n: number }
  | { i: number; k: "play"; p: string; c: number; col?: LcColor }
  | { i: number; k: "draw"; p: string }
  | { i: number; k: "keep"; p: string }
  | { i: number; k: "pass"; p: string }
  | { i: number; k: "take"; p: string; n: number }
  | { i: number; k: "skip"; p: string }
  | { i: number; k: "rev"; d: 1 | -1 }
  | { i: number; k: "call"; p: string }
  | { i: number; k: "catch"; p: string; by: string }
  | { i: number; k: "auto"; p: string }
  | { i: number; k: "win"; p: string }
  | { i: number; k: "shuffle" };

/**
 * 最后一张 · Last Card (rules: shared/engine/games/lastcard.ts, cards: shared/lastcard/cards.ts). A
 * hand is secret: `hand`, `legal` and `drawn` are this phone's own and empty for everyone else, the
 * big screen included; the table sees only how many cards each player holds.
 */
export type LastCardView = {
  id: "lastcard";
  /** setup: the host picks the house rules and deals; play; round: someone went out; end: the match is won */
  phase: "setup" | "play" | "round" | "end";
  /** stacking: a +2 answers a +2 and a +4 a +4, and whoever can't takes the lot */
  stack: boolean;
  /** rounds to win the match; 0 is no target (just play rounds) */
  target: number;
  /** this round's number (0 before the first deal) */
  round: number;
  /** who is in this round, in turn order (in setup: who the deal would take, 10 at most) */
  order: string[];
  /** cards each player holds */
  counts: Record<string, number>;
  /** this phone's own cards, sorted; empty for anyone not in the round */
  hand: number[];
  /** which of `hand` may be played now (only on this phone's turn) */
  legal: number[];
  /** the card this phone just drew and may still play (only to its owner, on its turn) */
  drawn: number | null;
  /** the face-up card on the pile, and the colour in force (a wild's is the one picked) */
  top: number | null;
  color: LcColor | null;
  /** whose turn it is, during play */
  turn: string | null;
  /** the way play goes round `order`: 1 forward, -1 back */
  dir: 1 | -1;
  /** cards left in the draw pile, and how many are on the discard pile */
  pile: number;
  under: number;
  /** stacking: the cards the player on turn takes unless they answer with another of `pendingKind` */
  pending: number;
  pendingKind: LcPending;
  /** called last card: safe at one card */
  called: string[];
  /** down to one card without calling: anyone else can catch them until the next player moves */
  open: string | null;
  /** counts the turns: a phone's move names the turn it was made on, so a late or doubled tap lands nowhere */
  tn: number;
  log: LcLog[];
  /** rounds won, by player */
  wins: Record<string, number>;
  /** who went out this round; who won the match */
  winner: string | null;
  champ: string | null;
  /** at a round's end: who was left holding the most cards (they drink) */
  most: string[];
};

/**
 * 到此一游 runs on its own server at changle.ca/trip. The table only knows the room there: the host's
 * phone opens it, and every phone and the big screen follow (no secrets, so the big screen sees it too).
 */
export type TripView = {
  id: "trip";
  /** the room's 4-digit number at changle.ca/trip, once the host has opened one */
  code: string | null;
  at: number;
};

/**
 * 藏在人群里 · Hide in the Crowd runs on its own server at changle.ca/hide, like 到此一游: the table
 * only knows the room there. The host's phone opens it, and every phone and the big screen follow.
 */
export type HideView = {
  id: "hide";
  /** the room's 4-digit number at changle.ca/hide, once the host's phone has opened one */
  code: string | null;
  at: number;
};

/**
 * 一起跳 · Dance Along runs on its own server at changle.ca/party, the same way: the table only knows
 * the room there. The host's phone opens it, every phone follows as a dancer, and the big screen (or
 * a phone that only watches) opens its stage.
 */
export type DanceView = {
  id: "dance";
  /** the room's 4-character code at changle.ca/party, once the host's phone has opened one */
  code: string | null;
  at: number;
};

/**
 * 抓紧了 · Hang On runs on its own server at changle.ca/hang-on, the same way. `phone`: the room was
 * opened as a phones-only game (no big screen at the table then): the host's phone is its stage and
 * plays too, and a big screen that turns up later only says so.
 */
export type HangOnView = {
  id: "hangon";
  /** the room's 4-character code at changle.ca/hang-on, once the host's phone has opened one */
  code: string | null;
  phone: boolean;
  at: number;
};

/**
 * 戏精大赏: a few players act a scene, one of them secretly the culprit; the rest guess who and
 * rate the acting. An actor's own card (`me`) reaches only that actor until the reveal.
 */
export type DramaCard = { secret: T; culprit: boolean; task: T };
/** Whose everyday a scene is set in: Chinese, Canadian, South Asian, Filipino, Korean, Japanese, Iranian, European. */
export type DramaGroupKey = "cn" | "ca" | "sa" | "ph" | "kr" | "jp" | "ir" | "eu";
/** 朗读: the way a piece is read (through tears, with a straight face, a breakup, a royal memorial...). */
export type DramaReadKind = "cry" | "deadpan" | "breakup" | "court" | "anchor" | "rant" | "melodrama" | "sell" | "sorry" | "voice" | "deep";
/** 朗读: where the pieces come from: the Chinese internet, the English internet, or things everyone knows. */
export type DramaReadSet = "zh" | "en" | "both";

/**
 * 戏精大赏 · 不 NG 挑战 (Dec 24): two to four teams watch the same famous moment and do it over again, word for word and
 * face for face. The others can stop them (NG, from more than half of them), and it's from the top, the clock still
 * going. The quickest team wins. The rules are engine/games/dramaNg.ts.
 */
export type DramaNg = {
  /** who is in each team (the first is red, then blue, green, yellow), and the most teams there are people for */
  teams: string[][];
  most: number;
  /** the act on now */
  act: {
    /** the parts on this time, and who has them in each team (null: nobody); the rest of a team help from the side */
    parts: { role: T; play: T; first: T }[];
    casts: (string | null)[][];
    /** which team goes when, and whose go it is (a place in `order`) */
    order: number[];
    turn: number;
    /** the teams that have rehearsed enough */
    ready: number[];
    /** 就演到这里: how much of the original they do, from the scene's start, seconds (null: nobody has said) */
    to: number | null;
    /**
     * `wait`: the team is getting into place; `count`: three, two, one; `run`: the clock is going; `ng`: stopped, and back
     * to the top (the clock still going); `check`: they say that's it, does anyone object; `out`: their time is on the board
     */
    stage: "wait" | "count" | "run" | "ng" | "check" | "out";
    /** since when, and when the team's clock started (0: it hasn't) */
    at: number;
    from: number;
    /** when they said that was it (0: they haven't) */
    done: number;
    /** 第几条; how many NGs they have had, and why the last one (a place in `NG_WHYS`; null: nobody has said) */
    take: number;
    ngs: number;
    why: number | null;
    /** who may stop them, who has called it in the last few seconds and when, and how many it takes */
    judges: string[];
    calls: { pid: string; at: number }[];
    need: number;
    /** at the check: who has said it's fine */
    oks: string[];
    /** how each team did, as they finish */
    rows: DramaNgRow[];
  } | null;
};
/** A team's go: how long it took, in how many takes, and what each NG was for. `out`: they never got to the end. */
export type DramaNgRow = { team: number; ms: number; takes: number; out?: boolean; whys: (number | null)[] };
/** The board, quickest first; who was in each team; which team won (null: nobody finished); how much of the original it was. */
export type DramaNgEnd = { rows: DramaNgRow[]; teams: string[][]; win: number | null; to?: number | null };

export type DramaView = {
  id: "drama";
  phase: "setup" | "brief" | "act" | "vote" | "reveal" | "end";
  /** a scene with a hidden culprit, a quick acting duel, a famous film or TV moment, or one person reading a piece aloud */
  mode: "show" | "pk" | "classic" | "read";
  level: "all" | "spicy";
  /** the table's level: 新手 (lines to read), 进阶 (hints, your own words), 高手 (a role and a secret) */
  diff: "starter" | "easy" | "hard";
  /** what the losers do: drink, exercise, or a forfeit */
  pen: "drink" | "move" | "prank";
  /** 旁白: a voice from the wings reads the premise, the twist, the calls and the awards */
  voice?: boolean;
  /** 名场面: each step is read out as the act gets to it */
  steps?: boolean;
  /** 现场声: the story's own place, effects and music (absent from an older server: on) */
  scape?: boolean;
  /**
   * 看原片: a famous scene's original is on, on the big screen. `n`: which of `classic.clips`; `from`, `at`: how far into
   * the scene it was (seconds, from where the clip has it start), and since when it has been going from there; `say`: it
   * wants a tap on the screen first, or it won't play
   */
  film?: { n: number; paused: boolean; vol: number; from: number; at: number; say: "tap" | "bad" | null; /** times it has been moved ten seconds on or back: the player goes to where it is now */ hops?: number; /** 不 NG 挑战: where the scene ends, seconds */ to?: number | null } | null;
  /** 名场面: played for stars, or as 不 NG 挑战 (absent from an older server, which has no such thing) */
  way?: "stars" | "ng";
  /** 不 NG 挑战, while that's the way 名场面 is played */
  ng?: DramaNg | null;
  /** when the act on now was dealt */
  dealtAt?: number;
  round: number;
  total: number;
  /**
   * `group`: whose everyday it's set in (none: anyone's). One written at the table by the AI: `art`, the
   * built-in scene whose picture it borrows, and before and during the act its `lines`: the four steps,
   * and for each of the cast, in order, what they say (`culprit`: on the culprit's own phone only).
   */
  scene: {
    id: string;
    kind: string;
    title: T;
    setup: T;
    ask: T;
    culprit: T;
    group?: DramaGroupKey;
    art?: string;
    lines?: { beats: T[]; roles: { trait: T; steps: { say: T; ask: T; to?: number }[] }[]; culprit: T[] };
  } | null;
  /**
   * who plays whom, in order (a famous scene: `brief` is how to play the part, `first` its opening
   * line); `dress`, what the role wears when its name doesn't say (`data/dramaSets.ts`)
   */
  cast: { pid: string; role: T; brief: T; first?: T; dress?: string }[];
  pk: { line: T; styles: Record<string, T> } | null;
  /** this phone's own card while acting */
  me: DramaCard | null;
  ready: string[];
  endsAt: number;
  /** the scene's length, for the timer */
  actMs: number;
  twistAt: number;
  /** the twist, once it has landed */
  twist: T | null;
  /**
   * 跟读, while the act plays (`shared/dramaCue.ts`): it is on cue `i` of `n` (at `n`, the last has
   * been read and the stage is free), since `at` on the table's clock; what a cue is depends on `kind`.
   */
  /**
   * `hold`: how long the twist has the stage when the narrator says it, ms (a built-in scene's, as recorded);
   * `turned`: when the act got to its third step, where the music turns
   */
  cue?: { kind: "line" | "read" | "turn" | "beat"; n: number; i: number; at: number; twist: number | null; hold?: number; turned?: number } | null;
  voted: string[];
  myVote: { guess: string | null; stars: Record<string, number> } | null;
  result: {
    culprit: string | null;
    caught: boolean;
    counts: Record<string, number>;
    /** average stars, one decimal */
    stars: Record<string, number>;
    cards: Record<string, DramaCard>;
    best: string[];
    losers: string[];
    right: string[];
    /** the penalty drawn for the round (exercise or forfeit); null when it's a drink */
    penalty: T | null;
    /** points each player got this round */
    gained: Record<string, number>;
    /** a monologue: which of `options` was the actor's real secret */
    answer?: number | null;
    /** no votes to count (nobody voted, or nobody at the table could): the truth only, no points */
    quiet?: boolean;
    /** quiet because an actor left the table mid-act */
    left?: boolean;
    /** 当场识破: right guesses locked in during the act (one more point each), earliest first; `at`: ms into the act */
    early?: { pid: string; at: number }[];
    /** the culprit got away, and an innocent had most of the votes (two or more) */
    framed?: { pid: string; votes: number };
    /** roses and tomatoes by the end of the act, before the bows add theirs */
    thrown?: Record<string, [number, number]>;
    /** 客厅日报: which one this is, counted from a number of the night's own (it says which jokes are in it) */
    paper?: number;
    /** 不 NG 挑战: how it ended */
    ng?: DramaNgEnd;
  } | null;
  /**
   * 台下喊一嗓子, this act (everyone sees who called what): `again`, whoever just spoke says it again
   * another way; `mood`, the actor `to` plays on in `MOODS[mood]` (data/drama.ts).
   */
  calls?: { by: string; kind: "again" | "mood"; to: string | null; mood: number; at: number }[];
  /** 当场识破: how many watching have locked in their guess (never whom), and this phone's own */
  locked?: number;
  myLock?: string | null;
  /**
   * 台下送花、扔番茄: the roses and tomatoes each actor has caught, this act and the whole night:
   * [roses, tomatoes]. A throw itself flies as the room's `toss` event, with the act's count then.
   */
  cheer?: Record<string, [number, number]>;
  night?: Record<string, [number, number]>;
  /**
   * 飘弹幕: the act's latest lines from the house, numbered (`n`) so a screen flies each once: a
   * ready one (`p`, `SAYS` in data/drama.ts) or a few words of the sender's own (`t`).
   */
  says?: { n: number; by: string; at: number; p?: number; t?: string }[];
  /**
   * 谢幕: the night's acts, at the curtain call only, for the awards and the credits: what was
   * played and who played whom; the culprit, whether they were caught and how many they fooled;
   * the best actor and the stars; who guessed right, and who called it early; the roses and
   * tomatoes; who wrote it (`by`, someone at the table; `credit`, a name from the public library).
   * `quiet`: nobody could vote, so nothing was counted.
   */
  acts?: {
    mode: "show" | "pk" | "classic" | "read";
    title: T;
    cast: { pid: string; role: T; dress?: string }[];
    /** a palace scene: whoever has no costume of their own wore the palace's */
    palace?: boolean;
    culprit: string | null;
    caught: boolean;
    fooled: number;
    best: string[];
    stars: Record<string, number>;
    right: string[];
    early: string[];
    cheer: Record<string, [number, number]>;
    by: string | null;
    credit: string | null;
    quiet?: boolean;
    /**
     * for its front page, all over again (party/drama/frontPage.ts, bigPage.ts): what the culprit was called, an
     * innocent with most of the votes, how everyone voted, what was thrown before the bows, which paper it was;
     * the premise, the twist once it had landed, the film; and the set
     */
    label?: T;
    framed?: { pid: string; votes: number };
    counts?: Record<string, number>;
    thrown?: Record<string, [number, number]>;
    paper?: number;
    setup?: T;
    twist?: T;
    show?: T;
    set?: { scene?: string; kind?: string; group?: string };
    /** 不 NG 挑战 (`cast` is everybody who was on, the winners first) */
    ng?: DramaNgEnd;
  }[];
  scores: Record<string, number>;
  /** best-actor awards so far */
  awards: Record<string, number>;
  /**
   * who wrote the scene on now: someone at the table (`pid`), a name from the public library, or the
   * AI (`name` "AI"), from the ideas of `ideas`
   */
  credit: { pid: string | null; name: string; ideas?: string[] } | null;
  /** scenes written at this table: titles only until they are played */
  mine: { id: string; title: T; by: string | null; played: boolean }[];
  /** how many public-library scenes this table has drawn */
  lib: number;
  /**
   * 现编一出, when it's what's on: the ideas thrown in so far, and while the AI is writing, since when
   * and what it has (the title, then the roles as they're named, then how many lines `of` how many)
   */
  own?: {
    ideas: { n: number; by: string; text: string }[];
    writing: { at: number; title: T | null; roles: { name: T; dress: string }[]; lines: number; of: number } | null;
    /** what this phone has said it reads (null: nothing yet), and the one language they all do (null: not all the same) */
    tongue?: "zh" | "en" | null;
    only?: "zh" | "en" | null;
  } | null;
  /** who wants to act in the next scene, and who only wants to watch (no entry: either) */
  want?: Record<string, "act" | "watch">;
  /** the next scene's cast: `lo` to `hi` actors (one number once anyone volunteers); `ok` false when nobody can go on */
  next?: { lo: number; hi: number; ok: boolean; auto: boolean };
  /** nobody is watching: the actors vote on each other */
  peer?: boolean;
  /**
   * Nobody at the table can vote (one person, on stage): the room guesses out loud and the host
   * reveals the answer; no points.
   */
  crowd?: boolean;
  /** when this act's penalty stamp lands (0: none on its way): the host's next button waits for it */
  stampAt?: number;
  /** 谢幕: when the awards open (`endsAt` is when the curtain came down) */
  galaAt?: number;
  /** a monologue: three secrets, one of them the actor's, for the audience to choose from */
  options?: T[] | null;
  /** 名场面: the set the host picked (Chinese film and TV, or English) */
  cset?: "zh" | "en";
  /** whose stories come first: the groups the host picked (none: everyone's only) */
  groups?: DramaGroupKey[];
  /** the famous scene on now; `see` is what to search for to watch the original */
  classic?: { id: string; set: "zh" | "en"; show: T; year: number; title: T; setup: T; beats: T[]; see: string; clips?: Clip[] } | null;
  /** 朗读: the set the host picked, and the kinds of piece on (none: every kind) */
  rset?: DramaReadSet;
  rkinds?: DramaReadKind[];
  /**
   * The piece being read: everyone sees its kind, title and how to read it; its lines reach the
   * reader first, and everyone once the reading starts (empty until then). `art`: the picture it's set in.
   */
  read?: { id: string; set: DramaReadSet; kind: DramaReadKind; art?: string; title: T; how: T; lines: T[] } | null;
};

/** 打碟 · DJ Booth (the shapes behind it: src/shared/dj/types.ts). */
export type DjView = {
  id: "dj";
  phase: DjPhase;
  /** server time the music started (0 before); the phase's start; when it moves on by itself (0: it doesn't) */
  liveAt: number;
  phaseAt: number;
  nextAt: number;
  /** the set ends itself here (0 before the music starts) */
  capAt: number;
  /** what the speaker plays */
  mix: Mix;
  /** 0 to 1: how hard the music should hit now */
  energy: number;
  source: Source;
  /** the latest 🔥 presses (who and when, server time), oldest first */
  fires: { pid: string; at: number }[];
  /** 🔥 per player, all night */
  total: Record<string, number>;
  /** the latest ❄️ presses (who and when, server time), oldest first */
  colds: { pid: string; at: number }[];
  /** everyone's style knobs, -1 (less) to 1 (more); a style at 0 is left out */
  knobs: Record<string, Partial<Record<StyleId, number>>>;
  /** the latest drop requests (who and when, server time), oldest first */
  drops: { pid: string; at: number }[];
  /** songs asked for, oldest first; see DjTrack */
  queue: DjTrack[];
  /**
   * This table may try Lyria RealTime: one of the site owner's accounts has a seat at it (the
   * private test, CONTRACTS.md "Lyria"). The rooms server checks again before it opens a stream.
   */
  lab: boolean;
  /** which set this is (a new one after the host says "again") */
  set: number;
  /** the beginner deck: the two decks, the fader, the pads, the build-up and the drop */
  deck: DeckView;
  /** the host's own songs on the speaker's computer: how many, a count of their changes (the list
   *  itself: GET /room/CODE/data), and the two on the decks by name (a night of them) */
  crateN: number;
  crateV: number;
  /** the host wants the night on their songs (they play once the big screen has some) */
  mine: boolean;
  onDecks: { a: CrateSong | null; b: CrateSong | null };
  /** 报幕: the big screen says who a song asked for is from (the host's switch) */
  voice: boolean;
  /** the 歌单 plays in a random order (the host's switch), else first come, first played */
  shuffle: boolean;
  /** 点歌模式 (the host's switch): no build-up or DROP, the songs asked for one after another */
  juke: boolean;
  /** the song's video over the whole TV (anyone's switch), else in its corner */
  full: boolean;
  /** the speaker's reports added up this night (the recap, 今晚回顾: how the sound held up) */
  speaker: { stalls: number; resets: number; seconds: number };
  /** 弹幕: the latest lines (the big screen flies the new ones) and the host's switch (none from a rooms server before Nov 13) */
  danmu?: DanmuLine[];
  danmuOn?: boolean;
  /** the dancer on the big screen (the host's switch; none from a rooms server before Nov 19: on) */
  dancer?: boolean;
  /** when somebody last called her over (the room's clock), and how many times she's been asked to change (none from a rooms server before Jan 1) */
  closer?: number;
  /** whether she can, on the big screen that's playing: no phone offers it where she can't */
  walks?: boolean;
  wear?: number;
  /** 歌单空了自动续歌 (the host's switch; none from a rooms server before Dec 2: on) */
  autoNext?: boolean;
  /** (told to a big screen) the night's music comes out of another one, there now: this one doesn't start by itself (Dec 25) */
  other?: boolean;
  /** 全场沸腾: when the table last filled the meter, and how many times tonight (shared/dj/boil.ts;
   *  none from a rooms server before Dec 21) */
  boil?: { at: number; n: number };
  /** 跨年 (shared/dj/midnight.ts, Dec 21): the songs wanted as the new year's first, the last midnight
   *  counted down to here, and whether the host has it on (left out by a server a moment behind) */
  first?: { list: FirstSong[]; done: string | null; on: boolean; /** what the table's clock is ahead of UTC, in minutes, once a phone has said */ off?: number };
  /** DJ 配歌 (shared/dj/plan.ts, Dec 21): what's left of the DJ's list for tonight, its name and who had it picked */
  plan?: Plan | null;
  /** 禁词接歌 (shared/dj/relay.ts, Dec 24): the game going on, each team's own forbidden word left out for it (none from a server a moment behind) */
  relay?: RelayView | null;
};

/** The beginner deck as every phone and screen sees it (CONTRACTS.md, "The beginner deck"). */
export type DeckView = Omit<DeckState, "pending" | "padAt" | "voteAt" | "reqAt" | "mixAt" | "gridFrom" | "speakerAt" | "goneAt" | "decksAt" | "srcAt" | "crateAt" | "ctlAt" | "reqs" | "up" | "now" | "heard"> & {
  reqs: ReqView[];
  up: ReqView | null;
  now: ReqView | null;
  heard: ReqView[];
};

/** A song asked for by name, as a phone or screen reads it: a name the player typed (not picked from
 *  the song list) is null to everyone but them and the host. */
export type ReqView = Omit<SongReq, "text"> & { text: string | null };

/**
 * A song in the booth's queue as one phone or screen sees it. What a player wrote (`ask`) is null
 * for everyone but them and the host until it has passed the text check, and only they and the
 * host see a refused one at all: nothing a player types reaches the big screen unchecked.
 */
export type DjTrack = Omit<Track, "ask"> & { ask: string | null };

export type GameView =
  | DjView
  | DramaView
  | TripView
  | HideView
  | DanceView
  | HangOnView
  | RogueView
  | TruthView
  | UndercoverView
  | PassphraseView
  | SpillView
  | StrikeView
  | CrackView
  | TopoffView
  | SaynextView
  | ShotView
  | DrawView
  | KingView
  | PromptsView
  | DiceView
  | WheelView
  | SuperView
  | PunchView
  | PostitView
  | FreezeView
  | LimboView
  | TuneView
  | EuchreView
  | LastCardView
  | StraightFaceView;

export type RoomView = {
  code: string;
  you: string;
  host: string;
  seats: SeatView[];
  penalty: string;
  /** ...in both languages, when the host typed it and their phone has had it put into the other (a screen shows its own: online/RoomContext.tsx) */
  penaltyBoth?: T;
  front: number;
  game: GameView | null;
  /** which game is on, even when this view leaves its details out (a big screen) */
  playing: GameId | null;
  /**
   * Everyone is where they really sit (they have counted off, 报数, or the host has put them there): `seats` (without
   * those just watching) goes round the real table, clockwise as seen from above, so the next one is on each player's
   * left. Gone as soon as someone new sits down, until they have said where (`late`) or the host has put them in their
   * place too. Somebody whose phone is away says so when it is back.
   */
  placed?: boolean;
  /** 报数 is on: who has said so, in order, each on the right of the one before (the first is number one) */
  line?: string[];
  /** who has sat down since, and may say now whom they sit beside (Action "beside"): their own phone asks them */
  late?: string[];
  /** big screens (a TV or computer) showing this table right now */
  screens: number;
  /** there is a big screen (or a phone that is one), and nothing can be heard from any: the phones are silent all the same (online/oneSound.ts), and the host's says to go and tap it */
  mute?: boolean;
  /** what the host has turned off for everybody. `hush`: both of them, for a page from before 2027-01-02 */
  off?: Off;
  hush?: boolean;
  /** to this phone alone: it is signed in to one of the site owner's accounts, so the table is its own whenever it likes (Action "takeHost") */
  boss?: true;
  /** to every other phone at the table: whom no host has a say over, and no vote sends off: the site owner */
  above?: string[];
  /** 投票请离桌 (shared/vote.ts): should somebody leave the table? `ballot`: what this phone has said in it. `spared`: whom nobody can ask about again yet, and until when */
  vote?: VoteView;
  ballot?: boolean;
  spared?: Record<string, number>;
  /** 零点节目, on New Year's Eve (shared/eve.ts) */
  eve?: EveView;
  /** the evening so far; in the lobby only, and only once a game has been finished */
  night?: NightView;
  v: number;
};

/** One person's evening at this table (they may have left since). */
export type NightPerson = { id: string; name: string; c: number; h?: Hat; games: number; won: number; pens: number; reacts: number; pokes: number };
export type NightView = {
  /** every game finished here, oldest first, and how long it lasted */
  games: { g: GameId; ms: number }[];
  /** the last one: who took how many penalties in it, and who won it (when it has a winner) */
  last: { g: GameId; pens: Record<string, number>; won: string[] } | null;
  people: NightPerson[];
};

/* ---------- messages ---------- */

export type GameAction = { x: string; [k: string]: unknown };

export type Action =
  | { a: "spin"; scope: SpinScope; index: number; delta: number; duration: number }
  | { a: "start"; game: GameId }
  | { a: "end" }
  | { a: "kick"; pid: string }
  /** 投票请离桌: ask the table whether somebody should leave it; and what this phone says to vote number `n` */
  | { a: "vote"; pid: string }
  | { a: "ballot"; n: number; yes: boolean }
  /** just watch (or play again): yourself, or the host for anyone */
  | { a: "watch"; pid?: string; on: boolean }
  /** `hold`: the seat is kept for half a minute, in case it was a slip */
  | { a: "leave"; hold?: boolean }
  | { a: "makeHost"; pid: string }
  /** the site owner, at a table somebody else has: it is his from now on (RoomView.boss) */
  | { a: "takeHost" }
  /** the host: 禁言, or not any more (SeatView.quiet) */
  | { a: "quiet"; pid: string; on: boolean }
  /** the host: this is how the players really sit, clockwise as seen from above (every one of them; RoomView.placed) */
  | { a: "sit"; order: string[] }
  /** 报数: the host has the table count off, from themselves to the right (`on: false`: never mind) */
  | { a: "line"; on?: boolean }
  /** "here!": on the right of `after`, who was the last to say so; the host may say it for somebody else (`who`) */
  | { a: "here"; after: string; who?: string }
  /** whoever said so last didn't mean to (themselves, or the host) */
  | { a: "oops" }
  /** the host: that will do; whoever hasn't is asked later */
  | { a: "seated" }
  /** somebody who came after that (RoomView.late): who is on their left; nobody named: they can't say */
  | { a: "beside"; of?: string }
  | { a: "rename"; name: string }
  | { a: "react"; r: Reaction }
  /** 弹幕: `t` their own words, `r` a ready line, `v` one with a voice; `s` how it comes across the screen */
  | { a: "loud"; s?: Style; t?: string; r?: [string, number]; v?: string }
  /** one of 打碟's sounds, by its place in SFX (shared/dj/sfx.ts), at any table: RoomEvent "fx" "sfx", [i, when] */
  | { a: "sound"; i: number }
  /** the mood their 团子 is in (null: as it was) */
  | { a: "feel"; f: Feel | null }
  /** the host: no 弹幕, or no sounds, from anybody for now (RoomView.off). Without `what`, both: a page from before 2027-01-02 */
  | { a: "hush"; on: boolean; what?: keyof Off }
  /** 放烟花, for somebody at the table (`pid`) or for all of it: between games only */
  | { a: "fire"; say: FireSay; pid?: string }
  | { a: "spark"; x: number; y: number; w?: Throw }
  /** the host's phone, a few seconds before the year turns where they are (`key`: which midnight, `at`: when) */
  | { a: "eve"; key: string; at: number }
  /** 零点节目 (shared/eve.ts): this phone's wish for the year to come ("": none after all); `up`, the lantern let go */
  | { a: "lamp"; t?: string; up?: true }
  /**
   * the host's hand on it: tried out from the countdown on (`test`), on to the next step, to that one, no more of it; `rest`: the wishes still on their phones go up now. `n`: the
   * step it is said of (EveShow.n: said twice, once). `song`: which version of the song. `at`, with `film`: the midnight where this
   * phone is (with less than the film left till then, it joins it: it ends on time)
   */
  | { a: "show"; go?: "test" | "next" | "stop" | "rest" | EveStep; n?: number; song?: EveSong; at?: number }
  /** a big screen, of 零点节目: what it has ready (null: nothing any more), and that step `done` is over on it */
  | { a: "tv"; has?: EveHas | null; done?: number; /** the wishes that haven't gone up by themselves go now */ rest?: true; /** midnight is this near, and nobody's phone has said so */ key?: string; at?: number; /** its film, this long (s), begins now, to end at `at` */ roll?: number }
  /** how this phone's 团子 looks: a colour nobody else has, what it wears (null: nothing) */
  | { a: "look"; c?: number; h?: Hat | null }
  /** the game this player would like next (null: never mind) */
  | { a: "want"; game: GameId | null }
  /** 拍一拍: tap someone on the head */
  | { a: "poke"; pid: string }
  /** 叫人 is open on this phone (or closed again): the big screens hold the table's code up for whoever is coming (RoomEvent "call") */
  | { a: "call"; on: boolean }
  /** the host turning the lazy Susan, a few times a second while it moves (RoomEvent "turn") */
  | { a: "turn"; g: GameId; f: number; v: number }
  | { a: "drank"; pen: string }
  /** a drinker calls their buddy, who drinks too; in 流氓十三张 the buddy is 小姐, and this is what she says as she comes (RoomEvent "lady") */
  | { a: "buddy"; pen: string; line?: string }
  /** 流氓十三张: she says something, asked by whoever is her, or by those she drinks with once they have called her */
  | { a: "lady"; pen: string; line: string }
  | { a: "penalty"; text: string; both?: T }
  | { a: "g"; g: GameAction };

/** Drawing ops; coordinates are 0..1 of the plate, width is a fraction of the plate size. */
export type StrokeOp =
  | { o: "b"; id: string; c: string; w: number; p: number[] }
  | { o: "p"; id: string; p: number[] }
  | { o: "e"; id: string }
  | { o: "u" }
  | { o: "c" };
export type Stroke = { id: string; c: string; w: number; p: number[] };

export type ClientMsg =
  /**
   * `key`: what shows this phone is the one that sat down as `pid` (which everyone at the table knows); the server keeps its fingerprint.
   * `many`: this page takes several messages at once, a list of them in one (a page from before 2026-12-31 gets each by itself).
   */
  | { t: "hello"; pid: string; name: string; create?: boolean; auth?: string; screen?: boolean; game?: string; look?: { c?: number; h?: string }; key?: string; many?: boolean }
  | { t: "act"; a: Action }
  | { t: "stroke"; op: StrokeOp }
  /** from a big screen: nothing can be heard from it (nobody has tapped it yet, or its sound is off), or now it can */
  | { t: "mute"; on: boolean }
  | { t: "ping"; c: number };

export type ErrorCode = "no-room" | "exists" | "full" | "kicked" | "bad" | "busy" | "paused" | "banned";

export type ServerMsg =
  | { t: "room"; room: RoomView; now: number }
  | { t: "event"; e: RoomEvent; now: number }
  | { t: "stroke"; op: StrokeOp }
  | { t: "strokes"; list: Stroke[] }
  | { t: "pong"; c: number; s: number }
  /** `voted`, with "kicked": it was the table's vote */
  | { t: "error"; code: ErrorCode; voted?: true }
  /** this phone is a seat that dropped (its name or account): say hello again as that seat (RoomEngine.claim) */
  | { t: "adopt"; pid: string }
  /** to a big screen nobody is sitting at: someone at another table scanned it, so it shows that table from now on */
  | { t: "show"; code: string };

/** A phone asking whether the line is still up, and the answer: Cloudflare answers for the table without waking it (worker/index.ts), so this is asked every few seconds. */
export const LINE_ASK = "?";
export const LINE_OK = "!";

/** 你画我猜's inks, in the order the plate shows them: white, then the rainbow (red, orange, yellow, green, blue, violet). */
export const INK_COLORS = ["#f5f4fd", "#ff4453", "#ff8c42", "#f5df3b", "#4be38f", "#31b9ff", "#b072ff"];
/** The red and the pink of a page opened before 2026-12-22: still good ink. */
export const INK_BEFORE = ["#ff4d6d", "#ff5fa2"];
/** The eraser's "ink": a stroke drawn with it takes ink off the board instead of putting it on. */
export const INK_ERASER = "erase";
