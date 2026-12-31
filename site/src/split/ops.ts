/**
 * What can be done to a ledger, each as "the ledger before, the ledger after": nothing here touches
 * the phone's storage or the screen, so every rule can be tested on its own
 * (tests/split-screens.test.ts). store.ts keeps the result.
 *
 * Nothing is ever really removed: an entry taken out stays with `gone` set, so it can come back and
 * so the odd cents of the entries after it stay where they were (core/ledger.ts, nextRot).
 */
import { isPortion, ITEM_NAME_MAX, MAX_MEMBERS, nextRot, problem, soundLate, soundTransfer, type Entry, type Expense, type Item, type Late, type Ledger, type Member, type Transfer } from "./core";
import { isCategory } from "./categories";
import { codeKind } from "./paycode";
import type { World } from "./worlds";

/** The longest a person's name, a ledger's name and a note can be. */
export const NAME_MAX = 20;
export const LEDGER_NAME_MAX = 30;
export const NOTE_MAX = 40;
/** As long as someone's 收款方式 may be: an email address fits. */
export const PAY_MAX = 80;
/** As long as an expense's business, place or what paid it may be (the same as a note). */
export const DETAIL_MAX = 40;
/** An expense's lines about where it was bought and how it was paid (core/types.ts). */
export const DETAILS = ["merchant", "place", "payment"] as const;
export type Detail = (typeof DETAILS)[number];

/**
 * A name as it is kept: no stray spaces, and no longer than `max` (counted the way a text field's
 * own limit counts). A cut that falls in the middle of one character (an emoji is two units long)
 * drops the whole character, not half of it.
 */
export function tidy(s: string, max: number): string {
  const cut = s.replace(/\s+/g, " ").trim().slice(0, max);
  return (/[\uD800-\uDBFF]$/.test(cut) ? cut.slice(0, -1) : cut).trimEnd();
}

const roster = (l: Ledger) => l.members.map((m) => m.id);

/** Is someone in the ledger already called this (whatever the capitals)? */
export const nameTaken = (l: Pick<Ledger, "members">, name: string, except?: string) =>
  l.members.some((m) => m.id !== except && m.name.toLowerCase() === tidy(name, NAME_MAX).toLowerCase());

/** A new ledger with these people, in this order (the order the odd cents go round in). */
export function startLedger(id: string, name: string, currency: string, members: Member[]): Ledger {
  return { id, name: tidy(name, LEDGER_NAME_MAX), currency, members: members.slice(0, MAX_MEMBERS).map((m) => ({ id: m.id, name: tidy(m.name, NAME_MAX) })), entries: [] };
}

/** What 记一笔 hands over: everything but the turn for the odd cents, which the ledger decides. */
export type NewExpense = Omit<Expense, "kind" | "rot" | "gone">;

/** The ledger with one more expense. An expense that isn't sound changes nothing. */
export function addExpense(l: Ledger, e: NewExpense): Ledger {
  if (problem(e, roster(l)) || l.entries.some((x) => x.id === e.id)) return l;
  const expense: Expense = { ...e, kind: "expense", note: tidy(e.note, NOTE_MAX), rot: nextRot(l) };
  for (const k of DETAILS) {
    const v = tidy(e[k] ?? "", DETAIL_MAX);
    if (v) expense[k] = v;
    else delete expense[k];
  }
  return { ...l, entries: [...l.entries, expense] };
}

/**
 * What can be changed about an expense after it is recorded: who paid, how much, the note, how it
 * is shared, the other currency it was paid in, and its receipt photos. `paidIn` is said one of
 * three ways: what it is now; null, for an expense paid in the ledger's own currency; or not at
 * all. Said not at all (a page from before expenses had another currency says nothing), the
 * expense keeps what it had while its amount stays the same, and loses it when the amount changes:
 * an amount in another currency that no longer comes to what the expense counts for would be a
 * lie. `files` too: the ids it has now; null (or none), for an expense with no photos; or not at
 * all, and it keeps the ones it had (a page from before photos can't take them away). `tip` and
 * `tax` the same three ways: what they are now; null (or 0), for none; or not at all, and they stay
 * while what was paid, in the currency it was paid in, stays (they were read off that receipt).
 */
