/** Descriptions and estimates from the person's own lines, in one currency (onemoney.ts). No advice. */
import { summarize, type Entry, type Totals } from "../core/analytics";
import { addDays, addMonths, daysBetween, monthOf, type Day } from "../core/dates";
import { newId } from "../core/ids";
import { add, exponentOf, total } from "../core/money";
import type { Charge, Recurring } from "../core/recurring";
import { following, SHAPES } from "../core/rhythm";
import { fold } from "../core/text";
import type { Store } from "../vault/sync";
import { netWorth } from "./balances";
import { budgetsOf } from "./budgets";
import { USUAL_MONTHS, usualAmount } from "./average";
import { MIN_LINES, wholeMove } from "./insightBasics";
import { chargedAgain } from "./cancelling";
import { aheadOf } from "./left";
import { accounts, BOOK, txns } from "./ledger";
import { onceFor } from "./once";
import { inOne, rawOf } from "./onemoney";
import { lineMerchant, overviewData, paceOf } from "./overview";
import { stillOut, type Waiting } from "./paidback";
import { allKnown, FRESH_DAYS, reachOf, wholeBy } from "./reach";
import { comingRound, costOf, LOOKBACK_MONTHS, SELDOM_MONTHS, yearOf, type Known } from "./series";
import { counted, nearTwice, twice, type LinePick } from "./transactions";
import { dayOf, tripsOf, type Trip } from "./trips";

const CHANGE_PERCENT = 30, CHANGE_DOLLARS = 50;
const PRICE_PERCENT = 5, MISSED_DAYS = 10, BILL_DAYS = 7, FORECAST_DAY = 7;
const PEAK_MONTHS = 6, PEAK_MULTIPLE = 2, RECAP_WEEKS = 8;
/** A trip is told of for so many days after it: its last statement comes in weeks later. */
const TRIP_DAYS = 50;
/** More than usual was spent because of a trip, where so much of the difference (per cent) was spent on it. */
const AWAY_PERCENT = 40;

type Finding =
  | { kind: "over"; by: number }
  | { kind: "under"; by: number }
  /** `away`: how much of it was spent on a trip, where that is why. */
  | { kind: "rise"; category: string; now: number; usual: number; away?: { trip: Trip; amount: number } }
  | { kind: "fall"; category: string; now: number; usual: number }
  | { kind: "kept"; share: number; months: number }
  | { kind: "recurring"; yearly: number; count: number }
  | { kind: "price"; merchant: string; usual: number; amount: number }
  | { kind: "new"; merchant: string; amount: number }
  | { kind: "stopped"; merchant: string; amount: number; due: Day }
  | { kind: "bill"; merchant: string; amount: number; due: Day; account: string; asOf: Day; balance: number; available: number }
  /** `spent`: what is spent of it by now. */
  | { kind: "forecast"; amount: number; spent: number; last: number | null; budget: number | null }
  | { kind: "unusual"; category: string; merchant: string; amount: number; usual: number }
  | { kind: "copies"; twice: number; nearTwice: number }
  | { kind: "weekly"; amount: number; category: string | null; average: number; change: number }
  /** What is still to come back of payments (ACC-11); of a single one, whose it was and when. */
  | { kind: "waiting"; amount: number; n: number; merchant: string; day: Day }
  /** Charged after the day the person said it was cancelled (ACC-12). */
  | { kind: "again"; merchant: string; amount: number; day: Day }
  /** One that ended not long ago, and what it took (ACC-13). */
  | { kind: "trip"; trip: Trip; amount: number };

const priority = { warn: 0, notice: 1, info: 2 };
type Severity = keyof typeof priority;
export type Insight = Finding & {
  id: string; month: string; currency: string; severity: Severity; rank: number; pick: LinePick;
};
type Put = (finding: Finding, severity: Severity, amount: number, pick: LinePick, subject?: string) => void;
type KindOf = ReturnType<typeof overviewData>["kindOf"];

/** For figures spanning several categories, take the person to the largest contributor. */
function largest(t: Totals, kindOf: KindOf, income = false): string | null {
  let best: string | null = null, amount = income ? t.unsortedIn : t.unsortedOut;
  const sign = (income ? t.income : t.spending) < 0 ? -1 : 1;
  for (const [id, n] of Object.entries(t.byCategory)) {
    if (kindOf(id) !== (income ? "income" : "expense")) continue;
    if (sign * n > sign * amount || (n === amount && best !== null && id < best)) { best = id; amount = n; }
  }
  return best;
}

