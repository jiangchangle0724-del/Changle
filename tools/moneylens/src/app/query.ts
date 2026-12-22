/** Ledger queries. Everything here is derived from the open book and the caller's calendar day.
 * No clock, storage or network. The index lives for one revision of the book, not one keystroke. */
import { receivedFrom, spentOn } from "../core/analytics";
import { classify, entryFor, type CategoryKind } from "../core/classify";
import { addDays, addMonths, dayNumber, monthOf, type Day } from "../core/dates";
import { historyOf } from "./balances";
import type { Account, ImportRecord, Txn } from "../core/model";
import { add, parseAmount } from "../core/money";
import { findRecurring } from "../core/recurring";
import { fold } from "../core/text";
import type { Store } from "../vault/sync";
import { ZH_NAMES } from "./dictionary-zh";
import { accounts, bookOf, txns } from "./ledger";
import { onceFor } from "./once";
import { lineMerchant } from "./overview";
import { numbers } from "./relationships";
import { matchesSearch, type LinePick, type Shown } from "./transactions";

const key = (s: string) => s.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase();
const merchantKey = (s: string) => key(fold(s));

// Names on the category picker always work, including custom ones. Also accept ordinary shorthand.
const aliases: Record<string, string[]> = {
  dining: ["dining", "dining out", "restaurants", "餐饮", "外卖", "下馆子"],
  groceries: ["grocery", "超市"], housing: ["rent", "房租"], transport: ["transportation", "通勤"],
  health: ["healthcare", "医疗"], pay: ["salary", "payroll", "薪水"], travel: ["旅游"],
  fees: ["fees", "手续费"], gifts: ["gifts", "礼物"], taxes: ["tax", "税款"],
};

export const queryIndex = (store: Store): Index => onceFor(store, "index", () => index(store));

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
  const rows: Shown[] = [];
  for (const txn of txns(store)) {
    const account = held.get(txn.account);
    if (!account) continue;
    const hit = entryFor(txn, book.dictionary ?? []);
    const classified = classify(txn, book);
    // A guess may drop numbers or trailing words from a name ("Over 100 Club").
    // Keep the full wording recognizable too, even after the person gives it an alias.
    const names = [lineMerchant(txn, classified), txn.description];
    if (hit) names.push(hit.name, ZH_NAMES[hit.name] ?? "");
    // Keep the bank's words and both dictionary names searchable after a rename too.
    wording.set(txn.id, [txn.description, classified.merchant, hit?.name, hit && ZH_NAMES[hit.name]].join(" "));
    for (const name of names) {
      const label = labelOf(name);
      if (!label) continue;
      if (!merchants.has(label)) merchants.set(label, new Set());
      merchants.get(label)!.add(txn.id);
    }
    rows.push({ txn, account, classified });
  }
  // Same day, same tie-break as listed. The running balance and the screen need one order.
  rows.sort((a, b) => a.txn.posted !== b.txn.posted ? (a.txn.posted > b.txn.posted ? -1 : 1) : a.txn.id < b.txn.id ? -1 : a.txn.id > b.txn.id ? 1 : 0);
  return { rows, kinds, accountNames, categoryNames, merchants, wording };
}

type Index = ReturnType<typeof index>;
type Candidate = { txn: Txn; account: Account };
type Query = {
  search: string; today: Day; account?: string; share?: LinePick; keep?: ReadonlySet<string>;
  copies: readonly Candidate[]; near: readonly Candidate[]; index?: Index;
};
type Chip = { kind: "time" | "amount" | "category" | "account" | "kind" | "merchant"; text: string; without: string };
type Filter = { kind: Chip["kind"]; test: (row: Shown) => boolean; accounts?: Set<string> };

const months = "january february march april may june july august september october november december".split(" ");
function period(s: string, today: Day): Filter | undefined {
  let start: string;
  if (s === "昨天" || s === "yesterday") start = addDays(today, -1);
  else if (s === "今天" || s === "today") start = today;
  else if (s === "上个月" || s === "上月" || s === "last month") start = monthOf(addMonths(today, -1));
  else if (s === "本月" || s === "这个月" || s === "this month") start = monthOf(today);
  else if (s === "今年" || s === "this year") start = today.slice(0, 4);
  else if (s === "这周" || s === "本周" || s === "this week") {
    const weekday = ((dayNumber(today) + 3) % 7 + 7) % 7; // 1970-01-01 was Thursday
    const monday = addDays(today, -weekday);
    const end = addDays(monday, 7);
    return { kind: "time", test: ({ txn }) => txn.posted >= monday && txn.posted < end };
  } else {
    const zh = /^(?:(\d{4})年)?(\d{1,2})月$/.exec(s);
    const en = /^([a-z]+)(?: (\d{4}))?$/.exec(s);
    if (!zh && !en) return;
    const month = zh ? Number(zh[2]) : months.findIndex((m) => en![1] === m || en![1] === m.slice(0, 3)) + 1;
    if (!month || month > 12) return;
    // A bare month means its most recent occurrence, including across a new year.
    const year = zh?.[1] ?? en?.[2] ?? Number(today.slice(0, 4)) - Number(month > Number(today.slice(5, 7)));
    start = `${year}-${String(month).padStart(2, "0")}`;
  }
  return { kind: "time", test: ({ txn }) => txn.posted.startsWith(start) };
}

