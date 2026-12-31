/**
 * 每人明细 (Steve, 2026-11-26, borrowed from IHateMoney, SplitPro and Cospend, which each show a
 * table of who paid what): for every member, what they paid, what their share came to, what they
 * have paid others back and been paid back, and where that leaves them. These are the ledger's own
 * balances (core/ledger.ts), laid out so anyone can see why a transfer is what it is:
 * where they stand = paid − share + sent − received, and what was brought from another ledger (carry.ts), which nobody
 * paid or shared here: `carried`, above zero what they were owed there; and what two people changed between them
 * (offset.ts): `offset`, above zero what others made up to them. Those who are one (代付, cover.ts) are one of these, with
 * everything of theirs together; what one of them gave the other is no matter of anybody's else.
 *
 * And one member's statement: every expense they paid or share in, and every transfer they made or
 * got, each with what it did for them. Only what counts (expensesOf, transfersOf), in the ledger's
 * currency.
 */
import { balances, boughtOf, coveredBy, coverOf, expensesOf, headOf, oneWith, ownNets, paidBy, portionsOf, transfersOf, type Expense, type Ledger, type Transfer } from "./core";
import { byDay } from "./lines";

/** One member's sums, in the ledger's currency, with those of everyone they pay for. `net` above zero: they are owed; below: they owe. */
export type Person = { id: string; paid: number; share: number; sent: number; received: number; carried: number; offset: number; net: number };

/** Everyone's sums, in the roster's order; those who are one, once, by whoever pays for them. Their nets add up to zero, and are the ledger's balances. */
export function peopleOf(l: Ledger): Person[] {
  const rows: Person[] = l.members.filter((m) => headOf(l, m.id) === m.id).map((m) => ({ id: m.id, paid: 0, share: 0, sent: 0, received: 0, carried: 0, offset: 0, net: 0 }));
  const place = new Map(rows.map((r, i) => [r.id, i]));
  const at = new Map(l.members.map((m) => [m.id, place.get(headOf(l, m.id))!]));
  for (const e of expensesOf(l)) {
    if (e.covers) continue;
    // (a refund the other way round: it comes off what whoever got it paid, and off each one's share)
    const way = e.refund ? -1 : 1;
    const apart = e.carried ? "carried" : e.offset ? "offset" : null;
    if (apart) {
      for (const [id, n] of Object.entries(paidBy(e))) rows[at.get(id)!][apart] += n;
      for (const [id, part] of Object.entries(portionsOf(e, l))) rows[at.get(id)!][apart] -= part;
      continue;
    }
    for (const [id, n] of Object.entries(paidBy(e))) rows[at.get(id)!].paid += way * n;
    for (const [id, part] of Object.entries(portionsOf(e, l))) rows[at.get(id)!].share += way * part;
  }
  for (const t of transfersOf(l)) {
    if (at.get(t.from) === at.get(t.to)) continue;
    rows[at.get(t.from)!].sent += t.amount;
    rows[at.get(t.to)!].received += t.amount;
  }
  for (const r of rows) r.net = r.paid - r.share + r.sent - r.received + r.carried + r.offset;
  return rows;
}

/**
 * 你一共付了多少 (Steve, 2026-12-30: 改成我总共付了多少钱，记得也要加入替别人支付的金额): everything that leaves somebody's pocket for a
 * ledger, whatever it is for: what they paid at the till, and what they transfer to square up. It comes to their own part,
 * and that of whoever they pay for; and for somebody who laid money out for the rest, that too. (What comes back to them, or
 * only goes through them to somebody else, isn't in it.) Those parts add up to `total`.
 */
