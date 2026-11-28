/**
 * The vault's transactions as the person reads and corrects them (the transactions screen, web/app/ui/Ledger.tsx).
 *
 * Listed newest first, searched by their words, each with its category and where that came from (CLS-2: the person's
 * own choice, a pair of their accounts, their rule, their merchant's name, the dictionary, a suggestion, nothing). A
 * category chosen for one transaction wins over everything (CLS-1), and can be given back to the rules. A rule made
 * from one is shown first for what it would change, made with one press, and taken back as it was made (CLS-2, UX-6):
 * rules are never written into the transactions, so taking one back leaves them as they were. A rule's words are a
 * plain phrase matched as whole words (classify.ts), never a pattern: a rule run over every line cannot hang the page.
 *
 * Nothing here touches the page or the network: tested on Node (tests/transactions.test.ts).
 */
import { classify, guessMerchant, phraseOf, previewRule, type Classified, type Rule } from "../core/classify";
import { newId } from "../core/ids";
import type { Account, Txn } from "../core/model";
import { tidy } from "../core/text";
import type { Store } from "../vault/sync";
import { accounts, BOOK, bookOf, madeAt, txns } from "./ledger";

/** A transaction as the screen shows it: with its account, and its category and where that came from. */
export type Shown = { txn: Txn; account: Account; classified: Classified };

/** The most a note holds. */
export const NOTE_MAX = 200;
/** The most a rule's words hold. */
export const PHRASE_MAX = 60;

/** Words as a search compares them: no case, no accents ("café" finds "CAFE"), split by anything but letters and digits. */
const searchable = (text: string): string => text.normalize("NFKD").replace(/\p{M}/gu, "").toUpperCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();

const newestFirst = (a: Txn, b: Txn): number => (a.posted < b.posted ? 1 : a.posted > b.posted ? -1 : a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

/**
 * The transactions of one account, or of every account still kept, newest first: those whose words, or note, hold
 * every word of the search (case and accents aside), at most `most` of them, and how many there are in all.
 */
export function listed(store: Store, o: { account?: string; search?: string; most?: number } = {}): { rows: Shown[]; total: number } {
  const book = bookOf(store);
  const kept = new Map(accounts(store).filter((a) => !a.closed || a.id === o.account).map((a) => [a.id, a] as const));
  const words = searchable(o.search ?? "").split(" ").filter(Boolean);
  const found = txns(store, o.account)
    .filter((t) => kept.has(t.account))
    .filter((t) => {
      if (!words.length) return true;
      const hay = ` ${searchable(`${t.description} ${t.memo ?? ""} ${t.note ?? ""}`)} `;
      return words.every((w) => hay.includes(w));
    })
    .sort(newestFirst);
  const most = Math.max(0, Math.floor(o.most ?? 200));
  return { rows: found.slice(0, most).map((txn) => ({ txn, account: kept.get(txn.account)!, classified: classify(txn, book) })), total: found.length };
}

/** One transaction as shown, or null when the vault does not hold it. */
export function shownOf(store: Store, id: string): Shown | null {
  const txn = txns(store).find((t) => t.id === id);
  const account = txn ? accounts(store).find((a) => a.id === txn.account) : undefined;
  return txn && account ? { txn, account, classified: classify(txn, bookOf(store)) } : null;
}

export type Changed = { ok: true } | { ok: false; why: "unknown" | "invalid" | "full" };
const outcome = (o: { ok: boolean; why?: string }): Changed => (o.ok ? { ok: true } : { ok: false, why: o.why === "unknown" || o.why === "full" ? o.why : "invalid" });

/** The category the person chose for one transaction (CLS-1); null gives it back to the rules. Only a category the book knows. */
export function choose(store: Store, id: string, category: string | null): Changed {
  if (category !== null && !bookOf(store).categories.some((c) => c.id === category)) return { ok: false, why: "invalid" };
  if (!shownOf(store, id)) return { ok: false, why: "unknown" };
  return outcome(store.change(id, { category: category ?? undefined }));
}

/** The person's note on one transaction: tidied, at most NOTE_MAX characters; an empty one is taken out. */
export function noteOn(store: Store, id: string, note: string): Changed {
  if (!shownOf(store, id)) return { ok: false, why: "unknown" };
  const kept = tidy(note, NOTE_MAX);
  return outcome(store.change(id, { note: kept || undefined }));
}

/** A rule offered from a transaction: the words of its merchant, as a first guess the person can change. */
export function ruleWords(txn: Txn): string {
  return guessMerchant(txn.description).slice(0, PHRASE_MAX);
}

/** A rule as offered: what it is, and which transactions it would change and how (CLS-2), newest first. Null when its words or category will not do. */
export type Offer = { rule: Rule; changes: { txn: Txn; account: Account; from: Classified; to: Classified }[] };
export function offerRule(store: Store, words: string, category: string): Offer | null {
  const text = tidy(words, PHRASE_MAX);
  const book = bookOf(store);
  if (!phraseOf(text) || !book.categories.some((c) => c.id === category)) return null;
  const rule: Rule = { id: newId(), category, text, made: firstTime(store) };
  const all = new Map(txns(store).map((t) => [t.id, t] as const));
  const kept = new Map(accounts(store).map((a) => [a.id, a] as const));
  const changes = previewRule(rule, [...all.values()], book)
    .map((c) => ({ txn: all.get(c.id)!, from: c.from, to: c.to }))
    .filter((c) => kept.has(c.txn.account))
    .sort((a, b) => newestFirst(a.txn, b.txn))
    .map((c) => ({ ...c, account: kept.get(c.txn.account)! }));
  return { rule, changes };
}

/** Makes the rule offered, first among the person's rules (bookOf reads the newest first). */
export function makeRule(store: Store, rule: Rule): Changed {
  if (!phraseOf(rule.text ?? "") || !bookOf(store).categories.some((c) => c.id === rule.category)) return { ok: false, why: "invalid" };
  // (first still, if a rule came from another device since it was offered: what was shown is what it changes)
  return outcome(store.add("rule", BOOK, { ...rule, made: firstTime(store, rule.made) }));
}

/** The latest time a Date can hold: a rule from another device cannot push a new one past it. */
const LATEST = 8.64e15;

/**
 * The time a new rule is given so that it comes first among the person's rules (bookOf orders them newest first): now,
 * or just after the newest rule there is, whichever is later; another device's clock may be ahead of this one's (the
 * review of the transactions screen, finding 1). `was`: the time it was offered with, kept when it is first still.
 */
function firstTime(store: Store, was?: string): string {
  const newest = Math.max(-Infinity, ...bookOf(store).rules.map(madeAt));
  const offered = was === undefined ? -Infinity : Date.parse(was);
  return new Date(Math.min(LATEST, Math.max(Date.now(), newest + 1, Number.isFinite(offered) ? offered : -Infinity))).toISOString();
}

/** Takes a rule back: the transactions it changed are as they were before it, since it was never written into them. */
export function takeBack(store: Store, ruleId: string): Changed {
  if (!store.list("rule").some((r) => r.id === ruleId)) return { ok: false, why: "unknown" };
  return outcome(store.remove(ruleId));
}
