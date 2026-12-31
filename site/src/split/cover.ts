/**
 * 替别人付 (Steve, 2026-12-25: 一个用户他愿意把别人的一起付了，这次就一起付了另一个的). Two people come as one: whoever pays makes the
 * other's transfer too, in one go. From a transfer still to be made, or somebody's statement, either way round: they pay
 * for others as well, or somebody else pays for them (whoever it is to can let it go the same way: then nobody pays it).
 *
 * It is recorded as a line of the ledger's between the two (Expense.offset, `covers`), as 改金额 is (offset.ts): in what
 * they owe, in nothing that was spent, seen by everyone, and taken out again to have it as it was. Each of the transfers
 * goes to whoever it was to, from the one who pays now, and nobody else's changes (core/settle.ts, takeOver). Whether the
 * two square it between them is their own business: the ledger doesn't ask.
 *
 * The sums only: Cover.tsx is the screen (tests/split-cover.test.ts).
 */
import { applyChange } from "./changes";
import { balances, isAmount, nextRot, offsetEnds, settlement, type Expense, type Ledger, type Step } from "./core";

type Two = Pick<Step, "from" | "to">;

const unpaid = (l: Ledger) => settlement(l).steps.filter((s) => !s.paid);

/** Who somebody makes a transfer to now. */
const payees = (steps: Step[], who: string) => new Set(steps.filter((s) => s.from === who).map((s) => s.to));

/** What `who` could pay for others: every transfer still to be made by somebody else, those to the same people as theirs first, then the biggest. */
export function othersOf(l: Ledger, who: string): Step[] {
  const steps = unpaid(l);
  const same = payees(steps, who);
  return steps.filter((s) => s.from !== who).sort((a, b) => Number(same.has(b.to)) - Number(same.has(a.to)) || b.amount - a.amount);
}

/** Who could pay for `who`: whoever pays the same people first, then whoever else pays anybody, then the rest, as they stand on the roster. */
export function takersOf(l: Ledger, who: string, to?: string): string[] {
  const steps = unpaid(l);
  const theirs = to === undefined ? payees(steps, who) : new Set([to]);
  const rank = (id: string) => (steps.some((s) => s.from === id && theirs.has(s.to)) ? 0 : steps.some((s) => s.from === id) ? 1 : 2);
  return l.members
    .map((m) => m.id)
    .filter((id) => id !== who)
    .sort((a, b) => rank(a) - rank(b));
}

/** One of them pays for the other: the line that says so. Null when there is nothing to pay, or it is more than an entry can be. */
export function coverLine(l: Ledger, { from, to, amount }: { /** who pays */ from: string; /** for whom */ to: string; amount: number }, as: { id: string; at: number }): Omit<Expense, "gone"> | null {
  if (!isAmount(amount) || from === to) return null;
  return { kind: "expense", ...as, payer: to, amount, note: "", split: { how: "equal", among: [from] }, rot: nextRot(l), category: "other", offset: true, covers: true };
}

/** Whoever pays, and what they pay for whom: a line for each one paid for, however many of their transfers it is. */
export function coverLines(l: Ledger, from: string, theirs: Pick<Step, "from" | "amount">[], as: () => { id: string; at: number }): Omit<Expense, "gone">[] {
  const sums = new Map<string, number>();
  for (const s of theirs) sums.set(s.from, (sums.get(s.from) ?? 0) + s.amount);
  return [...sums].flatMap(([to, amount]) => coverLine(l, { from, to, amount }, as()) ?? []);
}

/** The ledger with these lines in it, and what then becomes of whoever pays: every transfer of theirs, whichever way it goes, and the others that are not as they were. Null when it won't have one of them. */
export function afterCover(l: Ledger, lines: Omit<Expense, "gone">[], from: string): { ledger: Ledger; own: Step[]; around: Step[] } | null {
  let next: Ledger | null = lines.length ? l : null;
  for (const expense of lines) next = next && applyChange(next, { do: "expense", expense });
  if (!next) return null;
  const key = (s: Step) => `${s.from}>${s.to} ${s.amount}`;
  const was = new Set(unpaid(l).map(key));
  const now = unpaid(next);
  const mine = (s: Two) => s.from === from || s.to === from;
  const freed = new Set(lines.map((e) => e.payer));
  return { ledger: next, own: now.filter(mine), around: now.filter((s) => !mine(s) && !freed.has(s.from) && !was.has(key(s))) };
}

/** The two who came as one before, by name, on this phone's other ledgers: who paid, and for whom. */
export function cameAsOne(ledgers: Ledger[]): Set<string> {
  const pairs = new Set<string>();
  for (const l of ledgers)
    for (const e of l.entries) {
      if (e.kind !== "expense" || !e.covers || e.gone !== undefined) continue;
      const { from, to } = offsetEnds(e);
      const name = (id: string) => l.members.find((m) => m.id === id)?.name.trim().toLowerCase() ?? "";
      if (name(from) && name(to)) pairs.add(`${name(from)}|${name(to)}`);
    }
  return pairs;
}

/** Whether somebody has anything of their own still to pay: only then can somebody else pay it. */
export const owes = (l: Ledger, who: string): boolean => (balances(l)[who] ?? 0) < 0;
