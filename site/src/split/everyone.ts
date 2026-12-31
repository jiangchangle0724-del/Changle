/**
 * 所有人 (Steve, 2026-12-30: 这里应该可以点进去看所有参与的人，可以一键删除，和手动添加新的玩家。并且会弹出一个选项问你是不是要apply 到所有的
 * 账单里面): somebody comes into a ledger that has expenses already, or leaves it, and the one question is what of those.
 *
 * Coming in, they can be counted in on what was bought before too: `earlier` says which expenses that could be, and which of
 * them are everybody's (this round's, shared by all who are still counted): those are what 都算上 means. One split by typed
 * amounts can't take anybody in by itself: somebody has to say how much.
 *
 * Leaving, the others can share what was theirs (`takeOff`), as long as nothing holds them (`tiesOf`): money they paid or
 * transferred is theirs, and a typed amount has no one else to go to. Or what is there stays, and only what is recorded
 * from here on goes without them (Member.away).
 *
 * Each comes as the changes to make and the changes that take them back. The sums only: Everyone.tsx is the screen
 * (tests/split-everyone.test.ts).
 */
import { applyChange, type Change } from "./changes";
import { boughtOf, portionsOf, roundOf, type Entry, type Expense, type Ledger, type Split } from "./core";
import { staying, whoIsIn } from "./ops";

/** The changes to make, and those that take them back. */
export type Both = { go: Change[]; back: Change[] };

/** The ledger with these made, each as far as it still fits. */
export const madeOf = (l: Ledger, changes: Change[]): Ledger => changes.reduce((x, c) => applyChange(x, c) ?? x, l);

/** Do they share an expense, whatever it comes to for them? */
const isIn = (e: Expense, id: string) => (e.split.how === "equal" ? e.split.among.includes(id) : e.split.how === "shares" ? (e.split.shares[id] ?? 0) > 0 : (e.split.amounts[id] ?? 0) > 0) || !!e.items?.some((it) => (it.by?.[id] ?? 0) > 0);

/** An expense shared another way, and nothing else about it touched. */
const shared = (e: Expense, split: Split): Change => ({ do: "edit", entry: e.id, to: { payer: e.payer, amount: e.amount, note: e.note, split } });

/** What they bear of everything bought, together. */
export const bears = (l: Ledger, who: string[]): number => boughtOf(l).reduce((sum, e) => sum + (e.refund ? -1 : 1) * who.reduce((n, id) => n + (portionsOf(e, l)[id] ?? 0), 0), 0) || 0;

/** The expenses there are that people who just came in could be counted in on, the latest first, and whether each is everybody's; and how many can't take them, split by typed amounts. */
export function earlier(l: Ledger, who: string[]): { all: { entry: Expense; ours: boolean }[]; typed: number } {
  const rest = staying(l).filter((id) => !who.includes(id));
  const round = new Set<Entry>(roundOf(l));
  const open = boughtOf(l).filter((e) => who.some((id) => !isIn(e, id)));
  return {
    all: open
      .filter((e) => e.split.how !== "exact")
      .map((entry) => ({ entry, ours: round.has(entry) && rest.every((id) => isIn(entry, id)) }))
      .reverse(),
    typed: open.filter((e) => e.split.how === "exact").length,
  };
}

/** They share these expenses too: evenly with the rest, or with one share where it goes by shares. */
export function countIn(l: Ledger, which: string[], who: string[]): Both {
  const roster = l.members.map((m) => m.id);
  const all = boughtOf(l).filter((e) => which.includes(e.id) && e.split.how !== "exact" && who.some((id) => !isIn(e, id)));
  const withThem = (s: Split): Split => {
    if (s.how === "equal") return { how: "equal", among: roster.filter((id) => s.among.includes(id) || who.includes(id)) };
    return s.how === "shares" ? { how: "shares", shares: { ...s.shares, ...Object.fromEntries(who.filter((id) => !((s.shares[id] ?? 0) > 0)).map((id) => [id, 1])) } } : s;
  };
  return { go: all.map((e) => shared(e, withThem(e.split))), back: all.map((e) => shared(e, e.split)) };
}

/** What holds somebody in what is there: what they paid, what is typed as theirs, what is theirs alone, what they transferred or got, amounts changed with them, and what was brought from another ledger. */
export type Ties = { paid: Expense[]; typed: Expense[]; alone: Expense[]; moved: number; changed: number; brought: number };

