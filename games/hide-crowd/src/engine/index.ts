// 藏在人群里 · Hide in the Crowd: the rules of one round, the same code on the server (the room's
// Durable Object), in the tests and in the browser (prediction for your own character). Pure: no
// clocks, no randomness except the round's seed, so the same inputs always give the same crowd.
//
// The arena is 100 by 58 units. 18 passers-by wander it the way people do (each its own pace, stops
// to look around or at someone, tags along behind someone, now and then breaks into a run); 2 to 8
// players hide among them. Every place has a moment the whole crowd reacts to (the ferry horn, the
// busker, the opera gong): the passers-by stop and look, or dance on the spot, and a player who
// doesn't stands out. Anyone knocked down draws the looks of the people near them for a second or
// two. A punch that lands on a rival scores; one that lands on a passer-by knocks the passer-by down
// and stuns you. A tagged player slips back into the crowd: once they get up, they swap bodies with a
// passer-by far away, so nobody can keep hitting the same one. At the night market there is a second
// way to score (like the side quests in some places of the Steam game this one was modelled on, where
// collecting things scores): taste the four snack stalls along the back, lingering a moment at each,
// for 2 points. Passers-by browse the stalls too, but only a player's bite makes a stall light up for
// everyone. Twice a round a player can distract everyone (as in the Steam game): a passer-by across the
// crowd throws a punch at nothing, and every eye goes there. By the seawall a cyclist now and then rings
// their bell and rides straight through the crowd: the passers-by step out of its way, and anyone still
// in its path goes down for all to see. In the transit hall the lights go out now and then: the
// passers-by stop and look at their phones in the dark; at the theatre a follow spot sweeps the
// floor, and whoever it lands on freezes in its light. First to 5 points, or the most after 3 minutes
// (Steve, 2026-11-13: 75 s and 3 points made each place feel too short). The other ways to play the same
// crowd (烫手团子, 抢皇冠, 木头人) are in modes.ts.
import { NOT_YET, comeRound, fieldFor, goRound, marchStep, modeAfter, modeAway, modePunch, modeRanking, modeSpeed, modeStart, modeTick, modeTimeUp, proof, topOf, MODE_MS, STATUES_TOP, type CrownState, type HotState, type Mode, type StatuesState } from "./modes";

export * from "./modes";

export const ARENA = { width: 100, height: 58, marginX: 5, marginY: 6 } as const;
export const MATCH_MS = 180_000;
export const SCORE_TO_WIN = 5;
export const NPC_COUNT = 18;
/** A round's tricksters (捣蛋鬼) take passers-by's places, leaving at least this many passers-by. */
export const MIN_CROWD_LEFT = 11;
export const MIN_PLAYERS = 2;
/**
 * A room's most: everyone at a changle.ca table. (Steve's Christmas party was fifteen at one table, 2026-12-25; the
 * game took eight, and nobody picked it. Twenty since 2026-12-31.)
 */
export const MAX_PLAYERS = 20;
/**
 * How many hunt each other in a round, however many are here: with more of them in the crowd, a punch at whoever
 * stands nearest finds a player every other time, and looking first is no use (DESIGN.md has the measuring). Everyone
 * else is in the crowd too, as a trickster (捣蛋鬼), and they take turns (room.ts). 木头人, a race, takes them all
 * (modes.ts fieldFor).
 */
export const FIELD = 8;
/** the most bodies on the floor… */
export const FLOOR_FULL = 26;
/** …or, with more than fifteen people in the round, them and the passers-by there always are */
export const floorFor = (people: number): number => Math.max(FLOOR_FULL, people + MIN_CROWD_LEFT);
export const PLAYER_SPEED = 13;
export const NPC_SPEED = 7.4;
export const SIMULATION_STEP_MS = 50;
/**
 * A stick the room hasn't heard from for this long is let go: the body brakes (room.ts). A held stick
 * is resent every 150 ms, so only a line that dropped gets here; the phone that draws its own body
 * ahead counts the same way (client predict.ts).
 */
export const INPUT_STALE_MS = SIMULATION_STEP_MS * 5;
/** how close two bodies stand (their heads are the widest part of them: 2026-12-21, it was 2.4) */
export const CHARACTER_COLLISION_DIAMETER = 3;
export const PLAYER_ACCELERATION = 46;
export const NPC_ACCELERATION = 32;
export const PLAYER_BRAKING = 60;
export const TURN_RATE = 10;
export const PUNCH_RANGE = 8.5;
export const PUNCH_ARC = Math.PI / 2.8;
export const PUNCH_WINDUP_MS = 160;
/** how long the fist stays out once it has landed (or hit nothing) */
export const PUNCH_OUT_MS = 220;
/**
 * A phone sees everything late by its line: the trip there and back, and the frames' wait (Room `net`). Its
 * punch gets that much of the wind-up back, so that it lands on that phone's screen 160 ms after the thumb,
 * near or far (Steve, 2026-12-22: "多人联机玩起来还是会有延迟": from a line of 40 ms it took 230). At least
 * this much of a wind-up is left for everyone to see.
 */
export const WINDUP_LEAST_MS = 40;
export const PUNCH_COOLDOWN_MS = 820;
// Roughly 15 swings in three minutes, spaced so the crowd never punches in bunches
// and one conspicuous passer-by can't keep picking on the same neighbour.
export const CROWD_PUNCH_EVERY_MS = 12_000;
export const CROWD_PUNCH_GAP_MS = 2_500;
export const CROWD_PUNCH_REST_MS = 20_000;
/**
 * A round opens with this long to get ready (Steve, 2026-12-21: the big upgrade): the camera comes down,
 * everyone finds which body is theirs (they can walk already), the count goes three, two, one. Nothing
 * else counts until then: no punches, no side quest, no clock.
 */
export const READY_MS = 4_200;
/** a round of the other ways to play, and every stage of 淘汰挑战赛, opens on a card that says what it is, this long, before that */
export const CARD_MS = 4_600;
export const STUN_MS = 1_150;
/**
 * The price of a wrong punch (Steve, 2026-12-24: "打错人后的迟钝时间要长一点，不然大家只会去一直乱打"). It used to be 0.62 s
 * of standing still, less than any punch takes to be ready again: hitting whoever stood nearest cost nothing, and
 * won four rounds in five against people who looked first (DESIGN.md has the measuring). Now whoever hits a
 * passer-by stands there dizzy, on their feet, where anyone can hit them; and their fist is sore: it's no use for
 * a while from the blow on, and for longer the more passers-by it has hit lately. One mistake costs a little,
 * hitting everybody costs a lot.
 */
export const DIZZY_MS = 2_000;
export const SORE_MS = 4_000;
export const SORE_MORE_MS = 2_000;
export const SORE_MOST_MS = 8_000;
export const SORE_LATELY_MS = 20_000;
/**
 * The more hunt each other, the more often a punch at just anybody finds one of them (one in seven with four, one in
 * three with eight), and at this price hitting everybody still won a room of eight more than twice as often as luck
 * would (2026-12-30). So with this many or more in a round a run of wrong ones adds up faster and is remembered
 * for longer: 4, 8, 12, 16 s.
 */
export const SORE_CROWDED = { from: 6, moreMs: 4_000, mostMs: 16_000, latelyMs: 40_000 } as const;
/** the lobby's warm-up is for fooling about: a short daze, and no sore fist */
export const DIZZY_WARM_MS = 620;
export const BLEND_MS = 1_450;
export const BLEND_COOLDOWN_MS = 6_000;
/** A tagged player's new body is at least this far from whoever tagged them (when the crowd allows). */
export const HIDE_AWAY_DISTANCE = 24;
/**
 * How long a tagged player's phone names whoever tagged them, over the body that threw the punch:
 * while they're down, and a moment after they slip away (Steve, 2026-11-25: you should know who got you).
 */
export const TAGGER_SHOWN_MS = 2_600;
/**
 * The announcer (Steve, 2026-12-04, the rules of Honor of Kings and League of Legends): a run of
 * two or more tags without being spotted between them is a streak worth ending; tagging someone on
 * one is a shutdown (终结). Their count of tags this round stands, and the calls that go by it.
 */
export const SHUTDOWN_FROM = 2;
/** How many places a whole match visits (the room's settings.match): the lobby's pick, then others. */
export const MATCH_PLACES = 3;

/**
 * The knockout (Steve, 2026-11-26: 8 players, 5 go through, then 3, then one wins): how many of a
 * stage's players go through to the next, about three in five; with three or fewer it's the final, and
 * one wins. 8 → 5 → 3 → 1, 6 → 4 → 2 → 1, 4 → 2 → 1.
 */
export function knockoutCut(players: number): number {
  return players <= 3 ? 1 : Math.round(players * 0.6);
}

/** The knockout's road from a room's players down to its champion (8 → [8, 5, 3, 1]). */
export function knockoutPath(players: number): number[] {
  const path = [Math.max(1, players)];
  while (path[path.length - 1] > 1) path.push(knockoutCut(path[path.length - 1]));
  return path;
}

/**
 * How many passers-by a round has: fewer when more play, so a room of eight isn't packed (the floor
 * stays the same size: Steve, 2026-11-26). 2 to 4 players: 18; 8: 14. A whole table of them (木头人): what the
 * floor has room for, 11 beside fifteen or more.
 */
export function crowdFor(players: number): number {
  return Math.min(Math.max(14, Math.min(NPC_COUNT, 22 - players)), floorFor(players) - players);
}
/**
 * The crowd thins in a round's last half minute, as the Steam original's robots run out of battery:
 * passers-by walk off past the sides one by one, about LEAVE_SHARE of them, the rest stay to the end.
 * Only in a round of at least twice that long (a test's short round never thins).
 */
export const THIN_MS = 30_000;
export const LEAVE_SHARE = 0.55;
/** How far past the arena's sides a passer-by walks before it's gone: past the edge of every screen, a 21:9 one
 * included, so nobody vanishes in sight (measured with the 3D view's framing, camera.ts). */
export const EXIT_PAST = 38;
/**
 * Overtime (Steve, 2026-12-02: "加时赛", rather than a coin flip): when a knockout stage's time runs out
 * with its cut between two players nothing tells apart (points, times spotted, when they last scored;
 * in the final, the top two), it plays on: every passer-by heads off within OVERTIME_CLEAR_MS, at a
 * hurry, and the stage ends the moment the tie breaks. OVERTIME_MS at the most; then the coin flips.
 */
export const OVERTIME_MS = 60_000;
export const OVERTIME_CLEAR_MS = 4_000;

/** When a passer-by sets off to leave (by its id and the round's seed), or null if it stays. */
export function leavesAt(game: Pick<MatchState, "seed" | "startedAt" | "endsAt" | "overtimeAt">, id: string): number | null {
  // (FNV over the seed and the id, then a full mix: ids differ by one digit, so the mix matters)
  let hash = Math.imul(game.seed ^ 0x811c9dc5, 0x01000193);
  for (let index = 0; index < id.length; index++) hash = Math.imul(hash ^ id.charCodeAt(index), 0x01000193);
  hash ^= hash >>> 16;
  hash = Math.imul(hash, 0x85ebca6b);
  hash ^= hash >>> 13;
  hash = Math.imul(hash, 0xc2b2ae35);
  hash = (hash ^ (hash >>> 16)) >>> 0;
  // overtime: everyone goes, the first at once, the last within OVERTIME_CLEAR_MS
  const rush = game.overtimeAt !== undefined ? game.overtimeAt + Math.floor(((hash >>> 4) % 1000) / 1000 * OVERTIME_CLEAR_MS) : null;
  const usual = thinLeave(game, id, hash);
  return usual === null ? rush : rush === null ? usual : Math.min(usual, rush);
}

/** The round's last half minute: when this passer-by sets off, if they're one of those who do. */
function thinLeave(game: Pick<MatchState, "seed" | "startedAt" | "endsAt">, id: string, hash: number): number | null {
  if (game.endsAt - game.startedAt < THIN_MS * 2) return null;
  // who leaves: a seeded stride over the passers-by's numbers (npc-07), so close to LEAVE_SHARE of
  // every twenty go, a different set each round, and a round never keeps or loses nearly everyone
  const number = Number(id.slice(id.lastIndexOf("-") + 1));
  if (!Number.isInteger(number) || (number * 7 + (game.seed >>> 0)) % 20 >= Math.round(LEAVE_SHARE * 20)) return null;
  // (spread over the half minute, the last of them well before the end so most are off by then)
  return game.endsAt - THIN_MS + Math.floor(((hash >>> 10) % 1000) / 1000 * (THIN_MS - 12_000));
}

/**
 * What the announcer calls out on a tag: every tag, with who made it and whom they got (Steve,
 * 2026-12-04: "击中了都要显示哪个玩家有了一杀", "也要显示谁杀了谁", the rules of Honor of Kings and
 * League of Legends). The round's first tag is first blood. After that a call is as big as the
 * tagger's tags this round, and named two ways:
 * - a clean run, every tag of theirs since the round began without being spotted between: a double
 *   (二连杀), a triple, a quadra, a penta (五连杀: in a match, five in a row is five points and wins it);
 * - spotted somewhere along the way, the count still stands ("杀了两个人被终结后还是可以有大杀特杀"):
 *   three tags in the round are a killing spree (大杀特杀), four a rampage (杀人如麻), five unstoppable
 *   (无人能挡), six godlike (横扫千军), seven and up legendary (天下无双); a knockout's stage runs its
 *   whole time, so a clean run past five is named from here too.
 * A first or second tag that is neither is a kill (一杀). A tag on someone with a run of SHUTDOWN_FROM
 * or more ends it: the event's `ended` says how long it was, and the announcer calls the shutdown (终结)
 * first.
 */
export type TagCall = "first" | "kill" | "double" | "triple" | "quadra" | "penta" | "spree" | "rampage" | "unstoppable" | "godlike" | "legendary";

/**
 * A player's tags this round: the run since they were last spotted, the best run they've had, and
 * every tag, spotted between or not (missing in a round saved before it was kept: the run stands in).
 */
export interface Run {
  streak: number;
  best: number;
  tags?: number;
}

const NO_RUN: Run = { streak: 0, best: 0, tags: 0 };
/** a clean run of two to five */
const RUN_CALLS: TagCall[] = ["double", "triple", "quadra", "penta"];
/** three, four, five, six, seven and more tags in a round */
const COUNT_CALLS: TagCall[] = ["spree", "rampage", "unstoppable", "godlike", "legendary"];

/** A run of this many in a row by name (二连杀 to 五连杀), or null (one, or more than five). */
export function runCall(streak: number): TagCall | null {
  return RUN_CALLS[streak - 2] ?? null;
}

/**
 * The call for a tag: first blood for the round's first; otherwise by the tagger's tags this round,
 * this one in them (`tags`), and whether they are all one run (`streak`, this tag in it).
 */
export function tagCall(streak: number, tags: number, first: boolean): TagCall {
  if (first) return "first";
  const clean = streak >= tags ? runCall(streak) : null;
  if (clean) return clean;
  if (tags >= 3) return COUNT_CALLS[Math.min(tags, COUNT_CALLS.length + 2) - 3];
  return "kill";
}
/**
 * Every place's side quest, four spots along the back, left to right (their middles): the night
 * market's snack stalls, the seawall's photo spots, the transit hall's train doors, the theatre's
 * lanterns. A player standing at each for a moment (BITE_MS) gets FEAST_POINTS for all four.
 */
