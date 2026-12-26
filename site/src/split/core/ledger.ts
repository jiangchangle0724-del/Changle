/**
 * A ledger: who is in it, what was paid, and who has paid whom back. From those, what everyone is
 * owed or owes (balances) and the transfers that square it up (settlement).
 *
 * Every entry is made on a phone with an id of its own, so one sent twice is still one entry.
 * An entry taken out keeps its place with `gone` set (it can come back), and counts for nothing.
 */
import { itemPortions, soundItems } from "./items";
import { isAmount, isRate } from "./money";
import { bend, settle, settleThrough, takeOver, type Move } from "./settle";
import { isShares, oddUnits, portions, weightsOf } from "./split";
import type { CarriedMove, Entry, Expense, Ledger, Transfer } from "./types";

/** The most people one ledger holds. */
export const MAX_MEMBERS = 30;

/** What is wrong with an expense, for the screen to say; null when it is sound. */
export type Problem =
  /** the amount isn't a whole number of smallest units above zero */
  | { what: "amount" }
  /** whoever paid isn't in the ledger */
  | { what: "payer" }
  /** it is shared between nobody */
  | { what: "nobody" }
  /** someone it is shared with isn't in the ledger, or holds a share that isn't a whole number from 1 up */
  | { what: "member" }
  /** typed amounts don't add up: `off` is what is still to hand out (above zero) or handed out too much (below) */
  | { what: "sum"; off: number }
  /** the other currency's amount or rate isn't one */
  | { what: "rate" }
  /** several paid it (types.ts, payers), and what each paid isn't two or more of the ledger's people, each more than nothing, adding up to it, with `payer` among them, in the ledger's own currency */
  | { what: "payers" }
  /** its receipt's lines (types.ts, items) aren't sound (core/items.ts), or it is split by amounts, or a refund */
  | { what: "items" };

/** What is wrong with this expense in a ledger with these members, or null. */
export function problem(e: Pick<Expense, "payer" | "amount" | "split" | "paidIn" | "payers"> & Partial<Pick<Expense, "items" | "refund">>, roster: string[]): Problem | null {
  if (!isAmount(e.amount)) return { what: "amount" };
  if (!roster.includes(e.payer)) return { what: "payer" };
  const s = e.split;
  if (s.how === "equal") {
    if (!s.among.length) return { what: "nobody" };
    if (s.among.some((id) => !roster.includes(id)) || new Set(s.among).size !== s.among.length) return { what: "member" };
  } else if (s.how === "shares") {
    const held = Object.entries(s.shares).filter(([, n]) => n !== 0);
    if (!held.length) return { what: "nobody" };
    if (held.some(([id, n]) => !roster.includes(id) || !isShares(n))) return { what: "member" };
  } else {
    const owed = Object.entries(s.amounts).filter(([, n]) => n !== 0);
    if (!owed.length) return { what: "nobody" };
    if (owed.some(([id, n]) => !roster.includes(id) || !isAmount(n))) return { what: "member" };
    const off = e.amount - owed.reduce((a, [, n]) => a + n, 0);
    if (off !== 0) return { what: "sum", off };
  }
  if (e.paidIn && (!isAmount(e.paidIn.amount) || !isRate(e.paidIn.rate))) return { what: "rate" };
  // (none: one paid it all; null, as a draft says it, is none too)
  if (e.payers) {
    const paid = Object.entries(e.payers);
    if (e.paidIn || paid.length < 2 || !(e.payer in e.payers) || paid.some(([id, n]) => !roster.includes(id) || !isAmount(n)) || paid.reduce((a, [, n]) => a + n, 0) !== e.amount) return { what: "payers" };
  }
  // (none: not itemized; the lines are shared out by the split's weights, which one by amounts hasn't)
  if (e.items && (e.refund || e.split.how === "exact" || !soundItems(e.items, roster))) return { what: "items" };
  return null;
}

/**
 * A transfer that counts: a whole amount above zero, between two different members of the ledger.
 * It can be more than one entry can be: someone who paid for several big things is owed their sum.
 */