/** The trip most of this category was spent on this month, and how much. */
function awayIn(trips: readonly Trip[], category: string, currency: string, month: string): { trip: Trip; amount: number } | undefined {
  let most: { trip: Trip; amount: number } | undefined;
  for (const trip of trips) {
    const amount = total(trip.lines.filter((l) => monthOf(dayOf(l)) === month && l.classified.category === category && !l.txn.splits?.length).map(counted).filter((c) => c.currency === currency).map((c) => -c.amount));
    if (amount > (most?.amount ?? 0)) most = { trip, amount };
  }
  return most;
}

/** Compare like calendar days, clipping at the end of a shorter month. Use the unrounded sum
 * for both thresholds. When there is no spending yet, open a month that explains the fall.
 * `fresh`: every account is known to today. With a statement still to come, more than usual
 * is more all the same; less is not said. */
function changes(entries: Entry[], kindOf: KindOf, currency: string, today: Day, now: Totals, fresh: boolean, trips: readonly Trip[], put: Put): void {
  const month = monthOf(today), first = month + "-01";
  // A missing statement is not a month of zero spending. Require evidence of
  // activity in each month, but a particular category may genuinely be absent.
  const start = addMonths(first, -USUAL_MONTHS);
  const months = new Set(entries.filter((e) => e.posted < first && e.posted >= start).map((e) => monthOf(e.posted)));
  if (months.size < USUAL_MONTHS) return;
  const prior = Array.from({ length: USUAL_MONTHS }, (_, i) => {
    const from = addMonths(first, -i - 1), to = addMonths(today, -i - 1);
    return { month: monthOf(from), sums: summarize(entries, kindOf, { from, to })[currency]?.byCategory ?? {} };
  });
  const history = summarize(entries, kindOf, { from: start, to: addDays(first, -1) })[currency];
  if (!history) return;
  for (const category of Object.keys(history.byCategory)) {
    if (kindOf(category) !== "expense") continue;
    const amount = now.byCategory[category] ?? 0;
    const sum = total(prior.map((p) => p.sums[category] ?? 0));
    const delta = amount * USUAL_MONTHS - sum;
    if (sum <= 0 || amount < 0 || (delta < 0 && !fresh) || Math.abs(delta) * 100 < CHANGE_PERCENT * sum ||
        Math.abs(delta) < USUAL_MONTHS * CHANGE_DOLLARS * 10 ** exponentOf(currency)) continue;
    const reference = prior.reduce((a, b) => (a.sums[category] ?? 0) >= (b.sums[category] ?? 0) ? a : b);
    const more = delta > 0 ? awayIn(trips, category, currency, month) : undefined, away = more && more.amount * USUAL_MONTHS * 100 >= delta * AWAY_PERCENT ? { away: more } : {};
    put(delta > 0 ? { kind: "rise", category, now: amount, usual: usualAmount(sum), ...away } : { kind: "fall", category, now: amount, usual: usualAmount(sum) },
      "notice", Math.abs(delta) / USUAL_MONTHS, { currency, category, month: category in now.byCategory ? month : reference.month }, category);
  }
  if (history.income > 0 && history.net >= 0) {
    const category = largest(history, kindOf, true);
    const received = entries.filter((e) => e.posted >= start && e.posted < first &&
      (e.splits?.length ? e.splits : [e]).some((part) => part.category === category && part.amount > 0));
    const latest = received.reduce((day, e) => e.posted > day ? e.posted : day, "");
    put({ kind: "kept", share: history.net / history.income * 100, months: USUAL_MONTHS }, "info", history.net,
      { currency, category, kind: "income", month: latest ? monthOf(latest) : prior[0]!.month });
  }
}

