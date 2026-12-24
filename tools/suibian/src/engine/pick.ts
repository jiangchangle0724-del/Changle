// From the places found to round 2's ranked list. Only the budget leaves a place out (the owner's
// call, 2026-11-11: everything in range and budget is on the list). What the table asked for comes
// first, closed or not (Steve, 2026-12-21: 川菜 at 11 pm brought up Tim Hortons and a bowling alley,
// because every Sichuan place had closed and was left out): open ones, then the ones that are closed
// then, each saying when it opens. Round 1's 🚫 goes after the rest, a severe allergy at the very
// bottom; someone's diet moves a place down within that, with a line on its card saying why and
// what can still be ordered. The occasion and the meal weigh a lot (occasion.ts): a place that
// plainly isn't for them comes after the ones that are, with a line on its card too.
import { reachOf } from "./areas";
import { cuisinesOf } from "./cuisines";
import { LAST_ORDER_BEFORE_CLOSE, MIN_MINUTES_BEFORE_CLOSE, PLANNED_FROM, distanceMeters, travelMinutes, vancouverClock, vancouverDay, vancouverMs } from "./clock";
import { hasPoints, type HasId } from "./has";
import { check, severeIn, type Concern } from "./limits";
import { occasionFit, type Fit, type OccasionId } from "./occasion";
import { NO_LIMITS, type Center, type CuisineId, type Limits, type Place, type RangeId } from "./types";
import { estimateWait } from "./wait";

/** A week, in minutes: how `Place.week` says open around the clock. */
export const WEEK_MINUTES = 7 * 24 * 60;

/**
 * Its opening hours around a moment: day by day, holidays and all, for as long as Google gives them (the
 * coming week); its usual week laid over the calendar after that. Undefined when nobody says.
 */
function hoursAt(p: Place, at: number): [number, number][] | undefined {
  if (p.hours && at < (p.hoursTo ?? Infinity)) return p.hours;
  if (!p.week) return undefined;
  if (p.week.some(([a, b]) => b - a >= WEEK_MINUTES)) return [[0, Number.MAX_SAFE_INTEGER]];
  const sunday = vancouverMs(vancouverDay(at, -vancouverClock(at).dow), 0);
  // The week before, for a Saturday night that runs into Sunday; the week after, for when it opens next.
  return [-1, 0, 1].flatMap((k) => p.week!.map(([a, b]): [number, number] => [sunday + (k * WEEK_MINUTES + a) * 60_000, sunday + (k * WEEK_MINUTES + b) * 60_000]));
}

/** The stretch of its opening hours that `at` falls in, if any. */
const openSpan = (p: Place, at: number) => hoursAt(p, at)?.find(([a, b]) => a <= at && at < b);

/** The moment a card is about: a planned meal's time, or now. */
const then = (now: number, at: number) => (at - now < PLANNED_FROM ? now : at);

/**
 * Is it open at `at` (now unless a meal is planned)? By its hours, which stay right while a table sits
 * for an evening; without any, Google's "open now" from when it was searched, for a meal now.
 * Undefined when we can't tell.
 */
export function isOpen(p: Place, now: number, at = now): boolean | undefined {
  if (hoursAt(p, then(now, at))) return !!openSpan(p, then(now, at));
  return at - now < PLANNED_FROM ? p.openNow : undefined;
}

/** When it closes after `at`, if we know. */
export function closingTime(p: Place, now: number, at = now): number | undefined {
  if (hoursAt(p, then(now, at))) return openSpan(p, then(now, at))?.[1];
  return at - now < PLANNED_FROM && p.openNow !== false ? p.closesAt : undefined;
}

/** When a place that is closed at `at` opens again, if we know. */
export function openingTime(p: Place, now: number, at = now): number | undefined {
  const t = then(now, at);
  const next = hoursAt(p, t)?.find(([a]) => a > t)?.[0] ?? p.opensNext;
  return next !== undefined && next > t ? next : undefined;
}

