/** Suggestions for one ledger, all worked out on the phone. */
import type { Lang } from "../i18n";
import type { Category } from "./categories";
import { expensesOf, itemPortions, portions, settlement, type Expense, type Ledger } from "./core";
import { amountOf, draftProblem, mostPaid, payersOf, splitOf, type Draft } from "./draft";
import { decimalsOf } from "./format";
import { spentOn } from "./lines";
import { categoryOf } from "./kinds";
import { CURRENCY_PLACES, MONTHLY_SAYS, MONTHS_SAID, say } from "./words";

/** Use an exact zone, never an offset or a guess from the continent. */
export function localCurrency(timeZone: string) {
  const here = CURRENCY_PLACES.find((row) => row.zones.includes(timeZone));
  return here ? { currency: here.currency, place: here.place } : null;
}

/** How long to wait before asking, and which round of expenses a dismissal belongs to.
 * Entries can arrive out of order. Taking one out leaves it in the ledger, so the count
 * changes only when another expense arrives, even if it has an older timestamp. */
export function settleTime(ledger: Ledger, now: number, clear = settlement(ledger).clear) {
  if (clear || ledger.locked !== undefined || !expensesOf(ledger).length) return null;
  let last = -Infinity;
  let expenses = 0;
  for (const entry of ledger.entries) {
    if (entry.kind === "expense") expenses++;
    last = Math.max(last, entry.at, entry.gone ?? -Infinity);
  }
  return { wait: Math.max(0, last + 48 * 60 * 60_000 - now), expenses };
}

/** What someone recorded while they were alone in the ledger, once others have come in: every expense
 * so far is theirs alone, paid and borne. Someone who starts a ledger, writes the dinner down and then
 * sends the link means it for everyone, and it would be on them. Nothing once one is shared. */
export function soloExpenses(ledger: Ledger, me: string | undefined): Expense[] {
  if (!me || ledger.locked !== undefined || ledger.members.length < 2) return [];
  const all = expensesOf(ledger);
  const alone = (e: Expense) => e.payer === me && !e.payers && !e.items && !e.refund && e.split.how === "equal" && e.split.among.length === 1 && e.split.among[0] === me;
  return all.length && all.every(alone) ? all : [];
}

// The title in ExpenseList. Keep the spelling of the latest use, but count different cases together.
const titleOf = (e: Pick<Expense, "note" | "merchant">) => (e.note.trim() || e.merchant?.trim() || "").replace(/\s+/g, " ");

/** A month on from a day, as a bill counts it: the same date, or the month's last where it has none that late (January 31 → February 28). */
export function monthOn(day: string): string {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(Date.UTC(y, m, Math.min(d, new Date(Date.UTC(y, m + 1, 0)).getUTCDate()))).toISOString().slice(0, 10);
}
const daysTo = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);

// (a month said twice in English, May, is found by its first spelling)
const MONTH_OF = new Map(MONTHS_SAID.flatMap((names, month) => names.map((name, way) => [name.toLowerCase(), { month, way }] as const)).reverse());
const A_MONTH = new RegExp([...MONTH_OF.keys()].sort((a, b) => b.length - a.length).map((name) => (/^[a-z]/.test(name) ? `\\b${name}\\b` : name)).join("|"), "gi");
/** What a bill is called whatever the month: 11月房租 and 12月房租 are one bill. */
const billOf = (name: string) => name.replace(A_MONTH, "").replace(/[\d\s]+/g, " ").trim().toLowerCase() || name.toLowerCase();
/** Its name for the next one: 11月房租, a month on, is 12月房租. */
export function renewed(name: string, from: string, to: string): string {
  const month = (day: string) => Number(day.slice(0, 4)) * 12 + Number(day.slice(5, 7));
  return name.replace(A_MONTH, (said) => {
    const { month: was, way } = MONTH_OF.get(said.toLowerCase())!;
    return MONTHS_SAID[(was + month(to) - month(from)) % 12][way];
  });
}

/** How far off its date a bill can come and still be the same month's, in days. */
const NEAR = 5;
/** How long one that is due again is asked for: three weeks past its date, and it has likely stopped. */
const STILL_DUE = 21;

/** One that is due again: what it goes by whatever the month, the last one of it, the day the next was due, and what that is called. */
export type Bill = { bill: string; last: Expense; due: string; name: string };

/**
 * 每月的账 (2026-12-22): the rent, the internet: what comes round in this ledger, whose next day has come and isn't in it
 * yet: the last one of each, the longest due first. A bill is known by its name from its first time on (MONTHLY_SAYS), and
 * anything else once it has come twice, a month apart with none of its name between. Two months apart, it is asked for
 * every two (BC Hydro sends its bill so).
 */