export const soundTransfer = (t: Pick<Transfer, "from" | "to" | "amount">, roster: string[]) =>
  Number.isSafeInteger(t.amount) && t.amount > 0 && t.from !== t.to && roster.includes(t.from) && roster.includes(t.to);

const rosterOf = (l: Ledger) => l.members.map((m) => m.id);

/** Still in the ledger: `gone` holds no time at all. (Any number is a time it was taken out, 0 too.) */
const kept = (e: { gone?: number }) => e.gone === undefined;

/** The expenses that count: not taken out, and sound. */
export const expensesOf = (l: Ledger): Expense[] => {
  const roster = rosterOf(l);
  return l.entries.filter((e): e is Expense => e.kind === "expense" && kept(e) && !problem(e, roster));
};

/** What was bought here: the expenses that count, but for what was brought from another ledger (it was spent there), and what two people changed between them (types.ts, offset). */
export const boughtOf = (l: Ledger): Expense[] => expensesOf(l).filter((e) => !e.carried && !e.offset);

/** An amount changed between two people (types.ts, offset): one gets it, one other makes it up, and nothing else is said of it. */
export const soundOffset = (e: Pick<Expense, "payer" | "split"> & Partial<Expense>) =>
  e.split.how === "equal" && e.split.among.length === 1 && e.split.among[0] !== e.payer && !e.payers && !e.paidIn && !e.refund && !e.items && !e.carried && !e.tip && !e.tax;

/**
 * The transfers that something brought from another ledger stands for (types.ts, CarriedMove): between two different people
 * here, each a whole amount above nothing and none twice, and all of them together leaving everyone just where the entry
 * does.
 */
export function soundMoves(moves: CarriedMove[], e: Pick<Expense, "payer" | "amount" | "split" | "rot" | "payers">, l: Ledger): boolean {
  const roster = rosterOf(l);
  if (!moves.every((m) => soundTransfer(m, roster)) || new Set(moves.map((m) => `${m.from}>${m.to}`)).size !== moves.length) return false;
  const nets = new Map<string, number>();
  const add = (id: string, n: number) => nets.set(id, (nets.get(id) ?? 0) + n);
  for (const m of moves) {
    add(m.to, m.amount);
    add(m.from, -m.amount);
  }
  for (const [id, n] of Object.entries(paidBy(e))) add(id, -n);
  for (const [id, n] of Object.entries(portions(e.amount, e.split, e.rot, roster))) add(id, n);
  return [...nets.values()].every((n) => n === 0);
}

/** The transfers that count: not taken out, and sound; and one that pays a part of what was brought from another ledger (types.ts, part), while that is here. */
export const transfersOf = (l: Ledger): Transfer[] => {
  const roster = rosterOf(l);
  const brought = new Set(l.entries.some((e) => e.kind === "transfer" && e.part !== undefined) ? expensesOf(l).filter((e) => e.carried).map((e) => e.id) : []);
  return l.entries.filter((e): e is Transfer => e.kind === "transfer" && kept(e) && soundTransfer(e, roster) && (e.part === undefined || brought.has(e.part)));
};

/** What each member bears of one expense, by member id: by its split, or by what each had of its receipt's lines (core/items.ts). */
export const portionsOf = (e: Expense, l: Ledger) => (e.items ? itemPortions(e.amount, e.items, e.split, e.rot, rosterOf(l)) : portions(e.amount, e.split, e.rot, rosterOf(l)));

/** Everything spent, in smallest units. */
/** Who paid an expense, and how much each: `payers`, or `payer` all of it. */
export const paidBy = (e: Pick<Expense, "payer" | "amount" | "payers">): Record<string, number> => e.payers ?? { [e.payer]: e.amount };

/** What was spent in all: the expenses, less the refunds (types.ts, refund). */
export const spent = (l: Ledger) => boughtOf(l).reduce((a, e) => a + (e.refund ? -e.amount : e.amount), 0);

/**
 * Whose turn it is for the odd cents on the next expense: one place on for every odd cent any
 * expense in the ledger has handed out, the ones taken out included (so taking one out or putting
 * it back never moves anyone else's cent).
 */
