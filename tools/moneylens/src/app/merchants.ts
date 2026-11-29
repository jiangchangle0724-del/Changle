/**
 * Merchant names the person gives (aliases, CLS-1's "merchant aliases"): the words that find a merchant's lines, and
 * the name its lines are shown by. The core reads them (`classify`: the longest phrase found in a line's wording
 * names it, before the site's dictionary; of two as long, the newest); this is how they are offered, made, renamed
 * and taken back from the ledger. A name is set for words: the person's alias with the same words is renamed, never
 * doubled, and no alias's words are changed. An alias may also carry a category (made elsewhere): renaming keeps it.
 */
import { aliasFinder, aliasFor, aliasOrder, classify, phraseOf, type Alias } from "../core/classify";
import { newId } from "../core/ids";
import type { Txn } from "../core/model";
import { tidy } from "../core/text";
import type { Store } from "../vault/sync";
import { accounts, BOOK, bookOf, txns } from "./ledger";
import { PHRASE_MAX, type Changed } from "./transactions";

/** The longest name a merchant is given. */
export const NAME_MAX = 60;
/** The last time a Date can say. */
const LATEST = 8.64e15;

/** The name a line is shown by now, and the person's alias it comes from, if one does. */
export function nameOf(store: Store, txn: Txn): { name?: string; alias?: Alias } {
  const book = bookOf(store);
  const alias = aliasFor(txn, book.aliases);
  const name = classify(txn, book).merchant;
  return { ...(name !== undefined ? { name } : {}), ...(alias ? { alias } : {}) };
}

/** A name as offered: the alias it would be, how many lines (in the accounts kept) it would name, and the alias of the person's it would rename, as it was. */
export type NameOffer = { alias: Alias; lines: number; replaced: Alias | null };

/**
 * A name for the lines whose wording holds `phrase`, as it would be once saved: the newest of the person's aliases
 * (so it wins over one as long), and the lines counted as the saved book will name them. Null when the words or the
 * name will not do.
 */
export function offerName(store: Store, o: { phrase: string; name: string }): NameOffer | null {
  const phrase = tidy(o.phrase, PHRASE_MAX), name = tidy(o.name, NAME_MAX);
  if (!phraseOf(phrase) || !name) return null;
  const book = bookOf(store);
  const replaced = book.aliases.find((a) => phraseOf(a.phrase) === phraseOf(phrase)) ?? null;
  const newest = Math.max(-Infinity, ...book.aliases.map((a) => Date.parse(a.made ?? "")).filter((t) => !Number.isNaN(t)));
  const made = new Date(Math.min(LATEST, Math.max(Date.now(), newest + 1))).toISOString();
  const alias: Alias = { ...(replaced ?? {}), id: replaced?.id ?? newId(), phrase, name, made };
  const nameFor = aliasFinder(aliasOrder([alias, ...book.aliases.filter((a) => a.id !== alias.id)]));
  const kept = new Set(accounts(store).filter((a) => !a.closed).map((a) => a.id));
  const lines = txns(store).filter((t) => kept.has(t.account) && nameFor(t)?.id === alias.id).length;
  return { alias, lines, replaced };
}

const outcome = (o: { ok: boolean; why?: string }): Changed => (o.ok ? { ok: true } : { ok: false, why: o.why === "unknown" || o.why === "full" ? o.why : "invalid" });

/** Saves an alias: changes the one with its id (its words, name and time; its category kept), or adds it. */
export function saveName(store: Store, alias: Alias): Changed {
  const phrase = tidy(alias.phrase ?? "", PHRASE_MAX), name = tidy(alias.name ?? "", NAME_MAX);
  if (!phraseOf(phrase) || !name || typeof alias.id !== "string") return { ok: false, why: "invalid" };
  const fields = { phrase, name, ...(typeof alias.made === "string" ? { made: alias.made } : {}) };
  if (store.list("alias").some((a) => a.id === alias.id)) return outcome(store.change(alias.id, fields));
  return outcome(store.add("alias", BOOK, { ...alias, ...fields }));
}

/** Takes a name back: the alias goes, and its lines are shown as before it (the dictionary's name, or their words). */
export function removeName(store: Store, id: string): Changed {
  return outcome(store.remove(id)); // (one the store does not hold: `unknown`)
}

/** Undoes a saved offer: the alias it renamed gets its name back (and its time, when it had one); a new one goes. */
export function undoName(store: Store, offer: Pick<NameOffer, "alias" | "replaced">): Changed {
  return offer.replaced ? saveName(store, offer.replaced) : removeName(store, offer.alias.id);
}