export function monthlyDue(ledger: Ledger, today: string): Bill[] {
  if (ledger.locked !== undefined) return [];
  const named = new Map<string, Expense[]>();
  for (const e of expensesOf(ledger)) {
    const bill = titleOf(e) && billOf(titleOf(e));
    if (bill && !e.refund) named.set(bill, [...(named.get(bill) ?? []), e]);
  }
  const all: Bill[] = [];
  for (const [bill, same] of named) {
    same.sort((a, b) => spentOn(a).localeCompare(spentOn(b)) || a.at - b.at);
    const last = same[same.length - 1];
    const on = spentOn(last);
    // (a rent two people paid their halves of came once)
    const before = same.map(spentOn).reverse().find((day) => daysTo(day, on) > NEAR);
    const apart = before ? [monthOn(before), monthOn(monthOn(before))].findIndex((day) => Math.abs(daysTo(day, on)) <= NEAR) + 1 : 0;
    const every = apart || (MONTHLY_SAYS.test(titleOf(last)) ? 1 : 0);
    if (!every) continue;
    const due = every === 2 ? monthOn(monthOn(on)) : monthOn(on);
    if (due <= today && daysTo(due, today) <= STILL_DUE) all.push({ bill, last, due, name: renewed(titleOf(last), on, due) });
  }
  return all.sort((a, b) => a.due.localeCompare(b.due) || b.last.amount - a.last.amount);
}
type Suggestion = { name: string; category: Category };

export function suggestNames(ledger: Ledger, now: number, lang: Lang): Suggestion[] {
  const used = new Map<string, { count: number; last: Expense }>();
  for (const e of expensesOf(ledger)) {
    if (e.refund) continue;
    const key = titleOf(e).toLowerCase();
    if (!key) continue;
    const seen = used.get(key);
    if (!seen) used.set(key, { count: 1, last: e });
    else {
      seen.count++;
      if (e.at >= seen.last.at) seen.last = e;
    }
  }
  const names = [...used.values()]
    .sort((a, b) => b.count - a.count || b.last.at - a.last.at)
    .slice(0, 4)
    .map(({ last }) => ({ name: titleOf(last), category: categoryOf(last) }));
  if (used.size >= 2) return names;

  const h = new Date(now).getHours();
  const meal = h >= 21 || h < 2 ? "lateSnack" : h >= 17 ? "dinner" : h >= 11 && h < 15 ? "lunch" : h >= 7 && h < 11 ? "breakfast" : null;
  if (!meal) return names;
  const name = say(lang, meal);
  return [{ name, category: "food" }, ...names.filter((n) => n.name.toLowerCase() !== name.toLowerCase())];
}

/** What each one bears of the draft as it stands, by id, with the same roster and odd-cent turn as the expense it will be. Nothing before there is an amount. */
export function partsNow(draft: Draft, ledger: Ledger, rot: number, amount: number | null): Record<string, number> {
  if (!amount) return {};
  const roster = ledger.members.map((m) => m.id);
  const split = splitOf(draft, decimalsOf(ledger.currency));
  return draft.how === "items" && draft.items ? itemPortions(amount, draft.items, split, rot, roster) : portions(amount, split, rot, roster);
}

type Preview = { word: "eachOf" | "yourPart"; amount: number };

/** Convert first, then use the same roster and odd-cent turn as the saved expense. For an even
 * split show your own exact part, or the first participant's if you're sitting this one out. */
export function preview(draft: Draft, ledger: Ledger, me: string | undefined, rot: number, amount = draftProblem(draft, ledger) ? null : amountOf(draft, ledger)): Preview | null {
  if (!amount) return null;
  const roster = ledger.members.map((m) => m.id);
  const parts = partsNow(draft, ledger, rot, amount);
  const mine = me ? parts[me] : undefined;
  if (draft.how !== "equal") return mine === undefined ? null : { word: "yourPart", amount: mine };
  const first = roster.find((id) => parts[id] !== undefined);
  return first ? { word: "eachOf", amount: mine ?? parts[first] } : null;
}

/** Built once per ledger revision. No sorting or walking the ledger on a keypad press. */
export function expenseHistory(ledger: Ledger, editing?: string) {
  const amounts: number[] = [];
  const byAmount = new Map<number, Expense[]>();
  for (const e of expensesOf(ledger)) {
    if (e.refund || e.id === editing) continue;
    amounts.push(e.amount);
    const same = byAmount.get(e.amount);
    if (same) same.push(e);
    else byAmount.set(e.amount, [e]);
  }
  amounts.sort((a, b) => a - b);
  const n = amounts.length;
  // Four times the sum of the two middle values is eight medians, even for a half-cent median.
  const eightMedians = n >= 4 ? 4 * (amounts[(n - 1) >> 1] + amounts[n >> 1]) : null;
  return { byAmount, eightMedians, largest: amounts[n - 1] };
}

type Warning = { what: "extraDigit" } | { what: "sameAgo"; minutes: number; at: number };

export function looksOff(draft: Draft, ledger: Ledger, now: number, editing?: string, history = expenseHistory(ledger, editing)): Warning | null {
  const amount = amountOf(draft, ledger);
  if (!amount || draft.refund) return null;
  if (history.eightMedians !== null && amount >= history.eightMedians && amount > 2 * history.largest) return { what: "extraDigit" };

  const same = history.byAmount.get(amount);
  if (!same) return null;
  const several = payersOf(draft, ledger);
  if (several && !Object.keys(several).length) return null;
  const payer = several ? mostPaid(several) : draft.payer;
  const name = titleOf(draft).toLowerCase();
  let at: number | undefined;
  for (const e of same) {
    if (e.at > now || now - e.at >= 10 * 60_000 || e.payer !== payer || titleOf(e).toLowerCase() !== name) continue;
    if (at === undefined || e.at > at) at = e.at;
  }
  return at === undefined ? null : { what: "sameAgo", minutes: Math.floor((now - at) / 60_000), at };
}