export type ExpenseEdit = Pick<Expense, "payer" | "amount" | "note" | "split"> & {
  paidIn?: Expense["paidIn"] | null;
  files?: string[] | null;
  tip?: number | null;
  tax?: number | null;
  date?: string | null;
  // (the business, the place and what paid, said as `date` is: words; null or nothing for none; or not at all, and they stay)
  merchant?: string | null;
  place?: string | null;
  payment?: string | null;
  // (its kind, said the same way: one of categories.ts's; null for none; or not at all, and it stays)
  category?: Expense["category"] | null;
  // (a refund: true; null for an expense; or not at all, and it stays as it is)
  refund?: true | null;
  // (what each of several paid: null for `payer` alone; or not at all, and it stays while the amount and `payer` do)
  payers?: Record<string, number> | null;
  // (its receipt's lines, 一起认领: null for none; or not at all, and they stay. Who had a line it
  // already has stays as it is (claims are changed by claims alone, so one made meanwhile on another
  // phone isn't lost); a new line comes with whoever the edit says had it)
  items?: Item[] | null;
};

/**
 * A day as an expense keeps it: "2026-11-15", a day the calendar has (no 30 February), between the
 * years 2000 and 2100. (`date` on an edit is said like `files`: a day; null for none, when the day
 * it was recorded stands for it; or not at all, and it stays.)
 */
export function isDay(x: unknown): x is string {
  if (typeof x !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(x)) return false;
  const [y, m, d] = x.split("-").map(Number);
  const day = new Date(Date.UTC(y, m - 1, d));
  return y >= 2000 && y <= 2100 && day.getUTCMonth() === m - 1 && day.getUTCDate() === d;
}

/** What was paid, in the currency it was paid in: the other currency's amount when there is one, else the ledger's. Tip and tax are in it. */
export const paidAmount = (e: Pick<Expense, "amount" | "paidIn">) => (e.paidIn ? e.paidIn.amount : e.amount);

/**
 * Whether an expense's tip and tax can be kept: each, when there is one, a whole number of the
 * smallest units above zero, and the two together no more than was paid. (They are only kept and
 * shown: what anyone owes never comes from them.)
 */
export function soundExtras(e: Pick<Expense, "amount" | "paidIn" | "tip" | "tax">): boolean {
  const one = (n: number | undefined) => n === undefined || (Number.isSafeInteger(n) && n > 0);
  return one(e.tip) && one(e.tax) && (e.tip ?? 0) + (e.tax ?? 0) <= paidAmount(e);
}

/**
 * An expense as an edit leaves it (ExpenseEdit says what each way of saying a field means), or null
 * when the tip and tax it would be left with can't be kept, or the day isn't one. The record (history.ts) reads old
 * edits with these same rules.
 */
