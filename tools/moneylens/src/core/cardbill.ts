/**
 * What a card's statement asks for besides its lines: the day it has to be paid by, and the least that has to be paid.
 * Read from the same pages (pdfstatement.ts), wherever a statement says it: in a list, in one piece with its name, in a
 * box whose names stand over what they name, or in a sentence ("Your minimum payment of $10.00 is due by January 14, 2027").
 *
 * A day is taken only where it can be one: some days after the statement's end, and no more than two months. A page is
 * full of other days (the next statement's, the end of an offer, when points are lost), and a wrong one here would have
 * somebody pay late. So where the names give none there is none, and nothing is worked out from when other statements ask.
 */
import { addDays, type DateStyle, type Day } from "./dates";
import { amountOf, type Cell, dayIn, endAmount, fullDates, leadingDates, plain } from "./pdfcells";
import type { Line } from "./pdfrows";

export type Asked = { due?: Day; least?: number };

/** A statement is paid no sooner than this many days after its end, and no later. */
const SOONEST = 5, LATEST = 62;

/** What the day is called, and nothing more: "Payment due date", "Please pay by", "Date limite de paiement", "到期还款日". */
const DUE = new RegExp(`^(?:${[
  "(?:(?:your|next|the|total|new|minimum|min|amount|please|scheduled) )*(?:(?:payment|balance|amount) )?(?:is |must be (?:paid|received) )?due(?: date| by| on| before| on or before)?",
  "(?:(?:your|next|the|please|minimum) )*(?:payment|pay)(?: (?:this amount|(?:the |your )?(?:new |statement |total )?balance|in full|at least the minimum|the minimum))*(?: in full)? (?:date|by|before|on or before|no later than)(?: date)?",
  "(?:payment|minimum payment) (?:required|must be received|is required|must be made) (?:by|before|on or before)",
  "to avoid interest(?: charges)?(?: please)? pay(?: in full)? by",
  "(?:votre )?(?:date (?:d echeance|limite|d exigibilite)(?: (?:du|de|pour le) paiement)?|echeance(?: du paiement)?|(?:date (?:du|de) )?paiement (?:minimum )?(?:du|exigible|requis|attendu)?(?: (?:le|au|avant le|au plus tard le|d ici le))?|(?:a payer|payable) (?:le|avant le|au plus tard le|d ici le))",
  "(?:本期)?(?:到期|最后|最後|最迟|最遲)?(?:还款|還款|缴款|繳款|付款)(?:到期|截止)?(?:日|日期|期限)",
  "(?:付款|还款|還款)?到期日",
].join("|")})$`);
/** What the least is called. */
const LEAST = /^(?:(?:your|total|current|new|the) )*(?:minimum|min)(?: monthly)? (?:payment|amount|amt)(?: is)?(?: now)?(?: due| owing| required| payable)?$|^(?:votre )?(?:paiement|montant|versement) minimum(?: exigible| requis| du| a payer)?$|^(?:本期)?最低(?:还款|還款|应还|應還|应缴|應繳|缴款|繳款|付款)(?:金)?(?:额|額)?$/;

/** A day in a sentence that speaks of paying; and those that speak of something else that has a day. */
const TOLD = /\b(?:due|pay|paid|payment|payments|paiement|payer|payez)\b(?:[^.!?]|\.\d){0,100}?\b(?:by|before|on|is due|le|au|avant)(?: le)?\s*:?\s*$/;
const ELSE = /\b(?:late|after|since|last|previous|received on|offers?|promot\w*|rates?|transfers?|statement (?:date|period)|next statement|expir\w*|effective|points?|rewards?|apres|dernier|offre|taux|transfert)\b/;
const LEAST_TOLD = /\b(?:minimum|least|minimale?)\b[^.!?\d]{0,40}?\$?\s?(\d[\d, ]*[.,]\d{2})(?!\d)/;

/** A name as the lists above have it: its words, without the marks around them and how its day is written ("(mm/dd/yyyy)"). */
const named = (text: string): string => plain(text).replace(/\(?\b(?:mm|dd|jj|aaaa|yyyy|yy|mmm)\b(?:[ /.-]*\b(?:mm|dd|jj|aaaa|yyyy|yy|mmm)\b)*\)?/g, " ").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
/** "2027年1月14日" is written in numbers elsewhere. */
const inNumbers = (text: string): string => text.replace(/(\d{4})\s*年\s*(\d{1,2})\s*月\s*(\d{1,2})\s*日?/g, (_, y: string, m: string, d: string) => `${y}-${m.padStart(2, "0")}-${d.padStart(2, "0")}`);

