/**
 * What tells one kind of account from another where its statement does not say: what the lines of each are called. A
 * card is spoken of in many a bank account's lines ("Visa Debit purchase", a card paid), so its name there says nothing.
 */
import { plain } from "./marks";
import type { ParsedStatement } from "./model";

/** Words of a bank account's own lines, in the plain words `plain` leaves. Shops bought with a card have none of them. */
export const BANKED = new RegExp("(?:^| )(?:" + [
  "payroll|salary|direct deposit|salaire|depot (?:direct|de paie|de salaire)",
  "interac|e ?transfer|e ?tfr|e?trnsfr|virement|tfr|funds transfer|(?:internet|online banking|branch) transfer",
  "[ao]tm|abm|banking machine|guichet|(?:eft|internet) (?:withdrawal|deposit)|mobile deposit|cash withdrawal",
  "point of sale|pos (?:purchase|merchandise)|[aof]pos|(?:retail|debit card|visa debit) purchase|achat interac",
  "pre ?authori[sz]ed debit|retrait preautorise|bill (?:payment|pmt|pay)|(?:utility|telephone) bill|paiement (?:de )?facture|internet banking|online banking",
  "cheque|chq|overdraft|nsf|service charge|(?:monthly|account|plan) fee|interest (?:paid|earned|received)|frais (?:mensuels|de service)",
].join("|") + ")(?= |$)|工资|薪水|转账|代发");
/** Words of a card's own lines: the thanks for a payment, and what only a card charges. */
export const CARDED = /\b(?:thank you|merci|payment received|paiement recu|preauthorized payment|cash advance|avance de fonds|purchase interest|interest charges?|annual fee|over ?limit)\b|谢谢|謝謝/;
/** What a payment to a card is called when it says no more; a bill paid from a bank account can be called the same. */
export const PAID = /\b(?:payment|paiement)\b|还款/;

/** Words of money that came in, where nothing else of a line says which way it went. */
export const COMES_IN = /\b(?:payroll|salary|salaire|paie|deposits?|depot|received|recu|refund|remboursement|transfer from|virement de|interest (?:paid|earned|received|credit)|int (?:paid|earned|credit)|credit memo)\b|工资|薪水|利息|存入/;

/** A line's words without its numbers. */
export const wordsOf = (line: { description: string; memo?: string }): string => plain(`${line.description} ${line.memo ?? ""}`).split(" ").filter((word) => !/\d/.test(word)).join(" ");

/** What a savings account's lines are called: money put in or taken out, moved, and what the bank paid for it. */
const PAID_INTEREST = /\b(?:interest|interets?|int (?:paid|earned|credit)|bonus)\b|利息/;
const PUT_BY = /\b(?:transfers?|transfert|tfr|trf|trsf|xfer|virement|deposits?|depot|withdrawals?|retrait|tf)\b|转账|存款|取款/;
/** Could this line be any savings account's? */
export const anyones = (words: string): boolean => PAID_INTEREST.test(words) || PUT_BY.test(words);
/** Is this a savings account's statement, by its lines: interest, and else nothing but money put in and taken out? */
export function savings(statement: ParsedStatement): boolean {
  const words = statement.lines.map(wordsOf);
  return words.some((word) => PAID_INTEREST.test(word)) && words.every(anyones);
}

/** How many of these lines only a bank account has, and how many only a card. */
export function linesOfEach(words: readonly string[]): { banked: number; carded: number } {
  const carded = words.filter((word) => CARDED.test(word)).length;
  return { banked: words.filter((word) => !CARDED.test(word) && (BANKED.test(word) || PUT_BY.test(word))).length, carded };
}
