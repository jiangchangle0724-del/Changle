/**
 * A ledger: who is in it, what was paid, and who has paid whom back. From those, what everyone is
 * owed or owes (balances) and the transfers that square it up (settlement).
 *
 * Every entry is made on a phone with an id of its own, so one sent twice is still one entry.
 * An entry taken out keeps its place with `gone` set (it can come back), and counts for nothing.
 */
import { itemPortions, soundItems } from "./items";
import { isAmount, isRate } from "./money";
import { bend, settle, settleThrough, type Move } from "./settle";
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

/**
 * 合成一个 (Steve, 2026-12-30, of 代付: 点完后在主界面会把他们两个人合成同一个): somebody who is paid for (types.ts, covers) is one with
 * whoever pays for them, for as long as that line is there: whatever is theirs to pay, or comes to them, is the other's to
 * pay or to get, of what is bought later too. `head` is who that is for anybody (themselves, on their own). Of two lines
 * for the same person the later one counts, and one the other way round turns the two round. What a line's own amount says
 * is only what it came to as it was made.
 */
function joined() {
  const lines = new Map<string, Expense>();
  const head = (id: string): string => {
    const e = lines.get(id);
    return e ? head(offsetEnds(e).from) : id;
  };
  return {
    /** the lines that count, by who is paid for */
    lines,
    head,
    add(e: Expense) {
      const { from, to } = offsetEnds(e);
      lines.delete(to);
      if (head(from) === to) lines.delete(from);
      lines.set(to, e);
    },
  };
}
type Joined = ReturnType<typeof joined>;

/** Who is one with whom in a ledger as it is now: worked out once for as long as it stays as it is. */
const joinedOnce = new WeakMap<Ledger, Joined>();
function joinedIn(l: Ledger): Joined {
  let one = joinedOnce.get(l);
  if (!one) {
    joinedOnce.set(l, (one = joined()));
    if (l.entries.some((e) => e.kind === "expense" && e.covers)) for (const e of expensesOf(l)) if (e.covers) one.add(e);
  }
  return one;
}

/** Whoever pays for somebody here, or they themselves. */
export const headOf = (l: Ledger, id: string): string => joinedIn(l).head(id);

/** Everyone who is one with somebody, whoever pays first, then as they stand on the roster: just them, on their own. */
export function oneWith(l: Ledger, id: string): string[] {
  const { lines, head } = joinedIn(l);
  if (!lines.size) return [id];
  const first = head(id);
  return [first, ...rosterOf(l).filter((x) => x !== first && head(x) === first)];
}

/** The line that makes somebody one with whoever pays for them, if there is one. */
export const coverOf = (l: Ledger, id: string): Expense | undefined => joinedIn(l).lines.get(id);

/** Whom everyone pays (types.ts, hub), while they are on the roster: whoever pays for them, when they are one with somebody. */
export const hubOf = (l: Ledger): string | undefined => (l.hub !== undefined && l.members.some((m) => m.id === l.hub) ? headOf(l, l.hub) : undefined);

/** What each one stands at, those who are one with somebody at that one's: their own is nothing then. */
function asOne(nets: number[], ids: string[], head: (id: string) => string): number[] {
  const sums = nets.map(() => 0);
  nets.forEach((n, i) => (sums[ids.indexOf(head(ids[i]))] += n));
  return sums;
}

/** What each one's own comes to, whoever pays it (what two who are one gave each other is between them). `but`: expenses left out of it */
function netsOf(l: Ledger, withTransfers: boolean, but: Expense[] = []): number[] {
  const roster = rosterOf(l);
  const { lines, head } = joinedIn(l);
  const at = new Map(roster.map((id, i) => [id, i]));
  const nets = roster.map(() => 0);
  for (const e of expensesOf(l)) {
    if (e.covers || but.includes(e)) continue;
    // (a refund the other way round: whoever got it holds everyone's part of it)
    const way = e.refund ? -1 : 1;
    for (const [id, n] of Object.entries(paidBy(e))) nets[at.get(id)!] += way * n;
    for (const [id, part] of Object.entries(portionsOf(e, l))) nets[at.get(id)!] -= way * part;
  }
  if (withTransfers)
    for (const t of transfersOf(l)) {
      if (lines.size && head(t.from) === head(t.to)) continue;
      nets[at.get(t.from)!] += t.amount;
      nets[at.get(t.to)!] -= t.amount;
    }
  return nets;
}

