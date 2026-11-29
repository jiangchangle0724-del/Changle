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
import { aliasFinder, classify, guessMerchant, phraseOf, previewRule, type Classified, type Rule } from "../core/classify";
import { newId } from "../core/ids";
import type { Account, ImportRecord, Txn } from "../core/model";
import { isDay, type Day } from "../core/dates";
import { isMinor, total } from "../core/money";
import { entryOf, type Json, type Value } from "../vault/records";
import { tidy } from "../core/text";
import { DICTIONARY } from "./dictionary";
import { ZH_NAMES } from "./dictionary-zh";
import type { Store } from "../vault/sync";
import { accounts, BOOK, bookOf, groupOf, imports, madeAt, txns } from "./ledger";

/** A transaction as the screen shows it: with its account, and its category and where that came from. */
export type Shown = { txn: Txn; account: Account; classified: Classified };

/** The most a note holds. */
export const NOTE_MAX = 200;
/** The most a rule's words hold. */
export const PHRASE_MAX = 60;

/** Words as a search compares them: no case, no accents ("café" finds "CAFE"), split by anything but letters and digits. */
const searchable = (text: string): string => text.normalize("NFKD").replace(/\p{M}/gu, "").toUpperCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();

const wordsOf = (search: string): string[] => searchable(search).split(" ").filter(Boolean);
/** Does the line hold every one of the words (already `searchable`)? No words: every line does, and none is read. */
function holds(txn: Txn, words: readonly string[], name = ""): boolean {
  if (!words.length) return true;
  const hay = ` ${searchable(`${txn.description} ${txn.memo ?? ""} ${txn.note ?? ""} ${name}`)} `;
  return words.every((w) => hay.includes(w));
}

/** Every search word in the description, memo or note, case and accents aside; no classification. */
export const matchesSearch = (txn: Txn, search: string): boolean => holds(txn, wordsOf(search));

/**
 * For a search, the dictionary's merchants whose names (English, and Chinese, C29) hold one of its words, as a finder
 * of the one that names a line: only these few are looked for in each line's words, not the whole dictionary.
 */
function dictionaryFinder(words: readonly string[]): ((t: Txn) => { name: string } | undefined) | undefined {
  if (!words.length) return undefined;
  const named = DICTIONARY.map((e, i) => ({ id: String(i), phrase: e.phrase, name: `${e.name} ${ZH_NAMES[e.name] ?? ""}` }))
    .filter((e) => { const names = searchable(e.name); return words.some((w) => names.includes(w)); });
  return named.length ? aliasFinder(named) : undefined;
}

