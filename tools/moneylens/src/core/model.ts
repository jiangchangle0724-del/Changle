/**
 * The shapes MoneyLens works with. Two stages:
 *
 * - what a parser reads out of one file (`ParsedStatement`, `ParsedLine`): nothing has an
 *   identifier yet, nothing is saved, and the user sees it as a preview first (IMP-6);
 * - what is kept in the vault once the user confirms (`Account`, `Txn`, `ImportRecord`).
 *
 * Amounts are whole numbers of the currency's smallest unit; positive is money into the account
 * (money.ts). Days are "YYYY-MM-DD" (dates.ts).
 */
import type { DateStyle, Day } from "./dates";

/** The account types of the first release (IN-3). */
export type AccountKind = "chequing" | "savings" | "credit";
/**
 * Money that is not at a bank (Steve, 24 December 2026): cash, or a payment app's own account. Kept as a chequing account
 * with this beside its kind, so that a version of the app that knows of none still reads it and its lines.
 */
export type Wallet = "cash" | "alipay" | "wechat";
export const WALLETS: readonly Wallet[] = ["cash", "alipay", "wechat"];

/** One posted line of a statement, as a parser reads it. */
export type ParsedLine = {
  /** The day it was posted to the account (ACC-5). */
  posted: Day;
  /** The day of the transaction itself, when the statement gives one and it differs. */
  date?: Day;
  /** In the account's currency. Positive: into the account. */
  amount: number;
  /** The statement's wording, tidied, with account and card numbers cut to four digits (IMP-6). */
  description: string;
  /** A second line of wording, when the statement has one. */
  memo?: string;
  /** The statement's own word for the kind of line (OFX: DEBIT, CREDIT, POS, XFER, PAYMENT, FEE…), capitals. */
  type?: string;
  /** What kind of merchant the bank says it is: a card's spending category, or the merchant's trade ("Grocery Stores, Supermarkets"; trade.ts). */
  trade?: string;
  /** The statement's own identifier for the line (OFX FITID). The same line in another file of the same account carries the same one, at banks that keep them stable. */
  ref?: string;
  /** A cheque number. */
  cheque?: string;
  /** A purchase in another currency (ACC-6): that currency, and what the statement prints of the original amount (in that currency's smallest unit) and of the rate. Never worked out here. */
  foreign?: { currency: string; amount?: number; rate?: string };
  /** The account's balance after this line, when the file gives a running balance. */
  balance?: number;
};

/** What went wrong or was left out while reading, as a code. Never a piece of the file (OBS-1). */
export type Warning =
  | "pending-left-out" // lines not posted yet were skipped (ACC-5)
  | "investment-left-out" // an investment account in the file was skipped (IN-3)
  | "lines-left-out" // lines that couldn't be read were skipped; the count is in `unread`
  | "no-closing-balance"
  | "other-currency-lines" // lines in a currency that isn't the account's were kept as printed (IN-4)
  // The two things a CSV file can leave open (anycsv.ts). The preview asks the person, and the answer is kept with the account.
  | "date-order-guessed" // which number in "03/04/2026" is the month was assumed; nothing in the file settles it
  | "sign-guessed" // which amounts are money out was assumed, not read off the file
  | "read-with-doubt"; // some lines were read off a picture with doubt (shots.ts): the preview shows them beside it

/** One account's part of one file. */
export type ParsedStatement = {
  /** The named parser that read it (IMP-3), e.g. "ofx". */
  parser: string;
  /** The institution, when the file names it. */
  institution?: string;
  account: {
    kind?: AccountKind;
    currency: string;
    /** The last four digits of the account or card number. The rest never leaves the parser (IMP-6). */
    last4?: string;
    /** The payment app it is from. */
    wallet?: Wallet;
  };
  /** The period the file says it covers. */
  from?: Day;
  to?: Day;
  /** Balances the file states (ACC-2): before the first line, and after the last one. */
  opening?: number;
  closing?: number;
  /** The day the closing balance is as of. */
  closingAsOf?: Day;
  /** A card's: the day it has to be paid by, and the least that has to be paid, as the statement says (cardbill.ts). */
  due?: Day;
  least?: number;
  /** Posted lines, oldest first. */
  lines: ParsedLine[];
  /** How many lines couldn't be read and were skipped. */
  unread: number;
  /** What the first few of them say, their numbers masked, for the person to look them up by. Shown and let go: never saved, logged or summed up. */
  unreadWords?: string[];
  warnings: Warning[];
  /** How far the lines are from what the file itself says all of them came to (walletfile.ts): 0 when they agree. */
  off?: number;
  /** What the app itself says each month came to, where its pictures show it (shots.ts): what the lines are checked against. */
  months?: MonthSaid[];
};
/** A month's own sums on a payment app's bill, in the smallest unit: what went out and what came in. */
export type MonthSaid = { month: string; out?: number; in?: number };