export const STALLS: readonly number[] = [20, 40, 60, 80];
/** In front of a spot, how far either side of its middle, and how far into the floor from the back, it counts. */
export const STALL_REACH = { halfWidth: 4.5, depth: 6 } as const;
/** How long a player stands at a stall to taste it. */
export const BITE_MS = 1_200;
/** All four stalls tasted. */
export const FEAST_POINTS = 2;
/** How many times a round a player can distract everyone (a passer-by across the crowd throws a punch at nothing). */
export const DISTRACTS = 2;
/** The passer-by who throws it is at least this far from the player. */
export const DECOY_DISTANCE = 22;
/** The passer-by's swing: the wind-up, the punch, and a beat standing after it, as a player's would look. */
export const DECOY_MS = PUNCH_WINDUP_MS + PUNCH_OUT_MS + 420;
/** A distraction turns every other screen's camera towards the passer-by for this long (as the Steam game pans away). */
export const GLANCE_MS = 1_500;
/**
 * The transit hall's light switches (after the Steam game's light switches): one on each route sign
 * just off the floor's sides (the set's signs, scene x ±8.9, z -1.1, at SCENE_PER_WORLD 0.175).
 * A player standing by one can pull it, twice a round: the hall's lights go out for everyone, as when
 * they go by themselves, and every screen sees which switch went. Passers-by stop by the signs too.
 */
export const LIGHT_SWITCHES: readonly Vector[] = [
  { x: -0.9, y: 23.9 },
  { x: 100.9, y: 23.9 }
];
/** How close to a switch a player has to stand to pull it (from the floor's edge it's about 6). */
export const SWITCH_REACH = 8.5;
/** Pulls of the light switches a player has a round. */
export const SWITCHES = 2;
/** From the pull to the lights going out: the lever's clunk (the puller has a beat to settle). */
export const SWITCH_DELAY_MS = 600;
/** Once the lights are back, the switches reset for this long before anyone can pull one again. */
export const SWITCH_RESET_MS = 12_000;
/** A place's own moment due during pulled lights, or this soon after them, doesn't come. */
const MOMENT_GAP_MS = 2_000;
/**
 * The theatre's drill (after the Steam game's gym, where the instructor counts and every robot
 * punches): the performer calls three beats, and on the fourth the whole crowd throws a punch at once.
 */
export const DRILL_BEAT_MS = 600;
export const DRILL_GO_MS = DRILL_BEAT_MS * 3;
export const DRILL_MS = 2_700;
/**
 * A player's punch landing from a little before the call to a little after it is one of the crowd's:
 * it goes through the passers-by (no knockdown, no foul, not even a miss) and tags a rival in reach.
 */
export const DRILL_WINDOW: readonly [number, number] = [DRILL_GO_MS - 450, DRILL_GO_MS + 650];
/** Each passer-by's punch in the drill comes this much after the call at most (they're nearly together). */
export const drillLag = (id: string) => idHash(id) % 110;
/**
 * The night market's firecrackers (after the Steam game's falling bombs): someone throws a few into
 * the crowd, one after another; each flies a moment, lands, hisses on the ground, and bangs. The
 * passers-by get clear once one lands near them; whoever is still inside its blast is knocked down.
 */
export const CRACKERS = 5;
/** the first lands this long into the moment, the next ones this much later each */
export const CRACKER_FIRST_MS = 650;
export const CRACKER_EVERY_MS = 230;
/** in the air before it lands, and hissing on the ground before it bangs */
export const CRACKER_FLIGHT_MS = 550;
export const CRACKER_FUSE_MS = 1_500;
/** how far a bang knocks people down (a person is 2.4 across; a punch reaches 8.5) */
export const BLAST_RADIUS = 6.5;
export const CRACKERS_MS = CRACKER_FIRST_MS + (CRACKERS - 1) * CRACKER_EVERY_MS + CRACKER_FUSE_MS + 900;
/**
 * The seawall's bike (2026-11-19, the big upgrade's events): a cyclist rings their bell and rides
 * straight across the crowd along one line, picked by the round's dice (the same on every screen).
 * The bell rings as the moment begins, with the bike still out past the side of the floor; the
 * passers-by step off its line once they hear it (most at once, now and then someone a beat late), and
 * anyone still in its path when its front wheel comes through is knocked down, a player too.
 */
/** how fast it rides (a player's top speed is 13): about 18 km/h on the crowd's scale */
export const BIKE_SPEED = 34;
/** where it starts and ends, this far out past each side of the floor (it reaches the floor about 1.4 s in) */
export const BIKE_OFF = 48;
/** how far either side of its line it knocks people down (a person is 2.4 across; its handlebars are wide) */
export const BIKE_REACH = 3;
/** how far either side of its line the passers-by step to */
export const BIKE_CLEAR = 6.5;
export const BIKE_MS = Math.ceil(((ARENA.width + 2 * BIKE_OFF) / BIKE_SPEED) * 1_000) + 300;
/**
 * The transit hall's lights going out (2026-11-19, the big upgrade's events): they flicker and go out
 * for a few seconds, and back on, inside one of the walkways' quiet spells (like the busker). In the
 * dark the passers-by stop where they are and look at their phones (whoever stands still lights
 * theirs: a player too), so whoever walks on is a dark shape among lit faces.
 */
export const BLACKOUT_MS = 3_100;
/**
 * The theatre's follow spot (2026-11-19, the big upgrade's events): from the stage's rigging a spot
 * sweeps across the floor, one side to the other on a wave (the round's dice). Whoever it lands on
 * freezes in its light, facing the stage, until it has passed (a passer-by or a player: anyone moving
 * in the light is easy to see); the rest of the crowd carries on.
 */
export const SPOT_MS = 4_400;
/** how far round its middle the spot lights the floor */
export const SPOT_RADIUS = 9;
const ALL_STALLS = (1 << 4) - 1;

/** The stall a spot is in front of, or -1. */
export function stallAt(x: number, y: number): number {
  if (y > ARENA.marginY + STALL_REACH.depth) return -1;
  return STALLS.findIndex((middle) => Math.abs(x - middle) <= STALL_REACH.halfWidth);
}

export type Pose = "idle" | "walk" | "glance" | "windup" | "punch" | "stunned" | "dance";
/**
 * the moments the whole crowd reacts to: the ferry horn and the bike by the seawall (everyone steps
 * out of its way and watches it go by), the busker and the lights going out in the transit hall (in
 * the dark everyone stops and looks at their phone), the gong and the drill at the theatre (the
 * performer counts three and everyone punches), the night market's firecrackers (everyone gets clear)
 * and fireworks
 */
export type MomentKind = "horn" | "bike" | "dance" | "blackout" | "gong" | "drill" | "spot" | "crackers" | "fireworks";
export type ArenaId = "plaza" | "metro" | "gallery" | "market";
export const ARENAS: readonly ArenaId[] = ["plaza", "metro", "gallery", "market"];
export interface Vector { x: number; y: number }
export interface PlayerSeed { id: string; name: string }

/**
 * One body in the crowd. Who it is (a player or a passer-by, their score and timers) and where it
 * is (position, facing, speed, pose) are kept apart in the code below, because a tagged player
 * swaps "who" with a passer-by while every body stays where it is.
 */
export interface Character {
  id: string;
  ownerId: string | null;
  name: string;
  /**
   * a trickster (捣蛋鬼): someone out of a knockout (or who joined during one), in a passer-by's body,
   * steered like a player; they score by drawing punches (`fooled`), never by landing them
   */
  kind: "player" | "npc" | "trickster";
  x: number;
  y: number;
  facing: number;
  velocity: Vector;
  score: number;
  /** how many times this player was tagged this round */
  tagged: number;
  /** a player: when their last point came (a knockout stage's tie-break) */
  scoredAt?: number;
  /** how many times this player punched a passer-by this round */
  fouls: number;
  /** how many times this player punched the air this round */
  swings: number;
  /** how many punches they threw this round, whatever came of them */
  punches?: number;
  /** a trickster: how many punches they drew this round */
  fooled?: number;
  /** how many times a firecracker knocked this player down this round */
  blasted?: number;
  /** how many times the seawall's bike knocked this player down this round */
  biked?: number;
  /** the night market: the stalls tasted since the last feast (one bit each), how many bites and feasts this round */
  bites: number;
  snacks: number;
  feasts: number;
  /** the stall this body is standing at to taste, and since when (-1: none) */
  biteStall: number;
  biteSince: number;
  /** a player: distractions left this round */
  distracts: number;
  /** a player: pulls of the transit hall's light switches left this round */
  switches: number;
  /** a passer-by throwing a punch at nothing for someone's distraction: since when (null: not) */
  decoyAt: number | null;
  /** a passer-by that has walked off at the end of a round (THIN_MS): no longer in the crowd */
  gone?: boolean;
  pose: Pose;
  npcStyle: number;
  npcOffset: number;
  lastCrowdPunchAt?: number;
  attackResolveAt: number | null;
  /** when the punch on its way begins to wind up (missing: it has): a passer-by's and a computer's begin between two steps, as a phone's do */
  attackFrom?: number;
  /** a thumb's punch: how much of its wind-up its phone got back, ms, so how far ahead of the room that phone draws it (asItsPhoneHasIt) */
  attackBack?: number;
  attackResolved: boolean;
  cooldownUntil: number;
  stunnedUntil: number;
  /** stunned by a wrong punch of its own, until then (stunnedUntil too): dizzy, but on its feet, so it can be hit (isDown) */
  dizzyUntil?: number;
  /** a player: when their last wrong punches landed (SORE_LATELY_MS) */
  wrongAt?: number[];
  recoil: Vector;
  blendUntil: number;
  blendCooldownUntil: number;
  /** a tagged player gets up and slips into another body at this time */
  hideAt: number | null;
  /** the other modes (modes.ts): where this player has been standing about, and since when; until when nobody can knock them down for nothing; how far back they get up */
  restAt?: { x: number; y: number; at: number };
  proofUntil?: number;
  backTo?: number;
  /** what a passer-by is up to (a player's is never used) */
  plan: Plan;
}

/**
 * What a passer-by is doing: walking somewhere at its own pace, standing (looking around, or at
 * someone), or tagging along behind someone. Each passer-by rolls its own dice (the round's seed,
 * its id and how many plans it has made), so the same round always plays the same.
 */
export interface Plan {
  /** browse: (the night market) walk up to a stall and look it over for a while */
  mode: "walk" | "wait" | "follow" | "browse";
  /** where it's walking to */
  x: number;
  y: number;
  /** a share of a passer-by's top speed: a stroll, a brisk walk, now and then a run (a player's top speed) */
  pace: number;
  /** when it started, and when it moves on at the latest */
  since: number;
  until: number;
  /** the body it looks at (wait) or follows (follow) */
  other: string | null;
  count: number;
  /** browse: when it reached the stall, and how long it stays */
  arrivedAt?: number;
  dwell?: number;
}

/**
 * tag: a rival was hit; foul: a passer-by was hit; swing: a miss; hide: a tagged player slipped away;
 * bite: a player tasted a stall (which one is public, who isn't); feast: all four, for 2 points;
 * decoy: a player's distraction (only they hear of it); lights: a player pulled a light switch (only
 * they hear it was them; every screen sees the switch go); blast: a firecracker knocked people down;
 * bike: the seawall's bike knocked people down; over: the round ended.
 * The other modes (modes.ts): hot: the dumpling landed on someone, or was handed on; boom: it went off;
 * crown: it landed on someone, or was taken; glint: it glinted (where, not whose head); shove: a player
 * knocked down for nothing; sneeze: someone stood about too long (where, not who); caught: the big
 * dumpling saw someone move; lap, home: across once, across for good
 */
export interface MatchEvent {
  id: number;
  t:
    | "tag" | "foul" | "fooled" | "swing" | "hide" | "bite" | "feast" | "decoy" | "lights" | "blast" | "bike" | "overtime" | "over"
    | "hot" | "boom" | "crown" | "glint" | "shove" | "sneeze" | "caught" | "lap" | "home";
  actor: string | null;
  target: string | null;
  /** the body it happened to (its number in the crowd); a boom: the lives left, a lap: laps to go, home: which place */
  body?: number;
  n?: number;
  /** bite: the stall */
  stall?: number;
  /** blast, bike: the players it knocked down (each phone is told only whether it was them) */
  targets?: string[];
  /** tag: what the announcer calls out (every tag has one) */
  call?: TagCall;
  /** tag: the run it ended, when the tagged player had one (SHUTDOWN_FROM or more): a shutdown */
  ended?: number;
}

/** Someone knocked down: where, when, and who (they don't stare at themselves). */
export interface Commotion {
  x: number;
  y: number;
  at: number;
  who: string;
}

export interface MatchState {
  phase: "playing" | "over";
  arena: ArenaId;
  startedAt: number;
  endsAt: number;
  lastTickAt: number;
  seed: number;
  characters: Character[];
  winnerId: string | null;
  events: MatchEvent[];
  nextEventId: number;
  /** the knockdowns the people nearby are still looking at (a round saved before there were any has none) */
  commotions?: Commotion[];
  /** the latest distraction: where its passer-by swung, when, and whose it was (every other screen looks there) */
  glance?: { x: number; y: number; at: number; by: string } | null;
  /** the night market's firecrackers of the moment on now (thrown where the crowd was when it began) */
  crackers?: Cracker[];
  /** this round's tags, for the results: a tagged player, whoever tagged them, how many times */
  spottedBy?: Record<string, Record<string, number>>;
  /**
   * who just tagged a player: their id, the body they threw the punch from, and until when that
   * player's phone names them over it (a player never shows on anyone else's)
   */
  taggers?: Record<string, { by: string; body: number; until: number }>;
  /** each player's run of tags, for the announcer and the round's titles */
  runs?: Record<string, Run>;
  /** whoever tagged first this round (first blood) */
  firstBlood?: string;
  /** the points that end the round early (null: never; missing in a round saved before it existed: SCORE_TO_WIN) */
  scoreToWin?: number | null;
  /** a knockout's stage: how many of its players go through (a dead tie across it at the end: overtime) */
  cut?: number;
  /** 淘汰挑战赛's stage: the last place that goes through is for a trickster who draws a punch: any of these (wildCard; the people here, never a computer) */
  wild?: string[];
  /** when overtime began (OVERTIME_MS); how long it may run, if a test made it shorter */
  overtimeAt?: number;
  overtimeMs?: number;
  /** the latest pull of a light switch this round: which switch, when, whose */
  pull?: Pull | null;
  /** the lobby's warm-up (createWarmUp): no clock, no moments, no side quest, nobody but players punches */
  warmUp?: boolean;
  /** how it's played (missing: 混战, everything above); the rest is modes.ts's */
  mode?: Mode;
  /** the other modes: everyone who began it, who's out of it (first out first), who's home, how many go through */
  roster?: string[];
  fallen?: string[];
  home?: string[];
  keep?: number;
  /** a test's: whoever the dumpling, or the crown, lands on first */
  first?: string;
  /** how late each player's phone sees things (ms, WINDUP_LEAST_MS): theirs come off their own wind-ups, and anyone's of these off a passer-by's */
  behind?: Record<string, number>;
  /** a level's: how many punches someone has left (missing: as many as they like) */
  fists?: Record<string, number>;
  /** a level's, in the transit hall: the lights go out by themselves, this often (ms) */
  cuts?: number;
  hot?: HotState;
  crown?: CrownState;
  statues?: StatuesState;
}

