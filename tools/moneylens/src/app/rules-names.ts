import { aliasFinder, classify, type Rule } from "../core/classify";
import type { Store } from "../vault/sync";
import { accounts, BOOK, bookOf, txns } from "./ledger";
import type { Changed } from "./transactions";
import { usualOf } from "./usual";

export function rulesAndNames(store: Store) {
  const book = bookOf(store);
  const held = new Map(accounts(store).map(a => [a.id, a]));
  const nameFor = aliasFinder(book.aliases);
  const counts = new Map<string, number>();
  const count = (id: string) => counts.set(id, (counts.get(id) ?? 0) + 1);
  const lines: Parameters<typeof usualOf>[0][number][] = [];
  for (const txn of txns(store)) {
    const account = held.get(txn.account);
    if (!account || account.closed) continue;
    const result = classify(txn, book);
    lines.push({ txn, classified: result });
    if (result.source === "rule" && result.by) count(result.by);
    // Even a manually filed line can take its name from an alias.
    const alias = nameFor(txn);
    if (alias) count(alias.id);
  }
  return {
    categories: book.categories,
    /** The categories used most, as the transactions offer them. */
    usual: usualOf(lines, book.categories),
    rules: book.rules.map(rule => ({ rule, account: held.get(rule.account ?? ""), lines: counts.get(rule.id) ?? 0 })),
    names: [...book.aliases].sort((a, b) => a.name.localeCompare(b.name))
      .map(alias => ({ alias, lines: counts.get(alias.id) ?? 0 })),
  };
}

export function changeRuleCategory(store: Store, id: string, category: string): Changed {
  const book = bookOf(store);
  if (!book.rules.some(rule => rule.id === id)) return { ok: false, why: "unknown" };
  if (!book.categories.some(c => c.id === category)) return { ok: false, why: "invalid" };
  return store.change(id, { category }).ok ? { ok: true } : { ok: false, why: "invalid" };
}

// makeRule promotes a new rule. Undo must keep the old timestamp and priority.
export function restoreRule(store: Store, rule: Rule): Changed {
  return store.add("rule", BOOK, { ...rule }).ok ? { ok: true } : { ok: false, why: "invalid" };
}
