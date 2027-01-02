/**
 * 怎么算出来的 (Steve, 2027-01-02: 点了自己的名字后能看到自己都involve了哪些账单，他要付的钱是怎么计算出来的，如果是合并之后也要显示具体的计算过程):
 * where somebody stands, added up the way a receipt is. Every bill they are in on, and what it adds to what they pay or
 * takes off it; what an earlier ledger left, and what two people changed between them; then what they have transferred
 * already, or got. Those who are one (代付) are each added up first, and then together.
 *
 * It starts from when everyone was last square (core, roundOf): what came before is settled, and adds nothing. A person's
 * statement (People.tsx) has all there ever was (`every`), which comes to the same. The screen is Worked.tsx.
 */
import { expensesOf, hubOf, oneWith, paidBy, portionsOf, roundOf, transfersOf, type Expense, type Ledger, type Step, type Transfer } from "./core";
import { byDay } from "./lines";

/** One bill of somebody's: what they paid of it, what of it is theirs, and what that does to what they pay (above zero more, below less). */
export type WorkedLine = { e: Expense; paid: number; share: number; by: number };
export type Worked = {
  /** each of those who are one, whoever pays first: on their own, just them */
  people: { id: string; lines: WorkedLine[]; by: number }[];
  /** what any of them transferred to somebody else, or got, the latest first */
  transfers: { t: Transfer; by: number }[];
  /** what it all comes to: above zero they pay it, below they get it */
  by: number;
  /** there is more of theirs from before, all of it square */
  earlier: boolean;
};

const sum = (of: { by: number }[]) => of.reduce((n, x) => n + x.by, 0);

export function workedOut(l: Ledger, id: string, every = false): Worked {
  const ids = oneWith(l, id);
  const all = [...expensesOf(l), ...transfersOf(l)];
  const counted = every ? all : roundOf(l);
  const bills = byDay(counted.filter((e): e is Expense => e.kind === "expense" && !e.covers)).flatMap(([, day]) => day);
  const people = ids.map((who) => {
    const lines = bills.flatMap((e): WorkedLine[] => {
      const [paid, share] = [paidBy(e)[who] ?? 0, portionsOf(e, l)[who] ?? 0];
      if (!paid && !share) return [];
      // (a refund the other way round: whoever got it holds everyone's part of it)
      return [{ e, paid, share, by: e.refund ? paid - share : share - paid }];
    });
    return { id: who, lines, by: sum(lines) };
  });
  // (what one of them gave the other is between them)
  const ours = (t: Transfer) => ids.includes(t.from) !== ids.includes(t.to);
  const transfers = counted
    .filter((t): t is Transfer => t.kind === "transfer" && ours(t))
    .sort((a, b) => b.at - a.at)
    .map((t) => ({ t, by: ids.includes(t.from) ? -t.amount : t.amount }));
  const now = new Set<Expense | Transfer>(counted);
  const theirs = (e: Expense | Transfer) => (e.kind === "transfer" ? ours(e) : !e.covers && ids.some((x) => x in paidBy(e) || x in portionsOf(e, l)));
  return { people, transfers, by: people.reduce((n, p) => n + p.by, 0) + sum(transfers), earlier: !every && all.some((e) => !now.has(e) && theirs(e)) };
}

/** Whose sum a transfer comes from: whoever makes it, unless the money only goes through them (都转给一个人): then it is what the other is owed. */
export const whoseSum = (l: Ledger, s: Pick<Step, "from" | "to">): string => (s.from === hubOf(l) ? s.to : s.from);

/** All that somebody is to transfer, or be sent, as the plan has it: more than one, and what they stand at is made up of these. */
export const madeUpOf = (steps: readonly Step[], who: string): Step[] => {
  const left = steps.filter((s) => !s.paid);
  const out = left.filter((s) => s.from === who);
  return out.length ? out : left.filter((s) => s.to === who);
};