/**
 * Where everyone stands, by member id: what they paid, less what they bear, plus what they have
 * paid back, less what they were paid back. Above zero they are owed, below they owe. Always adds
 * up to zero. Somebody who is paid for is at nothing: theirs is in what whoever pays for them stands at.
 */
export function balances(l: Ledger): Record<string, number> {
  const nets = asOne(netsOf(l, true), rosterOf(l), joinedIn(l).head);
  return Object.fromEntries(l.members.map((m, i) => [m.id, nets[i]]));
}

/** Each one's own, whoever pays it, before anybody paid anybody back: what they paid, less what they bear (what came from another ledger and what two people changed between them included). */
export function ownNets(l: Ledger): Record<string, number> {
  const nets = netsOf(l, false);
  return Object.fromEntries(l.members.map((m, i) => [m.id, nets[i]]));
}

/** What a line that makes two people one has left whoever pays to pay in the other's place so far, in all (above zero), or to get: the other's own, with everyone they pay for themselves, less what they transferred. */
export function coveredBy(l: Ledger, e: Pick<Expense, "payer">): number {
  const nets = netsOf(l, true);
  const { lines } = joinedIn(l);
  const under = (id: string): boolean => id === e.payer || (lines.has(id) && under(offsetEnds(lines.get(id)!).from));
  return rosterOf(l).reduce((sum, id, i) => sum - (under(id) ? nets[i] : 0), 0) || 0;
}

/**
 * How much of where they stand is each one's own, of those who are one (what two on their own stand at is all theirs). What
 * whoever pays for them has transferred went to their own first, then to the others'; and once they are square as one, that
 * is behind them all: whether they square it between them is their own business.
 */
export function ownParts(l: Ledger): Record<string, number> {
  const at = standing(l);
  const count = new Set<Entry>([...expensesOf(l), ...transfersOf(l)]);
  for (const e of l.entries) if (count.has(e)) at.add(e as Expense | Transfer);
  return Object.fromEntries(l.members.map((m) => [m.id, at.own(m.id)]));
}

/**
 * What was recorded since everyone was last square by paying one another, in the order it was: this round's. (A ledger that
 * is kept for months has squared up before, and what happened then is history. Square now: the round that just ended.)
 */
export function roundOf(l: Ledger): (Expense | Transfer)[] {
  const made = transfersOf(l);
  const all = [...expensesOf(l), ...made].sort((a, b) => a.at - b.at);
  if (!made.length) return all;
  const nets = standing(l);
  let from = 0;
  let paid = false;
  all.slice(0, -1).forEach((e, i) => {
    nets.add(e);
    paid ||= e.kind === "transfer";
    if (!paid || !nets.square()) return;
    from = i + 1;
    paid = false;
  });
  return all.slice(from);
}

/** The transfers of this round, in the order they were recorded. */
export const sinceSquare = (l: Ledger): Transfer[] => roundOf(l).filter((e): e is Transfer => e.kind === "transfer");

/** Where everyone stands, one entry after another. */
function standing(l: Ledger) {
  const ids = rosterOf(l);
  const nets = new Map(ids.map((id) => [id, 0]));
  const one = joined();
  const counts = new Set(joinedIn(l).lines.values());
  const own = (id: string) => nets.get(id)!;
  const add = (id: string, n: number) => nets.set(id, own(id) + n);
  /** those who are one with somebody by now, whoever pays first */
  const all = (id: string) => (one.lines.size ? [one.head(id), ...ids.filter((x) => x !== one.head(id) && one.head(x) === one.head(id))] : [id]);
  const of = (id: string) => all(id).reduce((sum, x) => sum + own(x), 0);
  /** Money one of them sent (above zero) or got: what is theirs of it, then the others', and past all that theirs again. */
  const moved = (id: string, n: number) => {
    const way = Math.sign(n);
    let left = Math.abs(n);
    for (const x of [id, ...all(id).filter((x) => x !== id)]) {
      const part = Math.min(left, Math.max(0, -way * own(x)));
      add(x, way * part);
      left -= part;
    }
    add(id, way * left);
    if (one.lines.size && of(id) === 0) for (const x of all(id)) nets.set(x, 0);
  };
  return {
    /** where they stand, with everyone they are one with */
    of,
    own,
    square: () => ids.every((id) => of(id) === 0),
    add(e: Expense | Transfer) {
      if (e.kind === "transfer") {
        // (between two who are one: from hand to hand)
        const between = one.head(e.from) === one.head(e.to);
        (between ? add : moved)(e.from, e.amount);
        (between ? add : moved)(e.to, -e.amount);
        return;
      }
      if (e.covers) {
        // (one that another took the place of since is as if it had never been)
        if (counts.has(e)) one.add(e);
        return;
      }
      const way = e.refund ? -1 : 1;
      for (const [id, n] of Object.entries(paidBy(e))) add(id, way * n);
      for (const [id, part] of Object.entries(portionsOf(e, l))) add(id, -way * part);
    },
  };
}

