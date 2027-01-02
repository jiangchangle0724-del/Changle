/** Ledger queries. Everything here is derived from the open book and the caller's calendar day.
 * No clock, storage or network. The index lives for one revision of the book, not one keystroke. */
import { receivedFrom, spentOn } from "../core/counted";
import { CARD_BILL, CARD_PAYMENT, classify, entryFor, whoOf, type CategoryKind } from "../core/classify";
import { monthOf, type Day } from "../core/dates";
import { historyOf } from "./balances";
import type { Account, ImportRecord, Txn } from "../core/model";
import { parseAmount } from "../core/amounts";
import { add } from "../core/money";
import { findRecurring } from "../core/recurring";
import { fold } from "../core/text";
import type { Store } from "../vault/sync";
import { accounts, bookOf, txns } from "./ledger";
import { onceFor } from "./once";
import { lineMerchant } from "./overview";
import { numbers } from "./relationships";
import { ZH_NAMES } from "./shops";
import { plainly } from "./simplified";
import { tellerOf, tellingOf } from "./onemoney";
import { counted, matchesSearch, type LinePick, type Shown } from "./transactions";
import { covers, readWritten, whenOf } from "./when";

const key = (s: string) => s.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase();
const merchantKey = (s: string) => key(fold(s));

// Names on the category picker always work, including custom ones. Also accept ordinary shorthand.
const aliases: Record<string, string[]> = {
  dining: ["dining", "dining out", "restaurants", "餐饮", "外卖", "下馆子"],
  groceries: ["grocery", "超市"], housing: ["rent", "房租"], transport: ["transportation", "通勤"],
  health: ["healthcare", "医疗"], pay: ["salary", "payroll", "薪水"], travel: ["旅游"],
  fees: ["fees", "手续费"], gifts: ["gifts", "礼物"], taxes: ["tax", "税款"],
};

export const queryIndex = (store: Store): Index => onceFor(store, `index ${tellingOf(store)}`, () => index(store));

function index(store: Store) {
  const book = bookOf(store);
  const held = new Map(accounts(store).map((a) => [a.id, a]));
  const accountNames = new Map<string, Set<string>>();
  for (const a of held.values()) {
    for (const label of [a.name, ...numbers(store.get(a.id)).filter((n) => n.length === 4)]) {
      const name = key(label);
      if (!accountNames.has(name)) accountNames.set(name, new Set());
      accountNames.get(name)!.add(a.id);
    }
  }
  const categoryNames = new Map<string, string>();
  for (const c of book.categories) {
    for (const label of [c.zh, c.en, ...(aliases[c.id] ?? [])]) categoryNames.set(key(label), c.id);
  }
  const kinds = new Map(book.categories.map((c) => [c.id, c.kind]));
  const merchants = new Map<string, Set<string>>();
  // (the same few shops on line after line: each name is folded once)
  const labels = new Map<string, string>();
  const labelOf = (name: string): string => {
    let label = labels.get(name);
    if (label === undefined) labels.set(name, (label = merchantKey(name)));
    return label;
  };
  const wording = new Map<string, string>();
  const rows: Shown[] = [], teller = tellerOf(store);
  for (const txn of txns(store)) {
    const account = held.get(txn.account);
    if (!account) continue;
    const hit = entryFor(txn, book.dictionary ?? []);
    const classified = classify(txn, book);
    // A guess may drop numbers or trailing words from a name ("Over 100 Club").
    // Keep the full wording recognizable too, even after the person gives it an alias.
    const names = [lineMerchant(txn, classified), whoOf(txn), txn.description];
    if (hit) names.push(hit.name, ZH_NAMES[hit.name] ?? "");
    // Keep the bank's words and both dictionary names searchable after a rename too.
    wording.set(txn.id, [txn.description, txn.memo, classified.merchant, hit?.name, hit && ZH_NAMES[hit.name]].join(" "));
    for (const name of names) {
      const label = labelOf(name);
      if (!label) continue;
      if (!merchants.has(label)) merchants.set(label, new Set());
      merchants.get(label)!.add(txn.id);
    }
    const told = teller(txn, account);
    rows.push({ txn, account, classified, ...(told ? { told } : {}) });
  }
  // Same day, same tie-break as listed. The running balance and the screen need one order.
  rows.sort((a, b) => a.txn.posted !== b.txn.posted ? (a.txn.posted > b.txn.posted ? -1 : 1) : a.txn.id < b.txn.id ? -1 : a.txn.id > b.txn.id ? 1 : 0);
  return { rows, kinds, accountNames, categoryNames, merchants, wording };
}

