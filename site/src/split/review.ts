/**
 * 账本回顾 (2026-12-02, Steve's eighth of eight): a ledger's story, a page at a time: what it all
 * came to, where the money went, the day that cost the most, the dearest single thing, who paid,
 * and how few transfers square it. Worked out here from the ledger alone, so it is tested as it is
 * written (tests/split-screens.test.ts); ReviewSheet.tsx shows it, paint.ts paints its picture.
 */
import type { Lang } from "../i18n";
import { expensesOf, paidBy, settlement, type Expense, type Ledger } from "./core";
import { byKind, type KindSpent } from "./kinds";
import { dayName, localDay, money, percent } from "./format";
import { CATEGORY_WORD, nameFor } from "./lines";
import { say } from "./words";

/** One bar of the spending over time: a day ("2026-11-14") or, past a month of days, a month ("2026-11"). */
export type Bar = { when: string; amount: number };

export type Review = {
  /** how many expenses (refunds aren't counted) */
  count: number;
  /** all that was spent, less what came back */
  spent: number;
  /** the first and the last day anything was spent on, and how many days that is, both counted */
  first: string;
  last: string;
  days: number;
  /** each person's even part of it, and each day's */
  each: number;
  daily: number;
  /** each kind of spending, the most first (kinds.ts) */
  kinds: KindSpent[];
  /** the spending over time, oldest first, every day (or month) from the first to the last, a day with nothing at nothing */
  bars: Bar[];
  /** whether `bars` are days or months */
  by: "day" | "month";
  /** the day that came to the most (the earliest, when two came to as much) */
  topDay: { day: string; amount: number };
  /** the dearest single expense (the earliest recorded, when two cost as much) */
  dearest: Expense;
  /** what each paid in all, the most first (the roster's order between equals), those who paid nothing left out */
  payers: { id: string; amount: number }[];
  /** the transfers that square it, and how many of them are done */
  transfers: number;
  done: number;
};

/** Days are shown one by one up to this many; past it, a month at a time. */
export const DAYS_SHOWN = 31;

const DAY = 86_400_000;
const dayNumber = (day: string) => Date.UTC(+day.slice(0, 4), +day.slice(5, 7) - 1, +day.slice(8, 10)) / DAY;
const dayOf = (n: number) => new Date(n * DAY).toISOString().slice(0, 10);

/** The ledger's story, or null while there is none to tell (nothing bought, or refunds came to all of it). */
export function reviewOf(l: Ledger): Review | null {
  const all = expensesOf(l);
  const bought = all.filter((e) => !e.refund);
  const spent = all.reduce((sum, e) => sum + (e.refund ? -e.amount : e.amount), 0);
  if (!bought.length || spent <= 0) return null;
  // (the day each was spent: the one it says, or the day it was recorded on this phone's calendar)
  const on = (e: Expense) => e.date ?? localDay(e.at);
  const perDay = new Map<string, number>();
  for (const e of all) perDay.set(on(e), (perDay.get(on(e)) ?? 0) + (e.refund ? -e.amount : e.amount));
  const sorted = [...perDay.keys()].sort();
  const first = sorted[0];
  const last = sorted[sorted.length - 1];
  const days = dayNumber(last) - dayNumber(first) + 1;
  const by = days > DAYS_SHOWN ? "month" : "day";
  const bars: Bar[] = [];
  if (by === "day") for (let n = dayNumber(first); n <= dayNumber(last); n++) bars.push({ when: dayOf(n), amount: Math.max(0, perDay.get(dayOf(n)) ?? 0) });
  else {
    const months = new Map<string, number>();
    for (const [day, amount] of perDay) months.set(day.slice(0, 7), (months.get(day.slice(0, 7)) ?? 0) + amount);
    let [y, m] = [+first.slice(0, 4), +first.slice(5, 7)];
    for (let when = first.slice(0, 7); when <= last.slice(0, 7); when = `${y}-${String(m).padStart(2, "0")}`) {
      bars.push({ when, amount: Math.max(0, months.get(when) ?? 0) });
      [y, m] = m === 12 ? [y + 1, 1] : [y, m + 1];
    }
  }
  const topDay = sorted.reduce((top, day) => ((perDay.get(day) ?? 0) > top.amount ? { day, amount: perDay.get(day) ?? 0 } : top), { day: first, amount: perDay.get(first) ?? 0 });
  const dearest = bought.reduce((top, e) => (e.amount > top.amount ? e : top));
  const paid = new Map<string, number>();
  for (const e of all) for (const [id, n] of Object.entries(paidBy(e))) paid.set(id, (paid.get(id) ?? 0) + (e.refund ? -n : n));
  const payers = l.members.map((m) => ({ id: m.id, amount: paid.get(m.id) ?? 0 })).filter((p) => p.amount > 0);
  payers.sort((a, b) => b.amount - a.amount);
  const plan = settlement(l);
  return {
    count: bought.length,
    spent,
    first,
    last,
    days,
    each: Math.round(spent / l.members.length),
    daily: Math.round(spent / days),
    kinds: byKind(l),
    bars,
    by,
    topDay,
    dearest,
    payers,
    transfers: plan.steps.length,
    done: plan.steps.filter((s) => s.paid).length,
  };
}

