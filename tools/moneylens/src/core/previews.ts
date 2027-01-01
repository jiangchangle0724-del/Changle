/** What a rule or a name for a merchant would change, said before it is saved (classify.ts files the lines). */
import { classify, type Alias, type Book, type Classifiable, type Classified, type Rule } from "./classify";

/**
 * CLS-2: what would change if `rule` were put first among the user's rules (or took the place of
 * the rule with its id). Transactions the user categorized by hand never appear: their own choice
 * stands.
 */
export function previewRule<T extends Classifiable & { id: string }>(rule: Rule, txns: readonly T[], book: Book): { id: string; from: Classified; to: Classified }[] {
  const after: Book = { ...book, rules: [rule, ...book.rules.filter((r) => r.id !== rule.id)] };
  const changes: { id: string; from: Classified; to: Classified }[] = [];
  for (const t of txns) {
    const from = classify(t, book);
    const to = classify(t, after);
    if (from.category !== to.category) changes.push({ id: t.id, from, to });
  }
  return changes;
}

/** The same question for an alias: what changes if it is added (or takes the place of the alias with its id). */
export function previewAlias<T extends Classifiable & { id: string }>(alias: Alias, txns: readonly T[], book: Book): { id: string; from: Classified; to: Classified }[] {
  const after: Book = { ...book, aliases: [alias, ...book.aliases.filter((a) => a.id !== alias.id)] };
  const changes: { id: string; from: Classified; to: Classified }[] = [];
  for (const t of txns) {
    const from = classify(t, book);
    const to = classify(t, after);
    if (from.category !== to.category || from.merchant !== to.merchant) changes.push({ id: t.id, from, to });
  }
  return changes;
}
