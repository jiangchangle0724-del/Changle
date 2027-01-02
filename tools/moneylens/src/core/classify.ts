/**
 * Classification (CLS-1 to CLS-3, ISO-5). Every step here is a plain rule, so the same
 * transaction always gets the same answer and the answer says where it came from. In order:
 *
 *   1. the category the user chose for that one transaction;
 *   2. a move between the user's own accounts (ACC-4);
 *   3. the user's rules, first match in the user's order;
 *   4. the user's merchant aliases, the longest matching phrase;
 *   5. a payment to a credit card, told by the line's own words: on the card, money in that the
 *      card thanks for ("PAYMENT - THANK YOU"); on another account, where the vault holds a card,
 *      money out that names a card and paying it. Not income and not spending (ACC-4); and one that
 *      only puts money into a payment app whose own bill has what it paid for (app/funds.ts); and a move
 *      to or from an account of the user's own that the line names by its kind or number and no more
 *      ("TRANSFER TO SAVINGS"), though that account may not be here;
 *   6. what the statement itself says the payment is for: the code of an automatic payment, or its
 *      description ("PAY/PAY", "Insurance": aft.ts), and money in that says it is pay;
 *   7. the site's own merchant dictionary (curated by the operator from public information),
 *      the longest matching phrase;
 *   8. what kind of merchant the bank says it is, on the cards that say ("Fast Food Restaurants": trade.ts);
 *   9. words in its name that leave no doubt what kind of place it is, in Chinese (han.ts) or in
 *      English ("NUTHATCH SUSHI", "NUTHATCH PARKADE": `placeOf`);
 *  10. a category an AI suggested for it, if the user turned that on.
 *
 * A line nothing files can still be guessed at from a word that usually says what kind of place it
 * is ("BAKERY", "SCHOOL": `guessFor`). A guess files nothing: it is offered to the person, who
 * takes it with one press or chooses otherwise.
 *
 * Automatic categories are worked out each time and never stored, so adding, changing or removing
 * a rule changes every past transaction it applies to and undoing it puts them back (CLS-2). Only
 * the user's own choices and AI suggestions are stored on a transaction. Rules, aliases and
 * suggestions belong to one user and are never shared (ISO-5).
 */
import { purposeOf } from "./aft";
import { betweenOwn, howName, isKind, isMove, paysACard, said } from "./how";
import type { Source, Wallet } from "./model";
import { hanOf } from "./han";
import type { Places } from "./places";
import { fold, swap } from "./text";
import { tradeOf } from "./trade";

export type CategoryKind = "expense" | "income" | "transfer";

/** A category. The built-in ones have both names; one the user made has the name they typed in both. */
export type Category = { id: string; kind: CategoryKind; zh: string; en: string; custom?: boolean; hidden?: boolean };

/** Paired moves between the user's own accounts land in these two. */
export const TRANSFER = "transfer";
export const CARD_PAYMENT = "card-payment";
/**
 * A payment to a card whose own lines are not here (`unseen`; Steve, 1 January 2027: some people only import the account
 * at their bank). What was bought with the card cannot be seen, so the payment is what was spent, and counts as that. It
 * goes by the payment's name and is never offered beside it: which of the two it is, is found out (app/cardpaid.ts).
 */
export const CARD_BILL = "card-bill";

/** The categories a new vault starts with. Their ids never change; the user can hide them and add their own. */
export const CATEGORIES: readonly Category[] = [
  { id: "housing", kind: "expense", zh: "住房", en: "Housing" },
  { id: "utilities", kind: "expense", zh: "水电网", en: "Utilities" },
  { id: "groceries", kind: "expense", zh: "买菜", en: "Groceries" },
  { id: "dining", kind: "expense", zh: "外食", en: "Eating out" },
  { id: "transport", kind: "expense", zh: "交通", en: "Transport" },
  { id: "shopping", kind: "expense", zh: "购物", en: "Shopping" },
  { id: "health", kind: "expense", zh: "医疗健康", en: "Health" },
  { id: "entertainment", kind: "expense", zh: "娱乐", en: "Entertainment" },
  { id: "subscriptions", kind: "expense", zh: "订阅", en: "Subscriptions" },
  { id: "travel", kind: "expense", zh: "旅行", en: "Travel" },
  { id: "education", kind: "expense", zh: "教育", en: "Education" },
  { id: "family", kind: "expense", zh: "家人", en: "Family" },
  { id: "gifts", kind: "expense", zh: "礼物和捐款", en: "Gifts and donations" },
  { id: "insurance", kind: "expense", zh: "保险", en: "Insurance" },
  { id: "fees", kind: "expense", zh: "手续费和利息", en: "Fees and interest" },
  { id: "taxes", kind: "expense", zh: "税", en: "Taxes" },
  { id: CARD_BILL, kind: "expense", zh: "还信用卡", en: "Credit card payment", hidden: true },
  { id: "other", kind: "expense", zh: "其他支出", en: "Other spending" },
  { id: "pay", kind: "income", zh: "工资", en: "Pay" },
  { id: "benefits", kind: "income", zh: "政府补助", en: "Government benefits" },
  { id: "interest", kind: "income", zh: "利息", en: "Interest earned" },
  { id: "other-income", kind: "income", zh: "其他收入", en: "Other income" },
  { id: TRANSFER, kind: "transfer", zh: "自己账户之间", en: "Between my accounts" },
  { id: CARD_PAYMENT, kind: "transfer", zh: "还信用卡", en: "Credit card payment" },
  { id: "investing", kind: "transfer", zh: "转去投资", en: "To investments" },
];

/**
 * A rule the user made. Every condition given must hold. `text` is a phrase looked for in the
 * transaction's wording, whole words only ("TIM" doesn't match "TIMS"). `min` and `max` bound the
 * amount's size, in smallest units, whichever way the money went.
 */