/** Why a file was refused. Nothing of it is saved (IMP-3, T-11). */
export type ImportError =
  | "empty"
  | "too-big"
  | "not-a-statement" // a photo, a web page with no statement in it, anything that isn't a statement export
  | "locked-sheet" // an Excel workbook that asks for a password before it opens
  | "archive" // a zip that is no workbook, or one that asks for a password: the file in it is what is wanted
  | "pdf-not-yet" // a PDF handed over as bytes: its text has to be taken out first (web/pdf.ts), and is then read by pdfstatement.ts
  | "no-parser" // text, but not a table of dated amounts
  | "layout-unclear" // a table, but which column is the day or the money can't be told: the person says (anycsv.ts)
  | "malformed" // recognized, but it breaks its own format
  | "too-long" // more lines than one file may hold
  | "no-accounts" // a well-formed file with no chequing, savings or credit card account in it
  | "no-lines"; // an account with nothing posted in it

/** What reading a file gives: the statements in it (one per account), or the one reason it was refused. A CSV file also gives the layout it was read with. */
export type ReadResult = { ok: true; statements: ParsedStatement[]; layout?: CsvLayout } | { ok: false; error: ImportError };

/**
 * How one bank's CSV export is laid out: worked out from the file (anycsv.ts), shown to the person
 * in the preview, corrected there if it is wrong (IMP-6), and then kept with the account so that
 * the next file from the same bank is read the same way. Columns count from 0.
 */
export type CsvLayout = {
  delimiter: "," | ";" | "\t" | "|";
  /** How many fields a row of the table has. Rows of another width (a title above it, a total under it) are not part of it. */
  width: number;
  /** Does the table start with a row of column names? */
  header: boolean;
  /** A mark of each of those names (`headerMark`; before marks, the names as the file gave them). A later file whose names differ is not in this layout, and is worked out afresh. */
  names?: string[];
  /** The column of the day a line was posted, and the order its numbers are written in. */
  date: number;
  dateStyle: DateStyle;
  /** The column of the day of the purchase itself, in a file that gives both. */
  bought?: number;
  /** The columns of wording: the first is the description, the others are joined as the memo. */
  description: number[];
  amount: CsvAmount;
  /** The mark before the cents. */
  decimal: "." | ",";
  /** The balance after each line. */
  balance?: number;
  /** The account or card number, in a file that holds more than one account. Only its last four digits are kept. */
  account?: number;
  /** The bank's own word for the kind of account ("Chequing", "Visa"). */
  kind?: number;
  /** The bank's own word for the kind of line. */
  type?: number;
  /** The bank's own word for the kind of merchant. */
  trade?: number;
  /** Says whether a line is posted or still pending (ACC-5). */
  status?: number;
  /** The currency of each line, in a file that states it line by line. */
  currency?: number;
  /** The bank's own identifier for a line, and a cheque number. */
  ref?: number;
  cheque?: number;
};

/** Where a CSV file keeps the money. */
export type CsvAmount =
  /** One column with a sign; `out` says which sign is money out of the account. Some banks give one such column per currency, named for it. */
  | { kind: "signed"; columns: { column: number; currency?: string }[]; out: "minus" | "plus" }
  /** A column for money out and a column for money in. */
  | { kind: "split"; out: number; in: number }
  /** One column without a sign, and a column whose word says which way the line went ("DEBIT", "CR"). */
  | { kind: "marked"; column: number; mark: number };

/** An account the user keeps in MoneyLens. */
export type Account = {
  mergedInto?: string;
  id: string;
  kind: AccountKind;
  currency: string;
  /** The user's own name for it. */
  name: string;
  /** Cash, or a payment app: no bank sends a statement of it, and what it holds is only known when the person says. */
  wallet?: Wallet;
  institution?: string;
  last4?: string;
  /** Other last four digits it goes by: those of accounts the person put into it (a card with a new number, `joinAccounts`). */
  also?: string[];
  /**
   * The CSV layouts of accounts put into it that differ from its own (`joinAccounts`): a statement in any of them,
   * with no account number in it, is still known as this account's (`whose`). Its own layout is kept apart, as before.
   */
  layouts?: CsvLayout[];
  /** Left out of every total (an account the user stopped tracking). */
  closed?: boolean;
  /** A balance the person entered, in signed minor units. Amount and day change together. */
  balance?: { amount: number; on: Day };
  /** Left out of net worth only. Its lines still count towards income and spending. */
  excluded?: boolean;
  /** What the phone's notices call it, as the person has said or two notices of one payment have shown (heard.ts). */
  heard?: string[];
};

