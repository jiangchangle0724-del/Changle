/**
 * 上一本没转的带过来 (Steve, 2026-12-24: 我开了下一个账单后，能不能把之前上一个账单未支付的金额也 carry 进来); on the page it is 导入账单
 * (he calls it that, 2026-12-25). What is still to be paid in one ledger goes on to another, and is settled there together
 * with what that one comes to: two dinners, one round of transfers.
 *
 *  - In the new ledger it is one expense (Expense.carried): whoever was owed paid it, whoever owed bears it, each just what
 *    they were owed or owed. It counts in the balances and in nothing that says what was spent. It keeps the transfers it
 *    stands for (`moves`), so that one of them can be paid by itself here (Transfer.part; 他临时给我转了上一份的钱).
 *    They are the old ledger's own, one for one: whoever pays whom there pays them here (Steve, 2026-12-26: 新的账单的算法和
 *    旧账单的算法没有保持一致). An entry from before they were kept is told them (movesThere).
 *  - In the old one, each transfer it stands for is ticked as taken there (Transfer.moved), so nobody pays twice.
 *  - Settled through one person there (Ledger.hub), it goes on through them here, where that makes sense (hubAfter).
 *  - Undone, both go, and the old ledger is as it was, but for what was paid meanwhile: that is paid there.
 *
 * People are matched by name, and this phone's owner by who they said they are in each. Whoever isn't here by the same
 * name is asked about (`ask`): perhaps they are somebody here under another (alike.ts), or come along as somebody new
 * (`Told`). A transfer goes only when both of the two are in the new ledger; the others stay where they are.
 *
 * The sums and the choosing only: recording it in both is carrying.ts (tests/split-carry.test.ts).
 */
import { applyChange, type Change } from "./changes";
import { boughtOf, collectors, expensesOf, hubOf, isAmount, lateOn, MAX_MEMBERS, nextRot, paidBy, portionsOf, settle, settlement, soundMoves, squaredSince, transfersOf, type CarriedMove, type Expense, type Ledger, type Member, type Step, type Transfer } from "./core";
import { addMember, fingerprint, nameTaken, paidId } from "./ops";

/** Who this phone's owner is in each of the two, as far as they have said. */
export type Mes = { old?: string; into?: string };

/** What was said of somebody the names alone don't settle: who they are in the new ledger; that they come along as somebody new there (by the id they get); or that they aren't the one it was thought they might be. */
export type Told = { is: string } | { join: string } | { not: string };

/** Somebody with something still to pay, or to get, in the old ledger, who isn't in the new one under that name; `maybe`: who there it might be. */
export type Ask = { id: string; name: string; maybe?: string };

export type How = {
  /** what was said of whom, by their id in the old ledger */
  told?: ReadonlyMap<string, Told>;
  /** transfers left out though they could go, by `stepKey` */
  leave?: ReadonlySet<string>;
  /** two names that were said to be one person's before (alike.ts) */
  same?: (a: string, b: string) => boolean;
  /** how likely two names are one person's: nought to one */
  alike?: (a: string, b: string) => number;
};

export type Carry = {
  from: Ledger;
  /** who each of them is in the new ledger, by their id in the old; and those among them who come into it as somebody new */
  who: Map<string, string>;
  join: Member[];
  /** the old ledger's transfers still to be made that go, each with the interest it has come to (`late`: core/late.ts); and those that don't: one of the two isn't in the new one, or it was left out */
  steps: Step[];
  stay: Step[];
  /** all of them, in the plan's order; and those with somebody still to be asked about */
  all: Step[];
  ask: Ask[];
  /** what those who go are owed (above zero) or owe, interest and all, by their id in the new ledger, in the old one's money: they come to zero */
  nets: Record<string, number>;
  /** what is owed in all of what goes; and whether some of it is interest */
  amount: number;
  late: boolean;
  /** what is owed in all that is still to be paid there */
  left: number;
  /**
   * What could go at most, if everybody asked about is who they might be: among whom, by their id in the old ledger, and
   * how much. Nobody, when nothing could without somebody coming along.
   */
  may: { who: string[]; amount: number };
};

/** A transfer of the old ledger's, by the two it is between. */
export const stepKey = (s: Pick<Step, "from" | "to">) => `${s.from}>${s.to}`;

