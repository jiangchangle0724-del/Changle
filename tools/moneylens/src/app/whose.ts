/** File-first account suggestions. Nothing is written until ledger.save confirms the preview. */
import { plain } from "../core/marks";
import type { Account, AccountKind, CsvLayout, ParsedStatement, Wallet } from "../core/model";
import type { Store } from "../vault/sync";
import type { Table } from "./importing";
import { sameLayout } from "./layouts";

export type Whose =
  | { to: "existing"; account: Account; because: "number" | "layout" }
  | { to: "new"; account: Omit<Account, "id">; because: "file" | "guess" };

const WALLET: Record<Wallet, string> = { cash: "Cash", alipay: "Alipay", wechat: "WeChat Pay" };

/** Words of a bank account's own lines, in the plain words `plain` leaves. Shops bought with a card have none of them. */
const BANKED = new RegExp("(?:^| )(?:" + [
  "payroll|salary|direct deposit|salaire|depot (?:direct|de paie|de salaire)",
  "interac|e ?transfer|e ?tfr|e?trnsfr|virement|tfr|funds transfer|(?:internet|online banking|branch) transfer",
  "[ao]tm|abm|banking machine|guichet|(?:eft|internet) (?:withdrawal|deposit)|mobile deposit|cash withdrawal",
  "point of sale|pos (?:purchase|merchandise)|[aof]pos|(?:retail|debit card|visa debit) purchase|achat interac",
  "pre ?authori[sz]ed debit|retrait preautorise|bill (?:payment|pmt|pay)|(?:utility|telephone) bill|paiement (?:de )?facture|internet banking|online banking",
  "cheque|chq|overdraft|nsf|service charge|(?:monthly|account|plan) fee|interest (?:paid|earned|received)|frais (?:mensuels|de service)",
].join("|") + ")(?= |$)|工资|薪水|转账|代发");
/** Words of a card's own lines: the thanks for a payment, and what only a card charges. */
const CARDED = /\b(?:thank you|merci|payment received|paiement recu|preauthorized payment|cash advance|avance de fonds|purchase interest|interest charges?|annual fee|over ?limit)\b|谢谢|謝謝/;
/** What a payment to a card is called when it says no more; a bill paid from a bank account can be called the same. */
const PAID = /\b(?:payment|paiement)\b|还款/;

/**
 * A kind for a CSV that does not say, on the best evidence it gives (`statement` was read without a kind, so as a bank
 * account's). A balance after each line comes first: a bank account's is counted down by most of its lines, and what is
 * owed on a card goes up with them. Then the words the two kinds of account have to themselves. Then a card's number
 * among the columns and a bare payment; and, with nothing else, how many lines go each way.
 */
export function kindOfCsv(statement: ParsedStatement, table?: Table, layout?: CsvLayout): AccountKind {
  if (statement.account.kind) return statement.account.kind;
  const { lines } = statement;
  const out = lines.filter((line) => line.amount < 0).length;
  const into = lines.filter((line) => line.amount > 0).length;
  const balances = lines.flatMap((line) => (line.balance === undefined ? [] : [line.balance]));
  if (balances.length > 1 && balances.length === lines.length && statement.opening !== undefined) {
    // (`sign-guessed` beside a balance: it goes down as the amounts go up)
    if (statement.warnings.includes("sign-guessed")) {
      if (into > out) return "credit";
    } else if (balances.filter((balance) => balance > 0).length * 2 > balances.length && (out > into || layout?.amount.kind === "split")) return "chequing";
  }
  const words = lines.map((line) => plain(`${line.description} ${line.memo ?? ""} ${line.type ?? ""}`));
  const count = (what: RegExp): number => words.filter((word) => what.test(word)).length;
  const banked = count(BANKED), carded = count(CARDED);
  if (banked > carded) return "chequing";
  if (table?.names?.some((name) => /^(?:(?:credit )?card (?:number|no|#)|numero de carte|卡号|信用卡号)$/.test(plain(name)))) return "credit";
  if (carded > 0 || count(PAID) > 0) return "credit";
  // Before inference, exports may use either sign for purchases.
  const purchases = Math.max(out, into);
  const other = Math.min(out, into);
  return purchases >= 4 && purchases >= Math.max(1, other) * 4 ? "credit" : "chequing";
}

/** One open match only. A number that failed to match must never fall back to a layout. */
export function whose(store: Store, statement: ParsedStatement, layout?: CsvLayout): Whose {
  // Same account shape ledger accepts, without importing ledger (this module's kind heuristic also runs in the
  // readers' worker, which must not gain any runtime dependency on the vault or on the page).
  const all = store.list("account").filter((value) => !value.mergedInto && (value.kind === "chequing" || value.kind === "savings" || value.kind === "credit")
    && typeof value.currency === "string" && typeof value.name === "string") as unknown as Account[];
  const { wallet } = statement.account;
  const open = all.filter((account) => !account.closed && account.wallet === wallet);
  if (wallet) {
    // (a payment app: there is one account of it in a currency, and its name says so)
    const same = open.filter((account) => account.currency === statement.account.currency);
    if (same.length === 1) return { to: "existing", account: same[0]!, because: "number" };
  } else if (statement.account.last4) {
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
  const label = wallet ? WALLET[wallet] : { credit: "Credit card", chequing: "Chequing", savings: "Savings" }[kind];
  const base = `${statement.institution ? `${statement.institution} ${label.toLowerCase()}` : label}${statement.account.last4 ? ` ·${statement.account.last4}` : ""}`;
  let n = statement.institution || statement.account.last4 || wallet ? 0 : 1;
  let name = `${base}${n ? ` ${n}` : ""}`;
  while (all.some((account) => plain(account.name) === plain(name))) name = `${base} ${++n}`;
  return { to: "new", because: statement.account.kind ? "file" : "guess", account: {
    name, kind, currency: statement.account.currency || "CAD", ...(wallet ? { wallet } : {}),
    ...(statement.institution ? { institution: statement.institution } : {}),
    ...(statement.account.last4 ? { last4: statement.account.last4 } : {}),
  } };
}
