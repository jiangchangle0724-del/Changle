/** A payment shared by several, and what the others owe of it (ACC-11). */
import type { Txn } from "./model";

/** Shared by so many, the person among them, the same each to the cent: what the others owe of it. */
export const othersOwe = (cost: number, people: number): number => Math.round(cost / people) * (people - 1);
/** More than this many at one table is not counted out; a sum can be written down. */
export const PEOPLE = 12;
/** By how many a payment was shared, as far as what is owed of it tells; 0 where that is no even share of it. */
export function sharedBy({ txn }: { txn: Pick<Txn, "amount" | "owed"> }): number {
  for (let people = 2; people <= PEOPLE; people++) if (txn.owed === othersOwe(-txn.amount, people)) return people;
  return 0;
}
/** What is owed of it once it comes to another sum (a tip, a hold that is settled): the same share; all of it still; or what was said, as far as it goes. */
export function owedNow(txn: Pick<Txn, "amount" | "owed">, amount: number): number | undefined {
  if (txn.owed === undefined || amount >= 0) return undefined;
  const people = sharedBy({ txn });
  return people ? othersOwe(-amount, people) : txn.owed === -txn.amount ? -amount : Math.min(txn.owed, -amount);
}
