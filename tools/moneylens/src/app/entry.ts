/**
 * A line the person enters by hand (Steve, 24 December 2026: "也可以手动加一些账单比如说付的现金之类的"): what was paid in cash,
 * above all, which no statement ever says. Cash has an account of its own in each currency, made the first time something
 * is paid with it; its lines count like any other's, and what is left in the wallet is only known if the person says.
 */
import { classify } from "../core/classify";
import type { Day } from "../core/dates";
import { newId } from "../core/ids";
import type { Account } from "../core/model";
import { plain } from "../core/marks";
import { tidy } from "../core/text";
import type { Store } from "../vault/sync";
import { accounts, BOOK, bookOf, txns } from "./ledger";
import { addLine, removeLine, type Entered } from "./transactions";

/** What it was paid with: an account kept here, or cash in a currency. */
export type PaidWith = { account: string } | { cash: string };
/** The open account cash in this currency is kept in, if there is one yet. */
export const cashIn = (store: Store, currency: string): Account | undefined => accounts(store).find((a) => a.wallet === "cash" && !a.closed && a.currency === currency);

/** What a line entered by hand would be filed under, by its words alone; null for none. */
export function guessedFor(store: Store, description: string, amount: number): string | null {
  const words = tidy(description, 201);
  return words === "" ? null : classify({ account: "", amount, description: words }, bookOf(store)).category;
}

/** `made`: the account for cash, when it was made for this line. `cash`: what to call it, in the person's language. */
export function enter(store: Store, line: Omit<Entered, "account"> & { by: PaidWith }, cash: string, today: Day): { ok: true; id: string; account: string; made?: string } | { ok: false; why: "unknown" | "invalid" | "full" } {
  const { by, ...rest } = line;
  let account = "account" in by ? by.account : cashIn(store, by.cash)?.id, made: string | undefined;
  if (account === undefined && "cash" in by) {
    if (!/^[A-Z]{3}$/.test(by.cash)) return { ok: false, why: "invalid" };
    const taken = new Set(accounts(store).map((a) => plain(a.name))), names = [cash, `${cash} ${by.cash}`];
    for (let n = 2; n < 50; n++) names.push(`${cash} ${by.cash} ${n}`);
    made = account = newId();
    const added = store.add("account", BOOK, { id: made, kind: "chequing", currency: by.cash, name: names.find((name) => !taken.has(plain(name))) ?? cash, wallet: "cash" });
    if (!added.ok) return { ok: false, why: added.why === "full" ? "full" : "invalid" };
  }
  const added = addLine(store, { ...rest, account: account! }, today);
  if (added.ok) return { ok: true, id: added.id, account: account!, ...(made ? { made } : {}) };
  // (all of it or none of it: no empty account is left behind)
  if (made) store.remove(made);
  return added;
}

/** Takes back a line just entered, and the account made for it when nothing else is in it. */
export function takeOut(store: Store, entered: { id: string; made?: string }): boolean {
  if (!removeLine(store, entered.id).ok) return false;
  if (entered.made && !txns(store, entered.made).length) store.remove(entered.made);
  return true;
}
