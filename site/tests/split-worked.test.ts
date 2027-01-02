/**
 * 怎么算出来的 (worked.ts; Steve, 2027-01-02): what somebody pays, added up bill by bill, comes to what they are asked for, to
 * the cent, in ledgers of every kind. Run with npx tsx tests/split-worked.test.ts
 */
import assert from "node:assert/strict";
import { balances, headOf, settlement, type Expense, type Ledger, type Transfer } from "../src/split/core";
import { madeUpOf, whoseSum, workedOut } from "../src/split/worked";
import { randomLedger } from "./split/ledgers";

const people = (...ids: string[]) => ids.map((id) => ({ id, name: id }));
const of = (members: Ledger["members"], ...entries: Ledger["entries"]): Ledger => ({ id: "l", name: "跨年", currency: "CAD", members, entries }) as Ledger;
let at = 0;
const bill = (id: string, payer: string, amount: number, among: string[], more: Partial<Expense> = {}): Expense => ({ kind: "expense", id, at: ++at, note: id, payer, amount, rot: 0, split: { how: "equal", among }, ...more });
const sent = (id: string, from: string, to: string, amount: number, more: Partial<Transfer> = {}): Transfer => ({ kind: "transfer", id, at: ++at, from, to, amount, ...more });
/** 代付: `from` pays for `to` */
const cover = (id: string, from: string, to: string): Expense => bill(id, to, 100, [from], { offset: true, covers: true });

// ---------- one person ----------
{
  const all = ["a", "b", "c", "d"];
  const l = of(people(...all), bill("hotpot", "a", 20000, all), bill("taxi", "b", 6000, ["b", "c"]), bill("tea", "d", 3000, ["d"]), bill("refund", "a", 4000, all, { refund: true }), sent("t", "b", "a", 500));
  const b = workedOut(l, "b");
  assert.deepEqual(b.people.map((p) => p.id), ["b"]);
  assert.deepEqual(b.people[0].lines.map((x) => [x.e.id, x.paid, x.share, x.by]), [["refund", 0, 1000, -1000], ["taxi", 6000, 3000, -3000], ["hotpot", 0, 5000, 5000]], "only the bills they are in on, the latest first: what they laid out takes off, a refund too");
  assert.deepEqual([b.transfers.map((x) => [x.t.id, x.by]), b.by, b.earlier], [[["t", -500]], 500, false], "what they have transferred takes off; and that is what is left");
  assert.equal(b.by, -balances(l).b);
  const a = workedOut(l, "a");
  assert.deepEqual([a.people[0].lines.map((x) => x.by), a.transfers.map((x) => x.by), a.by], [[3000, -15000], [500], -11500], "somebody who is owed: below nothing, and what came to them adds");
  assert.deepEqual(workedOut(l, "d").people[0].lines.map((x) => [x.e.id, x.by]), [["refund", -1000], ["tea", 0], ["hotpot", 5000]], "a bill all their own adds nothing, and is there");
}

// ---------- two who are one: each on their own, then together ----------
{
  const all = ["s", "j", "l", "m"];
  const l = of(people(...all), bill("dinner", "s", 24000, all), bill("drinks", "j", 9000, ["j", "l", "m"]), bill("cake", "s", 3000, ["l", "m"]), cover("one", "j", "l"), sent("between", "l", "j", 1000), sent("first", "l", "s", 2000));
  const one = workedOut(l, "l");
  assert.deepEqual(one.people.map((p) => [p.id, p.by, p.lines.map((x) => x.e.id)]), [["j", 0, ["drinks", "dinner"]], ["l", 10500, ["cake", "drinks", "dinner"]]], "whoever pays first, each with their own");
  assert.deepEqual([one.transfers.map((x) => [x.t.id, x.by]), one.by], [[["first", -2000]], 8500], "what one of them gave the other is between them; what either sent away is both's");
  assert.equal(one.by, -balances(l).j);
  assert.deepEqual(workedOut(l, "j"), one, "the same from either");
  const step = settlement(l).steps.find((s) => s.from === "j")!;
  assert.deepEqual([step.amount, whoseSum(l, step)], [8500, "j"], "and it is the transfer they are asked for");
}

