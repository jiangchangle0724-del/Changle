// 每周都开 (T154, 2026-12-25): a group buy that comes round every week. Once it closes, the next one is put up by itself: the
// same goods, prices and places, its times and the dates in its words so many weeks later, its limits full again. It
// takes orders at once, or from the day and the hour its merchant said. One whose orders nobody has looked at waits until
// somebody does, and one nobody ordered from three weeks running isn't put up again: a buyer never orders where there's
// no one. Pure rules; the timer puts them up (src/server/rolls.ts).
import { isAway, type Away } from "./away";
import { toField, vancouverDay } from "./time";
import { autoTitle } from "./title";
import type { OfferBook, Order } from "./types";

const DAY = 86_400_000;
const WEEK = 7 * DAY;
const MINUTE = 60_000;
/** Minutes in a week, which an opening time is one of: from Sunday's midnight on Vancouver's clock. */
export const WEEK_MINUTES = 7 * 24 * 60;

export interface Weekly {
  /** when the next one takes orders: so many minutes into the week, or null: as soon as this one closes */
  opens: number | null;
  /** 下周歇一次: the next one comes a week later than it would */
  skip?: true;
}
/** …as it's kept: `quiet`, how many before this one, one after another, nobody ordered from. */
export interface KeptWeekly extends Weekly {
  quiet?: number;
}

/** As a merchant's page sends it: null for one that isn't every week's, "bad" when it doesn't hold. */
export function readWeekly(value: unknown): Weekly | null | "bad" {
  if (value === null || value === undefined) return null;
  if (typeof value !== "object" || Array.isArray(value)) return "bad";
  const { opens, skip } = value as Record<string, unknown>;
  if (opens !== null && !(typeof opens === "number" && Number.isInteger(opens) && opens >= 0 && opens < WEEK_MINUTES)) return "bad";
  return { opens, ...(skip === true ? { skip: true as const } : {}) };
}

/** …and out of the table: "" for none. */
export function weeklyIn(text: unknown): KeptWeekly | null {
  if (typeof text !== "string" || !text) return null;
  try {
    const kept = JSON.parse(text) as KeptWeekly;
    const read = readWeekly(kept);
    return read && read !== "bad" ? { ...read, ...(kept.quiet ? { quiet: Math.max(0, Math.floor(kept.quiet)) } : {}) } : null;
  } catch {
    return null;
  }
}
/** What a merchant's page shows of it. */
export const weeklyOut = (weekly: KeptWeekly | null | undefined): Weekly | null => (weekly ? { opens: weekly.opens, ...(weekly.skip ? { skip: true as const } : {}) } : null);

/** So many minutes into the week, on Vancouver's clock. */
export function weekMinute(at: number): number {
  const [day, clock] = toField(at).split("T");
  const [hour, minute] = clock.split(":").map(Number);
  return new Date(`${day}T00:00:00Z`).getUTCDay() * 24 * 60 + hour * 60 + minute;
}
/** The first moment after `at` that so many minutes into a week are up. */
export const nextAt = (at: number, minute: number): number => at - (at % MINUTE) + ((minute - weekMinute(at) + WEEK_MINUTES - 1) % WEEK_MINUTES + 1) * MINUTE;

export interface NextTimes {
  closesAt: number;
  /** when it takes orders; null: as soon as it's put up */
  opensAt: number | null;
  /** days from this one to it: whole weeks */
  days: number;
}

/**
 * When the one after a group buy that closes then closes and opens: a week on (two, where the next is left out), and so
 * many more that it's at least a day away and its shop isn't off on the day it closes (休息几天).
 */
export function nextTimes(closesAt: number, weekly: Weekly, now: number, away: Away | null = null): NextTimes {
  let days = weekly.skip ? 14 : 7;
  while (closesAt + days * DAY < now + DAY || isAway(away, now, vancouverDay(closesAt + days * DAY))) days += 7;
  const next = closesAt + days * DAY;
  // (in the week that ends as it closes: after one left out, it's still to open for that week)
  const opens = weekly.opens === null ? next - WEEK : nextAt(next - WEEK, weekly.opens);
  return { closesAt: next, opensAt: opens < next && opens > now ? opens : null, days };
}

