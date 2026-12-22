// Which events a view shows, in what order, and the few to show first. Worked out from the same list
// by the Worker (the page as it arrives) and by the phone (every change after that).
import { weekday, type Lang } from "../labels";
import { addDays } from "../time";
import { AREAS, CATEGORIES, type Area, type Category } from "../types";
import { dayOf, type Ev, type Sky } from "./ev";

/** The price filter: free only, or at most $20 (free counts). */
export type Price = "free" | "20";

/** What the page shows: one day or this weekend, at most one kind, one area and one price; or a search. */
export interface View {
  lang: Lang;
  day: string;
  /** This weekend's days together: Friday evening, Saturday and Sunday. */
  weekend: boolean;
  cat: Category | null;
  area: Area | null;
  price: Price | null;
  /** The words searched for (60 characters at most), over every day; null: one day's list. */
  q: string | null;
  /** The same on a map. */
  map: boolean;
}

/** What a view is worked out from. */
export interface World {
  lang: Lang;
  /** Vancouver's date now, and its date and time: "2026-12-21T21:47". */
  today: string;
  now: string;
  /** Vancouver's clock, in minutes from UTC. The Worker says it: a phone's own time zones may be from before B.C. kept daylight time (March 2026), and an hour behind all winter. */
  off?: number;
  /** The first day shown and the last. */
  first: string;
  to: string;
  evs: Ev[];
  days: Record<string, Sky>;
  /** Where the reader is, once they've said so. */
  me?: { lat: number; lon: number };
}

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const isIn = <T extends string>(list: readonly T[], v: string | null): T | null => ((list as readonly string[]).includes(v ?? "") ? (v as T) : null);

/** The view an address asks for, kept to the days shown and to our own names; `open` is the day to open on when it names none. */
export function readView(p: URLSearchParams, w: Pick<World, "lang" | "first" | "to">, open: string): View {
  const day = p.get("day") ?? "";
  const price = p.get("price");
  return {
    lang: w.lang,
    // a day that exists (not 31 November) and is one of those shown
    day: DATE.test(day) && addDays(day, 0) === day && day >= w.first && day <= w.to ? day : open,
    weekend: day === "weekend",
    cat: isIn(CATEGORIES, p.get("cat")),
    area: isIn(AREAS, p.get("area")),
    price: price === "free" || price === "20" ? price : null,
    q: (p.get("q") ?? "").replace(/\s+/g, " ").trim().slice(0, 60) || null,
    map: p.get("view") === "map",
  };
}

/**
 * The view's address. The language always goes in (otherwise the browser's own would decide again);
 * the day only when it isn't the one the page opens on, so a shared link stays current. Always
 * "/go/?…", with the slash: Cloudflare sends changle.ca/go to this Worker only without a query
 * string (wrangler.jsonc); "/go?lang=zh" would go to the site instead (14 November 2026).
 */
export function href(v: View, change: Partial<View>, open: string): string {
  const n = { ...v, ...change };
  const p = new URLSearchParams();
  p.set("lang", n.lang);
  if (n.weekend) p.set("day", "weekend");
  else if (n.day !== open) p.set("day", n.day);
  if (n.cat) p.set("cat", n.cat);
  if (n.area) p.set("area", n.area);
  if (n.price) p.set("price", n.price);
  if (n.q) p.set("q", n.q);
  if (n.map) p.set("view", "map");
  return `/go/?${p}`;
}

/**
 * This weekend from `today`: Friday (its evening), Saturday and Sunday; on a Saturday, it and Sunday;
 * on a Sunday, Sunday. Only the days published (`to`).
 */
export function weekendOf(today: string, to: string): { friday: string | null; days: string[] } {
  const wd = weekday(today);
  const friday = wd >= 1 && wd <= 5 ? addDays(today, 5 - wd) : null;
  const days = wd === 0 ? [today] : wd === 6 ? [today, addDays(today, 1)] : [friday!, addDays(friday!, 1), addDays(friday!, 2)];
  return { friday, days: days.filter((d) => d <= to) };
}

/** Plain comparison: the same order as localeCompare for ISO times, without building a collator. */
export const cmp = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

const endDay = (e: Ev) => dayOf(e.b ?? e.a);
const timedEnd = (e: Ev) => e.b !== undefined && e.b.length > 10;

/** A night out that started the day before and ends in the small hours isn't on this day's list. */
const overBy5am = (e: Ev, day: string) => dayOf(e.a) < day && timedEnd(e) && endDay(e) === day && e.b!.slice(11, 16) <= "05:00";

export const priceOk = (e: Ev, price: Price | null) => price === null || e.f === 1 || (price === "20" && e.p !== undefined && e.p <= 20);

