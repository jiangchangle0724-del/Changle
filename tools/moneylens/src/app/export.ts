/** Plain, portable files made from the open vault; no browser or network work here. */
import { classify } from "../core/classify";
import type { Day } from "../core/dates";
import type { Source } from "../core/model";
import { toDecimalString } from "../core/amounts";
import type { Store } from "../vault/sync";
import { budgetsOf } from "./budgets";
import { goalsOf } from "./goals";
import { accounts, bookOf, txns } from "./ledger";

export type Lang = "zh" | "en";
const HEADERS = {
  zh: ["日期", "账户", "描述", "附言", "金额", "币种", "分类", "分类来源", "备注", "拆分", "自己账户之间", "来源", "参考编号"],
  en: ["Date", "Account", "Description", "Memo", "Amount", "Currency", "Category", "Category source", "Note", "Split", "Between own accounts", "Source", "Reference"],
};
const SOURCES: Record<Lang, Record<Source, string>> = {
  // the transactions screen's own words for where a category came from (i18n.ts, source…)
  zh: { user: "你分的", back: "朋友还的", rule: "按你的规则", alias: "按你记的商家", card: "认出是还卡", funds: "付进支付宝或微信", move: "按账单上写的", kind: "按账单上写的", dictionary: "按常见商家", list: "按城市公开的商家名单", pair: "你的账户之间", ai: "建议", none: "没分" },
  en: { user: "yours", back: "paid back to you", rule: "by your rule", alias: "by your merchant", card: "a card payment", funds: "into a payment app", move: "by the statement's own words", kind: "by the statement's own words", dictionary: "by a known merchant", list: "by a city's public list", pair: "between your accounts", ai: "suggested", none: "not filed" },
};
const quote = (text: string): string => /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
/** Guard before quoting: a quoted spreadsheet field can still be a formula. */
export const textCell = (text: string): string => quote(/^[=+\-@\t\r]/.test(text) ? `'${text}` : text);
const compare = (a: string, b: string): number => a < b ? -1 : a > b ? 1 : 0;

/** Every transaction, including accounts the person stopped tracking; a split has one row per part. */
export function transactionsCsv(store: Store, lang: Lang): string {
  const held = new Map(accounts(store).map((a) => [a.id, a]));
  const book = bookOf(store);
  const categoryName = (id: string | null): string => book.categories.find((c) => c.id === id)?.[lang] ?? "";
  const rows = [HEADERS[lang].map(textCell).join(",")];
  const lines = txns(store).sort((a, b) => compare(a.posted, b.posted) || compare(held.get(a.account)?.name ?? "", held.get(b.account)?.name ?? "") || compare(a.id, b.id));
  for (const txn of lines) {
    const account = held.get(txn.account);
    // A transaction without its account has no currency in which an amount can safely be written.
    if (!account) throw new Error("export: missing account");
    const classified = classify(txn, book);
    const parts = txn.splits ?? [{ amount: txn.amount, category: classified.category, note: txn.note }];
    for (const [index, part] of parts.entries()) {
      const category = categoryName(part.category);
      const source = txn.splits ? (book.categories.some((c) => c.id === part.category) ? "user" : "none") : classified.source;
      const cells = [txn.posted, account.name, txn.description, txn.memo ?? "", "", account.currency, category, SOURCES[lang][source], part.note ?? "", txn.splits ? `${index + 1}/${parts.length}` : "", txn.pair !== undefined ? (lang === "zh" ? "是" : "Yes") : "", txn.importId === undefined ? (lang === "zh" ? "手记" : "Entered by hand") : (lang === "zh" ? "导入" : "Imported"), txn.ref ?? ""].map(textCell);
      cells[4] = toDecimalString(part.amount, account.currency);
      rows.push(cells.join(","));
    }
  }
  return `\uFEFF${rows.join("\r\n")}\r\n`;
}

export function settingsJson(store: Store, today: Day): string {
  const { categories, rules, aliases } = bookOf(store);
  const order = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0); // (the same on every device, whatever its language)
  const budgets = budgetsOf(store).sort((a, b) => order(a.category, b.category) || order(a.currency, b.currency))
    .map(({ category, currency, amount }) => ({ category, currency, amount: toDecimalString(amount, currency) }));
  // (in the order they were made, as the goals screen lists them; `by` is null when a goal has no day)
  const goals = goalsOf(store).map(({ name, currency, target, account, by }) => ({ name, currency, target: toDecimalString(target, currency), account, by: by ?? null }));
  return `${JSON.stringify({ format: "moneylens-settings", version: 1, exported: today, categories, rules, aliases, accounts: accounts(store), budgets, goals }, null, 2)}\n`;
}

export function exportName(kind: "transactions" | "settings", today: Day): string {
  return `moneylens-${kind}-${today}.${kind === "transactions" ? "csv" : "json"}`;
}