/** A name, as two ledgers are matched by it. */
export const called = (name: string) => name.normalize("NFKC").trim().replace(/\s+/g, " ").toLowerCase();

/** From this much alike on, two names are asked about. */
export const ALIKE = 0.6;

/** Who of the old ledger is who in the new one: nobody is two of them. By who the phone's owner is, then by name, then by what was said now, then by what was said of two names before. */
function whoIs(old: Ledger, into: Ledger, me: Mes, how: How): { who: Map<string, string>; join: Member[]; free: Member[] } {
  const who = new Map<string, string>();
  const taken = new Set<string>();
  const is = (a: string, b: string) => {
    who.set(a, b);
    taken.add(b);
  };
  if (me.old && me.into && old.members.some((m) => m.id === me.old) && into.members.some((m) => m.id === me.into)) is(me.old, me.into);
  for (const m of old.members) {
    const same = who.has(m.id) ? undefined : into.members.find((x) => !taken.has(x.id) && called(x.name) === called(m.name));
    if (same) is(m.id, same.id);
  }
  const join: Member[] = [];
  for (const m of old.members) {
    const said = who.has(m.id) ? undefined : how.told?.get(m.id);
    if (said && "is" in said && !taken.has(said.is) && into.members.some((x) => x.id === said.is)) is(m.id, said.is);
    if (said && "join" in said && into.members.length + join.length < MAX_MEMBERS && !nameTaken(into, m.name)) {
      is(m.id, said.join);
      join.push({ id: said.join, name: m.name });
    }
  }
  for (const m of old.members) {
    const same = who.has(m.id) || how.told?.has(m.id) ? undefined : into.members.find((x) => !taken.has(x.id) && how.same?.(x.name, m.name));
    if (same) is(m.id, same.id);
  }
  return { who, join, free: into.members.filter((m) => !taken.has(m.id) && m.id !== me.into) };
}

/** Who each of these might be among those nobody is yet: the likeliest two first, and nobody twice. */
function guesses(asked: Member[], free: Member[], how: How): Map<string, string> {
  const pairs = asked
    .flatMap((a) => free.map((b) => ({ a: a.id, b: b.id, by: how.alike?.(a.name, b.name) ?? 0 })))
    .filter((p) => p.by >= ALIKE)
    .sort((p, q) => q.by - p.by);
  const maybe = new Map<string, string>();
  for (const { a, b } of pairs) {
    const said = how.told?.get(a);
    if (!maybe.has(a) && ![...maybe.values()].includes(b) && !(said && "not" in said)) maybe.set(a, b);
  }
  return maybe;
}

/** The transfers still to be made in a ledger: asked again of a dozen ledgers whenever one of them changes, so each is worked out once for as long as it stays as it is. */
const dueOnce = new WeakMap<Ledger, Step[]>();
function dueIn(l: Ledger): Step[] {
  let due = dueOnce.get(l);
  if (!due) dueOnce.set(l, (due = settlement(l).steps.filter((s) => !s.paid)));
  return due;
}

/** What is still to be paid in `old`, and what of it can go to `into` at this moment; null when nothing is left there, or one of the two is locked. */
export function lookOver(old: Ledger, into: Ledger, me: Mes, now = Date.now(), how: How = {}): Carry | null {
  if (old.id === into.id || old.locked !== undefined || into.locked !== undefined) return null;
  // (what a late one has grown by goes with it, and stops growing there)
  const all = dueIn(old).map((s) => {
    const late = lateOn(old, s, now);
    return late ? { ...s, late } : s;
  });
  if (!all.length) return null;
  const { who, join, free } = whoIs(old, into, me, how);
  const goes = (s: Step) => who.has(s.from) && who.has(s.to) && !how.leave?.has(stepKey(s));
  const steps = all.filter(goes);
  const nets = netsOf(steps, (id) => who.get(id)!);
  const asked = old.members.filter((m) => !who.has(m.id) && all.some((s) => s.from === m.id || s.to === m.id));
  const maybe = guesses(asked, free, how);
  const could = all.filter((s) => [s.from, s.to].every((id) => who.has(id) || maybe.has(id)));
  return {
    from: old,
    who,
    join: join.filter((m) => steps.some((s) => who.get(s.from) === m.id || who.get(s.to) === m.id)),
    steps,
    stay: all.filter((s) => !goes(s)),
    all,
    ask: asked.map((m) => ({ id: m.id, name: m.name, ...(maybe.has(m.id) ? { maybe: maybe.get(m.id)! } : {}) })),
    nets,
    amount: owedIn(nets),
    late: steps.some((s) => s.late),
    left: owedIn(netsOf(all)),
    may: { who: [...new Set(could.flatMap((s) => [s.from, s.to]))], amount: owedIn(netsOf(could)) },
  };
}

