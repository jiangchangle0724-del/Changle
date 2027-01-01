// Suggestions are derived from the open vault. Only explicit choices teach the model: a rule,
// dictionary entry or earlier guess must never turn into hundreds of votes for itself.
import { guessFor, whoOf, type Book } from "../core/classify";
import { daysBetween } from "../core/dates";
import type { Txn } from "../core/model";
import { howName, said } from "../core/how";
import { findRecurring, type Charge, type Recurring, type Rhythm } from "../core/recurring";
import { fold } from "../core/text";
import type { Store } from "../vault/sync";
import { HINTS, maybeTrade } from "./hints";
import { accounts, bookOf, txns } from "./ledger";
import { learnable } from "./transactions";

export type Guess = {
  category: string;
  /** The matched word or the earlier charge's name, for the explanation and the old queue API. */
  by: string;
  confidence: "sure" | "likely" | "maybe";
  reason: { kind: "word"; places: number; lines: number } | { kind: "hint" } | { kind: "list" } | { kind: "recurring"; rhythm: Rhythm };
};

type Evidence = { weight: number; lines: number; places: Set<string> };
type Term = { total: number; categories: Map<string, Evidence> };
type Candidate = {
  score: number;
  word?: { by: string; evidence: Evidence; total: number };
  hint?: { by: string; listed?: true };
  bill?: Recurring;
};
type Predict = (line: Txn) => Guess[];
const models = new WeakMap<Store, { version: number; places: Book["places"]; predict: Predict }>();

// A location is noise, including C61's single-word TORONTOON and multi-word NORTH VANCOUVER BC.
// Don't treat every name ending in a state code as a city (e.g. STATION, RESTAURANT).
const CITY = / (?:NORTH VANCOUVER|WEST VANCOUVER|NEW WESTMINSTER|PORT COQUITLAM|PORT MOODY|MAPLE RIDGE|WHITE ROCK|PITT MEADOWS|RICHMOND HILL|SAN FRANCISCO|LOS ANGELES|NEW YORK|PRINCE GEORGE|QUEBEC CITY|PORT ALBERNI|VANCOUVER|TORONTO|BURNABY|SURREY|RICHMOND|COQUITLAM|VICTORIA|LANGLEY|DELTA|ABBOTSFORD|NANAIMO|CHILLIWACK|WHISTLER|SQUAMISH|KAMLOOPS|PENTICTON|VERNON|SAANICH|CALGARY|EDMONTON|MONTREAL|MONTRÉAL|OTTAWA|WINNIPEG|HALIFAX|KELOWNA|SEATTLE|MISSISSAUGA|BRAMPTON|HAMILTON|QUEBEC|QUÉBEC|LAVAL|MARKHAM|VAUGHAN|GATINEAU|SASKATOON|KITCHENER|LONGUEUIL|WINDSOR|REGINA|OAKVILLE)(?: ?[A-Z]{2})?$/;
const REGION = / (?:AB|BC|MB|NB|NL|NS|NT|NU|ON|PE|QC|SK|YT|AL|AK|AZ|AR|CA|CO|CT|DC|DE|FL|GA|HI|IA|ID|IL|IN|KS|KY|LA|MA|MD|ME|MI|MN|MO|MS|MT|NC|ND|NE|NH|NJ|NM|NV|NY|OH|OK|OR|PA|RI|SC|SD|TN|TX|UT|VA|VT|WA|WI|WV|WY)$/;
const NOISE = /^(?:CAD|USD|EUR|GBP|CNY|CAN|CANADA|USA|VISA|MASTERCARD|CARD|CONTACTLESS|STORE|STR|JAN(?:UARY)?|FEB(?:RUARY)?|MAR(?:CH)?|APR(?:IL)?|MAY|JUN(?:E)?|JUL(?:Y)?|AUG(?:UST)?|SEP(?:T|TEMBER)?|OCT(?:OBER)?|NOV(?:EMBER)?|DEC(?:EMBER)?)$/;

function words(text: string): string[] {
  const folded = fold(text).replace(/(?:^| )[^ ]*\p{N}[^ ]*(?= |$)/gu, "").trim()
    .replace(/(?: (?:CAD|USD|EUR|GBP|CNY|CAN|CANADA|USA|STORE|STR|NO))+$/, "");
  const clean = folded.replace(CITY, "");
  // For an unfamiliar town followed by a separate region, remove the last town word too.
  const name = clean === folded && REGION.test(clean) ? clean.replace(/(?: (?:(?:NORTH|SOUTH|EAST|WEST|SAN|SANTA|ST|PORT|NEW|FORT) )?[^ ]+)? [A-Z]{2}$/, "") : clean;
  return name.split(" ").filter((word) => !NOISE.test(word) && learnable(word));
}

