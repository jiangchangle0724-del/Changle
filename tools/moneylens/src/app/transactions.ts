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
import { aliasFinder, CARD_BILL, CARD_PAYMENT, classify, entryFor, guessMerchant, haystack, isCardPaid, phraseOf, whoOf, type Classified, type Rule } from "../core/classify";
import { previewRule } from "../core/previews";
import { isMove, moveName, said } from "../core/how";
import { newId } from "../core/ids";
import type { Account, ImportRecord, Txn } from "../core/model";
import { isDay, monthOf, type Day } from "../core/dates";
import { add, exponentOf, isMinor, total } from "../core/money";
import { receivedFrom, spentOn } from "../core/counted";
import { entryOf, type Json, type Value } from "../vault/records";
import { twoMinutes } from "../core/dedupe";
import { fold, tidy } from "../core/text";
import { lineMerchant } from "./overview";
import { layoutsOf, numbers } from "./relationships";
import { plain } from "../core/marks";
import type { Store } from "../vault/sync";
import { accounts, BOOK, bookOf, everyTxn, groupOf, imports, madeAt, sameAccounts, storedTxns, txns } from "./ledger";
import { cardWords } from "./cardwords";
import { pairSavedMoves, unsureMoves } from "./moves";
import { asHeard } from "./settle";
import { onceFor } from "./once";
import { tellerOf, type Told } from "./onemoney";
import { DICTIONARY, ZH_NAMES } from "./shops";
export { sameAccounts } from "./ledger";

/**
 * A transaction as the screen shows it: with its account, and its category and where that came from. `told`: what it is
 * in the currency the sums are told in, when its account is in another (onemoney.ts).
 */
export type Shown = { txn: Txn; account: Account; classified: Classified; told?: Told };
/** A line's money as the sums count it. */
export const counted = ({ txn, account, told }: Pick<Shown, "txn" | "account" | "told">): Told => told ?? { amount: txn.amount, currency: account.currency, splits: txn.splits };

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

/**
 * A word of a search that is an amount: "45.67", "$1,234.50", "-12", "4567". The person may mean the money as well as
 * the digits in the words (Steve, 2026-12-12: find the line a receipt is for), so such a word matches a line whose
 * amount it is, either way in or out, or the line's words holding its digits, as before.
 */
const AMOUNT = /^[-+−]?[$€£¥]?(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d{1,4}))?$/;

/** The amount word as minor units of a currency with `exponent` digits after the point, or null when it has more. */
function minorOf(word: string, exponent: number): number | null {
  const found = AMOUNT.exec(word);
  if (!found) return null;
  const fraction = (found[2] ?? "").replace(/0+$/, "");
  if (fraction.length > exponent) return null;
  const minor = Number(found[1]!.replace(/,/g, "") + fraction.padEnd(exponent, "0"));
  return Number.isSafeInteger(minor) ? minor : null;
}

/** A search read as its words, and apart from them the words that are amounts (`AMOUNT`). */
function searchOf(search: string): { words: string[]; amounts: string[] } {
  const tokens = search.trim().split(/\s+/).filter(Boolean);
  const amounts = tokens.filter((token) => AMOUNT.test(token));
  return { words: wordsOf(tokens.filter((token) => !AMOUNT.test(token)).join(" ")), amounts };
}

/** Is each amount word this line's amount (in its account's `currency`), or in the line's words? */
const amountsHold = (txn: Txn, amounts: readonly string[], currency: string): boolean =>
  amounts.every((word) => minorOf(word, exponentOf(currency)) === Math.abs(txn.amount) || holds(txn, wordsOf(word)));

/**
 * Every search word in the description, memo or note, case and accents aside; no classification. With the account's
 * `currency`, a word that is an amount also finds the line of that amount (`AMOUNT`), as `listed` does.
 */
export const matchesSearch = (txn: Txn, search: string, currency?: string): boolean => {
  if (currency === undefined) return holds(txn, wordsOf(search));
  const { words, amounts } = searchOf(search);
  return holds(txn, words) && amountsHold(txn, amounts, currency);
};

/** The dictionary's names as a search reads them, English and Chinese (C29): worked out at the first search. */
let known: ReadonlyMap<string, string> | undefined;
/**
 * For a search, the names of the merchant a line is of, where the dictionary knows it: only where any merchant's name
 * holds one of the words, so that most searches do not look at all.
 */
function dictionaryFinder(words: readonly string[]): ((t: Txn) => string | undefined) | undefined {
  const names = (known ??= new Map(DICTIONARY.map((e) => [e.name, searchable(`${e.name} ${ZH_NAMES[e.name] ?? ""}`)])));
  if (!words.length || ![...names.values()].some((name) => words.some((w) => name.includes(w)))) return undefined;
  return (t) => { const entry = entryFor(t, DICTIONARY); return entry && names.get(entry.name); };
}

