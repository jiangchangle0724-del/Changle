/**
 * A change to a ledger, as something that can be sent (the plan's stage two, 一起记).
 *
 * A phone does something to its ledger (ops.ts), and what it did travels as one of these, with an
 * id of its own. The server takes changes one at a time, in the order they arrive, and every phone
 * ends up with the server's ledger. The rules that make that safe are all in this file, and none
 * of them touch a network, so they are tested on their own (tests/split-changes.test.ts):
 *
 *  - Once only. A change the server has been sent before changes nothing, so a phone that isn't
 *    sure its changes arrived just sends them again.
 *  - The same rules everywhere. A change is applied by the same code on the phone and on the
 *    server (ops.ts, core/), so the two can't disagree about what it does.
 *  - An expense arrives as the phone recorded it, its turn for the odd cents included. Recorded
 *    with no signal and sent a day later, everyone's share is still what that phone showed.
 *  - The later one stands. Two phones change the same expense: the change that arrives second is
 *    what the ledger says. The first is still in the server's log, so it can be brought back.
 *  - Nothing unsound gets in. A change that breaks a rule (core/ledger.ts, ops.ts) changes nothing.
 *  - An expense paid in another currency says both amounts. What it counts for is the one in the
 *    ledger's own currency; the other, with its rate, is kept to show, and nothing here or on any
 *    phone multiplies them again. A change to such an expense says what becomes of the other
 *    amount (ops.ts, ExpenseEdit).
 *  - An expense's receipt photos are ids of files the server keeps (tools/split). A change carries
 *    the ids, never a file; one that doesn't mention them leaves them as they were.
 *  - An expense's tip and tax are what its receipt says went to each: kept to show and to sum up,
 *    never part of what anyone owes. A change that doesn't mention them keeps them while what was
 *    paid stays the same (ops.ts, ExpenseEdit).
 *  - An expense's date is the day it was spent ("2026-11-15"), read off its receipt or picked; one
 *    without it was spent the day it was recorded. A change that doesn't mention it leaves it.
 *  - An expense's kind (分类: food, transport...) is one of categories.ts's, read off its receipt or
 *    picked. A change that doesn't mention it leaves it; null takes it off; a kind this side doesn't
 *    know is as good as unsaid.
 *  - Someone's 收款方式 (an e-Transfer email or phone) is a line of words on them, set or taken
 *    off by anyone in the ledger, like their name. A 查看链接 never gets it (the server keeps it back).
 *  - Where it was bought and how it was paid are lines of words (the business, the place, what
 *    paid: "McDonald's", "Aldergrove, BC", "Mastercard"), read off its receipt or typed. A change
 *    that doesn't mention one leaves it; one that says none (null or nothing) takes it off.
 *  - 一起认领: an expense can keep its receipt's lines (core/items.ts), and each one says what they
 *    had of a line with a claim of their own: one person, one line, how much (0 for none). Claims
 *    are small so that a table of phones claiming at once all count: two people's claims never
 *    undo each other, and an edit to the lines keeps whoever had a line it still has.
 */
import { isCategory } from "./categories";
import { isItemId, MAX_ITEMS, MAX_MEMBERS, problem, soundLate, soundMoves, soundOffset, type CarriedMove, type Entry, type Expense, type Item, type Late, type Ledger, type Member, type Split, type Transfer } from "./core";
import { addMember, addTransfer, claimLine, DETAIL_MAX, DETAILS, editExpense, isDay, keepWay, keptLines, LEDGER_NAME_MAX, NAME_MAX, NOTE_MAX, PAY_MAX, putBack, removeMember, renameLedger, renameMember, setCode, setLate, setPay, setAway, settleThroughMember, setWorld, soundExtras, takeOut, tidy, whoIsIn, type ExpenseEdit } from "./ops";
import { isWorldName, type World } from "./worlds";

/** The most entries (expenses and transfers, taken out or not) one ledger holds. */
export const MAX_ENTRIES = 2000;
/** The most receipt photos and files one expense keeps. */
export const MAX_FILES = 10;
/**
 * The most receipt lines one ledger keeps, all its expenses together (taken out or not): the
 * server keeps a ledger in one piece (tools/split), and this keeps the piece well inside its room.
 */
export const MAX_LINES = 3000;

/** How many receipt lines the ledger keeps, all its expenses together. */
const linesIn = (l: Ledger) => l.entries.reduce((n, e) => n + (e.kind === "expense" ? (e.items?.length ?? 0) : 0), 0);

