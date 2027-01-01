/** File-first account suggestions. Nothing is written until ledger.save confirms the preview. */
import { dayNumber, isDay } from "../core/dates";
import { LONGEST } from "../core/dedupe";
import { plain } from "../core/marks";
import { unconfirmed, type Account, type AccountKind, type CsvLayout, type ParsedStatement, type Wallet } from "../core/model";
import { anyones, linesOfEach, PAID, savings, whoPays, wordsOf } from "../core/kinds";
import type { Value } from "../vault/records";
import type { Store } from "../vault/sync";
import type { Table } from "./importing";
import { sameLayout } from "./layouts";
import { onceFor } from "./once";

/**
 * `balance`: the statement carries on from one of the account's (`carriesOn`), or has the balance that one closed with on
 * its day; `lines`: the account has its lines of the days they share, or lines like them (`signOf`). `guess`: the file
 * does not say what kind of account it is (no CSV does); `unsure`: it does, and the vault has one it may be, which neither
 * a number nor a balance settles; `renewed`: its number is new, and yet it carries on from an account that goes by
 * another: a card lost and replaced, most likely. `maybe`: the accounts it may be, for the person to say.
 */
export type Whose =
  | { to: "existing"; account: Account; because: "number" | "layout" | "balance" | "lines" }
  | { to: "new"; account: Omit<Account, "id">; because: "file" | "guess" | "unsure" | "renewed"; maybe?: Account[] };

