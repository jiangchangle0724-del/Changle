// What phones and the server say to each other.
import { PLANNED_FROM, canGo, check, closingTime, bearingDegrees, cuisinesOf, distanceMeters, doorOf, estimateWait, fitFor, has, lastOrderAt, openingTime, reachOf, reasonsFor, travelMinutes, vancouverClock } from "../engine";
import type { Ballot, Center, Concern, CuisineId, Door, FitWhy, HasId, Lang, Limits, Mood, MoodPick, OccasionId, Off, Place, RangeId, Rating, Reason, WaitEstimate, Warning } from "../engine";

export type { Lang };

/** Room timings in milliseconds. */
/**
 * The rounds have no clock (Steve, 2026-11-25): a round ends when everyone at the table is done, or
 * when the host taps 不等了，下一步.
 */
export const TIMING = {
  /** The tie-break spinner. */
  spin: 4_500,
  /** Rooms stay this long after the last activity, and after the meal if it was planned, so people can rate it. */
  roomTtl: 3 * 24 * 3600_000,
  /**
   * A phone that drops off (someone opens the map app or locks the screen) still counts as at the
   * table this long, so a round doesn't end without them while they look at a card's map.
   */
  awayGrace: 60_000,
  /** Gone this long before "start over": they were at the table's last meal, not this one (MemberView.absent). */
  lastMeal: 45 * 60_000,
};

/** People at one table, at most (a dinner, not a stadium; it also bounds the ratings it can give). */
export const MAX_MEMBERS = 20;
/**
 * Google searches one table may run (first try, a wider range, a second round...). Starting a table
 * counts toward the host's daily limit; this keeps one table from searching without end.
 */
export const MAX_SEARCHES = 4;
/** Ratings a table can give over its life: one per person, plus a little slack for someone who ate with
 * them without joining, or rated from a second browser. */
export const RATING_SLACK = 2;

export type Phase = "lobby" | "finding" | "mood" | "cards" | "duel" | "spin" | "result";

export type ClientMsg =
  | { t: "name"; name: string }
  | { t: "lang"; lang: Lang }
  | { t: "limits"; limits: Limits }
  | { t: "start" }
  /**
   * Round 1's picks and round 2's votes. `round` is the one they were made in (RoomView.round): one
   * from an older round (sent again by a phone back from being offline) is dropped.
   */
  | { t: "mood"; picks: Partial<Record<CuisineId, MoodPick>>; done: boolean; round?: number }
  | { t: "ballot"; approve: string[]; veto: string | null; done: boolean; round?: number }
  /** Host: end this round now. `phase` is the round the button was on: a late or second tap is ignored. */
  | { t: "next"; phase?: Phase }
  /** Host: back to the lobby for a new meal; after a search that found nothing, search again right away (with another range). */
  | { t: "again"; range?: RangeId }
  /**
   * Host: one step back for the whole table (Steve, 2026-11-26: the top bar's back is the step
   * before, not the home page). Round 1 → the lobby, round 2 → round 1 (everyone's picks stay, the
   * votes go), the result → round 2. `phase` is the screen the tap was on: a second tap is ignored.
   */
  | { t: "back"; phase?: Phase }
  /**
   * Host, in round 2: search Google again with another range (Steve, 2026-11-25). Round 1's picks
   * stay, everyone's votes are cleared. It counts toward the table's searches (MAX_SEARCHES).
   */
  | { t: "research"; range: RangeId }
  /**
   * Host, in round 2 (接着找, Steve 2026-12-22): Google had more of what they want than one search brings.
   * More of it, on the end of the list; the votes stay. It counts toward the table's searches.
   */
  | { t: "dig" }
  /**
   * Anyone at the table, in round 2, once everyone there ticked the same place and nobody vetoed
   * it (RoomView.match; Steve, 2026-11-26): that's where they eat, without waiting for the rest of
   * the votes. Several such places: the wheel picks among them.
   */
  | { t: "match" }
  /**
   * Host, in round 2 ("换一批", Steve 2026-11-26): the next best places of the same search at the
   * top, the ones shown before below them. Nothing is searched; their photos and reviews are asked
   * for, as the first ones' were. The votes stay; everyone can look again. `batch` is the list the tap was on (RoomView.batch): a
   * second tap is ignored.
   */
  | { t: "more"; batch: number }
  /**
   * Anyone, in round 2: they opened a short card, so its photos and reviews are wanted too (asked of
   * Google once per place per search, like the top cards; Steve 2026-12-02: 要照片).
   */
  | { t: "open"; id: string }
  /**
   * Host, in round 2 (对决, Steve 2026-12-02): the top places face off two at a time, a knockout.
   * Offered when two are at the table; it works for more (the most picks win).
   */
  | { t: "duel" }
  /** Anyone, in the duel: their pick in match number `match` (DuelView.match): a late one is dropped. */
  | { t: "pick"; match: number; id: string }
  /**
   * Host, in the lobby or with the places up: when the table eats (ms since epoch), or null for now. With
   * the places up they are only put in a new order: their hours for the week are already here.
   */
  | { t: "when"; at: number | null }
  /** Host, in the lobby: what the meal is for. */
  | { t: "occasion"; occasion: OccasionId }
  | { t: "ping" };

