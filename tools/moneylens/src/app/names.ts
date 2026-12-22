/**
 * The name a merchant is shown by in the page's language (C29): on Chinese pages, the Chinese name of a dictionary
 * merchant when there is one (`dictionary-zh.ts`), with the English it was translated from kept after it (Steve,
 * 2026-12-20: 「所有翻译成中文的都要保留原始英文」, 「双语」); a name the person gave (an alias) as they wrote it, always.
 */
import { tidyName } from "../core/tidyname";
import { DICTIONARY } from "./dictionary";
import { ZH_NAMES } from "./dictionary-zh";
import { bookOf } from "./ledger";
import type { Store } from "../vault/sync";

/** The names the person gave: shown as written, whatever the page's language. */
export const ownNames = (store: Store): ReadonlySet<string> => new Set(bookOf(store).aliases.map((a) => a.name));

let known: ReadonlySet<string> | undefined;
/** A name the statement itself gives in both languages, the Chinese first, with or without a mark between the two. */
const BOTH = /^(\p{Script=Han}[^A-Za-z]*?)(?:\s*[·|/–-]\s*|\s+)([A-Z][\x20-\x7e]*)$/iu;

/**
 * The name, and on a Chinese page the English it was translated from (`english`), for showing the two apart. Words in
 * capitals, as a bank prints them, are shown as a name is written (「CLOUDPEBBLE PAY」 as Cloudpebble Pay), but not the
 * dictionary's own capitals (IHOP) nor a name the person gave.
 */
export function nameParts(name: string, lang: "zh" | "en", own: ReadonlySet<string> = new Set()): { name: string; english?: string } {
  if (own.has(name)) return { name };
  const zh = lang === "zh" ? ZH_NAMES[name] : undefined;
  if (zh !== undefined) return { name: zh, english: name };
  known ??= new Set(DICTIONARY.map((m) => m.name));
  const shown = /\p{Ll}/u.test(name) || known.has(name) ? name : tidyName(name), both = lang === "zh" ? BOTH.exec(shown) : null;
  return both ? { name: both[1]!, english: both[2]! } : { name: shown };
}

/** The same as one string: 「研科 Telus」. */
export function shownName(name: string, lang: "zh" | "en", own: ReadonlySet<string> = new Set()): string {
  const parts = nameParts(name, lang, own);
  return parts.english === undefined ? parts.name : `${parts.name} ${parts.english}`;
}
