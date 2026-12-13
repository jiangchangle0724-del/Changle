/** File-first account suggestions. Nothing is written until ledger.save confirms the preview. */
import { headerMark, plain } from "../core/marks";
import type { Account, AccountKind, CsvLayout, ParsedStatement } from "../core/model";
import type { Store } from "../vault/sync";
import type { Table } from "./importing";

export type Whose =
  | { to: "existing"; account: Account; because: "number" | "layout" }
  | { to: "new"; account: Omit<Account, "id">; because: "file" | "guess" };

/** A kind for a CSV that does not say. Signs alone are weak evidence; named payments and card columns come first. */
export function kindOfCsv(statement: ParsedStatement, table?: Table): AccountKind {
  if (statement.account.kind) return statement.account.kind;
  if (table?.names?.some((name) => /^(?:(?:credit )?card (?:number|no|#)|numero de carte|卡号|信用卡号)$/.test(plain(name)))) return "credit";
  const words = statement.lines.map((line) => plain(`${line.description} ${line.memo ?? ""}`));
  if (words.some((word) => /\b(?:payment|paiement|thank you|merci)\b|还款|謝謝|谢谢/.test(word))) return "credit";
  // A salary/deposit is evidence for a bank account, even if there are many more purchases than deposits.
  if (words.some((word) => /\b(?:payroll|salary|direct deposit|salaire)\b|工资|薪水/.test(word))) return "chequing";
  const out = statement.lines.filter((line) => line.amount < 0).length;
  const into = statement.lines.filter((line) => line.amount > 0).length;
  // Before inference, exports may use either sign for purchases.
  const purchases = Math.max(out, into);
  const other = Math.min(out, into);
  return purchases >= 4 && purchases >= Math.max(1, other) * 4 ? "credit" : "chequing";
}

/** Same column names in the same order and the same delimiter; older layouts kept the words instead of marks. */
export function sameLayout(kept: unknown, layout: Pick<CsvLayout, "delimiter" | "width" | "header" | "names">): kept is CsvLayout {
  if (!kept || typeof kept !== "object") return false;
  const other = kept as CsvLayout;
  const mark = (name: string) => name.startsWith("~") ? name : headerMark(name);
  return other.delimiter === layout.delimiter && other.width === layout.width && other.header === layout.header
    && Array.isArray(other.names) && Array.isArray(layout.names) && other.names.length === layout.width
    && other.names.length === layout.names.length && other.names.every((name, i) => typeof name === "string" && mark(name) === mark(layout.names![i]!));
}

/** One open match only. A number that failed to match must never fall back to a layout. */
export function whose(store: Store, statement: ParsedStatement, layout?: CsvLayout): Whose {
  // Same account shape ledger accepts, without importing ledger (this module's kind heuristic also runs in the
  // readers' worker, which must not gain any runtime dependency on the vault or on the page).
  const all = store.list("account").filter((value) => !value.mergedInto && (value.kind === "chequing" || value.kind === "savings" || value.kind === "credit")
    && typeof value.currency === "string" && typeof value.name === "string") as unknown as Account[];
  const open = all.filter((account) => !account.closed);
  if (statement.account.last4) {
    // The number decides; the bank's name only where both the file and the account say one. Most files name no bank
    // (a CSV, many PDFs), and the account made from the first of them has none either: when a named bank was asked
    // for here, every later statement of the same card became a card of its own (the owner's vault, December 2026).
    // (or a number of an account the person put into this one: `also`, src/app/transactions.ts, `joinAccounts`)
    const same = open.filter((account) => (account.last4 === statement.account.last4 || (Array.isArray(account.also) && account.also.includes(statement.account.last4!)))
      && (!statement.account.currency || account.currency === statement.account.currency)
      && (!statement.account.kind || account.kind === statement.account.kind));
    const bankOf = (account: Account): string | null => typeof account.institution === "string" && plain(account.institution) !== "" ? plain(account.institution) : null;
    const said = statement.institution ? plain(statement.institution) : "";
    const named = said ? same.filter((account) => bankOf(account) === said) : [];
    // (a file that names a bank is never an account of another bank's; one that names none goes by the number alone)
    const found = !said ? same : named.length ? named : same.filter((account) => bankOf(account) === null);
    if (found.length === 1) return { to: "existing", account: found[0]!, because: "number" };
  } else if (statement.parser === "csv" && layout) {
    // (its own layout, or one of an account put into it: `layouts`, src/app/relationships.ts)
    const found = open.filter((account) => sameLayout((account as Account & { layout?: unknown }).layout, layout)
      || (Array.isArray(account.layouts) && account.layouts.some((kept: unknown) => sameLayout(kept, layout))));
    if (found.length === 1) return { to: "existing", account: found[0]!, because: "layout" };
  }
  const kind = statement.account.kind ?? kindOfCsv(statement);
  const label = { credit: "Credit card", chequing: "Chequing", savings: "Savings" }[kind];
  const base = `${statement.institution ? `${statement.institution} ${label.toLowerCase()}` : label}${statement.account.last4 ? ` ·${statement.account.last4}` : ""}`;
  let n = statement.institution || statement.account.last4 ? 0 : 1;
  let name = `${base}${n ? ` ${n}` : ""}`;
  while (all.some((account) => plain(account.name) === plain(name))) name = `${base} ${++n}`;
  return { to: "new", because: statement.account.kind ? "file" : "guess", account: {
    name, kind, currency: statement.account.currency || "CAD",
    ...(statement.institution ? { institution: statement.institution } : {}),
    ...(statement.account.last4 ? { last4: statement.account.last4 } : {}),
  } };
}
