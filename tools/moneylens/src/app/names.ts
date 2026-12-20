/**
 * The name a merchant is shown by in the page's language (C29): on Chinese pages, the Chinese name of a dictionary
 * merchant when there is one (`dictionary-zh.ts`), with the English it was translated from kept after it (Steve,
 * 2026-12-20: 「所有翻译成中文的都要保留原始英文」, 「双语」); a name the person gave (an alias) as they wrote it, always.
 */
import { ZH_NAMES } from "./dictionary-zh";
import { bookOf } from "./ledger";
import type { Store } from "../vault/sync";

/** The names the person gave: shown as written, whatever the page's language. */
export const ownNames = (store: Store): ReadonlySet<string> => new Set(bookOf(store).aliases.map((a) => a.name));

/** The name, and on a Chinese page the English it was translated from (`english`), for showing the two apart. */
export function nameParts(name: string, lang: "zh" | "en", own: ReadonlySet<string> = new Set()): { name: string; english?: string } {
  const zh = lang === "zh" && !own.has(name) ? ZH_NAMES[name] : undefined;
  return zh === undefined ? { name } : { name: zh, english: name };
}

/** The same as one string: 「研科 Telus」. */
export function shownName(name: string, lang: "zh" | "en", own: ReadonlySet<string> = new Set()): string {
  const parts = nameParts(name, lang, own);
  return parts.english === undefined ? parts.name : `${parts.name} ${parts.english}`;
}