/** What can be changed about an expense after it is recorded (ops.ts says what `paidIn` means said, said null, and not said). */
export type Edit = ExpenseEdit;

export type Change =
  /** a new expense, exactly as the phone recorded it */
  | { do: "expense"; expense: Omit<Expense, "gone"> }
  /** an expense changed */
  | { do: "edit"; entry: string; to: Edit }
  /** an entry taken out (an expense deleted, a transfer un-marked), and when */
  | { do: "out"; entry: string; at: number }
  /** an entry put back */
  | { do: "back"; entry: string }
  /** one person has paid another back */
  | { do: "transfer"; transfer: Omit<Transfer, "kind" | "gone"> }
  /** one more person, at the end of the roster; or taken off it a moment ago and back where they were, right before this one */
  | { do: "member"; member: Member; before?: string }
  /** someone renamed */
  | { do: "rename"; member: string; name: string }
  /** someone's 收款方式 set, or taken off (nothing) */
  | { do: "pay"; member: string; pay: string }
  /** someone's 收款码 set (the text inside it), or taken off (nothing) */
  | { do: "code"; member: string; code: string }
  /** someone no entry that counts names, taken off the roster; and who they were, which only the record says from then on */
  | { do: "remove"; member: string; name?: string }
  /** 以后不算 TA (Steve, 2026-12-30): what is recorded from here on starts without them, and what they are in so far stands; or they are counted again */
  | { do: "away"; member: string; away: boolean }
  /** the ledger renamed */
  | { do: "title"; name: string }
  /** 一起认领: someone had this much of a line of an expense's receipt (0: none of it) */
  | { do: "claim"; entry: string; item: string; member: string; portion: number }
  /** 都转给一个人: everyone settles up through this member; null, the fewest transfers again. Not while whoever started the ledger keeps it as it is */
  | { do: "hub"; member: string | null }
  /** 锁定怎么转 (Steve, 2026-12-30): the same, and `kept`: from now on only whoever started the ledger changes it; or anybody again. Theirs alone (isOwners) */
  | { do: "way"; member: string | null; kept: boolean }
  /** 小世界: the ledger shows this one (worlds.ts); null, the one its name asks for again */
  | { do: "world"; world: World | null }
  /** 过几天没转加利息 (core/late.ts): these days and this rate, from this moment; null, none */
  | { do: "late"; late: Late | null }
  /** something brought from another ledger before an entry kept the transfers it stands for (until 2026-12-25) is told them, by a phone that has both ledgers (carry.ts, movesThere): nobody owes anything else for it */
  | { do: "moves"; entry: string; moves: CarriedMove[] };

/**
 * A change as it travels: with an id of its own, so it counts once, and when the phone made it.
 * `by` is who made it, as far as the phone knows: the person in the ledger its owner said they are
 * ("这是我", an id on the roster). The ledger's record says it; nothing is decided by it (anyone with
 * the key could say they are anyone, the way anyone can say who paid). Pages from before it, and a
 * phone that hasn't said, send none.
 */
export type Sent = { id: string; at: number; change: Change; by?: string };

/** Whoever started the ledger can make this one, and nobody else: the server takes it with the owner's key only (tools/split/src/room/ledger.ts). The rules here can't tell who asks. */
export const isOwners = (c: Change): boolean => c.do === "way";

const isTime = (x: unknown): x is number => typeof x === "number" && Number.isFinite(x);
const isTurn = (x: unknown): x is number => typeof x === "number" && Number.isSafeInteger(x) && x >= 0;

/**
 * The ledger with this change made, or null when it changes nothing: it breaks a rule, or there
 * is nothing left for it to do (the entry is already out, the name is already that).
 */
