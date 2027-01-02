/**
 * How far each account is known. Statements come in late, so today is no measure of it: an account is known as far as
 * its last line or its last statement goes, and what went out after that is not "nothing".
 */
import type { Entry } from "../core/analytics";
import { addDays, addMonths, daysBetween, isDay, monthOf, type Day } from "../core/dates";
import { unconfirmed, type Account, type ImportRecord, type Txn } from "../core/model";
import type { Store } from "../vault/sync";
import { accounts, imports, txns } from "./ledger";
import { onceFor } from "./once";

/** An account with a line or a statement this recent is in use: its lines decide how far "so far" goes. */
const IN_USE_DAYS = 62;

/** Lines this close to today are up to date. */
export const FRESH_DAYS = 3;
/** A month whose first line comes later than this is only partly in the records. */
export const STARTS_BY = 5;

/**
 * How far an account is known: `to`, the later of its last line and the last day its files tell of (`toldTo`); `since`,
 * its first line. `seen`: the day up to which a line that is not there has not come; one kept by hand is known to today.
 * `heard`: the last day after that of which the phone wrote something down. It may not hear everything, so that is no
 * measure of what is known: nothing is set against another month by it.
 */
export type Reach = { currency: string; to: Day; since: Day; seen: Day; spending: boolean; excluded: boolean; heard?: Day };

/**
 * The last day a file tells of. A PDF statement says its own period. The rows of a download only say when money last
 * moved: it is taken to go on to the day it was imported, or, for a month that was over by then, to its end. What a
 * picture shows of an app's list can be any part of it: that is known to its last line, and no further.
 */
export function toldTo(i: ImportRecord): Day | null {
  if (!isDay(i.to)) return null;
  const end = addDays(addMonths(`${monthOf(i.to)}-01`, 1), -1), at = String(i.at).slice(0, 10);
  const day = i.parser === "pdf" || i.parser === "scan" || !isDay(at) ? i.to : at < end ? at : end;
  return day > i.to ? day : i.to;
}

/**
 * How far each open account with a line is known (chequing accounts and cards are the `spending` ones). `lines`: read
 * already. Cash and payment apps have no statement that could be late: what is in them never holds the rest back.
 */
export function reachOf(store: Store, today: Day, lines: readonly Txn[] = txns(store)): Map<string, Reach> {
  const held = new Map(accounts(store).filter((a) => !a.closed).map((a) => [a.id, a]));
  const out = new Map<string, Reach>(), filed = new Set<string>(), files = imports(store), stated = new Set(files.map((i) => i.account)), heard = new Map<string, Day>();
  const put = (a: Account, from: Day, to: Day): void => {
    const was = out.get(a.id);
    if (!was) out.set(a.id, { currency: a.currency, to, since: from, seen: today, spending: a.kind !== "savings" && !a.wallet, excluded: a.excluded === true });
    else {
      if (to > was.to) was.to = to;
      if (from < was.since) was.since = from;
    }
  };
  for (const l of lines) {
    const a = held.get(l.account);
    if (!a || l.posted > today) continue;
    // (an account with no statement at all is known by what the phone wrote down, as by what the person did)
    if (unconfirmed(l) && stated.has(a.id)) { if (l.posted > (heard.get(a.id) ?? "")) heard.set(a.id, l.posted); continue; }
    // (cash: what has not been written down has not been spent, as far as anybody knows)
    put(a, l.posted, a.wallet === "cash" ? today : l.posted);
  }
  for (const i of files) {
    // (one that has `today` in it, seen from a day gone by, is known to that day)
    const a = held.get(i.account), told = toldTo(i);
    if (!a || told === null || (i.to! > today && !(isDay(i.from) && i.from <= today))) continue;
    const to = told < today ? told : today;
    put(a, to, to);
    filed.add(a.id);
  }
  for (const id of filed) out.get(id)!.seen = out.get(id)!.to;
  for (const [id, day] of heard) { const reach = out.get(id); if (reach && day > reach.to) reach.heard = day; }
  return out;
}

/** An account the phone wrote something down for this lately is listened to: what it did not hear of was not paid. */
const HEARS_DAYS = 14;
/** How far an account is known for the choice of the month the home opens on, and for nothing else. */
export const followedTo = ({ to, heard }: Pick<Reach, "to" | "heard">, today: Day): Day => (heard !== undefined && daysBetween(heard, today) <= HEARS_DAYS ? today : to);

/** An account with a line or a statement in the last two months is in use. */
export const inUse = (reach: Reach, today: Day): boolean => daysBetween(reach.to, today) <= IN_USE_DAYS;

const spent = (reach: ReadonlyMap<string, Reach>, currency?: string): Reach[] => [...reach.values()].filter((r) => (currency === undefined || r.currency === currency) && r.spending && !r.excluded);
/**
 * Somebody is back after months away: none of the accounts money is spent from has been heard of for two, and this is
 * the last day that any of them tells of. Null while one is in use, or where there is none.
 */