export type ServerMsg =
  | { t: "view"; view: WireView }
  | { t: "toast"; key: string; vars?: Record<string, string | number> }
  /** The answer to a ping: from Cloudflare itself (no time on it), or from the table for a page that words its ping otherwise. */
  | { t: "pong"; now?: number }
  | { t: "fatal"; key: string };

export interface MemberView {
  id: string;
  name: string;
  online: boolean;
  host: boolean;
  /** Has filled in their diet card (the contents are never shown). */
  ready: boolean;
  /** Finished the current round. */
  done: boolean;
  /**
   * Left over from this table's last meal: gone well before this one started, and not back. What they
   * can't eat still counts (their phone may only be in a pocket); they just aren't drawn at the table.
   */
  absent?: true;
}

/** How a duel's match was decided: all the same pick, the most picks, two of you differing (whose turn it was), a tie (the better match). */
export type DuelHow = "all" | "most" | "turn" | "rank";

export interface DuelMatch {
  a: string;
  b: string;
  winner?: string;
  how?: DuelHow;
  /** "turn": the member whose pick it went with. */
  by?: string;
  /** How many picked a and b. */
  votes?: [number, number];
}

export interface DuelView {
  /** The bracket so far: each stage's matches, the decided ones with their winners. */
  stages: DuelMatch[][];
  /** Stages in all: 3 for 8 places, 2 for 4, 1 for 2. */
  total: number;
  /** The match being played: its stage, its place in the stage, and its number (picks carry it). */
  stage: number;
  index: number;
  match: number;
  /** This phone's pick in it; how many at the table have picked, of how many. */
  mine: string | null;
  picked: number;
  need: number;
  /** Two of you: the member whose pick wins the next time you differ. */
  nextTurn: string | null;
  /** The match just decided, for its moment on screen. */
  last: (DuelMatch & { winner: string }) | null;
}

export interface CardView {
  place: Place;
  /** Its place on the list, from 1. */
  rank: number;
  /** From the starting point in a straight line, to the nearest 50 m (100 m past 1 km). */
  meters: number;
  /** Which way it lies from the starting point, to the nearest 10° (0 is north): the radar's, as rough as the distance. */
  bearing: number;
  /** Rough minutes there on foot and by car (see travelMinutes). */
  walkMin: number;
  driveMin: number;
  /** The table chose a driving range (or any distance), so the drive comes first. */
  drive: boolean;
  /** The table eats in an area: the card says its street. How far it is from the area's middle is nobody's question. */
  area?: true;
  wait: WaitEstimate;
  /** A planned meal (ms since epoch): the card is about then. Absent for now. */
  at?: number;
  /** Open then, closing soon after, closed, or unknown when Google has no hours for it. */
  door: Door;
  /** Closed then: when it opens next (ms since epoch), if its hours say. */
  opensAt?: number;
  /** When it closes after then, and when the kitchen likely stops taking orders (ms since epoch). */
  closesAt?: number;
  lastOrderAt?: number;
  /** It's what the table asked for: the list's first part. The others are "other places". */
  wanted?: boolean;
  warnings: Warning[];
  /** Why it is further down the list for this table; each comes with a note (tips.ts). */
  concerns: Concern[];
  /** Round 1: how many people liked its cuisine, and how many said no to it (the most for any of its cuisines). */
  likes: number;
  bans: number;
  /** Its cuisines as the card says them, at most two: one the table liked first, then its main one. */
  cuisines: CuisineId[];
  /** What speaks for it, best first, at most three. */
  reasons: Reason[];
  /** For the occasion and the meal: what makes it suit them ("fits" in reasons), or why it plainly doesn't. */
  fit?: { why: FitWhy[]; off?: Off };
  /** What the line asked of the place, and it has (好停车: has.ts). */
  has?: HasId[];
}