const newestFirst = (a: Txn, b: Txn): number => (a.posted < b.posted ? 1 : a.posted > b.posted ? -1 : a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

/**
 * The transactions of one account, or of every account still kept, newest first: those whose words, note, or the
 * name the person gave the merchant hold every word of the search (case and accents aside), at most `most` of them,
 * and how many there are in all.
 */
export function listed(store: Store, o: { account?: string; search?: string; most?: number } = {}): { rows: Shown[]; total: number } {
  const book = bookOf(store);
  const kept = new Map(accounts(store).filter((a) => !a.closed || a.id === o.account).map((a) => [a.id, a] as const));
  const words = wordsOf(o.search ?? "");
  const nameFor = words.length && book.aliases.length ? aliasFinder(book.aliases) : undefined;
  const dictionaryFor = dictionaryFinder(words);
  const found = txns(store, o.account)
    .filter((t) => kept.has(t.account))
    .filter((t) => holds(t, words) || (nameFor !== undefined && holds(t, words, nameFor(t)?.name)) || (dictionaryFor !== undefined && holds(t, words, dictionaryFor(t)?.name)))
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

export type Part = { category: string | null; amount: number; note?: string };
const knownCategory = (store: Store, category: string | null | undefined): boolean => category == null || bookOf(store).categories.some((c) => c.id === category);
const valueOf = (record: object): Value => Object.fromEntries(Object.entries(record).filter(([, v]) => v !== undefined)) as Value;

/** The person's own split; changing it never changes the statement's line. */
export function splitLine(store: Store, id: string, parts: readonly Part[] | null): Changed {
  const txn = txns(store).find((t) => t.id === id);
  if (!txn) return { ok: false, why: "unknown" };
  if (txn.pair !== undefined) return { ok: false, why: "invalid" };
  if (parts !== null) {
    if (parts.length < 2 || parts.length > 12 || parts.some((p) => !Number.isSafeInteger(p.amount) || p.amount === 0 || Math.sign(p.amount) !== Math.sign(txn.amount) || !knownCategory(store, p.category))) return { ok: false, why: "invalid" };
    try { if (total(parts.map((p) => p.amount)) !== txn.amount) return { ok: false, why: "invalid" }; }
    catch { return { ok: false, why: "invalid" }; }
  }
  return outcome(store.change(id, { splits: parts === null ? undefined : parts.map((p) => {
    const note = tidy(p.note ?? "", NOTE_MAX);
    return { category: p.category, amount: p.amount, ...(note ? { note } : {}) };
  }) }));
}

export type Entered = { account: string; posted: Day; amount: number; description: string; category?: string | null; note?: string };
export function addLine(store: Store, line: Entered, today: Day): { ok: true; id: string } | { ok: false; why: "unknown" | "invalid" | "full" } {
  const account = accounts(store).find((a) => a.id === line.account);
  if (!account) return { ok: false, why: "unknown" };
  const description = tidy(line.description, 201);
  if (account.closed || !isDay(line.posted) || !isDay(today) || line.posted > today || !isMinor(line.amount) || line.amount === 0 || !description || description.length > 200 || !knownCategory(store, line.category)) return { ok: false, why: "invalid" };
  const id = newId();
  const note = tidy(line.note ?? "", NOTE_MAX);
  const result = outcome(store.add("txn", groupOf(account.id), valueOf({ id, account: account.id, posted: line.posted, amount: line.amount, description, ...(line.category ? { category: line.category } : {}), ...(note ? { note } : {}) })));
  return result.ok ? { ok: true, id } : result;
}

// Undo lives only while the screen is open. Remember even one-way incoming pairs without adding fields to a Txn
// or changing the vault format. The returned transaction itself is the undo handle (also for removeLine).
const clearedPairs = new WeakMap<Txn, Txn[]>();
type Whole = { ok: true } | { ok: false; why: "invalid" | "full" };
type Step = { run: () => { ok: boolean; why?: string }; undo: () => void };
function whole(steps: Step[]): Whole {
  const done: Step[] = [];
  for (const step of steps) {
    const result = step.run();
    if (!result.ok) { for (const was of done.reverse()) was.undo(); return { ok: false, why: result.why === "full" ? "full" : "invalid" }; }
    done.push(step);
  }
  return { ok: true };
}
const changeStep = (store: Store, id: string, fields: Record<string, Json | undefined>): Step => {
  const was = store.get(id)!;
  const before = Object.fromEntries(Object.keys(fields).map((key) => [key, was[key]]));
  return { run: () => store.change(id, fields), undo: () => { store.change(id, before); } };
};
function removal(store: Store, removed: Txn[], records: ImportRecord[], eraseRecords = false): Whole {
  const ids = new Set(removed.map((t) => t.id));
  const pairs = txns(store).filter((t) => t.pair !== undefined && ids.has(t.pair) && !ids.has(t.id));
  const steps = pairs.map((t) => changeStep(store, t.id, { pair: undefined }));
  for (const r of records) {
    if (eraseRecords) {
      steps.push({ run: () => store.remove(r.id), undo: () => { store.add("import", BOOK, valueOf(r)); } });
      continue;
    }
    const n = removed.filter((t) => t.importId === r.id).length;
    if (!Number.isSafeInteger(r.lines - n) || r.lines < n || !Number.isSafeInteger(r.duplicates + n)) return { ok: false, why: "invalid" };
    steps.push(changeStep(store, r.id, { lines: r.lines - n, duplicates: r.duplicates + n }));
  }
  steps.push(...removed.map((t): Step => ({ run: () => store.remove(t.id), undo: () => { store.add("txn", groupOf(t.account), valueOf(t)); } })));
  const result = whole(steps);
  if (!result.ok) return result;
  for (const t of removed) clearedPairs.set(t, pairs.filter((p) => p.pair === t.id));
  return { ok: true };
}

export function removeLine(store: Store, id: string): { ok: true; removed: Txn } | { ok: false; why: "unknown" | "invalid" } {
  const txn = txns(store).find((t) => t.id === id);
  if (!txn) return { ok: false, why: "unknown" };
  if (txn.importId !== undefined || !removal(store, [txn], []).ok) return { ok: false, why: "invalid" };
  return { ok: true, removed: txn };
}

/** Copies across imports, preserving repeated purchases within the keeper's import. */
export function twice(store: Store, account?: string): { txn: Txn; account: Account; keeps: string }[] {
  const held = new Map(accounts(store).map((a) => [a.id, a]));
  const history = new Map(imports(store).map((r) => [r.id, r]));
  const sets = new Map<string, Map<string, Txn[]>>();
  for (const t of txns(store, account)) {
    if (!t.importId || !held.has(t.account)) continue;
    const key = JSON.stringify([t.account, t.posted, t.amount, t.description, t.memo ?? "", t.ref ?? ""]);
    if (!sets.has(key)) sets.set(key, new Map());
    const group = sets.get(key)!;
    if (!group.has(t.importId)) group.set(t.importId, []);
    group.get(t.importId)!.push(t);
  }
  const out: ReturnType<typeof twice> = [];
  const time = (id: string): number => { const at = Date.parse(history.get(id)?.at ?? ""); return Number.isFinite(at) ? at : Infinity; };
  for (const group of sets.values()) {
    const ordered = [...group].sort(([a, aa], [b, bb]) => bb.length - aa.length || time(a) - time(b) || (a < b ? -1 : a > b ? 1 : 0));
    const keeps = ordered[0]![1].map((t) => t.id).sort()[0]!;
    for (const [, lines] of ordered.slice(1)) for (const txn of lines) out.push({ txn, account: held.get(txn.account)!, keeps });
  }
  return out.sort((a, b) => newestFirst(a.txn, b.txn));
}

export function removeTwice(store: Store, ids: readonly string[]): { ok: true; removed: Txn[]; records: ImportRecord[] } | { ok: false; why: "invalid" | "full" } {
  const copies = new Map(twice(store).map((r) => [r.txn.id, r.txn]));
  if (new Set(ids).size !== ids.length || ids.some((id) => !copies.has(id))) return { ok: false, why: "invalid" };
  const removed = ids.map((id) => copies.get(id)!);
  const importIds = new Set(removed.map((t) => t.importId!));
  const records = imports(store).filter((r) => importIds.has(r.id));
  const result = removal(store, removed, records);
  return result.ok ? { ok: true, removed, records } : result;
}

/** Restore the removed lines and their import counts, or change nothing. */
export function putBack(store: Store, removed: readonly Txn[], records: readonly ImportRecord[]): Changed {
  if (new Set(removed.map((t) => t.id)).size !== removed.length || removed.some((t) => store.get(t.id)) || records.some((r) => store.kind(r.id) !== "import")) return { ok: false, why: "invalid" };
  if (removed.some((t) => !entryOf("txn", 0, valueOf(t))) || records.some((r) => !entryOf("import", 0, valueOf(r)))) return { ok: false, why: "invalid" };
  const steps: Step[] = removed.map((t) => ({ run: () => store.add("txn", groupOf(t.account), valueOf(t)), undo: () => { store.remove(t.id); } }));
  for (const r of records) {
    const fields: Record<string, Json | undefined> = Object.fromEntries(Object.keys(store.get(r.id)!).map((key) => [key, undefined]));
    steps.push(changeStep(store, r.id, { ...fields, ...valueOf(r) }));
  }
  for (const t of removed) for (const p of clearedPairs.get(t) ?? []) {
    if (store.kind(p.id) === "txn" && store.get(p.id)?.pair === undefined) steps.push(changeStep(store, p.id, { pair: p.pair }));
  }
  return whole(steps);
}

/** Takes away every line of one import and its record, whole or not at all. */
export function removeImport(store: Store, importId: string): { ok: true; removed: Txn[]; record: ImportRecord } | { ok: false; why: "unknown" | "invalid" | "full" } {
  const record = imports(store).find((r) => r.id === importId);
  if (!record) return { ok: false, why: "unknown" };
  const removed = txns(store).filter((t) => t.importId === importId);
  const result = removal(store, removed, [record], true);
  return result.ok ? { ok: true, removed, record } : result;
}

/** Puts an import back as it was, without stealing a partner that has been paired since. */
export function putImportBack(store: Store, removed: readonly Txn[], record: ImportRecord): Changed {
  if (store.get(record.id) || !entryOf("import", 0, valueOf(record)) || removed.some((t) => t.importId !== record.id)) return { ok: false, why: "invalid" };
  const ids = new Set(removed.map((t) => t.id));
  const restore = removed.map((t) => {
    const partner = t.pair === undefined ? undefined : store.get(t.pair);
    const line = t.pair !== undefined && !ids.has(t.pair) && (!partner || partner.pair !== undefined && partner.pair !== t.id) ? { ...t, pair: undefined } : t;
    clearedPairs.set(line, clearedPairs.get(t) ?? []);
    return line;
  });
  return whole([
    { run: () => store.add("import", BOOK, valueOf(record)), undo: () => { store.remove(record.id); } },
    // putBack rolls its own partial work back before this outer operation removes the import again.
    { run: () => putBack(store, restore, []), undo: () => {} },
  ]);
}