/** Everyone who has been square at some moment since an entry was recorded, right after it included: whatever it left them to pay is behind them. (Those who are one with somebody: when they were as one.) */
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
 * either of the two has squared up since.
 */
export function openOffsets(l: Ledger): Expense[] {
  if (!l.entries.some((e) => e.kind === "expense" && e.offset && !e.covers)) return [];
  const count = new Set<Entry>([...expensesOf(l), ...transfersOf(l)]);
  const nets = standing(l);
  let open: Expense[] = [];
  for (const e of l.entries) {
    if (!count.has(e)) continue;
    nets.add(e);
    if (e.kind === "expense" && e.offset && !e.covers) open.push(e);
    open = open.filter((o) => Object.values(offsetEnds(o)).every((id) => nets.of(id) !== 0));
  }
  return open;
}

/**
 * One line of the plan to settle up; `paid` is the id of the transfer that did it, once it is done, and `late` the
 * interest paid with it (late.ts). `changed`: what 改金额 did to it, or 替别人付, oldest first: which entry, and how much more
 * of it there is for it (below zero: less). What somebody who is paid for brought may be more than all of it: then the rest
 * came off what whoever pays for them is owed.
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
 * (covers) takes over whatever transfers they had, and the rest stay as they were too, unless the two as one (joined) could
 * do with fewer, or would pay and be paid. And what was paid by itself of what came from another ledger (part) is no step:
 * whoever paid it has that much less to make, the same way.
 *
 * A transfer that matches no step (a new expense changed the plan after it was made, or it was a
 * different amount) can't be ticked off anything: then the plan is what is still owed now, and
 * every transfer made so far is listed in `others`. One between two who are one is theirs alone, and listed there too.
 */