export function applyChange(l: Ledger, c: Change): Ledger | null {
  const roster = l.members.map((m) => m.id);
  const find = (id: string) => l.entries.find((e) => e.id === id);
  const moved = (next: Ledger) => (next === l ? null : next);
  switch (c.do) {
    case "expense": {
      const e = c.expense;
      // (its receipt's lines as they would be kept, names tidied, before anything is weighed)
      const lines = e.items ? keptLines(e.items) : undefined;
      if (l.entries.length >= MAX_ENTRIES || find(e.id) || !isTurn(e.rot) || !isTime(e.at) || problem({ ...e, items: lines }, roster) || !soundExtras(e) || (e.date !== undefined && !isDay(e.date))) return null;
      if (lines && linesIn(l) + lines.length > MAX_LINES) return null;
      // (a ledger brings nothing over from itself)
      if (e.carried?.from === l.id) return null;
      const kept: Expense = { kind: "expense", id: e.id, at: e.at, payer: e.payer, amount: e.amount, note: tidy(e.note, NOTE_MAX), split: e.split, rot: e.rot };
      if (e.paidIn) kept.paidIn = { currency: e.paidIn.currency, amount: e.paidIn.amount, rate: e.paidIn.rate };
      if (e.files?.length) kept.files = [...e.files];
      // (a refund keeps no tip or tax: it is money that came back)
      if (e.tip && !e.refund) kept.tip = e.tip;
      if (e.tax && !e.refund) kept.tax = e.tax;
      if (e.date) kept.date = e.date;
      for (const k of DETAILS) {
        const v = tidy(e[k] ?? "", DETAIL_MAX);
        if (v) kept[k] = v;
      }
      if (isCategory(e.category)) kept.category = e.category;
      if (e.refund === true) kept.refund = true;
      // (several who paid: problem() has seen that they come to it)
      if (e.payers) kept.payers = { ...e.payers };
      if (lines) kept.items = lines;
      // (brought from another ledger; the transfers it stands for have to come to it)
      if (e.carried) {
        const { from, name, moves } = e.carried;
        if (moves && !soundMoves(moves, e, l)) return null;
        kept.carried = { from, name: tidy(name, LEDGER_NAME_MAX), ...(moves ? { moves: moves.map(keptMove) } : {}) };
      }
      // (an amount changed between two people; or one of them paying for the other)
      if (e.offset) {
        if (!soundOffset(e)) return null;
        kept.offset = true;
        if (e.covers) kept.covers = true;
      } else if (e.covers) return null;
      return { ...l, entries: [...l.entries, kept] };
    }
    case "edit": {
      const was = find(c.entry);
      if (!was || was.kind !== "expense") return null;
      const next = editExpense(l, c.entry, c.to);
      if (next !== l && linesIn(next) > Math.max(MAX_LINES, linesIn(l))) return null;
      // (an amount changed between two people stays between two)
      const is = next.entries.find((e): e is Expense => e.id === c.entry && e.kind === "expense");
      if (is?.offset && !soundOffset(is)) return null;
      return next === l || JSON.stringify(next.entries.find((e) => e.id === c.entry)) === JSON.stringify(was) ? null : next;
    }
    case "out": {
      const was = find(c.entry);
      return was && was.gone === undefined && isTime(c.at) ? takeOut(l, c.entry, c.at) : null;
    }
    case "back": {
      const was = find(c.entry);
      // (somebody in it taken off the ledger since: it would come back counting for nothing)
      return was && was.gone !== undefined && whoIsIn(was).every((id) => roster.includes(id)) ? putBack(l, c.entry) : null;
    }
    case "transfer": {
      const t = c.transfer;
      if (l.entries.length >= MAX_ENTRIES || !isTime(t.at) || t.moved?.to === l.id) return null;
      // (a part of what was brought from another ledger: only of one that is here, and paid, not taken on to a third)
      const whole = t.part === undefined ? undefined : find(t.part);
      if (t.part !== undefined && (whole?.kind !== "expense" || !whole.carried || whole.gone !== undefined || t.moved)) return null;
      return moved(addTransfer(l, { id: t.id, at: t.at, from: t.from, to: t.to, amount: t.amount, ...(t.late ? { late: t.late } : {}), ...(t.moved ? { moved: { to: t.moved.to, name: tidy(t.moved.name, LEDGER_NAME_MAX), as: t.moved.as } } : {}), ...(t.part === undefined ? {} : { part: t.part }) }));
    }
    case "member":
      return moved(addMember(l, { id: c.member.id, name: c.member.name }, c.before));
    case "rename": {
      const was = l.members.find((m) => m.id === c.member);
      return was && tidy(c.name, NAME_MAX) !== was.name ? moved(renameMember(l, c.member, c.name)) : null;
    }
    case "pay": {
      const was = l.members.find((m) => m.id === c.member);
      return was && tidy(c.pay, PAY_MAX) !== (was.pay ?? "") ? moved(setPay(l, c.member, c.pay)) : null;
    }
    case "code": {
      // (one of a kind not taken is no change, setCode says: the person keeps the one they had)
      const was = l.members.find((m) => m.id === c.member);
      return was && c.code.trim() !== (was.code ?? "") ? moved(setCode(l, c.member, c.code)) : null;
    }
    case "remove":
      return l.members.some((m) => m.id === c.member) ? moved(removeMember(l, c.member)) : null;
    case "away":
      return moved(setAway(l, c.member, c.away));
    case "title":
      return tidy(c.name, LEDGER_NAME_MAX) !== l.name ? moved(renameLedger(l, c.name)) : null;
    case "claim":
      return moved(claimLine(l, c.entry, c.item, c.member, c.portion));
    case "hub":
      return l.kept ? null : moved(settleThroughMember(l, c.member));
    case "way":
      return moved(keepWay(l, c.member, c.kept));
    case "world":
      return moved(setWorld(l, c.world));
    case "late":
      return moved(setLate(l, c.late));
    case "moves": {
      // (only one that doesn't say them yet. They have to come to it, and whatever was paid of it by itself so far has to be one of them)
      const e = find(c.entry);
      if (e?.kind !== "expense" || !e.carried || e.carried.moves || e.gone !== undefined || !soundMoves(c.moves, e, l)) return null;
      const moves = c.moves.map(keptMove);
      if (l.entries.some((t) => t.kind === "transfer" && t.part === e.id && t.gone === undefined && !moves.some((m) => m.from === t.from && m.to === t.to && m.amount === t.amount))) return null;
      return { ...l, entries: l.entries.map((x): Entry => (x === e ? { ...e, carried: { from: e.carried!.from, name: e.carried!.name, moves } } : x)) };
    }
  }
}