function amount(s: string): Filter | undefined {
  // Bare numbers keep the ledger's dual meaning (amount or digits in a description).
  const range = /^(?:between )?(\$?[\d,.]+) *(?:到|至| to | and |[-–]) *(\$?[\d,.]+)$/.exec(s);
  const limit = /^(over |more than |超过|大于|>|under |less than |小于|低于|<) *(\$?[\d,.]+)$/.exec(s);
  const a = range?.[1] ?? limit?.[2] ?? (/^\$[\d,.]+$/.test(s) ? s : undefined);
  const valid = /^\$?(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d{1,4})?$/;
  if (!a || !valid.test(a) || (range && !valid.test(range[2]!))) return;
  const over = /^(over|more|超过|大于|>)/.test(s);
  const bounds = new Map<string, [number | null, number | null]>();
  return { kind: "amount", test: ({ txn, account: { currency } }) => {
    // Read each bound just once per currency, at its own precision.
    if (!bounds.has(currency)) bounds.set(currency, [parseAmount(a, currency), range ? parseAmount(range[2]!, currency) : null]);
    const [from, to] = bounds.get(currency)!;
    const n = Math.abs(txn.amount);
    if (from === null) return false;
    if (range) return to !== null && n >= from && n <= to;
    return limit ? (over ? n > from : n < from) : n === from;
  } };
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
  const inCategory = (id: string) => (r: Shown) => r.txn.splits?.length
    ? r.txn.splits.some((p) => p.category === id) : r.classified.category === id;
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
        .map(({ txn, account, classified }) => ({ id: txn.id, amount: txn.amount, posted: txn.posted, currency: account.currency, merchant: lineMerchant(txn, classified) }));
      const recurring = new Set(findRecurring(charges, o.today).flatMap((r) => r.ids));
      const tagged = inCategory("subscriptions");
      return { kind: "kind", test: (r) => tagged(r) || recurring.has(r.txn.id) };
    }
    const category = index.categoryNames.get(s);
    if (category) return { kind: "category", test: inCategory(category) };
    const name = index.merchants.get(merchantKey(s));
    if (name) return { kind: "merchant", test: (r) => name.has(r.txn.id) };
  });
  const selected = filters.find((f) => f.accounts)?.accounts;
  const account = o.account || (selected?.size === 1 ? [...selected][0] : undefined);
  const share = o.share;
  let spent = 0;
  const rows = index.rows.filter((r) => {
    const { txn, classified, account: a } = r;
    if ((account ? a.id !== account : a.closed) || !filters.every((f) => f.test(r))) return false;
    if (words && !matchesSearch({ ...txn, description: index.wording.get(txn.id)! }, words, a.currency)) return false;
    if (!share) return true;
    // Same drill-through and edited-line semantics as listed, with the sum restricted to hits.
    if (a.closed || a.currency !== share.currency || (share.month && monthOf(txn.posted) !== share.month)) return false;
    const counted = "merchant" in share
      ? !move(r) && fold(lineMerchant(txn, classified)) === fold(share.merchant) ? -txn.amount : null
      : (share.kind === "income" ? receivedFrom : spentOn)({ ...txn, currency: a.currency, category: classified.category }, share.category, kindOf);
    if (counted !== null) spent = add(spent, counted);
    return counted !== null || o.keep?.has(txn.id);
  });
  const ids = new Set(rows.map((r) => r.txn.id));
  return { rows, chips, account, spent: share ? spent : undefined, matches: (r: Candidate) => ids.has(r.txn.id) };
}

/** Signed movement, including refunds and transfers, across the entire result, before paging.
 * Each currency stands alone. The last day on a page gets its whole total too. */
export function ledgerTotals(rows: readonly Pick<Shown, "txn" | "account">[]) {
  const all = new Map<string, number>();
  const days = new Map<string, Map<string, number>>();
  for (const { txn: { amount, posted }, account: { currency } } of rows) {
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
