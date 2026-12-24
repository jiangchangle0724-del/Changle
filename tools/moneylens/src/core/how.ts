/**
 * How a line's money moved, told apart from whom it went to or came from.
 *
 * A bank's wording often begins with the first, and a number of its own, and only then names the second: "Contactless
 * Interac purchase - 4821 PEARBELL GROCER", "POINT OF SALE - INTERAC RETAIL PURCHASE 000001234567 PEARBELL GROCER",
 * "[DS]PEARBELL GROCER". Another gives the first as the line's description and the second under it, or in the next
 * column: "Point of sale purchase" over "Apos Pearbell Grocer Vancouver BCCA". Taken for the merchant's name, the first
 * is everybody's: a month of shopping is at one "Point of sale", and a category chosen for one bill paid by "Electronic
 * funds transfer" files the pay that came in the same way.
 *
 * No bank is named here (IN-2). The stock phrases are made of few words, the same at all of them: by what means
 * (`MEANS`), what was done (`DONE`), and which way it went (`AFTER`). A run of those at the front is how the money moved;
 * a number after it is the bank's own. One such word by itself can begin a name ("DIRECT ENERGY", "CREDIT UNION",
 * "MOBILE REPAIR"), so it takes two of them, or one with a number, a direction or nothing after it.
 */

import { codeOf } from "./aft";

const set = (words: string): ReadonlySet<string> => new Set(words.split(" "));

/** By what means. */
const MEANS = set(
  "CONTACTLESS TAP FLASH INTERAC IDP VISA MASTERCARD CARD DEB RETAIL INTL INTERNATIONAL ONLINE INTERNET MOBILE TELEPHONE BRANCH BANKING " +
  "ELECTRONIC FUNDS EFT E AUTOMATED AUTOMATIC MACHINE ATM ABM CASH PRE AUTHORIZED AUTHORISED AUTH PREAUTHORIZED PREAUTHORISED PREAUTH PAD " +
  "RECURRING DIRECT PAYROLL SALARY BILL MISC MISCELLANEOUS UTILITY LOAN MORTGAGE RENT RENTAL LEASE PC MB SEND",
);
/** What was done. */
const DONE = set(
  "PURCHASE PURCHASES PAYMENT PAYMENTS PYMT PMT PAYT PAY DEBIT CREDIT DEPOSIT DEP WITHDRAWAL POS APOS OPOS FPOS MERCHANDISE " +
  "TRANSFER TRANSFERS TFR TRF TRSF XFER XFR ETRANSFER ETFR ETRF ETRNSFR ACHAT PAIEMENT RETRAIT DEPOT VIREMENT",
);
const MOVED = set("TRANSFER TRANSFERS TFR TRF TRSF XFER XFR ETRANSFER ETFR ETRF ETRNSFR VIREMENT");
const FRENCH = set("ACHAT PAIEMENT RETRAIT DEPOT VIREMENT");
/** Enough by themselves: no name begins with one. */
const ALONE = set("PURCHASE PURCHASES POS APOS OPOS FPOS INTERAC CONTACTLESS IDP EFT ETRANSFER ETFR ETRNSFR PREAUTHORIZED PREAUTHORISED PAYROLL SALARY ACHAT PAIE");
/** What can follow what was done, before the name. */
const AFTER = set("REFUND REVERSAL RETURN CORRECTION");
const AFTER_MONEY = set("TO FROM SENT RECEIVED MEMO");
const AFTER_MOVE = set("OUT IN AUTODEPOSIT REQUEST FULFILLED STOP RECLAIM CANCEL CANCELLED DR CR FR");
const AFTER_FRENCH = set("INTERAC PAR CARTE SANS CONTACT FACTURE ACCESD INTERNET MOBILE PREAUTORISE DIRECT A DE RECU ENVOYE ENTRE FOLIOS PAIE SALAIRE");
/** A line about one of these is named by it, whatever stands before or under it. */
const ITSELF = set("FEE FEES CHARGE CHARGES FRAIS INTEREST INTERET INTERETS OVERDRAFT NSF");
const MACHINE = set("ATM ABM MACHINE CASH GUICHET");
/** The words of a kind of payment, when they are the whole of a line's description and its name stands under it. */
const KINDS = set("INSURANCE RENT RENTAL LEASE LEASES LOAN LOANS INVESTMENT INVESTMENTS TAX TAXES UTILITIES OTHER GOVERNMENT PAYMENT");

type Token = { word: string; from: number; to: number; number: boolean };

/** (more than any stock phrase and its number take: what follows is not looked at) */
const MOST = 18;