/** A pull of the transit hall's light switch: the lights go out SWITCH_DELAY_MS after `at`, for BLACKOUT_MS. */
export interface Pull {
  box: number;
  at: number;
  by: string;
}

/** The fields that say who a body is; everything else says where and how it moves. */
const IDENTITY = [
  "id",
  "ownerId",
  "name",
  "kind",
  "score",
  "tagged",
  "fouls",
  "wrongAt",
  "swings",
  "punches",
  "fooled",
  "blasted",
  "biked",
  "bites",
  "snacks",
  "feasts",
  "distracts",
  "switches",
  "npcStyle",
  "npcOffset",
  "attackResolveAt",
  "attackFrom",
  "attackBack",
  "attackResolved",
  "cooldownUntil",
  "blendUntil",
  "blendCooldownUntil",
  "hideAt",
  "scoredAt",
  "restAt",
  "proofUntil"
] as const satisfies readonly (keyof Character)[];

export function characterMaxSpeed(character: Pick<Character, "kind" | "blendUntil" | "x" | "y">, arena: ArenaId, now: number): number {
  const blended = character.kind !== "npc" && now < character.blendUntil;
  const spotlightBoost = arena === "gallery" && Math.abs(character.x - 50) <= 14 && Math.abs(character.y - 29) <= 17 ? 1.3 : 1;
  return (character.kind === "npc" || blended ? NPC_SPEED : PLAYER_SPEED) * spotlightBoost;
}

export function steerVelocity(current: Vector, target: Vector, dt: number, acceleration: number, braking = PLAYER_BRAKING): Vector {
  const elapsed = Math.max(0, Math.min(0.15, Number.isFinite(dt) ? dt : 0));
  const dx = target.x - current.x;
  const dy = target.y - current.y;
  const distance = Math.hypot(dx, dy);
  if (distance < 0.0001 || elapsed === 0) return { x: current.x, y: current.y };
  const targetSpeed = Math.hypot(target.x, target.y);
  const reversing = current.x * target.x + current.y * target.y < 0;
  const rate = targetSpeed < 0.05 || reversing ? Math.max(acceleration, braking) : acceleration;
  const amount = Math.min(distance, rate * elapsed);
  return { x: current.x + dx / distance * amount, y: current.y + dy / distance * amount };
}

export function normalizeVector(value: Vector): Vector {
  const x = Number.isFinite(value.x) ? Math.max(-1, Math.min(1, value.x)) : 0;
  const y = Number.isFinite(value.y) ? Math.max(-1, Math.min(1, value.y)) : 0;
  const length = Math.hypot(x, y);
  return length > 1 ? { x: x / length, y: y / length } : { x, y };
}

/** bodies this close lean away from each other, this hard at the most (a phone works its own body's out too: client predict.ts) */
export const ELBOW_ROOM = 4.5;
export const LEAN_MOST = 3.4;
export function leanAway(distance: number): number {
  const proximity = (ELBOW_ROOM - distance) / ELBOW_ROOM;
  const overlap = Math.max(0, (CHARACTER_COLLISION_DIAMETER - distance) / CHARACTER_COLLISION_DIAMETER);
  return proximity * proximity * 1.9 + overlap * 4.8;
}
/** what's left of the speed two bodies walk into each other with, once they've bumped */
export const BUMP = 0.48;

export function crowdSeparationVelocity(
  character: Pick<Character, "id" | "x" | "y">,
  others: readonly Pick<Character, "id" | "x" | "y">[]
): Vector {
  let x = 0;
  let y = 0;
  for (const other of others) {
    if (other.id === character.id) continue;
    let dx = character.x - other.x;
    let dy = character.y - other.y;
    const distance = Math.hypot(dx, dy);
    if (distance >= ELBOW_ROOM) continue;
    if (distance < 0.0001) {
      const pair = character.id < other.id ? character.id + ":" + other.id : other.id + ":" + character.id;
      let hash = 2166136261;
      for (let index = 0; index < pair.length; index++) hash = Math.imul(hash ^ pair.charCodeAt(index), 16777619);
      const angle = ((hash >>> 0) / 0xffffffff) * Math.PI * 2;
      const direction = character.id < other.id ? 1 : -1;
      dx = Math.cos(angle) * direction;
      dy = Math.sin(angle) * direction;
    } else {
      dx /= distance;
      dy /= distance;
    }
    const force = leanAway(distance);
    x += dx * force;
    y += dy * force;
  }
  const length = Math.hypot(x, y);
  if (length > LEAN_MOST) return { x: x / length * LEAN_MOST, y: y / length * LEAN_MOST };
  return { x, y };
}

function slots(): Vector[] {
  const result: Vector[] = [];
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 10; col++) result.push({ x: 6 + col * 9.8, y: 6.5 + row * 15 });
  }
  return result;
}

/** 木头人: the players start at one side of the floor (clear of its near corner, where a phone's stick is), with some of the crowd; the rest are on their way across, or round again (modes.ts marchStep). */
function startSlots(): Vector[] {
  const result: Vector[] = [];
  for (let row = 0; row < 6; row++) for (let col = 0; col < 4; col++) result.push({ x: 6 + col * 5.4 + (row % 2) * 2.2, y: STATUES_TOP + 1 + row * 4.8 });
  return result;
}
const AT_THE_START = 11;
function onTheWay(index: number, all: number): Vector {
  const x = 27 + ((index + 0.5) / all) * (ARENA.width - 27 + EXIT_PAST);
  return { x: x > ARENA.width ? x - ARENA.width - EXIT_PAST : x, y: STATUES_TOP + 1.5 + ((index * 3 + 1) % 7) * 5.4 };
}