export type Index = ReturnType<typeof index>;
type Candidate = { txn: Txn; account: Account };
type Query = {
  search: string; today: Day; account?: string; share?: LinePick; keep?: ReadonlySet<string>;
  copies: readonly Candidate[]; near: readonly Candidate[]; index?: Index;
  /** What a question has narrowed it to already (ask.ts), besides the words of the search. */
  also?: (row: Shown) => boolean;
};
type Chip = { kind: "time" | "amount" | "category" | "account" | "kind" | "merchant"; text: string; without: string };
type Filter = { kind: Chip["kind"]; test: (row: Shown) => boolean; accounts?: Set<string> };

/** A time, in words (when.ts) or written down by a question (ask.ts). */
function period(s: string, today: Day): Filter | undefined {
  const when = readWritten(s) ?? whenOf(plainly(s), today);
  return when && { kind: "time", test: ({ txn }) => covers(when, txn.posted) };
}

// An amount as it is typed: with its sign, or with the unit Chinese says after it ("100 块").
const NUMBER = String.raw`\$?(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d{1,4})?`, UNIT = String.raw`(?: ?(?:块钱|块|元|刀|加元|加币|蚊|dollars?|bucks))?`;
// (bare numbers keep the ledger's dual meaning: an amount, or digits in a description)
const RANGE = new RegExp(`^(?:between |from )?(${NUMBER})${UNIT} *(?:到|至| to | and |[-–~]) *(${NUMBER})${UNIT}`);
const LIMIT = new RegExp(`^(over |more than |above |at least |超过|大于|高于|多于|不少于|至少|>=|>|under |less than |below |at most |up to |小于|低于|少于|不到|不超过|最多|<=|<) *(${NUMBER})${UNIT}`);
const BEYOND = new RegExp(`^(${NUMBER})${UNIT} ?(以上|以下|以内|之内|or more|or less|and up|plus)`);
const EXACT = new RegExp(`^(?:\\$${NUMBER.slice(3)}|${NUMBER}${UNIT.slice(0, -1)})`);

type Bounds = { from?: string; to?: string; open?: boolean };
/** The longest amount, limit or range `text` begins with: its length, and its two ends as they were typed. */
export function amountAt(text: string): (Bounds & { length: number }) | undefined {
  const hits: (Bounds & { length: number })[] = [];
  const range = RANGE.exec(text), limit = LIMIT.exec(text), beyond = BEYOND.exec(text), exact = EXACT.exec(text);
  if (range) hits.push({ length: range[0].length, from: range[1]!, to: range[2]! });
  // (over, under: the amount itself is left out; at least, at most: it is in)
  if (limit) {
    const open = !/^(?:at|up|不|至少|最多|>=|<=)/.test(limit[1]!) || /^不到/.test(limit[1]!);
    hits.push({ length: limit[0].length, [/^(?:over|more|above|at least|超过|大于|高于|多于|不少于|至少|>)/.test(limit[1]!) ? "from" : "to"]: limit[2]!, open });
  }
  if (beyond) hits.push({ length: beyond[0].length, [/上|more|up|plus/.test(beyond[2]!) ? "from" : "to"]: beyond[1]!, open: false });
  if (exact) hits.push({ length: exact[0].length, from: exact[0].replace(/[^\d.,$]+$/, ""), to: exact[0].replace(/[^\d.,$]+$/, "") });
  return hits.filter((h) => !/[a-z0-9]/.test(text[h.length - 1]!) || !/^[a-z0-9]|^[.,]\d/.test(text.slice(h.length))).sort((a, b) => b.length - a.length)[0];
}

/** Lines whose amount, whichever way it went, is within `hit`. */
export function within(hit: Bounds): (row: Shown) => boolean {
  const bounds = new Map<string, [number | null | undefined, number | null | undefined]>();
  return (row) => {
    const { amount, currency } = counted(row);
    // Read each bound just once per currency, at its own precision.
    if (!bounds.has(currency)) bounds.set(currency, [hit.from === undefined ? undefined : parseAmount(hit.from, currency), hit.to === undefined ? undefined : parseAmount(hit.to, currency)]);
    const [from, to] = bounds.get(currency)!, n = Math.abs(amount);
    if (from === null || to === null) return false;
    // (one amount by itself is also the line's own, in its own currency, as its receipt has it)
    if (row.told && from !== undefined && from === to && !hit.open) return n === from || Math.abs(row.txn.amount) === parseAmount(hit.from!, row.account.currency);
    return (from === undefined || (hit.open ? n > from : n >= from)) && (to === undefined || (hit.open ? n < to : n <= to));
  };
}
function amount(s: string): Filter | undefined {
  const plain = plainly(s), hit = amountAt(plain);
  return hit?.length === plain.length ? { kind: "amount", test: within(hit) } : undefined;
}