export function afterEdit(e: Expense, to: ExpenseEdit): Expense | null {
  const paidIn = to.paidIn === undefined ? (to.amount === e.amount ? e.paidIn : undefined) : (to.paidIn ?? undefined);
  const files = to.files === undefined ? e.files : (to.files ?? undefined);
  const samePaid = (paidIn?.currency ?? "") === (e.paidIn?.currency ?? "") && paidAmount({ amount: to.amount, paidIn }) === paidAmount(e);
  const tip = to.tip === undefined ? (samePaid ? e.tip : undefined) : to.tip || undefined;
  const tax = to.tax === undefined ? (samePaid ? e.tax : undefined) : to.tax || undefined;
  const date = to.date === undefined ? e.date : (to.date ?? undefined);
  const refund = to.refund === undefined ? e.refund : (to.refund ?? undefined);
  // (several who paid, unsaid, stay only while what they paid still comes to it: a page from before them may change the amount or the payer)
  const payers = to.payers === undefined ? (to.amount === e.amount && to.payer === e.payer ? e.payers : undefined) : (to.payers ?? undefined);
  const items = to.items === undefined ? e.items : to.items === null ? undefined : linesAfter(e.items, to.items);
  if (!soundExtras({ amount: to.amount, paidIn, tip, tax }) || (date !== undefined && !isDay(date))) return null;
  // (every field keeps its place, so an expense changed to what it already says is the same, letter for letter)
  const next: Expense = { ...e, payer: to.payer, amount: to.amount, note: tidy(to.note, NOTE_MAX), split: to.split };
  if (paidIn) next.paidIn = { currency: paidIn.currency, amount: paidIn.amount, rate: paidIn.rate };
  else delete next.paidIn;
  if (files?.length) next.files = [...files];
  else delete next.files;
  // (a refund keeps no tip or tax: it is money that came back)
  if (tip && !refund) next.tip = tip;
  else delete next.tip;
  if (tax && !refund) next.tax = tax;
  else delete next.tax;
  if (date) next.date = date;
  else delete next.date;
  for (const k of DETAILS) {
    const v = to[k] === undefined ? e[k] : tidy(to[k] ?? "", DETAIL_MAX);
    if (v) next[k] = v;
    else delete next[k];
  }
  // (a kind this side doesn't know is as good as unsaid, as changes.ts reads one off the network)
  const said = to.category === null || isCategory(to.category) ? to.category : undefined;
  const category = said === undefined ? e.category : (said ?? undefined);
  if (category && isCategory(category)) next.category = category;
  else delete next.category;
  if (refund === true) next.refund = true;
  else delete next.refund;
  if (payers) next.payers = { ...payers };
  else delete next.payers;
  if (items?.length) next.items = items;
  else delete next.items;
  return next;
}

/** A receipt's lines as kept: each name tidied, and who had each line (none when nobody did). */
export const keptLines = (items: Item[]): Item[] =>
  items.map((it) => {
    const had = Object.entries(it.by ?? {}).filter(([, n]) => n !== 0);
    return { id: it.id, name: tidy(it.name, ITEM_NAME_MAX), amount: it.amount, ...(had.length ? { by: Object.fromEntries(had) } : {}) };
  });

/** Lines an edit says (ExpenseEdit, items), over the ones the expense has: a line it had keeps who had it. */
function linesAfter(had: Item[] | undefined, said: Item[]): Item[] {
  const before = new Map((had ?? []).map((it) => [it.id, it]));
  return keptLines(said.map((it) => (before.has(it.id) ? { ...it, by: before.get(it.id)!.by } : it)));
}

/**
 * 一起认领: `member` had this much of a line of an expense (0: none of it). One the rules wouldn't
 * take changes nothing: an expense taken out, a line it hasn't, someone not on the roster, a
 * portion that isn't one (core/items.ts, isPortion).
 */
export function claimLine(l: Ledger, entry: string, item: string, member: string, portion: number): Ledger {
  const e = l.entries.find((x): x is Expense => x.id === entry && x.kind === "expense");
  const line = e?.items?.find((it) => it.id === item);
  if (!e || !line || e.gone !== undefined || !roster(l).includes(member) || !(portion === 0 || isPortion(portion))) return l;
  if ((line.by?.[member] ?? 0) === portion) return l;
  const by = { ...line.by };
  if (portion) by[member] = portion;
  else delete by[member];
  const items = e.items!.map((it) => (it === line ? { id: it.id, name: it.name, amount: it.amount, ...(Object.keys(by).length ? { by } : {}) } : it));
  const next = { ...e, items };
  return problem(next, roster(l)) ? l : { ...l, entries: l.entries.map((x) => (x === e ? next : x)) };
}

/** An expense changed. Its id, its time and its turn for the odd cents stay. */
export function editExpense(l: Ledger, id: string, to: ExpenseEdit): Ledger {
  if (problem({ payer: to.payer, amount: to.amount, split: to.split, paidIn: to.paidIn ?? undefined }, roster(l))) return l;
  const was = l.entries.find((e): e is Expense => e.id === id && e.kind === "expense");
  const next = was && afterEdit(was, to);
  // (and as it ends up: several who paid have to come to it)
  return next && !problem(next, roster(l)) ? { ...l, entries: l.entries.map((e) => (e === was ? next : e)) } : l;
}