/** One of the transfers something brought over stands for, with just what is kept of it. */
const keptMove = ({ tick, from, to, amount }: CarriedMove): CarriedMove => ({ tick, from, to, amount });

/**
 * What became of a change the server was sent: it counted just now ("new"); it had been sent
 * before, and counted then ("seen"); or it changes nothing ("nothing": against the rules, or
 * nothing left for it to do). A change that changed nothing is "nothing" every time it is sent, so
 * a phone whose first answer was lost still learns that it didn't stick.
 */
export type Took = "new" | "seen" | "nothing";

/**
 * The changes a ledger has been sent, by id: did each one count? A Map is one; the server keeps
 * its own in a table.
 */
export type Seen = { get(id: string): boolean | undefined; set(id: string, counted: boolean): unknown };

/**
 * The server's side: take one change. `seen` holds every change this ledger has been sent,
 * whatever became of it, and this adds to it.
 */
export function accept(l: Ledger, seen: Seen, sent: Sent): { ledger: Ledger; took: Took } {
  const before = seen.get(sent.id);
  if (before !== undefined) return { ledger: l, took: before ? "seen" : "nothing" };
  const next = applyChange(l, sent.change);
  seen.set(sent.id, next !== null);
  return next ? { ledger: next, took: "new" } : { ledger: l, took: "nothing" };
}

/**
 * The phone's side: the server's ledger with the changes still waiting to be sent made on top, in
 * order. One that no longer fits (the server's ledger moved on) is left out; the rest still apply.
 */
export function rebase(server: Ledger, waiting: Sent[]): Ledger {
  return waiting.reduce((l, s) => applyChange(l, s.change) ?? l, server);
}

// ---------- what arrives from the network ----------

/** An id as phones make them (store.ts, newId): letters, digits, - and _. */
const ID = /^[A-Za-z0-9_-]{1,64}$/;
/** Text is cut to its own limit when it is kept (ops.ts, tidy); longer than this, it isn't read at all. */
const TEXT_MOST = 400;

const isId = (x: unknown): x is string => typeof x === "string" && ID.test(x);
const isText = (x: unknown): x is string => typeof x === "string" && x.length <= TEXT_MOST;
const isRecord = (x: unknown): x is Record<string, unknown> => typeof x === "object" && x !== null && !Array.isArray(x);

function asNumbers(x: unknown): Record<string, number> | null {
  if (!isRecord(x)) return null;
  const pairs = Object.entries(x);
  if (pairs.length > MAX_MEMBERS || !pairs.every(([id, n]) => isId(id) && isTime(n))) return null;
  return Object.fromEntries(pairs) as Record<string, number>;
}