export type Outlay = {
  total: number;
  /** what of it is still to be transferred */
  left: number;
  /** their own part (what two people changed between them, and what others owed them from another ledger, taken off) */
  own: number;
  /** of whoever they pay for, each theirs */
  others: { id: string; amount: number }[];
  /** what they owed in another ledger, brought to be settled here */
  brought: number;
  /** laid out for the others: it comes back, or has */
  lent: number;
};
/** Null for somebody with nothing in it at all, and for who is paid for and has paid nothing themselves. */
export function outlayOf(l: Ledger, id: string): Outlay | null {
  let [paid, carried] = [0, 0];
  for (const e of expensesOf(l)) {
    if (e.offset) continue;
    const mine = paidBy(e)[id] ?? 0;
    if (e.carried) carried += mine - (portionsOf(e, l)[id] ?? 0);
    else paid += e.refund ? -mine : mine;
  }
  if (headOf(l, id) !== id) {
    const others = transfersOf(l).filter((t) => headOf(l, t.from) !== headOf(l, t.to));
    const sent = others.reduce((sum, t) => sum + (t.from === id ? t.amount : t.to === id ? -t.amount : 0), 0);
    const total = paid + Math.max(0, sent);
    return total > 0 ? { total, left: 0, own: total, others: [], brought: 0, lent: 0 } : null;
  }
  // (each of those they pay for straight, with whoever that one pays for)
  const covered = oneWith(l, id).flatMap((x) => {
    const e = coverOf(l, x);
    return e && e.split.how === "equal" && e.split.among[0] === id ? [{ id: x, amount: coveredBy(l, e) }] : [];
  });
  /** where they stand before anybody transfers anything: above zero they laid that much out for the others */
  const net = ownNets(l)[id] - covered.reduce((sum, c) => sum + c.amount, 0);
  const total = paid + Math.max(0, -net);
  if (total <= 0) return null;
  const others = covered.filter((c) => c.amount > 0);
  const [brought, lent] = [Math.max(0, -carried), Math.max(0, net)];
  return { total, left: Math.max(0, -balances(l)[id]), own: total - others.reduce((sum, c) => sum + c.amount, 0) - brought - lent, others, brought, lent };
}

/** One line of a member's statement: an expense they paid or share in, with how much of each (a refund's: what they got, and their part of it, both as they are). */
export type Spent = { expense: Expense; paid: number; share: number };

/** A member's statement: their expenses (the day spent, newest first, as the list has them) and their transfers (newest first); of those who are one, all of theirs. */
export function statementOf(l: Ledger, id: string): { expenses: Spent[]; transfers: Transfer[] } {
  const all = oneWith(l, id);
  const sum = (of: Record<string, number>) => all.reduce((n, x) => n + (of[x] ?? 0), 0);
  const expenses = byDay(boughtOf(l))
    .flatMap(([, day]) => day)
    .map((e) => ({ expense: e, paid: sum(paidBy(e)), share: sum(portionsOf(e, l)) }))
    .filter((s) => s.paid > 0 || s.share > 0);
  const transfers = transfersOf(l)
    .filter((t) => all.includes(t.from) || all.includes(t.to))
    .sort((a, b) => b.at - a.at);
  return { expenses, transfers };
}

/**
 * Someone's face (parts.tsx, Face): the first whole character of their name (an emoji is one), a
 * letter in capitals; a nickname that starts xiao, a or lao (U+5C0F, U+963F, U+8001: Little Wang,
 * A-Mei, Old Zhang) by the character after it, so a table of A-Jia and A-Yi isn't two faces alike.
 */
export function markOf(name: string): string {
  return ([...name.trim().replace(/^[\u5c0f\u963f\u8001](?=\S)/u, "")][0] ?? "").toUpperCase();
}

/** How many colors a face can be: the site's avatar palette (DESIGN.md; account/Avatar.tsx), split.css .is-tone-0 to 14. */
export const TONES = 15;

/**
 * Each one's face color in this ledger, by id: in the roster's order round the palette, whose
 * neighbors are far apart (violet, mint, amber, cyan, pink…), so a table of a few people are
 * colors nobody mixes up, the same on every phone, and nobody's changes when someone joins.
 * (Past fifteen, colors come round again.)
 */
export function tonesOf(members: { id: string }[]): Record<string, number> {
  return Object.fromEntries(members.map((m, i) => [m.id, i % TONES]));
}