/** An entry taken out (an expense deleted, a transfer un-marked): it stays in the ledger, counting for nothing. */
export function takeOut(l: Ledger, id: string, at: number): Ledger {
  return { ...l, entries: l.entries.map((e): Entry => (e.id === id ? { ...e, gone: at } : e)) };
}

/** An entry put back. */
export function putBack(l: Ledger, id: string): Ledger {
  return {
    ...l,
    entries: l.entries.map((e): Entry => {
      if (e.id !== id) return e;
      const { gone: _gone, ...rest } = e;
      return rest;
    }),
  };
}

/** One person has paid another back. A transfer that isn't sound changes nothing, and nor does one whose id the ledger has. */
export function addTransfer(l: Ledger, t: Omit<Transfer, "kind" | "gone">): Ledger {
  if (!soundTransfer(t, roster(l)) || l.entries.some((x) => x.id === t.id)) return l;
  return { ...l, entries: [...l.entries, { ...t, kind: "transfer" }] };
}

/** A 53-bit fingerprint of some text (cyrb53, public domain), in letters and digits. */
export function fingerprint(text: string): string {
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 2654435761);
    h2 = Math.imul(h2 ^ c, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
}

/**
 * The id of a transfer marked as made from a step of the plan to settle up (core/ledger.ts,
 * settlement): the same on every phone that marks the same step of the same ledger. So when the
 * one who paid and the one who was paid both mark one payment, at the same moment or with no
 * signal, it is recorded once: the second is a transfer the ledger already has (addTransfer).
 *
 * What it is made of: the ledger and the step; how many expenses have ever been recorded in it
 * (the plan is worked out from them, so the same step after other expenses came and went is a new
 * one); and how many transfers like it the ledger already has, taken back ones included (so marking
 * it again after taking it back is a new one too).
 */
export function paidId(l: Ledger, step: { from: string; to: string; amount: number }): string {
  let expenses = 0;
  let before = 0;
  for (const e of l.entries) {
    if (e.kind === "expense") expenses++;
    else if (e.from === step.from && e.to === step.to && e.amount === step.amount) before++;
  }
  return `paid-${fingerprint(`${l.id}|${expenses}|${step.from}|${step.to}|${step.amount}|${before}`)}`;
}

/** One more person, at the end of the roster, or right before somebody on it (`before`: put back where they were). Refused when the ledger is full or the name is empty or taken. */
export function addMember(l: Ledger, m: Member, before?: string): Ledger {
  const name = tidy(m.name, NAME_MAX);
  if (!name || l.members.length >= MAX_MEMBERS || nameTaken(l, name) || l.members.some((x) => x.id === m.id)) return l;
  const at = before === undefined ? -1 : l.members.findIndex((x) => x.id === before);
  const members = [...l.members];
  members.splice(at < 0 ? members.length : at, 0, { id: m.id, name });
  return { ...l, members };
}

/** Someone renamed. Refused when the name is empty or someone else's. */
export function renameMember(l: Ledger, id: string, to: string): Ledger {
  const name = tidy(to, NAME_MAX);
  if (!name || nameTaken(l, name, id)) return l;
  return { ...l, members: l.members.map((m) => (m.id === id ? { ...m, name } : m)) };
}

/** Someone's 收款方式 set (tidied), or taken off (nothing left once tidied). Someone not in the ledger changes nothing. */
export function setPay(l: Ledger, id: string, to: string): Ledger {
  if (!l.members.some((m) => m.id === id)) return l;
  const pay = tidy(to, PAY_MAX);
  return { ...l, members: l.members.map((m) => (m.id !== id ? m : pay ? { ...m, pay } : without(m, "pay"))) };
}

/**
 * Someone's 收款码 set (the text inside it, as read, when it is a kind paycode.ts takes), or taken
 * off (nothing). Any other text, or someone not in the ledger, changes nothing.
 */
export function setCode(l: Ledger, id: string, to: string): Ledger {
  const code = to.trim();
  if (!l.members.some((m) => m.id === id) || (code && !codeKind(code))) return l;
  return { ...l, members: l.members.map((m) => (m.id !== id ? m : code ? { ...m, code } : without(m, "code"))) };
}