/** Monday. Compare the seven days just finished with the eight weeks before them. */
function recap(entries: Entry[], kindOf: KindOf, currency: string, today: Day, put: Put): void {
  if (daysBetween("1970-01-05", today) % 7 !== 0) return;
  const from = addDays(today, -7), start = addDays(from, -7 * RECAP_WEEKS);
  const secondWeek = addDays(start, 7);
  if (!entries.some((e) => e.posted < secondWeek)) return;
  const week = summarize(entries, kindOf, { from, to: addDays(today, -1) })[currency];
  if (!week || week.spending <= 0) return;
  const past = summarize(entries, kindOf, { from: start, to: addDays(from, -1) })[currency];
  if (!past) return;
  const average = Math.round(past.spending / RECAP_WEEKS);
  const category = largest(week, kindOf);
  // A week can straddle two months. Open the side with more of that category's spending.
  const end = monthOf(addDays(today, -1));
  const last = summarize(entries, kindOf, { from: end + "-01", to: addDays(today, -1) })[currency];
  const value = (t?: Totals) => (category ? t?.byCategory[category] : t?.unsortedOut) ?? 0;
  const month = value(last) * 2 >= value(week) ? end : monthOf(from);
  put({ kind: "weekly", category, amount: week.spending, average, change: week.spending - average },
    "info", week.spending, { currency, category, month }, from);
}

/** Only a paying account can establish what is available before a bill. A card's
 * statement balance describes debt, not the amount available to charge. `seen`: how far each
 * account is known; what a statement not in yet may hold has not failed to come. */
function schedules(store: Store, today: Day, byAccount: Map<string, Charge[]>, seen: Known, put: Put) {
  const first = monthOf(today) + "-01", end = addMonths(first, 1);
  const active: Recurring[] = [];
  let paid = 0, upcoming = 0;
  let largestDue: { amount: number; pick: LinePick } | undefined;
  let holdings: ReturnType<typeof netWorth>["holdings"] | undefined, pays: ReturnType<typeof aheadOf> | undefined;
  for (const [id, charges] of byAccount) {
    const byId = new Map(charges.map((c) => [c.id, c]));
    // One overdue occurrence in the detector's grace period need not cancel the next one.
    const ordered = comingRound(charges, seen(id)).map((r) => {
      let due = r.next;
      do if (due < today) due = following(due, r); while (due < today && r.next > seen(id));
      return { r, due };
    });
    let earlier = 0;
    for (const { r, due } of ordered.sort((a, b) => a.due.localeCompare(b.due))) {
      const { merchant, currency, ids, rhythm } = r;
      const pick = { currency, merchant }, subject = ids[0]!;
      const lines = ids.map((k) => byId.get(k)!);
      const amount = -lines.at(-1)!.amount;
      for (const c of lines) if (c.posted >= first) paid = add(paid, -c.amount);
      if (r.over) continue;
      const missed = addDays(r.next, MISSED_DAYS);
      if (missed <= seen(id)) {
        if (missed >= first) put({ kind: "stopped", merchant, amount: r.typical, due: r.next }, "notice", r.typical, pick, subject);
        continue;
      }
      if (!r.active) continue;
      active.push(r);
      if (r.last >= first) {
        // Exclude the newest payment from its own benchmark (same lower median as findRecurring).
        const old = lines.slice(0, -1).map((c) => -c.amount).sort((a, b) => a - b);
        const usual = old[Math.floor((old.length - 1) / 2)]!;
        if (Math.abs(amount - usual) * 100 > PRICE_PERCENT * usual)
          put({ kind: "price", merchant, usual, amount }, "notice", amount, pick, subject);
        // First recognizable occurrence, including a weekly run that has paid again since.
        if (lines[SHAPES[rhythm].least - 1]!.posted >= first)
          put({ kind: "new", merchant, amount }, "notice", amount, pick, subject);
      }
      // (the same as the calendar expects of it; a weekly subscription may still come due several times)
      const cost = costOf(r, lines), expected = cost(due).amount;
      r.yearly = yearOf(r, lines, expected);
      if (due < today) continue;
      if (due < end && expected > (largestDue?.amount ?? 0)) largestDue = { amount: expected, pick };
      for (let on = due; on < end; on = following(on, r)) upcoming = add(upcoming, cost(on).amount);
      if (daysBetween(today, due) > BILL_DAYS) continue;
      holdings ??= netWorth(store, today).holdings;
      const holding = holdings.find((h) => h.account.id === id);
      const balance = holding?.worth ?? null, asOf = holding?.today?.asOf ?? today;
      if (!holding || holding.account.kind === "credit" || balance === null || asOf > today || daysBetween(asOf, today) > BILL_DAYS) continue;
      // (pay that comes in before it is there to pay it with)
      pays ??= aheadOf(store, today, addDays(today, BILL_DAYS));
      const pay = total(pays.flatMap((a) => a.items).filter((d) => d.kind === "pay" && d.account === id && d.day <= due).map((d) => d.amount));
      const available = total([balance, pay, -earlier]);
      if (expected > available) put({ kind: "bill", merchant, amount: expected, due, account: holding.account.name,
        asOf, balance, available }, "warn", expected, pick, subject);
      earlier = add(earlier, expected);
    }
  }
  if (active.length) {
    const largest = active.reduce((a, b) => a.yearly >= b.yearly ? a : b);
    const yearly = total(active.map((r) => r.yearly));
    put({ kind: "recurring", yearly, count: active.length }, "info", yearly, { currency: largest.currency, merchant: largest.merchant });
  }
  return { paid, upcoming, largestDue };
}

