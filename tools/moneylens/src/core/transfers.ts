/**
 * Moves between the user's own accounts (ACC-4): a transfer from chequing to savings, a payment
 * from chequing to a credit card. Each is two lines, one out of an account and one into another,
 * for the same amount a few days apart. Paired, they are left out of spending and income, because
 * no money was spent or earned.
 *
 * Pairing is cautious. The amounts must be equal, the accounts different and in the same currency,
 * the days close, and at least one of the two lines must read like a move (its wording, or the
 * bank's own type for it). When both read like one the pair is `sure` and can be applied without
 * asking; when only one does it is a suggestion for the user to confirm. Two lines that merely
 * share an amount are never paired. A payment's words (PAYMENT, THANK YOU) make a pair sure only
 * when the money goes into a card: a bill paid from one account and pay that came into another,
 * the same amount, are two things (DeepSeek's review, 2026-12-12), so between two accounts that are
 * not cards both lines must read like a transfer for it.
 *
 * Each line goes in one pair at most, the closest days first (`pairMoves`). That can leave out a
 * pair a different choice would have made (four lines of one amount in a few days); it is kept so,
 * because the closest days are the likeliest pair, and a pair left out is only counted as spent and
 * earned, where a wrong one would hide both.
 */
import { dayNumber, type Day } from "./dates";
import type { AccountKind } from "./model";
import { fold } from "./text";

export type Leg = { id: string; account: string; posted: Day; amount: number; description: string; memo?: string; type?: string; pair?: string; unpaired?: boolean; notWith?: readonly string[] };

export type Pairing = {
  /** The line that left an account, and the line that arrived in another. */
  out: string;
  in: string;
  /** Days between the two posting days. */
  days: number;
  kind: "transfer" | "card-payment";
  /** Both lines read like a move. */
  sure: boolean;
};

const MOVE_WORDS =
  /(?:^| )(?:TRANSFER|TRANSFERT|TRANSFERS|TFR|TRF|XFER|XFR|E TRANSFER|E TFR|ETRANSFER|ETFR|ETRF|VIREMENT|PAYMENT|PAIEMENT|PYMT|PMT|PAYT|THANK YOU|MERCI)(?: |$)/;
const MOVE_TYPES = new Set(["XFER", "PAYMENT"]);
/** The words of a transfer, not of a payment: the ones that make a pair between two accounts that are not cards sure. */
const TRANSFER_WORDS = /(?:^| )(?:TRANSFER|TRANSFERT|TRANSFERS|TFR|TRF|XFER|XFR|E TRANSFER|E TFR|ETRANSFER|ETFR|ETRF|VIREMENT)(?: |$)/;

/** "Electronic funds transfer" before what was done with it is how a bill is paid, or pay: no transfer of the person's own. */
const BY_TRANSFER = /(^| )(?:ELECTRONIC )?FUNDS TRANSFER (?=(?:PAY|PAYROLL|PAYMENT|PRE|PREAUTHORIZED|DEBIT|CREDIT|DEPOSIT) )/;
const hayOf = (line: { description: string; memo?: string }): string => `${fold(`${line.description} ${line.memo ?? ""}`)} `.replace(BY_TRANSFER, "$1");

/** Does this line read like a move between accounts or a card payment? */
export function looksLikeMove(line: { description: string; memo?: string; type?: string }): boolean {
  return (!!line.type && MOVE_TYPES.has(line.type)) || MOVE_WORDS.test(hayOf(line));
}

/** Does it read like a transfer, not only a payment (the bank's type XFER, or a transfer's words)? */
function readsAsTransfer(line: { description: string; memo?: string; type?: string }): boolean {
  return line.type === "XFER" || TRANSFER_WORDS.test(hayOf(line));
}

/**
 * Finds the pairs among lines not yet paired. `accounts` gives each account's kind and currency.
 * Each line is used at most once: sure pairs first, then the closest days.
 */
export function pairMoves(legs: readonly Leg[], accounts: Readonly<Record<string, { kind: AccountKind; currency: string }>>, options: { window?: number } = {}): Pairing[] {
  const window = options.window ?? 5;
  const free = legs.filter((l) => !l.pair && !l.unpaired && l.amount !== 0 && accounts[l.account]);
  const ins = new Map<string, Leg[]>();
  for (const l of free) {
    if (l.amount <= 0) continue;
    const key = `${accounts[l.account]!.currency}|${l.amount}`;
    const list = ins.get(key);
    if (list) list.push(l);
    else ins.set(key, [l]);
  }
  for (const bucket of ins.values()) bucket.sort((a, b) => a.posted.localeCompare(b.posted));
  const candidates: (Pairing & { at: Day })[] = [];
  for (const out of free) {
    if (out.amount >= 0) continue;
    const from = accounts[out.account]!;
    const outMove = looksLikeMove(out);
    const bucket = ins.get(`${from.currency}|${-out.amount}`);
    if (!bucket) continue;
    const day = dayNumber(out.posted);
    let low = 0, high = bucket.length;
    while (low < high) {
      const mid = (low + high) >>> 1;
      if (dayNumber(bucket[mid]!.posted) < day - window) low = mid + 1;
      else high = mid;
    }
    for (let i = low; i < bucket.length; i++) {
      const into = bucket[i]!;
      const delta = dayNumber(into.posted) - day;
      if (delta > window) break;
      if (into.account === out.account) continue;
      // (the person said these two are not one move: either line saying so is enough)
      if (out.notWith?.includes(into.id) || into.notWith?.includes(out.id)) continue;
      const days = Math.abs(delta);
      if (days > window) continue;
      const inMove = looksLikeMove(into);
      if (!outMove && !inMove) continue;
      // (a card payment is money into the card; money out of one, a cash advance, is a transfer)
      const card = accounts[into.account]!.kind === "credit";
      const sure = outMove && inMove && (card || (readsAsTransfer(out) && readsAsTransfer(into)));
      candidates.push({ out: out.id, in: into.id, days, kind: card ? "card-payment" : "transfer", sure, at: out.posted });
    }
  }
  candidates.sort((a, b) => Number(b.sure) - Number(a.sure) || a.days - b.days || (a.at < b.at ? -1 : a.at > b.at ? 1 : 0) || (a.out < b.out ? -1 : a.out > b.out ? 1 : 0) || (a.in < b.in ? -1 : a.in > b.in ? 1 : 0));
  const used = new Set<string>();
  const pairs: Pairing[] = [];
  for (const { at: _at, ...pair } of candidates) {
    if (used.has(pair.out) || used.has(pair.in)) continue;
    used.add(pair.out);
    used.add(pair.in);
    pairs.push(pair);
  }
  return pairs;
}