function asSplit(x: unknown): Split | null {
  if (!isRecord(x)) return null;
  if (x.how === "equal") return Array.isArray(x.among) && x.among.length <= MAX_MEMBERS && x.among.every(isId) ? { how: "equal", among: [...x.among] } : null;
  if (x.how === "shares") {
    const shares = asNumbers(x.shares);
    return shares && { how: "shares", shares };
  }
  if (x.how === "exact") {
    const amounts = asNumbers(x.amounts);
    return amounts && { how: "exact", amounts };
  }
  return null;
}

/** The other currency an expense was paid in, when what arrived is the shape of one. (Whether the amount and the rate are sound is core/ledger.ts's business.) */
/** What each of several paid, as sent: two or more ids, each with a whole number of smallest units (whether they come to it is problem()'s to say). */
function asPayers(p: unknown): Record<string, number> | null {
  if (!isRecord(p)) return null;
  const paid = Object.entries(p);
  if (paid.length < 2 || paid.length > MAX_MEMBERS || paid.some(([id, n]) => id.length > 40 || !isTime(n))) return null;
  return Object.fromEntries(paid) as Record<string, number>;
}

function asPaidIn(p: unknown): NonNullable<Expense["paidIn"]> | null {
  if (!isRecord(p) || typeof p.currency !== "string" || !/^[A-Z]{3}$/.test(p.currency) || !isTime(p.amount) || typeof p.rate !== "string" || p.rate.length > 20) return null;
  return { currency: p.currency, amount: p.amount, rate: p.rate };
}

/** An expense's receipt photos, when what arrived is a list of them: at most MAX_FILES ids, none twice. */
function asFiles(x: unknown): string[] | null {
  if (!Array.isArray(x) || x.length > MAX_FILES || !x.every(isId) || new Set(x).size !== x.length) return null;
  return [...x];
}

/** An expense's receipt lines, when what arrived is the shape of them: at most MAX_ITEMS, each an id, a name, an amount and who had it. (Whether they are sound is core/items.ts's business.) */
function asItems(x: unknown): Item[] | null {
  if (!Array.isArray(x) || x.length > MAX_ITEMS) return null;
  const items: Item[] = [];
  for (const it of x) {
    if (!isRecord(it) || !isItemId(it.id) || !isText(it.name) || !isTime(it.amount)) return null;
    if (it.by === undefined) {
      items.push({ id: it.id, name: it.name, amount: it.amount });
      continue;
    }
    const by = asNumbers(it.by);
    if (!by) return null;
    items.push({ id: it.id, name: it.name, amount: it.amount, by });
  }
  return items;
}

/** The transfers that something brought from another ledger stands for, when what arrived is a list of them. (Whether they come to it is soundMoves's business.) */
function asMoves(x: unknown): CarriedMove[] | null {
  if (!Array.isArray(x) || !x.length || x.length > 2 * MAX_MEMBERS) return null;
  const moves: CarriedMove[] = [];
  for (const m of x) {
    if (!isRecord(m) || !isId(m.tick) || !isId(m.from) || !isId(m.to) || !isTime(m.amount)) return null;
    moves.push({ tick: m.tick, from: m.from, to: m.to, amount: m.amount });
  }
  return moves;
}

/** The four things every expense says, new or changed. */
function asSaid(x: unknown): Pick<Expense, "payer" | "amount" | "note" | "split"> | null {
  if (!isRecord(x) || !isId(x.payer) || !isTime(x.amount) || !isText(x.note)) return null;
  const split = asSplit(x.split);
  return split && { payer: x.payer, amount: x.amount, note: x.note, split };
}