/** On at all on a day. */
export const onDay = (e: Ev, day: string) => dayOf(e.a) <= day && endDay(e) >= day && !overBy5am(e, day);

export const passes = (e: Ev, v: Pick<View, "cat" | "area" | "price">) => (!v.cat || e.c === v.cat) && (!v.area || e.r === v.area) && priceOk(e, v.price);

/** "2026-12-21T21:47" plus or minus some minutes. */
export function shift(iso: string, minutes: number): string {
  return new Date(Date.parse(`${iso}:00Z`) + minutes * 60_000).toISOString().slice(0, 16);
}

let askedAt = "";
let threeAgo = "";
/** Over by now: it has ended or, with no end given, started three hours ago. All-day ones aren't over until the day is. */
export function isOver(e: Ev, now: string): boolean {
  if (e.k) return endDay(e) < dayOf(now);
  if (timedEnd(e)) return e.b! <= now;
  if (now !== askedAt) (askedAt = now), (threeAgo = shift(now, -180));
  return e.a <= threeAgo;
}

/** Friday's part of the weekend: what starts at 17:00 or later, or lasts the day. */
export const fridayEvening = (e: Ev) => !!e.k || e.a.slice(11, 13) >= "17";

/** Within a day: by time, then all day, then time to be announced. */
export const order = (e: Ev) => e.k ?? 0;
export const byTime = (a: Ev, b: Ev) => order(a) - order(b) || cmp(a.a, b.a) || cmp(a.t, b.t);

/** A view's events: those that start on its days, those running since before, and (today) those over by now. */
export interface Shown {
  days: { day: string; list: Ev[] }[];
  running: Ev[];
  over: Ev[];
}

export function shownIn(w: World, v: View): Shown {
  const pool = w.evs.filter((e) => passes(e, v));
  if (v.weekend) {
    const wk = weekendOf(w.today, w.to);
    const days = wk.days.map((day) => ({ day, list: pool.filter((e) => dayOf(e.a) === day && !isOver(e, w.now) && (day !== wk.friday || fridayEvening(e))).sort(byTime) }));
    return { days, running: wk.days.length ? pool.filter((e) => dayOf(e.a) < wk.days[0] && onDay(e, wk.days[0]) && !isOver(e, w.now)) : [], over: [] };
  }
  const here = pool.filter((e) => onDay(e, v.day));
  const gone = (e: Ev) => v.day === w.today && isOver(e, w.now);
  return {
    days: [{ day: v.day, list: here.filter((e) => dayOf(e.a) === v.day && !gone(e)).sort(byTime) }],
    running: here.filter((e) => dayOf(e.a) < v.day && !gone(e)).sort((a, b) => cmp(endDay(a), endDay(b)) || cmp(a.t, b.t)),
    over: here.filter(gone).sort(byTime),
  };
}

/** How many events a view shows (what's over by now left out). */
export const countOf = (s: Shown) => s.days.reduce((n, d) => n + d.list.length, 0) + s.running.length;

/** Whether a view's days have an event (whatever its kind, area and price): the same rule as shownIn's, for counting without putting in order. */
export function inView(w: World, v: Pick<View, "day" | "weekend">): (e: Ev) => boolean {
  if (!v.weekend) return v.day === w.today ? (e) => onDay(e, v.day) && !isOver(e, w.now) : (e) => onDay(e, v.day);
  const { friday, days } = weekendOf(w.today, w.to);
  if (!days.length) return () => false;
  return (e) => {
    const d = dayOf(e.a);
    return !isOver(e, w.now) && (days.includes(d) ? d !== friday || fridayEvening(e) : d < days[0] && onDay(e, days[0]));
  };
}

/** An event's name to group by: case, punctuation and spacing aside ("Baby Stay & Play" is one name). */
export const nameKey = (e: Ev) => (e.o ?? e.t).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();

/**
 * A day's events (in time order) with one name's several listings as one row: the libraries'
 * "Family Storytime" at ten branches on 5 December was ten cards, a fifth of the day's list.
 */
export function rowsOf(events: Ev[]): Ev[][] {
  const byName = new Map<string, Ev[]>();
  const rows: Ev[][] = [];
  for (const e of events) {
    const k = nameKey(e);
    const row = k ? byName.get(k) : undefined;
    if (row) row.push(e);
    else {
      const r = [e];
      if (k) byName.set(k, r);
      rows.push(r);
    }
  }
  return rows;
}