export function nextRot(l: Ledger): number {
  const roster = rosterOf(l);
  let n = 0;
  for (const e of l.entries) {
    if (e.kind !== "expense" || problem(e, roster)) continue;
    const weights = weightsOf(e.split, roster);
    if (weights) n += oddUnits(e.amount, weights);
  }
  return n;
}

/** Who makes up an amount changed between two people, and who it goes to. */
export const offsetEnds = (e: Pick<Expense, "payer" | "split">) => ({ from: e.split.how === "equal" ? e.split.among[0] : e.payer, to: e.payer });

/** `but`: expenses left out of it */
function netsOf(l: Ledger, withTransfers: boolean, but: Expense[] = []): number[] {
  const roster = rosterOf(l);
  const at = new Map(roster.map((id, i) => [id, i]));
  const nets = roster.map(() => 0);
  for (const e of expensesOf(l)) {
    if (but.includes(e)) continue;
    // (a refund the other way round: whoever got it holds everyone's part of it)
    const way = e.refund ? -1 : 1;
    for (const [id, n] of Object.entries(paidBy(e))) nets[at.get(id)!] += way * n;
    for (const [id, part] of Object.entries(portionsOf(e, l))) nets[at.get(id)!] -= way * part;
  }
  if (withTransfers)
    for (const t of transfersOf(l)) {
      nets[at.get(t.from)!] += t.amount;
      nets[at.get(t.to)!] -= t.amount;
    }
  return nets;
}

/**
 * Where everyone stands, by member id: what they paid, less what they bear, plus what they have
 * paid back, less what they were paid back. Above zero they are owed, below they owe. Always adds
 * up to zero.
 */
export function balances(l: Ledger): Record<string, number> {
  const nets = netsOf(l, true);
  return Object.fromEntries(l.members.map((m, i) => [m.id, nets[i]]));
}

/**
 * The transfers made since everyone was last square, in the order they were recorded: this round's. (A ledger that
 * is kept for months has squared up before, and what was paid then is history. Square now: the round that just ended.)
 */
export function sinceSquare(l: Ledger): Transfer[] {
  const made = transfersOf(l);
  if (!made.length) return [];
  const nets = standing(l);
  const all = [...expensesOf(l), ...made].sort((a, b) => a.at - b.at);
  let from = 0;
  all.slice(0, -1).forEach((e, i) => {
    nets.add(e);
    if (nets.square()) from = i + 1;
  });
  return all.slice(from).filter((e): e is Transfer => e.kind === "transfer");
}

/** Where everyone stands, one entry after another. */
function standing(l: Ledger) {
  const nets = new Map(rosterOf(l).map((id) => [id, 0]));
  const add = (id: string, n: number) => nets.set(id, nets.get(id)! + n);
  return {
    of: (id: string) => nets.get(id)!,
    square: () => [...nets.values()].every((n) => n === 0),
    add(e: Expense | Transfer) {
      if (e.kind === "transfer") {
        add(e.from, e.amount);
        add(e.to, -e.amount);
        return;
      }
      const way = e.refund ? -1 : 1;
      for (const [id, n] of Object.entries(paidBy(e))) add(id, way * n);
      for (const [id, part] of Object.entries(portionsOf(e, l))) add(id, -way * part);
    },
  };
}

/** Everyone who has been square at some moment since an entry was recorded, right after it included: whatever it left them to pay is behind them. */
export function squaredSince(l: Ledger, entry: string): Set<string> {
  const count = new Set<Entry>([...expensesOf(l), ...transfersOf(l)]);
  const nets = standing(l);
  const square = new Set<string>();
  let there = false;
  for (const e of l.entries) {
    if (!count.has(e)) continue;
    nets.add(e);
    there ||= e.id === entry;
    if (there) for (const m of l.members) if (nets.of(m.id) === 0) square.add(m.id);
  }
  return square;
}

/**
 * The amounts changed between two people (types.ts, offset) that still tell in what is owed now, oldest first: not one that
 * either of the two has squared up since. Of somebody who pays for somebody else (covers) it is they who have to: the
 * other is square by it.
 */
