/**
 * 上一本没转的带过来 (Steve, 2026-12-24: 我开了下一个账单后，能不能把之前上一个账单未支付的金额也 carry 进来): what is still to be
 * paid in one ledger goes on to another, and is settled there together with what that one comes to: two dinners, one round
 * of transfers.
 *
 *  - In the new ledger it is one expense (Expense.carried): whoever was owed paid it, whoever owed bears it, each just what
 *    they were owed or owed. It counts in the balances and in nothing that says what was spent.
 *  - In the old one, each transfer it stands for is ticked as taken there (Transfer.moved), so nobody pays twice.
 *  - Taken back, both go, and the old ledger is as it was.
 *
 * People are matched by name, and this phone's owner by who they said they are in each. A transfer goes only when both of
 * the two are in the new ledger; the others stay where they are.
 *
 * The sums and the choosing only: recording it in both is carrying.ts (tests/split-carry.test.ts).
 */
import type { Change } from "./changes";
import { expensesOf, isAmount, lateOn, nextRot, settlement, type Expense, type Ledger, type Step, type Transfer } from "./core";
import { fingerprint, paidId } from "./ops";

/** Who this phone's owner is in each of the two, as far as they have said. */
export type Mes = { old?: string; into?: string };

export type Carry = {
  from: Ledger;
  /** who each of them is in the new ledger, by their id in the old */
  who: Map<string, string>;
  /** the old ledger's transfers still to be made that can go, each with the interest it has come to (`late`: core/late.ts); and those that can't, one of the two not being in the new one */
  steps: Step[];
  stay: Step[];
  /** what those who go are owed (above zero) or owe, interest and all, by their id in the new ledger, in the old one's money: they come to zero */
  nets: Record<string, number>;
  /** what is owed in all; and whether some of it is interest */
  amount: number;
  late: boolean;
};

/** A name, as two ledgers are matched by it. */
const called = (name: string) => name.normalize("NFKC").trim().replace(/\s+/g, " ").toLowerCase();

/** Who of the old ledger is who in the new one: nobody is two of them. */
function sameIn(old: Ledger, into: Ledger, me: Mes): Map<string, string> {
  const who = new Map<string, string>();
  const known = me.old && me.into && old.members.some((m) => m.id === me.old) && into.members.some((m) => m.id === me.into);
  const taken = new Set<string>();
  const is = (a: string, b: string) => {
    who.set(a, b);
    taken.add(b);
  };
  if (known) is(me.old!, me.into!);
  for (const m of old.members) {
    if (known && m.id === me.old) continue;
    const same = into.members.find((x) => called(x.name) === called(m.name) && !taken.has(x.id) && !(known && x.id === me.into));
    if (same) is(m.id, same.id);
  }
  return who;
}

/** What can go from `old` to `into` at this moment, or null when there is nothing. */
export function carryOf(old: Ledger, into: Ledger, me: Mes, now = Date.now()): Carry | null {
  if (old.id === into.id || old.locked !== undefined || into.locked !== undefined) return null;
  const who = sameIn(old, into, me);
  const due = settlement(old).steps.filter((s) => !s.paid);
  const goes = (s: Step) => who.has(s.from) && who.has(s.to);
  // (what a late one has grown by goes with it, and stops growing there)
  const steps = due.filter(goes).map((s) => {
    const late = lateOn(old, s, now);
    return late ? { ...s, late } : s;
  });
  const nets: Record<string, number> = {};
  for (const s of steps) {
    const owed = s.amount + (s.late ?? 0);
    nets[who.get(s.to)!] = (nets[who.get(s.to)!] ?? 0) + owed;
    nets[who.get(s.from)!] = (nets[who.get(s.from)!] ?? 0) - owed;
  }
  for (const [id, n] of Object.entries(nets)) if (!n) delete nets[id];
  const amount = Object.values(nets).reduce((a, n) => a + Math.max(0, n), 0);
  return amount ? { from: old, who, steps, stay: due.filter((s) => !goes(s)), nets, amount, late: steps.some((s) => s.late) } : null;
}

