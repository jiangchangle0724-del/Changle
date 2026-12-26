/**
 * 改金额 (Steve, 2026-12-25: tap a person and pay less, more, or a sum of their own, for something else between the two:
 * 我之前在别的事情上欠了 20 刀，那我可以在这边抵消). Opened from a transfer, that transfer's amount; from somebody's statement,
 * what they pay (or get) in all. One other person makes up the difference.
 *
 * It is recorded as one line of the ledger's (Expense.offset): who makes it up, whom it goes to, how much, and why if they
 * say. So everyone sees it, it counts in the balances and in nothing that was spent, a new expense afterwards changes
 * nothing about it, and taking it out puts everything back. The transfer between the two takes it, and the others stay as
 * they were (core/ledger.ts, settlement); where one can't, that is known before it is recorded (`after`).
 *
 * The sums only: Adjust.tsx is the screen (tests/split-offset.test.ts).
 */
import { applyChange } from "./changes";
import type { ExpenseEdit } from "./ops";
import { balances, offsetEnds, isAmount, nextRot, openOffsets, settlement, type Expense, type Ledger, type Step } from "./core";

/**
 * Is the button there yet? The server is a minute or so behind the page as a change goes live, and would keep a line
 * made in that minute as an expense like any other. So it learns them first, and the button comes with the next change.
 */
export const OFFSETS_OPEN: boolean = false;

/** Less by so much, more by so much, or so much in all. */
export type Way = "less" | "more" | "to";
export const WAYS: Way[] = ["less", "more", "to"];

/** The most people who may make it up that are asked about: you, and the likeliest two. */
const OTHERS_MOST = 3;

/** What is being changed. */
export type Sides = {
  /** whose amount it is */
  who: string;
  /** what they pay of it as it stands, or get (`pays` false) */
  amount: number;
  pays: boolean;
  /** who can make up the difference, the likeliest first */
  others: string[];
  /** the transfer it is, from and to; without one it is all they pay, or get */
  on?: [from: string, to: string];
};

/**
 * A transfer opened by `me`: of the two it is between, the other one's amount, made up by me. Between two others it is
 * the payer's, and I make it up, or whoever is paid does. (Me only where it is this transfer that changes for it:
 * somebody who also pays me straight pays me less then, and this one stays as it was.)
 */
export function sidesOf(l: Ledger, s: Pick<Step, "from" | "to" | "amount">, me: string | undefined): Sides {
  const on: Sides["on"] = [s.from, s.to];
  if (me === s.from) return { who: s.to, amount: s.amount, pays: false, others: [me], on };
  const sides: Sides = { who: s.from, amount: s.amount, pays: true, others: [s.to], on };
  if (me === undefined || me === s.to) return sides;
  const line = offsetOf(l, { sides, other: me, way: "less", typed: 1 }, { id: "?", at: 0, note: "" });
  const then = line && after(l, line, sides);
  return then && !then.own.some((x) => x.amount === s.amount) ? { ...sides, others: [me, s.to] } : sides;
}

/** All that somebody pays or gets, from their statement: made up by me, or by whoever they pay or are paid by. Null when it is mine, or they are square: there is nothing of theirs to change. */
export function sidesFor(l: Ledger, who: string, me: string | undefined): Sides | null {
  const net = balances(l)[who] ?? 0;
  if (!net || who === me) return null;
  const across = unpaid(l)
    .filter((s) => s.from === who || s.to === who)
    .sort((a, b) => b.amount - a.amount)
    .map((s) => (s.from === who ? s.to : s.from));
  return { who, amount: Math.abs(net), pays: net < 0, others: [...new Set(me === undefined ? across : [me, ...across])].slice(0, OTHERS_MOST) };
}

/** The line that does it; null when it changes nothing, or is more than an entry can be. `typed` is in the ledger's smallest units, 0 too for a sum of nothing. */
export function offsetOf(l: Ledger, ask: { sides: Sides; other: string; way: Way; typed: number }, as: { id: string; at: number; note: string }): Omit<Expense, "gone"> | null {
  const { sides, other, way, typed } = ask;
  const { who, amount, pays } = sides;
  const less = way === "less" ? typed : way === "more" ? -typed : amount - typed;
  if (!isAmount(Math.abs(less)) || who === other) return null;
  // (somebody who pays less is made up to; somebody who gets less makes it up)
  const up = less > 0 === pays;
  return {
    kind: "expense",
    id: as.id,
    at: as.at,
    payer: up ? who : other,
    amount: Math.abs(less),
    note: as.note,
    split: { how: "equal", among: [up ? other : who] },
    rot: nextRot(l),
    category: "other",
    offset: true,
  };
}

/** 之前欠小美 20, said in a line (sentence.ts, owed): the same line, whoever is owed getting it from whoever owes; in the ledger's own currency, whatever it was said in. */
export const owedLine = ({ payer, amount, note, split, date }: Pick<ExpenseEdit, "payer" | "amount" | "note" | "split" | "date">, as: { id: string; at: number; rot: number }): Omit<Expense, "gone"> => ({
  kind: "expense",
  ...as,
  payer,
  amount,
  note,
  split,
  category: "other",
  ...(date ? { date } : {}),
  offset: true,
});

const same = (a: Step, b: Step) => a.from === b.from && a.to === b.to && a.amount === b.amount;
const unpaid = (l: Ledger) => settlement(l).steps.filter((s) => !s.paid);

/** What it does: the ledger with it, what then becomes of what was changed (that transfer, whichever way it goes now, or all of theirs), and the other transfers that are not as they were. Null when the ledger won't have it. */
export function after(l: Ledger, line: Omit<Expense, "gone">, { who, on }: Pick<Sides, "who" | "on">): { ledger: Ledger; own: Step[]; around: Step[] } | null {
  const next = applyChange(l, { do: "expense", expense: line });
  if (!next) return null;
  const was = unpaid(l);
  const now = unpaid(next);
  const its = (s: Step) => (on ? on.includes(s.from) && on.includes(s.to) : s.from === who || s.to === who);
  return { ledger: next, own: now.filter(its), around: now.filter((s) => !its(s) && !was.some((w) => same(w, s))) };
}

/** One change, as it tells on an amount: the entry, and how much more of it there is for it (below zero: less). */
export type Told = { e: Expense; by: number };

const entryOf = (l: Ledger, id: string) => l.entries.find((e): e is Expense => e.kind === "expense" && e.id === id && e.gone === undefined);

/** What was changed on a transfer still to be made, the newest first. */
export const changedOn = (l: Ledger, s: Pick<Step, "changed">): Told[] =>
  (s.changed ?? []).flatMap(({ id, by }) => {
    const e = entryOf(l, id);
    return e ? [{ e, by }] : [];
  }).reverse();

/** And in all that somebody pays, or gets, now. */
export function changedFor(l: Ledger, who: string): Told[] {
  const pays = (balances(l)[who] ?? 0) < 0;
  return openOffsets(l)
    .flatMap((e) => {
      const { from, to } = offsetEnds(e);
      return who === from || who === to ? [{ e, by: (who === from) === pays ? e.amount : -e.amount }] : [];
    })
    .reverse();
}
