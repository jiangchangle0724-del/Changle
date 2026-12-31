import type { Lang } from "../i18n";
import { CATEGORIES, CATEGORY_GEL } from "./categories";
import { balances, coveredBy, coverOf, offsetEnds, paidBy, portionsOf, problem, soundTransfer, type Entry, type Ledger } from "./core";
import { dayBefore, dayName, localDay } from "./format";
import { say } from "./words";

/** The amount is unsigned, in the ledger's smallest units. A transfer already shows it on the row. */
type RowPart = {
  word: "rowLent" | "rowBorrowed" | "rowOwn" | "rowNone" | "rowSent" | "rowGot";
  amount: number;
};

/** One entry's contribution to your balance. No personal line for a viewer or an entry that doesn't count. */
export function rowPart(e: Entry, l: Ledger, me: string | undefined): RowPart | null {
  if (!me || e.gone !== undefined) return null;
  const roster = l.members.map((m) => m.id);
  if (!roster.includes(me)) return null;
  if (e.kind === "transfer") {
    if (!soundTransfer(e, roster)) return null;
    if (e.from === me) return { word: "rowSent", amount: e.amount };
    if (e.to === me) return { word: "rowGot", amount: e.amount };
    return null; // between two others: the row says who and how much, and that's all
  }
  if (problem(e, roster)) return null;
  // (代付: what it comes to so far, for whoever pays and for whoever is paid for)
  if (e.covers) {
    const { from, to } = offsetEnds(e);
    if (coverOf(l, to)?.id !== e.id) return { word: "rowNone", amount: 0 };
    const net = me === from ? -coveredBy(l, e) : me === to ? coveredBy(l, e) : 0;
    return net ? { word: net > 0 ? "rowLent" : "rowBorrowed", amount: Math.abs(net) } : { word: "rowNone", amount: 0 };
  }
  // As in balances(): use the recorded conversion and the receipt's actual portions, odd cents included.
  const paid = paidBy(e)[me] ?? 0;
  const share = portionsOf(e, l)[me] ?? 0;
  const net = e.refund ? share - paid : paid - share;
  if (net > 0) return { word: "rowLent", amount: net };
  if (net < 0) return { word: "rowBorrowed", amount: -net };
  return { word: paid ? "rowOwn" : "rowNone", amount: 0 };
}

/** What your ledgers come to in one currency: all you are owed in some of them, and all you owe in others. */
export type Overall = { currency: string; get: number; give: number };

/**
 * Where you stand over all your ledgers, a currency at a time, the one most of them are in first. What
 * you are owed and what you owe are kept apart: it is other people, so one doesn't settle the other.
 * Nothing while fewer than two of them have a balance: the one's own card says it.
 */
export function overall(all: { ledger: Ledger; me: string | undefined }[]): Overall[] {
  const sums = new Map<string, Overall & { ledgers: number }>();
  let count = 0;
  for (const { ledger, me } of all) {
    const net = me && ledger.members.some((m) => m.id === me) ? (balances(ledger)[me] ?? 0) : 0;
    if (!net) continue;
    count++;
    const sum = sums.get(ledger.currency) ?? { currency: ledger.currency, get: 0, give: 0, ledgers: 0 };
    if (net > 0) sum.get += net;
    else sum.give -= net;
    sum.ledgers++;
    sums.set(ledger.currency, sum);
  }
  if (count < 2) return [];
  return [...sums.values()].sort((a, b) => b.ledgers - a.ledgers).map(({ currency, get, give }) => ({ currency, get, give }));
}

const hues = CATEGORIES.filter((kind) => kind !== "other").map((kind) => CATEGORY_GEL[kind]);

/** A ledger keeps its wash when it's renamed or moves up the list. */
export function ledgerHue(id: string): string {
  let hash = 0;
  for (let i = 0; i < id.length; i++) hash = (Math.imul(hash, 31) + id.charCodeAt(i)) >>> 0;
  return hues[hash % hues.length];
}

/** The latest dated change in a snapshot. An expense's chosen day can be well before it was entered. */
export function lastChange(ledger: Ledger, now: number, lang: Lang): string {
  let at = ledger.locked ?? -Infinity;
  for (const entry of ledger.entries) at = Math.max(at, entry.at, entry.gone ?? -Infinity);
  if (!Number.isFinite(new Date(at).getTime())) return ""; // an empty ledger carries no creation time
  const minutes = Math.floor((now - at) / 60_000);
  if (minutes < 1) return say(lang, "lastNow");
  if (minutes < 60) return say(lang, "lastMinutes", { n: minutes });
  const day = localDay(at);
  const today = localDay(now);
  if (day === today) return say(lang, "lastHours", { n: Math.floor(minutes / 60) });
  if (day === dayBefore(today)) return say(lang, "lastYesterday");
  return dayName(day, lang, new Date(at).getFullYear());
}