export function settlement(l: Ledger): Settlement {
  const ids = rosterOf(l);
  // (都转给一个人: through the person the ledger says, while they are on its roster; who is one with whom, as the lines come, and in the end)
  const one = joined();
  const end = joinedIn(l);
  const hub = ids.indexOf(hubOf(l) ?? "");
  const through = () => (hub < 0 ? -1 : ids.indexOf(one.head(l.hub!)));
  const plan = (nets: number[], by: number): Step[] => (by >= 0 ? settleThrough(nets, by) : settle(nets)).map((m) => ({ from: ids[m.from], to: ids[m.to], amount: m.amount }));
  const made = transfersOf(l).sort((a, b) => a.at - b.at);
  // (from hand to hand between two who are one by now)
  const within = (t: Pick<Step, "from" | "to">) => end.head(t.from) === end.head(t.to);
  const parts = made.filter((t) => t.part !== undefined && !within(t));
  // (of who pays for whom, the lines that count in the end)
  const covers = new Set(end.lines.values());
  const offsets = expensesOf(l).filter((e) => (e.covers ? covers.has(e) : e.offset));
  // what happened since the expenses, in the order it did: a transfer ticks its step off, an amount changed changes what is still to be paid
  let open = plan(netsOf(l, false, offsets), through());
  const done: Step[] = [];
  let fits = true;
  const after = new Set<Entry>([...made, ...offsets]);
  for (const e of l.entries) {
    if (!after.has(e) || (e.kind === "transfer" && one.head(e.from) === one.head(e.to))) continue;
    if (e.kind === "expense" && e.covers) {
      const { to } = offsetEnds(e);
      one.add(e);
      const taken = takenOver(open, e, to, one.head(to));
      if (hub >= 0) {
        open = taken;
        continue;
      }
      const again = plan(owedBy(taken, ids), -1);
      open = taken.length <= again.length && !turns(taken, one.head(to)) ? taken : again.map((s) => ({ ...s, ...stillChanged(s, taken, covers) }));
      continue;
    }
    if (e.kind === "expense") {
      open = laid(open, e, ids, through(), one.head);
      continue;
    }
    if (e.part !== undefined) {
      // (unless the money would go round through somebody for it, or in more transfers than there have to be: then it is worked out afresh)
      const less = laid(open, e, ids, through(), one.head);
      const again = plan(owedBy(less, ids), through());
      open = less.length > again.length || (hub < 0 && less.some((s) => less.some((x) => x.to === s.from))) ? again : less;
      continue;
    }
    const step = open.find((s) => s.from === one.head(e.from) && s.to === one.head(e.to) && s.amount === e.amount);
    if (step) {
      open = open.filter((s) => s !== step);
      done.push({ ...step, paid: e.id, ...(e.late ? { late: e.late } : {}) });
    } else if (!within(e)) fits = false;
  }
  const plain = !offsets.length && !parts.length;
  const nets = (but: Expense[] = []) => asOne(netsOf(l, true, but), ids, end.head);
  const now = !fits || !plain ? plan(nets(), hub) : [];
  if (fits && (plain || open.length <= now.length)) {
    const place = (s: Step) => ids.indexOf(s.from) * ids.length + ids.indexOf(s.to);
    return { steps: [...done.filter((s) => !within(s)), ...told(open, l)].sort((a, b) => place(a) - place(b)), others: made.filter((t) => parts.includes(t) || within(t)), clear: !open.length };
  }
  const still = openOffsets(l);
  const rest = still.reduce((steps, e) => laid(steps, e, ids, hub, end.head), plan(nets(still), hub));
  const steps = still.length && rest.length <= now.length ? rest : now;
  return { steps: told(steps, l), others: made, clear: !steps.length };
}

/** Does somebody pay in some of these and get paid in others? */
const turns = (steps: Step[], id: string) => steps.some((s) => s.from === id) && steps.some((s) => s.to === id);

/** The same, said from the other side. */
const flipped = (changed: Step["changed"] = []) => changed.map((c) => ({ id: c.id, by: -c.by }));

/** 合成一个: whatever transfers `who` had are `head`'s from now on (what was between the two is gone), each saying whose it was. The rest stay as they are. */
function takenOver(open: Step[], e: Expense, who: string, head: string): Step[] {
  const theirs = open.filter((s) => s.from === who || s.to === who);
  let all = open.filter((s) => !theirs.includes(s));
  for (const s of theirs) {
    const pays = s.from === who;
    const other = pays ? s.to : s.from;
    if (other === head) continue;
    // (what somebody they pay for themselves had brought says so already)
    const own = s.amount - (s.changed ?? []).reduce((sum, c) => sum + c.by, 0);
    const [from, to] = pays ? [head, other] : [other, head];
    const same = all.find((x) => x.from === from && x.to === to);
    const back = all.find((x) => x.from === to && x.to === from);
    const amount = (same?.amount ?? 0) - (back?.amount ?? 0) + s.amount;
    const changed = [...(same?.changed ?? flipped(back?.changed)), ...(s.changed ?? []), ...(own ? [{ id: e.id, by: own }] : [])];
    all = all.filter((x) => x !== same && x !== back);
    if (amount > 0) all.push({ from, to, amount, changed });
    else if (amount < 0) all.push({ from: to, to: from, amount: -amount, changed: flipped(changed) });
  }
  return all;
}

/** What was changed on the transfer between the same two in the plan before (offset.ts), for the one worked out in its place. */
function stillChanged(s: Step, was: Step[], covers: Set<Expense>): Pick<Step, "changed"> {
  const same = was.find((x) => x.from === s.from && x.to === s.to);
  const back = was.find((x) => x.from === s.to && x.to === s.from);
  const ids = new Set([...covers].map((e) => e.id));
  const changed = (same?.changed ?? flipped(back?.changed)).filter((c) => !ids.has(c.id));
  return changed.length ? { changed } : {};
}

