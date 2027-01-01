/**
 * What is to be paid on the person's cards, as each card's last statement has it: how much, by which day, the least that
 * has to be; and how much of it has been paid since, on the card's own lines or on those of the account it was paid from.
 *
 * A statement that names no day is not here: none is worked out from the ones before. A payment from an account that is
 * not kept here cannot be seen, and one that is made today is seen when its account's next lines are in: so the person
 * can say that it is paid (`settled`), and nobody is told that a payment is missing.
 */
import { CARD_PAYMENT, classify } from "../core/classify";
import { daysBetween, isDay, type Day } from "../core/dates";
import type { Txn } from "../core/model";
import { isMinor } from "../core/money";
import { fold } from "../core/text";
import type { Store } from "../vault/sync";
import { accounts, bookOf, imports, txns } from "./ledger";
import { onceFor } from "./once";
import { lineTitle } from "./overview";

export type CardDue = {
  /** The import its statement came in by, and the card. */
  id: string; card: string; name: string; currency: string;
  /** The statement's last day, what it says is owed, the day it has to be paid by, and the least. */
  on: Day; owed: number; by: Day; least?: number;
  /** What has been paid since, as far as the lines go, and what is left of it. */
  paid: number; left: number;
  /** The person said that it is paid. */
  settled: boolean;
};
/** Nothing more is to be paid: the lines say so, or the person does. */
export const isPaid = (due: CardDue): boolean => due.settled || due.left <= 0;

/** The two sides of one payment are posted within this many days of each other. */
const APART = 7;

/** One for each card whose last statement says when, soonest first, as long as that day has not gone by; the paid ones too. */
export const duesOf = (store: Store, today: Day): readonly CardDue[] => onceFor(store, `dues ${today}`, () => {
  const cards = accounts(store).filter((a) => a.kind === "credit" && !a.closed), last = new Map<string, ReturnType<typeof imports>[number]>();
  for (const r of imports(store)) {
    if (!isDay(r.to) || !isDay(r.due) || !isMinor(r.closing) || r.to > today) continue;
    const had = last.get(r.account);
    if (!had || r.to > had.to! || (r.to === had.to && r.at > had.at)) last.set(r.account, r);
  }
  const open = cards.flatMap((card) => { const r = last.get(card.id); return r && r.due! >= today && -r.closing! > 0 ? [{ card, r }] : []; });
  if (!open.length) return [];
  const book = bookOf(store), lines = txns(store), home = new Map(lines.map((l) => [l.id, l.account])), moves = new Set(book.categories.filter((c) => c.kind === "transfer").map((c) => c.id));
  const first = open.reduce((day, { r }) => (r.to! < day ? r.to! : day), today);
  /** Which card money left another account for: the other half of its line; or the one the bank's same words have always gone to; or the only card there is. */
  const goes = new Map<string, Set<string>>();
  for (const l of lines) if (l.amount < 0 && l.pair !== undefined) goes.set(fold(lineTitle(l)), (goes.get(fold(lineTitle(l))) ?? new Set()).add(home.get(l.pair) ?? ""));
  const toCard = (l: Txn): string | undefined => {
    if (l.pair !== undefined) return home.get(l.pair);
    const usual = goes.get(fold(lineTitle(l)));
    return usual?.size === 1 ? [...usual][0] : cards.length === 1 && classify(l, book).category === CARD_PAYMENT ? cards[0]!.id : undefined;
  };
  const late = lines.filter((l) => l.posted > first && l.posted <= today), isMove = (l: Txn): boolean => moves.has(classify(l, book).category ?? "");
  return open.map(({ card, r }): CardDue => {
    const on = r.to!, owed = -r.closing!, came = late.filter((l) => l.account === card.id && l.amount > 0 && l.posted > on && isMove(l));
    // (what left the account it is paid from, and is not on the card's own lines yet)
    const seen = [...came], left = late.filter((l) => l.account !== card.id && l.amount < 0 && l.posted > on && l.pair === undefined && isMove(l) && toCard(l) === card.id).filter((l) => {
      const at = seen.findIndex((c) => c.pair === undefined && c.amount === -l.amount && Math.abs(daysBetween(c.posted, l.posted)) <= APART);
      if (at >= 0) seen.splice(at, 1);
      return at < 0;
    });
    const paid = [...came, ...left].reduce((sum, l) => sum + Math.abs(l.amount), 0);
    return { id: r.id, card: card.id, name: card.name, currency: card.currency, on, owed, by: r.due!, ...(isMinor(r.least) && r.least > 0 && r.least < owed ? { least: r.least } : {}), paid, left: Math.max(0, owed - paid), settled: r.settled === true };
  }).sort((a, b) => a.by.localeCompare(b.by) || b.left - a.left);
});

/** The person's word that a card's statement is paid, or that it is not after all. */
export const settle = (store: Store, due: CardDue, yes: boolean): boolean => store.change(due.id, { settled: yes ? true : undefined }).ok;