/** Prefer a whole known name ("November Books") over a keyword in it. Never eat a prefix
 * of an unknown word. A chip removes its particular occurrence, leaving all other words intact. */
function parse(search: string, read: (s: string) => Filter | undefined) {
  const words = search.slice(0, 100).trim().split(/\s+/).filter(Boolean).flatMap((word) => {
    // Chinese needs no spaces. Split only a fully understood run, never part of a name.
    if (!/\p{Script=Han}/u.test(word) || word.length < 4 || read(key(word))) return [word];
    const parts = [];
    for (let i = 0; i < word.length;) {
      let j = word.length;
      while (j > i && !read(key(word.slice(i, j)))) j--;
      if (j === i) return [word];
      parts.push(word.slice(i, j));
      i = j;
    }
    return parts;
  });
  const filters: Filter[] = [], chips: Chip[] = [], rest: string[] = [];
  for (let i = 0; i < words.length;) {
    let j = words.length;
    for (; j > i; j--) {
      const text = words.slice(i, j).join(" ");
      const filter = read(key(text));
      if (!filter) continue;
      filters.push(filter);
      chips.push({ kind: filter.kind, text, without: [...words.slice(0, i), ...words.slice(j)].join(" ") });
      break;
    }
    if (j === i) rest.push(words[i++]!);
    else i = j;
  }
  return { filters, chips, words: rest.join(" ") };
}

/** Lines with a part, or the whole of them, in one of these categories. */
export const inCategories = (ids: ReadonlySet<string>) => (r: Shown): boolean => r.txn.splits?.length
  ? r.txn.splits.some((p) => p.category !== null && ids.has(p.category)) : r.classified.category !== null && ids.has(r.classified.category);

/** Same predicate as the quick-sort queue, without classifying the ledger a second time. */
export const isUnsorted = (r: Shown) => r.txn.pair === undefined && !r.txn.splits?.length && r.classified.category === null;

