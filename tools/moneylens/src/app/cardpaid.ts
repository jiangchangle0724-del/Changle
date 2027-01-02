/**
 * A payment to a credit card, as the account at a bank tells of it: is what was bought with the card counted already?
 * (Steve, 1 January 2027: filed as a payment to a card it must not count a second time, he wants to be told whether the
 * card has it, and somebody who imports no card still spends the money.)
 *
 * On a card whose statements are here, every purchase counts by itself, and the payment is money moved. It is looked for
 * there (moves.ts): found, the two are one payment; not there yet, the card's next statement brings it; on none of them,
 * it went to a card that is not imported. Then, and for days before any card's first line, the payment is all there is to
 * see of what was bought, and is what was spent (classify.ts, `CARD_BILL`): by itself where no card is here at all or
 * none reaches back that far, by the person's word otherwise (`sayPaid`).
 */
import { CARD_BILL, haystack, isCardPaid, type Classified } from "../core/classify";
import { addDays, daysBetween, isDay, type Day } from "../core/dates";
import type { Txn } from "../core/model";
import { numbered } from "../core/transfers";
import type { Store } from "../vault/sync";
import { cardWords } from "./cardwords";
import { accounts, bookOf, imports, txns } from "./ledger";
import { onceFor } from "./once";
import { queryIndex } from "./query";
import type { Shown } from "./transactions";

export type CardPaid =
  /** The card that got it, and the day it did. */
  | { is: "found"; card: string; day: Day }
  /** It may still come: the card's statements go as far as `to`. */
  | { is: "wait"; card: string; to: Day }
  /** No card in the book got it. */
  | { is: "none" }
  /** Before the first line of any card. */
  | { is: "before"; from: Day }
  | { is: "no-card" }
  /** It went to a card that is not imported, as the person says: it counts as spent. */
  | { is: "spent" };

/** A card posts a payment within this many days of its leaving the bank, a long weekend in between. */
const POSTS = 5;
/** A payment older than this whose card has no later statement: nobody is waiting for that one any more. */
const WAITS = 62;

/**
 * The last day each card tells of, by its lines and by what its files say of themselves. (Not as far as it may be taken to
 * be known, as the months do: reach.ts. Said too early, "no card of yours got it" would be wrong.)
 */
const toldBy = (store: Store): ReadonlyMap<string, Day> => onceFor(store, "cards told to", () => {
  const cards = new Set(accounts(store).filter((a) => a.kind === "credit").map((a) => a.id)), to = new Map<string, Day>();
  const seen = (account: string, day: unknown): void => { if (cards.has(account) && isDay(day) && !(to.get(account)! >= day)) to.set(account, day); };
  for (const i of imports(store)) seen(i.account, i.to);
  for (const t of txns(store)) seen(t.account, t.posted);
  return to;
});

/** What is known of this payment, for the line that tells of it; null where the line is none, or is the card's own. */
export function cardPaid(store: Store, { txn, classified }: { txn: Txn; classified: Classified }, today: Day): CardPaid | null {
  if (txn.amount >= 0 || txn.splits?.length || !isCardPaid(classified.category)) return null;
  const held = new Map(accounts(store).map((a) => [a.id, a])), from = held.get(txn.account);
  if (!from || from.kind === "credit") return null;
  if (txn.pair !== undefined) {
    const other = store.get(txn.pair) as unknown as Txn | undefined, card = other && held.get(other.account);
    return card?.kind === "credit" ? { is: "found", card: card.name, day: other!.posted } : null;
  }
  const hay = haystack(txn);
  if (classified.category === CARD_BILL) {
    const first = bookOf(store).cardsFrom!(hay);
    return first === null ? { is: "no-card" } : txn.posted < first ? { is: "before", from: first } : { is: "spent" };
  }
  const cards = [...held.values()].filter((a) => a.kind === "credit" && !a.closed && a.currency === from.currency), told = toldBy(store);
  // (a number in its words says which)
  const named = cards.filter((c) => numbered(hay, c));
  const until = addDays(txn.posted, POSTS), late = (named.length ? named : cards).flatMap((c) => {
    const to = told.get(c.id);
    return to !== undefined && to < until ? [{ card: c.name, to }] : [];
  }).sort((a, b) => (a.to < b.to ? 1 : -1))[0];
  return late && daysBetween(txn.posted, today) <= WAITS ? { is: "wait", ...late } : { is: "none" };
}

/** A payment that only the bank's words call one, which no card here got: the newest worded so, and how many more there are. */
export type Unfound = { row: Shown; more: number };
/**
 * Those, one for each way they are worded, the newest first. Not once the person has said what such a one is, and not one
 * that a next statement may still bring.
 */
export const unfoundPaid = (store: Store, today: Day): Unfound[] => onceFor(store, `unfound ${today}`, () => {
  const by = new Map<string, Unfound>();
  for (const row of queryIndex(store).rows) {
    if (row.account.closed || row.classified.source !== "card" || cardPaid(store, row, today)?.is !== "none") continue;
    const key = `${row.account.id}|${cardWords(store, row.txn) ?? row.txn.id}`, was = by.get(key);
    if (!was) by.set(key, { row, more: 0 });
    else by.set(key, { row: row.txn.posted > was.row.txn.posted ? row : was.row, more: was.more + 1 });
  }
  return [...by.values()].sort((a, b) => (a.row.txn.posted < b.row.txn.posted ? 1 : a.row.txn.posted > b.row.txn.posted ? -1 : 0));
});