/** A small deterministic generator (mulberry32), so a seed always gives the same crowd, and seeds next to each other give different ones. */
export function seeded(seed: number): () => number {
  let state = (Math.trunc(seed) ^ 0x9e3779b9) >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

function blankCharacter(fields: Pick<Character, "id" | "ownerId" | "name" | "kind" | "x" | "y" | "facing" | "npcStyle" | "npcOffset">): Character {
  return {
    ...fields,
    velocity: { x: 0, y: 0 },
    score: 0,
    tagged: 0,
    fouls: 0,
    swings: 0,
    bites: 0,
    snacks: 0,
    feasts: 0,
    biteStall: -1,
    biteSince: 0,
    distracts: fields.kind === "player" ? DISTRACTS : 0,
    switches: fields.kind === "player" ? SWITCHES : 0,
    decoyAt: null,
    pose: "idle",
    attackResolveAt: null,
    attackResolved: false,
    cooldownUntil: 0,
    stunnedUntil: 0,
    recoil: { x: 0, y: 0 },
    blendUntil: 0,
    blendCooldownUntil: 0,
    hideAt: null,
    plan: restingPlan(fields.x, fields.y)
  };
}

/** a plan that has run out: the next tick makes a new one */
function restingPlan(x: number, y: number): Plan {
  return { mode: "wait", x, y, pace: 1, since: 0, until: 0, other: null, count: 0 };
}

/**
 * A new round. `scoreToWin`: the points that end it early (null: it runs its whole time, as a
 * knockout's stages do).
 */
export function createMatch(
  players: PlayerSeed[],
  now = 0,
  seed = 1,
  arena: ArenaId = "plaza",
  options: { scoreToWin?: number | null; cut?: number; wild?: string[]; overtimeMs?: number; tricksters?: PlayerSeed[]; readyMs?: number; lastsMs?: number; mode?: Mode; keep?: number; laps?: number; goalMs?: number | null; lives?: number; fuseMs?: number; quick?: number; crowd?: number; fists?: Record<string, number>; cuts?: number } = {}
): MatchState {
  const most = fieldFor(options.mode ?? "classic");
  if (players.length < MIN_PLAYERS || players.length > most) throw new RangeError(`A match needs ${MIN_PLAYERS} to ${most} players`);
  return gather(players, now, seed, arena, options);
}

/** The crowd on its floor, the players among it. */
function gather(players: PlayerSeed[], now: number, seed: number, arena: ArenaId, options: NonNullable<Parameters<typeof createMatch>[4]>): MatchState {
  const random = seeded(seed);
  const mode = options.mode ?? "classic";
  const positions = mode === "statues" ? startSlots() : slots();
  // the players take random spots on the grid (never at one of the side quest's spots: standing still
  // there at the start would do it, and light it up for everyone), and the passers-by fill the rest in order
  const free = positions.map((_, index) => index).filter((index) => mode === "statues" || stallAt(positions[index].x, positions[index].y) < 0);
  const occupied = new Set<number>();
  const characters: Character[] = [];
  players.forEach((player, index) => {
    const pick = free.splice(Math.floor(random() * free.length), 1)[0];
    occupied.add(pick);
    const point = positions[pick];
    characters.push(blankCharacter({
      id: "human-" + player.id,
      ownerId: player.id,
      name: player.name,
      kind: "player",
      x: point.x,
      y: point.y,
      facing: index % 2 === 0 || mode === "statues" ? 0 : Math.PI,
      npcStyle: 0,
      npcOffset: 0
    }));
  });
  let nextSlot = 0;
  // the tricksters take passers-by's places (as many bodies as ever: the floor is no fuller), always leaving the
  // crowd most of its passers-by: with so many of them that it wouldn't, a few more come (seven beside eight players,
  // or thirteen beside a final's two: 26 bodies, a full floor; past fifteen people 11 passers-by beside all of them)
  const wanted = options.tricksters?.length ?? 0;
  const crowd = options.crowd ?? Math.min(Math.max(crowdFor(players.length), wanted ? wanted + MIN_CROWD_LEFT : 0), floorFor(players.length + wanted) - players.length);
  const tricksters = (options.tricksters ?? []).slice(0, Math.max(0, crowd - MIN_CROWD_LEFT));
  // (木头人: as many of the crowd wait at the start as there's room for beside its players)
  const atStart = Math.min(AT_THE_START, positions.length - players.length);
  for (let i = 0; i < crowd; i++) {
    while (occupied.has(nextSlot)) nextSlot++;
    const ahead = mode === "statues" && i >= atStart;
    const point = ahead ? onTheWay(i - atStart, crowd - atStart) : positions[mode === "statues" ? free.splice(Math.floor(random() * free.length), 1)[0] : nextSlot];
    if (mode !== "statues") occupied.add(nextSlot);
    const trickster = tricksters[i];
    characters.push(blankCharacter({
      id: trickster ? "trickster-" + trickster.id : "npc-" + String(i + 1).padStart(2, "0"),
      ownerId: trickster ? trickster.id : null,
      name: trickster ? trickster.name : "",
      kind: trickster ? "trickster" : "npc",
      x: point.x,
      y: point.y,
      facing: i % 2 === 0 || mode === "statues" ? 0 : Math.PI,
      npcStyle: i % 3,
      npcOffset: (i * 379 + seed * 17) % 4_600
    }));
  }
  // The order is what every screen draws by (each place in the list keeps its look), so it must not
  // tell players from passers-by: shuffle it.
  for (let index = characters.length - 1; index > 0; index--) {
    const other = Math.floor(random() * (index + 1));
    [characters[index], characters[other]] = [characters[other], characters[index]];
  }
  // (nobody's light switches or distractions are any use on a walk where everyone stands still at the call)
  if (mode === "statues") for (const body of characters) body.distracts = body.switches = 0;
  if (mode !== "classic") for (const body of characters) body.switches = 0;
  const startedAt = now + (options.readyMs ?? 0);
  return {
    phase: "playing",
    arena,
    // (with time to get ready: the round starts, and its clock runs, once that's over)
    startedAt,
    endsAt: startedAt + (options.lastsMs ?? (mode === "classic" ? MATCH_MS : MODE_MS[mode])),
    ...modeStart(mode, players.map((player) => player.id), startedAt, options),
    scoreToWin: mode !== "classic" ? null : options.scoreToWin === undefined ? SCORE_TO_WIN : options.scoreToWin,
    ...(options.cut !== undefined ? { cut: options.cut } : {}),
    ...(options.wild?.length ? { wild: [...options.wild] } : {}),
    ...(options.overtimeMs !== undefined ? { overtimeMs: options.overtimeMs } : {}),
    ...(options.fists ? { fists: { ...options.fists } } : {}),
    ...(options.cuts ? { cuts: options.cuts } : {}),
    lastTickAt: now,
    seed,
    characters,
    winnerId: null,
    events: [],
    nextEventId: 1,
    commotions: []
  };
}

/**
 * The lobby's warm-up, on the big screen while a table gathers (src/client/playground.ts): a crowd with
 * nobody in it yet, and no clock. Whoever's in the lobby steps into one of its passers-by (`enterCrowd`),
 * and out again as they leave. A punch that finds one of them knocks them into another body, as in a
 * round; nothing is counted and nothing ends it. `from`: a round in the same place to take the crowd over
 * from, everyone where they stand (its players walk on as passers-by).
 */
export function createWarmUp(now: number, seed: number, arena: ArenaId, from?: MatchState | null): MatchState {
  const fresh: MatchState = { ...gather([], now, seed, arena, { scoreToWin: null }), endsAt: Number.MAX_SAFE_INTEGER, warmUp: true };
  // (a round that's over, or whose crowd has begun to go home, has none to give)
  if (!from || from.phase !== "playing" || from.arena !== arena || from.characters.some((body) => body.gone)) return fresh;
  return from.characters
    .filter((body) => body.kind === "player" && body.ownerId)
    .reduce((state, body) => leaveCrowd(state, body.ownerId!), { ...fresh, characters: from.characters });
}

/** Someone steps into a passer-by in the middle of the floor, clear of the other players: the body stays as it is, its look too. */
export function enterCrowd(state: MatchState, player: PlayerSeed, now: number): MatchState {
  if (characterForOwner(state, player.id)) return state;
  const others = state.characters.filter((body) => body.kind === "player");
  const clear = (body: Character) => Math.min(...others.map((other) => Math.hypot(other.x - body.x, other.y - body.y)), 30);
  // (how well a body suits: room round it, and near the middle, where a big screen shows it best)
  const suits = (body: Character) => clear(body) - Math.abs(body.x - ARENA.width / 2) * 0.35 - Math.abs(body.y - ARENA.height / 2) * 0.5;
  const pick = state.characters
    .filter((body) => body.kind === "npc" && !body.gone && now >= body.stunnedUntil && body.attackResolveAt === null)
    .reduce<Character | null>((best, body) => (!best || suits(body) > suits(best) ? body : best), null);
  if (!pick) return state;
  const { x, y, facing, velocity, pose } = pick;
  const inside = { ...blankCharacter({ id: "human-" + player.id, ownerId: player.id, name: player.name, kind: "player", x, y, facing, npcStyle: pick.npcStyle, npcOffset: pick.npcOffset }), velocity, pose };
  return { ...state, characters: state.characters.map((body) => (body === pick ? inside : body)) };
}

/** A passer-by walks on in a body someone had. */
function passerBy(state: Pick<MatchState, "characters">, body: Character): Character {
  const names = new Set(state.characters.map((item) => item.id));
  let number = 1;
  while (names.has("npc-" + String(number).padStart(2, "0"))) number++;
  return {
    ...blankCharacter({ id: "npc-" + String(number).padStart(2, "0"), ownerId: null, name: "", kind: "npc", x: body.x, y: body.y, facing: body.facing, npcStyle: body.npcStyle, npcOffset: body.npcOffset }),
    velocity: body.velocity,
    stunnedUntil: body.stunnedUntil,
    dizzyUntil: body.dizzyUntil,
    recoil: body.recoil,
    pose: body.pose
  };
}

/** The same, within a tick: whoever had it is out of the crowd. */
export function asPasserBy(state: MatchState, body: Character): void {
  state.characters[state.characters.indexOf(body)] = passerBy(state, body);
}

/** They're gone from the lobby: a passer-by walks on in the body they had. */
export function leaveCrowd(state: MatchState, ownerId: string): MatchState {
  return { ...state, characters: state.characters.map((body) => (body.ownerId === ownerId ? passerBy(state, body) : body)) };
}

export function characterForOwner(state: MatchState, ownerId: string): Character | undefined {
  return state.characters.find((character) => character.ownerId === ownerId);
}

export function addEvent(state: MatchState, t: MatchEvent["t"], actor: string | null, target: string | null, more: Pick<MatchEvent, "stall" | "targets" | "body" | "n"> = {}): void {
  const event: MatchEvent = { id: state.nextEventId++, t, actor, target };
  if (more.stall !== undefined) event.stall = more.stall;
  if (more.targets) event.targets = more.targets;
  if (more.body !== undefined) event.body = more.body;
  if (more.n !== undefined) event.n = more.n;
  state.events.push(event);
  // (with more than fifteen people more happens at once)
  const keep = state.characters.length > FLOOR_FULL ? 24 : 18;
  if (state.events.length > keep) state.events.splice(0, state.events.length - keep);
}

/** Still getting ready: everyone walks about, nothing else counts yet. */
export const gettingReady = (state: Pick<MatchState, "startedAt">, now: number) => now < state.startedAt;

/** How much of a wind-up a phone this late gets back (WINDUP_LEAST_MS). */
export const givenBack = (behind: number | undefined): number => bounded(behind ?? 0, 0, PUNCH_WINDUP_MS - WINDUP_LEAST_MS);

/**
 * When a punch nobody's thumb threw begins, and how much shorter its wind-up is: somewhere between two
 * steps, and as if from one of the phones here. (Every punch looks the same on every screen, whoever threw
 * it: a passer-by's used to begin right on a step and wind up all the way.)
 */
export function asFromAPhone(state: Pick<MatchState, "behind">, now: number, random: () => number): { from: number; behind: number } {
  const lines = Object.values(state.behind ?? {});
  return { from: now + 1 + Math.floor(random() * (SIMULATION_STEP_MS - 1)), behind: lines.length ? lines[Math.floor(random() * lines.length)] : 0 };
}

/** A punch: a thumb's, from now; or a computer's, made to look like one (`as`: asFromAPhone). */
export function startPunch(state: MatchState, ownerId: string, now: number, as?: { from: number; behind: number }): MatchState {
  if (state.phase !== "playing" || gettingReady(state, now)) return state;
  const actor = characterForOwner(state, ownerId);
  if (!actor || now < actor.cooldownUntil || now < actor.stunnedUntil || actor.attackResolveAt !== null || actor.hideAt !== null) return state;
  const fists = state.fists?.[ownerId];
  if (fists === 0) return state;
  const next = { ...state, ...(fists ? { fists: { ...state.fists, [ownerId]: fists - 1 } } : {}), characters: state.characters.map((character) => character.id === actor.id ? { ...character } : character) };
  const copy = characterForOwner(next, ownerId)!;
  const from = as?.from ?? now;
  const back = givenBack(as ? as.behind : state.behind?.[ownerId]);
  copy.attackFrom = from;
  copy.attackBack = as ? undefined : back;
  copy.attackResolveAt = from + PUNCH_WINDUP_MS - back;
  copy.attackResolved = false;
  // (and the next one comes as soon after the thumb as anywhere)
  copy.cooldownUntil = from + PUNCH_COOLDOWN_MS - back;
  if (from <= now) copy.pose = "windup";
  copy.punches = (copy.punches ?? 0) + 1;
  return next;
}

/**
 * A distraction: a passer-by well away from the player (DECOY_DISTANCE or more) throws a punch at
 * nothing, so every eye in the room goes there. Twice a round; only the player hears of it.
 */
export function startDistract(state: MatchState, ownerId: string, now: number, { from = now }: { from?: number } = {}): MatchState {
  if (state.phase !== "playing" || gettingReady(state, now)) return state;
  const actor = characterForOwner(state, ownerId);
  if (!actor || (actor.distracts ?? 0) <= 0 || now < actor.stunnedUntil || actor.hideAt !== null) return state;
  const free = (body: Character) => body.decoyAt === null || body.decoyAt === undefined || now > body.decoyAt + DECOY_MS;
  const candidates = state.characters.filter(
    (body) => body.kind === "npc" && !body.gone && now >= body.stunnedUntil && body.attackResolveAt === null && free(body) && Math.hypot(body.x - actor.x, body.y - actor.y) >= DECOY_DISTANCE
  );
  if (!candidates.length) return state;
  const random = seeded(Math.imul(state.seed, 31) + now);
  const pick = candidates[Math.floor(random() * candidates.length)];
  const next = { ...state, events: [...state.events], characters: state.characters.map((character) => (character.id === actor.id || character.id === pick.id ? { ...character } : character)) };
  const copy = characterForOwner(next, ownerId)!;
  copy.distracts = (copy.distracts ?? 0) - 1;
  const decoy = next.characters.find((character) => character.id === pick.id)!;
  // (a swing like anyone's here: its wind-up as short as one of the phones' own)
  decoy.decoyAt = from - givenBack(asFromAPhone(state, now, random).behind);
  decoy.attackFrom = from;
  if (from <= now) decoy.pose = "windup";
  next.glance = { x: decoy.x, y: decoy.y, at: now, by: ownerId };
  addEvent(next, "decoy", ownerId, null);
  return next;
}

/**
 * A pull of a light switch: the player stands by one of the transit hall's two, with a pull left, the
 * switches ready. The lights go out for everyone SWITCH_DELAY_MS later. Only the player hears it was them.
 */
export function pullSwitch(state: MatchState, ownerId: string, now: number): MatchState {
  const actor = characterForOwner(state, ownerId);
  if (!actor || (actor.switches ?? 0) <= 0 || now < actor.stunnedUntil || actor.hideAt !== null || !switchReady(state, now)) return state;
  const box = switchNear(actor);
  if (box < 0) return state;
  const next = { ...state, events: [...state.events], characters: state.characters.map((character) => (character.id === actor.id ? { ...character } : character)) };
  characterForOwner(next, ownerId)!.switches = (actor.switches ?? 0) - 1;
  next.pull = { box, at: now, by: ownerId };
  addEvent(next, "lights", ownerId, null);
  return next;
}

export function startBlend(state: MatchState, ownerId: string, now: number): MatchState {
  if (state.phase !== "playing" || gettingReady(state, now)) return state;
  const actor = characterForOwner(state, ownerId);
  if (!actor || now < actor.blendCooldownUntil || now < actor.stunnedUntil) return state;
  const next = { ...state, characters: state.characters.map((character) => character.id === actor.id ? { ...character } : character) };
  const copy = characterForOwner(next, ownerId)!;
  copy.blendUntil = now + BLEND_MS;
  copy.blendCooldownUntil = now + BLEND_COOLDOWN_MS;
  return next;
}

/** A body's id as a number, for its own dice and its own reaction time. */
export function idHash(id: string): number {
  let hash = 2166136261;
  for (let index = 0; index < id.length; index++) hash = Math.imul(hash ^ id.charCodeAt(index), 16777619);
  return hash >>> 0;
}

/** How a passer-by's walk is paced: three kinds of people, from strollers to the ones in a hurry. */
const PACES = [
  [0.7, 0.86],
  [0.8, 0.95],
  [0.9, 1.0]
] as const;
/** a run: a passer-by catching a bus, as fast as a player (so running alone gives nobody away) */
export const RUN_PACE = PLAYER_SPEED / NPC_SPEED;

/** Inside the walls, with room to turn. */
function clampGoal(x: number, y: number): Vector {
  return {
    x: bounded(x, ARENA.marginX + 3, ARENA.width - ARENA.marginX - 3),
    y: bounded(y, ARENA.marginY + 3, ARENA.height - ARENA.marginY - 3)
  };
}

type Neighbour = Pick<Character, "id" | "x" | "y" | "velocity" | "stunnedUntil" | "plan" | "gone">;

/** the floor's two front corners, where a phone's thumbs are (this deep, and this far in from each side): nobody sets off for them */
export const THUMBS = { deep: 20, wide: 26 } as const;
const underThumbs = (x: number, y: number) => y > ARENA.height - THUMBS.deep && (x < THUMBS.wide || x > ARENA.width - THUMBS.wide);

/**
 * Somewhere to walk to: the whole floor, back row to front, a little way off, and not where three are
 * standing already. (Until 2026-12-21 it was a step in any direction, stopped at the walls: three in four
 * of the crowd ended up in the back third, and the front half, most of a big screen's picture, stood empty.)
 */
function somewhere(body: Pick<Character, "id" | "x" | "y">, others: readonly Neighbour[], random: () => number, near: number, far: number): Vector {
  let best: Vector = clampGoal(body.x, body.y);
  let least = Infinity;
  for (let go = 0; go < 5; go++) {
    const goal = clampGoal(random() * ARENA.width, random() ** 0.72 * ARENA.height);
    const way = Math.hypot(goal.x - body.x, goal.y - body.y);
    const company = others.filter((other) => other.id !== body.id && !other.gone && Math.hypot((other.plan?.x ?? other.x) - goal.x, (other.plan?.y ?? other.y) - goal.y) < 9).length;
    const cost = Math.max(0, near - way) + Math.max(0, way - far) + Math.max(0, company - 1) * 12 + (underThumbs(goal.x, goal.y) ? 60 : 0);
    if (cost < least) {
      least = cost;
      best = goal;
    }
  }
  return best;
}

/** The next thing a passer-by does, rolled with its own dice. */

export function nextPlan(body: Pick<Character, "id" | "x" | "y" | "npcStyle" | "plan">, others: readonly Neighbour[], seed: number, now: number, arena: ArenaId = "plaza"): Plan {
  const previous = body.plan ?? restingPlan(body.x, body.y);
  const count = previous.count + 1;
  const random = seeded(Math.imul(seed, 7) + Math.imul(idHash(body.id), 131) + count * 7919);
  const roll = random();
  const near = (radius: number, moving: boolean) =>
    others.filter((other) => {
      if (other.id === body.id || other.gone || now < other.stunnedUntil) return false;
      if (Math.hypot(other.x - body.x, other.y - body.y) > radius) return false;
      return !moving || Math.hypot(other.velocity?.x ?? 0, other.velocity?.y ?? 0) > 1.5;
    });
  // (from a spot it has looked over it mostly walks on, or the spots fill up)
  if (previous.mode !== "wait" && roll < (previous.mode === "browse" ? 0.16 : 0.48)) {
    // stop: half the time to look at whoever is closest (a chat, or just a look), else to look around
    const close = near(7, false).sort((a, b) => Math.hypot(a.x - body.x, a.y - body.y) - Math.hypot(b.x - body.x, b.y - body.y));
    const other = random() < 0.5 ? close[0]?.id ?? null : null;
    return { mode: "wait", x: body.x, y: body.y, pace: 1, since: now, until: now + 700 + random() * 2_600, other, count };
  }
  if (previous.mode !== "follow" && roll < 0.57) {
    // someone walking by on their own: not a queue (nobody follows a follower, or someone already followed)
    const walking = near(18, true).filter(
      (other) => other.plan?.mode !== "follow" && !others.some((item) => item.id !== body.id && item.plan?.mode === "follow" && item.plan.other === other.id)
    );
    if (walking.length > 0) {
      const other = walking[Math.floor(random() * walking.length)].id;
      return { mode: "follow", x: body.x, y: body.y, pace: 1, since: now, until: now + 2_200 + random() * 3_000, other, count };
    }
  }
  const [low, high] = PACES[((body.npcStyle % 3) + 3) % 3];
  if (previous.mode !== "browse" && roll < 0.7) {
    // up to one of the side quest's spots, to look it over (a stall, a view, a train door, a lantern;
    // about a third of the crowd is at one or on its way, so a player there has company)
    const middle = STALLS[Math.floor(random() * STALLS.length)];
    const x = middle + (random() * 2 - 1) * (STALL_REACH.halfWidth - 1);
    const y = ARENA.marginY + 1.5 + random() * (STALL_REACH.depth - 2.5);
    return { mode: "browse", x, y, pace: low + random() * (high - low), since: now, until: now + 14_000, other: null, count, dwell: 1_200 + random() * 2_600 };
  }
  if (arena === "metro" && previous.mode !== "browse" && roll < 0.74) {
    // the transit hall: over to a route sign at the floor's side, to read it (so whoever stands by one
    // of its light switches has company)
    const sign = LIGHT_SWITCHES[Math.floor(random() * LIGHT_SWITCHES.length)];
    const x = sign.x < ARENA.width / 2 ? ARENA.marginX + random() * 2.5 : ARENA.width - ARENA.marginX - random() * 2.5;
    const y = sign.y + (random() * 2 - 1) * 4;
    return { mode: "browse", x, y, pace: low + random() * (high - low), since: now, until: now + 14_000, other: null, count, dwell: 1_500 + random() * 3_000 };
  }
  const run = random() < 0.1;
  const goal = run ? somewhere(body, others, random, 9, 19) : somewhere(body, others, random, 10, 38);
  return { mode: "walk", x: goal.x, y: goal.y, pace: run ? RUN_PACE : low + random() * (high - low), since: now, until: now + 9_000, other: null, count };
}

/** The ferry horn, the busker and the gong: when, for how long, and where the crowd looks (nowhere: it dances). */
interface MomentBeat {
  kind: MomentKind;
  lasts: number;
  look: Vector | null;
}
/** the theatre's stage, just behind the back row */
const STAGE: Vector = { x: 50, y: -6 };
/** each place's moments: the first, then one every so often (where a place has two, they take turns) */
const MOMENTS: Record<ArenaId, { first: number; every: number; beats: readonly MomentBeat[] }> = {
  // the ferry horn on the sea beyond the seawall's railing (far behind the crowd: everyone looks the
  // same way), then a bike through the crowd (everyone steps out of its way and watches it go by)
  plaza: {
    first: 9_000,
    every: 14_000,
    beats: [
      { kind: "horn", lasts: 2_600, look: { x: 50, y: -400 } },
      { kind: "bike", lasts: BIKE_MS, look: null }
    ]
  },
  // a busker strikes up and the whole hall dances on the spot (always in one of the walkway's quiet
  // spells, which come every 6 s: nobody dances while the floor carries them), then the lights go out
  // and everyone stops where they are (in a quiet spell too)
  metro: {
    first: 8_800,
    every: 18_000,
    beats: [
      { kind: "dance", lasts: 2_700, look: null },
      { kind: "blackout", lasts: BLACKOUT_MS, look: null }
    ]
  },
  // the stage: the drill (everyone punches on the call), the gong (everyone stops and looks), then the
  // follow spot sweeping the floor (whoever it lands on freezes)
  gallery: {
    first: 12_000,
    every: 17_000,
    beats: [
      { kind: "drill", lasts: DRILL_MS, look: STAGE },
      { kind: "gong", lasts: 2_600, look: STAGE },
      { kind: "spot", lasts: SPOT_MS, look: STAGE }
    ]
  },
  // firecrackers thrown into the lot (everyone gets clear of them), then fireworks going up from behind
  // the stalls (everyone turns round to watch)
  market: {
    first: 10_000,
    every: 16_000,
    beats: [
      { kind: "crackers", lasts: CRACKERS_MS, look: null },
      { kind: "fireworks", lasts: 2_800, look: { x: 50, y: -400 } }
    ]
  }
};

export interface CrowdMoment {
  kind: MomentKind;
  startsAt: number;
  endsAt: number;
  /** where everyone looks; null while they dance */
  look: Vector | null;
}

/** The moment the crowd is reacting to now, if any (the same for everyone, from the round's start). */
export function crowdMoment(arena: ArenaId, startedAt: number, now: number): CrowdMoment | null {
  const rule = MOMENTS[arena];
  if (!rule) return null;
  const elapsed = now - startedAt - rule.first;
  if (elapsed < 0) return null;
  const beat = rule.beats[Math.floor(elapsed / rule.every) % rule.beats.length];
  const into = elapsed % rule.every;
  if (into >= beat.lasts) return null;
  const startsAt = now - into;
  return { kind: beat.kind, startsAt, endsAt: startsAt + beat.lasts, look: beat.look };
}

/** When the lights a player pulled are out ([from, to)), or null. */
export function pulledDark(game: Pick<MatchState, "pull">): { from: number; to: number } | null {
  if (!game.pull) return null;
  const from = game.pull.at + SWITCH_DELAY_MS;
  return { from, to: from + BLACKOUT_MS };
}

/**
 * The whole crowd's moment now: the lights a player pulled while they're out, else the place's own
 * (one due during the pulled lights, or just after them, doesn't come). Every rule asks this.
 */
export function momentAt(game: Pick<MatchState, "arena" | "startedAt" | "pull" | "overtimeAt" | "warmUp" | "mode">, now: number): CrowdMoment | null {
  if (game.warmUp || game.mode === "statues") return null;
  // (overtime: the crowd's leaving, the place's moments are over)
  if (game.overtimeAt !== undefined && now >= game.overtimeAt) return null;
  const dark = pulledDark(game);
  if (dark && now >= dark.from && now < dark.to) return { kind: "blackout", startsAt: dark.from, endsAt: dark.to, look: null };
  const moment = crowdMoment(game.arena, game.startedAt, now);
  if (moment && dark && moment.endsAt > game.pull!.at && moment.startsAt < dark.to + MOMENT_GAP_MS) return null;
  return moment;
}

/** The walkways' pull now: they stop while pulled lights are out (the power's off), as in their quiet spells. */
export function driftAt(game: Pick<MatchState, "arena" | "startedAt" | "pull" | "warmUp" | "mode">, now: number): Vector {
  // (warming up: nobody's feet slide before they've learnt to walk; 木头人: nor while they must stand still)
  if (game.warmUp || game.mode === "statues") return { x: 0, y: 0 };
  const dark = pulledDark(game);
  if (dark && now >= dark.from && now < dark.to) return { x: 0, y: 0 };
  return environmentalDrift(game.arena, game.startedAt, now);
}

/** Whether a light switch can be pulled now: in the transit hall, no moment on, the last pulled lights back on and reset. */
export function switchReady(game: Pick<MatchState, "arena" | "startedAt" | "pull" | "phase" | "overtimeAt">, now: number): boolean {
  // (nor while everyone gets ready: nothing counts yet, and the lights used to go out in the middle of the count)
  if (game.arena !== "metro" || game.phase !== "playing" || gettingReady(game, now) || game.overtimeAt !== undefined || momentAt(game, now)) return false;
  const dark = pulledDark(game);
  return !dark || now >= dark.to + SWITCH_RESET_MS;
}

/** The light switch a body stands within reach of (-1: none). */
export function switchNear(body: Pick<Character, "x" | "y">): number {
  return LIGHT_SWITCHES.findIndex((box) => Math.hypot(box.x - body.x, box.y - body.y) <= SWITCH_REACH);
}

/** How long a body takes to react to a moment: people don't all turn at once. */
export const reactionDelay = (id: string) => 120 + (idHash(id) % 520);

/** The theatre's follow spot of the moment that starts at `startsAt`: where its sweep comes from and goes, by the round's dice. */
export interface SpotSweep {
  startsAt: number;
  /** from one side to the other (1: left to right), across the middle of the floor on a wave */
  dir: 1 | -1;
  y: number;
  wave: number;
  phase: number;
}

export function sweepSpot(seed: number, startedAt: number, startsAt: number): SpotSweep {
  const random = seeded(Math.imul(seed, 3_266_489_917) ^ Math.round((startsAt - startedAt) / 100));
  return { startsAt, dir: random() < 0.5 ? 1 : -1, y: 22 + random() * 14, wave: 8 + random() * 5, phase: random() * Math.PI * 2 };
}

/** Where the follow spot's middle is on the floor at `now` (it eases in from past one side and out past the other). */
export function spotAt(sweep: SpotSweep, now: number): Vector {
  const u = bounded((now - sweep.startsAt) / SPOT_MS, 0, 1);
  const eased = u * u * (3 - 2 * u);
  const along = -SPOT_RADIUS + eased * (ARENA.width + 2 * SPOT_RADIUS);
  return { x: sweep.dir > 0 ? along : ARENA.width - along, y: sweep.y + Math.sin(u * Math.PI * 2.2 + sweep.phase) * sweep.wave };
}

/** Whether the follow spot lights a body now. */
export function inSpot(body: Pick<Character, "x" | "y">, sweep: SpotSweep, now: number): boolean {
  const spot = spotAt(sweep, now);
  return Math.hypot(body.x - spot.x, body.y - spot.y) < SPOT_RADIUS;
}

/** The seawall's bike in the moment that starts at `startsAt`: the line it rides along, and which way (1: left to right). */
export interface BikeRide {
  y: number;
  dir: 1 | -1;
  startsAt: number;
}

/** The bike of the moment that starts at `startsAt`, by the round's dice: a line through the crowd, with room to step off it either side. */
export function rideBike(seed: number, startedAt: number, startsAt: number): BikeRide {
  const random = seeded(Math.imul(seed, 2_246_822_519) ^ Math.round((startsAt - startedAt) / 100));
  const low = ARENA.marginY + BIKE_CLEAR + 3;
  const high = ARENA.height - ARENA.marginY - BIKE_CLEAR - 3;
  return { y: low + random() * (high - low), dir: random() < 0.5 ? 1 : -1, startsAt };
}

/** Where the bike's front wheel is along its line at `now` (out past a side of the floor before and after). */
export function bikeX(ride: BikeRide, now: number): number {
  const from = ride.dir > 0 ? -BIKE_OFF : ARENA.width + BIKE_OFF;
  return from + (ride.dir * BIKE_SPEED * Math.max(0, now - ride.startsAt)) / 1_000;
}

/**
 * How long a body takes to step out of the bike's way once its bell rings: most at once, but now and
 * then someone is a second late (so a body knocked down isn't always a player).
 */
export const bikeReaction = (id: string) => (idHash(id) % 4 === 2 ? 1_400 + (idHash(id) % 1_400) : reactionDelay(id));

/** Which way a body steps to get out of the bike's way (straight off its line), or null: clear of its line, or it has gone by. */
export function bikeDodge(body: Pick<Character, "id" | "x" | "y">, ride: BikeRide, now: number): Vector | null {
  const side = body.y - ride.y;
  if (Math.abs(side) >= BIKE_CLEAR) return null;
  // (once its front wheel is past, there's nothing to get out of the way of)
  if ((body.x - bikeX(ride, now)) * ride.dir < -CHARACTER_COLLISION_DIAMETER) return null;
  return { x: 0, y: sideOf(body.id, side) };
}

/** Which side of a line a body is on (one standing right on it: its own dice). */
function sideOf(id: string, side: number): 1 | -1 {
  if (Math.abs(side) < 0.05) return idHash(id) % 2 === 0 ? 1 : -1;
  return side > 0 ? 1 : -1;
}

/** A firecracker: where it lands, when, and when it bangs. */
export interface Cracker {
  x: number;
  y: number;
  landsAt: number;
  bangsAt: number;
}

/**
 * The firecrackers thrown in the moment that starts at `startsAt`, by the round's dice: each at
 * someone in the crowd, a player or a passer-by alike, aimed where they'll be when it lands (a
 * thrower leads a walker), well apart from each other and inside the lot.
 */
export function throwCrackers(characters: readonly Pick<Character, "x" | "y" | "velocity">[], seed: number, startedAt: number, startsAt: number): Cracker[] {
  const random = seeded(Math.imul(seed, 2_654_435_761) ^ Math.round((startsAt - startedAt) / 100));
  const spots: Cracker[] = [];
  for (let tries = 0; spots.length < CRACKERS && tries < 60; tries++) {
    const landsAt = startsAt + CRACKER_FIRST_MS + spots.length * CRACKER_EVERY_MS;
    const body = characters[Math.floor(random() * characters.length)];
    const lead = (landsAt - startsAt) / 1_000;
    const x = bounded(body.x + (body.velocity?.x ?? 0) * lead + (random() * 2 - 1) * 2.5, 12, ARENA.width - 12);
    const y = bounded(body.y + (body.velocity?.y ?? 0) * lead + (random() * 2 - 1) * 2.5, 13, ARENA.height - 9);
    if (spots.some((spot) => Math.hypot(spot.x - x, spot.y - y) < BLAST_RADIUS * 2.2)) continue;
    spots.push({ x, y, landsAt, bangsAt: landsAt + CRACKER_FUSE_MS });
  }
  return spots;
}

/**
 * How long a passer-by takes to run from a firecracker that lands near it: most go at once, but now
 * and then someone freezes for a second (so a body knocked down isn't always a player).
 */
export const crackerReaction = (id: string) => (idHash(id) % 7 === 3 ? 1_050 + (idHash(id) % 400) : reactionDelay(id) * 0.6);

/**
 * Which way a body runs to get clear of the firecrackers hissing near it (once it has seen one land),
 * or null: away from each, harder the closer it is, and off the walls.
 */
export function crackerFlight(body: Pick<Character, "id" | "x" | "y">, crackers: readonly Cracker[], now: number): Vector | null {
  const clear = BLAST_RADIUS + 3;
  let x = 0;
  let y = 0;
  for (const cracker of crackers) {
    if (now < cracker.landsAt + crackerReaction(body.id) || now >= cracker.bangsAt + 120) continue;
    const dx = body.x - cracker.x;
    const dy = body.y - cracker.y;
    const distance = Math.hypot(dx, dy);
    if (distance >= clear) continue;
    const push = 1 - distance / clear + 0.25;
    if (distance < 0.05) {
      const angle = ((idHash(body.id) % 628) / 100) - Math.PI;
      x += Math.cos(angle) * push;
      y += Math.sin(angle) * push;
    } else {
      x += (dx / distance) * push;
      y += (dy / distance) * push;
    }
  }
  if (x === 0 && y === 0) return null;
  // (running into a wall gets nobody clear: slide along it)
  const wall = 7;
  if (body.x < ARENA.marginX + wall) x += 0.6;
  if (body.x > ARENA.width - ARENA.marginX - wall) x -= 0.6;
  if (body.y < ARENA.marginY + wall) y += 0.6;
  if (body.y > ARENA.height - ARENA.marginY - wall) y -= 0.6;
  const length = Math.hypot(x, y);
  return length > 0 ? { x: x / length, y: y / length } : null;
}

/** How far a knockdown draws the looks of the people around it, and for how long (ms). */
export const COMMOTION_RADIUS = 15;
export const COMMOTION_MS = 1_900;

/** The knockdown this body is looking at now, if any: the nearest, from a beat after it until it's old news. */
export function commotionFor(body: Pick<Character, "id" | "x" | "y">, commotions: readonly Commotion[] | undefined, now: number): Commotion | null {
  let nearest: Commotion | null = null;
  let best = COMMOTION_RADIUS;
  for (const fuss of commotions ?? []) {
    if (fuss.who === body.id || now < fuss.at + reactionDelay(body.id) * 0.5 || now >= fuss.at + COMMOTION_MS) continue;
    const distance = Math.hypot(fuss.x - body.x, fuss.y - body.y);
    if (distance < best) {
      nearest = fuss;
      best = distance;
    }
  }
  return nearest;
}

/** What a passer-by (or a computer rival copying one) does this tick: which way, how fast, where it faces when still. */
export interface CrowdStep {
  plan: Plan;
  /** a unit direction, or zero to stand */
  heading: Vector;
  /** a share of a passer-by's top speed */
  pace: number;
  /** where to face while standing (radians), or null */
  face: number | null;
  /** looking around while standing */
  glance: boolean;
  /** walking off at the end of a round (leavesAt): it may go past the sides, and is gone there */
  leaving?: boolean;
}

export function crowdStep(
  body: Pick<Character, "id" | "x" | "y" | "npcStyle" | "plan" | "facing">,
  others: readonly Neighbour[],
  game: Pick<MatchState, "arena" | "startedAt" | "endsAt" | "seed" | "commotions" | "crackers" | "pull" | "overtimeAt" | "mode">,
  now: number
): CrowdStep {
  if (game.mode === "statues") return marchStep(body, game, now);
  const moment = momentAt(game, now);
  let plan = body.plan ?? restingPlan(body.x, body.y);
  // the end of the round: off past the nearer side, at a brisk walk (one already past the edge keeps
  // going whatever happens; on the floor, a moment or a fuss stops a leaver like anyone, first)
  const leaving = game.mode && game.mode !== "classic" ? null : leavesAt(game, body.id);
  const leave: CrowdStep | null =
    leaving !== null && now >= leaving
      ? { plan, heading: { x: body.x < ARENA.width / 2 ? -1 : 1, y: 0 }, pace: game.overtimeAt !== undefined ? 1.35 : 0.9, face: null, glance: false, leaving: true }
      : null;
  if (leave && (body.x < ARENA.marginX || body.x > ARENA.width - ARENA.marginX)) return leave;
  if (moment?.kind === "crackers") {
    // firecrackers: get clear of any hissing near you, at a run; stop and stare at one hissing nearby
    const crackers = game.crackers ?? [];
    const flight = crackerFlight(body, crackers, now);
    if (flight) return { plan, heading: flight, pace: RUN_PACE, face: null, glance: false };
    const hissing = crackers
      .filter((cracker) => now >= cracker.landsAt + reactionDelay(body.id) && now < cracker.bangsAt && Math.hypot(cracker.x - body.x, cracker.y - body.y) < COMMOTION_RADIUS)
      .sort((a, b) => Math.hypot(a.x - body.x, a.y - body.y) - Math.hypot(b.x - body.x, b.y - body.y))[0];
    if (hissing) return { plan, heading: { x: 0, y: 0 }, pace: 0, face: Math.atan2(hissing.y - body.y, hissing.x - body.x), glance: false };
  } else if (moment?.kind === "spot") {
    // the theatre's follow spot: caught in its light, freeze and face the stage; out of it, carry on
    if (inSpot(body, sweepSpot(game.seed, game.startedAt, moment.startsAt), now)) {
      return { plan, heading: { x: 0, y: 0 }, pace: 0, face: Math.atan2(STAGE.y - body.y, STAGE.x - body.x), glance: false };
    }
  } else if (moment?.kind === "bike") {
    // the seawall's bike: once you hear its bell, step off its line at a run, then stand and watch it go by
    if (now >= moment.startsAt + bikeReaction(body.id)) {
      const ride = rideBike(game.seed, game.startedAt, moment.startsAt);
      const away = bikeDodge(body, ride, now);
      if (away) return { plan, heading: away, pace: RUN_PACE, face: null, glance: false };
      const x = bounded(bikeX(ride, now), ARENA.marginX, ARENA.width - ARENA.marginX);
      return { plan, heading: { x: 0, y: 0 }, pace: 0, face: Math.atan2(ride.y - body.y, x - body.x), glance: false };
    }
  } else if (moment && now >= moment.startsAt + reactionDelay(body.id)) {
    // everyone stops and looks, or dances where they stand (and picks up where they were once it's over)
    const face = moment.look ? Math.atan2(moment.look.y - body.y, moment.look.x - body.x) : null;
    return { plan, heading: { x: 0, y: 0 }, pace: 0, face, glance: false };
  }
  // someone knocked down nearby: stop and look
  const fuss = commotionFor(body, game.commotions, now);
  if (fuss) return { plan, heading: { x: 0, y: 0 }, pace: 0, face: Math.atan2(fuss.y - body.y, fuss.x - body.x), glance: false };
  if (leave) return leave;
  const done = (current: Plan) => {
    if (now >= current.until) return true;
    if (current.mode === "walk") return Math.hypot(current.x - body.x, current.y - body.y) < 1.6;
    if (current.mode === "browse") return current.arrivedAt !== undefined && now >= current.arrivedAt + (current.dwell ?? 0);
    if (current.mode === "follow") {
      const other = others.find((item) => item.id === current.other);
      // (and nobody keeps following someone who has started following someone else)
      return !other || now < other.stunnedUntil || other.plan?.mode === "follow";
    }
    return false;
  };
  if (done(plan)) plan = nextPlan(body, others, game.seed, now, game.arena);
  if (plan.mode === "browse") {
    const dx = plan.x - body.x;
    const dy = plan.y - body.y;
    const distance = Math.hypot(dx, dy);
    if (plan.arrivedAt === undefined && distance > 1.4) {
      return { plan, heading: { x: dx / (distance || 1), y: dy / (distance || 1) }, pace: plan.pace * Math.min(1, 0.45 + distance / 6), face: null, glance: false };
    }
    if (plan.arrivedAt === undefined) plan = { ...plan, arrivedAt: now };
    // at a spot, looking it over (and around, now and then); in the transit hall, maybe reading a route sign
    const glance = now - plan.arrivedAt! > (plan.dwell ?? 0) * 0.6;
    if (game.arena === "metro" && plan.y > ARENA.marginY + STALL_REACH.depth) {
      const sign = LIGHT_SWITCHES.reduce((best, item) => (Math.abs(item.x - body.x) < Math.abs(best.x - body.x) ? item : best), LIGHT_SWITCHES[0]);
      return { plan, heading: { x: 0, y: 0 }, pace: 0, face: glance ? null : Math.atan2(sign.y - body.y, sign.x - body.x), glance };
    }
    const middle = STALLS.reduce((best, item) => (Math.abs(item - body.x) < Math.abs(best - body.x) ? item : best), STALLS[0]);
    return { plan, heading: { x: 0, y: 0 }, pace: 0, face: glance ? null : Math.atan2(ARENA.marginY - 3 - body.y, middle - body.x), glance };
  }
  if (plan.mode === "walk") {
    const dx = plan.x - body.x;
    const dy = plan.y - body.y;
    const distance = Math.hypot(dx, dy) || 1;
    // easing in to a stop, as people do
    return { plan, heading: { x: dx / distance, y: dy / distance }, pace: plan.pace * Math.min(1, 0.45 + distance / 6), face: null, glance: false };
  }
  const other = plan.other ? others.find((item) => item.id === plan.other) : undefined;
  if (plan.mode === "follow" && other) {
    const dx = other.x - body.x;
    const dy = other.y - body.y;
    const distance = Math.hypot(dx, dy) || 1;
    // a step or two behind, keeping up but never running
    if (distance > 4.2) return { plan, heading: { x: dx / distance, y: dy / distance }, pace: Math.min(1, 0.6 + (distance - 4.2) / 8), face: null, glance: false };
    return { plan, heading: { x: 0, y: 0 }, pace: 0, face: Math.atan2(dy, dx), glance: false };
  }
  // standing: at someone, or looking around for the second half of the wait
  const face = other ? Math.atan2(other.y - body.y, other.x - body.x) : null;
  const glance = !other && now - plan.since > (plan.until - plan.since) * 0.45;
  return { plan, heading: { x: 0, y: 0 }, pace: 0, face, glance };
}

function angleDifference(a: number, b: number): number {
  let difference = Math.abs(a - b) % (Math.PI * 2);
  if (difference > Math.PI) difference = Math.PI * 2 - difference;
  return difference;
}

/**
 * Where a thumb's punch is thrown from. Its phone draws its own body a trip ahead of the room (client
 * predict.ts), and the blow lands there as it lands here: so the body is taken as much further on, the way
 * its stick goes. (Or a quick turn and a punch that hit on the phone hit nobody here: the shorter the
 * wind-up, the less of the turn the room had come round.)
 */
function asItsPhoneHasIt(body: Character, stick: Vector, speed: number, drift: number, top: number): { x: number; y: number; facing: number } {
  let { x, y, facing, velocity } = body;
  for (let left = body.attackBack ?? 0; left > 0; left -= SIMULATION_STEP_MS) {
    const dt = Math.min(left, SIMULATION_STEP_MS) / 1_000;
    velocity = steerVelocity(velocity, { x: stick.x * speed + drift, y: stick.y * speed }, dt, PLAYER_ACCELERATION, PLAYER_BRAKING);
    x = edgeX(body, x + velocity.x * dt);
    y = bounded(y + velocity.y * dt, top, ARENA.height - ARENA.marginY);
    if (Math.hypot(velocity.x, velocity.y) > 0.65) facing = turnToward(facing, Math.atan2(velocity.y, velocity.x), TURN_RATE * dt);
  }
  return { x, y, facing };
}

/** Down on the floor (tagged, or knocked over): nobody can hit them there. One dizzy from a wrong punch of their own is on their feet, and anybody can. */
export const isDown = (body: Pick<Character, "stunnedUntil" | "dizzyUntil">, now: number): boolean => now < body.stunnedUntil && now >= (body.dizzyUntil ?? 0);

/** Dizzy from a wrong punch, for every screen to see (a passer-by's as well as a player's: it gives nobody away). */
export const isDizzy = (body: Pick<Character, "pose" | "dizzyUntil">, now: number): boolean => body.pose === "stunned" && now < (body.dizzyUntil ?? 0);

/** Whom a punch thrown from there would hit: the nearest on their feet in front of it. */
function punchTarget(state: MatchState, attacker: Character, now: number, drill = false, thrown: { x: number; y: number; facing: number } = attacker) {
  let nearest: Character | undefined;
  let range = PUNCH_RANGE;
  for (const body of state.characters) {
    if (body === attacker || body.gone || isDown(body, now) || body.hideAt !== null || (drill && body.kind !== "player") || proof(body, now)) continue;
    const dx = body.x - thrown.x;
    const dy = body.y - thrown.y;
    if (Math.abs(dx) > range || Math.abs(dy) > range) continue;
    const distance = reachTo(thrown, body);
    if (distance === null || distance > range || (nearest && distance === range)) continue;
    nearest = body;
    range = distance;
  }
  return nearest;
}

/** How far away a body is, if a punch thrown from here, facing this way, would reach it; null if it wouldn't. */
export function reachTo(attacker: { x: number; y: number; facing: number }, body: { x: number; y: number }): number | null {
  const dx = body.x - attacker.x;
  const dy = body.y - attacker.y;
  const distance = Math.hypot(dx, dy);
  if (distance > PUNCH_RANGE || angleDifference(Math.atan2(dy, dx), attacker.facing) > PUNCH_ARC / 2) return null;
  return distance;
}

function startCrowdPunch(state: MatchState, now: number, elapsed: number) {
  if (state.warmUp || state.mode === "statues") return;
  if (state.phase !== "playing" || state.overtimeAt !== undefined || now - state.startedAt < 8_000 || state.endsAt - now <= 10_000) return;
  if (momentAt(state, now) || momentAt(state, now + PUNCH_WINDUP_MS)) return;
  const since = (body: Character) => now - (body.lastCrowdPunchAt ?? -Infinity);
  if (state.characters.some(body => since(body) < CROWD_PUNCH_GAP_MS)) return;
  const ready = state.characters.filter(body =>
    body.kind === "npc" && !body.gone && now >= body.stunnedUntil && body.decoyAt == null &&
    body.attackResolveAt === null && since(body) >= CROWD_PUNCH_REST_MS &&
    !leavingNow(state, body, now) && punchTarget(state, body, now)
  );
  if (!ready.length) return;
  // Split the chance across just those in reach. About a third of the round is
  // unavailable (opening, finish, moments and empty arcs). The gap counts toward the wait.
  // (by how long this step was: a punch's own steps come between two of the room's)
  const chance = elapsed / (CROWD_PUNCH_EVERY_MS * 2 / 3 - CROWD_PUNCH_GAP_MS) / ready.length;
  for (const body of ready) {
    const random = seeded(state.seed ^ Math.imul(idHash(body.id), 7919) ^ (now - state.startedAt));
    if (random() >= chance) continue;
    const { from, behind } = asFromAPhone(state, now, random);
    body.lastCrowdPunchAt = now;
    body.attackFrom = from;
    body.attackResolveAt = from + PUNCH_WINDUP_MS - givenBack(behind);
    body.attackResolved = false;
    return;
  }
}

/** A punch has hit a passer-by, or someone who looked like one: whoever threw it stands there dizzy, and their fist is sore (SORE_MS). */
function wrongPunch(state: MatchState, attacker: Character, now: number): void {
  const dizzy = state.warmUp ? DIZZY_WARM_MS : DIZZY_MS;
  attacker.stunnedUntil = now + dizzy;
  attacker.dizzyUntil = attacker.stunnedUntil;
  attacker.velocity = { x: 0, y: 0 };
  attacker.recoil = { x: -Math.cos(attacker.facing) * 8, y: -Math.sin(attacker.facing) * 8 };
  attacker.pose = "stunned";
  if (attacker.kind !== "player") return;
  attacker.fouls++;
  // (they can't walk now, so it isn't standing about: modes.ts, the sneeze)
  if (attacker.restAt) attacker.restAt = { ...attacker.restAt, at: attacker.restAt.at + dizzy };
  // (with the dumpling in their hands its fuse is price enough: they have to be rid of it)
  if (state.warmUp || (state.hot && state.hot.holder === attacker.ownerId)) return;
  const crowded = state.characters.filter((body) => body.kind === "player").length >= SORE_CROWDED.from;
  const { moreMs, mostMs, latelyMs } = crowded ? SORE_CROWDED : { moreMs: SORE_MORE_MS, mostMs: SORE_MOST_MS, latelyMs: SORE_LATELY_MS };
  const lately = (attacker.wrongAt ?? []).filter((at) => now - at < latelyMs);
  attacker.wrongAt = [...lately, now];
  attacker.cooldownUntil = Math.max(attacker.cooldownUntil, now + Math.min(mostMs, SORE_MS + moreMs * lately.length));
}

function resolvePunch(state: MatchState, attacker: Character, now: number, thrown: { x: number; y: number; facing: number }): void {
  // in the theatre's drill everyone is punching: a player's punch then goes through the passers-by
  const moment = momentAt(state, now);
  const drill = moment?.kind === "drill" && now >= moment.startsAt + DRILL_WINDOW[0] && now <= moment.startsAt + DRILL_WINDOW[1];
  const target = punchTarget(state, attacker, now, drill, thrown);
  // a trickster's punch is a feint: it lands on nobody (they can't score, or knock a player down to
  // give them away), and on every screen it looks like any punch that hit nothing
  if (attacker.kind === "trickster") {
    if (!drill) addEvent(state, "swing", attacker.ownerId, null);
    return;
  }
  if (!target) {
    // (a punch thrown with the drill is one of the crowd's: not a miss)
    if (drill || attacker.kind === "npc") return;
    attacker.swings = (attacker.swings ?? 0) + 1;
    addEvent(state, "swing", attacker.ownerId, null);
    return;
  }
  state.commotions = [...(state.commotions ?? []), { x: target.x, y: target.y, at: now, who: target.id }];
  if (target.kind === "trickster" && attacker.kind !== "npc") {
    // a trickster drew the punch: it goes down as a passer-by would, the puncher is stunned as for a
    // passer-by, and the trickster gets up somewhere else (like a tagged player) to fool someone again
    target.fooled = (target.fooled ?? 0) + 1;
    target.scoredAt = now;
    target.stunnedUntil = now + STUN_MS;
    target.dizzyUntil = undefined;
    target.hideAt = now + STUN_MS;
    target.blendUntil = 0;
    target.attackResolveAt = null;
    target.attackResolved = false;
    target.velocity = { x: 0, y: 0 };
    target.recoil = { x: Math.cos(thrown.facing) * 12, y: Math.sin(thrown.facing) * 12 };
    target.pose = "stunned";
    wrongPunch(state, attacker, now);
    addEvent(state, "fooled", attacker.ownerId, target.ownerId);
    return;
  }
  if (target.kind === "npc" || attacker.kind === "npc") {
    target.blendUntil = 0;
    target.attackResolveAt = null;
    target.attackResolved = false;
    target.decoyAt = null;
    target.stunnedUntil = now + STUN_MS;
    target.dizzyUntil = undefined;
    target.velocity = { x: 0, y: 0 };
    target.recoil = { x: Math.cos(thrown.facing) * 12, y: Math.sin(thrown.facing) * 12 };
    target.pose = "stunned";
    if (target.kind === "npc") target.plan = restingPlan(target.x, target.y);
    wrongPunch(state, attacker, now);
    addEvent(state, "foul", attacker.ownerId, target.ownerId);
    return;
  }
  if (state.mode && state.mode !== "classic") return modePunch(state, attacker, target, now, thrown.facing);
  attacker.score++;
  attacker.scoredAt = now;
  target.tagged++;
  // (the results say who spotted whom; the tagged player's phone, for a moment, who it was)
  const hunter = attacker.ownerId!;
  const hunted = target.ownerId!;
  const theirs = state.spottedBy?.[hunted] ?? {};
  state.spottedBy = { ...state.spottedBy, [hunted]: { ...theirs, [hunter]: (theirs[hunter] ?? 0) + 1 } };
  state.taggers = { ...state.taggers, [hunted]: { by: hunter, body: state.characters.indexOf(attacker), until: now + TAGGER_SHOWN_MS } };
  target.stunnedUntil = now + STUN_MS;
  target.dizzyUntil = undefined;
  target.hideAt = now + STUN_MS;
  target.blendUntil = 0;
  target.attackResolveAt = null;
  target.attackResolved = false;
  target.velocity = { x: 0, y: 0 };
  target.recoil = { x: Math.cos(thrown.facing) * 17, y: Math.sin(thrown.facing) * 17 };
  target.pose = "stunned";
  addEvent(state, "tag", attacker.ownerId, target.ownerId);
  // the announcer: the tagger's run grows, the tagged player's ends (a shutdown, if it was one)
  const run = state.runs?.[hunter] ?? NO_RUN;
  const ended = state.runs?.[hunted] ?? NO_RUN;
  const streak = run.streak + 1;
  const tags = Math.max(run.tags ?? 0, run.streak) + 1;
  state.runs = {
    ...state.runs,
    [hunter]: { streak, best: Math.max(run.best, streak), tags },
    [hunted]: { ...ended, streak: 0 }
  };
  const tagged = state.events[state.events.length - 1];
  tagged.call = tagCall(streak, tags, !state.firstBlood);
  if (ended.streak >= SHUTDOWN_FROM) tagged.ended = ended.streak;
  state.firstBlood ??= hunter;
  if (attacker.score >= (state.scoreToWin === undefined ? SCORE_TO_WIN : state.scoreToWin ?? Infinity)) {
    state.phase = "over";
    state.winnerId = attacker.ownerId;
    addEvent(state, "over", attacker.ownerId, target.ownerId);
  }
}

/** A passer-by on its way out at the end of a round (leavesAt). */
function leavingNow(state: MatchState, character: Character, now: number): boolean {
  if (character.kind !== "npc" || (state.mode && state.mode !== "classic")) return false;
  const at = leavesAt(state, character.id);
  return at !== null && now >= at;
}

/**
 * A tagged player gets up as a passer-by and carries on in a passer-by's body far away: the two
 * swap who they are, and every body stays where it is, so no screen shows anyone jump. The new body
 * is picked from the passers-by at least HIDE_AWAY_DISTANCE from whoever tagged them (else the
 * farthest one), by the round's seed.
 */
function hideAway(state: MatchState, index: number, now: number): void {
  const tagged = state.characters[index];
  const tag = [...state.events].reverse().find((event) => (event.t === "tag" || event.t === "fooled") && event.target === tagged.ownerId);
  const hunter = tag?.actor ? characterForOwner(state, tag.actor) : undefined;
  const npcs = state.characters
    .map((character, at) => ({ character, at }))
    .filter(({ character }) => character.kind === "npc" && !character.gone && now >= character.stunnedUntil && character.attackResolveAt === null && !leavingNow(state, character, now) && character.x >= 0 && character.x <= ARENA.width);
  // (the other modes: 木头人 sends them back, or leaves them where they are; the rest away from where they are)
  const sent = state.mode && state.mode !== "classic" ? modeAway(state, index, npcs) : -1;
  if (sent === NOT_YET) return;
  tagged.backTo = undefined;
  if (sent === index || (sent < 0 && npcs.length === 0)) {
    tagged.hideAt = null;
    return;
  }
  const from = state.mode && state.mode !== "classic" ? tagged : hunter ?? tagged;
  const distance = (character: Character) => Math.hypot(character.x - from.x, character.y - from.y);
  const far = npcs.filter(({ character }) => distance(character) >= HIDE_AWAY_DISTANCE);
  let pick = sent;
  if (pick < 0 && far.length > 0) {
    const random = seeded(state.seed + state.nextEventId * 7919 + index);
    pick = far[Math.floor(random() * far.length)].at;
  } else if (pick < 0) pick = npcs.reduce((best, item) => distance(item.character) > distance(best.character) ? item : best).at;
  const body = state.characters[pick];
  slipInto(tagged, body);
  addEvent(state, "hide", body.ownerId, null);
}

/** Two bodies swap who they are; each stays where it is. */
export function slipInto(from: Character, to: Character): void {
  const record = from as unknown as Record<string, unknown>;
  const other = to as unknown as Record<string, unknown>;
  for (const field of IDENTITY) {
    const held = record[field];
    record[field] = other[field];
    other[field] = held;
  }
  to.hideAt = null;
}

/** A firecracker bangs: everyone on their feet inside its blast is knocked down and away, and the crowd looks. */
function blast(state: MatchState, cracker: Cracker, now: number): void {
  const victims: string[] = [];
  let anyone = false;
  for (const body of state.characters) {
    const dx = body.x - cracker.x;
    const dy = body.y - cracker.y;
    const distance = Math.hypot(dx, dy);
    if (body.gone || distance >= BLAST_RADIUS || isDown(body, now) || body.hideAt !== null) continue;
    anyone = true;
    const angle = distance < 0.05 ? ((idHash(body.id) % 628) / 100) - Math.PI : Math.atan2(dy, dx);
    const force = 9 + 9 * (1 - distance / BLAST_RADIUS);
    body.stunnedUntil = now + STUN_MS;
    body.dizzyUntil = undefined;
    body.velocity = { x: 0, y: 0 };
    body.recoil = { x: Math.cos(angle) * force, y: Math.sin(angle) * force };
    body.pose = "stunned";
    body.attackResolveAt = null;
    body.attackResolved = false;
    body.biteStall = -1;
    if (body.kind === "npc") body.plan = restingPlan(body.x, body.y);
    else {
      body.blendUntil = 0;
      body.blasted = (body.blasted ?? 0) + 1;
      if (body.ownerId) victims.push(body.ownerId);
    }
  }
  // (the smoke draws looks, like a knockdown, from everyone around)
  state.commotions = [...(state.commotions ?? []), { x: cracker.x, y: cracker.y, at: now, who: "" }];
  if (anyone) addEvent(state, "blast", null, null, { targets: victims });
}

/**
 * The seawall's bike comes through: everyone on their feet in its path, between where its front wheel
 * was and where it is now, is knocked down, thrown off its line the way it was going.
 */
function runOver(state: MatchState, ride: BikeRide, from: number, to: number, now: number): void {
  const reach = CHARACTER_COLLISION_DIAMETER / 2;
  const low = Math.min(from, to) - reach;
  const high = Math.max(from, to) + reach;
  const victims: string[] = [];
  let anyone = false;
  for (const body of state.characters) {
    const side = body.y - ride.y;
    if (body.gone || Math.abs(side) >= BIKE_REACH || body.x < low || body.x > high || isDown(body, now) || body.hideAt !== null) continue;
    anyone = true;
    body.stunnedUntil = now + STUN_MS;
    body.dizzyUntil = undefined;
    body.velocity = { x: 0, y: 0 };
    body.recoil = { x: ride.dir * 10, y: sideOf(body.id, side) * 12 };
    body.pose = "stunned";
    body.attackResolveAt = null;
    body.attackResolved = false;
    body.biteStall = -1;
    if (body.kind === "npc") body.plan = restingPlan(body.x, body.y);
    else {
      body.blendUntil = 0;
      body.biked = (body.biked ?? 0) + 1;
      if (body.ownerId) victims.push(body.ownerId);
    }
    // (everyone around looks)
    state.commotions = [...(state.commotions ?? []), { x: body.x, y: body.y, at: now, who: body.id }];
  }
  if (anyone) addEvent(state, "bike", null, null, { targets: victims });
}

/** A push or a stagger keeps a body inside the edges, except one already past them: a passer-by
 * walking off at the end of a round keeps going rather than snapping back to the edge. */
function edgeX(body: Character, x: number): number {
  return bounded(x, Math.min(ARENA.marginX, body.x), Math.max(ARENA.width - ARENA.marginX, body.x));
}

function resolveCrowdCollisions(characters: Character[], top: number = ARENA.marginY): void {
  const diameter = CHARACTER_COLLISION_DIAMETER;
  for (let pass = 0; pass < 2; pass++) {
    for (let first = 0; first < characters.length; first++) {
      const a = characters[first];
      if (a.gone) continue;
      for (let second = first + 1; second < characters.length; second++) {
        const b = characters[second];
        if (b.gone) continue;
        let dx = a.x - b.x;
        let dy = a.y - b.y;
        let distance = Math.hypot(dx, dy);
        if (distance >= diameter) continue;
        if (distance < 0.0001) {
          dx = a.id < b.id ? 1 : -1;
          dy = 0;
          distance = 0;
        } else {
          dx /= distance;
          dy /= distance;
        }
        const correction = (diameter - distance) * 0.5;
        a.x = edgeX(a, a.x + dx * correction);
        a.y = bounded(a.y + dy * correction, top, ARENA.height - ARENA.marginY);
        b.x = edgeX(b, b.x - dx * correction);
        b.y = bounded(b.y - dy * correction, top, ARENA.height - ARENA.marginY);
        const closing = (a.velocity.x - b.velocity.x) * dx + (a.velocity.y - b.velocity.y) * dy;
        if (closing < 0) {
          const impulse = -closing * BUMP;
          a.velocity.x += dx * impulse;
          a.velocity.y += dy * impulse;
          b.velocity.x -= dx * impulse;
          b.velocity.y -= dy * impulse;
        }
      }
    }
  }
}

function bounded(value: number, low: number, high: number): number {
  return Math.max(low, Math.min(high, value));
}

function turnToward(current: number, target: number, maxStep: number): number {
  const turn = Math.atan2(Math.sin(target - current), Math.cos(target - current));
  return current + bounded(turn, -maxStep, maxStep);
}

function metroDrift(startedAt: number, now: number): number {
  // (still while everyone gets ready)
  if (now < startedAt) return 0;
  const phase = (now - startedAt) % 12_000;
  if (phase < 2_600) return 4.5;
  if (phase >= 6_000 && phase < 8_600) return -4.5;
  return 0;
}

export function environmentalDrift(arena: ArenaId, startedAt: number, now: number): Vector {
  return { x: arena === "metro" ? metroDrift(startedAt, now) : 0, y: 0 };
}

export function advanceMatch(state: MatchState, now: number, inputs: Record<string, Vector>): MatchState {
  if (state.phase !== "playing") return state;
  const next: MatchState = {
    ...state,
    lastTickAt: now,
    characters: state.characters.map((character) => ({
      ...character,
      velocity: { ...(character.velocity ?? { x: 0, y: 0 }) },
      recoil: { ...character.recoil }
    })),
    events: [...state.events],
    commotions: (state.commotions ?? []).filter((fuss) => now - fuss.at < COMMOTION_MS)
  };
  const dt = bounded(now - state.lastTickAt, 0, 120) / 1_000;
  // (a power cut, if the level has them: as if someone had pulled a switch, once nothing else is on)
  if (state.cuts && now >= Math.max(state.startedAt + state.cuts / 2, (state.pull?.at ?? -Infinity) + state.cuts) && !momentAt(state, now)) next.pull = { box: -1, at: now, by: "" };
  const laneDrift = driftAt(state, now).x;
  // while the busker plays, anyone standing still dances (players too: it's how they blend in)
  const moment = momentAt(state, now);
  const dancing = moment?.kind === "dance";
  // the drill's call: every passer-by throws its punch (nearly together)
  const drillGo = moment?.kind === "drill" ? moment.startsAt + DRILL_GO_MS : null;
  const lines = drillGo === null ? [] : Object.values(state.behind ?? {});
  // the night market's firecrackers: thrown at the crowd as the moment begins; one banging since the
  // last tick knocks down everyone still inside its blast
  if (moment?.kind === "crackers") {
    if (!next.crackers?.length || next.crackers[0].landsAt < moment.startsAt) next.crackers = throwCrackers(next.characters, next.seed, next.startedAt, moment.startsAt);
    for (const cracker of next.crackers) {
      if (cracker.bangsAt > state.lastTickAt && cracker.bangsAt <= now) blast(next, cracker, now);
    }
  } else if (next.crackers?.length) next.crackers = [];
  // the seawall's bike: anyone still in its path as its front wheel comes through goes down
  if (moment?.kind === "bike") {
    const ride = rideBike(next.seed, next.startedAt, moment.startsAt);
    runOver(next, ride, bikeX(ride, Math.max(state.lastTickAt, moment.startsAt)), bikeX(ride, now), now);
  }
  // tagged players who are back on their feet slip into the crowd first
  next.characters.forEach((character, index) => {
    if (character.kind !== "npc" && character.hideAt !== null && now >= character.hideAt) hideAway(next, index, now);
  });
  const mode = next.mode ?? "classic";
  const top = topOf(mode);
  if (mode !== "classic") modeTick(next, now - Math.max(state.lastTickAt, state.startedAt), now);
  for (const character of next.characters) {
    if (character.gone) continue;
    if (now < character.stunnedUntil) {
      character.x = edgeX(character, character.x + character.recoil.x * dt);
      character.y = bounded(character.y + character.recoil.y * dt, top, ARENA.height - ARENA.marginY);
      character.velocity = { x: 0, y: 0 };
      const drag = Math.exp(-dt * 6);
      character.recoil.x *= drag;
      character.recoil.y *= drag;
      character.pose = "stunned";
      continue;
    }
    character.recoil = { x: 0, y: 0 };
    let rawInput: Vector;
    let pace = 1;
    let step: CrowdStep | null = null;
    // a passer-by throwing a punch at nothing (someone's distraction) stands where it is to throw it
    const decoying = character.decoyAt !== null && character.decoyAt !== undefined && now < character.decoyAt + DECOY_MS;
    if (character.decoyAt !== null && character.decoyAt !== undefined && !decoying) character.decoyAt = null;
    if (character.kind === "npc") {
      step = crowdStep(character, state.characters, state, now);
      character.plan = step.plan;
      rawInput = decoying ? { x: 0, y: 0 } : step.heading;
      pace = step.pace;
    } else rawInput = inputs[character.ownerId ?? ""] ?? { x: 0, y: 0 };
    // (木头人: sent back to the start with nobody there to get up in: off they go by themselves)
    const round = mode === "statues" && character.kind !== "npc" && character.hideAt !== null && now >= character.hideAt ? goRound(next, character, now) : null;
    if (round) rawInput = round;
    const vector = normalizeVector(rawInput);
    const blended = character.kind !== "npc" && now < character.blendUntil;
    const usual = characterMaxSpeed(character, state.arena, now) * pace;
    const speed = round ? PLAYER_SPEED : mode === "classic" || character.kind === "npc" ? usual : modeSpeed(next, character.ownerId, usual);
    const separation = crowdSeparationVelocity(character, state.characters);
    const desired = { x: vector.x * speed + laneDrift + separation.x, y: vector.y * speed + separation.y };
    const desiredSpeed = Math.hypot(desired.x, desired.y);
    const speedLimit = speed + Math.abs(laneDrift);
    if (desiredSpeed > speedLimit) {
      desired.x *= speedLimit / desiredSpeed;
      desired.y *= speedLimit / desiredSpeed;
    }
    character.velocity = steerVelocity(
      character.velocity ?? { x: 0, y: 0 },
      desired,
      dt,
      character.kind === "npc" ? NPC_ACCELERATION : PLAYER_ACCELERATION,
      PLAYER_BRAKING
    );
    const moveX = character.velocity.x;
    const moveY = character.velocity.y;
    const moving = Math.hypot(moveX, moveY) > 0.65;
    // (moving on the floor, not just carried by the walkway)
    const walking = Math.hypot(moveX - laneDrift, moveY) > 0.65;
    // a passer-by standing still turns (gently) to what it's looking at, even while the crowd jostles it
    const looking = step !== null && step.face !== null && step.heading.x === 0 && step.heading.y === 0;
    if (looking) character.facing = turnToward(character.facing, step!.face!, TURN_RATE * 0.45 * dt);
    else if (moving) character.facing = turnToward(character.facing, Math.atan2(moveY, moveX), TURN_RATE * dt);
    const nextX = character.x + moveX * dt;
    const nextY = character.y + moveY * dt;
    // (walking off at the end of a round: past the sides, and gone once out of the picture)
    // (a body already past an edge and not leaving this tick, stopped by a moment, stays where it is)
    character.x = step?.leaving || (round && round.x > 0) ? bounded(nextX, -EXIT_PAST - 2, ARENA.width + EXIT_PAST + 2) : edgeX(character, nextX);
    // (木头人: off the far side, and on again from the near one)
    if (mode === "statues" && character.kind === "npc") character.x = comeRound(character.x);
    else if (step?.leaving && (character.x <= -EXIT_PAST || character.x >= ARENA.width + EXIT_PAST)) {
      character.gone = true;
      character.velocity = { x: 0, y: 0 };
    }
    character.y = bounded(nextY, top, ARENA.height - ARENA.marginY);
    if (character.x !== nextX) character.velocity.x = 0;
    if (character.y !== nextY) character.velocity.y = 0;
    // (a player standing at a stall tastes it however the crowd jostles them: it's the stick that counts)
    if (character.kind === "player" && mode === "classic" && next.phase === "playing" && !next.warmUp && !gettingReady(next, now)) taste(next, character, Math.hypot(vector.x, vector.y) > 0.2, now);
    if (character.attackResolveAt !== null && now < character.attackResolveAt && now >= (character.attackFrom ?? 0)) character.pose = "windup";
    else if (character.attackResolveAt !== null && !character.attackResolved && now >= character.attackResolveAt) {
      character.attackResolved = true;
      character.pose = "punch";
      resolvePunch(next, character, now, character.attackBack ? asItsPhoneHasIt(character, vector, speed, laneDrift, top) : character);
    } else if (character.attackResolved && character.attackResolveAt !== null && now <= character.attackResolveAt + PUNCH_OUT_MS) character.pose = "punch";
    else if (decoying) character.pose = now < (character.attackFrom ?? 0) ? "idle" : now < character.decoyAt! + PUNCH_WINDUP_MS ? "windup" : now <= character.decoyAt! + PUNCH_WINDUP_MS + PUNCH_OUT_MS ? "punch" : "idle";
    else if (character.kind === "npc" && drillGo !== null && now >= drillGo + drillLag(character.id) && now <= drillGo + drillLag(character.id) + PUNCH_WINDUP_MS + PUNCH_OUT_MS) {
      // (each as if from one of the phones here, like any punch)
      const back = lines.length ? givenBack(lines[idHash(character.id) % lines.length]) : 0;
      character.pose = now < drillGo + drillLag(character.id) + PUNCH_WINDUP_MS - back ? "windup" : "punch";
    }
    else if (dancing && !walking) character.pose = "dance";
    else if (blended) character.pose = "glance";
    else if (moving) character.pose = "walk";
    else if (step?.glance) character.pose = "glance";
    else character.pose = "idle";
    if (character.attackResolved && character.attackResolveAt !== null && now > character.attackResolveAt + PUNCH_OUT_MS) {
      character.attackResolveAt = null;
      character.attackResolved = false;
    }
  }
  resolveCrowdCollisions(next.characters, top);
  startCrowdPunch(next, now, dt * 1_000);
  if (mode !== "classic") {
    modeAfter(next, inputs, now - Math.max(state.lastTickAt, state.startedAt), now);
    if (next.phase === "playing" && now >= next.endsAt) modeTimeUp(next, now);
    return next;
  }
  // time up in a knockout's stage with a dead tie across its cut: overtime, until the tie breaks
  if (next.phase === "playing" && now >= next.endsAt && next.cut !== undefined && next.overtimeAt === undefined && deadTie(next, cutNow(next))) {
    next.overtimeAt = next.endsAt;
    addEvent(next, "overtime", null, null);
  }
  const overtimeUp = next.overtimeAt === undefined || now >= next.overtimeAt + (next.overtimeMs ?? OVERTIME_MS) || !deadTie(next, cutNow(next));
  if (next.phase === "playing" && now >= next.endsAt && overtimeUp) {
    const players = next.characters.filter((character) => character.kind === "player");
    const maxScore = Math.max(...players.map((player) => player.score));
    const winners = players.filter((player) => player.score === maxScore);
    next.winnerId = winners.length === 1 && maxScore > 0 ? winners[0].ownerId : null;
    next.phase = "over";
    addEvent(next, "over", next.winnerId, null);
  }
  return next;
}

/**
 * The side quest, in every place: a player standing at a spot they haven't done yet does it after a
 * moment (the night market's stall is tasted, the seawall's photo taken, the train door waited at, the
 * lantern lit): it lights up on every screen (only a player's does that). All four is a feast: 2
 * points, and they can start again.
 */
function taste(state: MatchState, body: Character, steering: boolean, now: number): void {
  const stall = !steering && now >= body.stunnedUntil && body.hideAt === null ? stallAt(body.x, body.y) : -1;
  if (stall < 0 || (body.bites ?? 0) & (1 << stall)) {
    body.biteStall = -1;
    return;
  }
  if (body.biteStall !== stall) {
    body.biteStall = stall;
    body.biteSince = now;
    return;
  }
  if (now - body.biteSince < BITE_MS) return;
  body.biteStall = -1;
  body.bites = (body.bites ?? 0) | (1 << stall);
  body.snacks = (body.snacks ?? 0) + 1;
  addEvent(state, "bite", body.ownerId, null, { stall });
  if (body.bites !== ALL_STALLS) return;
  body.bites = 0;
  body.feasts = (body.feasts ?? 0) + 1;
  body.score += FEAST_POINTS;
  body.scoredAt = now;
  addEvent(state, "feast", body.ownerId, null);
  if (body.score >= (state.scoreToWin === undefined ? SCORE_TO_WIN : state.scoreToWin ?? Infinity)) {
    state.phase = "over";
    state.winnerId = body.ownerId;
    addEvent(state, "over", body.ownerId, null);
  }
}

/** A level (room/levels.ts) ends the moment it's won or lost: `winner` has done it (null: they haven't). */
export function callRound(state: MatchState, winner: string | null): MatchState {
  if (state.phase !== "playing") return state;
  const next: MatchState = { ...state, phase: "over", winnerId: winner, events: [...state.events], ...(state.hot ? { hot: { ...state.hot, holder: null, nextAt: null } } : {}) };
  addEvent(next, "over", winner, null);
  return next;
}

/**
 * The next moment a punch begins or lands, whoever's it is (a distraction's too), or null: the room takes a
 * step and shows it right then, where it used to wait for its next step, up to 50 ms. (Not in the theatre's
 * drill, where the whole crowd punches together: a frame of its own would point at the one who isn't in it.)
 */
export function nextPunch(state: MatchState): number | null {
  if (state.phase !== "playing" || momentAt(state, state.lastTickAt)?.kind === "drill") return null;
  const { lastTickAt } = state;
  let next: number | null = null;
  const soonest = (at: number) => {
    if (at > lastTickAt && (next === null || at < next)) next = at;
  };
  for (const body of state.characters) {
    if (body.attackResolveAt !== null && !body.attackResolved) {
      soonest(body.attackFrom ?? 0);
      soonest(body.attackResolveAt);
    } else if (typeof body.decoyAt === "number") {
      soonest(body.attackFrom ?? 0);
      soonest(body.decoyAt + PUNCH_WINDUP_MS);
    }
  }
  return next;
}

export function nextMatchWake(state: MatchState): number | null {
  if (state.phase !== "playing") return null;
  // (in overtime the clock's end is behind it: its cap is the next deadline)
  const end = state.overtimeAt !== undefined ? state.overtimeAt + (state.overtimeMs ?? OVERTIME_MS) : state.endsAt;
  return Math.min(end, state.lastTickAt + SIMULATION_STEP_MS, nextPunch(state) ?? Infinity);
}

/**
 * The way back for whoever's out of 淘汰挑战赛 (2026-12-30, for a whole table: after its first stage half of fifteen are
 * tricksters, and it goes on for eight minutes more): a stage's last place that goes through is for whichever
 * trickster drew the most punches in it, if any of them drew one. Who has it as things stand: the most drawn, then
 * whoever had that many first, then a flip of the seed's.
 */
export function wildCard(state: Pick<MatchState, "characters" | "seed" | "wild">): string | null {
  if (!state.wild) return null;
  let best: Character | null = null;
  for (const body of state.characters) {
    if (body.kind !== "trickster" || !body.fooled || !state.wild.includes(body.ownerId ?? "")) continue;
    const ahead = !best ? 1 : body.fooled - best.fooled! || (best.scoredAt ?? 0) - (body.scoredAt ?? 0) || idHash(best.ownerId + ":" + state.seed) - idHash(body.ownerId + ":" + state.seed);
    if (ahead > 0) best = body;
  }
  return best && best.ownerId;
}

/** How many of its own players a stage lets through as things stand: one fewer once a trickster has a place. */
export const cutNow = (state: Pick<MatchState, "characters" | "seed" | "wild" | "cut" | "keep">): number => (state.keep ?? state.cut ?? 1) - (wildCard(state) ? 1 : 0);

/**
 * Whether a round's players at its cut (the last one through and the first one not) are a dead tie:
 * the same points, the same times spotted, their last points at the same moment (or none). Only a coin
 * flip would part them; a knockout plays overtime instead.
 */
export function deadTie(state: Pick<MatchState, "characters">, cut: number): boolean {
  const order = state.characters
    .filter((character) => character.kind === "player" && character.ownerId)
    .sort((a, b) => b.score - a.score || a.tagged - b.tagged || (a.scoredAt ?? Infinity) - (b.scoredAt ?? Infinity));
  if (cut < 1 || order.length <= cut) return false;
  const last = order[cut - 1];
  const first = order[cut];
  return last.score === first.score && last.tagged === first.tagged && (last.scoredAt ?? Infinity) === (first.scoredAt ?? Infinity);
}

/**
 * The round's penalty: whoever was spotted (tagged) the most takes one sip, everyone tied with them
 * too. A round where nobody got spotted at all: the whole table drinks.
 */
export interface RoundPenalty {
  kind: "sip" | "everyone";
  /** the players it lands on (owner ids); empty for everyone */
  who: string[];
  /** how many times they were spotted */
  times: number;
}

/** The round's nicknames, from what each player did (each gets one at most, the first that fits). */
export type AwardKey = "double" | "triple" | "quadra" | "penta" | "trickster" | "eagleEye" | "foodie" | "ghost" | "friendlyFire" | "airPunch" | "punchingBag";

export function roundAwards(state: Pick<MatchState, "characters" | "runs">): { owner: string; award: AwardKey }[] {
  const players = state.characters.filter((character) => character.kind === "player" && character.ownerId);
  const given = new Map<string, AwardKey>();
  // (a double kill or better is a title of its own, ahead of the rest: the best run of tags this round)
  for (const player of players) {
    const best = state.runs?.[player.ownerId!]?.best ?? 0;
    if (best >= 2) given.set(player.ownerId!, (["double", "triple", "quadra", "penta"] as const)[Math.min(best, 5) - 2]);
  }
  const most = (value: (player: Character) => number, least: number, award: AwardKey, among = players) => {
    const top = Math.max(0, ...among.map(value));
    if (top < least) return;
    for (const player of among) if (value(player) === top && !given.has(player.ownerId!)) given.set(player.ownerId!, award);
  };
  // (a knockout's titles: whoever drew the most punches as a trickster, after going out or having come
  // during it; one who only ever was a trickster can have this title and no other)
  const tricksters = state.characters.filter((character) => character.kind !== "npc" && character.ownerId);
  most((player) => player.fooled ?? 0, 1, "trickster", tricksters);
  // (spotting: the points from tags, not from the night market's stalls)
  most((player) => player.score - (player.feasts ?? 0) * FEAST_POINTS, 1, "eagleEye");
  most((player) => player.snacks ?? 0, 3, "foodie");
  for (const player of players) if (player.tagged === 0 && player.fouls === 0 && !given.has(player.ownerId!)) given.set(player.ownerId!, "ghost");
  most((player) => player.fouls, 1, "friendlyFire");
  most((player) => player.swings ?? 0, 2, "airPunch");
  most((player) => player.tagged, 2, "punchingBag");
  const order: AwardKey[] = ["penta", "quadra", "triple", "double", "trickster", "eagleEye", "foodie", "ghost", "friendlyFire", "airPunch", "punchingBag"];
  return tricksters
    .filter((player) => given.has(player.ownerId!))
    .map((player) => ({ owner: player.ownerId!, award: given.get(player.ownerId!)! }))
    .sort((a, b) => order.indexOf(a.award) - order.indexOf(b.award));
}

/**
 * A round's players, best first, by owner: the most points, then the least spotted, then whoever got
 * their last point first, then a coin flip from the round's seed (a knockout's stages go by this).
 */
export function stageRanking(state: MatchState): string[] {
  if (state.mode && state.mode !== "classic") return modeRanking(state);
  const flip = (owner: string) => {
    let hash = Math.imul(state.seed ^ 0x9e3779b9, 0x85ebca6b);
    for (let index = 0; index < owner.length; index++) hash = Math.imul(hash ^ owner.charCodeAt(index), 0xc2b2ae35);
    return (hash ^ (hash >>> 15)) >>> 0;
  };
  return state.characters
    .filter((character) => character.kind === "player" && character.ownerId)
    .sort((a, b) => b.score - a.score || a.tagged - b.tagged || (a.scoredAt ?? Infinity) - (b.scoredAt ?? Infinity) || flip(a.ownerId!) - flip(b.ownerId!))
    .map((character) => character.ownerId!);
}

export function roundPenalty(state: Pick<MatchState, "characters">): RoundPenalty {
  const players = state.characters.filter((character) => character.kind === "player");
  const most = Math.max(0, ...players.map((player) => player.tagged));
  if (most === 0) return { kind: "everyone", who: [], times: 0 };
  return { kind: "sip", who: players.filter((player) => player.tagged === most).map((player) => player.ownerId!), times: most };
}
