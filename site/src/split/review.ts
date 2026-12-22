/**
 * 账本回顾 (2026-12-02, Steve's eighth of eight): a ledger's story, a page at a time: what it all
 * came to, where the money went, the day that cost the most, the dearest single thing, who paid,
 * and how few transfers square it. Worked out here from the ledger alone, so it is tested as it is
 * written (tests/split-screens.test.ts); ReviewPage.tsx shows it, paint.ts paints its picture.
 */
import type { Lang } from "../i18n";
import { expensesOf, paidBy, settlement, type Expense, type Ledger } from "./core";
import { byKind, type KindSpent } from "./kinds";
import { dayName, localDay, money, percent } from "./format";
import type { Category } from "./categories";
import { calledOf, CATEGORY_WORD } from "./lines";
import { facesOf, grainOf, SITE, type PictureFace } from "./picture";
import { say } from "./words";
import { worldOf } from "./worldname";
import type { World } from "./worlds";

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

/** What a bubble tea comes to, about, where each currency is spent (2026): the total is said in them too, and at what price. */
const TEA: Record<string, number> = { CAD: 750, CNY: 1800, USD: 650, HKD: 2800, EUR: 550, GBP: 500, JPY: 600, KRW: 5000, TWD: 6500, SGD: 600, AUD: 800 };

/** A sum in bubble teas: how many, and at what each; nothing when it doesn't come to two. */
export function inTeas(amount: number, currency: string): { cups: number; price: number } | null {
  const price = TEA[currency];
  const cups = price ? Math.round(amount / price) : 0;
  return cups > 1 ? { cups, price } : null;
}

/** Something worth telling on the picture: what it is, small, then the day, thing or person and what that came to. */
export type Told = { label: string; what: string; sum: string };

/** 账本回顾's picture, in words (paint.ts, paintReview, draws it): as the group reads it, so nobody is 你. */
export type ReviewPicture = {
  mark: string;
  /** the ledger's name, and the little world it stands on */
  name: string;
  world: World;
  days: string;
  spent: string;
  each: string;
  /** where it went: each kind, the most first, how much of it, and that in words ("餐饮 35%") */
  kinds: { kind: Category; part: number; said: string }[];
  /** the day that cost the most, over every day (or month) it ran; none for a single day */
  day?: Told;
  bars: { part: number; top: boolean }[];
  /** the dearest single thing, and who paid most */
  dearest: Told;
  payer?: Told & { face: PictureFace };
  /** how few transfers square it (or how many are still to make), and whether they are all made: then it has its seal */
  end: string;
  square: boolean;
  grain: number;
  scan: string;
  site: string;
  /** all of it, a line each: read out in its place */
  text: string;
};

export function reviewPicture(l: Ledger, r: Review, lang: Lang, year: number): ReviewPicture {
  const sum = (n: number) => money(n, l.currency, lang);
  const day = (d: string, weekday = false) => dayName(d, lang, year, weekday);
  const allKinds = r.kinds.reduce((n, k) => n + k.amount, 0);
  const allPaid = r.payers.reduce((n, p) => n + p.amount, 0);
  const left = r.transfers - r.done;
  const kinds = r.kinds.map((k) => ({ kind: k.kind, part: k.amount, said: `${say(lang, CATEGORY_WORD[k.kind])} ${percent(k.amount, allKinds, lang)}` }));
  const top = (b: Bar) => (r.by === "day" ? b.when === r.topDay.day : b.when === r.topDay.day.slice(0, 7));
  const face = facesOf(l, lang).find((f) => f.id === r.payers[0]?.id);
  const picture = {
    mark: say(lang, "reviewTitle"),
    name: l.name,
    world: worldOf(l),
    days: r.days > 1 ? say(lang, "reviewDays", { from: day(r.first), to: day(r.last), n: r.days }) : say(lang, "reviewOneDay", { day: day(r.first) }),
    spent: sum(r.spent),
    each: r.days > 1 ? say(lang, "reviewEach", { each: sum(r.each), daily: sum(r.daily) }) : say(lang, "reviewEachOnly", { each: sum(r.each) }),
    kinds,
    ...(r.days > 1 && { day: { label: say(lang, "reviewDaysHead"), what: day(r.topDay.day, true), sum: sum(r.topDay.amount) } }),
    bars: r.bars.map((b) => ({ part: b.amount, top: top(b) })),
    dearest: { label: say(lang, "reviewDearestHead"), what: calledOf(r.dearest, lang) ?? say(lang, "reviewMystery"), sum: sum(r.dearest.amount) },
    ...(face && { payer: { label: say(lang, "reviewPayersHead"), what: face.name, sum: percent(r.payers[0].amount, allPaid, lang), face } }),
    end: r.transfers === 0 ? say(lang, "momentNobody") : left === 0 ? (r.transfers === 1 ? say(lang, "momentOne") : say(lang, "momentTransfers", { n: r.transfers })) : left === 1 ? say(lang, "reviewEndLeftOne") : say(lang, "reviewEndLeft", { n: left }),
    square: left === 0,
    grain: grainOf(l),
    scan: say(lang, "posterScan"),
    site: SITE,
  };
  const row = (t: Told | undefined) => (t ? [say(lang, "reviewRow", { label: t.label, value: `${t.what} ${t.sum}` })] : []);
  const went = kinds.length ? [say(lang, "reviewRow", { label: say(lang, "reviewKindsHead"), value: kinds.slice(0, 3).map((k) => k.said).join(" · ") })] : [];
  const text = [picture.mark, picture.name, picture.days, `${say(lang, "reviewSpentHead")} ${picture.spent}`, picture.each, ...went, ...row(picture.day), ...row(picture.dearest), ...row(picture.payer), picture.end].join("\n");
  return { ...picture, text };
}