type Peak = { charge: Charge; amount: number };
type Ledger = {
  entries: Entry[]; byAccount: Map<string, Charge[]>; current: Map<string, Entry>;
  peaks: Map<string, Map<string, Peak>>;
};

/** Compare this month's largest single charge with the median of the previous six
 * monthly highs. A missing month is not a zero-dollar payment. */
function unusual(peaks: Ledger["peaks"], month: string, put: Put): void {
  for (const [category, months] of peaks) {
    const peak = months.get(month);
    if (!peak) continue;
    const history = [...months].filter(([m]) => m < month).map(([, p]) => p.amount).sort((a, b) => a - b);
    if (!history.length || peak.amount <= history.at(-1)!) continue;
    const mid = Math.floor(history.length / 2);
    const usual = (history[mid]! + history[history.length - 1 - mid]!) / 2;
    if (peak.amount < PEAK_MULTIPLE * usual) continue;
    const { merchant, currency } = peak.charge;
    put({ kind: "unusual", category, merchant, amount: peak.amount, usual: Math.round(usual) },
      "notice", peak.amount, { currency, category, month }, category);
  }
}

/** Classify once through the overview. Filter whole moves before counting activity;
 * a mixed split counts as one line and only its spending parts can recur or set a high. */
function ledgers(store: Store, today: Day) {
  const first = monthOf(today) + "-01", from = addMonths(first, -LOOKBACK_MONTHS), back = addMonths(first, -SELDOM_MONTHS), since = addMonths(first, -PEAK_MONTHS);
  const held = new Map(accounts(store).filter((a) => !a.closed && !a.excluded).map((a) => [a.id, a.currency]));
  const source = txns(store).filter((t) => held.has(t.account) && !t.pair && t.posted >= back && t.posted <= today)
    .map((txn) => ({ txn, currency: held.get(txn.account)! }));
  // Don't classify the entire history for currencies that cannot possibly meet the gate.
  const counts = new Map<string, number>();
  for (const { txn, currency } of source) if (txn.posted >= first) counts.set(currency, (counts.get(currency) ?? 0) + 1);
  const all = source.filter(({ currency }) => (counts.get(currency) ?? 0) >= MIN_LINES), eligible = all.filter(({ txn }) => txn.posted >= from);
  const { entries, charges, kindOf } = overviewData(store, { from, to: today, asOf: today, back }, all);
  const byId = new Map(charges.map((c) => [c.id, c]));
  const groups = new Map<string, Ledger>();
  entries.forEach((entry, i) => {
    const { txn, currency } = eligible[i]!;
    const split = entry.splits?.length;
    if (wholeMove(entry, kindOf)) return;
    if (!groups.has(currency)) groups.set(currency, { entries: [], byAccount: new Map(), current: new Map(), peaks: new Map() });
    const group = groups.get(currency)!;
    group.entries.push(entry);
    if (entry.posted >= first) group.current.set(txn.id, entry);
    const charge = byId.get(txn.id);
    if (!charge || (!split && kindOf(entry.category ?? "") === "income")) return;
    const parts = split ? summarize([entry], kindOf)[currency] : undefined;
    if (parts) charge.amount = -parts.spending;
    if (charge.amount >= 0) return;
    if (!group.byAccount.has(txn.account)) group.byAccount.set(txn.account, []);
    group.byAccount.get(txn.account)!.push(charge);
    if (entry.posted < since) return;
    const month = monthOf(entry.posted);
    const consider = (category: string, amount: number) => {
      if (amount <= 0 || kindOf(category) !== "expense") return;
      if (!group.peaks.has(category)) group.peaks.set(category, new Map());
      const peaks = group.peaks.get(category)!;
      const was = peaks.get(month);
      if (!was || was.amount < amount || (was.amount === amount && charge.id < was.charge.id)) peaks.set(month, { amount, charge });
    };
    if (parts) for (const [category, amount] of Object.entries(parts.byCategory)) consider(category, amount);
    else if (entry.category) consider(entry.category, -entry.amount);
  });
  // (what was seldom charged, before the entries begin)
  for (const c of charges) if (c.posted < from) {
    const accounts = groups.get(c.currency)?.byAccount;
    accounts?.set(c.account, [...(accounts.get(c.account) ?? []), c]);
  }
  return { groups, kindOf };
}

