/**
 * The words by which the next payment to the same card is told, from those of one: for a rule made from what the person
 * says of it (transactions.ts), and to ask once about all that are worded alike (cardpaid.ts). A merchant's words
 * (`ruleWords`) do not do for these: "VISA PAYMENT 1122" names nobody.
 */
import { haystack } from "../core/classify";
import { paysACard } from "../core/how";
import type { Txn } from "../core/model";
import type { Store } from "../vault/sync";
import { txns } from "./ledger";
import { onceFor } from "./once";

/** The stretch of a line's words that names a card and says that it is paid, up to a number; null where one stands between the two: neither half says enough by itself. */
function stretchOf(line: Pick<Txn, "description" | "memo">): string | null {
  const words: string[][] = [[]];
  for (const word of haystack(line).trim().split(" ")) {
    if (/\d/.test(word)) words.push([]);
    else words.at(-1)!.push(word);
  }
  return words.map((w) => w.join(" ")).find((stretch) => paysACard(` ${stretch} `)) ?? null;
}
const DIGITS = /^ (\d{4})(?= )/;
/** The four digits right after those words, if any. */
const after = (line: Pick<Txn, "description" | "memo">, stretch: string): string | undefined => {
  const hay = haystack(line), at = hay.indexOf(` ${stretch} `);
  return at < 0 ? undefined : DIGITS.exec(hay.slice(at + stretch.length + 1))?.[1];
};

/**
 * Those words for one line out of an account. The digits after them belong to it only where they come back and the account
 * pays another card in the same words: at some banks they are the card's, at others a number that is new each time.
 */
export function cardWords(store: Store, line: Txn): string | null {
  const stretch = stretchOf(line);
  if (stretch === null) return null;
  const own = after(line, stretch), times = onceFor(store, `card words ${line.account} ${stretch}`, () => {
    const seen = new Map<string, number>();
    for (const t of txns(store, line.account)) {
      const digits = t.amount < 0 ? after(t, stretch) : undefined;
      if (digits !== undefined) seen.set(digits, (seen.get(digits) ?? 0) + 1);
    }
    return seen;
  });
  return own !== undefined && times.size > 1 && times.get(own)! > 1 ? `${stretch} ${own}` : stretch;
}
