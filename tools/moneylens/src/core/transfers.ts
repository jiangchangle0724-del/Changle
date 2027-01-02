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
 * What a line says of the other side comes before how near its day is (`likely`): an account's last
 * digits, a card or an account named. And some say that they are no such pair at all: money sent by
 * e-transfer pays no card and arrives as an e-transfer, and what is bought with a card is a purchase,
 * whatever the shop calls it. Nor is the person asked about a line that is known to be something else
 * (`known`): a shop, a bill, pay.
 *
 * What the person once said of two lines holds for the next two with the same words (`told`): a move
 * that comes back each month is asked about once.
 *
 * A line the person says pays a card (`card`) is looked for on one: the same amount coming into it, up to ten days on, is
 * that payment whatever either side is worded like, unless it says that a shop gave it back.
 *
 * Each line goes in one pair at most, the sure ones first, then the likeliest, then the closest days
 * (`pairMoves`). That can leave out a pair a different choice would have made (four lines of one amount
 * in a few days); it is kept so, because a pair left out is only counted as spent and earned, where a
 * wrong one would hide both.
 */
import { dayNumber, type Day } from "./dates";
import { betweenOwn, isETransfer, namesACard, paysACard, said } from "./how";
import type { AccountKind } from "./model";
import { fold } from "./text";

/** `known`: what the line is for is known, and it is no move: never asked about. `card`: the person says that it pays a card. */
export type Leg = { id: string; account: string; posted: Day; amount: number; description: string; memo?: string; type?: string; pair?: string; unpaired?: boolean; notWith?: readonly string[]; known?: boolean; card?: boolean };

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
  /(?:^| )(?:TRANSFER|TRANSFERT|TRANSFERS|TFR|TRF|TRSF|XFER|XFR|TF(?= \d)|ETRANSFER|ETFR|ETRF|ETRNSFR|EMT|VIREMENT|PAYMENT|PAIEMENT|PYMT|PMT|PAYT|THANK YOU|MERCI)(?: |$)/;
const MOVE_TYPES = new Set(["XFER", "PAYMENT"]);
/** The words of a transfer, not of a payment: the ones that make a pair between two accounts that are not cards sure. */
const TRANSFER_WORDS = /(?:^| )(?:TRANSFER|TRANSFERT|TRANSFERS|TFR|TRF|TRSF|XFER|XFR|TF(?= \d)|ETRANSFER|ETFR|ETRF|ETRNSFR|EMT|VIREMENT)(?: |$)/;

/** "Electronic funds transfer" before what was done with it is how a bill is paid, or pay: no transfer of the person's own. */
const BY_TRANSFER = /(^| )(?:ELECTRONIC )?FUNDS TRANSFER (?=(?:PAY|PAYROLL|PAYMENT|PRE|PREAUTHORIZED|DEBIT|CREDIT|DEPOSIT) )/;
const hayOf = (line: { description: string; memo?: string }): string => `${fold(`${line.description} ${line.memo ?? ""}`)} `.replace(BY_TRANSFER, "$1");

/** Does this line read like a move between accounts or a card payment? */
export function looksLikeMove(line: { description: string; memo?: string; type?: string }): boolean {
  const hay = hayOf(line);
  return (!!line.type && MOVE_TYPES.has(line.type)) || MOVE_WORDS.test(hay) || paysACard(` ${hay}`);
}

/** Does it read like a transfer, not only a payment (the bank's type XFER, or a transfer's words)? */
function readsAsTransfer(line: { description: string; memo?: string; type?: string }): boolean {
  return line.type === "XFER" || TRANSFER_WORDS.test(hayOf(line));
}

/** An account as pairing needs it: `last4` and `also`, the digits its numbers end in. */
type Side = { kind: AccountKind; currency: string; last4?: string; also?: readonly string[] };
/** Does this wording have a number that ends in the last digits of that account? */
export const numbered = (hay: string, account: Pick<Side, "last4" | "also">): boolean => [account.last4, ...(account.also ?? [])].some((n) => n !== undefined && n.length === 4 && hay.includes(`${n} `));
/** Whom an e-transfer went to or came from: the words of it that can be a name's. */
const nameIn = (line: Leg): string[] => fold(said(line.description).who).split(" ").filter((word) => word.length > 2 && !/\d/.test(word));
/** Do these two e-transfers name two people? Their own bank and a friend's can both be how the person is called there. */
const strangers = (out: Leg, into: Leg): boolean => {
  const whom = nameIn(out), who = nameIn(into);
  return whom.length > 0 && who.length > 0 && !whom.some((word) => who.includes(word));
};
/** Cash from a card is a move of the person's own; anything else that leaves one, but by a transfer, is a purchase. */
const ADVANCE = / (?:CASH ADVANCE|AVANCE DE FONDS) /;
/** Bought, or given back by a shop. */
const BOUGHT = / (?:PURCHASE|ACHAT|REFUND|RETURN|REVERSAL|REMBOURSEMENT|CASHBACK|CASH BACK) /;