/** All amounts stay in their own currency. Rank is expressed in nominal whole currency
 * units for ordering alone, so a three-decimal currency gets no artificial advantage. */
export const insightsOf = (book: Store, today: Day): Insight[] => {
  const store = inOne(book);
  return onceFor(store, `insights ${today}`, () => findAll(store, today));
};

/** What was charged though the person said that it was cancelled. */
const againOf = (store: Store, today: Day): Insight[] => chargedAgain(store, today).map(({ charge: { merchant, currency, amount, posted: day }, word }) =>
  ({ kind: "again", merchant, amount: -amount, day, id: JSON.stringify(["again", currency, word.id, monthOf(day)]), month: monthOf(today), currency, severity: "warn", rank: -amount / 10 ** exponentOf(currency), pick: { merchant, currency } }));

/** What the person waits for, a currency at a time: whatever the month, and before what is only good to know. */
function waitsOf(store: Store, month: string): Insight[] {
  const by = new Map<string, Waiting[]>();
  for (const wait of stillOut(store)) {
    const { currency } = counted(wait.row);
    by.set(currency, [...(by.get(currency) ?? []), wait]);
  }
  return [...by].map(([currency, [first, ...more]]): Insight => {
    const amount = total([first!, ...more].map((w) => w.left)), { txn, classified } = first!.row, merchant = lineMerchant(txn, classified);
    return { kind: "waiting", amount, n: more.length + 1, merchant, day: txn.date ?? txn.posted, id: JSON.stringify(["waiting", currency, more.length ? "" : txn.id, month]), month, currency, severity: "warn",
      // (after what is about to go wrong, or has)
      rank: amount / 10 ** exponentOf(currency) - 1e9, pick: { merchant, currency } };
  });
}

/** The latest trip, for some weeks after it. */
function tripOf(trips: readonly Trip[], today: Day): Insight[] {
  const trip = trips.find((t) => t.to <= today);
  if (!trip || daysBetween(trip.to, today) > TRIP_DAYS) return [];
  const { currency, spent: amount } = trip.sums[0]!, month = monthOf(trip.to);
  return [{ kind: "trip", trip, amount, id: JSON.stringify(["trip", currency, trip.id, month]), month: monthOf(today), currency, severity: "notice", rank: amount / 10 ** exponentOf(currency), pick: { currency, month, category: trip.sums[0]!.shares[0]?.category ?? null } }];
}