function asEdit(x: unknown): Edit | null {
  const said = asSaid(x);
  if (!said || !isRecord(x)) return null;
  // said not at all, said null, or said: three different things (ops.ts, ExpenseEdit)
  let edit: Edit = said;
  if (x.paidIn === null) edit = { ...edit, paidIn: null };
  else if (x.paidIn !== undefined) {
    const paidIn = asPaidIn(x.paidIn);
    if (!paidIn) return null;
    edit = { ...edit, paidIn };
  }
  if (x.files === null) edit = { ...edit, files: null };
  else if (x.files !== undefined) {
    const files = asFiles(x.files);
    if (!files) return null;
    edit = { ...edit, files };
  }
  // (tip and tax: a whole number of the smallest units, 0 or null for none)
  for (const k of ["tip", "tax"] as const) {
    if (x[k] === null) edit = { ...edit, [k]: null };
    else if (x[k] !== undefined) {
      if (!isTurn(x[k])) return null;
      edit = { ...edit, [k]: x[k] || null };
    }
  }
  // (the day: one the calendar has, or null for none)
  if (x.date === null) edit = { ...edit, date: null };
  else if (x.date !== undefined) {
    if (!isDay(x.date)) return null;
    edit = { ...edit, date: x.date };
  }
  // (the business, the place, what paid: words, or null for none)
  for (const k of DETAILS) {
    if (x[k] === null) edit = { ...edit, [k]: null };
    else if (x[k] !== undefined) {
      if (!isText(x[k])) return null;
      edit = { ...edit, [k]: x[k] };
    }
  }
  // (its kind: one there is, or null for none; a kind this side doesn't know is as good as unsaid)
  if (x.category === null) edit = { ...edit, category: null };
  else if (isCategory(x.category)) edit = { ...edit, category: x.category };
  // (a refund or not: true, or null for an expense; anything else isn't a change, since it turns money around)
  if (x.refund === true || x.refund === null) edit = { ...edit, refund: x.refund };
  else if (x.refund !== undefined) return null;
  // (what each of several paid, or null for one alone; anything else isn't a change: it moves money)
  if (x.payers === null) edit = { ...edit, payers: null };
  else if (x.payers !== undefined) {
    const payers = asPayers(x.payers);
    if (!payers) return null;
    edit = { ...edit, payers };
  }
  // (its receipt's lines, or null for none: anything else isn't a change, since it moves money)
  if (x.items === null) edit = { ...edit, items: null };
  else if (x.items !== undefined) {
    const items = asItems(x.items);
    if (!items) return null;
    edit = { ...edit, items };
  }
  return edit;
}

function asExpense(x: unknown): Omit<Expense, "gone"> | null {
  const said = asSaid(x);
  if (!said || !isRecord(x) || !isId(x.id) || !isTime(x.at) || !isTurn(x.rot)) return null;
  let expense: Omit<Expense, "gone"> = { kind: "expense", id: x.id, at: x.at, ...said, rot: x.rot };
  if (x.paidIn !== undefined) {
    const paidIn = asPaidIn(x.paidIn);
    if (!paidIn) return null;
    expense = { ...expense, paidIn };
  }
  if (x.files !== undefined) {
    const files = asFiles(x.files);
    if (!files) return null;
    if (files.length) expense = { ...expense, files };
  }
  for (const k of ["tip", "tax"] as const) {
    if (x[k] === undefined) continue;
    if (!isTurn(x[k])) return null;
    if (x[k]) expense = { ...expense, [k]: x[k] };
  }
  if (x.date !== undefined) {
    if (!isDay(x.date)) return null;
    expense = { ...expense, date: x.date };
  }
  for (const k of DETAILS) {
    if (x[k] === undefined) continue;
    if (!isText(x[k])) return null;
    const v = tidy(x[k], DETAIL_MAX);
    if (v) expense = { ...expense, [k]: v };
  }
  if (isCategory(x.category)) expense = { ...expense, category: x.category };
  if (x.refund === true) expense = { ...expense, refund: true };
  else if (x.refund !== undefined) return null;
  if (x.payers !== undefined) {
    const payers = asPayers(x.payers);
    if (!payers) return null;
    expense = { ...expense, payers };
  }
  if (x.items !== undefined) {
    const items = asItems(x.items);
    if (!items) return null;
    expense = { ...expense, items };
  }
  // (from another ledger: which, and its name. Anything else isn't a change: it would count as spent here)
  if (x.carried !== undefined) {
    const c = x.carried;
    if (!isRecord(c) || !isId(c.from) || !isText(c.name)) return null;
    const moves = c.moves === undefined ? undefined : asMoves(c.moves);
    if (moves === null) return null;
    expense = { ...expense, carried: { from: c.from, name: c.name, ...(moves ? { moves } : {}) } };
  }
  // (an amount changed between two people: true, or it isn't a change, for the same reason; and one of them paying for the other)
  for (const k of ["offset", "covers"] as const) {
    if (x[k] === true) expense = { ...expense, [k]: true };
    else if (x[k] !== undefined) return null;
  }
  return expense;
}

/** 过几天没转加利息 as it is kept; null when it isn't one, or its days or rate can't be chosen. */
export function asLate(x: unknown): Late | null {
  if (!isRecord(x) || !isTurn(x.days) || !isTurn(x.rate) || !isTurn(x.since)) return null;
  const late = { days: x.days, rate: x.rate, since: x.since };
  return soundLate(late) ? late : null;
}