/** How a place stands at the meal's time. "closing": open, but it shuts within MIN_MINUTES_BEFORE_CLOSE. */
export type Door = "open" | "closing" | "closed" | "unknown";

export function doorOf(p: Place, now: number, at = now): Door {
  const open = isOpen(p, now, at);
  if (open === undefined) return "unknown";
  if (!open) return "closed";
  const close = closingTime(p, now, at);
  return close !== undefined && close - then(now, at) < MIN_MINUTES_BEFORE_CLOSE * 60_000 ? "closing" : "open";
}

/** You can go and eat there: it's open, or nothing says it isn't. */
export const canGo = (d: Door) => d === "open" || d === "unknown";
const DOOR_ORDER: Record<Door, number> = { open: 0, unknown: 0, closing: 1, closed: 2 };
/** Closed, and it opens again within this long: the same day, or the morning after a late night. */
const SOON_AGAIN = 16 * 3600_000;
/** A place's turn by its door. Of the closed ones, those that stay shut the whole next day come last. */
function doorTurn(p: Place, now: number, at: number): number {
  const d = doorOf(p, now, at);
  return d === "closed" && (openingTime(p, now, at) ?? Infinity) - then(now, at) > SOON_AGAIN ? 3 : DOOR_ORDER[d];
}

/** Places within everyone's budget: the only thing that leaves one off the list. */
export const eligible = (places: Place[], limits: Limits): Place[] => places.filter((p) => check(p, limits).ok);

/** Open then and not closing soon, but over someone's budget: how many places the budget left out. */
export function overBudget(places: Place[], limits: Limits, now: number, at = now): number {
  return limits.budget ? places.filter((p) => canGo(doorOf(p, now, at)) && !check(p, limits).ok).length : 0;
}

/** When the kitchen likely stops taking orders (ms since epoch), if we know when it closes. */
export function lastOrderAt(p: Place, now: number, at = now): number | undefined {
  const close = closingTime(p, now, at);
  return close === undefined ? undefined : close - LAST_ORDER_BEFORE_CLOSE * 60_000;
}

/** Minutes from `at` until the kitchen likely stops taking orders, if we know when it closes. */
export function minutesToLastOrder(p: Place, now: number, at = now): number | undefined {
  const last = lastOrderAt(p, now, at);
  return last === undefined ? undefined : Math.round((last - Math.max(at, now)) / 60_000);
}

/**
 * How many places of each cuisine are on the list (shown on round 1's menu once it's known). A place
 * that is two cuisines counts for both.
 */
export function counts(places: Place[]): Partial<Record<CuisineId, number>> {
  const n: Partial<Record<CuisineId, number>> = {};
  for (const p of places) for (const c of cuisinesOf(p)) n[c] = (n[c] ?? 0) + 1;
  return n;
}

/** What the table wants to eat: round 1's counts and, when known, who wants what together. */
export interface Wishes {
  /** How many people liked, and said no to, each cuisine. */
  likes: Partial<Record<CuisineId, number>>;
  bans: Partial<Record<CuisineId, number>>;
  /** Each person's own likes: what one person likes together belongs together (自助 and 烤肉). */
  people?: readonly (readonly CuisineId[])[];
  /** Someone said it in words of their own, and those were searched for (Place.asked). */
  words?: boolean;
}

export interface Mood {
  /** How many people want a place like this one, and the most who said no to any of its cuisines. */
  likes: number;
  bans: number;
  /** Its cuisines the table liked, most liked first. */
  liked: CuisineId[];
  /** The same people, each counted for how much of what they want it is (see answers()). */
  match: number;
  /** It is what the table asked for: more people want it than don't. */
  wanted: boolean;
}

/** With only someone's own words to go by (小龙虾 isn't on the menu), this much of Google's answer to them is it. */
export const ASKED_ALL = 12;

/** Japanese barbecue at the table is nearly what someone who wants 烤肉 means: right after the Korean. */
const NEARLY = 0.9;

/**
 * How much of what one person wants a place is: all of it (1), half (0.5), none. 自助 is a way of
 * eating: next to a food it means that food, all you can eat, so a Korean barbecue that isn't, or an
 * all-you-can-eat sushi, is half of 自助烤肉 (Steve, 2026-12-21). Several foods are choices: any will do.
 */
