/**
 * 代付 (Steve, 2026-12-25: 一个用户他愿意把别人的一起付了): somebody pays for somebody else as well, and the two are one here
 * (2026-12-30: 点了代付后里面只会有一个谁替他付的选项，并且点完后在主界面会把他们两个人合成同一个). Opened from a transfer still to be
 * made or somebody's statement, it asks one thing: who pays for them. Whoever it is to can be the one: then nobody pays it.
 *
 * It is recorded as a line of the ledger's between the two (Expense.offset, `covers`), seen by everyone. While it is there
 * whatever is one's to pay or to get is the other's, of what is bought later too (core/ledger.ts, joined): one face, one
 * sum, one transfer. Taken out, each is on their own again. Whether the two square it between them is their own
 * business: the ledger doesn't ask.
 *
 * The sums only: Cover.tsx is the screen (tests/split-cover.test.ts).
 */
import { applyChange } from "./changes";
import { balances, headOf, isAmount, nextRot, offsetEnds, settlement, type Expense, type Ledger, type Step } from "./core";

type Two = Pick<Step, "from" | "to">;

const unpaid = (l: Ledger) => settlement(l).steps.filter((s) => !s.paid);

/** Who somebody makes a transfer to now. */
const payees = (steps: Step[], who: string) => new Set(steps.filter((s) => s.from === who).map((s) => s.to));

/**
 * Who could pay for `who`: whoever holds this phone first (`me`), then whoever pays the same people (`to`: the one it was
 * opened from), then whoever else pays anybody, then the rest, as they stand on the roster. Those who are one, once, by
 * whoever pays for them.
 */
export function takersOf(l: Ledger, who: string, to?: string, me?: string): string[] {
  const steps = unpaid(l);
  const theirs = to === undefined ? payees(steps, who) : new Set([to]);
  const you = me === undefined ? undefined : headOf(l, me);
  const rank = (id: string) => (id === you ? 0 : steps.some((s) => s.from === id && theirs.has(s.to)) ? 1 : steps.some((s) => s.from === id) ? 2 : 3);
  return l.members
    .map((m) => m.id)
    .filter((id) => id !== headOf(l, who) && headOf(l, id) === id)
    .sort((a, b) => rank(a) - rank(b));
}

/** Somebody pays for somebody else from now on: the line that says so, with what that comes to as things are. Null when there is nothing of theirs to pay, or it is more than an entry can be. */
export function coverLine(l: Ledger, { from, to }: { /** who pays */ from: string; /** for whom */ to: string }, as: { id: string; at: number }): Omit<Expense, "gone"> | null {
  const amount = -(balances(l)[to] ?? 0);
  if (!isAmount(amount) || headOf(l, from) === headOf(l, to)) return null;
  return { kind: "expense", ...as, payer: to, amount, note: "", split: { how: "equal", among: [from] }, rot: nextRot(l), category: "other", offset: true, covers: true };
}

/** The ledger with that line in it, and what then becomes of whoever pays: every transfer of theirs, whichever way it goes, and the others that are not as they were. Null when it won't have it. */
export function afterCover(l: Ledger, line: Omit<Expense, "gone">): { ledger: Ledger; who: string; own: Step[]; around: Step[] } | null {
  const next = applyChange(l, { do: "expense", expense: line });
  if (!next) return null;
  const key = (s: Step) => `${s.from}>${s.to} ${s.amount}`;
  const was = new Set(unpaid(l).map(key));
  const now = unpaid(next);
  const who = headOf(next, line.payer);
  const mine = (s: Two) => s.from === who || s.to === who;
  return { ledger: next, who, own: now.filter(mine), around: now.filter((s) => !mine(s) && !was.has(key(s))) };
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