/** The parts of a day the list is cut into. */
export const PARTS = [
  { zh: "上午", en: "Morning", has: (e: Ev) => !e.k && e.a.slice(11, 13) < "12" },
  { zh: "下午", en: "Afternoon", has: (e: Ev) => !e.k && e.a.slice(11, 13) >= "12" && e.a.slice(11, 13) < "18" },
  { zh: "晚上", en: "Evening", has: (e: Ev) => !e.k && e.a.slice(11, 13) >= "18" },
  { zh: "全天", en: "All day", has: (e: Ev) => e.k === 1 },
  { zh: "时间待定", en: "Time to be announced", has: (e: Ev) => e.k === 2 },
] as const;

/** A season pass, a subscription or a course of classes: on for months, but not something to go to. */
export const PASS = /\b(pass(es)?|season|subscriptions?|memberships?|series|course|classes|workshops?)\b/i;
const OUT_FOR: Partial<Record<Category, number>> = { concerts: 1.2, shows: 1, festivals: 1.4, food: 1.2, nightlife: 0.8, arts: 0.8, outdoors: 0.6 };
/** The kinds that make a season's big draws (the lights, the markets) before shows and art. */
const DRAW: Partial<Record<Category, number>> = { festivals: 0, concerts: 1, shows: 1, arts: 2, food: 3, outdoors: 3, family: 4, social: 5, nightlife: 5, career: 6 };
/** When something that's on all day is best gone to: the lights after dark, a museum in the afternoon. */
const BEST: Partial<Record<Category, number>> = { festivals: 17.5, concerts: 19.5, shows: 19, arts: 13, food: 12, outdoors: 11, family: 10.5, social: 14, nightlife: 21, career: 10 };

const daysLong = (e: Ev) => (Date.parse(`${endDay(e)}T00:00:00Z`) - Date.parse(`${dayOf(e.a)}T00:00:00Z`)) / 86_400_000;

/** What has been on for a week or more and still is, with its own picture: the season's big draws first, the soonest to close first. */
export function lasting(running: Ev[], max = 8): Ev[] {
  const seen = new Set<string>();
  return running
    .filter((e) => e.g && !e.lib && daysLong(e) >= 7 && !PASS.test(e.o ?? e.t))
    .sort((a, b) => (DRAW[a.c ?? "career"] ?? 6) - (DRAW[b.c ?? "career"] ?? 6) || cmp(endDay(a), endDay(b)) || cmp(a.t, b.t))
    .filter((e) => !seen.has(e.g!) && !!seen.add(e.g!))
    .slice(0, max);
}

/** One card of the deck: an event, the day it's shown for, the hour the table turns to, and whether that's only our guess (on all day). */
export interface Card {
  e: Ev;
  day: string;
  h: number;
  soft: boolean;
  /** How much it's worth going to: a day's deck opens on the most (opensOn). */
  p?: number;
}

/** The hour of a time as a number: 19.5 is half past seven. */
export const hourOf = (iso: string) => +iso.slice(11, 13) + +iso.slice(14, 16) / 60;

/** How many cards the deck has: a day's, and each of a weekend's days'. */
const DECK = 12;
const DECK_WEEKEND = 6;

/**
 * The few to show first, in the order of the day: Steve's own, then those with a picture of their own
 * that aren't a library's program, not two alike next to each other (a kind, a place, an hour already
 * shown counts against the next), and among them what's been on for weeks, at the hour it's best.
 * Under way now: at this hour, not the one it started. `must`: one that's there whatever it scores (a
 * shared link's own event).
 */