function answers(kinds: readonly CuisineId[], want: readonly CuisineId[], yakiniku: boolean): number {
  const has = (c: CuisineId) => (kinds.includes(c) ? 1 : yakiniku && c === "kbbq" ? NEARLY : 0);
  const foods = want.filter((c) => c !== "ayce");
  const food = Math.max(0, ...foods.map(has));
  if (!foods.length || !want.includes("ayce")) return Math.max(food, ...want.map(has));
  return food && has("ayce") ? food : food || has("ayce") ? 0.5 : 0;
}

/**
 * Round 1 for one place: how many people want it, the most who said no to any of its cuisines, and
 * the ones liked, most liked first (a hot pot place that grills skewers is liked by whoever liked
 * skewers).
 */
export function moodFor(p: Place, w: Wishes): Mood {
  const kinds = cuisinesOf(p);
  const { likes, bans } = w;
  const liked = kinds.filter((c) => (likes[c] ?? 0) > 0).sort((a, b) => (likes[b] ?? 0) - (likes[a] ?? 0));
  const no = Math.max(0, ...kinds.map((c) => bans[c] ?? 0));
  const each = w.people?.map((want) => answers(kinds, want, !!p.dishes?.includes("yakiniku")));
  let yes = each ? each.filter((x) => x > 0).length : Math.max(0, ...kinds.map((c) => likes[c] ?? 0));
  let match = each ? each.reduce((a, b) => a + b, 0) : yes;
  // Google's answer to the table's own words. With a cuisine to go by it only helps the score: asked for
  // 自助烤肉 it goes on, past the last barbecue, to whatever else is around. With nothing else to go by,
  // its order is the best there is.
  if (w.words && p.asked && !yes && (p.named || (p.asked <= ASKED_ALL && !Object.values(likes).some((n) => (n ?? 0) > 0)))) {
    yes = 1;
    match = 1 - (p.asked - 1) / 100;
  }
  return { likes: yes, bans: no, liked, match, wanted: yes > no };
}

/** Does the table want anything in particular: a cuisine more people liked than refused, or words of its own? */
export const wantsSomething = (w: Wishes): boolean => !!w.words || (Object.keys(w.likes) as CuisineId[]).some((c) => (w.likes[c] ?? 0) > (w.bans[c] ?? 0));

/** Is someone at the table severely allergic to something this cuisine often uses? */
export const severeFor = (c: CuisineId, limits: Limits) =>
  severeIn(check({ id: "", name: "", cuisine: c, lat: 0, lng: 0 }, limits ?? NO_LIMITS).concerns);

/** Starting weights for the score. To be tuned against post-meal ratings (decision 10). */
export const WEIGHTS = {
  /** Google rating, shrunk toward PRIOR_RATING by PRIOR_COUNT imaginary average ratings: a star is 0.33. */
  google: 0.5,
  /**
   * How many people go, as far as the number of Google's ratings tells (Steve, 2026-12-22: 「你应该优先推荐这些
   * 评论多的或者开业时间长的，评分可能低一点但是人家去的人多啊」). Twice as many ratings are worth 0.14, so
   * 4.3 from 3,500 people comes before 4.9 from 300, and a real difference in stars still counts.
   */
  crowd: 1.1,
  /**
   * How long it has been open (「开业时间长的」), for the places we know it of (since.json): 20 years are worth 0.1,
   * 40 all of it, as much as four times the ratings.
   */
  years: 0.3,
  ours: 1.2,
  distance: 0.35,
  /** A queue costs less than what it says about the place: the crowd is what brings it. */
  wait: 0.1,
  closingSoon: 0.2,
  /** Google has no hours for it: maybe open, maybe not, so places known to be open come first. */
  unknownHours: 0.3,
  /** Steve's own pick (picks.json); a place on a Greater Vancouver list (lists.json: Michelin, the Chinese
   * Restaurant Awards…), and on each other one, up to four. */
  recommend: 0.4,
  badges: 0.3,
  badgesMore: 0.1,
  /** Hardly any Google ratings (fewer than FEW_RATINGS): an unknown, not an average place. */
  fewRatings: 0.4,
  /** High in Google's answer to the table's own words (酸菜鱼; a cuisine's bare name isn't searched for that way: search.ts). */
  asked: 0.8,
  /** It has what the line asked of the place (好停车: has.ts): a good deal, but not more than the food. */
  has: 0.7,
};
const PRIOR_RATING = 4.2;
const PRIOR_COUNT = 80;
export const FEW_RATINGS = 20;
/** The crowd counts from here to here: everyone knows the ones past that. */
const CROWD_FROM = FEW_RATINGS;
const CROWD_TO = 5000;
/** A place someone vouches for (a pick, a list), or that has been there for decades, is known, however few rated it on Google. */
const VOUCHED = 500;
/** Open this many years, a place is a 老店: since.json holds only those. */
export const OLD_FROM = 20;
/** Years count from here to here. */
const YEARS_FROM = 10;
const YEARS_TO = 40;
/** Below this many stars, how many people go says less and less for it: 3.4 from a food court's thousands is still 3.4. */
const FAIR = 4;
const UNFAIR = 2;