const soon = (t: number | undefined, from: number) => (t !== undefined && t - from < 24 * 3600_000 ? t : undefined);

/** Distances a card shows: never so exact that the starting point could be worked out from them. */
export const roundMeters = (m: number) => (m < 1000 ? Math.max(50, Math.round(m / 50) * 50) : Math.round(m / 100) * 100);

export interface CardContext {
  center: Center;
  range: RangeId;
  /** The table's merged limits. */
  limits: Limits;
  now: number;
  /** A planned meal; now when absent. */
  at?: number;
  /** What the meal is for: a card says when a place suits it. */
  occasion?: OccasionId;
  /** What the line asked of the place (has.ts). */
  has?: readonly HasId[];
  /** One person at the table: nobody has to be told that someone wants this. */
  alone?: boolean;
}

/** A place as a card at `rank` on the list, seen from the starting point, for the people whose limits are `limits`. */
export function cardView(p: Place, rank: number, ctx: CardContext, extra: Partial<Mood> & { reasons?: Reason[] } = {}): CardView {
  const meters = distanceMeters(ctx.center, p);
  const v = check(p, ctx.limits);
  const likes = extra.likes ?? 0;
  const liked = extra.liked ?? [];
  const at = ctx.at !== undefined && ctx.at - ctx.now >= PLANNED_FROM ? ctx.at : undefined;
  // The week's opening hours stay on the server: the card says what they mean for this meal.
  const { hours: _hours, hoursTo: _to, week: _week, opensNext: _next, asked: _asked, ...place } = p;
  const reach = reachOf(ctx.center, ctx.range);
  const door = doorOf(p, ctx.now, at);
  const got = (ctx.has ?? []).filter((id) => has(p, id));
  return {
    place,
    rank,
    meters: roundMeters(meters),
    bearing: (Math.round(bearingDegrees(ctx.center, p) / 10) * 10) % 360,
    walkMin: travelMinutes(meters, false),
    driveMin: travelMinutes(meters, true),
    drive: reach.drive,
    ...(reach.area ? { area: true as const } : {}),
    wait: estimateWait(p, vancouverClock(at ?? ctx.now)),
    at,
    door,
    ...(canGo(door) || door === "closing" ? {} : { opensAt: openingTime(p, ctx.now, at) }),
    // A closing time a day or more away means open around the clock: nothing to say.
    closesAt: soon(closingTime(p, ctx.now, at), at ?? ctx.now),
    lastOrderAt: soon(lastOrderAt(p, ctx.now, at), at ?? ctx.now),
    warnings: v.warnings,
    concerns: v.concerns,
    likes,
    ...(extra.wanted ? { wanted: true } : {}),
    bans: extra.bans ?? 0,
    cuisines: [...liked, ...cuisinesOf(p).filter((c) => !liked.includes(c))].slice(0, 2),
    reasons: extra.reasons ?? reasonsFor(p, { limits: ctx.limits, center: ctx.center, range: ctx.range, liked: likes > 0 && !ctx.alone, occasion: ctx.occasion, now: ctx.now, at }),
    ...fitView(p, ctx, at),
    ...(got.length ? { has: got } : {}),
  };
}