/** `style`: how the statement writes a day in numbers. `end`: its last day. */
export function askedIn(pages: readonly (readonly Line[])[], style: DateStyle, end: Day, currency: string, decimal: "." | ","): Asked {
  const [from, to] = [addDays(end, SOONEST), addDays(end, LATEST)], fits = (day: Day | null | undefined): day is Day => !!day && day >= from && day <= to;
  /** The first day a text names that can be it; one that leaves its year out is the next there is. */
  const dayOf = (said: string, whole: boolean): { day: Day; before: string } | null => {
    const text = inNumbers(said);
    for (let i = 0; i < text.length; i++) {
      if (i > 0 && /[\p{L}\p{N}]/u.test(text[i - 1]!)) continue;
      const written = leadingDates(text.slice(i), 1).dates[0];
      if (!written) continue;
      const year = Number(end.slice(0, 4)), day = written.full ? fullDates(written.raw, style)[0] : whole ? [year, year + 1].map((y) => dayIn(written, style, y)).find(fits) : null;
      if (fits(day)) return { day, before: text.slice(0, i) };
      i += written.raw.length - 1;
    }
    return null;
  };
  const moneyIn = (cell: Cell): { value: number; before: string } | null => {
    const words = cell.text.split(" "), got = endAmount(words, currency, decimal), alone = amountOf(cell, currency, decimal);
    return alone ? { value: alone.value, before: "" } : got && got.used < words.length ? { value: got.money.value, before: words.slice(0, -got.used).join(" ") } : null;
  };
  /**
   * What a name names: after it in its cell, beside it, or under it, where a name can take two lines ("Payment due" over
   * "date"). `read`: the value a cell holds, and what stands before it there.
   */
  function of<T>(page: readonly Line[], row: number, at: number, is: RegExp, read: (cell: Cell) => { value: T; before: string } | null): T | undefined {
    const line = page[row]!, cell = line.cells[at]!, own = read(cell);
    if (own && own.before) return is.test(named(own.before)) ? own.value : undefined;
    if (own) return undefined;
    let said = named(cell.text);
    if (!/\p{L}/u.test(said)) return undefined;
    for (const next of line.cells.slice(at + 1)) {
      const got = read(next);
      // (another name between them, and it is that one's)
      if (got) return is.test(said) && !named(got.before) ? got.value : undefined;
      if (/\p{L}/u.test(next.text)) break;
    }
    let over: Line = line, top: Cell = cell;
    for (const down of page.slice(row + 1, row + 6)) {
      if (down.y - over.y > Math.max(over.h, 1) * 2.8) break;
      // (the name beside it can take a line more)
      const beneath = down.cells.find((c) => c.x <= top.right + 12 && c.right >= top.x - 12);
      if (!beneath) continue;
      const got = read(beneath);
      if (got) return is.test(said) && !named(got.before) ? got.value : undefined;
      [said, over, top] = [`${said} ${named(beneath.text)}`.trim(), down, beneath];
    }
    return undefined;
  }
  const out: Asked = {}, day = (cell: Cell) => { const got = dayOf(cell.text, true); return got && { value: got.day, before: got.before }; };
  for (const page of pages) for (const [row, line] of page.entries()) for (const at of line.cells.keys()) {
    if (line.cells[at]!.text.length > 90) continue;
    out.due ??= of(page, row, at, DUE, day);
    out.least ??= of(page, row, at, LEAST, moneyIn);
  }
  // in so many words, where no name gave it: what the sentence says can go on over the next line
  if (out.due === undefined || out.least === undefined) for (const page of pages.slice(0, 2)) for (const [row, line] of page.entries()) for (const cell of line.cells) {
    const next = page.slice(row + 1, row + 3).find((down) => down.y > line.y && down.y - line.y <= Math.max(line.h, 1) * 2.2)?.cells.find((c) => c.x <= cell.right && c.right >= cell.x);
    const text = `${cell.text} ${next?.text ?? ""}`;
    if (!/\b(?:due|pay|payment|paiement|payer|payez)\b/i.test(cell.text)) continue;
    const got = out.due === undefined ? dayOf(text, false) : null, before = got ? plain(got.before).split(/[.!?]\s/).at(-1)! : "";
    if (got && TOLD.test(before) && !ELSE.test(before)) out.due = got.day;
    const least = out.least === undefined ? LEAST_TOLD.exec(plain(text)) : null, money = least && amountOf({ ...cell, text: least[1]!.trim() }, currency, decimal);
    if (money) out.least = money.value;
  }
  return out;
}