/**
 * How likely it is, by what the two lines say, that they are one move: from 0, the likeliest, to 3, where they name two
 * people, so that it is never sure. Null when they say that they are not one. `out` left its account, `into` arrived in
 * another; `left` and `came` are their words.
 */
function likely(out: Leg, into: Leg, from: Side, to: Side, left: string, came: string): number | null {
  const sent = isETransfer(left), card = to.kind === "credit";
  if (out.card) return card ? numbered(left, to) || numbered(came, from) ? 0 : 1 : null;
  if (sent !== isETransfer(came) || (sent && card) || (!card && namesACard(left))) return null;
  if (from.kind === "credit" && !readsAsTransfer(out) && !ADVANCE.test(left) && !paysACard(left)) return null;
  if (sent && strangers(out, into)) return 3;
  if (numbered(left, to) || numbered(came, from)) return 0;
  return (card ? namesACard(left) || betweenOwn(left) : betweenOwn(left) && betweenOwn(came)) ? 1 : 2;
}

/** How often two lines worded like these two were one move, and how often the person said that they were not. */
export type Told = { yes: number; no: number };

/**
 * Finds the pairs among lines not yet paired. `accounts` gives each account's kind and currency, and its last digits.
 * Each line is used at most once: sure pairs first, then the likeliest by what they say, then the closest days.
 * `told`: what was said before of two lines with these words.
 */
export function pairMoves(legs: readonly Leg[], accounts: Readonly<Record<string, Side>>, options: { window?: number; told?: (out: Leg, into: Leg) => Told | undefined } = {}): Pairing[] {
  const window = options.window ?? 5, late = Math.max(window, 10);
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
  const candidates: (Pairing & { at: Day; rank: number })[] = [];
  for (const out of free) {
    if (out.amount >= 0) continue;
    const from = accounts[out.account]!;
    const outMove = out.card || looksLikeMove(out), within = out.card ? late : window;
    const bucket = ins.get(`${from.currency}|${-out.amount}`);
    if (!bucket) continue;
    const day = dayNumber(out.posted), left = ` ${hayOf(out)}`;
    let low = 0, high = bucket.length;
    while (low < high) {
      const mid = (low + high) >>> 1;
      if (dayNumber(bucket[mid]!.posted) < day - window) low = mid + 1;
      else high = mid;
    }
    for (let i = low; i < bucket.length; i++) {
      const into = bucket[i]!;
      const delta = dayNumber(into.posted) - day;
      if (delta > within) break;
      if (into.account === out.account) continue;
      // (the person said these two are not one move: either line saying so is enough)
      if (out.notWith?.includes(into.id) || into.notWith?.includes(out.id)) continue;
      const days = Math.abs(delta);
      const inMove = looksLikeMove(into);
      if (!outMove && !inMove) continue;
      const to = accounts[into.account]!, came = ` ${hayOf(into)}`, rank = likely(out, into, from, to, left, came);
      if (rank === null) continue;
      // (a card payment is money into the card; money out of one, a cash advance, is a transfer)
      const card = to.kind === "credit", was = options.told?.(out, into);
      const both = outMove && (inMove || (!!out.card && !BOUGHT.test(came))) && rank < 3 && (card || (readsAsTransfer(out) && readsAsTransfer(into)));
      const sure = !was?.no && (both || !!was?.yes);
      // (asked about only if it could be one: what neither was for is known, and it was not said twice that it is none)
      if (!sure && (out.known || into.known || BOUGHT.test(left) || BOUGHT.test(came) || (!both && !was?.yes && (was?.no ?? 0) > 1))) continue;
      candidates.push({ out: out.id, in: into.id, days, kind: card ? "card-payment" : "transfer", sure, rank, at: out.posted });
    }
  }
  candidates.sort((a, b) => Number(b.sure) - Number(a.sure) || a.rank - b.rank || a.days - b.days || (a.at < b.at ? -1 : a.at > b.at ? 1 : 0) || (a.out < b.out ? -1 : a.out > b.out ? 1 : 0) || (a.in < b.in ? -1 : a.in > b.in ? 1 : 0));
  const used = new Set<string>();
  const pairs: Pairing[] = [];
  for (const { at: _at, rank: _rank, ...pair } of candidates) {
    if (used.has(pair.out) || used.has(pair.in)) continue;
    used.add(pair.out);
    used.add(pair.in);
    pairs.push(pair);
  }
  return pairs;
}