/** What each of them is owed (above zero) or owes in some transfers, the interest with it, by `as`; whoever comes to nothing isn't in it. */
function netsOf(steps: Paying[], as: (id: string) => string = (id) => id): Record<string, number> {
  const nets: Record<string, number> = {};
  for (const s of steps) {
    const owed = s.amount + (s.late ?? 0);
    nets[as(s.to)] = (nets[as(s.to)] ?? 0) + owed;
    nets[as(s.from)] = (nets[as(s.from)] ?? 0) - owed;
  }
  for (const [id, n] of Object.entries(nets)) if (!n) delete nets[id];
  return nets;
}
const owedIn = (nets: Record<string, number>) => Object.values(nets).reduce((a, n) => a + Math.max(0, n), 0);

/** Who pays whom, and how much: a step of a plan, one of the transfers brought over, or a payment. */
type Paying = Pick<Step, "from" | "to" | "amount" | "late">;

/** What some transfers come to: what whoever is owed in them gets in the end. */
export const comesTo = (moves: Paying[]): number => owedIn(netsOf(moves));

/**
 * Money that only goes through somebody in some transfers: whoever is paid in one of them and pays on in another, and how
 * much of it. It is in two of the lines and once in what they come to, so the page says so where it shows both.
 */
export function passing(moves: Paying[]): { who: string[]; amount: number } {
  const sums = (of: "from" | "to") => moves.reduce((all, m) => all.set(m[of], (all.get(m[of]) ?? 0) + m.amount + (m.late ?? 0)), new Map<string, number>());
  const [gets, gives] = [sums("to"), sums("from")];
  const who = [...gets.keys()].filter((id) => gives.has(id));
  return { who, amount: who.reduce((all, id) => all + Math.min(gets.get(id)!, gives.get(id)!), 0) };
}

/** What can go from `old` to `into` at this moment, or null when there is nothing. */
export function carryOf(old: Ledger, into: Ledger, me: Mes, now = Date.now(), how: How = {}): Carry | null {
  const c = lookOver(old, into, me, now, how);
  return c?.amount ? c : null;
}

/** When the last thing was recorded in a ledger, and the first. */
const lastAt = (l: Ledger) => Math.max(0, ...l.entries.map((e) => e.at));
const firstAt = (l: Ledger) => Math.min(Infinity, ...l.entries.filter((e) => e.gone === undefined).map((e) => e.at));

type Other = { ledger: Ledger; me?: string };

/** The phone's other ledgers with something still to be paid in them, the one last used first. */
export const leftIn = (into: Ledger, others: Other[], me: string | undefined, how: How = {}): Carry[] =>
  others.flatMap(({ ledger, me: old }) => lookOver(ledger, into, { old, into: me }, Date.now(), how) ?? []).sort((a, b) => lastAt(b.from) - lastAt(a.from));

/** Was that ledger there before this one: everything bought there was, before anything was recorded here? */
const wasBefore = (old: Ledger, into: Ledger): boolean => lastAt({ ...old, entries: expensesOf(old).filter((e) => !e.offset) }) < firstAt(into);

/** Of those, the ones that were there before this ledger and from which something could go to it as its people are, or may be: what its page speaks of by itself. */
export const fromBefore = (into: Ledger, left: Carry[]): Carry[] => left.filter((c) => c.may.amount && wasBefore(c.from, into));

/** The transfers of theirs somebody would bring: what the page says beside whether they are who it thinks (他上次还欠你 15). */
export const duesOf = (c: Carry, id: string): Step[] => c.all.filter((s) => s.from === id || s.to === id);

/** How long after its first line a ledger is still a new one, whose page asks by itself about the ones before it. */
const NEW_MS = 3 * 86_400_000;
export const isNew = (l: Ledger, now = Date.now()): boolean => {
  const bought = boughtOf(l);
  return !bought.length || now - Math.min(...bought.map((e) => e.at)) < NEW_MS;
};