const unaccented = (word: string): string => (/^[\x00-\x7f]*$/.test(word) ? word : word.normalize("NFKD").replace(/\p{M}/gu, "")).toUpperCase();

function tokensOf(text: string, start: number): Token[] {
  const out: Token[] = [], each = /[\p{L}\p{N}]+/gu;
  each.lastIndex = start;
  for (let m = each.exec(text); m && out.length < MOST; m = each.exec(text)) {
    const word = unaccented(m[0]), from = m.index;
    // the bank's own number: three digits or more, a code with four of them, or whatever it masked ("****4821", "***abc")
    const number = /^\d{3,}$/.test(word) || (word.length >= 6 && /^(?:\D*\d){4}/.test(word)) || (text[from - 1] === "*" && text[from - 2] === "*");
    out.push({ word, from, to: from + m[0].length, number });
  }
  return out;
}

/** A bank's code for the kind of line, in brackets before its wording: "[DS]PEARBELL GROCER", "[CK]NO.17" (a cheque). */
const CODE = /^\s*\[[A-Z]{2}\]\s*/;
const CHEQUE = /^\s*\[CK\]\s*(?:NO\.?\s*)?(\d+)\s*$/i;

/**
 * What a bank ends some lines with, after the name: its own mark ("_V", "BPY"), what kind of payment it is ("PAY/PAY",
 * aft.ts), and what a purchase came to in another currency ("42.08_V", "20.00 USD @ 1.3846").
 */
const TAIL = /\s+(?:(?:\d[\d,]*\.\d{2}\s?(?:US)?)?_[A-Z]|MSP|BPY|([A-Z]{2,3}\/[A-Z]{2,3})|\d[\d,]*\.\d{2}\s?[A-Z]{3}\s?@\s?\d+(?:\.\d+)?)\s*$/i;
function withoutTail(who: string): string {
  let left = who;
  for (let m = TAIL.exec(left); m && m.index > 0 && (!m[1] || codeOf(m[1])); m = TAIL.exec(left)) left = left.slice(0, m.index);
  return left;
}

/**
 * `how`: the words that say how the money moved, none when the wording does not begin with them. `who`: what is left,
 * as written; none when nothing is. `itself`: a line that is named by its own kind (cash from a machine, a payment's
 * thanks), so that nothing under it is its name.
 */
export type Said = { how: string; who: string; itself: boolean };

/** The wording taken apart. */
export function said(wording: string): Said {
  const found = takeApart(wording);
  return found.who === "" ? found : { ...found, who: withoutTail(found.who) };
}