export function deckOf(w: World, v: View, s: Shown = shownIn(w, v), must?: string): Card[] {
  const cards: Card[] = [];
  const names = new Set<string>();
  const pictures = new Set<string>();
  const nowHour = hourOf(w.now);
  const narrowed = v.cat !== null || v.area !== null;
  for (const { day, list } of s.days) {
    const pool = list
      .filter((e) => !e.k)
      .map((e) => ({ e, score: (e.s === must ? 99 : 0) + (e.w ? 6 : 0) + (e.g ? 3 : 0) + (e.lib ? 0 : 2) + (OUT_FOR[e.c ?? "career"] ?? 0) - (PASS.test(e.o ?? e.t) ? 3 : 0) - (e.st ? 2 : 0) }));
    const kinds = new Map<string, number>();
    const add = (m: Map<string, number>, k: string) => m.set(k, (m.get(k) ?? 0) + 1);
    const places = new Map<string, number>();
    const hours = new Map<string, number>();
    const max = v.weekend ? DECK_WEEKEND : DECK;
    for (let n = 0; n < max && pool.length; ) {
      let best = -1;
      let top = -Infinity;
      for (let i = 0; i < pool.length; i++) {
        const { e, score } = pool[i];
        const at = score - (narrowed ? 0 : 1.1 * (kinds.get(e.c ?? "") ?? 0)) - 1.6 * (places.get(e.v ?? e.n) ?? 0) - 0.7 * (hours.get(e.a.slice(11, 13)) ?? 0);
        if (at > top) (top = at), (best = i);
      }
      const { e, score } = pool.splice(best, 1)[0];
      // past the first few, only what's worth a card; a narrowed view shows what it has
      if (!narrowed && n >= 4 && top < 1.5) break;
      const key = nameKey(e);
      if (names.has(key) || (e.g && pictures.has(e.g))) continue;
      names.add(key);
      if (e.g) pictures.add(e.g);
      add(kinds, e.c ?? ""), add(places, e.v ?? e.n), add(hours, e.a.slice(11, 13));
      cards.push({ e, day, h: day === w.today ? Math.max(hourOf(e.a), nowHour) : hourOf(e.a), soft: false, p: score });
      n++;
    }
  }
  // what's been on for weeks: on the first of the days, at the hour it's best (today, no earlier than now; late, not at all)
  const day = s.days[0]?.day;
  if (day) {
    let left = v.weekend ? 5 : 4;
    for (const e of [...lasting(s.running, 12), ...s.days[0].list.filter((x) => x.k === 1 && x.g && !x.lib)]) {
      if (!left) break;
      const key = nameKey(e);
      if (names.has(key) || (e.g && pictures.has(e.g))) continue;
      const on = v.weekend ? (s.days.find((d) => weekday(d.day) === 6)?.day ?? day) : day;
      let h = BEST[e.c ?? "social"] ?? 14;
      if (on === w.today && h < nowHour) {
        if (nowHour > (e.c === "nightlife" || e.c === "festivals" ? 20.5 : 16)) continue;
        h = nowHour;
      }
      names.add(key);
      if (e.g) pictures.add(e.g);
      cards.push({ e, day: on, h, soft: true });
      left--;
    }
  }
  // (those at one hour stay in the order they were chosen: the best first)
  return cards.sort((a, b) => cmp(a.day, b.day) || a.h - b.h || Number(a.soft) - Number(b.soft));
}

/**
 * Which ticket a view opens on. Today, or a weekend under way, the first: the table is at the clock's
 * own hour. Any other day, and a weekend to come, its best, a little rather in the evening: New Year's
 * Eve opened on a résumé clinic at ten in the morning, and turning to the night's fireworks says what
 * the day is; Christmas's weekend opened on Friday's dinner for six, with no picture and no address.
 */
export function opensOn(cards: Card[], w: Pick<World, "today">, v: View): number {
  if (v.weekend ? cards[0]?.day === w.today : v.day === w.today) return 0;
  let at = 0;
  let most = -Infinity;
  cards.forEach((c, i) => {
    const p = c.soft ? -1 : (c.p ?? 0) + (c.h >= 17 && c.h < 23 ? 0.6 : 0);
    if (p > most) (most = p), (at = i);
  });
  return at;
}

/**
 * The day the page opens on: today, until its evening is nearly over. At a quarter to ten on 21
 * December the page opened with the morning's storytimes: late, with fewer than three things left
 * that aren't a library's, it opens on tomorrow and says so.
 */
export function openDay(w: Omit<World, "days">): string {
  if (w.today < w.first || w.today >= w.to || w.now.slice(11, 13) < "20") return w.first;
  const left = w.evs.filter((e) => !e.k && !e.lib && dayOf(e.a) === w.today && e.a > shift(w.now, -30) && !isOver(e, w.now)).length;
  return left >= 3 ? w.first : addDays(w.today, 1);
}

/** How many events of each kind a view would show with that kind chosen; `every`: with no filter at all. */
export function kindCounts(w: World, v: View): Record<Category, number> & { all: number; free: number; every: number } {
  const out = Object.fromEntries(CATEGORIES.map((c) => [c, 0])) as Record<Category, number> & { all: number; free: number; every: number };
  out.all = out.free = out.every = 0;
  const here = inView(w, v);
  for (const e of w.evs) {
    if (!here(e)) continue;
    out.every++;
    if (!passes(e, { cat: null, area: v.area, price: v.price })) continue;
    out.all++;
    if (e.f) out.free++;
    if (e.c) out[e.c]++;
  }
  return out;
}

/** Kilometres between two points. */
export function km(a: { lat: number; lon: number }, lat: number, lon: number): number {
  const r = Math.PI / 180;
  const p = Math.sin(((lat - a.lat) * r) / 2);
  const q = Math.sin(((lon - a.lon) * r) / 2);
  return 12742 * Math.asin(Math.sqrt(p * p + Math.cos(a.lat * r) * Math.cos(lat * r) * q * q));
}