/** 0 to 1: hardly anyone rated it, or everyone has. */
export function crowdOf(p: Place): number {
  const n = Math.max(p.ratings ?? 0, p.recommend || p.badges?.length || p.since ? VOUCHED : 0);
  return Math.min(1, Math.max(0, Math.log(n / CROWD_FROM) / Math.log(CROWD_TO / CROWD_FROM)));
}

/** 0 to 1: how long it has been open, when we know. */
export function yearsOf(p: Place, now: number): number {
  if (!p.since) return 0;
  return Math.min(1, Math.max(0, (vancouverDay(now).y - p.since.year - YEARS_FROM) / (YEARS_TO - YEARS_FROM)));
}

export interface ScoreContext {
  center: Center;
  range: RangeId;
  now: number;
  /** A planned meal (ms since epoch); now when absent. */
  at?: number;
  /** What the meal is for (occasion.ts). */
  occasion?: OccasionId;
  /** What the place should have (has.ts). */
  has?: readonly HasId[];
}

/** How well a place suits the table's occasion and meal (occasion.ts). */
export function fitFor(p: Place, ctx: ScoreContext): Fit {
  const at = ctx.at ?? ctx.now;
  return occasionFit(p, ctx.occasion, { at, close: closingTime(p, ctx.now, at) });
}

/** How good a place looks for this table and occasion, before round 1 and anyone's diet. */
export function score(p: Place, ctx: ScoreContext): number {
  const n = p.ratings ?? 0;
  const bayes = (PRIOR_COUNT * PRIOR_RATING + n * (p.rating ?? PRIOR_RATING)) / (PRIOR_COUNT + n);
  let s = WEIGHTS.google * ((Math.max(bayes, FAIR) - 3.5) / 1.5 - UNFAIR * Math.max(0, FAIR - bayes)) + WEIGHTS.crowd * crowdOf(p) + WEIGHTS.years * yearsOf(p, ctx.now);
  const o = p.ours;
  const total = o ? o.up + o.mid + o.down : 0;
  if (o && total) s += WEIGHTS.ours * Math.min(1, total / 4) * ((o.up + 0.5 * o.mid) / total - 0.5);
  // In an area (Richmond), its middle isn't where anyone is: how far from it says nothing.
  const reach = reachOf(ctx.center, ctx.range);
  if (!reach.area) s -= WEIGHTS.distance * Math.min(1.5, distanceMeters(ctx.center, p) / reach.meters);
  const at = ctx.at ?? ctx.now;
  s -= WEIGHTS.wait * estimateWait(p, vancouverClock(at)).level;
  const last = minutesToLastOrder(p, ctx.now, at);
  if (last !== undefined && last < 60) s -= WEIGHTS.closingSoon;
  if (isOpen(p, ctx.now, at) === undefined) s -= WEIGHTS.unknownHours;
  if (p.recommend) s += WEIGHTS.recommend;
  if (p.badges?.length) s += WEIGHTS.badges + WEIGHTS.badgesMore * (Math.min(4, new Set(p.badges.map((b) => b.source)).size) - 1);
  if (n < FEW_RATINGS && !p.recommend && !p.since) s -= WEIGHTS.fewRatings;
  if (p.asked) s += WEIGHTS.asked * Math.max(0, 1 - (p.asked - 1) / 20);
  s += fitFor(p, ctx).points + WEIGHTS.has * hasPoints(p, ctx.has);
  return s;
}