export function queryLines(store: Store, o: Query) {
  const index = o.index ?? queryIndex(store);
  const kindOf = (id: string) => index.kinds.get(id);
  const move = (r: Shown) => r.txn.pair !== undefined || kindOf(r.classified.category ?? "") === "transfer";
  const hasKind = (kind: CategoryKind) => {
    const matches = (category: string | null, amount: number) => (kindOf(category ?? "") ?? (amount < 0 ? "expense" : "income")) === kind;
    return ({ txn, classified }: Shown) => txn.pair !== undefined ? kind === "transfer" : txn.splits?.length
      ? txn.splits.some((part) => matches(part.category, part.amount)) : matches(classified.category, txn.amount);
  };
  const { filters, chips, words } = parse(o.search, (s) => {
    const when = period(s, o.today) ?? amount(s);
    if (when) return when;
    const ids = index.accountNames.get(s);
    if (ids) return { kind: "account", accounts: ids, test: (r) => ids.has(r.account.id) };
    if (s === "收入" || s === "income") return { kind: "kind", test: hasKind("income") };
    if (s === "支出" || s === "spending") return { kind: "kind", test: hasKind("expense") };
    if (s === "转账" || s === "transfers" || s === "transfer") return { kind: "kind", test: hasKind("transfer") };
    if (s === "没分类" || s === "未分类" || s === "unsorted") return { kind: "kind", test: isUnsorted };
    if (s === "重复" || s === "copies") {
      const copies = new Set([...o.copies, ...o.near].map((r) => r.txn.id));
      return { kind: "kind", test: (r) => copies.has(r.txn.id) };
    }
    if (s === "订阅" || s === "subscriptions") {
      // Detect a rhythm on the whole account history before restricting to a month or amount.
      const charges = index.rows.filter((r) => !r.account.closed && !move(r) && r.txn.amount < 0 && r.txn.posted <= o.today)
        .map((r) => ({ id: r.txn.id, amount: counted(r).amount, posted: r.txn.posted, currency: counted(r).currency, merchant: lineMerchant(r.txn, r.classified) }));
      const recurring = new Set(findRecurring(charges, o.today).flatMap((r) => r.ids));
      const tagged = inCategories(new Set(["subscriptions"]));
      return { kind: "kind", test: (r) => tagged(r) || recurring.has(r.txn.id) };
    }
    const category = index.categoryNames.get(s);
    // (a payment to a card goes by one name, whether it counts as spent or not)
    if (category) return { kind: "category", test: inCategories(new Set(category === CARD_PAYMENT ? [category, CARD_BILL] : [category])) };
    const name = index.merchants.get(merchantKey(s));
    if (name) return { kind: "merchant", test: (r) => name.has(r.txn.id) };
  });
  const selected = filters.find((f) => f.accounts)?.accounts;
  const account = o.account || (selected?.size === 1 ? [...selected][0] : undefined);
  const share = o.share;
  let spent = 0;
  const rows = index.rows.filter((r) => {
    const { txn, classified, account: a } = r;
    if ((account ? a.id !== account : a.closed) || (o.also && !o.also(r)) || !filters.every((f) => f.test(r))) return false;
    // (an amount is the line's own, or what it comes to in the currency of the sums)
    const said = { ...txn, description: index.wording.get(txn.id)! };
    if (words && !matchesSearch(said, words, a.currency) && !(r.told && matchesSearch({ ...said, amount: r.told.amount }, words, r.told.currency))) return false;
    if (!share) return true;
    // Same drill-through and edited-line semantics as listed, with the sum restricted to hits.
    const money = counted(r);
    if (a.closed || money.currency !== share.currency || (share.month && monthOf(txn.posted) !== share.month)) return false;
    const part = "merchant" in share
      ? !move(r) && fold(lineMerchant(txn, classified)) === fold(share.merchant) ? -money.amount : null
      : (share.kind === "income" ? receivedFrom : spentOn)({ ...txn, ...money, category: classified.category }, share.category, kindOf);
    if (part !== null) spent = add(spent, part);
    return part !== null || o.keep?.has(txn.id);
  });
  const ids = new Set(rows.map((r) => r.txn.id));
  return { rows, chips, account, spent: share ? spent : undefined, matches: (r: Candidate) => ids.has(r.txn.id) };
}

/** Signed movement, including refunds and transfers, across the entire result, before paging.
 * In the one currency the sums are told in, or each by itself. The last day on a page gets its whole total too.
 * A day's is what was spent and what came in, as its month's is: without what only `moved` between the person's own
 * accounts, a card paid off with them, whose purchases are in there already. (Where the list is of nothing else, it is of them.) */
export function ledgerTotals<R extends Pick<Shown, "txn" | "account" | "told">>(rows: readonly R[], moved: (row: R) => boolean = () => false) {
  const all = new Map<string, number>();
  const days = new Map<string, Map<string, number>>();
  const only = rows.every(moved);
  for (const row of rows) {
    const { posted } = row.txn, { amount, currency } = counted(row);
    if (!only && moved(row)) {
      all.set(currency, add(all.get(currency) ?? 0, amount));
      continue;
    }
    let day = days.get(posted);
    if (!day) days.set(posted, day = new Map());
    day.set(currency, add(day.get(currency) ?? 0, amount));
    all.set(currency, add(all.get(currency) ?? 0, amount));
  }
  return { all, days };
}

/** Start at the end of each requested day, as in Net worth. Walk back through ALL
 * postings in ledger order (id ascending breaks same-day ties), even when a search
 * hides some. A gap stays unknown. Ask C63 once per displayed day, not per line. */
export function runningBalances(account: Account, records: ImportRecord[], lines: Txn[], visible: readonly Txn[]) {
  const history = historyOf(account, records, lines);
  const days = new Set(visible.map((line) => line.posted));
  const after = new Map<string, number>();
  const dayEnds = new Map<Day, number | null>();
  for (const line of lines.filter((line) => days.has(line.posted)).sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0)) {
    if (!dayEnds.has(line.posted)) dayEnds.set(line.posted, history.on(line.posted)?.amount ?? null);
    const balance = dayEnds.get(line.posted);
    if (balance == null) continue;
    after.set(line.id, balance);
    dayEnds.set(line.posted, add(balance, -line.amount));
  }
  return after;
}

export function recentSearches(previous: string[], text: string): string[] {
  const phrase = text.trim().replace(/\s+/g, " ");
  return phrase ? [phrase, ...previous.filter((s) => s.toLowerCase() !== phrase.toLowerCase())].slice(0, 5) : previous;
}