/** `made`: when the person made it (ISO 8601); the newest comes first (src/app/ledger.ts, `bookOf`). */
export type Rule = { id: string; category: string; text?: string; account?: string; direction?: "in" | "out"; min?: number; max?: number; off?: boolean; made?: string };

/** A merchant the user named: a phrase in the wording, the name to show for it, and the category it usually is. */
export type Alias = { id: string; phrase: string; name: string; category?: string; made?: string };

/**
 * The order aliases are tried in, the same on every device: the newest first (an alias without a time, or with one
 * that is not a time, last), then by id. `classify` takes the longest phrase found; of two as long, the first in this
 * order, so the name the person gave last wins.
 */
export function aliasOrder(aliases: readonly Alias[]): Alias[] {
  const at = (a: Alias): number => { const t = typeof a.made === "string" ? Date.parse(a.made) : NaN; return Number.isNaN(t) ? -Infinity : t; };
  return [...aliases].sort((a, b) => at(b) - at(a) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}

/**
 * One line of the site's dictionary. `whole`: the name is a word or a person's name too ("TARGET", "JOEY"), and is the
 * merchant's only where a line names nothing else (`entryFor`). A category that is not one ("-") is a merchant whose
 * name is known, and that people file each their own way (a liquor store, the post office).
 */
export type DictionaryEntry = { phrase: string; name: string; category: string; whole?: true };

/**
 * A word that says what kind of place a line is, and the category it then usually is; `flow`: only for money that way;
 * `name`: a person's name too, so it says nothing of money sent to someone. Stored as compared (folded).
 */
export type Hint = { phrase: string; category: string; flow?: "in" | "out"; name?: true };

/** What classification reads, besides the transaction: all of it the one user's own, except the dictionary. */
export type Book = {
  categories: readonly Category[];
  rules: readonly Rule[];
  aliases: readonly Alias[];
  dictionary?: readonly DictionaryEntry[];
  /** Words that leave no doubt what kind of place a line is (`placeOf`); with no category, that nothing beside them is sure. */
  words?: readonly Hint[];
  /** Words to guess by, for a line nothing files (`guessFor`). */
  hints?: readonly Hint[];
  /** The shops in the cities' own lists (places.ts), for a name that nothing else knows. They come later than the rest (src/app/local.ts). */
  places?: Places;
  /** The ids of the user's credit card accounts: what tells a payment to a card (step 5). Left out, none is told. */
  cards?: ReadonlySet<string>;
  /** The first day that the lines of a card still in use tell of: of the one these words (`haystack`) have the number of, or of any; null with none. Left out, every payment to a card is taken to be told of on it too. */
  cardsFrom?: (hay: string) => string | null;
  /** Is there an account for cash? Then money taken out of a machine goes there, and is spent when it is paid with. */
  cash?: boolean;
  /** Which payment app a line only puts money into, if its bill has the payment: by the line's id (app/funds.ts). */
  funds?: (id: string) => Wallet | undefined;
  /** Resolve the other leg by transaction id for a kept move. */
  reciprocal?: (id: string, partner: string) => boolean;
  pairedAccount?: (id: string) => string | undefined;
  /** Of a line that was paid for others too, by its id: what it is filed under, and its merchant. Nothing where it is none any more. */
  paidFor?: (id: string) => { category: string | null; merchant: string } | undefined;
  /** Has the user turned AI suggestions on? Off, a stored suggestion is not used. */
  ai?: boolean;
};

export type Classifiable = {
  id?: string;
  account: string;
  amount: number;
  description: string;
  memo?: string;
  category?: string;
  /** What kind of merchant the bank says it is (trade.ts). */
  trade?: string;
  /** Is its account a credit card? Said for a line of an account not kept yet (a preview); otherwise `book.cards` says. */
  card?: boolean;
  posted?: string;
  suggested?: { category: string; confidence: number };
  pair?: string;
  /** For a paired move: is one side a credit card? */
  pairKind?: "transfer" | "card-payment";
  /** The line it pays back a part of. */
  back?: string;
};

export type Classified = {
  /** The category, or null when nothing matched. */
  category: string | null;
  source: Source;
  /** What decided it: the rule's or alias's id, or the dictionary's phrase. */
  by?: string;
  /** The merchant's name, when an alias or the dictionary knows it. */
  merchant?: string;
  /** Of what somebody paid back: whose the line is that it was for. Sums by merchant count it there; the line itself keeps the sender's name. */
  of?: string;
  /** An AI suggestion's own estimate, 0 to 1 (CLS-2). */
  confidence?: number;
};

const hays = new WeakMap<object, { description: string; memo: string | undefined; hay: string }>();
/**
 * The wording a phrase is looked for in: " WORD WORD " with a space at both ends, so a phrase matches whole words. Kept
 * beside the line it is of: a screen goes over the same lines several times.
 */
export const haystack = (t: { description: string; memo?: string }): string => {
  const kept = hays.get(t);
  if (kept && kept.description === t.description && kept.memo === t.memo) return kept.hay;
  const hay = ` ${fold(`${t.description} ${t.memo ?? ""}`)} `;
  hays.set(t, { description: t.description, memo: t.memo, hay });
  return hay;
};

/** A phrase as it is stored and compared. Empty when there is nothing in it to match. */
export const phraseOf = (text: string): string => fold(text);

const whos = new WeakMap<object, { description: string; memo: string | undefined; who: string }>();
/**
 * The part of a line's wording that names who was paid or who paid. Where its description says only how the money moved
 * ("Point of sale purchase"), or names a kind of payment ("Insurance"), that is the wording under it, when there is
 * some that says more than a place. A line that names nobody is called by its description.
 */
export function whoOf(t: { description: string; memo?: string }): string {
  const kept = whos.get(t);
  if (kept && kept.description === t.description && kept.memo === t.memo) return kept.who;
  const first = said(t.description);
  let who = first.who || t.description;
  if (t.memo && !first.itself && (first.who === "" || isKind(t.description))) {
    const under = said(t.memo);
    if (under.who !== "" && /\p{L}/u.test(under.who) && !onlyPlace(fold(under.who).split(" "))) who = under.who;
  }
  whos.set(t, { description: t.description, memo: t.memo, who });
  return who;
}

const kinds = new WeakMap<DictionaryEntry, boolean>();
/** Is an entry's phrase made of the words for how money moves and what for, and no name ("PAYROLL", "MORTGAGE PAYMENT")? */
function isKindOfLine(entry: DictionaryEntry): boolean {
  let found = kinds.get(entry);
  if (found === undefined) kinds.set(entry, found = said(entry.phrase).who === "" || isKind(entry.phrase));
  return found;
}
/** Is there anything in a line's wording besides those, and more than a place? */
const namesSomeone = (t: { description: string; memo?: string }): boolean => {
  const who = whoOf(t), left = said(who).who;
  return /\p{L}/u.test(left) && !isKind(who) && !onlyPlace(fold(left).split(" "));
};

const has = (hay: string, phrase: string): boolean => phrase !== "" && hay.includes(` ${phrase} `);

/**
 * What is worked out once and kept beside the thing it is worked out from, for as long as that thing lives: a phrase
 * as it is compared, a list of phrases ready to be looked for, the ids of the categories there are. A vault's years of
 * lines are filed again on every screen, against a dictionary of a thousand phrases: folding each of them again for
 * each line was nearly all of the time a screen took to open.
 */
const folded = new WeakMap<Rule, { text: string; phrase: string }>();
const ruleText = (rule: Rule): string => {
  if (rule.text === undefined) return "";
  const kept = folded.get(rule);
  if (kept?.text === rule.text) return kept.phrase;
  const phrase = phraseOf(rule.text);
  folded.set(rule, { text: rule.text, phrase });
  return phrase;
};
const ids = new WeakMap<readonly Category[], ReadonlySet<string>>();
const idsOf = (categories: readonly Category[]): ReadonlySet<string> => {
  let known = ids.get(categories);
  if (!known) ids.set(categories, known = new Set(categories.map((c) => c.id)));
  return known;
};

type Phrase<T> = { entry: T; phrase: string; /** its place in the list */ at: number };
/** The phrases of a list by their first word, the longest first and, of two as long, the earlier in the list. */
const finders = new WeakMap<readonly { phrase: string }[], Map<string, Phrase<{ phrase: string }>[]>>();
function finderOf<T extends { phrase: string }>(entries: readonly T[]): Map<string, Phrase<T>[]> {
  const kept = finders.get(entries);
  if (kept) return kept as Map<string, Phrase<T>[]>;
  const finder = new Map<string, Phrase<T>[]>();
  entries.forEach((entry, at) => {
    const phrase = phraseOf(entry.phrase);
    if (!phrase) return;
    const first = phrase.split(" ", 1)[0]!, same = finder.get(first);
    if (same) same.push({ entry, phrase, at });
    else finder.set(first, [{ entry, phrase, at }]);
  });
  for (const same of finder.values()) same.sort((a, b) => b.phrase.length - a.phrase.length || a.at - b.at);
  finders.set(entries, finder);
  return finder;
}

export function ruleMatches(rule: Rule, t: Classifiable, hay = haystack(t)): boolean {
  if (rule.off) return false;
  const text = ruleText(rule);
  // a rule with no condition at all would sweep up everything: it matches nothing
  if (!text && rule.account === undefined && rule.direction === undefined && rule.min === undefined && rule.max === undefined) return false;
  if (rule.text !== undefined && !has(hay, text)) return false;
  if (rule.account !== undefined && rule.account !== t.account) return false;
  if (rule.direction === "in" && !(t.amount > 0)) return false;
  if (rule.direction === "out" && !(t.amount < 0)) return false;
  const size = Math.abs(t.amount);
  if (rule.min !== undefined && size < rule.min) return false;
  if (rule.max !== undefined && size > rule.max) return false;
  return true;
}

/**
 * The entry with the longest phrase found in the wording; the earlier one when two are as long. The wording is words
 * with one space between them, and so is a phrase: a phrase is in it where the wording has its first word and goes on
 * with the rest. So only the phrases that begin with one of the wording's own words are looked at. `fits`: which
 * entries may be taken at all.
 */
function longest<T extends { phrase: string }>(entries: readonly T[], hay: string, fits?: (entry: T) => boolean): T | undefined {
  const finder = finderOf(entries);
  let best: Phrase<T> | undefined;
  for (let from = 1; from < hay.length;) {
    const end = hay.indexOf(" ", from);
    if (end < 0) break;
    for (const p of finder.get(hay.slice(from, end)) ?? []) {
      if (best && (p.phrase.length < best.phrase.length || (p.phrase.length === best.phrase.length && p.at >= best.at))) break;
      if (!hay.startsWith(p.phrase, from) || hay[from + p.phrase.length] !== " " || (fits && !fits(p.entry))) continue;
      best = p;
      break;
    }
    from = end + 1;
  }
  return best?.entry;
}

/** The person's alias that names this line: the longest phrase found in its wording (as classify takes it). */
export function aliasFor(t: { description: string; memo?: string }, aliases: readonly Alias[]): Alias | undefined {
  return longest(aliases, haystack(t));
}

/** `aliasFor` for many lines. */
export const aliasFinder = (aliases: readonly Alias[]) => (t: { description: string; memo?: string }): Alias | undefined => aliasFor(t, aliases);

const anywhere = (entry: DictionaryEntry): boolean => !entry.whole;
/** A name with its lot's or its shop's number run into it: "IMPARK00012345U". */
const RUN_IN = / (\p{L}{4,})(\d{4,}[\p{L}\p{N}]*)(?= )/gu;
const entries = new WeakMap<object, { hay: string; dictionary: readonly DictionaryEntry[]; entry: DictionaryEntry | undefined }>();
/** The dictionary's entry that names this line, as classify takes it, whatever the person calls the merchant. */
export function entryFor(t: { description: string; memo?: string }, dictionary: readonly DictionaryEntry[]): DictionaryEntry | undefined {
  const hay = haystack(t), kept = entries.get(t);
  if (kept && kept.hay === hay && kept.dictionary === dictionary) return kept.entry;
  let entry = longest(dictionary, hay, anywhere);
  if (!entry) {
    const parted = hay.replace(RUN_IN, " $1 $2");
    entry = (parted === hay ? undefined : longest(dictionary, parted, anywhere)) ?? wholeFor(t, dictionary);
  }
  entries.set(t, { hay, dictionary, entry });
  return entry;
}

/**
 * The entry whose name is all that a line names: "TARGET 1234 BELLINGHAM WA", "SQ *JOEY BURRARD". Not where money was
 * sent to someone, who has only a name.
 */
function wholeFor(t: { description: string; memo?: string }, dictionary: readonly DictionaryEntry[]): DictionaryEntry | undefined {
  if (isMove(said(t.description).how)) return undefined;
  const words = namedIn(whoOf(t)), hay = ` ${words.join(" ")} `;
  const found = words.length ? finderOf(dictionary).get(words[0]!)?.find((p) => p.entry.whole && hay.startsWith(` ${p.phrase} `) && onlyWhere(words.slice(p.phrase.split(" ").length))) : undefined;
  return found?.entry;
}

/** A card's own line for a payment it received: "PAYMENT - THANK YOU", "PAIEMENT - MERCI", "PAYMENT RECEIVED", "AUTOPAY", "还款". */
const CARD_PAID = / (?:PAYMENT|PAYMENTS|PAIEMENT|PAIEMENTS|PYMT|PMT|PAYT|AUTOPAY|THANK YOU|MERCI) |还款|還款|还卡|還卡/;
/** Cash taken out of a machine or over a counter, as the bank says it. */
const CASH_OUT = / (?:ATM|ABM|CASH|GUICHET|BANKING MACHINE) (?:[A-Z0-9]+ ){0,3}(?:WITHDRAWAL|WITHDRAWALS|WDL|WD|W D|RETRAIT) | (?:WITHDRAWAL|RETRAIT) (?:[A-Z0-9]+ ){0,2}(?:ATM|ABM|CASH|GUICHET) |取现|取款/;
/** The words that say this is money taken out in cash. Only where cash is kept track of: elsewhere it is all there is to see of what was paid with it. */
const takesCash = (t: Classifiable, hay: string, book: Book): string | undefined => (book.cash && t.amount < 0 ? CASH_OUT.exec(hay)?.[0].trim() : undefined);

/** Is the line's account a credit card? */
const onCard = (t: Classifiable, book: Book): boolean => t.card ?? book.cards?.has(t.account) ?? false;
/**
 * Is this line a payment to a credit card, by its own words (step 5)? On a card, it is the card's own line for money it
 * received. Otherwise it is of the account that left.
 */
function paysCard(t: Classifiable, hay: string, book: Book): boolean {
  // (money moved into it from an account of the person's own pays it too, whatever it is called)
  if (onCard(t, book)) return t.amount > 0 && (CARD_PAID.test(hay) || betweenOwn(hay));
  return t.amount < 0 && ((book.cards?.size ?? 0) > 0 || !!book.cardsFrom) && paysACard(hay);
}
/** Does it pay a card, whether what the card bought is here or not? */
export const isCardPaid = (category: string | null | undefined): boolean => category === CARD_PAYMENT || category === CARD_BILL;
/**
 * A payment to a card, by what is here of cards: with no card's lines for that day the payment is the only trace of what
 * was bought, and is spending; otherwise those lines are, and it is money moved.
 */
function paidAs(category: string, t: Classifiable, hay: string, book: Book): string {
  if (category !== CARD_PAYMENT || t.amount >= 0 || !book.cardsFrom || onCard(t, book)) return category;
  const from = book.cardsFrom(hay);
  return from === null || (t.posted !== undefined && t.posted < from) ? CARD_BILL : category;
}

/** "PAY" is the bank's own word where it ends a line of money in, or what says how that came; not where it is a wallet's name. */
const PAYS = { test: (words: string): boolean => /(?:^| )PAY$/.test(words) && !/(?:^| )(?:APPLE|GOOGLE|SAMSUNG|SHOP|AMAZON|WECHAT|LINE|META|BILL) PAY$/.test(words) };
/** Is this money in that says it is pay? Whoever it names: a shop pays its own staff, and that is no refund of the shop's. */
function paid(t: Classifiable, hay: string, book: Book): { category: string; by: string } | null {
  if (t.amount <= 0) return null;
  const entry = book.dictionary && longest(book.dictionary, hay, (e) => e.category === "pay");
  if (entry) return { category: "pay", by: phraseOf(entry.phrase) };
  return PAYS.test(fold(t.description)) || PAYS.test(fold(said(t.description).how)) ? { category: "pay", by: "PAY" } : null;
}

/**
 * What the words in a line say its place is, where they leave no doubt: one of the book's `words`, or several that say
 * the same. Of two that say two things the last does, where it ends the name ("UNIVERSITY VILLAGE DENTAL", "MUSEUM
 * CAFE"; not "CAFE AT THE MUSEUM"); otherwise none. Money that comes in is what its payer is only on a card, as a
 * purchase given back: a cook's pay comes from a restaurant.
 */
function placeOf(t: Classifiable, hay: string, book: Book): { category: string; by: string } | null {
  if (!book.words || (t.amount > 0 && !onCard(t, book))) return null;
  const finder = finderOf(book.words), move = isMove(said(t.description).how);
  let found: Hint | undefined, over = 0;
  for (let from = 1; from < hay.length;) {
    const end = hay.indexOf(" ", from);
    if (end < 0) break;
    const p = finder.get(hay.slice(from, end))?.find((p) => hay.startsWith(`${p.phrase} `, from) && !(move && p.entry.name));
    if (!p) { from = end + 1; continue; }
    if (!p.entry.category) return null;
    const next = from + p.phrase.length + 1;
    if (found && found.category !== p.entry.category && (BETWEEN.test(` ${hay.slice(over, from)}`) || !onlyWhere(wordsOf(hay.slice(next))))) return null;
    found = p.entry;
    from = over = next;
  }
  return found ? { category: found.category, by: found.phrase } : null;
}
const wordsOf = (text: string): string[] => text.split(" ").filter(Boolean);
/** Between two names of places, that the second is where the first is. */
const BETWEEN = / (?:AT|IN|OF|BY|ON|INSIDE|NEAR|THE|DE|DU|AU|LE|LA|CHEZ) /;

/**
 * A part of a merchant that is another kind of place, by the word that ends the name: a grocer's "PHARMACY", a
 * hospital's "PARKADE". What a gas station has beside its pumps is not told apart from them.
 */
function partOf(entry: DictionaryEntry, hay: string, book: Book): { category: string; by: string; name: string } | null {
  if (!book.words || entry.category === "transport") return null;
  const phrase = phraseOf(entry.phrase), at = hay.indexOf(` ${phrase} `);
  if (at < 0) return null;
  const from = at + phrase.length + 2, end = hay.indexOf(" ", from);
  const p = end < 0 ? undefined : finderOf(book.words).get(hay.slice(from, end))?.find((p) => hay.startsWith(`${p.phrase} `, from));
  if (!p?.entry.category || p.entry.category === entry.category || !onlyWhere(wordsOf(hay.slice(from + p.phrase.length)))) return null;
  return { category: p.entry.category, by: p.phrase, name: `${entry.name} ${p.phrase.toLowerCase().replace(/(^| )./g, (c) => c.toUpperCase())}` };
}

export function classify(t: Classifiable, book: Book): Classified {
  const known = idsOf(book.categories);
  const hay = haystack(t);
  const alias = longest(book.aliases, hay);
  const entry = book.dictionary ? entryFor(t, book.dictionary) : undefined;
  // ("Payroll" is a kind of line and no merchant: where the wording says whose it is, it goes by that name)
  const part = entry && partOf(entry, hay, book);
  const merchant = alias?.name ?? part?.name ?? (entry && !(isKindOfLine(entry) && namesSomeone(t)) ? entry.name : undefined);
  const named = merchant ? { merchant } : {};
  const paired = t.pair !== undefined && (!book.reciprocal || (t.id !== undefined && book.reciprocal(t.id, t.pair)));
  // (said to pay a card, and found on one: the two lines say more than the word does)
  if (t.category !== undefined && known.has(t.category) && !(paired && isCardPaid(t.category))) return { category: paidAs(t.category, t, hay, book), source: "user", ...named };
  if (t.pair !== undefined && paired) {
    const other = book.pairedAccount?.(t.pair);
    const card = other === undefined ? t.pairKind === "card-payment" : book.cards?.has(t.account) || book.cards?.has(other);
    return { category: card ? CARD_PAYMENT : TRANSFER, source: "pair", by: t.pair, ...named };
  }
  // (what a friend sent for their part of a dinner comes off the dinner: it is filed where that one is)
  const forIt = t.back !== undefined && t.amount > 0 ? book.paidFor?.(t.back) : undefined;
  if (forIt) return { category: forIt.category !== null && known.has(forIt.category) ? forIt.category : null, source: "back", by: t.back!, of: forIt.merchant, ...named };
  for (const rule of book.rules) {
    if (known.has(rule.category) && ruleMatches(rule, t, hay)) return { category: paidAs(rule.category, t, hay, book), source: "rule", by: rule.id, ...named };
  }
  if (alias?.category !== undefined && known.has(alias.category)) return { category: paidAs(alias.category, t, hay, book), source: "alias", by: alias.id, ...named };
  if (known.has(CARD_PAYMENT) && paysCard(t, hay, book)) return { category: paidAs(CARD_PAYMENT, t, hay, book), source: "card", ...named };
  const app = known.has(TRANSFER) && t.id !== undefined ? book.funds?.(t.id) : undefined;
  if (app) return { category: TRANSFER, source: "funds", by: app, ...named };
  const cash = known.has(TRANSFER) ? takesCash(t, hay, book) : undefined;
  if (cash) return { category: TRANSFER, source: "kind", by: cash, ...named };
  if (known.has(TRANSFER) && betweenOwn(hay)) return { category: TRANSFER, source: "move", by: hay.trim(), ...named };
  const purpose = purposeOf(t, fold(t.description)) ?? paid(t, hay, book);
  if (purpose && known.has(purpose.category)) return { ...purpose, source: "kind", ...named };
  if (part && known.has(part.category)) return { category: part.category, source: "kind", by: part.by, ...named };
  if (entry && known.has(entry.category)) return { category: entry.category, source: merchant ? "dictionary" : "kind", by: phraseOf(entry.phrase), ...named };

  const trade = t.trade ? tradeOf(t.trade) ?? hanOf(fold(t.trade), t.amount)?.category : null;
  if (trade && known.has(trade)) return { category: trade, source: "kind", by: t.trade!, ...named };
  const han = hanOf(hay, t.amount);
  if (han && known.has(han.category)) return { category: han.category, source: "kind", by: han.by, ...named };
  const place = placeOf(t, hay, book);
  if (place && known.has(place.category)) return { ...place, source: "kind", ...named };
  // (a merchant that is known, and that people file each their own way, is not told by a list either)
  const listed = entry ? undefined : book.places?.(t, onCard(t, book));
  if (listed?.sure && known.has(listed.kind)) return { category: listed.kind, source: "list", by: listed.by, ...named };

  if (book.ai && t.suggested && known.has(t.suggested.category)) {
    const confidence = Math.min(1, Math.max(0, Number(t.suggested.confidence) || 0));
    return { category: t.suggested.category, source: "ai", confidence, ...named };
  }
  return { category: null, source: "none", ...named };
}

/**
 * A guess at the category of a line nothing files, from a word in its wording that says what kind of place it is: the
 * longest of the book's hints found (the earlier in the list of two as long), for money going the way the hint is for.
 * Null when no word says anything. It files nothing: the person takes it or not (Sort.tsx).
 */
export function guessFor(t: Classifiable, book: Book): { category: string; by: string; /** by a city's list, and no word */ listed?: true } | null {
  if (!book.hints) return null;
  const known = idsOf(book.categories);
  const hint = longest(book.hints, haystack(t), (h) => (h.flow === undefined || (h.flow === "in" ? t.amount > 0 : t.amount < 0)) && known.has(h.category));
  if (hint) return { category: hint.category, by: hint.phrase };
  const listed = book.places?.(t, onCard(t, book));
  return listed && known.has(listed.kind) ? { category: listed.kind, by: listed.by, listed: true } : null;
}

// Words at the front of a line that say how it was paid, not where.
const LEAD = new Set(["POS", "PURCHASE", "PURCHASES", "ACHAT", "DEBIT", "CREDIT", "CARD", "VISA", "MC", "MASTERCARD", "AMEX", "INTERAC", "CONTACTLESS", "IDP", "RETAIL", "PREAUTHORIZED", "PRE", "AUTHORIZED", "PAD", "MISC", "INTL", "FX", "ONLINE", "RECURRING", "SQ", "TST", "PAYPAL", "PP", "SP"]);
// Processors' and platforms' marks, dropped from the front only when a star follows them ("SQ *", "TST*",
// "GOOGLE *"): without the star, "GOOGLE STORAGE" or "CLOVER FARMS" is the merchant itself.
const MARK = new Set(["SQ", "TST", "SP", "PP", "PAYPAL", "GOOGLE", "FS", "IC", "CKO", "PY", "ZTL", "SUMUP", "CLOVER", "MOMENT", "BAMBORA", "DD", "WPY"]);
// Province and state codes that end a line after the city.
export const PROVINCE = ["BC", "AB", "SK", "MB", "ON", "QC", "NB", "NS", "PE", "NL", "YT", "NT", "NU"];
// ("BCCA": some banks run the country into the province)
const REGION = new Set([...PROVINCE, ...PROVINCE.map((p) => `${p}CA`), "WA", "OR", "CA", "NY", "CAN", "USA"]);
// (a card's slip has room for thirteen letters of where the shop is: "NEW WESTMINST", "NORTH VANCOUV")
const withCut = (names: readonly string[]): Set<string> => new Set(names.flatMap((name) => (name.length > 13 ? [name, name.slice(0, 13).trim()] : [name])));
// Cities that end a line: the larger ones of BC and Canada's largest, folded. Two-word ones go whole.
const CITY = withCut([
  "VANCOUVER", "BURNABY", "RICHMOND", "SURREY", "COQUITLAM", "PORT COQUITLAM", "NORTH VANCOUVER", "WEST VANCOUVER",
  "NEW WESTMINSTER", "DELTA", "LANGLEY", "MAPLE RIDGE", "PORT MOODY", "WHITE ROCK", "SAANICH", "VICTORIA", "KELOWNA",
  "ABBOTSFORD", "NANAIMO", "KAMLOOPS", "CHILLIWACK", "WHISTLER", "SQUAMISH", "VERNON", "PENTICTON", "PRINCE GEORGE",
  "TORONTO", "MONTREAL", "MONTRÉAL", "CALGARY", "EDMONTON", "OTTAWA", "WINNIPEG", "MISSISSAUGA", "BRAMPTON", "HAMILTON",
  "QUEBEC", "QUÉBEC", "QUEBEC CITY", "HALIFAX", "LAVAL", "LONDON", "MARKHAM", "VAUGHAN", "GATINEAU", "SASKATOON",
  "KITCHENER", "LONGUEUIL", "WINDSOR", "REGINA", "OAKVILLE", "RICHMOND HILL",
]);
/** Is this a city, its province run into it or not ("VANCOUVERBC")? */
const isCity = (text: string): boolean => CITY.has(text) || (PROVINCE.includes(text.slice(-2)) && CITY.has(text.slice(0, -2)));
/** Nothing but a place: a city, a province, a country. */
export const onlyPlace = (words: readonly string[]): boolean => {
  const city = words.filter((w) => !REGION.has(w)).join(" ");
  return city === "" || isCity(city);
};
/**
 * Where a chain's shop says it stands, beside its city: malls and parts of town, Greater Vancouver's first, and the words
 * of an address.
 */
const SPOT = withCut((
  "METROTOWN|METROPOLIS|PACIFIC CENTRE|PARK ROYAL|RICHMOND CENTRE|BRENTWOOD|OAKRIDGE|GUILDFORD|COQUITLAM CENTRE|LOUGHEED|ABERDEEN|LANSDOWNE|CENTRAL CITY|SURREY CENTRAL|TSAWWASSEN|TSAWWASSEN MILLS|" +
  "MCARTHURGLEN|WILLOWBROOK|SEVENOAKS|HIGHSTREET|MORGAN CROSSING|GRANDVIEW|ROBSON|GRANVILLE|YALETOWN|GASTOWN|KERRISDALE|KITSILANO|KITS|COMMERCIAL|DAVIE|DENMAN|BROADWAY|CAMBIE|KINGSWAY|MARPOLE|" +
  "MARINE GATEWAY|MARINE DRIVE|OLYMPIC VILLAGE|COAL HARBOUR|BURRARD|BENTALL|WATERFRONT|LONSDALE|LANGARA|UBC|WESBROOK|SFU|STATION SQUARE|CRYSTAL MALL|HIGHGATE|KENSINGTON|NORTHGATE|YVR|HASTINGS|" +
  "MAIN|FRASER|DUNBAR|POINT GREY|STEVESTON|NEWTON|FLEETWOOD|CLOVERDALE|WALNUT GROVE|HORSESHOE BAY|SWARTZ BAY|DUKE POINT|DEPARTURE BAY|YONGE|BLOOR|DUNDAS|EATON CENTRE|YORKDALE|FAIRVIEW|SCARBOROUGH|" +
  "NORTH YORK|ETOBICOKE|PACIFIC MALL|SQUARE ONE|CHINOOK|MARKET MALL|WEST EDMONTON MALL|" +
  // smaller towns, and those across the border
  "PITT MEADOWS|MISSION|LADNER|ALDERGROVE|HOPE|TOFINO|UCLUELET|PARKSVILLE|COURTENAY|CAMPBELL RIVER|DUNCAN|SIDNEY|OSOYOOS|CRANBROOK|NELSON|REVELSTOKE|FERNIE|BANFF|CANMORE|JASPER|RED DEER|LETHBRIDGE|" +
  "GUELPH|BARRIE|OSHAWA|WATERLOO|KINGSTON|ST CATHARINES|NIAGARA FALLS|MONCTON|FREDERICTON|CHARLOTTETOWN|BELLINGHAM|BLAINE|LYNDEN|FERNDALE|SEATTLE|TUKWILA|BELLEVUE|LYNNWOOD|TULALIP|PORTLAND|" +
  "ST|STREET|AVE|AVENUE|RD|ROAD|BLVD|DR|DRIVE|HWY|WAY|SQUARE|MALL|CENTRE|CENTER|CTR|PLAZA|STATION|STN|DOWNTOWN|NORTH|SOUTH|EAST|WEST|NW|SW|NE|SE|STORE|STORES|CANADA|INC|LTD|LIMITED|CORP"
).split("|"));
/** Do these words, after a name, say only where it is? Numbers, codes and single letters say nothing more; before a province or a state, one word is a town even where it is not one we know. */
export function onlyWhere(words: readonly string[]): boolean {
  const left = words.filter((w) => w.length > 1 && !/\d/.test(w));
  let end = left.length;
  while (end > 0 && REGION.has(left[end - 1]!)) end--;
  const spot = (from: number, to: number): boolean => {
    for (let i = from; i < to;) {
      const n = [3, 2, 1].find((n) => i + n <= to && ((s) => SPOT.has(s) || isCity(s))(left.slice(i, i + n).join(" ")));
      if (!n) return false;
      i += n;
    }
    return true;
  };
  return spot(0, end) || (end < left.length && spot(0, end - 1));
}
const OF = new Set(["OF", "DE", "DU", "D"]);
const MONTH = "JAN|FEB|MAR|APR|MAY|JUN|JUL|AUG|SEPT|SEP|OCT|NOV|DEC";
// Pieces of wording that are never the merchant, found anywhere before folding (it would split them into
// innocent-looking words). Each becomes a space, in this order, where what stands before it is as said.
const apart = (before: string): boolean => !/[\p{L}\p{N}]$/u.test(before);
const NOT_NAME: readonly (readonly [RegExp, (before: string) => boolean])[] = [
  // dates: 2026-11-28, 11/28, 28/11, 11/28/26 (two digits each side, so "24/7" stays), NOV28, 28NOV
  [/\d{4}[-/]\d{1,2}[-/]\d{1,2}(?![\p{L}\p{N}])/gu, apart],
  [/\d{2}\/\d{2}(?:\/(?:\d{4}|\d{2}))?(?![\p{L}\p{N}/])/gu, (before) => !/[\p{L}\p{N}/]$/u.test(before)],
  [new RegExp(`(?:(?:${MONTH})\\d{1,2}|\\d{1,2}(?:${MONTH}))(?![\\p{L}\\p{N}])`, "gu"), apart],
  // times: 14:05, 9:30:12, 2:05 PM
  [/\d{1,2}:\d{2}(?::\d{2})?(?:\s?[AP]M)?(?![\p{L}\p{N}])/gu, apart],
  // card digits: XXXX1234, X1234, ****1234
  [/X+\d{4}(?![\p{L}\p{N}])/gu, apart],
  [/\*+\d{4}(?![\p{L}\p{N}])/gu, (before) => !/[\p{L}\p{N}*]$/u.test(before)],
  // store numbers after a name: STORE 123, STR 45, NO. 5, then #1234 and # 12 anywhere
  [/(?:(?:STORE|STR)\.?|NO\.)\s*#?\s*\d+(?![\p{L}\p{N}])/gu, (before) => /[\p{L}\p{N}][^\p{L}\p{N}]+$/u.test(before)],
  [/#\s*[\p{L}\p{N}]*\d[\p{L}\p{N}]*/gu, () => true],
  // a web address's ends, when a name stands before them: WWW., .COM, .CA, .NET, .ORG and a path after them
  [/WWW\./gu, apart],
  [/\.(?:COM|CA|NET|ORG)(?![\p{L}\p{N}])(?:\/[^\s*]*)?/gu, (before) => !apart(before)],
];
const withoutThem = (text: string): string => NOT_NAME.reduce((left, [pattern, after]) => swap(left, pattern, after, () => " "), text);
// The first word of what is left and what separates it from the rest.
const LEADING = /^[^\p{L}\p{N}]*([\p{L}\p{N}]+)([^\p{L}\p{N}]*)/u;

/** The words a name is written in, folded: without dates, card digits, store numbers, how it was paid and a processor's mark ("SQ *"). */
export function namedIn(who: string): string[] {
  let text = withoutThem(who.normalize("NFKC").toUpperCase());
  for (let m = LEADING.exec(text); m; m = LEADING.exec(text)) {
    const rest = text.slice(m[0].length);
    const paidBy = LEAD.has(m[1]!) || (m[2]!.includes("*") && MARK.has(m[1]!));
    if (!paidBy || !/[\p{L}\p{N}]/u.test(rest)) break;
    text = rest;
  }
  return fold(text).split(" ").filter(Boolean);
}

/** The big platforms, named the same way whatever follows them. */
function platformOf(words: readonly string[]): string | undefined {
  const [first = "", second = "", third = ""] = words;
  if (first === "AMZN" || first === "AMAZON" || first === "AMZNMKTP") return "AMAZON";
  if (first === "APPLE" && (second === "COM" || second === "BILL")) return "APPLE";
  if (first === "UBEREATS" || (first === "UBER" && (words.includes("EATS") || words.includes("UBEREATS")))) return "UBER EATS";
  if (first === "UBER" || first === "UBERTRIP") return "UBER";
  if (first.startsWith("DOORDASH")) return "DOORDASH";
  if (first === "SKIPTHEDISHES" || (first === "SKIP" && second === "THE" && third === "DISHES")) return "SKIP THE DISHES";
  if (first === "NETFLIX") return "NETFLIX";
  if (first === "SPOTIFY") return "SPOTIFY";
  return undefined;
}

/** The city at the end, with its province or country after it, when something is left without them. */
function withoutPlace(words: readonly string[]): string[] {
  let end = words.length;
  let region = false;
  while (end > 1 && REGION.has(words[end - 1]!)) { end--; region = true; }
  const two = end >= 2 && isCity(`${words[end - 2]} ${words[end - 1]}`);
  // a city named as part of the name stays: "BANK OF MONTREAL", "CITY OF VANCOUVER"
  if (OF.has(words[end - (two ? 3 : 2)] ?? "")) return words.slice(0, end);
  if (two) { if (end > 2) end -= 2; }
  // after a province, the word before it is a city even when it is not one we know (as before)
  else if (end > 1 && (region || isCity(words[end - 1]!))) end -= 1;
  return words.slice(0, end);
}

/**
 * A first guess at the merchant in a line of wording, as a phrase the user can turn into an alias,
 * and what recurring charges are grouped by: "POS PURCHASE SAVE ON FOODS #987 VANCOUVER BC" gives
 * "SAVE ON FOODS". It drops what is never the merchant anywhere (dates, times, card digits, store
 * numbers, a web address's ends), how the line was paid and a processor's mark ("SQ *") from the
 * front, names the big platforms one way ("AMZN MKTP CA*1A2B3C" gives "AMAZON"), drops reference
 * codes, and the city with its province from the end, then keeps at most three words, folded. A line
 * with nothing left keeps its own first words. It is only ever a suggestion the user sees and can
 * change before it is used.
 */
export function guessMerchant(wording: string): string {
  const { how, who } = said(wording);
  // nothing but how the money moved: that is all there is to call it by
  if (who === "" && how !== "") return fold(howName(how));
  const before = fold(who).split(" ").filter(Boolean);
  let words = namedIn(who);
  const platform = platformOf(words);
  if (platform) return platform;
  // a payment's own reference in front of whom it is to: "PYMT2468013 GLOWFERN ENERGY"
  if (words.length > 1 && /^[A-Z]+\d{5,}$/.test(words[0]!)) words = words.slice(1);
  // numbers of three or more digits, and codes that mix letters with digits ("1A2B3C4D5"), past the first word
  words = words.filter((w, i) => i === 0 || !(/^\d{3,}$/.test(w) || (w.length >= 4 && /\d/.test(w) && /\p{L}/u.test(w))));
  const guess = withoutPlace(words).slice(0, 3).join(" ");
  return guess || before.slice(0, 3).join(" ");
}

/**
 * The same guess as the statement writes it, its marks kept, for showing: "JOE'S PIZZA #12 VANCOUVER BC" gives "JOE'S
 * PIZZA", where the guess is "JOE S PIZZA". Folded, it is the guess again, so that either finds the other; where the
 * wording holds no such run of words (a web address, a number in the middle), it is the guess itself.
 */
export function writtenMerchant(wording: string): string {
  const { how, who } = said(wording);
  if (who === "" && how !== "") return howName(how);
  const guess = guessMerchant(wording);
  // (nothing but capitals, digits, spaces and what is never part of a name: the guess has lost nothing)
  if (/^[\p{L}\p{N}\s#*]*$/u.test(who) && !/\p{Ll}/u.test(who)) return guess;
  const text = who.normalize("NFKC").replace(/\*/g, " ");
  return runOf(text, guess) ?? runOf(withoutThem(text.toUpperCase()), guess) ?? guess;
}
/** The merchant a line counts under: the person's name for it, the dictionary's, or the same guess for either direction, as its statement writes it; of what a friend paid back, the one it was for. */
export const merchantOf = (t: { description: string; memo?: string }, classified: Classified): string => classified.of ?? classified.merchant ?? writtenMerchant(whoOf(t));

/** The words of `text` that fold to `guess`, one after the other, without the marks at their ends. */
function runOf(text: string, guess: string): string | undefined {
  const words = text.split(/\s+/), folded = words.map(fold);
  for (let from = 0; from < words.length; from++) {
    if (!folded[from] || !guess.startsWith(folded[from]!)) continue;
    let so = "";
    for (let to = from; to < words.length; to++) {
      if (folded[to]) so = so ? `${so} ${folded[to]}` : folded[to]!;
      if (so === guess) return words.slice(from, to + 1).filter((w, i) => folded[from + i] || /^[&+–-]$/.test(w)).join(" ").replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}+!)>]+$/gu, "");
      if (!guess.startsWith(so)) break;
    }
  }
  return undefined;
}