/**
 * How far each diet reason moves a place down, in score points: a Google star is 0.33, twice as many
 * ratings 0.14. Nothing here leaves a place out. A severe allergy and round 1's 🚫 aren't numbers:
 * they put places below the others (see rank()).
 */
export const DEMOTE = {
  /** Someone doesn't eat something most dishes of this cuisine use; each such thing, at most `avoidMax`. */
  avoid: 0.7,
  avoidMax: 1.2,
  /** The place is built on something someone doesn't eat: beef noodles, for who doesn't eat beef. */
  food: 1.5,
  /** Someone eats halal and the place doesn't say it is: a little for cuisines that often are. */
  halalLikely: 0.3,
  halal: 1.5,
  /** Someone is vegetarian: Google says there's nothing for them, or nobody says either way. */
  vegNone: 1.5,
  vegUnsure: 0.3,
};

/** Points off for the diet, but a severe allergy (see DEMOTE). */
export function demotion(concerns: readonly Concern[]): number {
  let avoid = 0;
  let food = 0;
  let d = 0;
  for (const c of concerns) {
    if (c.k === "allergy") {
      if (c.level === "avoid") avoid += DEMOTE.avoid;
    } else if (c.k === "food") {
      if (c.level === "avoid") food = DEMOTE.food;
    } else if (c.k === "halal") d += c.likely ? DEMOTE.halalLikely : DEMOTE.halal;
    else d += c.known ? DEMOTE.vegNone : DEMOTE.vegUnsure;
  }
  return d + Math.min(DEMOTE.avoidMax, avoid) + food;
}

/** The top of a table's list: full cards with photos; the rest are shorter rows. */
export const TOP_COUNT = 6;
export const MAX_PER_CUISINE = 2;

export interface RankInput extends ScoreContext, Wishes {
  /** Already eligible (see eligible()). */
  places: Place[];
  /** Everyone's limits merged: what moves places down. */
  limits: Limits;
  /** How many make the top, and at most how many of one cuisine there when nobody liked anything. */
  top?: number;
  perCuisine?: number;
}

interface Scored {
  p: Place;
  /** 0: what the table wants; 1: the rest; 2: more refused than liked; 3: a severe allergy. */
  tier: number;
  /** Open then, closing soon, closed, closed the next day too (doorTurn()). */
  door: number;
  /** What the table wants (moodFor's match) minus refusals. */
  net: number;
  /** Points off for the diet (demotion()). */
  down: number;
  /** Plainly not for the occasion or the meal (occasion.ts): after the ones that are. */
  off: boolean;
  s: number;
}

/**
 * The higher tier first, a place the table named before any other, open before closed, the more-wanted
 * first, places for the occasion before the ones plainly not, then the better score, more Google
 * ratings, a fixed order.
 */
const better = (a: Scored, b: Scored) =>
  a.tier - b.tier || Number(!a.p.named) - Number(!b.p.named) || Number(!!a.p.far) - Number(!!b.p.far) || a.door - b.door || b.net - a.net || Number(a.off) - Number(b.off) || b.s - a.s || (b.p.ratings ?? 0) - (a.p.ratings ?? 0) || a.p.id.localeCompare(b.p.id);