function asChange(x: Record<string, unknown>): Change | null {
  switch (x.do) {
    case "expense": {
      const expense = asExpense(x.expense);
      return expense && { do: "expense", expense };
    }
    case "edit": {
      const to = asEdit(x.to);
      return to && isId(x.entry) ? { do: "edit", entry: x.entry, to } : null;
    }
    case "out":
      return isId(x.entry) && isTime(x.at) ? { do: "out", entry: x.entry, at: x.at } : null;
    case "back":
      return isId(x.entry) ? { do: "back", entry: x.entry } : null;
    case "transfer": {
      const t = x.transfer;
      if (!isRecord(t) || !isId(t.id) || !isTime(t.at) || !isId(t.from) || !isId(t.to) || !isTime(t.amount)) return null;
      // (interest paid with it: a whole amount, no more than what it is on; anything else isn't a change, since it is money)
      if (t.late !== undefined && !(isTurn(t.late) && t.late <= t.amount)) return null;
      // (a part of what was brought from another ledger: which, or it isn't a change either)
      if (t.part !== undefined && !isId(t.part)) return null;
      const paid = { id: t.id, at: t.at, from: t.from, to: t.to, amount: t.amount, ...(t.late ? { late: t.late } : {}), ...(t.part === undefined ? {} : { part: t.part }) };
      if (t.moved === undefined) return { do: "transfer", transfer: paid };
      // (to another ledger: which, its name, and the entry it is part of there. Anything else isn't a change: it would count as paid)
      const m = t.moved;
      return isRecord(m) && isId(m.to) && isText(m.name) && isId(m.as) ? { do: "transfer", transfer: { ...paid, moved: { to: m.to, name: m.name, as: m.as } } } : null;
    }
    case "member": {
      const m = x.member;
      return isRecord(m) && isId(m.id) && isText(m.name) ? { do: "member", member: { id: m.id, name: m.name }, ...(isId(x.before) ? { before: x.before } : {}) } : null;
    }
    case "rename":
      return isId(x.member) && isText(x.name) ? { do: "rename", member: x.member, name: x.name } : null;
    case "pay":
      return isId(x.member) && isText(x.pay) ? { do: "pay", member: x.member, pay: x.pay } : null;
    case "code":
      return isId(x.member) && isText(x.code) ? { do: "code", member: x.member, code: x.code } : null;
    case "remove":
      return isId(x.member) ? { do: "remove", member: x.member, ...(isText(x.name) && x.name ? { name: tidy(x.name, NAME_MAX) } : {}) } : null;
    case "away":
      return isId(x.member) && typeof x.away === "boolean" ? { do: "away", member: x.member, away: x.away } : null;
    case "title":
      return isText(x.name) ? { do: "title", name: x.name } : null;
    case "claim":
      return isId(x.entry) && isItemId(x.item) && isId(x.member) && isTime(x.portion) ? { do: "claim", entry: x.entry, item: x.item, member: x.member, portion: x.portion } : null;
    case "hub":
      return x.member === null || isId(x.member) ? { do: "hub", member: x.member } : null;
    case "way":
      return (x.member === null || isId(x.member)) && typeof x.kept === "boolean" ? { do: "way", member: x.member, kept: x.kept } : null;
    case "world":
      return x.world === null || isWorldName(x.world) ? { do: "world", world: x.world } : null;
    case "late": {
      // (days or a rate that can't be chosen aren't a change: no phone sends them, and a rate past the most isn't lawful)
      const to = asLate(x.late);
      return x.late === null || to ? { do: "late", late: to } : null;
    }
    case "moves": {
      const moves = asMoves(x.moves);
      return moves && isId(x.entry) ? { do: "moves", entry: x.entry, moves } : null;
    }
    default:
      return null;
  }
}

/**
 * A change as it was sent, read from whatever arrived: null when it isn't the shape of one. Only
 * the fields a change has are kept, so nothing else rides in with it. (Whether it is sound is
 * applyChange's business.)
 */
export function parseSent(x: unknown): Sent | null {
  if (!isRecord(x) || !isId(x.id) || !isTime(x.at) || !isRecord(x.change)) return null;
  const change = asChange(x.change);
  // (who made it is only ever an id: anything else, and it is as if it said nobody)
  return change && { id: x.id, at: x.at, change, ...(isId(x.by) ? { by: x.by } : {}) };
}