// Remove standalone number runs first so all branches of one merchant share a tokenization.
const bare = (text: string): string => text.replace(/\b\d+\b/g, " ");
function terms(line: Pick<Txn, "description" | "memo">) {
  const name = words(bare(whoOf(line)));
  const tokens = new Set(name);
  if (line.memo) for (const text of [line.description, line.memo]) for (const word of words(bare(text))) tokens.add(word);
  return { place: name.join(" "), tokens };
}

/** What an automatic payment is for (core/aft.ts), where a bank sets the English code alone after the name, or one that leaves it open. */
const CODED: Record<string, string> = { INS: "insurance", MTG: "housing", TAX: "taxes", "RLS LOY": "housing", "LOY RLS": "housing" };
const WITHDRAWN = /(?:^| )(?:WITHDRAWAL|RETRAIT|W D)(?: |$)/;
/**
 * A guess from a word in the wording (`guessFor`), and where none says anything, from the bank's own words for the
 * line: money in that begins with "PAY" is pay, "COASTBIRD INS" is insurance, and cash from a machine goes on what no
 * statement can say.
 */
function hintOf(line: Txn, book: Book): { category: string; by: string; listed?: true } | null {
  const hint = guessFor(line, book), has = (id: string): boolean => book.categories.some((c) => c.id === id);
  if (hint) return hint;
  // (a bank's word for two of our categories: "Retail and Grocery")
  const trade = line.trade ? maybeTrade(line.trade) : null;
  if (trade && has(trade)) return { category: trade, by: line.trade! };
  const words = fold(line.description), { how, itself } = said(line.description);
  if (line.amount > 0) return /^(?:PAY|PAIE) /.test(words) && has("pay") ? { category: "pay", by: "PAY" } : null;
  const code = /(?:RLS LOY|LOY RLS| (?:INS|MTG|TAX))$/.exec(words)?.[0].trim();
  if (code && has(CODED[code]!)) return { category: CODED[code]!, by: code };
  return itself && WITHDRAWN.test(fold(how)) && has("other") ? { category: "other", by: howName(how) } : null;
}

/** The latest filed month, not the device clock, anchors the weights. Quarters are exact in any input order. */
const month = (day: string): number => Number(day.slice(0, 4)) * 12 + Number(day.slice(5, 7));