const newestFirst = (a: Txn, b: Txn): number => (a.posted < b.posted ? 1 : a.posted > b.posted ? -1 : a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

/** One category's part of a month's money in one currency. Without kind, it is spending, as before. */
export type SharePick = { month: string; currency: string; category: string | null; kind?: "income" };
/** The merchant used by overviewData/findRecurring, across all months in one currency. */
/** A merchant's lines in one currency: every month, or only `month`'s (C55, from the overview's top merchants). */
export type MerchantPick = { merchant: string; currency: string; month?: string };
export type LinePick = SharePick | MerchantPick;

/**
 * The transactions of one account, or of every account still kept, newest first: those whose words, note, or the
 * name the person gave the merchant hold every word of the search (case and accents aside), at most `most` of them,
 * and how many there are in all. `share`: only the lines behind that figure, counted as the overview counts them
 * (`spentOn` or `receivedFrom` for income), or all non-move lines named for a merchant by the overview, and their
 * sum (`spent`, for either kind); `keep`: lines listed
 * even when they no longer count (those the
 * person filed elsewhere while looking, so that nothing they touched jumps away).
 */
export function listed(store: Store, o: { account?: string; search?: string; most?: number; share?: LinePick; keep?: ReadonlySet<string> } = {}): { rows: Shown[]; total: number; spent?: number } {
  const book = bookOf(store);
  const kept = new Map(accounts(store).filter((a) => !a.closed || a.id === o.account).map((a) => [a.id, a] as const)), teller = tellerOf(store);
  const shown = (txn: Txn): Shown => { const account = kept.get(txn.account)!, told = teller(txn, account); return { txn, account, classified: classify(txn, book), ...(told ? { told } : {}) }; };
  // (an amount in the search finds the line of that amount too: `AMOUNT`)
  const { words, amounts } = searchOf(o.search ?? "");
  const nameFor = words.length && book.aliases.length ? aliasFinder(book.aliases) : undefined;
  const dictionaryFor = dictionaryFinder(words);
  let found = txns(store, o.account)
    .filter((t) => kept.has(t.account))
    .filter((t) => holds(t, words) || (nameFor !== undefined && holds(t, words, nameFor(t)?.name)) || (dictionaryFor !== undefined && holds(t, words, dictionaryFor(t))))
    .filter((t) => amountsHold(t, amounts, kept.get(t.account)!.currency))
    .sort(newestFirst);
  let spent: number | undefined;
  if (o.share) {
    const share = o.share;
    const kinds = new Map(book.categories.map((c) => [c.id, c.kind]));
    const kindOf = (id: string) => kinds.get(id);
    const merchant = "merchant" in share ? fold(share.merchant) : null;
    let sum = 0;
    found = found.filter((t) => {
      const account = kept.get(t.account)!, { amount, currency, splits } = counted({ txn: t, account, told: teller(t, account) });
      // Open accounts only. Kept category lines stay in their month and currency; merchant lines span every month.
      const within = !account.closed && currency === share.currency && (share.month === undefined || monthOf(t.posted) === share.month);
      const classified = within ? classify(t, book) : null;
      const part = classified
        ? "merchant" in share
          ? t.pair === undefined && kindOf(classified.category ?? "") !== "transfer" && fold(lineMerchant(t, classified)) === merchant ? -amount : null
          : (share.kind === "income" ? receivedFrom : spentOn)({ posted: t.posted, amount, currency, category: classified.category, pair: t.pair, splits }, share.category, kindOf)
        : null;
      if (part !== null) sum = add(sum, part);
      return part !== null || (within && o.keep?.has(t.id) === true);
    });
    spent = sum;
  }
  const most = Math.max(0, Math.floor(o.most ?? 200));
  return { rows: found.slice(0, most).map(shown), total: found.length, ...(spent === undefined ? {} : { spent }) };
}

/** One transaction as shown, or null when the vault does not hold it. */
export function shownOf(store: Store, id: string): Shown | null {
  const txn = txns(store).find((t) => t.id === id);
  const account = txn ? accounts(store).find((a) => a.id === txn.account) : undefined;
  const told = txn && account && tellerOf(store)(txn, account);
  return txn && account ? { txn, account, classified: classify(txn, bookOf(store)), ...(told ? { told } : {}) } : null;
}

export type Changed = { ok: true } | { ok: false; why: "unknown" | "invalid" | "full" };
const outcome = (o: { ok: boolean; why?: string }): Changed => (o.ok ? { ok: true } : { ok: false, why: o.why === "unknown" || o.why === "full" ? o.why : "invalid" });

/** The category the person chose for one transaction (CLS-1); null gives it back to the rules. Only a category the book knows. What it paid back, if it did, it does no more. */
export function choose(store: Store, id: string, category: string | null): Changed {
  if (category !== null && !bookOf(store).categories.some((c) => c.id === category)) return { ok: false, why: "invalid" };
  const txn = shownOf(store, id)?.txn, partner = txn?.pair;
  if (!txn) return { ok: false, why: "unknown" };
  // (said to pay a card, it is looked for on one at once; said to be something else after that, it is no half of it any more)
  const apart = partner !== undefined && isCardPaid(txn.category) && !isCardPaid(category);
  const changed = outcome(store.change(id, { category: category ?? undefined, ...(txn.back === undefined ? {} : { back: undefined }), ...(apart ? { pair: undefined } : {}) }));
  if (!changed.ok) return changed;
  if (apart) store.change(partner, { pair: undefined });
  if (apart || isCardPaid(category)) pairSavedMoves(store);
  return changed;
}

/** The person's note on one transaction: tidied, at most NOTE_MAX characters; an empty one is taken out. */
export function noteOn(store: Store, id: string, note: string): Changed {
  if (!shownOf(store, id)) return { ok: false, why: "unknown" };
  const kept = tidy(note, NOTE_MAX);
  return outcome(store.change(id, { note: kept || undefined }));
}

/**
 * A rule offered from a transaction: the words of its merchant, as a first guess the person can change. A rule looks for
 * its words side by side in a line, so they are words this line has that way: for money moved to somebody with the word
 * that says so ("E TRANSFER TO MIRA", not every line with a Mira in it), and never a name the wording does not hold.
 */
export function ruleWords(txn: Txn): string {
  const who = whoOf(txn), guess = guessMerchant(who), { how } = said(txn.description), hay = haystack(txn);
  const within = (words: string): boolean => words !== "" && hay.includes(` ${words} `);
  const moved = isMove(how) && who !== txn.description ? fold(`${moveName(how)} ${guess}`) : "";
  if (within(moved)) return moved.slice(0, PHRASE_MAX);
  let words = guess;
  while (!within(words) && words.includes(" ")) words = words.slice(0, words.lastIndexOf(" "));
  // (one of the big platforms, called by its own name and not as the line writes it: "AMZN MKTP")
  if (!within(words)) words = fold(who).split(" ", 1)[0]!;
  return (within(words) ? words : guess).slice(0, PHRASE_MAX);
}

/** A rule as offered: what it is, and which transactions it would change and how (CLS-2), newest first. Null when its words or category will not do. */
export type Offer = { rule: Rule; changes: { txn: Txn; account: Account; from: Classified; to: Classified }[] };
/** What a payment to a card teaches holds for money out of the account it left, and for no card's own purchases. */
const scopeOf = (txn: Txn, category: string): Pick<Rule, "account" | "direction"> => (isCardPaid(category) && txn.amount < 0 ? { account: txn.account, direction: "out" } : {});

export function offerRule(store: Store, words: string, category: string, scope: Pick<Rule, "account" | "direction"> = {}): Offer | null {
  const text = tidy(words, PHRASE_MAX);
  const book = bookOf(store);
  if (!phraseOf(text) || !book.categories.some((c) => c.id === category)) return null;
  const rule: Rule = { id: newId(), category, text, ...scope, made: firstTime(store) };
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

/**
 * Words a rule is never learned from by themselves: they say how money moved, not whom it went to. A line of these alone
 * ("E-TRANSFER TO", "BILL PAYMENT") is filed one at a time, or by a rule the person writes.
 */
const HOW_MONEY_MOVES = new Set(["E", "TRANSFER", "TRANSFERS", "TRANSFERT", "ETRANSFER", "ETFR", "TFR", "TRF", "TRSF", "XFER", "VIREMENT", "TO", "FROM", "DE", "A", "AU", "PAYMENT",
  "PAYMENTS", "PAIEMENT", "PYMT", "PMT", "PAY", "BILL", "DEPOSIT", "DEPOT", "WITHDRAWAL", "RETRAIT", "ATM", "ABM", "CHEQUE", "CHQ", "CHECK", "CASH", "FEE", "FEES", "FRAIS", "INTEREST",
  "SERVICE", "CHARGE", "CHARGES", "MONTHLY", "ACCOUNT", "BANK", "BANKING", "ONLINE", "INTERNET", "MOBILE", "SEND", "SENT", "RECEIVE", "RECEIVED", "MONEY", "REFUND", "ADJUSTMENT", "MISC",
  "DIRECT", "DEBIT", "CREDIT", "MEMO", "BRANCH", "TRANSACTION", "PURCHASE", "POS", "INTERAC", "AUTODEPOSIT", "THANK", "YOU", "MERCI", "PREAUTHORIZED", "ADVANCE", "BALANCE", "REVERSAL",
  "CORRECTION", "THE", "AND", "INC", "LTD", "CORP", "CO", "POINT", "OF", "SALE", "SALES", "RETAIL", "CONTACTLESS", "FLASH", "TAP", "VISA", "MASTERCARD", "CARD", "ELECTRONIC", "FUNDS",
  "EFT", "PRE", "AUTHORIZED", "AUTHORISED", "PREAUTHORISED", "RECURRING", "PAYROLL", "SALARY", "MACHINE", "APOS", "OPOS", "FPOS", "IDP", "MERCHANDISE", "ETRNSFR", "UTILITY", "TELEPHONE",
  "MISCELLANEOUS", "BPY", "MSP", "ACHAT", "FACTURE", "GUICHET", "PAIE"]);

/** Do these words name someone a rule can be learned for without asking: one word at least that is not about how money moves, three letters or more (or not in Latin letters), and not a number? */
export function learnable(words: string): boolean {
  return phraseOf(words).split(" ").some((word) => !HOW_MONEY_MOVES.has(word) && !/^\d+$/.test(word) && (word.length >= 3 || /[^\u0000-\u007f]/.test(word)));
}

/** What was learned from a choice: the rule made, and how many other lines it filed. */
export type Learned = { rule: Rule; filed: number };

/**
 * A category chosen for one line, and learned for the lines like it: the line is filed (`choose`), and a rule is made
 * from its merchant's words, so that the lines of that merchant nothing has filed, and the ones a later statement
 * brings, are filed the same way without being asked about one by one.
 *
 * Learned without asking only where nothing is moved: the rule files lines and re-files none (CLS-2: what a rule would
 * take out of another category is shown first, as `offer`, for the person to say), its words name someone
 * (`learnable`), and the person has no rule or name of their own that already files this merchant (then this choice is
 * an exception to it: `offer` is the rule it could become, or null when theirs says the same).
 */
export function chooseAndLearn(store: Store, id: string, category: string | null): { ok: true; learned: Learned | null; offer: Offer | null } | Extract<Changed, { ok: false }> {
  const chosen = choose(store, id, category);
  if (!chosen.ok) return chosen;
  const txn = txns(store).find((t) => t.id === id);
  // (a payment to a card teaches too where it was found on one: the next one worded like it can be to a day no card tells of)
  if (category === null || !txn || (txn.pair !== undefined && !isCardPaid(category)) || txn.splits?.length) return { ok: true, learned: null, offer: null };
  const offer = offerRule(store, (isCardPaid(category) && cardWords(store, txn)) || ruleWords(txn), category, scopeOf(txn, category));
  if (!offer) return { ok: true, learned: null, offer: null };
  // (what files this line with the person's choice set aside)
  const { category: _chosen, pair: _pair, ...bare } = txn;
  const before = classify(bare, bookOf(store));
  // (the bank's own words say that it pays a card: nothing to learn)
  if (before.source === "card" && category === CARD_PAYMENT) return { ok: true, learned: null, offer: null };
  if (before.source === "rule" || before.source === "alias") return { ok: true, learned: null, offer: before.category === category ? null : offer };
  const text = offer.rule.text ?? "";
  // (one word of somebody's name, away from the words that say it was sent, is in too many other lines)
  const loose = isMove(said(txn.description).how) && !phraseOf(text).includes(" ");
  if (!learnable(text) || loose || offer.changes.some((change) => change.from.category !== null)) return { ok: true, learned: null, offer };
  if (!makeRule(store, offer.rule).ok) return { ok: true, learned: null, offer };
  if (isCardPaid(category)) pairSavedMoves(store);
  return { ok: true, learned: { rule: offer.rule, filed: offer.changes.length }, offer: null };
}

/**
 * What the person says of a payment to a card that none of their cards has (cardpaid.ts): `spent`, it went to a card they
 * do not import, so it is what was spent; or it stays out of their spending. The same goes for the lines worded like it,
 * and for a later statement's, by a rule as from any choice: one found on a card after all is that payment all the same.
 */
export function sayPaid(store: Store, id: string, spent: boolean): { ok: true; learned: Learned | null } | Extract<Changed, { ok: false }> {
  const txn = txns(store).find((t) => t.id === id), category = spent ? CARD_BILL : CARD_PAYMENT;
  if (!txn || txn.pair !== undefined || txn.amount >= 0) return { ok: false, why: txn ? "invalid" : "unknown" };
  const chosen = choose(store, id, category);
  if (!chosen.ok) return chosen;
  const said = cardWords(store, txn), words = said ?? ruleWords(txn), offer = said !== null || learnable(words) ? offerRule(store, words, category, scopeOf(txn, category)) : null;
  if (!offer || !makeRule(store, offer.rule).ok) return { ok: true, learned: null };
  pairSavedMoves(store);
  return { ok: true, learned: { rule: offer.rule, filed: offer.changes.length } };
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

/** The person's own split; changing it never changes the statement's line. Divided, it pays no other line back any more. */
export function splitLine(store: Store, id: string, parts: readonly Part[] | null): Changed {
  const txn = storedTxns(store).find((t) => t.id === id);
  if (!txn) return { ok: false, why: "unknown" };
  if (txn.pair !== undefined) return { ok: false, why: "invalid" };
  if (parts !== null) {
    if (parts.length < 2 || parts.length > 12 || parts.some((p) => !Number.isSafeInteger(p.amount) || p.amount === 0 || Math.sign(p.amount) !== Math.sign(txn.amount) || !knownCategory(store, p.category))) return { ok: false, why: "invalid" };
    try { if (total(parts.map((p) => p.amount)) !== txn.amount) return { ok: false, why: "invalid" }; }
    catch { return { ok: false, why: "invalid" }; }
  }
  return outcome(store.change(id, { ...(parts === null || txn.back === undefined ? {} : { back: undefined }), splits: parts === null ? undefined : parts.map((p) => {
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
/** A line's `notWith` with `id` added (`true`) or taken out; an empty list is no list. */
const notWith = (txn: Value | undefined, id: string, add: boolean): string[] | undefined => {
  const had = Array.isArray(txn?.notWith) ? txn.notWith.filter((n): n is string => typeof n === "string") : [];
  const next = add ? [...new Set([...had, id])].sort() : had.filter((n) => n !== id);
  return next.length ? next : undefined;
};

/**
 * The person's answer to two lines `unsureMoves` offers. Yes: one move, each keeps the other's id (as `pairSavedMoves`
 * writes them), and so does every other pair worded like these two (`more`: how many): a move that comes back each month
 * is asked about once. No: these two are not one move, each names the other in `notWith`; either may still pair with
 * another line, a later statement's too (C46). Only a pair offered now: one already answered, or no longer free, is `invalid`.
 */
export function answerMove(store: Store, out: string, into: string, same: boolean): Whole & { more?: number } {
  if (!unsureMoves(store).some((pair) => pair.out === out && pair.in === into)) return { ok: false, why: "invalid" };
  const done = whole(same ? [changeStep(store, out, { pair: into }), changeStep(store, into, { pair: out })]
    : [changeStep(store, out, { notWith: notWith(store.get(out), into, true) }), changeStep(store, into, { notWith: notWith(store.get(into), out, true) })]);
  const more = done.ok && same ? pairSavedMoves(store) : 0;
  return more ? { ...done, more } : done;
}

/** Keep apart a pair ("these are two separate transactions"), or undo that while both lines are still free. */
export function setUnpaired(store: Store, id: string, other: string, reject: boolean): Whole {
  const steps: Step[] = [];
  for (const [line, partner] of [[id, other], [other, id]] as const) {
    const txn = store.get(line);
    if (!txn || store.kind(line) !== "txn" || line === partner) return { ok: false, why: "invalid" };
    const apart = Array.isArray(txn.notWith) && txn.notWith.includes(partner);
    if (reject ? txn.pair !== partner : txn.pair !== undefined || !apart || txn.splits !== undefined) return { ok: false, why: "invalid" };
    steps.push(changeStep(store, line, { pair: reject ? undefined : partner, notWith: notWith(txn, partner, reject) }));
  }
  return whole(steps);
}

/** `stays`: of a copy that goes, the line that stays in its place, which what friends paid back for it is then for. */
function removal(store: Store, removed: Txn[], records: ImportRecord[], eraseRecords = false, stays?: ReadonlyMap<string, string>): Whole {
  const ids = new Set(removed.map((t) => t.id));
  const pairs = everyTxn(store).filter((t) => t.pair !== undefined && ids.has(t.pair) && !ids.has(t.id));
  const steps = pairs.map((t) => changeStep(store, t.id, { pair: undefined }));
  if (stays) for (const t of storedTxns(store)) if (t.back !== undefined && ids.has(t.back) && !ids.has(t.id) && stays.has(t.back)) steps.push(changeStep(store, t.id, { back: stays.get(t.back)! }));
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
  const txn = storedTxns(store).find((t) => t.id === id);
  if (!txn) return { ok: false, why: "unknown" };
  if (txn.importId !== undefined || !removal(store, [txn], []).ok) return { ok: false, why: "invalid" };
  return { ok: true, removed: txn };
}

/**
 * Puts everything of `others` under `keep`: their lines, their imports, the goals in them and the rules that name them;
 * then redirects the others. Only accounts `sameAccounts` groups with `keep`. All of it or none of it. The lines keep
 * their ids, so a move between two accounts stays paired; a statement that was imported into two of them now shows as
 * copies, which `twice` finds and `removeTwice` takes out.
 */
export function mergeAccounts(store: Store, keep: string, others: readonly string[]): Whole {
  const group = sameAccounts(store).find((accounts) => accounts.some((a) => a.id === keep));
  if (!group || !others.length || new Set(others).size !== others.length || others.includes(keep) || others.some((id) => !group.some((a) => a.id === id))) return { ok: false, why: "invalid" };
  return moveInto(store, keep, others);
}

/**
 * Everything of `others` put under `keep`, then the others redirected, all of it or none of it (`mergeAccounts`,
 * `joinAccounts`): their lines, imports, goals and rules, a CSV layout `keep` has none of, and the last four digits
 * they went by, which `keep` goes by too from then on (`also`): their next statements come to it (whose.ts).
 */
function moveInto(store: Store, keep: string, others: readonly string[]): Whole {
  const gone = new Set(others);
  const steps: Step[] = [];
  for (const t of everyTxn(store)) if (gone.has(t.account)) steps.push(changeStep(store, t.id, { account: keep }));
  for (const r of imports(store)) if (gone.has(r.account)) steps.push(changeStep(store, r.id, { account: keep }));
  for (const kind of ["goal", "rule"]) for (const v of store.list(kind)) if (typeof v.account === "string" && gone.has(v.account)) steps.push(changeStep(store, v.id, { account: keep }));
  // (the layout a CSV was read with stays known, when only one of the others had it; every other one, in `layouts`)
  const layout = store.get(keep)?.layout === undefined ? others.map((id) => store.get(id)?.layout).find((kept) => kept !== undefined) : undefined;
  if (layout !== undefined) steps.push(changeStep(store, keep, { layout }));
  // (the others in the order of their ids, as the reconciling pass takes them: the same list on every device)
  const layouts = layoutsOf(layout ?? store.get(keep)?.layout, [store.get(keep), ...[...others].sort().map((id) => store.get(id))]);
  if (JSON.stringify(layouts ?? []) !== JSON.stringify(store.get(keep)?.layouts ?? [])) steps.push(changeStep(store, keep, { layouts }));
  const kept = store.get(keep);
  const had = new Set(numbers(kept).filter((n) => n !== kept?.last4));
  const also = new Set(had);
  for (const id of others) for (const n of numbers(store.get(id))) if (n !== kept?.last4) also.add(n);
  if (also.size > had.size) steps.push(changeStep(store, keep, { also: [...also].sort() }));
  // (and what the phone's notices call them: heard.ts)
  const called = [keep, ...others].flatMap((id) => { const heard = store.get(id)?.heard; return Array.isArray(heard) ? heard.filter((key): key is string => typeof key === "string") : []; }), calls = [...new Set(called)].sort();
  if (others.some((id) => store.get(id)?.heard !== undefined)) steps.push(changeStep(store, keep, { heard: calls }));
  for (const id of others) steps.push(changeStep(store, id, { mergedInto: keep }));
  return whole(steps);
}

/** The longest name an account can have (`renameAccount`). */
export const ACCOUNT_NAME_MAX = 60;

/**
 * Gives an account the name the person typed: tidied, 1 to 60 characters, and not another account's, open or closed,
 * compared as `whose` compares the names it makes, so that no two cards read alike.
 */
export function renameAccount(store: Store, id: string, typed: string): Whole | { ok: false; why: "taken" | "unknown" } {
  const all = accounts(store);
  const account = all.find((a) => a.id === id);
  if (!account) return { ok: false, why: "unknown" };
  const name = tidy(typed, ACCOUNT_NAME_MAX + 1);
  if (name === "" || name.length > ACCOUNT_NAME_MAX) return { ok: false, why: "invalid" };
  if (all.some((a) => a.id !== id && plain(a.name) === plain(name))) return { ok: false, why: "taken" };
  return name === account.name ? { ok: true } : whole([changeStep(store, id, { name })]);
}

/** The accounts `id` can be put into (`joinAccounts`): the other open ones of its kind and currency, by name. */
export function joinable(store: Store, id: string): Account[] {
  const all = accounts(store);
  const account = all.find((a) => a.id === id);
  if (!account || account.closed) return [];
  const bank = (a: Account) => typeof a.institution === "string" ? plain(a.institution) : "";
  return all.filter((a) => (!bank(account) || !bank(a) || bank(a) === bank(account)) && a.id !== id && !a.closed && a.kind === account.kind && a.wallet === account.wallet && a.currency === account.currency).sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
}

/**
 * Puts one account into another the person chose: the same card under a new number (whose numbers `mergeAccounts`
 * can't tell for one), or two accounts that are one. Only into one `joinable` gives: open, of one kind and one currency,
 * since a card's lines are never a chequing account's and amounts are never added across currencies.
 */
export function joinAccounts(store: Store, keep: string, other: string): Whole | { ok: false; why: "unknown" } {
  const all = accounts(store);
  if (!all.some((a) => a.id === keep) || !all.some((a) => a.id === other)) return { ok: false, why: "unknown" };
  if (!joinable(store, other).some((a) => a.id === keep)) return { ok: false, why: "invalid" };
  return moveInto(store, keep, [other]);
}

/** Copies across imports, preserving repeated purchases within the keeper's import. */
export const twice = (store: Store, account?: string): Twice[] => onceFor(store, `twice ${account ?? ""}`, () => findTwice(store, account));
type Twice = { txn: Txn; account: Account; keeps: string };

function findTwice(store: Store, account?: string): Twice[] {
  const held = new Map(accounts(store).map((a) => [a.id, a]));
  const history = new Map(imports(store).map((r) => [r.id, r]));
  const sets = new Map<string, Map<string, Txn[]>>();
  for (const t of storedTxns(store, account)) {
    if (!t.importId || !held.has(t.account)) continue;
    const key = JSON.stringify([t.account, t.posted, t.amount, t.description, t.memo ?? "", t.ref ?? ""]);
    if (!sets.has(key)) sets.set(key, new Map());
    const group = sets.get(key)!;
    if (!group.has(t.importId)) group.set(t.importId, []);
    group.get(t.importId)!.push(t);
  }
  const out: Twice[] = [];
  const time = (id: string): number => { const at = Date.parse(history.get(id)?.at ?? ""); return Number.isFinite(at) ? at : Infinity; };
  for (const group of sets.values()) {
    const ordered = [...group].sort(([a, aa], [b, bb]) => bb.length - aa.length || time(a) - time(b) || (a < b ? -1 : a > b ? 1 : 0));
    const keeps = ordered[0]![1].map((t) => t.id).sort()[0]!;
    for (const [, lines] of ordered.slice(1)) for (const txn of lines) out.push({ txn, account: held.get(txn.account)!, keeps });
  }
  return out.sort((a, b) => newestFirst(a.txn, b.txn));
}

export function removeTwice(store: Store, ids: readonly string[]): { ok: true; removed: Txn[]; records: ImportRecord[] } | { ok: false; why: "invalid" | "full" } {
  const found = twice(store), copies = new Map(found.map((r) => [r.txn.id, r.txn]));
  if (new Set(ids).size !== ids.length || ids.some((id) => !copies.has(id))) return { ok: false, why: "invalid" };
  const removed = ids.map((id) => copies.get(id)!);
  const importIds = new Set(removed.map((t) => t.importId!));
  const records = imports(store).filter((r) => importIds.has(r.id));
  const result = removal(store, removed, records, false, new Map(found.map((r) => [r.txn.id, r.keeps])));
  return result.ok ? { ok: true, removed, records } : result;
}

/** Province, territory and state codes: the tail one export adds after a merchant's city and another leaves out (C61). */
const REGIONS = new Set("AB BC MB NB NL NS NT NU ON PE QC SK YT AL AK AZ AR CA CO CT DC DE FL GA HI IA ID IL IN KS KY LA MA MD ME MI MN MO MS MT NC ND NE NH NJ NM NV NY OH OK OR PA RI SC SD TN TX UT VA VT WA WI WV WY".split(" "));

/**
 * Is `long` the words of `short` and then a city with its province or state: 1 to 4 more words, the code a word of its
 * own ("VANCOUVER BC") or glued to a city word of 6 letters or more ("TORONTOON")? Both are folded (`fold`).
 */
function cityTail(short: string, long: string): boolean {
  if (!short || !long.startsWith(`${short} `)) return false;
  const words = long.slice(short.length + 1).split(" ");
  const last = words[words.length - 1]!;
  const code = last.slice(-2);
  if (words.length > 4 || !/^[A-Z]{2}$/.test(code) || !REGIONS.has(code)) return false;
  return last.length === 2 || last.length >= 6;
}

/** Do two lines name the same charge (C61): the same folded wording, one the other plus a city, or the same known merchant? */
function sameCharge(a: Txn, b: Txn, book: ReturnType<typeof bookOf>): boolean {
  const x = fold(whoOf(a)), y = fold(whoOf(b));
  if (x === y || cityTail(x, y) || cityTail(y, x)) return true;
  const merchant = classify(a, book).merchant;
  return merchant !== undefined && merchant === classify(b, book).merchant;
}

/**
 * Near copies (C61): the same charge in two imports, worded differently because one export adds the merchant's city and
 * province or state. Same account, day and amount; different imports (two lines of one import are two charges);
 * matched one for one; not already a `twice` copy; not a pair the person said is two charges. That answer is kept in
 * `notWith`, which for moves means "not this line's other half": a copy is in the same account with the same sign, so
 * the two uses never meet. The line that stays is the one the person touched (category, note, split, move, or what a
 * friend paid back), else the one from the earlier import.
 */
export const nearTwice = (store: Store, account?: string): NearTwice[] => onceFor(store, `near ${account ?? ""}`, () => findNearTwice(store, account));
type NearTwice = { txn: Txn; account: Account; keeps: Txn };

function findNearTwice(store: Store, account?: string): NearTwice[] {
  const held = new Map(accounts(store).map((a) => [a.id, a]));
  const history = new Map(imports(store).map((r) => [r.id, r]));
  const exact = new Set(twice(store, account).map((r) => r.txn.id));
  const book = bookOf(store);
  const groups = new Map<string, Txn[]>();
  for (const t of storedTxns(store, account)) {
    if (!t.importId || !held.has(t.account) || exact.has(t.id)) continue;
    const key = `${t.account}|${t.posted}|${t.amount}`;
    const list = groups.get(key);
    if (list) list.push(t);
    else groups.set(key, [t]);
  }
  const time = (t: Txn): number => { const at = Date.parse(history.get(t.importId!)?.at ?? ""); return Number.isFinite(at) ? at : Infinity; };
  const paidFor = new Set(storedTxns(store).map((t) => t.back));
  const touched = (t: Txn): number => (t.category !== undefined || t.note !== undefined || t.splits !== undefined || t.pair !== undefined || t.tax !== undefined || t.trip !== undefined || t.back !== undefined || t.owed !== undefined || paidFor.has(t.id) ? 1 : 0);
  // (two payments of an app's bill that say different minutes are two; ones that say the same are one, however each was read)
  const apart = (a: Txn, b: Txn): boolean => twoMinutes(a, b) || (a.notWith ?? []).includes(b.id) || (b.notWith ?? []).includes(a.id);
  const same = (a: Txn, b: Txn): boolean => (!!a.ref?.startsWith("@") && a.ref === b.ref) || sameCharge(a, b, book);
  const out: NearTwice[] = [];
  for (const lines of groups.values()) {
    if (lines.length < 2 || new Set(lines.map((t) => t.importId)).size < 2) continue;
    const order = [...lines].sort((a, b) => touched(b) - touched(a) || time(a) - time(b) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
    const used = new Set<string>();
    for (const keeps of order) {
      if (used.has(keeps.id)) continue;
      const copy = order.find((t) => !used.has(t.id) && t.id !== keeps.id && t.importId !== keeps.importId && !apart(t, keeps) && same(keeps, t));
      if (!copy) continue;
      used.add(keeps.id);
      used.add(copy.id);
      out.push({ txn: copy, account: held.get(copy.account)!, keeps });
    }
  }
  return out.sort((a, b) => newestFirst(a.txn, b.txn));
}

/** Remove near copies (C61) the way `removeTwice` removes copies: their imports count them as duplicates, and undo puts them back. */
export function removeNearTwice(store: Store, ids: readonly string[]): { ok: true; removed: Txn[]; records: ImportRecord[] } | { ok: false; why: "invalid" | "full" } {
  const found = nearTwice(store), copies = new Map(found.map((r) => [r.txn.id, r.txn]));
  if (!ids.length || new Set(ids).size !== ids.length || ids.some((id) => !copies.has(id))) return { ok: false, why: "invalid" };
  const removed = ids.map((id) => copies.get(id)!);
  const importIds = new Set(removed.map((t) => t.importId!));
  const records = imports(store).filter((r) => importIds.has(r.id));
  const result = removal(store, removed, records, false, new Map(found.map((r) => [r.txn.id, r.keeps.id])));
  return result.ok ? { ok: true, removed, records } : result;
}

/** "Not a copy" (C61): each line names the other in `notWith`, so the pair is never offered again, on any device. */
export function notACopy(store: Store, copy: string, keeps: string): Whole {
  if (!nearTwice(store).some((r) => r.txn.id === copy && r.keeps.id === keeps)) return { ok: false, why: "invalid" };
  return whole([changeStep(store, copy, { notWith: notWith(store.get(copy), keeps, true) }), changeStep(store, keeps, { notWith: notWith(store.get(keeps), copy, true) })]);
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

/**
 * Takes away every line of one import and its record, whole or not at all. What the phone had written down of them as it
 * was paid stands again as it did (`heard`: the lines made for it), as no statement tells of it any more.
 */
export function removeImport(store: Store, importId: string): { ok: true; removed: Txn[]; record: ImportRecord; heard: string[] } | { ok: false; why: "unknown" | "invalid" | "full" } {
  const record = imports(store).find((r) => r.id === importId);
  if (!record) return { ok: false, why: "unknown" };
  const removed = everyTxn(store).filter((t) => t.importId === importId);
  const result = removal(store, removed, [record], true);
  if (!result.ok) return result;
  const heard = removed.flatMap((t) => { const again = asHeard(t, newId()); return again && store.add("txn", groupOf(t.account), valueOf(again)).ok ? [again.id] : []; });
  return { ok: true, removed, record, heard };
}

/** Puts an import back as it was, without stealing a partner that has been paired since; `heard`: what stood in for it meanwhile goes. */
export function putImportBack(store: Store, removed: readonly Txn[], record: ImportRecord, heard: readonly string[] = []): Changed {
  if (store.get(record.id) || !entryOf("import", 0, valueOf(record)) || removed.some((t) => t.importId !== record.id)) return { ok: false, why: "invalid" };
  const ids = new Set(removed.map((t) => t.id));
  const restore = removed.map((t) => {
    const partner = t.pair === undefined ? undefined : store.get(t.pair);
    const line = t.pair !== undefined && !ids.has(t.pair) && (!partner || partner.pair !== undefined && partner.pair !== t.id) ? { ...t, pair: undefined } : t;
    clearedPairs.set(line, clearedPairs.get(t) ?? []);
    return line;
  });
  const stood = heard.flatMap((id) => { const line = store.get(id); return line && store.kind(id) === "txn" ? [line] : []; });
  return whole([
    ...stood.map((line): Step => ({ run: () => store.remove(line.id), undo: () => { store.add("txn", groupOf(String(line.account)), line); } })),
    { run: () => store.add("import", BOOK, valueOf(record)), undo: () => { store.remove(record.id); } },
    // putBack rolls its own partial work back before this outer operation removes the import again.
    { run: () => putBack(store, restore, []), undo: () => {} },
  ]);
}