/**
 * Every place, best first: what round 1 asked for first (more 👍, higher), then the rest, then
 * the ones it said no to, and places someone is severely allergic to the food of at the very bottom.
 * Within each, the ones open then come before the ones that aren't. Within that, places for the
 * occasion and the meal before the ones plainly not, then the score: how many people go and how they
 * rate it, how long it has been open, our own ratings, the lists it's on, distance, wait, the occasion, the diet. When the table
 * asked for something, a closed place nobody asked for is only in the way, so it's left off. When nobody
 * liked anything, the top takes at most `perCuisine` of a cuisine so the first few are a real choice.
 * The same search gives the same list (nothing random).
 */
export function rank(input: RankInput): string[] {
  const top = input.top ?? TOP_COUNT;
  const per = input.perCuisine ?? MAX_PER_CUISINE;
  const at = input.at ?? input.now;
  let scored: Scored[] = input.places
    .map((p) => {
      const concerns = check(p, input.limits).concerns;
      const severe = severeIn(concerns);
      const mood = moodFor(p, input);
      const down = demotion(concerns);
      const off = !!fitFor(p, input).off;
      const tier = severe ? 3 : mood.wanted ? 0 : mood.bans > mood.likes ? 2 : 1;
      return { p, tier, door: doorTurn(p, input.now, at), net: mood.match - mood.bans, down, off, s: score(p, input) - down };
    })
    .sort(better);
  if (wantsSomething(input)) {
    const useful = scored.filter((x) => x.tier === 0 || !x.door);
    if (useful.length) scored = useful;
  }
  if (scored.some((x) => x.tier === 0)) return scored.map((x) => x.p.id);
  const head: Scored[] = [];
  const count = new Map<CuisineId, number>();
  for (const x of scored) {
    if (head.length >= top) break;
    if (x.tier > 1 || x.door || x.down > 0 || x.off || (count.get(x.p.cuisine) ?? 0) >= per) continue;
    head.push(x);
    count.set(x.p.cuisine, (count.get(x.p.cuisine) ?? 0) + 1);
  }
  // Not enough variety nearby, or too few places without a problem: the next best, whatever they are.
  for (const x of scored) if (head.length < top && !head.includes(x)) head.push(x);
  head.sort(better);
  return [...head, ...scored.filter((x) => !head.includes(x))].map((x) => x.p.id);
}

export type Reason = "halal" | "pick" | "list" | "liked" | "fits" | "fans" | "crowd" | "topRated" | "budget" | "near";

/** This many people rated it on Google: a card says so. */
export const CROWDED = 1000;

export interface ReasonContext {
  limits: Limits;
  center: Center;
  range: RangeId;
  /** Someone at the table liked this cuisine in round 1. */
  liked?: boolean;
  /** What the meal is for, and when (the occasion's points need the hours then). */
  occasion?: OccasionId;
  now: number;
  at?: number;
}

/** What speaks for a place, best reasons first, at most three. */
export function reasonsFor(p: Place, c: ReasonContext): Reason[] {
  const out: Reason[] = [];
  // For a table where someone eats halal only, a place that says it is says so first.
  if (c.limits.halal && p.halal === "yes") out.push("halal");
  if (p.recommend) out.push("pick");
  if (p.badges?.length) out.push("list");
  if (c.liked) out.push("liked");
  if (fitFor(p, c).suits) out.push("fits");
  const o = p.ours;
  const total = o ? o.up + o.mid + o.down : 0;
  if (o && total >= 3 && o.up / total >= 0.7) out.push("fans");
  if ((p.ratings ?? 0) >= CROWDED && (p.rating ?? 0) >= FAIR) out.push("crowd");
  if ((p.rating ?? 0) >= 4.5 && (p.ratings ?? 0) >= 200) out.push("topRated");
  if (c.limits.budget > 0 && p.price !== undefined && p.price <= c.limits.budget) out.push("budget");
  const reach = reachOf(c.center, c.range);
  // Ten minutes on foot is close by; by car it takes five to be worth saying.
  if (!reach.area && travelMinutes(distanceMeters(c.center, p), reach.drive) <= (reach.drive ? 5 : 10)) out.push("near");
  return out.slice(0, 3);
}