/** The model takes a typed ledger snapshot. No vault access is needed while ranking the queue. */
export function train(lines: readonly Txn[], book: Book, currencies: ReadonlyMap<string, string>): Predict {
  const kinds = new Map(book.categories.filter((c) => !c.hidden).map((c) => [c.id, c.kind]));
  const hints = (kind: "income" | "expense"): Book => ({
    ...book, categories: book.categories.filter((c) => !c.hidden && c.kind === kind),
  });
  const income = hints("income"), expense = hints("expense");
  const filed = lines.filter((t) => t.category && !t.pair && !t.splits?.length && t.amount !== 0 &&
    currencies.has(t.account) && kinds.get(t.category) === (t.amount < 0 ? "expense" : "income"));
  const newest = filed.reduce((latest, t) => t.posted > latest ? t.posted : latest, "");
  const anchor = month(newest);
  const vocabulary = new Map<string, Term>();
  const mass = new Map<string, number>();
  // For a renamed charge, require the exact price in the same currency. Index by price first
  // so the existing rhythm detector runs once per relevant price, never once per queued line.
  const prices = new Map<string, Map<string, Charge[]>>();
  const price = (t: Txn) => currencies.get(t.account) + "/" + t.amount;
  const names = new Map<string, ReturnType<typeof terms>>();
  for (const line of filed) {
    const category = line.category!;
    const age = anchor - month(line.posted);
    const weight = age < 6 ? 1 : age < 12 ? 0.75 : age < 24 ? 0.5 : 0.25;
    const description = bare(line.description);
    let parsed = line.memo ? undefined : names.get(description);
    if (!parsed) {
      parsed = terms(line);
      if (!line.memo) names.set(description, parsed);
    }
    const { place, tokens } = parsed;
    mass.set(category, (mass.get(category) ?? 0) + tokens.size * weight);
    for (const word of tokens) {
      let term = vocabulary.get(word);
      if (!term) vocabulary.set(word, term = { total: 0, categories: new Map() });
      let evidence = term.categories.get(category);
      if (!evidence) term.categories.set(category, evidence = { weight: 0, lines: 0, places: new Set() });
      term.total += weight;
      evidence.weight += weight;
      evidence.lines++;
      if (place) evidence.places.add(place);
    }
    if (line.amount < 0 && place) {
      const key = price(line);
      let groups = prices.get(key);
      if (!groups) prices.set(key, groups = new Map());
      let charges = groups.get(category);
      if (!charges) groups.set(category, charges = []);
      charges.push({ id: line.id, posted: line.posted, amount: line.amount, currency: currencies.get(line.account)!, merchant: place });
    }
  }

  const schedules = new Map<string, { category: string; bill: Recurring }[]>();
  return (line) => {
    if (!line.amount || line.pair || line.splits?.length) return [];
    const direction = line.amount < 0 ? expense : income;
    const candidates = new Map<string, Candidate>();
    const forCategory = (id: string): Candidate => {
      let c = candidates.get(id);
      if (!c) candidates.set(id, c = { score: 0 });
      return c;
    };
    // Multinomial naive Bayes. One vote per distinct term per line, add-one smoothing.
    // P(word|c) = (1 + weight) / (V + mass[c]). A prior proportional to V + mass[c]
    // cancels one denominator. Drop the constant shared by all categories.
    let matches = 0;
    for (const by of terms(line).tokens) {
      const term = vocabulary.get(by);
      if (!term) continue;
      let matched = false;
      for (const [id, evidence] of term.categories) {
        if (kinds.get(id) !== (line.amount < 0 ? "expense" : "income")) continue;
        matched = true;
        const c = forCategory(id);
        c.score += Math.log1p(evidence.weight);
        if (!c.word || evidence.weight > c.word.evidence.weight) c.word = { by, evidence, total: term.total };
      }
      if (matched) matches++;
    }
    for (const [id, c] of candidates) {
      c.score -= (matches - 1) * Math.log1p(mass.get(id)! / vocabulary.size);
    }
    const hint = hintOf(line, direction);
    if (hint) {
      const c = forCategory(hint.category);
      c.hint = hint;
      c.score += Math.log(2.5);
    }
    const key = price(line);
    const groups = prices.get(key);
    if (groups) {
      let bills = schedules.get(key);
      if (!bills) {
        bills = [];
        for (const [category, charges] of groups) {
          if (charges.length < 2) continue;
          for (const bill of findRecurring(charges, newest)) bills.push({ category, bill });
        }
        schedules.set(key, bills);
      }
      for (const { category, bill } of bills) {
        if (Math.abs(daysBetween(bill.next, line.posted)) > 2) continue;
        const c = forCategory(category);
        if (c.bill) continue;
        c.bill = bill;
        c.score += Math.log(3);
      }
    }
    const ranked = [...candidates].sort(([a, x], [b, y]) => y.score - x.score || (a < b ? -1 : 1));
    return ranked.slice(0, 3).map(([category, c], i): Guess => {
      const word = c.word;
      // A date and amount can coincide. Only a clear lead with independent personal
      // evidence for a single word earns a place in the reviewable batch.
      const sure = i === 0 && c.score - Math.max(0, ranked[1]?.[1].score ?? 0) >= Math.log(2.5) &&
        word && word.evidence.lines >= 3 && word.evidence.weight >= 0.8 * word.total;
      const confidence = sure ? "sure" : c.bill || (word && word.evidence.lines >= 2) ? "likely" : "maybe";
      if (word && (!c.bill || word.evidence.lines >= 3)) {
        return { category, confidence, by: word.by, reason: { kind: "word", places: word.evidence.places.size, lines: word.evidence.lines } };
      }
      if (c.bill) return { category, confidence, by: c.bill.merchant, reason: { kind: "recurring", rhythm: c.bill.rhythm } };
      return { category, confidence, by: c.hint!.by, reason: { kind: c.hint!.listed ? "list" : "hint" } };
    });
  };
}

/** One in-memory snapshot per open store. A choice, undo or incoming change invalidates it. */
export function guesser(store: Store): Predict {
  const cached = models.get(store), { places } = bookOf(store);
  if (cached?.version === store.changes && cached.places === places) return cached.predict;
  // (the words a place is guessed by are asked for here alone, and stay out of the app's first download)
  const predict = train(txns(store), { ...bookOf(store), hints: HINTS }, new Map(accounts(store).map((a) => [a.id, a.currency])));
  models.set(store, { version: store.changes, places, predict });
  return predict;
}

export function suggest(line: Txn, store: Store): Guess[] {
  return guesser(store)(line);
}