/**
 * Where a transaction's category came from (CLS-2), in CLS-1's order of precedence. "pair" is not
 * in CLS-1's list: it is a move between the user's own accounts (ACC-4), which comes right after
 * the user's own choice. Nor is "card": a payment to a credit card, told by its own words (ACC-4),
 * after the user's rules and names. "back" is somebody's part of what the user paid for them too, filed where that is. "kind" is what the statement itself says a payment is for (pay, insurance), before
 * what its merchant usually is.
 */
export type Source = "user" | "pair" | "back" | "rule" | "alias" | "card" | "funds" | "move" | "kind" | "dictionary" | "list" | "ai" | "none";

/** A transaction kept in the vault. */
export type Txn = {
  id: string;
  account: string;
  posted: Day;
  date?: Day;
  amount: number;
  description: string;
  memo?: string;
  type?: string;
  trade?: string;
  ref?: string;
  cheque?: string;
  foreign?: { currency: string; amount?: number; rate?: string };
  /** The import it came with; absent for one the user typed in. */
  importId?: string;
  /** The parser that read it, so two files of the same kind compare like with like (dedupe.ts). */
  parser?: string;
  /** The phone wrote it down as it was paid (heard.ts). With an `importId` beside it, a statement has told of it since. */
  heard?: Heard;
  /** The category the user chose for this one transaction. It wins over everything (CLS-1). */
  category?: string;
  /** A category an AI suggested, kept so it isn't asked for twice. The lowest in precedence. */
  suggested?: { category: string; confidence: number };
  /** The user's word on whether it is one for the year's tax return: what it is there (src/app/taxtime.ts), or "no". */
  tax?: string;
  /** The user's split of this amount over categories. The parts add up to `amount`. */
  splits?: { category: string | null; amount: number; note?: string }[];
  /** The user's word on a trip (src/app/trips.ts): the id of a line of the one this is of too, or "no" for none. */
  trip?: string;
  /** What somebody paid back of a line the user paid for others too: that line's id (src/app/paidback.ts). It is filed where that one is. */
  back?: string;
  /** How much of this payment is to come back, as the user says: what friends owe of it, a return, what work pays for (ACC-11; more than nothing). */
  owed?: number;
  /** The other half of a move between the user's own accounts (ACC-4): that transaction's id. */
  pair?: string;
  /** Written by versions before C46: the user said this is no move at all, so it is never offered or paired again. */
  unpaired?: boolean;
  /**
   * The lines the user said are not this one's other half (answered no to the pair offered, or kept apart a pair):
   * never paired with these, still with another (C46). Both lines name each other, so a pair stays apart while
   * either still does, even if two devices each replaced the list.
   */
  notWith?: string[];
  note?: string;
};

/**
 * What is kept of a payment the phone told of: when its notice came (`at`), and by what the notice called the card or the
 * account (`by`, heard.ts). `about`: it was told in another currency only, and the amount is worked out by that day's rate
 * until a statement says. `was`: how the notice had it, once a statement's own line has taken its place (settle.ts).
 */
export type Heard = { at: number; by: string; about?: true; was?: { posted: Day; amount: number; description: string } };

/**
 * A line the phone wrote down which no statement has told of yet. It counts as any line does, and it says nothing of what
 * the phone did not hear: how far an account is known, and what it holds, go by its statements alone.
 */
export function unconfirmed(line: object): boolean {
  const { importId, heard } = line as { importId?: unknown; heard?: Partial<Heard> | null };
  return importId === undefined && typeof heard?.at === "number";
}

/** One import, kept as history. */
export type ImportRecord = {
  id: string;
  account: string;
  parser: string;
  /** When it was saved (UTC, ISO 8601). */
  at: string;
  from?: Day;
  to?: Day;
  lines: number;
  duplicates: number;
  /** ACC-2: "reconciled", or one of the two reasons for the visible "unreconciled" mark. */
  reconciliation: "reconciled" | "mismatch" | "unchecked";
  opening?: number;
  closing?: number;
  /** A card's: the day it has to be paid by and the least that has to be paid, as its statement says; and whether the person said that it is (src/app/dues.ts). */
  due?: Day;
  least?: number;
  settled?: boolean;
  /** The last four digits its file named, where the account it went into does not go by them, or is of another kind than the file says: the next file with them comes to it (whose.ts). */
  number?: string;
};