/** Null when nothing does. */
export function tiesOf(l: Ledger, id: string): Ties | null {
  const ties: Ties = { paid: [], typed: [], alone: [], moved: 0, changed: 0, brought: 0 };
  for (const e of l.entries) {
    if (e.gone !== undefined || !whoIsIn(e).includes(id)) continue;
    if (e.kind === "transfer") ties.moved++;
    else if (e.covers) continue;
    else if (e.offset) ties.changed++;
    else if (e.carried) ties.brought++;
    else if (e.payer === id || (e.payers?.[id] ?? 0) > 0) ties.paid.push(e);
    else if (e.split.how === "exact") {
      if ((e.split.amounts[id] ?? 0) > 0) ties.typed.push(e);
    } else if (!without(e.split, id)) ties.alone.push(e);
  }
  return ties.paid.length + ties.typed.length + ties.alone.length + ties.moved + ties.changed + ties.brought ? ties : null;
}

/** How an expense is shared with one person less; null when that leaves nobody. */
function without(s: Split, id: string): Split | null {
  if (s.how === "equal") {
    const among = s.among.filter((x) => x !== id);
    return among.length ? { how: "equal", among } : null;
  }
  const less = (of: Record<string, number>) => Object.fromEntries(Object.entries(of).filter(([x]) => x !== id));
  if (s.how === "exact") return { how: "exact", amounts: less(s.amounts) };
  const shares = less(s.shares);
  return Object.values(shares).some((n) => n > 0) ? { how: "shares", shares } : null;
}

/**
 * Somebody taken off the ledger, and out of everything on it: the others share what they shared, a receipt's line they had
 * is nobody's again, and whoever paid for them, or they for somebody (代付), does no more. `n`: how many expenses that is, and
 * `amount` what they bore of them. Null when something holds them (tiesOf), or they are the last one.
 */
export function takeOff(l: Ledger, id: string, now = Date.now()): (Both & { n: number; amount: number }) | null {
  const at = l.members.findIndex((m) => m.id === id);
  const who = l.members[at];
  if (!who || tiesOf(l, id)) return null;
  const go: Change[] = [];
  const back: Change[] = [];
  let n = 0;
  for (const e of l.entries) {
    if (e.gone !== undefined || e.kind !== "expense" || !whoIsIn(e).includes(id)) continue;
    if (e.covers) {
      go.push({ do: "out", entry: e.id, at: now });
      back.push({ do: "back", entry: e.id });
      continue;
    }
    n++;
    const lines = (e.items ?? []).filter((it) => it.by && id in it.by);
    go.push(...lines.map((it): Change => ({ do: "claim", entry: e.id, item: it.id, member: id, portion: 0 })));
    const split = without(e.split, id)!;
    if (whoIsIn({ ...e, items: undefined }).includes(id)) {
      go.push(shared(e, split));
      back.push(shared(e, e.split));
    }
    back.push(...lines.map((it): Change => ({ do: "claim", entry: e.id, item: it.id, member: id, portion: it.by![id] })));
  }
  go.push({ do: "remove", member: id, name: who.name });
  const next = l.members[at + 1]?.id;
  // (back on it first, where they were, and as they were: what names them can only come back then)
  const again: Change[] = [
    { do: "member", member: { id, name: who.name }, ...(next === undefined ? {} : { before: next }) },
    ...(who.pay ? [{ do: "pay" as const, member: id, pay: who.pay }] : []),
    ...(who.code ? [{ do: "code" as const, member: id, code: who.code }] : []),
    ...(who.away ? [{ do: "away" as const, member: id, away: true }] : []),
    // (kept that way by whoever started the ledger, only they can put it back)
    ...(l.hub === id ? [l.kept ? { do: "way" as const, member: id, kept: true } : { do: "hub" as const, member: id }] : []),
  ];
  if (madeOf(l, go).members.some((m) => m.id === id)) return null;
  return { go, back: [...again, ...back], n, amount: bears(l, [id]) };
}

/** People who came in a moment ago, off the ledger again: with whatever they were counted in on given back first (`counted`, countIn's). */
export const cameIn = (who: { id: string; name: string }[], counted?: Both): Change[] => [...(counted?.back ?? []), ...who.map((m): Change => ({ do: "remove", member: m.id, name: m.name }))];
