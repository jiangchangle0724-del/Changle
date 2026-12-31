/**
 * QIF, what Quicken read before OFX, and what some banks and credit unions still offer: a letter at the start of a line
 * says what it is, and "^" ends a transaction ("D12/05/2026", "T-45.00", "PPEARBELL GROCER", "^"). It is turned into the
 * CSV text any other bank's file is, and read as one: its days too can leave open which number is the month.
 *
 * It says what kind of account it is ("!Type:CCard"), and always gives money out a minus, a card's too: the two ways are
 * two columns here, so that nothing about it is guessed. It names neither the account nor its currency.
 */
import type { AccountKind } from "./model";

const TYPES: Record<string, AccountKind> = { bank: "chequing", cash: "chequing", ccard: "credit" };
const cell = (text: string): string => `"${text.replace(/\s+/g, " ").trim().replace(/"/g, '""')}"`;

/** A QIF's transactions as CSV text, and the kind of its account; null where it is none, or has more accounts than one (nothing would tell them apart). */
export function qifText(text: string): { text: string; kind: AccountKind } | null {
  if (!/^\s*!(?:type|account|option|clear)\b/i.test(text.slice(0, 200))) return null;
  const rows = ["Date,Description,Money out,Money in"], kinds: AccountKind[] = [];
  let one: Record<string, string> = {}, listing = false;
  for (const line of text.split(/\r\n|\r|\n/)) {
    const type = /^!type:\s*([a-z ]+)/i.exec(line)?.[1]?.trim().toLowerCase();
    if (line.startsWith("!")) {
      // (a list of categories, of securities or of the accounts themselves is no account's)
      listing = type !== undefined && type in TYPES;
      if (listing) kinds.push(TYPES[type!]!);
      one = {};
    } else if (line.startsWith("^")) {
      const day = (one["D"] ?? "").replace(/\s+/g, "").replace(/'/, "/"), amount = (one["T"] ?? one["U"] ?? "").trim(), out = amount.startsWith("-");
      if (listing && day && amount) rows.push([day, [one["P"], one["P"]?.includes(one["M"] ?? "") ? "" : one["M"]].filter(Boolean).join(" ") || one["N"] || "", out ? amount.slice(1) : "", out ? "" : amount.replace(/^\+/, "")].map(cell).join(","));
      one = {};
    } else if (line) one[line[0]!.toUpperCase()] ??= line.slice(1);
  }
  return kinds.length === 1 ? { text: `${rows.join("\n")}\n`, kind: kinds[0]! } : null;
}