const WALLET: Record<Wallet, string> = { cash: "Cash", alipay: "Alipay", wechat: "WeChat Pay" };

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
  const { banked, carded } = linesOfEach(words), pays = whoPays(lines.map((line, i) => ({ words: words[i]!, amount: line.amount })));
  if (pays) return pays === "card" ? "credit" : "chequing";
  if (banked > carded) return "chequing";
  if (table?.names?.some((name) => /^(?:(?:credit )?card (?:number|no|#)|numero de carte|卡号|信用卡号)$/.test(plain(name)))) return "credit";
  if (carded > 0 || words.some((word) => PAID.test(word))) return "credit";
  // Before inference, exports may use either sign for purchases.
  const purchases = Math.max(out, into);
  const other = Math.min(out, into);
  return purchases >= 4 && purchases >= Math.max(1, other) * 4 ? "credit" : "chequing";
}

/** The days two statements one after the other can lie apart; and those the first line can come after them, where a file names no period. */
const NEAR = 4, LOOSE = 31;
/** A balance that is a whole number of these (cents) is a round one; and an amount, of these: many an account puts by 50.00. */
const ROUND = 1_000, ROUND_SUM = 5_000;

/**
 * Is it a statement of the account this one is of? It carries on from it, opening with exactly what it closed with, the
 * day after its last or soon after; or leads up to it; or is it, once more. Two accounts with the same balance to the
 * cent on the same day are next to unheard of, so this tells the account of a file that names no number, or a new one: a
 * card that was lost and replaced. Unless it is nothing, or a round sum: two savings accounts can both hold 1,000.00.
 */
export function carriesOn(statement: ParsedStatement, one: Value): boolean {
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

/** The days at the end of what a file covers that can have got lines since; how far apart one line's day can be in two exports; and how far a line is from days that are covered when it is of others. */
const SETTLES = 5, SHIFTS = 3, BEYOND = 7;

/** What an account holds, as `signOf` asks for it: gathered once, for all the files that are asked about (once.ts). */
export type Held = {
  lines: readonly { posted: string; amount: number; description: string; memo?: string; importId?: string }[];
  imports: readonly Value[];
  files: readonly { from: string; to: string; opening?: number; closing?: number }[];
  card: boolean;
  /** the days of its lines, by their amount (a card's file read without its kind can have its signs the other way round) */
  days: ReadonlyMap<number, readonly number[]>;
  words: ReadonlySet<string>;
  puts: boolean;
  /** What the phone wrote down of it that no statement has told of yet (heard.ts): the day and the amount of each. */
  heard: readonly { day: number; amount: number }[];
};
export const heldBy = (store: Store, account: Account): Held => onceFor(store, `held ${account.id}`, () => {
  let its: readonly Held["lines"][number][] = onceFor(store, "held", () => {
    const by = new Map<unknown, Held["lines"][number][]>();
    for (const line of store.list("txn")) { const at = by.get(line.account); if (at) at.push(line as unknown as Held["lines"][number]); else by.set(line.account, [line as unknown as Held["lines"][number]]); }
    return by;
  }).get(account.id) ?? [];
  const heard = its.filter(unconfirmed).map(({ posted, amount }) => ({ day: dayNumber(posted), amount }));
  if (heard.length) its = its.filter((line) => !unconfirmed(line));
  const card = account.kind === "credit", days = new Map<number, number[]>(), words = new Set(its.map(wordsOf)), imports = store.list("import").filter((one) => one.account === account.id);
  for (const line of its) {
    const size = card ? Math.abs(line.amount) : line.amount, at = days.get(size);
    if (at) at.push(dayNumber(line.posted));
    else days.set(size, [dayNumber(line.posted)]);
  }
  return { lines: its, imports, card, days, words, heard, puts: [...words].every(anyones),
    files: imports.flatMap(({ from, to, opening, closing }) => (isDay(from) && isDay(to) ? [{ from, to, ...(typeof opening === "number" ? { opening } : {}), ...(typeof closing === "number" ? { closing } : {}) }] : [])) };
});

/**
 * What an account has to say of whether a file that names none is its own. Two accounts at one bank have exports that look
 * the same, and a file of the second must not go into the first.
 *
 * `same`: of the days both cover it has the file's lines, or its balances; or the file carries on from it. `other`: it has other lines for them, or others
 * of both. `unlike`: something does not agree that a line which came in late could account for, or the file is for no
 * other days than the account has already. Null: nothing says so either way. `gap`: it opens with another balance than the
 * account's file of the days before it closed with, or closes with another than the one of the days after it opened with. `seen`: how many of the file's lines (0 to 1) are worded like one the
 * account has; `telling`: how many of them no savings account has (a shop, pay). `puts`: the account has only lines that
 * any savings account can have; `files`: how many brought them; `empty`: it has none.
 */
export type Sign = { is: "same" | "other" | "unlike" | null; by?: "balance" | "lines"; gap: boolean; seen: number; telling: number; puts: boolean; files: number; empty: boolean };
export function signOf(book: Held, statement: ParsedStatement): Sign {
  const { lines: held, files, card, days } = book, lines = statement.lines, left = new Map<number, number[]>();
  // the file's lines on days a file of the account's covers, and those of them the account has too, each for one
  const count = { both: 0, shared: 0, late: 0, odd: 0 };
  for (const line of lines) {
    if (!files.some((one) => line.posted >= one.from && line.posted <= one.to)) continue;
    const day = dayNumber(line.posted), size = card ? Math.abs(line.amount) : line.amount, of = left.get(size) ?? [...(days.get(size) ?? [])], at = of.findIndex((other) => Math.abs(other - day) <= SHIFTS);
    left.set(size, at >= 0 ? of.filter((_, i) => i !== at) : of);
    count.both++;
    if (at >= 0) { count.shared++; if (line.amount % ROUND_SUM !== 0) count.odd++; }
    else if (!files.some((one) => line.posted >= one.from && day <= dayNumber(one.to) - SETTLES)) count.late++;
  }
  // the balance at the end of a day both cover: what the account's file closed with, less what came after that day
  let gap = false;
  const has = { agree: 0, differ: 0 }, on = [...new Set(lines.map((line) => line.posted))].sort();
  if (!card && on.length && lines.every((line) => line.balance !== undefined)) for (const { from, to, opening, closing } of files) {
    // (what the file closes with is what one from the next days on opened with)
    if (on.at(-1)! < from && dayNumber(from) - dayNumber(on.at(-1)!) <= SETTLES + 1 && statement.closing !== undefined && opening !== undefined && statement.closing !== opening) gap = true;
    if (closing === undefined) continue;
    for (const day of on) {
      if (day < from || day > to) continue;
      const then = held.reduce((left, t) => (t.posted > day && t.posted <= to ? left - t.amount : left), closing);
      if (!lines.some((line) => line.posted === day && line.balance === then)) has.differ++;
      else if (then % ROUND !== 0) has.agree++;
    }
    // (or the one that a file from the next days on opens with)
    if (on[0]! > to && dayNumber(on[0]!) - dayNumber(to) <= SETTLES + 1 && statement.opening !== undefined && statement.opening !== closing) gap = true;
  }
  const like = lines.map(wordsOf).filter((words) => book.words.has(words));
  const say = (is: Sign["is"], by?: Sign["by"]): Sign => ({ is, ...(by ? { by } : {}), gap, seen: like.length / Math.max(1, lines.length), telling: like.filter((words) => !anyones(words)).length,
    puts: book.puts, files: files.length, empty: held.length === 0 });
  // (and the account's lines of days inside the file's own, which the file would have)
  const inside = held.filter((t) => t.posted > on[0]! && t.posted < on.at(-1)!).length;
  const { both, shared, late, odd } = count, sure = both - late;
  if (has.agree > has.differ || book.imports.some((one) => carriesOn(statement, one))) return say("same", "balance");
  // What the phone wrote down of these days as it was paid is in the file, most of it, or the file is of another account.
  // (Not what came last, which the bank may not have put in yet.)
  const first = dayNumber(on[0] ?? "1970-01-01"), last = dayNumber(on.at(-1) ?? "1970-01-01"), told = book.heard.filter((one) => one.day >= first && one.day <= last - SETTLES), free = told.length ? lines.map((line) => ({ size: Math.abs(line.amount), day: dayNumber(line.posted) })) : [];
  const there = told.filter((one) => {
    const at = free.findIndex((line) => line.size === Math.abs(one.amount) && line.day >= one.day - 1 && line.day - one.day <= LONGEST);
    if (at >= 0) free.splice(at, 1);
    return at >= 0;
  }).length;
  if ((shared >= 3 && shared * 4 >= sure * 3) || (odd > 0 && shared === both) || (there >= 3 && there * 5 >= told.length * 3)) return say("same", "lines");
  if (told.length >= 5 && there * 5 < told.length) return say("other");
  if ((sure >= 2 && shared * 4 < sure) || (!shared && (inside >= 3 || (has.differ >= 2 && !has.agree)))) return say("other");
  const further = !files.length || on.some((day) => files.every((one) => dayNumber(day) - dayNumber(one.to) >= BEYOND || dayNumber(one.from) - dayNumber(day) >= BEYOND));
  return say(has.differ > has.agree || (both + inside > 0 && !shared) || !further ? "unlike" : null);
}

/** The layout a file of this account's is kept with: its own, or that of one put into it (src/app/relationships.ts). */
export const laidOut = (account: Account & { layout?: unknown }, layout: CsvLayout): CsvLayout | undefined =>
  [account.layout, ...(Array.isArray(account.layouts) ? account.layouts : [])].find((kept) => sameLayout(kept, layout)) as CsvLayout | undefined;

/**
 * The statement as it reads in the layout kept with an account. A file can leave open which number is the day and which
 * sign is money out; the person has said it for this account, and to be compared with its lines the file is read so too.
 */
export function readAs(statement: ParsedStatement, read: CsvLayout, kept: CsvLayout): ParsedStatement {
  const swap = read.dateStyle !== kept.dateStyle && [read, kept].every(({ dateStyle }) => dateStyle === "DMY" || dateStyle === "MDY");
  const turn = read.amount.kind === "signed" ? kept.amount.kind === "signed" && read.amount.out !== kept.amount.out : read.amount.kind === "split" && kept.amount.kind === "split" && read.amount.out === kept.amount.in;
  if (!swap && !turn) return statement;
  const day = (posted: string): string => { const [year, month, date] = posted.split("-") as [string, string, string]; return swap && Number(date) <= 12 ? `${year}-${date}-${month}` : posted; };
  // (what it opens and closes with went by the first reading: the balance on each line still says enough)
  return { ...statement, opening: undefined, closing: undefined, lines: statement.lines.map((line) => ({ ...line, posted: day(line.posted), amount: turn ? -line.amount : line.amount })) };
}

/**
 * Of the accounts whose files are laid out as this one is: the one it is of, or those it may be (`several`), and those it
 * cannot be (`not`). `crowd`: it came with files of another account laid out the same (kin.ts), and only its lines and
 * balances count.
 */
function amongAlike(store: Store, statement: ParsedStatement, layout: CsvLayout, found: readonly Account[], crowd: boolean): { is?: Account; because?: "layout" | "balance" | "lines"; several: readonly Account[]; not: readonly Account[] } {
  const signs = found.map((account) => ({ account, ...signOf(heldBy(store, account), readAs(statement, layout, laidOut(account, layout) ?? layout)) }));
  const not = signs.filter((one) => one.is === "other").map((one) => one.account), same = signs.filter((one) => one.is === "same");
  if (same.length === 1) return { is: same[0]!.account, because: found.length === 1 ? "layout" : same[0]!.by!, several: [], not };
  if (same.length > 1) return { several: same.map((one) => one.account), not };
  // else the one whose lines are worded like the file's, and no other's are. (Where it is the only one laid out so, lines
  // that came in between two files, and are in neither, are likelier than a second account with the same shops.)
  const left = signs.filter((one) => one.is !== "other").sort((a, b) => b.seen - a.seen), open = left.filter((one) => one.is === null && (!one.gap || (found.length === 1 && one.seen >= 0.5))), [first] = open;
  if (crowd) return { several: left.map((one) => one.account), not };
  // (new shops are no reason to doubt it; only a savings account's lines in a file laid out as a chequing account's are)
  const any = statement.lines.every((line) => anyones(wordsOf(line)));
  if (first && found.length === 1 && (first.empty || first.seen > 0 || (!any && !first.puts))) return { is: first.account, because: "layout", several: [], not };
  // (money put in and what the bank paid for it tell a savings account from another kind, and not from another one)
  // (and where both say their balances, one that carries on from it would have said so)
  const balances = statement.closing !== undefined && first !== undefined && heldBy(store, first.account).files.some((one) => one.closing !== undefined);
  if (first && found.length > 1 && first.seen >= 0.5 && left.every((one) => one === first || (one.seen * 3 <= first.seen && (first.telling > 1 || !one.puts))) && (first.telling > 1 || (first.files > 1 && !(balances && statement.lines.length < 3)))) return { is: first.account, because: "lines", several: [], not };
  return { several: left.map((one) => one.account), not };
}

/** Can the currency a file was read in be only what most are in? A bank's OFX says it; a CSV or a PDF that names another is in that one. */
const saysNoCurrency = (statement: ParsedStatement): boolean => statement.parser !== "ofx" && statement.account.currency === "CAD" && !statement.account.wallet;

/**
 * One open match only. A number that failed to match must never fall back to a layout. After the numbers accounts go by
 * come those of files the person put into one (`number` on an import; undone, it is forgotten), then the balances.
 * `crowd`: see `amongAlike`.
 */
export function whose(store: Store, statement: ParsedStatement, layout?: CsvLayout, crowd = false): Whose {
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
  /** Accounts that have other lines for its days (`signOf`): it is none of theirs. */
  let not: readonly Account[] = [];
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
    // (most files say no currency, and are read as Canadian dollars: the account in another one that has this very number is it)
    const abroad = found.length || learnt.length || !saysNoCurrency(statement) ? [] : open.filter((account) => account.currency !== "CAD" && account.last4 === last4 && (!told || (account.kind === "credit") === (told === "credit")) && (!said || bankOf(account) === null || bankOf(account) === said));
    if (abroad.length === 1) return { to: "existing", account: abroad[0]!, because: "number" };
    several = found.length ? found : learnt;
  } else if (statement.parser === "csv" && layout) {
    const alike = amongAlike(store, statement, layout, open.filter((account) => laidOut(account, layout) && (account.currency === statement.account.currency || saysNoCurrency(statement))), crowd);
    if (alike.is) return { to: "existing", account: alike.is, because: alike.because! };
    several = alike.several;
    not = alike.not;
  }
  const numbered = (account: Account): boolean => !!account.last4 || having([account], (one) => !!one.number).length > 0;
  const carried = wallet ? [] : having((several.length ? several : fits).filter((account) => !not.includes(account)), (one) => carriesOn(statement, one));
  const renewed = carried.length === 1 && !!last4 && !several.length && !otherKind.includes(carried[0]!) && numbered(carried[0]!);
  if (carried.length === 1 && !renewed) return { to: "existing", account: carried[0]!, because: "balance" };
  // Laid out as none is, or of a number none has: the account that has its lines already, from another kind of file; and
  // those that have other lines for its days are not it.
  if (!wallet && !carried.length && !several.length && !otherKind.length) {
    const signs = fits.filter((account) => !not.includes(account) && !(last4 && numbered(account))).map((account) => ({ account, ...signOf(heldBy(store, account), statement) })), own = signs.filter((one) => one.is === "same");
    if (own.length === 1) return { to: "existing", account: own[0]!.account, because: own[0]!.by! };
    not = [...not, ...signs.filter((one) => one.is === "other").map((one) => one.account)];
  }
  const guess = statement.account.kind ?? kindOfCsv(statement), kind = guess === "chequing" && (statement.parser === "csv" || !statement.account.kind) && savings(statement) ? "savings" : guess;
  // (cards are many, and each statement of one has its number: a new number is a new card. Of bank accounts most people
  // have one or two, and one kept from files that named no number may well be this one)
  const maybe = renewed ? carried : wallet ? [] : otherKind.length ? [...otherKind] : several.length ? several.filter((account) => (account.kind === "credit") === (kind === "credit"))
    // (nor has one that only the phone has told of had a statement to say its number)
    : fits.filter((account) => !not.includes(account) && account.kind === kind && (!last4 || (!numbered(account) && (kind !== "credit" || (!!account.heard?.length && !having([account], () => true).length)))));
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
