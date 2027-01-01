/**
 * Moves between the person's own accounts (ACC-4), as the vault holds them: the two lines of one are paired as statements
 * come in (`pairSavedMoves`), and where only one of the two reads like a move the person is asked (`unsureMoves`). How two
 * lines are told to be one move is core/transfers.ts; what the person answers is written in transactions.ts, `answerMove`.
 */
import { classify } from "../core/classify";
import type { Account, Txn } from "../core/model";
import { fold } from "../core/text";
import { looksLikeMove, pairMoves, type Leg, type Pairing, type Told } from "../core/transfers";
import type { Value } from "../vault/records";
import type { Store } from "../vault/sync";
import { accounts, bookOf, txns } from "./ledger";

/** A line's account and words, without its numbers: what the next one like it has too. */
const like = (t: Leg): string => `${t.account}|${fold(`${t.description} ${t.memo ?? ""}`).split(" ").filter((word) => !/\d/.test(word)).join(" ")}`;

/**
 * What was said so far of two lines, by how each is worded and where it stands: one move (`pair`), or not (`notWith`).
 * `lines`: how a line is worded that was once the half of one.
 */
function toldOf(store: Store): { told: (out: Leg, into: Leg) => Told | undefined; lines: ReadonlySet<string> } {
  const said = new Map<string, Told>(), lines = new Set<string>();
  for (const out of txns(store)) {
    if (out.amount >= 0 || (out.pair === undefined && !out.notWith)) continue;
    for (const [is, ids] of [["yes", out.pair === undefined ? [] : [out.pair]], ["no", out.notWith ?? []]] as const) for (const id of ids) {
      const into = store.get(id) as Txn | undefined;
      // (two copies of one line are kept apart in the same words: the same way, in the same account)
      if (!into || !(into.amount > 0) || into.account === out.account || (is === "yes" && into.pair !== out.id)) continue;
      const a = like(out), b = like(into), key = `${a}|${b}`, was = said.get(key) ?? { yes: 0, no: 0 };
      was[is]++;
      said.set(key, was);
      if (is === "yes") lines.add(a).add(b);
    }
  }
  return { told: (out, into) => (said.size ? said.get(`${like(out)}|${like(into)}`) : undefined), lines };
}

/**
 * The pairs among the lines that may be a move's: of open accounts, neither paired nor kept apart, not cut into parts,
 * and not filed by the person's own choice, rule or merchant as anything but a move (CLS-1). `sure`: only among those that
 * can make a sure one, worded like a move or like one that was. Otherwise also those of an amount some worded line has,
 * each with whether what it was for is known (a shop, pay). Only these are classified: years of other lines are not.
 */
function movesIn(store: Store, sure: boolean): Pairing[] {
  const open = Object.fromEntries(accounts(store).filter((a) => !a.closed).map((a) => [a.id, a]));
  const lines = txns(store).filter((t) => t.pair === undefined && !t.unpaired && !t.splits?.length && open[t.account]);
  const key = (t: Txn) => `${open[t.account]!.currency}|${Math.abs(t.amount)}`;
  const amounts = new Set(lines.filter((t) => looksLikeMove(t)).map(key));
  const book = bookOf(store), before = toldOf(store);

  const free = lines.flatMap((t): Leg[] => {
    if (!amounts.has(key(t)) || (sure && !looksLikeMove(t) && !(before.lines.size && before.lines.has(like(t))))) return [];
    const filed = classify(t, book), move = filed.category === "transfer" || filed.category === "card-payment";
    if (!move && (filed.source === "user" || filed.source === "rule" || filed.source === "alias")) return [];
    return [move || (filed.category === null && filed.source !== "back") ? t : { ...t, known: true }];
  });
  return pairMoves(free, open, { told: before.told }).filter((pair) => pair.sure === sure);
}

/**
 * Pairs the lines that are surely one move, once a statement is in or the person has said what two such lines are; how
 * many moves. Each half names the other, or neither does: a record at the size limit can refuse a link, and then the
 * other half is not left pointing at it alone.
 */
export function pairSavedMoves(store: Store): number {
  let pairs = 0;
  for (const move of movesIn(store, true)) {
    if (!store.change(move.out, { pair: move.in }).ok) continue;
    if (store.change(move.in, { pair: move.out }).ok) pairs++;
    else store.change(move.out, { pair: undefined });
  }
  return pairs;
}

const offers = new WeakMap<Store, { values: Value[]; pairs: Pairing[] }>();

/**
 * Two lines that could be one move, where only one reads like one (`pairMoves`, not `sure`): money out of one account and
 * the same amount into another a few days apart. Never paired by a guess; the person is asked (ui/Same.tsx, `UnsureMoves`),
 * once for all that are worded like them. Each line in one at most, the likeliest first.
 */
export function unsureMoves(store: Store): Pairing[] {
  // Store replaces immutable values on edits. Compare identities even for same-size edits.
  const values = store.everything().map(r => r.value);
  const cached = offers.get(store);
  if (cached && cached.values.length === values.length && values.every((v, i) => v === cached.values[i])) return cached.pairs;
  const pairs = movesIn(store, false);
  offers.set(store, { values, pairs });
  return pairs;
}
