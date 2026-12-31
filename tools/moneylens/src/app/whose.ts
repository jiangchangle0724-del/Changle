/** File-first account suggestions. Nothing is written until ledger.save confirms the preview. */
import { dayNumber, isDay } from "../core/dates";
import { plain } from "../core/marks";
import type { Account, AccountKind, CsvLayout, ParsedStatement, Wallet } from "../core/model";
import type { Value } from "../vault/records";
import type { Store } from "../vault/sync";
import type { Table } from "./importing";
import { sameLayout } from "./layouts";

/**
 * `balance`: the statement carries on from one of the account's (`carriesOn`). `guess`: the file does not say what kind
 * of account it is (no CSV does); `unsure`: it does, and the vault has one it may be, which neither a number nor a balance settles;
 * `renewed`: its number is new, and yet it carries on from an account that goes by another: a card lost and replaced,
 * most likely. `maybe`: the accounts it may be, for the person to say.
 */
export type Whose =
  | { to: "existing"; account: Account; because: "number" | "layout" | "balance" }
  | { to: "new"; account: Omit<Account, "id">; because: "file" | "guess" | "unsure" | "renewed"; maybe?: Account[] };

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

/** The days two statements one after the other can lie apart; and those the first line can come after them, where a file names no period. */
const NEAR = 4, LOOSE = 31;
/** A balance that is a whole number of these (cents) is a round one. */
const ROUND = 1_000;

/**
 * Is it a statement of the account this one is of? It carries on from it, opening with exactly what it closed with, the
 * day after its last or soon after; or leads up to it; or is it, once more. Two accounts with the same balance to the
 * cent on the same day are next to unheard of, so this tells the account of a file that names no number, or a new one: a
 * card that was lost and replaced. Unless it is nothing, or a round sum: two savings accounts can both hold 1,000.00.
 */
function carriesOn(statement: ParsedStatement, one: Value): boolean {
  const { opening, closing } = statement, days = statement.lines.map((line) => line.posted).sort();
  const from = statement.from ?? days[0], to = statement.to ?? statement.closingAsOf ?? days.at(-1);
  /** Does `start` come after `end`, by no more than `most` days? */
  const after = (end: unknown, start: unknown, most: number): boolean => {
    if (!isDay(end) || !isDay(start)) return false;
    const apart = dayNumber(start) - dayNumber(end);
    return apart >= 0 && apart <= most;
  };
  const tells = (balance: number | undefined): boolean => balance !== undefined && balance % ROUND !== 0;
  if (tells(opening) && opening === one.closing && after(one.to, from, statement.from ? NEAR : LOOSE)) return true;
  if (tells(closing) && closing === one.opening && after(to, one.from, statement.to ? NEAR : LOOSE)) return true;
  return (tells(opening) || tells(closing)) && opening === one.opening && closing === one.closing && isDay(from) && from === one.from && to === one.to;
}

/**
 * One open match only. A number that failed to match must never fall back to a layout. After the numbers accounts go by
 * come those of files the person put into one (`number` on an import; undone, it is forgotten), then the balances.
 */