/**
 * The changes that carry it over: whoever comes along, and the expense, for the new ledger, and the ticks for the old one.
 * `across`: a sum in the old ledger's money in the new one's (left out: they are the same). The same transfers carried from
 * two phones at once make the same entry, so it counts once.
 */
export function carryChanges(c: Carry, into: Ledger, say: { at: number; note: string; across?: (n: number) => number }): { members: Extract<Change, { do: "member" }>[]; expense: Extract<Change, { do: "expense" }>; ticks: Extract<Change, { do: "transfer" }>[] } | null {
  const { at, note, across = (n) => n } = say;
  const there = c.join.reduce((l, m) => addMember(l, m), into);
  const own = c.steps.map((s) => ({ s, tick: paidId(c.from, s), from: c.who.get(s.from)!, to: c.who.get(s.to)!, amount: across(s.amount + (s.late ?? 0)) }));
  const id = `carry-${fingerprint([c.from.id, into.id, ...own.map((x) => x.tick).sort()].join("|"))}`;
  // (what each is owed or owes comes of the transfers as they are here: across a rate too, the cents of the two sides come out the same)
  const nets = new Map<string, number>();
  for (const m of own) {
    nets.set(m.to, (nets.get(m.to) ?? 0) + m.amount);
    nets.set(m.from, (nets.get(m.from) ?? 0) - m.amount);
  }
  // (in the roster's order, so every phone writes it the same)
  const sides = there.members.map((m): [string, number] => [m.id, nets.get(m.id) ?? 0]);
  const paid = sides.filter(([, n]) => n > 0);
  const owes = sides.filter(([, n]) => n < 0).map(([who, n]): [string, number] => [who, -n]);
  if (!paid.length || !owes.length) return null;
  const amount = paid.reduce((a, [, n]) => a + n, 0);
  // (more than one entry can be: a hundred million)
  if (!isAmount(amount)) return null;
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
    carried: { from: c.from.id, name: c.from.name, moves: own.filter((m) => m.amount).map(({ tick, from, to, amount: much }) => ({ tick, from, to, amount: much })) },
  };
  return {
    members: c.join.map((member) => ({ do: "member", member })),
    expense: { do: "expense", expense },
    ticks: own.map(({ s, tick }) => ({ do: "transfer", transfer: { id: tick, at, from: s.from, to: s.to, amount: s.amount, ...(s.late ? { late: s.late } : {}), moved: { to: into.id, name: into.name, as: id } } })),
  };
}

/**
 * 都转给一个人 (Ledger.hub) goes on in the new ledger as it was in the old: who it goes through here, or null when it stays as
 * it is. Only where nobody has said which way yet, nobody has paid anybody here by the one it has, and they are somebody it
 * makes sense to pay here too, with this in it (core/ledger.ts, collectors).
 */
export function hubAfter(c: Carry, into: Ledger, across?: (n: number) => number): string | null {
  const hub = c.who.get(hubOf(c.from) ?? "");
  if (hub === undefined || into.hub !== undefined || into.kept || transfersOf(into).some((t) => !t.moved)) return null;
  const made = carryChanges(c, into, { at: 0, note: "", across });
  if (!made) return null;
  const after = [...made.members, made.expense].reduce((l, change) => applyChange(l, change) ?? l, into);
  return after.members.length > 2 && collectors(after).some((x) => x.id === hub) ? hub : null;
}

/** The old ledger's ticks that went into one entry of the new one, still ticked. */
export const ticksOf = (old: Ledger, entry: string): Transfer[] => old.entries.filter((e): e is Transfer => e.kind === "transfer" && e.gone === undefined && e.moved?.as === entry);

/** One of the transfers brought over, as it stands here: paid by itself since (`paid`); or not, but whoever was to make it has squared up since with everything else (`squared`). `tick`: the one it was given in the old ledger ("" where the entry doesn't say: one from before 2026-12-25). */
export type MoveNow = CarriedMove & { paid?: Transfer; squared: boolean };

