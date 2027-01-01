/** Saying that what keeps coming round is cancelled, taking that back, and what was charged all the same (ACC-12). */
import type { Day } from "../core/dates";
import type { Charge } from "../core/recurring";
import { fold } from "../core/text";
import type { Store } from "../vault/sync";
import { cancelledOf, isOf, type Cancelled } from "./cancelled";
import { knownOf, leftData } from "./left";
import { BOOK } from "./ledger";
import { inOne, rawOf } from "./onemoney";
import { newId } from "../core/ids";
import { seriesOf, type Series } from "./series";

/** What still comes round from one merchant, as the calendar expects it. */
export function comesRound(book: Store, merchant: string, currency: string, today: Day): Series[] {
  const store = inOne(book);
  return seriesOf(leftData(store, today).charges.filter((c) => c.currency === currency && fold(c.merchant) === fold(merchant)), knownOf(store, today));
}

/** The person's word that it is cancelled, from today; said of one before, it is from today now. */
export function giveUp(book: Store, r: Series, today: Day): boolean {
  const store = rawOf(book), last = r.ids.at(-1)!, had = cancelledOf(inOne(book)).find((c) => isOf(c, { merchant: r.merchant, currency: r.currency, amount: -r.typical }));
  const word = { cancelled: last, name: r.merchant, currency: r.currency, amount: r.typical, varies: r.varies ? true : undefined, on: today };
  if (had) return store.change(had.id, word).ok;
  const { varies, ...rest } = word;
  return store.add("notice", BOOK, { id: newId(), ...rest, ...(varies ? { varies } : {}) }).ok;
}
/** It is not cancelled after all, or it is used again. */
export const takeUp = (book: Store, id: string): boolean => rawOf(book).remove(id).ok;

/** What was charged after the day it was said to be cancelled: the last of each. */
export function chargedAgain(book: Store, today: Day): { word: Cancelled; charge: Charge }[] {
  const store = inOne(book), { charges } = leftData(store, today);
  return cancelledOf(store).flatMap((word) => {
    const charge = charges.filter((c) => c.posted > word.on && isOf(word, c)).sort((a, b) => b.posted.localeCompare(a.posted))[0];
    return charge ? [{ word, charge }] : [];
  });
}