// ---------- the dates in what's written ----------

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const LONG = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];
const MONTH_WORD = "(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)";
/** A date is one of this group buy's within so many days of its closing. */
const NEAR = 21;
/** What's half a pound of, or half price: "1/2 磅" is no day. */
const NOT_DAY = /^\s*(?:磅|斤|公斤|千克|克|两(?![天日处个])|只|份|个|盒|袋|条|杯|块|板|箱|价|折|lbs?\b|kg\b|g\b|oz\b|pounds?\b|cups?\b|price\b|off\b|dozen\b|doz\b|chicken\b|duck\b)/i;
/** What stands by a day: "1/2 周六". */
const DAY_WORD = /^\s*[（(]?\s*(?:周|星期|礼拜|号|日|截|取|送|开|团|mon|tue|wed|thu|fri|sat|sun)/i;
const FRACTIONS = new Set(["1/2", "1/3", "1/4", "2/3", "3/4"]);

/** The day so called nearest to `around`, or null: none, or none of this group buy's. */
function dayNear(month: number, day: number, around: number): Date | null {
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const at = new Date(`${vancouverDay(around)}T00:00:00Z`);
  const days = [-1, 0, 1].map((by) => new Date(Date.UTC(at.getUTCFullYear() + by, month - 1, day))).filter((one) => one.getUTCMonth() === month - 1);
  const near = days.sort((a, b) => Math.abs(a.getTime() - at.getTime()) - Math.abs(b.getTime() - at.getTime()))[0];
  return near && Math.abs(near.getTime() - at.getTime()) <= NEAR * DAY ? near : null;
}
const later = (date: Date, days: number): Date => new Date(date.getTime() + days * DAY);
const ordinal = (day: number): string => (day % 10 === 1 && day !== 11 ? "st" : day % 10 === 2 && day !== 12 ? "nd" : day % 10 === 3 && day !== 13 ? "rd" : "th");
/** Written as the other was: with a nought in front or without. */
const like = (n: number, was: string): string => (was.length === 2 && was[0] === "0" ? String(n).padStart(2, "0") : String(n));
const monthLike = (month: number, was: string): string => {
  const word = LONG.includes(was.toLowerCase()) && was.length > 3 ? LONG[month] : MONTHS[month];
  return was === was.toUpperCase() ? word.toUpperCase() : /^[A-Z]/.test(was) ? word[0].toUpperCase() + word.slice(1) : word;
};

/**
 * What's written of a group buy that closes at `around`, for one so many days later: its own dates move with it (12月27日,
 * 12/27, 12/27-28, Dec 27, 2026-12-27); everything else, and any date that isn't near it, stays as it's written.
 */
export function shiftDates(text: string, around: number, days: number): string {
  if (!text || !days) return text;
  const move = (month: number, day: number) => {
    const was = dayNear(month, day, around);
    return was && later(was, days);
  };
  const pattern = new RegExp(
    [
      String.raw`(?<iso>\d{4}-\d{2}-\d{2})`,
      String.raw`(?<zm>\d{1,2})(?<zg>\s*月\s*)(?<zd>\d{1,2})(?:(?<zu1>\s*[日号])?(?<zr>\s*[-–~～至到]\s*)(?<ze>\d{1,2})(?!\d|\s*月))?(?<zu>\s*[日号])?`,
      // (with what stands before it, and not a look behind: an iPhone before iOS 16.4 can't, and this is in a merchant's first download)
      String.raw`(?<sp>^|[^\d/.$¥:])(?<sm>\d{1,2})(?<sg>[/.])(?<sd>\d{1,2})(?:(?<sr>\s*[-–~～至到]\s*)(?<se>\d{1,2})(?![\d/.:]))?(?![\d/])`,
      String.raw`\b(?<em>${MONTH_WORD})(?<eg>\.?\s+)(?<ed>\d{1,2})(?<eo>st|nd|rd|th)?\b(?!\s*(?:am|pm|:))`,
      String.raw`\b(?<fd>\d{1,2})(?<fo>st|nd|rd|th)?(?<fg>\s+(?:of\s+)?)(?<fm>${MONTH_WORD})\b`,
    ].join("|"),
    "giu",
  );
  return text.replace(pattern, (...found) => {
    const all = found[0] as string;
    const g = found[found.length - 1] as Record<string, string | undefined>;
    const after = text.slice((found[found.length - 3] as number) + all.length);
    if (g.iso) {
      const [year, month, day] = g.iso.split("-").map(Number);
      const was = dayNear(month, day, around);
      return was && was.getUTCFullYear() === year ? later(was, days).toISOString().slice(0, 10) : all;
    }
    if (g.zm && g.zd) {
      const next = move(Number(g.zm), Number(g.zd));
      if (!next) return all;
      const first = `${like(next.getUTCMonth() + 1, g.zm)}${g.zg}${like(next.getUTCDate(), g.zd)}`;
      const end = g.ze ? move(Number(g.zm), Number(g.ze)) : null;
      if (!g.ze || !end) return `${first}${g.ze ? `${g.zu1 ?? ""}${g.zr}${g.ze}` : ""}${g.zu ?? ""}`;
      return `${first}${g.zu1 ?? ""}${g.zr}${end.getUTCMonth() === next.getUTCMonth() ? "" : `${end.getUTCMonth() + 1}${g.zg}`}${like(end.getUTCDate(), g.ze)}${g.zu ?? ""}`;
    }
    if (g.sm && g.sd) {
      // ("12.27" is a price as much as a day, and "1/2" half of something: a day only where it says so)
      if (NOT_DAY.test(after) || ((g.sg === "." || FRACTIONS.has(`${g.sm}/${g.sd}`)) && !DAY_WORD.test(after))) return all;
      const next = move(Number(g.sm), Number(g.sd));
      if (!next) return all;
      const first = `${g.sp}${like(next.getUTCMonth() + 1, g.sm)}${g.sg}${like(next.getUTCDate(), g.sd)}`;
      const end = g.se ? move(Number(g.sm), Number(g.se)) : null;
      if (!g.se || !end) return `${first}${g.se ? `${g.sr}${g.se}` : ""}`;
      return `${first}${g.sr}${end.getUTCMonth() === next.getUTCMonth() ? "" : `${end.getUTCMonth() + 1}${g.sg}`}${like(end.getUTCDate(), g.se)}`;
    }
    const [word, day] = g.em ? [g.em, g.ed] : [g.fm!, g.fd];
    const next = move(MONTHS.indexOf(word.slice(0, 3).toLowerCase()) + 1, Number(day));
    if (!next) return all;
    const month = monthLike(next.getUTCMonth(), word);
    const number = `${next.getUTCDate()}${g.eo || g.fo ? ordinal(next.getUTCDate()) : ""}`;
    return g.em ? `${month}${g.eg}${number}` : `${number}${g.fg}${month}`;
  });
}

/** What the next one's called: nobody wrote it, by its goods and its own day; else as written, its dates moved on and 第 8 期 the ninth. */
export function nextTitle(title: string, goods: readonly string[], closesAt: number, next: number): string {
  for (const lang of ["zh", "en"] as const) if (title === autoTitle(goods, closesAt, lang)) return autoTitle(goods, next, lang);
  return shiftDates(title, closesAt, Math.round((next - closesAt) / DAY)).replace(/第(\s*)(\d{1,4})(\s*)(期|团|次|回|弹)/gu, (_all, a: string, n: string, b: string, word: string) => `第${a}${Number(n) + 1}${b}${word}`);
}

// ---------- the next one ----------

/** The document its merchant would have sent for the next one (src/engine/offer.ts readOffer reads it): no part has an id, so each is new. */
export function nextInput(book: OfferBook, doors: ReadonlyMap<string, string>, times: NextTimes): Record<string, unknown> {
  const { offer } = book;
  const { days } = times;
  const on = (text: string) => shiftDates(text, offer.closesAt, days);
  return {
    title: nextTitle(offer.title, book.items.map((item) => item.name), offer.closesAt, times.closesAt),
    note: on(offer.note),
    closesAt: times.closesAt,
    opensAt: times.opensAt,
    roster: offer.roster,
    open: true,
    items: book.items.map(({ id: _id, sold: _sold, ...item }) => ({ ...item, detail: on(item.detail), sale: item.sale && { ...item.sale, from: item.sale.from + days * DAY, until: item.sale.until + days * DAY } })),
    points: book.points.map(({ id, exact: _exact, ...point }) => ({ ...point, hours: on(point.hours), door: doors.get(id) ?? "" })),
    rules: book.rules.map(({ id: _id, ...rule }) => ({ ...rule, hours: on(rule.hours) })),
    deals: book.deals,
    slots: offer.slots ?? null,
  };
}

/** A closed one's next isn't put up later than so long after it. */
export const ROLL_WITHIN = 6 * DAY;
/** …nor once so many of them, one after another, had no order at all. */
export const QUIET_MAX = 3;

export type HeldWhy = "unseen" | "quiet";
/**
 * Why the next isn't put up yet: this one's orders wait for somebody to look at them (not one confirmed, paid or handed
 * over), or it's the third in a row that nobody ordered from. `standing`: its orders that stand; `answered`: of those, the
 * ones somebody has done something about.
 */
export const heldWhy = ({ standing, answered, quiet = 0 }: { standing: number; answered: number; quiet?: number }): HeldWhy | null =>
  standing > 0 ? (answered > 0 ? null : "unseen") : quiet + 1 >= QUIET_MAX ? "quiet" : null;

/** …from its orders, for its merchant's page. */
export function heldOf(orders: readonly Pick<Order, "status" | "paidAt" | "pickedAt">[], weekly: KeptWeekly): HeldWhy | null {
  const standing = orders.filter((order) => order.status !== "cancelled");
  return heldWhy({ standing: standing.length, answered: standing.filter((order) => order.status === "confirmed" || order.paidAt !== null || order.pickedAt !== null).length, quiet: weekly.quiet });
}

/** The day and time a field says it opens, as minutes into the week, and back. */
export const opensOf = (day: number, clock: string): number | null => {
  const m = /^(\d{2}):(\d{2})/.exec(clock);
  return m && day >= 0 && day < 7 ? day * 24 * 60 + Number(m[1]) * 60 + Number(m[2]) : null;
};
export const opensParts = (minute: number): { day: number; clock: string } => {
  const left = minute % (24 * 60);
  return { day: Math.floor(minute / (24 * 60)), clock: `${String(Math.floor(left / 60)).padStart(2, "0")}:${String(left % 60).padStart(2, "0")}` };
};