/** What something brought over stands for, a transfer at a time. An entry that doesn't say which has the fewest that come to it, the same on every phone. */
export function movesOf(l: Ledger, e: Expense): MoveNow[] {
  const made = transfersOf(l).filter((t) => t.part === e.id);
  const since = squaredSince(l, e.id);
  const moves = (e.carried?.moves ?? fewest(l, e)).map((m): MoveNow => {
    const at = made.findIndex((t) => t.from === m.from && t.to === m.to && t.amount === m.amount);
    const [paid] = at < 0 ? [] : made.splice(at, 1);
    return paid ? { ...m, paid, squared: false } : { ...m, squared: since.has(m.from) };
  });
  return [...moves, ...made.map((t): MoveNow => ({ tick: "", from: t.from, to: t.to, amount: t.amount, paid: t, squared: false }))];
}

/**
 * The transfers an entry from before it kept them stands for: the old ledger's own, read off its ticks there, on a phone
 * that has both. (Worked out afresh, they were the fewest that come to it, and where that ledger was settled through
 * somebody they were others than its own.) By name, as they were brought; somebody called something else since is known by
 * what they left with. Null where that can't be: an entry that says them, other money, somebody who can't be told from
 * another, or a payment of it by itself meanwhile that isn't one of them.
 */
export function movesThere(old: Ledger, into: Ledger, e: Expense, me: Mes): CarriedMove[] | null {
  const ticks = ticksOf(old, e.id);
  if (!e.carried || e.carried.moves || !ticks.length || old.currency !== into.currency) return null;
  const { who } = whoIs(old, into, me, {});
  const [paid, bears] = [paidBy(e), portionsOf(e, into)];
  for (const [id, n] of Object.entries(netsOf(ticks))) {
    if (who.has(id)) continue;
    const same = into.members.filter((m) => (paid[m.id] ?? 0) - (bears[m.id] ?? 0) === n && ![...who.values()].includes(m.id));
    if (same.length === 1) who.set(id, same[0].id);
  }
  const moves = ticks.map((t): CarriedMove => ({ tick: t.id, from: who.get(t.from) ?? "", to: who.get(t.to) ?? "", amount: t.amount + (t.late ?? 0) }));
  const told = transfersOf(into).every((t) => t.part !== e.id || moves.some((m) => m.from === t.from && m.to === t.to && m.amount === t.amount));
  return told && soundMoves(moves, e, into) ? moves : null;
}

function fewest(l: Ledger, e: Expense): CarriedMove[] {
  const portions = portionsOf(e, l);
  const paid = paidBy(e);
  return settle(l.members.map((m) => (paid[m.id] ?? 0) - (portions[m.id] ?? 0))).map((m) => ({ tick: "", from: l.members[m.from].id, to: l.members[m.to].id, amount: m.amount }));
}

/** The payment of one of them by itself: whoever was to make it paid whoever it was to, just now. The same id from two phones at once, so it counts once. `late`: the interest paid with it here. */
export function partPaid(l: Ledger, e: Expense, m: Pick<MoveNow, "from" | "to" | "amount">, at: number, late = 0): Extract<Change, { do: "transfer" }> {
  const before = l.entries.filter((t) => t.kind === "transfer" && t.part === e.id && t.from === m.from && t.to === m.to && t.amount === m.amount).length;
  const id = `part-${fingerprint([l.id, e.id, m.from, m.to, m.amount, before].join("|"))}`;
  return { do: "transfer", transfer: { id, at, from: m.from, to: m.to, amount: m.amount, ...(late ? { late } : {}), part: e.id } };
}

/**
 * The old ledger's ticks for what was paid by itself in the new one, each with that payment: undone, it is paid there. Null
 * when one of them can't be told there (an entry from before it kept its transfers, its people under other names).
 */
export function paidThere(old: Ledger, into: Ledger, entry: string, me: Mes): { tick: Transfer; by: Transfer }[] | null {
  const e = into.entries.find((x): x is Expense => x.id === entry && x.kind === "expense");
  if (!e) return [];
  const ticks = ticksOf(old, entry);
  const { who } = whoIs(old, into, me, {});
  const found: { tick: Transfer; by: Transfer }[] = [];
  for (const m of movesOf(into, e)) {
    if (!m.paid) continue;
    const at = ticks.findIndex((t) => (m.tick ? t.id === m.tick : who.get(t.from) === m.from && who.get(t.to) === m.to && t.amount + (t.late ?? 0) === m.amount));
    if (at < 0) return null;
    found.push({ tick: ticks.splice(at, 1)[0], by: m.paid });
  }
  return found;
}