export function openOffsets(l: Ledger): Expense[] {
  if (!l.entries.some((e) => e.kind === "expense" && e.offset)) return [];
  const count = new Set<Entry>([...expensesOf(l), ...transfersOf(l)]);
  const nets = standing(l);
  let open: Expense[] = [];
  for (const e of l.entries) {
    if (!count.has(e)) continue;
    nets.add(e);
    if (e.kind === "expense" && e.offset) open.push(e);
    open = open.filter((o) => (o.covers ? [offsetEnds(o).from] : Object.values(offsetEnds(o))).every((id) => nets.of(id) !== 0));
  }
  return open;
}

/**
 * One line of the plan to settle up; `paid` is the id of the transfer that did it, once it is done, and `late` the
 * interest paid with it (late.ts). `changed`: what 改金额 did to it, or 替别人付, oldest first: which entry, and how much more
 * of it there is for it (below zero: less).
 */
export type Step = { from: string; to: string; amount: number; paid?: string; late?: number; changed?: { id: string; by: number }[] };

export type Settlement = {
  /** the transfers that square everything up, in a steady order */
  steps: Step[];
  /** transfers already made that are not one of the steps (see below), oldest first; what was paid of another ledger's by itself (types.ts, part) is always one */
  others: Transfer[];
  /** nobody owes anybody */
  clear: boolean;
};

/** What has been paid this round that isn't one of the plan's own steps (settlement, `others`), in the order it was: it stays in the pictures of the plan beside them. */
export function alongside(l: Ledger, plan: Settlement): Transfer[] {
  if (!plan.others.length) return [];
  const others = new Set(plan.others.map((t) => t.id));
  return sinceSquare(l).filter((t) => others.has(t.id));
}

/**
 * The plan to settle up, and how far along it is.
 *
 * The plan is worked out from the expenses alone, and a transfer someone marks as made ticks its
 * step off. So the plan holds still while people pay one by one: the picture sent to the group
 * chat and the screen keep saying the same thing. (Working it out afresh from what is still owed
 * after every payment could hand the people who haven't paid yet a different, equally short plan.)
 *
 * An amount changed between two people (types.ts, offset) changes the transfer between them and leaves the rest as
 * they were (settle.ts, bend), as long as that is still the fewest there can be. Somebody who pays for somebody else
 * (covers) makes their transfers in their place (takeOver), and for that there may be one more than the fewest: better
 * than somebody else's changing under them. And what was paid by itself of what came from another ledger (part) is no
 * step: whoever paid it has that much less to make, the same way.
 *
 * A transfer that matches no step (a new expense changed the plan after it was made, or it was a
 * different amount) can't be ticked off anything: then the plan is what is still owed now, and
 * every transfer made so far is listed in `others`.
 */
export function settlement(l: Ledger): Settlement {
  const ids = rosterOf(l);
  // (都转给一个人: through the person the ledger says, while they are on its roster)
  const hub = l.hub === undefined ? -1 : ids.indexOf(l.hub);
  const plan = (nets: number[]): Step[] => (hub >= 0 ? settleThrough(nets, hub) : settle(nets)).map((m) => ({ from: ids[m.from], to: ids[m.to], amount: m.amount }));
  const made = transfersOf(l).sort((a, b) => a.at - b.at);
  const parts = made.filter((t) => t.part !== undefined);
  const offsets = expensesOf(l).filter((e) => e.offset);
  const covers = (some: Expense[]) => some.filter((e) => e.covers).length;
  // what happened since the expenses, in the order it did: a transfer ticks its step off, an amount changed changes what is still to be paid
  let open = plan(netsOf(l, false, offsets));
  const done: Step[] = [];
  let fits = true;
  const after = new Set<Entry>([...made, ...offsets]);
  for (const e of l.entries) {
    if (!after.has(e)) continue;
    if (e.kind === "expense") {
      open = laid(open, e, ids, hub);
      continue;
    }
    if (e.part !== undefined) {
      // (unless the money would go round through somebody for it, or in more transfers than there have to be: then it is worked out afresh)
      const less = laid(open, e, ids, hub);
      const again = plan(owedBy(less, ids));
      open = less.length > again.length || (hub < 0 && less.some((s) => less.some((x) => x.to === s.from))) ? again : less;
      continue;
    }
    const step = open.find((s) => s.from === e.from && s.to === e.to && s.amount === e.amount);
    if (step) {
      open = open.filter((s) => s !== step);
      done.push({ ...step, paid: e.id, ...(e.late ? { late: e.late } : {}) });
    } else fits = false;
  }
  const plain = !offsets.length && !parts.length;
  const now = !fits || !plain ? plan(netsOf(l, true)) : [];
  if (fits && (plain || open.length <= now.length + covers(offsets))) {
    const place = (s: Step) => ids.indexOf(s.from) * ids.length + ids.indexOf(s.to);
    return { steps: [...done, ...open].sort((a, b) => place(a) - place(b)), others: parts, clear: !open.length };
  }
  const still = openOffsets(l);
  const rest = still.reduce((steps, e) => laid(steps, e, ids, hub), plan(netsOf(l, true, still)));
  const steps = still.length && rest.length <= now.length + covers(still) ? rest : now;
  return { steps, others: made, clear: !steps.length };
}