function takeApart(wording: string): Said {
  const cheque = CHEQUE.exec(wording);
  if (cheque) return { how: "", who: `Cheque ${cheque[1]!}`, itself: true };
  const code = CODE.exec(wording)?.[0].length ?? 0, start = code < wording.length ? code : 0;
  const whole: Said = { how: "", who: start ? wording.slice(start) : wording, itself: false };
  // (nearly every line of a card's statement begins with its merchant, and is done here)
  const first = /^[^\p{L}\p{N}]*([\p{L}\p{N}]+)/u.exec(whole.who);
  if (!first) return whole;
  const begins = unaccented(first[1]!), teller = /^[A-Z]{1,3}\d{2,4}$/.test(begins);
  if (!teller && !MEANS.has(begins) && !DONE.has(begins) && begins !== "POINT" && begins !== "C" && begins !== "PAIE") return whole;
  const tokens = tokensOf(wording, start), at = (i: number): string => tokens[i]?.word ?? "";
  // a machine's or a teller's code before a transfer: "CN123 TFR-TO C/C"
  const from = teller ? 1 : 0;
  if (teller && !MOVED.has(at(1))) return whole;

  // the run of the bank's words, as far as the last that says what was done
  let i = from, end = 0, units = 0, done = "", machine = false;
  for (; i < tokens.length; i++) {
    const word = at(i);
    if (word === "POINT" && at(i + 1) === "OF" && at(i + 2) === "SALE") { i += 2; units += 2; done = "POS"; end = i + 1; }
    // ("CREDIT CARD": the means, not what was done)
    else if (word === "W" && at(i + 1) === "D") { i++; units++; done = "WITHDRAWAL"; end = i + 1; } // ("ATM W/D")
    else if (DONE.has(word) && !((word === "CREDIT" || word === "DEBIT") && at(i + 1) === "CARD")) { units++; done = word; end = i + 1; }
    else if (MEANS.has(word) || word === "CREDIT" || word === "DEBIT" || (word === "C" && at(i + 1) === "IDP") || (word === "PAIE" && i === 0)) units++;
    else break;
    if (MACHINE.has(word)) machine = true;
  }
  const run = i, all = run === tokens.length;
  if (!end && ALONE.has(at(from))) end = from + 1;
  // (one or two letters say how only before what was done, as in "PC BILL PAYMENT": "PC MOBILE" is a name)
  if (!end) return all && run > from && begins.length > 2 ? { how: wording.slice(tokens[from]!.from), who: "", itself: false } : whole;

  // which way it went, and the bank's number
  let next = end, way = false;
  const french = FRENCH.has(done);
  while (next < tokens.length) {
    const word = at(next);
    const more = AFTER.has(word) || (french ? AFTER_FRENCH.has(word) && (done !== "ACHAT" || word !== "A") : done !== "POS" && !/^PURCHASE|POS$|^MERCHANDISE$/.test(done) && (AFTER_MONEY.has(word) || (MOVED.has(done) && AFTER_MOVE.has(word))));
    if (!more) break;
    if (MACHINE.has(at(next + 1))) machine = true;
    way = true;
    next++;
  }
  if (french && done === "RETRAIT" && at(end) === "AU" && MACHINE.has(at(end + 1))) { machine = true; way = true; next = end + 2; }
  let numbered = false;
  while (next < tokens.length && tokens[next]!.number) { numbered = true; next++; }
  if (units < 2 && !way && !numbered && next < tokens.length && !ALONE.has(at(from))) return whole;
  // a fee is a fee, whatever it was charged for
  if (ITSELF.has(at(next)) || ITSELF.has(at(next + 1))) return whole;

  const how = (upTo: number): string => wording.slice(tokens[from]!.from, tokens[upTo - 1]!.to);
  // ("C/C": a card of the person's own)
  if (next < tokens.length && tokens.slice(next).every((t) => t.word.length < 2)) return { how: wording.slice(tokens[from]!.from).trim(), who: "", itself: true };
  // cash from a machine is at a place, not from anybody; a payment's thanks name nobody
  const cash = machine && (done === "WITHDRAWAL" || done === "DEPOSIT" || done === "DEP" || done === "RETRAIT");
  if (cash || /^(?:THANK|THANKS|MERCI)$/.test(at(next))) return { how: how(way ? next : end), who: "", itself: true };
  if (next >= tokens.length) return { how: how(way ? next : end), who: "", itself: false };
  return { how: how(way ? next : end), who: wording.slice(tokens[next]!.from), itself: false };
}

/** Do these words say that money was moved to or from someone, not paid for something? ("Electronic funds transfer" is how a bill is paid, and pay.) */
export const isMove = (how: string): boolean => how !== "" && tokensOf(how, 0).some((t, i, all) => MOVED.has(t.word) && all[i - 1]?.word !== "FUNDS");

/** Is this the name of a kind of payment and nothing more ("Insurance", "Loan payment - 4821")? */
export const isKind = (wording: string): boolean => {
  const tokens = tokensOf(wording, 0);
  return tokens.length > 0 && tokens.length <= 4 && tokens.every((t) => t.number || KINDS.has(t.word));
};

/**
 * How the money moved, in few words and without the bank's numbers: what a line is called when its wording names
 * nobody ("INTERAC PURCHASE - 4821" is an "INTERAC PURCHASE", "INTERNET BANKING E-TRANSFER 0123" an "E-TRANSFER").
 */
export function howName(how: string): string {
  const tokens = tokensOf(how, 0).filter((t) => !t.number), at = (i: number): string => tokens.at(i)?.word ?? "";
  const point = tokens.findIndex((t, i) => t.word === "POINT" && tokens[i + 1]?.word === "OF" && tokens[i + 2]?.word === "SALE");
  const some = point >= 0 ? tokens.slice(point, point + 3)
    : MOVED.has(at(at(0) === "E" ? 1 : 0)) ? tokens.slice(0, 4)
    : tokens.slice(tokens.length > 3 && (at(-3) === "BANKING" || at(-3) === "MACHINE") ? -2 : -3);
  // ("TRANSFER TO ****4321": with the number left out, "to" says nothing)
  if (some.length > 1 && /^(?:TO|FROM)$/.test(some.at(-1)!.word)) some.pop();
  return some.length ? how.slice(some[0]!.from, some.at(-1)!.to) : how;
}

/** The part of `how` that says it was a move: "INTERNET BANKING E-TRANSFER" is an "E-TRANSFER". */
export function moveName(how: string): string {
  const tokens = tokensOf(how, 0), at = tokens.findIndex((t) => MOVED.has(t.word));
  if (at < 0) return how;
  return how.slice(tokens[at > 0 && tokens[at - 1]!.word === "E" ? at - 1 : at]!.from).trim();
}
