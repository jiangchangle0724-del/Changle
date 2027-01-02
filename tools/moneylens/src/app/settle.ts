/**
 * What the phone wrote down as it was paid (heard.ts), set against a statement of the same days. The statement is right.
 * A line of it that was written down already takes the place of that one, which keeps its id and what the person did with
 * it: its category, its note, its parts. And what was written down and is not in the statement, where it should be by now,
 * was no payment after all (what a pump or a hotel held and let go), or one of another account: it goes.
 */
import { LONGEST, naming, sameName } from "../core/dedupe";
import { dayNumber, type Day } from "../core/dates";
import type { ParsedLine, Txn } from "../core/model";
import { owedNow } from "../core/shared";

/** A shop can put a payment in the day before the phone says it was made, by the clock of another place. */
const BEFORE = 1;
/** The days the same amount is the same payment in, whatever the two call the shop; and those a changed one is found in. */
const SOON = 5, CHANGED = 4;
/** What was paid in the last days of a statement may only be in the next one. */
const LATE = 5;
/** What a rate of the day can be off by, a bank's own charge for it included: eight in a hundred. */
const RATE = 8;

/** The words that name a shop, however its accents are written (a statement seldom has them). */
const called = (words: string): string[] => naming(words.normalize("NFD").replace(/\p{M}/gu, ""));

export type Settled = {
  /** By a line's place in the statement: what the phone wrote down of it. */
  by: ReadonlyMap<number, Txn>;
  /** Written down, and not in the statement. */
  gone: Txn[];
};

/**
 * `waiting`: the account's lines that no statement has told of yet. `rows`: the statement's. `covered`: whether a day is
 * in this statement or in one that is here. `end`: the statement's last day; null for what shows only a part of an
 * account (a screenshot of an app's list), from which nothing is known to be missing.
 */
export function settle(waiting: readonly Txn[], rows: readonly { line: ParsedLine }[], { covered, end }: { covered: (day: Day) => boolean; end: Day | null }): Settled {
  const pairs: { index: number; line: Txn; rank: number }[] = [];
  const mine = waiting.map((line) => ({ line, day: dayNumber(line.posted), words: called(line.description) }));
  rows.forEach(({ line: told }, index) => {
    const posted = dayNumber(told.posted), made = told.date === undefined ? posted : dayNumber(told.date), words = called(`${told.description} ${told.memo ?? ""}`);
    for (const { line, day, words: names } of mine) {
      const later = posted - day, off = Math.abs(made - day);
      if (later < -BEFORE || later > LONGEST || Math.sign(told.amount) !== Math.sign(line.amount)) continue;
      const alike = sameName(words, names), was = Math.abs(line.amount), is = Math.abs(told.amount);
      const same = is === was || (told.foreign?.amount !== undefined && told.foreign.currency === line.foreign?.currency && told.foreign.amount === line.foreign.amount);
      // (told in another currency, and worked out by the day's rate; or a tip added, or a pump's or a hotel's sum come down to what it was)
      const near = line.heard?.about ? Math.abs(is - was) * 100 <= was * RATE : is * 2 <= was * 3;
      const rank = same ? (alike ? 0 : later <= SOON ? 1 : null) : near && alike && later <= CHANGED && off <= CHANGED && covered(line.posted) ? 2 : null;
      if (rank !== null) pairs.push({ index, line, rank: rank * 100 + off });
    }
  });
  pairs.sort((a, b) => a.rank - b.rank || a.index - b.index || (a.line.id < b.line.id ? -1 : 1));
  const by = new Map<number, Txn>(), used = new Set<string>();
  for (const { index, line } of pairs) {
    if (by.has(index) || used.has(line.id)) continue;
    by.set(index, line);
    used.add(line.id);
  }
  const gone = end === null ? [] : waiting.filter((line) => !used.has(line.id) && covered(line.posted) && dayNumber(end) - dayNumber(line.posted) >= LATE);
  return { by, gone };
}

/**
 * The fields of a line that a statement's own takes the place of. What the person did stays; a part of an amount that is
 * another now is no part of it any more, nor is a move of it. `was`: how the notice had it, should the import be undone.
 */
export function confirmed(line: Txn, told: ParsedLine, importId: string, parser: string): { [K in keyof Txn]?: Txn[K] | undefined } {
  const { balance: _balance, ...kept } = told, heard = line.heard!;
  return {
    date: undefined, memo: undefined, type: undefined, trade: undefined, ref: undefined, cheque: undefined, foreign: undefined,
    ...kept, importId, parser,
    heard: { at: heard.at, by: heard.by, was: { posted: line.posted, amount: line.amount, description: line.description } },
    ...(told.amount === line.amount ? {} : { splits: undefined, pair: undefined, ...(line.owed === undefined ? {} : { owed: owedNow(line, told.amount) }) }),
  };
}

/** A line whose import is taken back, as the phone had written it down; null for one it had not. */
export function asHeard(line: Txn, id: string): Txn | null {
  const { heard } = line, was = heard?.was;
  if (!heard || !was || typeof was.posted !== "string" || !Number.isSafeInteger(was.amount) || typeof was.description !== "string") return null;
  return { id, account: line.account, ...was, heard: { at: heard.at, by: heard.by }, ...(line.category ? { category: line.category } : {}), ...(line.note ? { note: line.note } : {}), ...(line.tax ? { tax: line.tax } : {}), ...(line.back ? { back: line.back } : {}), ...(line.owed === undefined ? {} : { owed: owedNow(line, was.amount)! }), ...(line.splits && was.amount === line.amount ? { splits: line.splits } : {}) };
}