/** 账本回顾's picture, in words (paint.ts, paintReview, draws it): as the group reads it, so nobody is 你. */
export type ReviewPicture = {
  mark: string;
  name: string;
  days: string;
  spent: string;
  each: string;
  /** what each of four things came to: where it went, the dearest day, the dearest thing, who paid most */
  rows: { label: string; value: string; parts?: string[] }[];
  /** how few transfers square it (or how many are still to make), and whether they are all made */
  end: string;
  square: boolean;
  site: string;
  /** all of it, a line each: read out in its place */
  text: string;
};

/** The kinds named on the picture: the three it went on most. */
const KINDS_PICTURED = 3;

/** Where it went: each kind with its share, kept as pairs so the picture never cuts one in half (U8 #18). */
const kindsRow = (parts: string[], lang: Lang) => ({ label: say(lang, "reviewKindsHead"), value: parts.join(" · "), parts });

export function reviewPicture(l: Ledger, r: Review, lang: Lang, year: number): ReviewPicture {
  const sum = (n: number) => money(n, l.currency, lang);
  const day = (d: string, weekday = false) => dayName(d, lang, year, weekday);
  const allKinds = r.kinds.reduce((n, k) => n + k.amount, 0);
  const allPaid = r.payers.reduce((n, p) => n + p.amount, 0);
  const left = r.transfers - r.done;
  const rows = [
    ...(r.kinds.length ? [kindsRow(r.kinds.slice(0, KINDS_PICTURED).map((k) => `${say(lang, CATEGORY_WORD[k.kind])} ${percent(k.amount, allKinds, lang)}`), lang)] : []),
    ...(r.days > 1 ? [{ label: say(lang, "reviewDaysHead"), value: say(lang, "reviewTopDay", { day: day(r.topDay.day, true), amount: sum(r.topDay.amount) }) }] : []),
    { label: say(lang, "reviewDearestHead"), value: `${r.dearest.note || r.dearest.merchant || say(lang, "noNote")} ${sum(r.dearest.amount)}` },
    ...(r.payers.length ? [{ label: say(lang, "reviewPayersHead"), value: say(lang, "reviewPayerTop", { who: nameFor(l, r.payers[0].id, undefined, lang), share: percent(r.payers[0].amount, allPaid, lang) }) }] : []),
  ];
  const picture = {
    mark: say(lang, "reviewTitle"),
    name: l.name,
    days: r.days > 1 ? say(lang, "reviewDays", { from: day(r.first), to: day(r.last), n: r.days }) : say(lang, "reviewOneDay", { day: day(r.first) }),
    spent: sum(r.spent),
    each: r.days > 1 ? say(lang, "reviewEach", { each: sum(r.each), daily: sum(r.daily) }) : say(lang, "reviewEachOnly", { each: sum(r.each) }),
    rows,
    end: r.transfers === 0 ? say(lang, "momentNobody") : left === 0 ? (r.transfers === 1 ? say(lang, "momentOne") : say(lang, "momentTransfers", { n: r.transfers })) : left === 1 ? say(lang, "reviewEndLeftOne") : say(lang, "reviewEndLeft", { n: left }),
    square: left === 0,
    site: "changle.ca/split",
  };
  const text = [picture.mark, picture.name, picture.days, `${say(lang, "reviewSpentHead")} ${picture.spent}`, picture.each, ...rows.map((x) => say(lang, "reviewRow", { label: x.label, value: x.value })), picture.end].join("\n");
  return { ...picture, text };
}