/**
 * Whose is in what is still to be paid: the part of each one who is paid for, on the transfers of whoever pays for them. As
 * they came (takenOver) while that is all there is to it; or told anew: the transfer of just that much, else the biggest
 * first, and what comes off it when it is the other way round. (Not on those of the one everyone pays, what comes to them
 * is everybody's; nor where several people pay somebody: each pays what they owe, whoever of the two it is owed to.)
 */
function told(steps: Step[], l: Ledger): Step[] {
  const { lines, head } = joinedIn(l);
  if (!lines.size) return steps;
  const own = ownParts(l);
  const all = [...steps];
  for (const first of new Set([...lines.keys()].map(head))) {
    if (first === hubOf(l)) continue;
    const sum = all.reduce((n, s) => n + (s.to === first ? s.amount : s.from === first ? -s.amount : 0), 0);
    const mine = all.flatMap((s, i) => ((sum < 0 ? s.from : s.to) === first ? [i] : []));
    const parts = [...lines].filter(([who]) => head(who) === first).map(([who, e]) => ({ id: e.id, by: sum < 0 ? -own[who] : own[who] }));
    const said = (id: string) => mine.reduce((n, i) => n + (all[i].changed ?? []).reduce((m, c) => m + (c.id === id ? c.by : 0), 0), 0);
    if (!sum || parts.every((p) => said(p.id) === p.by)) continue;
    const room = new Map(mine.map((i) => [i, all[i].amount]));
    for (const i of mine) all[i] = { ...all[i], changed: (all[i].changed ?? []).filter((c) => !parts.some((p) => p.id === c.id)) };
    if (sum > 0 && mine.length > 1) parts.length = 0;
    const put = (i: number, id: string, by: number) => {
      const changed = all[i].changed!;
      all[i] = { ...all[i], changed: changed.some((c) => c.id === id) ? changed.map((c) => (c.id === id ? { id, by: c.by + by } : c)) : [...changed, { id, by }] };
      room.set(i, room.get(i)! - by);
    };
    for (const { id, by } of parts.sort((a, b) => Number(a.by < 0) - Number(b.by < 0))) {
      const order = [...mine].sort((a, b) => Number(room.get(b) === by) - Number(room.get(a) === by) || all[b].amount - all[a].amount || a - b);
      let left = Math.max(0, by);
      for (const i of order) {
        const part = Math.min(left, Math.max(0, room.get(i)!));
        if (part) put(i, id, part);
        left -= part;
      }
      // (more than all of it: the rest came off what whoever pays for them is owed)
      if (left || by < 0) put(order[0], id, by < 0 ? by : left);
    }
    for (const i of mine) if (!all[i].changed!.length) all[i] = without(all[i]);
  }
  return all;
}

/** A transfer nothing is said of. */
const without = ({ changed: _none, ...s }: Step): Step => s;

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
 * What two people did between them, laid on the transfers still to be made. An amount changed: each transfer it alters
 * says so (Step.changed). A part of another ledger's paid by itself: whoever paid has that much less to make, and whoever
 * was paid that much less to come; it says so itself, beside the plan. Between two who are one: nothing to anybody.
 */
function laid(open: Step[], e: Expense | Transfer, ids: string[], hub: number, head: (id: string) => string): Step[] {
  const at = (id: string) => ids.indexOf(head(id));
  const { from, to } = e.kind === "expense" ? offsetEnds(e) : { from: e.to, to: e.from };
  if (at(from) === at(to)) return open;
  const moves = open.map((s): Move => ({ from: at(s.from), to: at(s.to), amount: s.amount }));
  return bend(moves, { from: at(from), to: at(to), amount: e.amount }, hub).map((m) => {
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
  const ids = rosterOf(l);
  const nets = asOne(netsOf(l, true), ids, joinedIn(l).head);
  return ids
    .filter((id) => headOf(l, id) === id)
    .map((id) => {
      const plan = settlement({ ...l, hub: id });
      const paid = plan.steps.filter((s) => s.paid);
      const net = nets[ids.indexOf(id)];
      return { id, net, left: plan.steps.length - paid.length, has: plan.others.some((t) => t.part === undefined && headOf(l, t.from) !== headOf(l, t.to)) || !net ? 0 : paid.filter((s) => s.to === id).length };
    })
    .filter((c) => c.left && (c.net > 0 || c.has))
    .sort((a, b) => Number(!!b.has) - Number(!!a.has) || a.left - b.left || b.net - a.net)
    .map(({ id, has }) => ({ id, has }));
}