// ---------- from when everyone was last square ----------
{
  const l = of(people("a", "b"), bill("rent", "a", 10000, ["a", "b"]), sent("paid", "b", "a", 5000), bill("net", "b", 3000, ["a", "b"]));
  const a = workedOut(l, "a");
  assert.deepEqual([a.people[0].lines.map((x) => x.e.id), a.transfers, a.by, a.earlier], [["net"], [], 1500, true], "only what came after, and that there was more");
  const all = workedOut(l, "a", true);
  assert.deepEqual([all.people[0].lines.map((x) => x.e.id), all.transfers.length, all.by, all.earlier], [["net", "rent"], 1, 1500, false], "a statement has all of it, and comes to the same");
  const square = of(people("a", "b"), bill("rent", "a", 10000, ["a", "b"]), sent("paid", "b", "a", 5000));
  assert.deepEqual([workedOut(square, "b").people[0].lines.length, workedOut(square, "b").by, workedOut(square, "b").earlier], [1, 0, false], "square now: how that came about");
}

// ---------- everyone pays one person, who passes it on ----------
{
  const all = ["h", "a", "b", "c"];
  const l = { ...of(people(...all), bill("big", "h", 40000, all), bill("gas", "c", 12000, all)), hub: "h" } as Ledger;
  const plan = settlement(l).steps;
  const on = plan.filter((s) => s.from === "h");
  for (const s of plan) assert.equal(Math.abs(workedOut(l, whoseSum(l, s)).by), s.amount, `${s.from} to ${s.to}: whose sum it is comes to it`);
  assert.ok(on.every((s) => whoseSum(l, s) === s.to), "what is passed on is what the other is owed");
}
// ---------- more than one transfer ----------
{
  const steps = [{ from: "a", to: "x", amount: 100 }, { from: "a", to: "y", amount: 50 }, { from: "b", to: "x", amount: 70 }, { from: "c", to: "x", amount: 9, paid: "t" }];
  assert.deepEqual([madeUpOf(steps, "a").length, madeUpOf(steps, "b").length, madeUpOf(steps, "x").map((s) => s.from), madeUpOf(steps, "c")], [2, 1, ["a", "b"], []], "what is still to be made, by them or to them");
}

// ---------- in ledgers of every kind ----------
{
  let [seen, several, later] = [0, 0, 0];
  for (let i = 0; i < 600; i++) {
    const made = randomLedger(20270102 + i);
    // (some with two who are one, some with money already back and forth, in rounds)
    const ids = made.members.map((m) => m.id);
    const entries = [...made.entries];
    if (ids.length > 2 && i % 3 === 0) entries.push({ ...cover("one", ids[0], ids[1]), at: 1e12 + i });
    let l: Ledger = { ...made, entries };
    if (i % 4 === 0) {
      let n = 0;
      for (const s of settlement(l).steps) l = { ...l, entries: [...l.entries, { kind: "transfer", id: `sq${n}`, at: 2e12 + n++, from: s.from, to: s.to, amount: s.amount }] };
      l = { ...l, entries: [...l.entries, { ...bill("after", ids[0], 1234, ids), at: 3e12 }] };
    }
    const nets = balances(l);
    for (const id of ids) {
      const now = workedOut(l, id), ever = workedOut(l, id, true);
      assert.equal(now.by || 0, -nets[headOf(l, id)] || 0, `ledger ${i}: what is added up is where they stand`);
      assert.equal(ever.by || 0, now.by || 0, `ledger ${i}: with all that came before it too`);
      for (const w of [now, ever]) assert.equal(w.people.reduce((n, p) => n + p.lines.reduce((m, x) => m + x.by, 0), 0) + w.transfers.reduce((n, x) => n + x.by, 0), w.by, "the lines are all there is to it");
      if (now.people.length > 1) several++;
      if (now.earlier) later++;
      seen++;
    }
    const steps = settlement(l).steps.filter((s) => !s.paid);
    for (const s of steps) {
      const who = whoseSum(l, s), all = madeUpOf(steps, who);
      assert.equal(all.reduce((n, x) => n + x.amount, 0), Math.abs(workedOut(l, who).by), `ledger ${i}: the transfers add up to it`);
    }
  }
  assert.ok(seen > 1500 && several > 100 && later > 100, `${seen} people added up, ${several} of them as one with somebody, ${later} with more before`);
}
console.log("ok  what somebody pays, added up bill by bill: on their own, two as one, since everyone was last square, through one person, and 600 random ledgers to the cent");