/** When the last thing was recorded in a ledger, and the first. */
const lastAt = (l: Ledger) => Math.max(0, ...l.entries.map((e) => e.at));
const firstAt = (l: Ledger) => Math.min(Infinity, ...l.entries.filter((e) => e.gone === undefined).map((e) => e.at));

/**
 * What could come to `into` from the phone's other ledgers, the one last used first. `before`: only from those that were
 * there before it (everything bought there was, before anything was recorded here), to be asked about by itself.
 */
export function carriesTo(into: Ledger, others: { ledger: Ledger; me?: string }[], me: string | undefined, before = false): Carry[] {
  const began = firstAt(into);
  return others
    .filter(({ ledger }) => !before || lastAt({ ...ledger, entries: expensesOf(ledger).filter((e) => !e.offset) }) < began)
    .flatMap(({ ledger, me: old }) => carryOf(ledger, into, { old, into: me }) ?? [])
    .sort((a, b) => lastAt(b.from) - lastAt(a.from));
}

/**
 * The changes that carry it over: the expense for the new ledger, and the ticks for the old one. `across`: a sum in the old
 * ledger's money in the new one's (left out: they are the same). The same transfers carried from two phones at once make the
 * same entry, so it counts once.
 */
export function carryChanges(c: Carry, into: Ledger, say: { at: number; note: string; across?: (n: number) => number }): { expense: Extract<Change, { do: "expense" }>; ticks: Extract<Change, { do: "transfer" }>[] } | null {
  const { at, note, across = (n) => n } = say;
  const own = c.steps.map((s) => ({ s, id: paidId(c.from, s) }));
  const id = `carry-${fingerprint([c.from.id, into.id, ...own.map((x) => x.id).sort()].join("|"))}`;
  const paid: [string, number][] = [];
  const owes: [string, number][] = [];
  // (in the roster's order, so every phone writes it the same)
  for (const m of into.members) {
    const n = c.nets[m.id] ?? 0;
    const there = Math.sign(n) * across(Math.abs(n));
    if (there > 0) paid.push([m.id, there]);
    else if (there < 0) owes.push([m.id, -there]);
  }
  if (!paid.length || !owes.length) return null;
  const amount = paid.reduce((a, [, n]) => a + n, 0);
  // (more than one entry can be: a hundred million)
  if (!isAmount(amount)) return null;
  // (across a rate the cents of the two sides may come out a little apart: whoever owes the most has the difference)
  const most = owes.reduce((a, b) => (b[1] > a[1] ? b : a));
  most[1] += amount - owes.reduce((a, [, n]) => a + n, 0);
  if (most[1] <= 0) return null;
  const expense: Omit<Expense, "gone"> = {
    kind: "expense",
    id,
    at,
    payer: paid.reduce((a, b) => (b[1] > a[1] ? b : a))[0],
    amount,
    note,
    split: owes.length === 1 ? { how: "equal", among: [owes[0][0]] } : { how: "exact", amounts: Object.fromEntries(owes) },
    rot: nextRot(into),
    ...(paid.length > 1 ? { payers: Object.fromEntries(paid) } : {}),
    category: "other",
    carried: { from: c.from.id, name: c.from.name },
  };
  return { expense: { do: "expense", expense }, ticks: own.map(({ s, id: tick }) => ({ do: "transfer", transfer: { id: tick, at, from: s.from, to: s.to, amount: s.amount, ...(s.late ? { late: s.late } : {}), moved: { to: into.id, name: into.name, as: id } } })) };
}

/** The old ledger's ticks that went into one entry of the new one, still ticked. */
export const ticksOf = (old: Ledger, entry: string): Transfer[] => old.entries.filter((e): e is Transfer => e.kind === "transfer" && e.gone === undefined && e.moved?.as === entry);