function findAll(store: Store, today: Day): Insight[] {
  const month = monthOf(today), first = month + "-01";
  const { groups, kindOf } = ledgers(store, today);
  const eligible = [...groups].filter(([, g]) => g.current.size >= MIN_LINES);
  const own = rawOf(store), trips = tripsOf(own), said = [...againOf(store, today), ...waitsOf(own, month), ...tripOf(trips, today)];
  if (!eligible.length) return said;
  const exact = twice(own), near = nearTwice(own);
  const day = daysBetween(first, today) + 1, daysLeft = daysBetween(today, addMonths(first, 1)) - 1;
  const budgets = day >= FORECAST_DAY ? budgetsOf(store) : [];
  const found: Insight[] = said;
  const reach = reachOf(store, today), seen: Known = (account) => reach.get(account)?.seen ?? today;
  for (const [currency, { entries, byAccount, current, peaks }] of eligible) {
    const put: Put = (finding, severity, amount, pick, subject = "") => {
      const id = JSON.stringify([finding.kind, currency, subject, month]);
      found.push({ ...finding, id, month, currency, severity, rank: amount / 10 ** exponentOf(currency), pick });
    };
    const now = summarize(entries, kindOf, { from: first })[currency]!;
    const income = now.spending <= 0 && now.income !== 0;
    const pick: LinePick = { currency, month, category: largest(now, kindOf, income), ...(income && { kind: "income" }) };
    if (now.net !== 0) put({ kind: now.net < 0 ? "over" : "under", by: Math.abs(now.net) },
      now.net < 0 ? "notice" : "info", Math.abs(now.net), pick);
    // statements come in late, each on a day of its own: a month is only set against others when it is known as they
    // are, last month to its end, and this one to today for what is less than usual, or is carried on to its end
    const known = allKnown(reach, today, currency), fresh = daysBetween(known, today) <= FRESH_DAYS;
    if (wholeBy(monthOf(addDays(first, -1)), known)) changes(entries, kindOf, currency, today, now, fresh, trips, put);
    unusual(peaks, month, put);
    if (fresh) recap(entries, kindOf, currency, today, put);

    const copies = exact.filter((c) => current.has(c.txn.id) && current.has(c.keeps));
    const similar = near.filter((c) => current.has(c.txn.id) && current.has(c.keeps.id));
    if (copies.length || similar.length) {
      const lines = [...copies, ...similar];
      // The home opens Transactions' banner. The pick also identifies a matching group of lines.
      const firstCopy = summarize([current.get(lines[0]!.txn.id)!], kindOf)[currency]!;
      const incoming = firstCopy.spending === 0;
      put({ kind: "copies", twice: copies.length, nearTwice: similar.length },
        "notice", total(lines.map((c) => Math.abs(c.txn.amount))), {
          month, currency, category: largest(firstCopy, kindOf, incoming), ...(incoming && { kind: "income" }),
        });
    }

    const { paid, upcoming, largestDue } = schedules(store, today, byAccount, seen, put);
    if (day >= FORECAST_DAY && fresh) {
      const pace = paceOf(entries, kindOf, currency, first, today);
      // Today's spending already includes bills paid. Extrapolate only the remaining
      // day-to-day pace; add each future bill once, on its scheduled day.
      const variable = Math.max(0, pace.at(-1)! - paid);
      const amount = total([now.spending, Math.round(variable * daysLeft / day), upcoming]);
      const last = summarize(entries, kindOf, { from: addMonths(first, -1), to: addDays(first, -1) })[currency]?.spending ?? null;
      const budget = total(budgets.filter((b) => b.currency === currency).map((b) => b.amount)) || null;
      if (amount > 0) put({ kind: "forecast", amount, spent: now.spending, last, budget }, budget && amount > budget ? "notice" : "info",
        amount, now.spending <= 0 && largestDue ? largestDue.pick : pick);
    }
  }
  // One charge, one finding: a new or repriced recurring charge already explains its own high (C69 review).
  const explained = new Set(found.flatMap((f) => f.kind === "new" || f.kind === "price" ? [f.currency + "|" + fold(f.merchant)] : []));
  return found.filter((f) => f.kind !== "unusual" || !explained.has(f.currency + "|" + fold(f.merchant)))
    .sort((a, b) => priority[a.severity] - priority[b.severity] || b.rank - a.rank || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}

// The vault keeps only a choice, never the finding's figures or text. Different devices
// may make the same choice offline: read the union and undo every copy of that mute.
const kinds = ["over", "under", "rise", "fall", "kept", "recurring", "price", "new", "stopped", "bill", "forecast", "unusual", "copies", "weekly", "waiting", "again", "trip"] as const;
export function visibleInsights(store: Store, items: Insight[]) {
  const notices = store.list("notice");
  const hidden = new Set(notices.map((n) => n.dismissed));
  const muted = kinds.filter((kind) => notices.some((n) => n.muted === kind));
  // (with nothing more to come, as on a month's last day, where it is heading is what the page says it has spent)
  return { visible: items.filter((i) => !hidden.has(i.id) && !muted.includes(i.kind) && !(i.kind === "forecast" && i.amount === i.spent)), muted };
}

export function dismissInsight(store: Store, item: Insight, scope: "month" | "kind"): boolean {
  // A finding's stable id already includes the month. A record's own id is always random.
  const id = newId();
  return store.add("notice", BOOK, scope === "month" ? { id, dismissed: item.id } : { id, muted: item.kind }).ok;
}

/** One put away for the month, back again (every copy of that choice). */
export function restoreInsight(store: Store, item: Insight): boolean {
  return store.list("notice").filter((n) => n.dismissed === item.id).every((n) => store.remove(n.id).ok);
}

export function restoreKind(store: Store, kind: Insight["kind"]): boolean {
  return store.list("notice").filter((n) => n.muted === kind).every((n) => store.remove(n.id).ok);
}