export function whose(store: Store, statement: ParsedStatement, layout?: CsvLayout): Whose {
  // Same account shape ledger accepts, without importing ledger (this module's kind heuristic also runs in the
  // readers' worker, which must not gain any runtime dependency on the vault or on the page).
  const all = store.list("account").filter((value) => !value.mergedInto && (value.kind === "chequing" || value.kind === "savings" || value.kind === "credit")
    && typeof value.currency === "string" && typeof value.name === "string") as unknown as Account[];
  const { wallet, last4, kind: told } = statement.account;
  const open = all.filter((account) => !account.closed && account.wallet === wallet);
  const bankOf = (account: Account): string | null => typeof account.institution === "string" && plain(account.institution) !== "" ? plain(account.institution) : null;
  const said = statement.institution ? plain(statement.institution) : "";
  // Those it can be of at all: in its currency, not another bank's, and a card's where it is a card's. (Which kind of bank
  // account one was made as was often a guess, before more statements said it: chequing or savings rules none out here.)
  const fits = open.filter((account) => (!statement.account.currency || account.currency === statement.account.currency) && (!told || (account.kind === "credit") === (told === "credit"))
    && (!said || bankOf(account) === null || bankOf(account) === said));
  /** Of several, those of just its kind; and of those, the ones of the bank it names. */
  const closest = (of: readonly Account[]): readonly Account[] => [(account: Account) => account.kind === told, (account: Account) => said !== "" && bankOf(account) === said]
    .reduce<readonly Account[]>((left, so) => (left.some(so) ? left.filter(so) : left), of);
  /** Those of `among` with an import that is so. */
  const having = (among: readonly Account[], so: (one: Value) => boolean): Account[] => {
    const ids = new Set(among.length ? store.list("import").filter(so).map((one) => one.account) : []);
    return among.filter((account) => ids.has(account.id));
  };
  /** Where its number or its layout is that of several accounts: those, and the balance is asked which of them. */
  let several: readonly Account[] = [];
  /** Accounts with its number, and of the other kind: made so on a guess, or a member's other account. */
  let otherKind: readonly Account[] = [];
  if (wallet) {
    // (a payment app: there is one account of it in a currency, and its name says so)
    const same = open.filter((account) => account.currency === statement.account.currency);
    if (same.length === 1) return { to: "existing", account: same[0]!, because: "number" };
  } else if (last4) {
    // The number decides; the bank's name only where both the file and the account say one. Most files name no bank
    // (a CSV, many PDFs), and the account made from the first of them has none either: when a named bank was asked
    // for here, every later statement of the same card became a card of its own (the owner's vault, December 2026).
    // (or a number of an account the person put into this one: `also`, src/app/transactions.ts, `joinAccounts`)
    // (a file that names a bank is never an account of another bank's; one that names none goes by the number alone)
    const same = fits.filter((account) => account.last4 === last4 || (Array.isArray(account.also) && account.also.includes(last4)));
    otherKind = same.filter((account) => told && account.kind !== told);
    const found = closest(same.filter((account) => !otherKind.includes(account)));
    if (found.length === 1) return { to: "existing", account: found[0]!, because: "number" };
    const learnt = found.length ? [] : closest(having(fits, (one) => one.number === last4));
    if (learnt.length === 1) return { to: "existing", account: learnt[0]!, because: "number" };
    several = found.length ? found : learnt;
  } else if (statement.parser === "csv" && layout) {
    // (its own layout, or one of an account put into it: `layouts`, src/app/relationships.ts)
    const found = open.filter((account) => sameLayout((account as Account & { layout?: unknown }).layout, layout)
      || (Array.isArray(account.layouts) && account.layouts.some((kept: unknown) => sameLayout(kept, layout))));
    if (found.length === 1) return { to: "existing", account: found[0]!, because: "layout" };
    several = found;
  }
  const numbered = (account: Account): boolean => !!account.last4 || having([account], (one) => !!one.number).length > 0;
  const carried = wallet ? [] : having(several.length ? several : fits, (one) => carriesOn(statement, one));
  const renewed = carried.length === 1 && !!last4 && !several.length && !otherKind.includes(carried[0]!) && numbered(carried[0]!);
  if (carried.length === 1 && !renewed) return { to: "existing", account: carried[0]!, because: "balance" };
  const kind = statement.account.kind ?? kindOfCsv(statement);
  // (cards are many, and each statement of one has its number: a new number is a new card. Of bank accounts most people
  // have one or two, and one kept from files that named no number may well be this one)
  const maybe = renewed ? carried : wallet ? [] : otherKind.length ? [...otherKind] : (several.length ? several : fits).filter((account) => account.kind === kind && (!last4 || several.length > 0 || (kind !== "credit" && !numbered(account))));
  const label = wallet ? WALLET[wallet] : { credit: "Credit card", chequing: "Chequing", savings: "Savings" }[kind];
  const base = `${statement.institution ? `${statement.institution} ${label.toLowerCase()}` : label}${statement.account.last4 ? ` ·${statement.account.last4}` : ""}`;
  let n = statement.institution || statement.account.last4 || wallet ? 0 : 1;
  let name = `${base}${n ? ` ${n}` : ""}`;
  while (all.some((account) => plain(account.name) === plain(name))) name = `${base} ${++n}`;
  // (a CSV's kind is one the reader worked out, `kindOfCsv`: that comes first of what there is to look at)
  const guessed = !statement.account.kind || (statement.parser === "csv" && !wallet);
  return { to: "new", because: renewed ? "renewed" : guessed ? "guess" : maybe.length ? "unsure" : "file", ...(maybe.length ? { maybe } : {}), account: {
    name, kind, currency: statement.account.currency || "CAD", ...(wallet ? { wallet } : {}),
    ...(statement.institution ? { institution: statement.institution } : {}),
    ...(statement.account.last4 ? { last4: statement.account.last4 } : {}),
  } };
}
