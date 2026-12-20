/** Ask reads the same open ledger as Transactions. The caller owns the clock and the
 * question's lifetime. It also supplies the words around these figures in either language. */
import { summarize } from "../core/analytics";
import { addMonths, monthOf, type Day } from "../core/dates";
import { total } from "../core/money";
import { findRecurring } from "../core/recurring";
import { fold } from "../core/text";
import type { Store } from "../vault/sync";
import { wholeMove } from "./insightBasics";
import { insightsOf } from "./insights";
import { bookOf } from "./ledger";
import { lineMerchant } from "./overview";
import { queryIndex, queryLines } from "./query";
import { nearTwice, twice, type Shown } from "./transactions";

type Intent = "total" | "count" | "average" | "compare" | "extreme" | "list" | "trend" | "forecast" | "yearly";
type Index = ReturnType<typeof queryIndex>;
type Chip = ReturnType<typeof queryLines>["chips"][number];
type Bar = { label: string; value: number };
export type AskFigure = {
  currency: string;
  /** Whole minor units, except a count. The lines are the evidence for an estimate or average. */
  value: number;
  ids: string[];
  /** Only split lines whose contribution differs from the full posting. Keep the bank's sign. */
  parts?: Map<string, number>;
  count: number;
  bars: Bar[];
  chart?: "months" | "merchants" | "periods";
  months?: number;
  baseline?: number;
  extreme?: "month" | "merchant" | "line";
  least?: boolean;
  label?: string;
};
export type AskResult =
  | { status: "unknown" }
  | { status: "ambiguous"; number: string }
  | { status: "answer"; intent: Intent; chips: Chip[]; income: boolean; results: AskFigure[] };

function ledger(store: Store, today: Day) {
  const index = queryIndex(store);
  index.rows = index.rows.filter(({ txn, account, classified }) => !account.closed && !account.excluded &&
    txn.posted <= today && !wholeMove({ ...txn, currency: account.currency, category: classified.category }, id => index.kinds.get(id)));
  return index;
}

const key = (s: string) => s.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase();
const cutsWord = (s: string, n: number) => /[a-z0-9]/i.test(s.charAt(n - 1)) && /[a-z0-9]/i.test(s.charAt(n));

// A known name wins over question words *inside* it, including names in unspaced Chinese.
// Consult the same maps as Transactions, so no regular expression is made from statement text.
function nameAt(s: string, index: Index): string | undefined {
  for (let n = s.length; n; n--) {
    if (cutsWord(s, n) || /[\s$<>]/.test(s[n - 1]!)) continue;
    const text = s.slice(0, n), label = key(text);
    if (index.accountNames.has(label) || index.categoryNames.has(label) || index.merchants.has(key(fold(text)))) return text;
  }
}

