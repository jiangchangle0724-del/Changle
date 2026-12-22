/** Suggestions for one ledger, all worked out on the phone. */
import type { Lang } from "../i18n";
import type { Category } from "./categories";
import { expensesOf, itemPortions, portions, settlement, type Expense, type Ledger } from "./core";
import { amountOf, draftProblem, mostPaid, payersOf, splitOf, type Draft } from "./draft";
import { decimalsOf } from "./format";
import { categoryOf } from "./kinds";
import { CURRENCY_PLACES, say } from "./words";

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
const title = (e: Pick<Expense, "note" | "merchant">) => (e.note.trim() || e.merchant?.trim() || "").replace(/\s+/g, " ");
type Suggestion = { name: string; category: Category };

export function suggestNames(ledger: Ledger, now: number, lang: Lang): Suggestion[] {
  const used = new Map<string, { count: number; last: Expense }>();
  for (const e of expensesOf(ledger)) {
    if (e.refund) continue;
    const key = title(e).toLowerCase();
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
    .map(({ last }) => ({ name: title(last), category: categoryOf(last) }));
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
  const name = title(draft).toLowerCase();
  let at: number | undefined;
  for (const e of same) {
    if (e.at > now || now - e.at >= 10 * 60_000 || e.payer !== payer || title(e).toLowerCase() !== name) continue;
    if (at === undefined || e.at > at) at = e.at;
  }
  return at === undefined ? null : { what: "sameAgo", minutes: Math.floor((now - at) / 60_000), at };
}