/** What these transfers square: what each one is owed (above zero) or owes, in the roster's order. */
function owedBy(steps: Step[], ids: string[]): number[] {
  const nets = ids.map(() => 0);
  for (const s of steps) {
    nets[ids.indexOf(s.to)] += s.amount;
    nets[ids.indexOf(s.from)] -= s.amount;
  }
  return nets;
}

/**
 * What two people did between them, laid on the transfers still to be made. An amount changed, or somebody paying for
 * somebody else: each transfer it alters says so (Step.changed). A part of another ledger's paid by itself: whoever paid
 * has that much less to make, and whoever was paid that much less to come; it says so itself, beside the plan.
 */
function laid(open: Step[], e: Expense | Transfer, ids: string[], hub: number): Step[] {
  const at = (id: string) => ids.indexOf(id);
  const { from, to } = e.kind === "expense" ? offsetEnds(e) : { from: e.to, to: e.from };
  const moves = open.map((s): Move => ({ from: at(s.from), to: at(s.to), amount: s.amount }));
  const lay = e.kind === "expense" && e.covers ? takeOver : bend;
  return lay(moves, { from: at(from), to: at(to), amount: e.amount }, hub).map((m) => {
    const [from, to] = [ids[m.from], ids[m.to]];
    const was = open.find((s) => s.from === from && s.to === to);
    // (it went the other way so far)
    const other = open.find((s) => s.from === to && s.to === from);
    const by = m.amount - (was?.amount ?? 0) + (other?.amount ?? 0);
    if (was && !by) return was;
    const before = was?.changed ?? other?.changed?.map((c) => ({ id: c.id, by: -c.by })) ?? [];
    if (e.kind === "transfer") return { from, to, amount: m.amount, ...(before.length ? { changed: before } : {}) };
    return { from, to, amount: m.amount, changed: [...before, { id: e.id, by }] };
  });
}

/** Someone everyone could pay (collectors), and how many have paid them already. */
export type Collector = { id: string; has: number };

/**
 * 都转给一个人: whom it makes sense to pay, the best first (Steve, 2026-12-24: 只能选最 make sense 的那个人). Those who are
 * owed, the most first. Anyone else would only pass the money on: one transfer more, and a picture that goes back and
 * forth. Before them all, whoever has been collecting: everyone who has paid this round paid them what the plan
 * through them says, so the rest go on as they were told, even once what came in is more than they are owed (not once
 * it is just what they are owed: they are done).
 */
export function collectors(l: Ledger): Collector[] {
  const nets = netsOf(l, true);
  return rosterOf(l)
    .map((id, i) => {
      const plan = settlement({ ...l, hub: id });
      const paid = plan.steps.filter((s) => s.paid);
      return { id, net: nets[i], left: plan.steps.length - paid.length, has: plan.others.some((t) => t.part === undefined) || !nets[i] ? 0 : paid.filter((s) => s.to === id).length };
    })
    .filter((c) => c.left && (c.net > 0 || c.has))
    .sort((a, b) => Number(!!b.has) - Number(!!a.has) || a.left - b.left || b.net - a.net)
    .map(({ id, has }) => ({ id, has }));
}