type Word = Intent | "monthly" | "month" | "merchant" | "least" | "earned" | "spent" | "filler";
// Strip only understood grammar. Everything else must be accounted for by C71 filter chips.
const grammar: [Word, RegExp][] = [
  ["forecast", /^(?:by (?:the )?end of (?:the |this )?month|(?:this )?month[- ]end forecast|forecast|will(?= .*(?:end of|this month)| i spend$)|(?:这个|本)?月[末底]会?|预计|预测|会(?=花|支出))/i],
  ["yearly", /^(?:a year|per year|yearly|annually|annual|一年|每年|全年)/i],
  ["trend", /^(?:over time|trends?|这几个月|趋势|走势)/i],
  ["compare", /^(?:compared (?:with|to)|compare|versus|vs\.?|(?:more|less) than(?= (?:last|this|yesterday))|相比|对比|比较|比)/i],
  ["month", /^(?:which month|what month|哪个月|哪一个月)/i],
  ["merchant", /^(?:which (?:merchant|store|shop)|what (?:merchant|store|shop)|哪家店|哪个商家|哪家)/i],
  ["least", /^(?:smallest|least|lowest|最少|最低|最小)/i],
  ["extreme", /^(?:biggest|largest|highest|most|最多|最大|最高)/i],
  ["monthly", /^(?:per month|a month|monthly|each month|every month|每个月|每月|月均)/i],
  ["average", /^(?:average|on average|平均|均价)/i],
  ["count", /^(?:how many|how often|number of|count|几笔|几次|多少笔|多少次)/i],
  ["list", /^(?:which|show|list|what are|哪些|有什么|列出|看看)/i],
  ["earned", /^(?:how much (?:money )?did i make|earn(?:ed)?|赚了?|挣了?)/i],
  ["spent", /^(?:spent|spend|花[了费得]?|消费|付款)/i],
  ["total", /^(?:how much|what (?:is|was|were) my|total|多少(?:钱)?|一共|总共|合计|总额)/i],
  ["filler", /^(?:what(?:'s| is| was| does)|are|did i (?:pay|make)|did|does|do|is|was|were|have|had|has|my|me|on|at|for|in|from|of|with|the|i|all|an|a|please|orders?|costs?|purchases?|charges?|transactions?|payments?|times?|money)\b/i],
  ["filler", /^(?:请问|我的|我|在|的|有|了|一笔|交易|流水|钱|吗|呢|,(?!\d))/],
];

/** Keep offsets through grammar removal so a chip deletes exactly its own occurrence
 * from the original question, including when a filter word is also part of a name. */
function parse(question: string, index: Index) {
  const seen = new Set<Word>();
  const offsets: number[] = [];
  let search = "", pos = 0;
  while (pos < question.length) {
    const tail = question.slice(pos);
    const name = /\s/.test(tail[0]!) ? undefined : nameAt(tail, index);
    // The inferred name "Over" from a statement reading "Over 100" must not
    // hide a longer question phrase such as "over time" (or eat the $ in "over $50").
    let part = "";
    for (const [kind, pattern] of grammar) {
      const word = pattern.exec(tail)?.[0];
      if (!word || word.length <= (name?.length ?? 0) || cutsWord(tail, word.length)) continue;
      seen.add(kind);
      part = word;
      break;
    }
    if (!part && !name && /比|compared|\bvs\b/i.test(question)) {
      part = /^(?:[和多少]|(?:more|less)\b)/i.exec(tail)?.[0] ?? "";
    }
    if (part) {
      search += " ";
      pos += part.length;
      continue;
    }
    part = name ?? /^[a-z0-9]+/i.exec(tail)?.[0] ?? tail[0]!;
    const token = !name && /^expenses?$/i.test(part) ? "spending" : part;
    // Also separate a bare number touching a Chinese category (11买菜).
    search += name ? " " + token + " " : token;
    for (let k = 0; k < token.length; k++) {
      if (!/\s/.test(token[k]!)) offsets.push(pos + Math.min(k, part.length - 1));
    }
    pos += part.length;
  }
  const intent: Intent | undefined = seen.has("forecast") ? "forecast" : seen.has("yearly") ? "yearly" :
    seen.has("trend") ? "trend" : seen.has("compare") ? "compare" :
    seen.has("extreme") || seen.has("least") || seen.has("month") ? "extreme" :
    seen.has("monthly") || seen.has("average") ? "average" : seen.has("count") ? "count" :
    seen.has("list") || seen.has("merchant") ? "list" : seen.has("total") || seen.has("earned") || seen.has("spent") ? "total" : undefined;
  return { intent, seen, search: search.trim().replace(/\s+/g, " "), offsets };
}

type Line = { id: string; account: string; posted: Day; currency: string; merchant: string; value: number; part?: number };
function amounts(rows: Shown[], index: Index, income: boolean, category?: string, subscriptions = false): Line[] {
  const lines: Line[] = [];
  for (const { txn, account: { currency }, classified } of rows) {
    const entry = { ...txn, currency, category: classified.category };
    const sums = summarize([entry], id => index.kinds.get(id))[currency]!;
    const value = category ? sums.byCategory[category] : income ? sums.income :
      subscriptions ? sums.byCategory.subscriptions ?? sums.spending : sums.spending;
    if (!value) continue;
    const signed = income ? value : -value;
    lines.push({ id: txn.id, posted: txn.posted, account: txn.account, currency, merchant: lineMerchant(txn, classified),
      value, part: signed === txn.amount ? undefined : signed });
  }
  return lines;
}

function evidence(lines: Line[]) {
  const parts = new Map<string, number>();
  for (const { id, part } of lines) if (part !== undefined) parts.set(id, part);
  return { ids: lines.map(l => l.id), count: lines.length, ...(parts.size ? { parts } : {}) };
}

function group<T>(lines: T[], key: (line: T) => string) {
  const groups = new Map<string, T[]>();
  for (const line of lines) {
    const k = key(line);
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k)!.push(line);
  }
  return groups;
}

function active(lines: Line[], today: Day) {
  // As in Insights, two accounts paying the same merchant can have different schedules.
  return [...group(lines, l => l.account).values()].flatMap(list =>
    findRecurring(list.map(line => ({ ...line, amount: -line.value })), today).filter(r => r.active));
}

const sum = (lines: Line[]) => total(lines.map(l => l.value));
const descending = (a: Bar, b: Bar) => b.value - a.value || (a.label < b.label ? -1 : a.label > b.label ? 1 : 0);
const byMonth = (l: Line) => monthOf(l.posted);
function merchants(lines: Line[]) {
  return [...group(lines, l => fold(l.merchant)).values()].map(hits => ({
    label: hits[0]!.merchant, value: sum(hits), hits,
  })).sort(descending);
}

function figures(lines: Line[], intent: Intent, seen: Set<Word>, today: Day): AskFigure {
  const currency = lines[0]!.currency;
  const figure = (hits: Line[], value: number, extra: Partial<AskFigure> = {}): AskFigure =>
    ({ currency, value, ...evidence(hits), bars: [], ...extra });
  if (intent === "yearly") {
    const series = active(lines, today);
    const ids = new Set(series.flatMap(r => r.ids));
    const bars = [...group(series, r => fold(r.merchant)).values()].map(runs => ({
      label: runs[0]!.merchant, value: total(runs.map(r => r.yearly)),
    })).sort(descending);
    return figure(lines.filter(l => ids.has(l.id)), total(bars.map(b => b.value)), { chart: "merchants", bars: bars.slice(0, 5) });
  }
  if (intent === "count") return figure(lines, lines.length);
  const monthly = [...group(lines, byMonth)].reverse().map(([label, hits]) => ({ label, value: sum(hits), hits }));
  const bars = monthly.slice(-6).map(({ label, value }) => ({ label, value }));
  if (intent === "extreme") {
    const least = seen.has("least");
    const extreme = seen.has("month") ? "month" : seen.has("merchant") ? "merchant" : "line";
    const options = extreme === "month" ? monthly : extreme === "merchant" ? merchants(lines) :
      lines.filter(l => l.value > 0).map(l => ({ label: l.merchant, value: l.value, hits: [l] }));
    const best = options.sort(descending).at(least ? -1 : 0);
    return best ? figure(best.hits, best.value, { extreme, least, label: best.label }) : figure([], 0);
  }
  if (intent === "average") {
    const months = seen.has("monthly") ? monthly.length : undefined;
    return figure(lines, Math.round(sum(lines) / (months ?? lines.length)), months ? { months, chart: "months", bars } : {});
  }
  if (intent === "trend") return figure(lines, sum(lines), { chart: "months", bars });
  const top = merchants(lines).slice(0, 5).map(({ label, value }) => ({ label, value }));
  if (intent === "total" && top.length === 1 && bars.length > 1) return figure(lines, sum(lines), { chart: "months", bars });
  return figure(lines, sum(lines), { chart: "merchants", bars: top });
}

const unknown = { status: "unknown" } as const;
const compact = (s: string) => s.replace(/\s/g, "");

export function ask(question: string, store: Store, today: Day): AskResult {
  const text = question.normalize("NFKC").trim().replace(/[?!.。]+$/, "").trim().replace(/\s+/g, " ");
  // queryLines caps its input at 100. Never answer just the first part of a longer question.
  if (!text || text.length > 100) return unknown;
  const index = ledger(store, today);
  const { intent, search, seen, offsets } = parse(text, index);
  if (search.length > 100) return unknown;
  const copies = /copies|重复/i.test(search);
  const options = { index, today, near: copies ? nearTwice(store) : [], copies: copies ? twice(store) : [] };
  const read = (search: string) => queryLines(store, { ...options, search });
  const found = read(search);
  const packed = compact(search);
  let cursor = 0, collision = false;
  // Keep unmatched spans separate. Compacting "11 12" into "1112" would ask the
  // user to clarify a number they never entered and the sheet couldn't replace.
  const rest: string[] = [];
  function unmatched(end: number) {
    if (end > cursor) rest.push(text.slice(offsets[cursor]!, offsets[end - 1]! + 1));
  }
  const chips = found.chips.map(({ kind, text: label }) => {
    const word = compact(label), start = packed.indexOf(word, cursor);
    unmatched(start);
    cursor = start + word.length;
    const from = offsets[start]!, to = offsets[cursor - 1]! + 1;
    // A merchant called "November" or "Over 100" loses to C71's date or amount
    // rule. When the question explicitly asks about that merchant, never substitute the rule.
    if (kind !== "merchant" && /(?:\bat|在)\s*$/i.test(text.slice(0, from)) &&
        index.merchants.has(key(fold(label)))) collision = true;
    return { kind, text: text.slice(from, to), without: (text.slice(0, from) + text.slice(to)).trim().replace(/\s+/g, " ") };
  });
  unmatched(packed.length);
  // Unlike free-text search, a stray word here could reverse or narrow the question.
  if (collision) return unknown;
  if (rest.length === 1 && /^\d+(?:\.\d+)?$/.test(rest[0]!)) return { status: "ambiguous", number: rest[0]! };
  if (rest.length || !intent) return unknown;
  // "Show" and "how much" often introduce other intents. Two different operations
  // (e.g. a count and a forecast) would need two answers. Do not silently choose one.
  const operations = [seen.has("forecast"), seen.has("yearly"), seen.has("trend"), seen.has("compare"),
    seen.has("average") || seen.has("monthly"), seen.has("count"), seen.has("extreme") || seen.has("least") || seen.has("month")];
  if (operations.filter(Boolean).length > 1 || seen.has("extreme") && seen.has("least")) return unknown;
  for (const chip of chips) {
    if (/^\d+$/.test(chip.text)) return { status: "ambiguous", number: chip.text };
    // A bare dash might be a date (11-12, 2026-11). Keep explicit money ranges.
    if (chip.kind === "amount" && /^\d{1,4}\s*[-–]\s*\d{1,4}$/.test(chip.text)) return unknown;
    if (chip.kind === "amount" && /^\d+ and \d+$/i.test(chip.text)) return { status: "ambiguous", number: chip.text.split(" ")[0]! };
  }

  const kind = chips.find(c => c.kind === "kind")?.text ?? "";
  const categoryOf = (items: Chip[]) => {
    const chip = items.find(c => c.kind === "category");
    return chip && index.categoryNames.get(key(chip.text));
  };
  const categoryId = categoryOf(found.chips);
  const mode = categoryId && index.kinds.get(categoryId);
  const income = seen.has("earned") || /^(income|收入)$/i.test(kind) || mode === "income";
  if (income && (seen.has("spent") || mode === "expense" || /^(spending|expenses?|支出|subscriptions|订阅)$/i.test(kind))) return unknown;
  if (mode === "transfer" || /^(?:transfers?|转账)$/i.test(kind)) return unknown;
  const repeated = [...group(found.chips, c => c.kind).values()].filter(list => list.length > 1);
  const pair = repeated[0];
  if (pair && (intent !== "compare" || repeated.length > 1 || pair.length !== 2 ||
      !["time", "merchant", "account", "category"].includes(pair[0]!.kind))) return unknown;
  const answer = (results: AskFigure[]): AskResult => ({ status: "answer", intent, chips, income, results });
  const money = (rows: Shown[], id = categoryId) => amounts(rows, index, income, id, /^(subscriptions|订阅)$/i.test(kind));
  const current = monthOf(today);
  if (intent === "forecast") {
    // C69 estimates the whole month's spending. Never silently apply it to a narrower question.
    if (income || chips.some(c => !(c.kind === "time" && /^(this month|本月|这个月)$/i.test(c.text)) &&
        !(c.kind === "kind" && /^(spending|expenses?|支出)$/i.test(c.text)))) return unknown;
    const posted = money(found.rows).filter(l => byMonth(l) === current);
    return answer(insightsOf(store, today).flatMap(f => {
      if (f.kind !== "forecast") return [];
      const hits = posted.filter(l => l.currency === f.currency);
      return [{ currency: f.currency, value: f.amount, ...evidence(hits), bars: [] }];
    }));
  }
  if (intent === "yearly" && (income || chips.some(c => c.kind === "time"))) return unknown;
  if (intent === "compare") {
    // For an explicit pair keep the other chips on both sides. Without a pair,
    // "more than last month" means this month to date versus the previous month.
    // Removing one side leaves a total for the other side. Re-parsing "Dining vs"
    // as a month-to-month comparison would answer a different, unasked question.
    for (const chip of chips) if (chip.kind === (pair?.[0]?.kind ?? "time")) {
      const kept = chips.filter(c => c !== chip).map(c => c.text);
      const zh = /\p{Script=Han}/u.test(text);
      chip.without = (zh ? [...kept, income ? "赚了多少" : "多少"] : [income ? "earned" : "total", ...kept]).join(" ");
    }
    const previous = monthOf(addMonths(today, -1));
    let here: Line[], prior: Line[];
    if (pair) {
      const first = read(pair[1]!.without), second = read(pair[0]!.without);
      const other = categoryOf(second.chips);
      if (other && index.kinds.get(other) !== mode) return unknown;
      here = money(first.rows);
      prior = money(second.rows, other);
    } else {
      const when = found.chips.find(c => c.kind === "time");
      if (when && !/^(last month|this month|上个月|上月|这个月|本月)$/i.test(when.text)) return unknown;
      const both = money(when ? read(when.without).rows : found.rows);
      here = both.filter(l => byMonth(l) === current);
      prior = both.filter(l => byMonth(l) === previous);
    }
    const results: AskFigure[] = [];
    for (const [currency, lines] of group(here, l => l.currency)) {
      const before = prior.filter(l => l.currency === currency);
      if (!before.length) continue;
      const value = sum(lines), baseline = sum(before);
      results.push({ currency, ...evidence(lines), value, baseline, chart: "periods",
        bars: [{ label: pair?.[1]?.text ?? previous, value: baseline }, { label: pair?.[0]?.text ?? current, value }] });
    }
    return answer(results);
  }
  return answer([...group(money(found.rows), l => l.currency).values()].map(lines =>
    figures(lines, intent, seen, today)).filter(f => f.ids.length));
}

/** Localized names for the sheet's templates. Rank within the busiest currency, never
 * by adding currencies or comparing minor units with unlike meanings. */
export function suggestionData(store: Store, today: Day, lang: "zh" | "en") {
  const index = ledger(store, today);
  const lines = amounts(index.rows, index, false);
  const primary = [...group(lines, l => l.currency).values()].sort((a, b) => b.length - a.length)[0] ?? [];
  const previous = monthOf(addMonths(today, -1));
  const categories = bookOf(store).categories;
  const totals = summarize(index.rows.filter(r => monthOf(r.txn.posted) === previous)
    .map(({ txn, account, classified }) => ({ ...txn, currency: account.currency, category: classified.category })), id => index.kinds.get(id));
  const last = (primary[0] && totals[primary[0].currency]) ?? Object.values(totals)[0];
  const category = categories.filter(c => c.kind === "expense" && (last?.byCategory[c.id] ?? 0) > 0)
    .sort((a, b) => last!.byCategory[b.id]! - last!.byCategory[a.id]!)[0]?.[lang] ?? "";
  // A merchant called e.g. "November" resolves to a time filter in Transactions.
  // Never offer an example that would be understood as something else.
  const usable = (s: string) => {
    if (!s || s.length > 48 || /^\d+$/.test(s)) return false;
    const { chips } = queryLines(store, { search: s, today, index: { ...index, rows: [] }, copies: [], near: [] });
    return chips.length === 1 && chips[0]!.kind === "merchant" && chips[0]!.text === s;
  };
  const merchant = merchants(primary).find(b => b.value > 0 && usable(b.label))?.label ?? "";
  const subscription = active(primary, today).sort((a, b) => b.yearly - a.yearly).find(r => usable(r.merchant))?.merchant ?? "";
  return { category, merchant, subscription };
}

/** Adjacent pairs work for unspaced Chinese and small spelling mistakes in names.
 * Ties keep the order in which the sheet first offered the suggestions. */
export function closest(question: string, suggestions: string[]): string[] {
  const pairs = (s: string) => {
    const chars = compact(key(fold(s)));
    return new Set(Array.from(chars, (_, i) => chars.slice(i, i + 2)));
  };
  const input = pairs(question);
  return [...new Set(suggestions)].map(text => {
    const match = pairs(text);
    const score = [...match].filter(piece => input.has(piece)).length / (input.size + match.size || 1);
    return { text, score };
  }).sort((a, b) => b.score - a.score).slice(0, 3).map(hit => hit.text);
}
