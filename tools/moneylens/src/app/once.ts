/**
 * What is read out of a book, kept until the book changes. A screen asks for the same lists, and draws the same
 * pictures of them, many times over; the next screen asks again for most of them. Each is made once for each version
 * of the store (`changes`: it goes up with every change, from here or from the server) and goes with the store: nothing
 * of a vault stays behind once its store is let go of.
 */
import type { Store } from "../vault/sync";

const made = new WeakMap<Store, { at: number; turn: number; things: Map<string, unknown> }>();
let turn = 0;
/** Something besides the stores that what is kept goes by has changed (the exchange rates: onemoney.ts): all of it is made again. */
export const turnAll = (): void => void turn++;

/**
 * `what`: its name, with everything it depends on besides the store (the day, how many months). The thing itself is
 * shared: whoever asks for it reads it and leaves it as it is. (A list that callers sort or cut is handed out as a
 * copy: ledger.ts.)
 */
export function onceFor<T>(store: Store, what: string, make: () => T): T {
  let was = made.get(store);
  if (was?.at !== store.changes || was.turn !== turn) made.set(store, (was = { at: store.changes, turn, things: new Map() }));
  // (shut, so that whoever would change it in passing finds out at once rather than changing it for every other screen)
  if (!was!.things.has(what)) was!.things.set(what, Object.freeze(make()));
  return was!.things.get(what) as T;
}
