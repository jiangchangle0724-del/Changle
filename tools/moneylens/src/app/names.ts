/**
 * The name a merchant is shown by in the page's language (C29): on Chinese pages, the Chinese name of a dictionary
 * merchant when there is one (`dictionary-zh.ts`); a name the person gave (an alias) as they wrote it, always.
 */
import { ZH_NAMES } from "./dictionary-zh";
import { bookOf } from "./ledger";
import type { Store } from "../vault/sync";

/** The names the person gave: shown as written, whatever the page's language. */
export const ownNames = (store: Store): ReadonlySet<string> => new Set(bookOf(store).aliases.map((a) => a.name));

export function shownName(name: string, lang: "zh" | "en", own: ReadonlySet<string> = new Set()): string {
  return lang === "zh" && !own.has(name) ? ZH_NAMES[name] ?? name : name;
}