/** The occasion's and meal's say on a card: only when there's something to say. */
function fitView(p: Place, ctx: CardContext, at: number | undefined): Pick<CardView, "fit"> {
  const f = fitFor(p, { center: ctx.center, range: ctx.range, now: ctx.now, at, occasion: ctx.occasion });
  if (f.off) return { fit: { why: [], off: f.off } };
  return f.suits && f.why.length ? { fit: { why: f.why } } : {};
}

export interface RoomView {
  code: string;
  now: number;
  phase: Phase;
  phaseEnds: number | null;
  /** Sample restaurants (no Google key on this server). */
  demo: boolean;
  you: {
    id: string;
    name: string;
    host: boolean;
    limits: Limits | null;
    mood: Partial<Record<CuisineId, MoodPick>>;
    ballot: Ballot;
    rated: boolean;
  };
  members: MemberView[];
  range: RangeId;
  /** The area the table eats in or starts from (areas.ts, its English name); null for a phone's own position. */
  area: string | null;
  /** The food in the line that opened the table, in its own words ("酸菜鱼"). */
  words: string | null;
  /** What it asked of the place beyond the food (好停车: has.ts): the places that have it come first, and say so. */
  has: HasId[];
  /** Opened by a line, straight to the places: there was no round 1 to go back to. */
  direct: boolean;
  /** Round 2, when everything they want is closed at the meal's time: the next lunch or dinner most of it is open. */
  better: number | null;
  /** Google searches this table can still run (see MAX_SEARCHES). */
  searchesLeft: number;
  /** Round 2: Google has more of what they want ("dig" brings it), is being asked for it, or has no more. Null: nobody can say. */
  left: "more" | "looking" | "none" | null;
  /** Round 2: places everyone at the table ticked and nobody vetoed, best first (two phones or more). */
  match: string[];
  /** Round 2: places of this search that haven't been at the top yet ("换一批", the "more" message). */
  moreLeft: number;
  /** Which list round 2 is on: one more for each new list and each "换一批". */
  batch: number;
  /**
   * Round 2, live: how many at the table ticked each place (Steve, 2026-12-02). No names, and the
   * vetoes stay secret.
   */
  heat: Record<string, number>;
  /** Which round 1 or round 2 this is: one more each time one starts (votes carry it back). */
  round: number;
  /** The duel, while it's on. */
  duel: DuelView | null;
  /** When the table eats (ms since epoch), or null for now. */
  at: number | null;
  /** What the meal is for. */
  occasion: OccasionId;
  /** Places open then but over someone's budget, left off the list (the list says how many); and those of what they want. */
  overBudget: number;
  wantedOver: number;
  /**
   * Everyone's limits merged, with no names, sent only with the result: shown live, a line appearing
   * as one person saves their card would give away whose it is.
   */
  table: Limits;
  /**
   * Round 1's menu: every cuisine, with how many liked it and said no to it (hidden while people
   * choose) and, once the search has run, how many of its places are on the list.
   */
  chips: { cuisine: CuisineId; count?: number; likes: number; bans: number }[];
  /** Round 2's list, best first: every place in range and budget. */
  cards: CardView[];
  /** Changes whenever `cards` would: a phone that has this one already is sent `cards: null`. */
  cardsRev: string;
  result: { winner: string; tied: string[]; scores: { id: string; yes: number; vetoes: number }[] } | null;
  /**
   * The winner's card, kept even if someone who joined afterwards can't eat there, so the result
   * never disappears. `unsafe`: someone at the table is severely allergic to something this kind
   * of food often uses, or it is over someone's budget.
   */
  winner: (CardView & { unsafe: false | "severe" | "budget" }) | null;
  ratings: { n: number; up: number; mid: number; down: number; liked: number };
  /** Why the last search came back empty. */
  error: "nothingNearby" | "nothingFits" | "searchFailed" | "searchLimit" | null;
}

/** A view as sent: `cards` is null when this phone already has that list (the same `cardsRev`). */
export type WireView = Omit<RoomView, "cards"> & { cards: CardView[] | null };

export interface RatingInput extends Rating {
  /** Device id; one rating per device. */
  cid: string;
}
