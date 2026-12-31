/**
 * The currency a statement in PDF says its amounts are in. Canadian dollars need no word. An account in another currency
 * has it in its name ("U.S. Dollar Chequing Account"), beside "Currency", over its amounts ("Balance (USD)"), or in a line
 * about all of them ("All amounts are in U.S. dollars"). A purchase abroad and a rate say one too, of that line alone: they
 * are not asked.
 */
import { numberRole, plain } from "./pdfcells";

/** How each is written, in the plain words `plain` leaves: accents and capitals gone, dots and signs kept. */
const WRITTEN: readonly (readonly [string, string])[] = [
  ["CAD", "canadian ?(?:dollars?|funds|currency|\\$)|cad\\$?|ca\\$|c\\$|dollars? canadiens?|加元|加币"],
  ["USD", "(?:u\\. ?s\\.?|us|united states|american) ?(?:dollars?|funds|currency|\\$)|usd\\$?|dollars? (?:us|u\\.s\\.|americains?)|美元|美金"],
  ["HKD", "hong kong dollars?|hk\\$|hkd\\$?|港币|港元"],
  ["CNY", "(?:chinese )?(?:yuan|renminbi)|rmb|cny|人民币"],
  ["EUR", "euros?|eur|欧元"],
  ["GBP", "pounds? sterling|british pounds?|gbp|英镑"],
];
const EACH = WRITTEN.map(([code, words]) => [code, new RegExp(`(?:^|[^a-z.])(?:${words})(?![a-z])`)] as const);
/** The one currency these words name; undefined for none, or for two. */
function named(text: string): string | undefined {
  const codes = EACH.filter(([, words]) => words.test(text)).map(([code]) => code);
  return codes.length === 1 ? codes[0] : undefined;
}

/** What an account or a card is called; and what is no name of one: its number, what is offered or spoken of, a rate. */
const NAME = /\b(?:account|acct|chequing|checking|savings|card|visa|mastercard|line of credit|compte|carte)\b|账户|信用卡/;
const NO_NAME = /\b(?:to|from|for|with|linked|other|another|and|or|open|get|apply|ask|new|rates?|fees?|exchange|convert\w*|purchases?|transfers?|transactions?|accounts|cards)\b|[!?]/;
const LABEL = /^(?:(?:account|statement) )?(?:currency|devise|币种|货币)\s*:?\s*/;
/** A line about every amount there is: "All amounts are in U.S. dollars", "(in US dollars)", "Montants en dollars US". */
const ALL = /^\(?(?:all |the |tous les )?(?:(?:dollar )?amounts?|balances?|figures|montants?|soldes?)?\b.{0,40}?\b(?:in|en)\b/;
const OF_ONE = /\b(?:exchange|convert\w*|rates?|foreign|purchases?|taux|changes?)\b/;

/** The currency an account's name says, where these words are its name; "U.S. Chequing" is in US dollars without the word. */
export const currencyNamed = (words: string): string | undefined => {
  const text = plain(words);
  if (text.length > 60 || !NAME.test(text) || NO_NAME.test(text) || /\d[.,]\d{2}(?!\d)/.test(text)) return undefined;
  return named(text) ?? (/(?:^|[\s(])U\.? ?S\.?(?=[\s)]|$)/.test(words) ? "USD" : undefined);
};

/**
 * The currency the pages say: of every amount (`all`), or in the name that stands first on the first page (`name`), over
 * its table. Undefined where they say none.
 */
export function currencySaid(pages: readonly (readonly { cells: readonly { text: string }[] }[])[]): { all?: string; name?: string } {
  const said = new Set<string>();
  let name: string | null | undefined;
  for (const [n, page] of pages.entries()) for (const [row, { cells }] of page.entries()) {
    const texts = cells.map((cell) => plain(cell.text)), priced = texts.some((text) => /\d[.,]\d{2}\D{0,4}$/.test(text));
    // the names of its columns: "Amount (USD)" (and where the next one is in another, neither says what the account is in)
    const over = texts.length > 2 && texts.some((text) => /\bdate\b|日期/.test(text)) ? texts.filter((text) => numberRole(text)) : [], codes = new Set(over.map(named));
    if (codes.size === 1) for (const code of codes) if (code) said.add(code);
    if (n) continue;
    for (const [i, text] of texts.entries()) {
      const label = LABEL.exec(text)?.[0];
      const one = label !== undefined ? named(text.slice(label.length) || (texts[i + 1] ?? "")) : text.length <= 80 && ALL.test(text) && !OF_ONE.test(text) ? named(text) : undefined;
      if (one) said.add(one);
      // (of several accounts listed with what is in each, none is the statement's own name; nor is the bank's, which stands
      // first and can have "savings" in it, nor the number by itself)
      if (name === undefined && !priced && text.length <= 60 && NAME.test(text) && !NO_NAME.test(text) && !/^(?:(?:account|acct|card)\b.{0,12}(?:number|no\.?|#)|statement of account|account (?:activity|statement|summary))/.test(text)) name = currencyNamed(cells[i]!.text) ?? (row ? null : undefined);
    }
  }
  return { ...(said.size === 1 ? { all: [...said][0]! } : {}), ...(name ? { name } : {}) };
}