export function stoppedAt(reach: ReadonlyMap<string, Reach>, today: Day, currency?: string): Day | null {
  const held = spent(reach, currency);
  return held.some((r) => inUse(r, today)) ? null : held.map((r) => r.to).sort().at(-1) ?? null;
}
/** The day that every account in use is known to (chequing accounts and cards; in one currency, or in all); with none in use, where they all stopped; today, when there is none. */
export const allKnown = (reach: ReadonlyMap<string, Reach>, today: Day, currency?: string): Day =>
  spent(reach, currency).filter((r) => inUse(r, today)).map((r) => r.seen).sort()[0] ?? stoppedAt(reach, today, currency) ?? today;
/**
 * How much of a stretch of days the statements tell of, where that is less than all of it, for the sentence that says so:
 * `since`, the first day any of them tells of, when that is well after it began; `to`, how far they go (`some`: the
 * first of them to end, where others go on; `heard`: what comes after is as the phone wrote it down).
 */
export type Cover = { since?: Day; to?: Day; some?: true; heard?: true };

/**
 * The first day that statements tell of: where the first of them begins, or its first line. What was written down by
 * hand says nothing of the days around it: only where there is nothing else is it the first day of that (`byHand`).
 */
export const begunOn = (store: Store, currency?: string): { day: Day; byHand: boolean } | null => onceFor(store, `begun ${currency ?? ""}`, () => {
  const held = new Set(accounts(store).filter((a) => !a.closed && (currency === undefined || a.currency === currency)).map((a) => a.id));
  const files = imports(store).filter((i) => held.has(i.account)), told = files.length ? new Set(files.map((i) => i.account)) : held;
  let first: Day | null = null;
  const seen = (day: unknown): void => { if (isDay(day) && (first === null || day < first)) first = day; };
  for (const i of files) seen(i.from);
  for (const t of txns(store)) if (told.has(t.account) && !(files.length && unconfirmed(t))) seen(t.posted);
  return first === null ? null : { day: first, byHand: files.length === 0 };
});

/** The last day that anything tells of: any account in use, or where they all stopped. */
export const lastKnown = (reach: ReadonlyMap<string, Reach>, today: Day, currency?: string): Day =>
  spent(reach, currency).filter((r) => inUse(r, today)).map((r) => r.seen).sort().at(-1) ?? allKnown(reach, today, currency);

/** How far the statements go, seen from a day they may not reach: all of them, or some. */
export function knownTo(reach: ReadonlyMap<string, Reach>, today: Day, from: Day, currency?: string): Cover | null {
  const first = allKnown(reach, today, currency), last = lastKnown(reach, today, currency);
  return from > last ? { to: last } : from > first ? { to: first, some: true } : null;
}

export function coverOf(store: Store, reach: ReadonlyMap<string, Reach>, today: Day, from: Day, to: Day, currency?: string): Cover | null {
  const begun = begunOn(store, currency), end = addDays(to < today ? to : today, -FRESH_DAYS);
  const cover: Cover = { ...(begun && !begun.byHand && begun.day > addDays(from, STARTS_BY - 1) ? { since: begun.day } : {}), ...knownTo(reach, today, end > from ? end : from, currency) };
  if (cover.to && spent(reach, currency).some((r) => r.heard !== undefined && r.heard >= from && r.heard <= to)) cover.heard = true;
  return cover.since || cover.to ? cover : null;
}
/** Whether a month that is over is in the records to its end, when they go as far as `known`. */
export const wholeBy = (month: string, known: Day): boolean => addDays(addMonths(`${month}-01`, 1), -1 - FRESH_DAYS) <= known;

/** Whether what came in is known between two days, in one currency (`paidOver`). */
export type Paid = (currency: string, from: Day, to: Day) => boolean;
/**
 * A person is paid into an account at a bank. Where none of theirs is here, only their cards, or where its statements do
 * not reach those days yet, the lines say nothing of what came in: "$0.00", and all that was spent as what was spent too
 * much, would be said of money nobody has told of. (Money back on a card, a red packet, or a little interest is no pay.)
 */
export function paidOver(store: Store, reach: ReadonlyMap<string, Reach>, { entries, kindOf }: { entries: readonly (Entry & { account: string })[]; kindOf: (id: string) => string | undefined }): Paid {
  const banks = new Set(accounts(store).filter((a) => a.kind !== "credit" && !a.wallet).map((a) => a.id));
  const paid = new Set(entries.filter((e) => banks.has(e.account) && e.amount > 0 && e.pair === undefined && (e.category === null || (e.category !== "interest" && kindOf(e.category) === "income"))).map((e) => e.account));
  return (currency, from, to) => [...paid].some((id) => { const r = reach.get(id); return r !== undefined && r.currency === currency && r.since <= to && r.to >= from; });
}
