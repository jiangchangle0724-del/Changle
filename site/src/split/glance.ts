import type { Lang } from "../i18n";
import { CATEGORIES, CATEGORY_GEL } from "./categories";
import { paidBy, portionsOf, problem, soundTransfer, type Entry, type Ledger } from "./core";
import { dayBefore, dayName, localDay } from "./format";
import { say } from "./words";

/** The words and colour for a signed balance, on the card and in the counting headline. */
export function balanceLabel(net: number, lang: Lang) {
  if (net > 0) return { words: say(lang, "youGet"), tone: "is-owed" };
  if (net < 0) return { words: say(lang, "youOwe"), tone: "is-owing" };
  return { words: say(lang, "youSquare"), tone: "" };
}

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
  // As in balances(): use the recorded conversion and the receipt's actual portions, odd cents included.
  const paid = paidBy(e)[me] ?? 0;
  const share = portionsOf(e, l)[me] ?? 0;
  const net = e.refund ? share - paid : paid - share;
  if (net > 0) return { word: "rowLent", amount: net };
  if (net < 0) return { word: "rowBorrowed", amount: -net };
  return { word: paid ? "rowOwn" : "rowNone", amount: 0 };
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