/** A member without one of the things said of them. */
const without = (m: Member, what: "pay" | "code" | "away"): Member => Object.fromEntries(Object.entries(m).filter(([k]) => k !== what)) as Member;

/** 以后不算 TA: left out of what is recorded from here on, or counted again. Someone not on the roster changes nothing. */
export function setAway(l: Ledger, id: string, away: boolean): Ledger {
  const was = l.members.find((m) => m.id === id);
  if (!was || away === !!was.away) return l;
  return { ...l, members: l.members.map((m) => (m.id !== id ? m : away ? { ...m, away } : without(m, "away"))) };
}

/** Everyone a new expense is shared by to start with: all but those left out from here on (all of them, should that be everybody). */
export function staying(l: Ledger): string[] {
  const here = l.members.filter((m) => !m.away);
  return (here.length ? here : l.members).map((m) => m.id);
}

/** Everyone an entry names: whoever paid it, shares it or had a line of it, or the two a transfer is between. */
export function whoIsIn(e: Entry): string[] {
  if (e.kind === "transfer") return [e.from, e.to];
  const s = e.split;
  return [...new Set([e.payer, ...Object.keys(e.payers ?? {}), ...(e.items ?? []).flatMap((it) => Object.keys(it.by ?? {})), ...(s.how === "equal" ? s.among : Object.keys(s.how === "shares" ? s.shares : s.amounts))])];
}

/** Does any entry name this person? One taken out doesn't count: it can't come back without them (changes.ts, back). */
export const inAnyEntry = (l: Ledger, id: string): boolean => l.entries.some((e) => e.gone === undefined && whoIsIn(e).includes(id));

/** Someone taken off the roster: only someone no entry names, and never the last one. */
export function removeMember(l: Ledger, id: string): Ledger {
  if (l.members.length <= 1 || inAnyEntry(l, id)) return l;
  // (the one everyone paid gone, it's the fewest transfers again)
  const { hub, ...rest } = l;
  return { ...(hub === id ? rest : l), members: l.members.filter((m) => m.id !== id) };
}

/** 都转给一个人: everyone settles up through this member, or (null) the fewest transfers again. Someone not on the roster changes nothing. */
export function settleThroughMember(l: Ledger, id: string | null): Ledger {
  if (id === null) {
    if (l.hub === undefined) return l;
    const { hub: _was, ...rest } = l;
    return rest;
  }
  return l.members.some((m) => m.id === id) && l.hub !== id ? { ...l, hub: id } : l;
}

/** 锁定怎么转: through this member, or (null) in the fewest transfers, and whether only whoever started the ledger changes that from now on. Someone not on the roster changes nothing. */
export function keepWay(l: Ledger, id: string | null, kept: boolean): Ledger {
  if (id !== null && !l.members.some((m) => m.id === id)) return l;
  const next = settleThroughMember(l, id);
  if (kept === !!l.kept) return next;
  const { kept: _was, ...rest } = next;
  return kept ? { ...rest, kept } : rest;
}

/** 过几天没转加利息: these days and this rate, from this moment; or (null) none. The same days and rate again change nothing (the days go on being counted from when they were set). */
export function setLate(l: Ledger, to: Late | null): Ledger {
  if (to === null) {
    if (l.late === undefined) return l;
    const { late: _was, ...rest } = l;
    return rest;
  }
  return !soundLate(to) || (l.late?.days === to.days && l.late.rate === to.rate) ? l : { ...l, late: { days: to.days, rate: to.rate, since: to.since } };
}

/** 小世界: the ledger shows this world, or (null) the one its name asks for again. */
export function setWorld(l: Ledger, world: World | null): Ledger {
  if (world === null) {
    if (l.world === undefined) return l;
    const { world: _was, ...rest } = l;
    return rest;
  }
  return l.world === world ? l : { ...l, world };
}

/** The ledger under a new name. An empty name changes nothing. */
export function renameLedger(l: Ledger, to: string): Ledger {
  const name = tidy(to, LEDGER_NAME_MAX);
  return name ? { ...l, name } : l;
}
