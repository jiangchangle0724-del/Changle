/**
 * 替别人付 (src/split/cover.ts): somebody makes somebody else's transfer too; one line of the ledger's between the two, in
 * what they owe and in nothing that was spent. Each transfer goes to whoever it was to, from the one who pays now, and
 * nobody else's changes (src/split/core/settle.ts, takeOver). Run with `npx tsx tests/split-cover.test.ts`.
 */
import { accept, applyChange, parseSent, type Seen } from "../src/split/changes";
import { afterCover, cameAsOne, coverLine, coverLines, othersOf, owes, takersOf } from "../src/split/cover";
import { balances, boughtOf, changedAt, openOffsets, settle, settlement, spent, takeOver, type Expense, type Ledger, type Move, type Step } from "../src/split/core";
import { csvOf } from "../src/split/csv";
import { historyOf } from "../src/split/history";
import { calledOf, changedText, offsetLine, personLine, planText } from "../src/split/lines";
import { changedFor, changedOn, offsetOf, sidesOf } from "../src/split/offset";
import { addExpense, startLedger } from "../src/split/ops";
import { peopleOf } from "../src/split/people";
import { pictureOf } from "../src/split/picture";
import { asLedger } from "../src/split/shape";

let failed = 0;
const ok = (cond: unknown, msg: string) => {
  if (!cond) failed++;
  console.log(cond ? "ok  " : "FAIL", msg);
};
const eq = (got: unknown, want: unknown, msg: string) => ok(JSON.stringify(got) === JSON.stringify(want), JSON.stringify(got) === JSON.stringify(want) ? msg : `${msg} → ${JSON.stringify(got)}, wanted ${JSON.stringify(want)}`);

const people = ["Steve", "小美", "阿杰", "老王", "小林"].map((name, i) => ({ id: "smjwl"[i], name }));
const everyone = people.map((p) => p.id);
const buy = (l: Ledger, id: string, payer: string, amount: number, among = everyone) => addExpense(l, { id, at: 1, payer, amount, note: id, split: { how: "equal", among } });
/** $250 of Steve's and $100 of 小美's, shared by five: $70 each */
const dinner = buy(buy(startLedger("L", "圣诞大餐", "CAD", people), "a", "s", 25000), "b", "m", 10000);
const hub: Ledger = { ...dinner, hub: "s" };
const steps = (l: Ledger) => settlement(l).steps.map((s) => `${s.from}>${s.to} ${s.amount}${s.paid ? " \u2713" : ""}`).sort();
let made = 0;
const as = () => ({ id: `c${++made}`, at: 9 });
const cover = (l: Ledger, from: string, theirs: Pick<Step, "from" | "amount">[]) => afterCover(l, coverLines(l, from, theirs, as), from)!;
const pay = (l: Ledger, id: string, from: string, to: string, amount: number) => applyChange(l, { do: "transfer", transfer: { id, at: 20, from, to, amount } })!;
const of = (l: Ledger, from: string) => settlement(l).steps.filter((s) => !s.paid && s.from === from);

// ---------- 1. one pays for the other ----------
eq(steps(dinner), ["j>s 7000", "l>m 3000", "l>s 4000", "w>s 7000"], "as it was");
{
  const one = cover(dinner, "w", of(dinner, "j"));
  eq([steps(one.ledger), one.own.length, one.around], [["l>m 3000", "l>s 4000", "w>s 14000"], 1, []], "老王 pays 阿杰's too: one transfer of the two to Steve, and 小林's stay as they were");
  eq(one.ledger.entries.at(-1), { kind: "expense", id: "c1", at: 9, payer: "j", amount: 7000, note: "", split: { how: "equal", among: ["w"] }, rot: 0, category: "other", offset: true, covers: true }, "one line: for whom, who pays, how much");
  eq([balances(one.ledger), spent(one.ledger), boughtOf(one.ledger).length, changedAt(one.ledger)], [{ s: 18000, m: 3000, j: 0, w: -14000, l: -7000 }, 35000, 2, changedAt(dinner)], "in what the two owe, and in nothing that was spent; nobody's days start over");
  eq(steps(applyChange(one.ledger, { do: "out", entry: "c1", at: 10 })!), steps(dinner), "taken out, everything is as it was");
  const two = cover(dinner, "w", of(dinner, "l"));
  eq([steps(two.ledger), two.around], [["j>s 7000", "w>m 3000", "w>s 11000"], []], "for one with two to make: both go where they went, one of them on top of his own");
  eq(steps(cover(dinner, "w", [...of(dinner, "j"), ...of(dinner, "l")]).ledger), ["w>m 3000", "w>s 18000"], "for the whole table");
  eq(steps(cover(dinner, "w", of(dinner, "l").filter((s) => s.to === "m")).ledger), ["j>s 7000", "l>s 4000", "w>m 3000", "w>s 7000"], "for one of the two: that one, and no other");
  eq(steps(cover(dinner, "s", of(dinner, "j")).ledger), ["l>m 3000", "l>s 4000", "w>s 7000"], "whoever it is to lets it go: nobody pays it");
  eq(steps(cover(dinner, "m", of(dinner, "j")).ledger), ["l>m 3000", "l>s 4000", "m>s 7000", "w>s 7000"], "somebody who is owed: they make it, and what is theirs still comes to them, though two of the five would do with one transfer less");
  eq([steps(cover(hub, "w", of(hub, "l")).ledger), steps(cover(hub, "m", of(hub, "w")).ledger)], [["j>s 7000", "s>m 3000", "w>s 14000"], ["j>s 7000", "l>s 7000", "m>s 4000"]], "everyone through one person: all of it through them");
}

// ---------- 2. laid on a plan by itself ----------
{
  const m = (from: number, to: number, amount: number): Move => ({ from, to, amount });
  eq(takeOver([m(1, 0, 50), m(2, 0, 70)], m(2, 1, 50)), [m(2, 0, 120)], "the same person: one transfer");
  eq(takeOver([m(1, 0, 50), m(2, 3, 70)], m(2, 1, 50)), [m(2, 0, 50), m(2, 3, 70)], "somebody else: one more of theirs");
  eq(takeOver([m(1, 0, 50), m(1, 3, 20), m(2, 3, 70)], m(2, 1, 20)), [m(1, 0, 50), m(2, 3, 90)], "of two, the one of just that much");
  eq(takeOver([m(1, 0, 50), m(1, 3, 20), m(2, 3, 70)], m(2, 1, 60)), [m(1, 3, 10), m(2, 0, 50), m(2, 3, 80)], "or the biggest first");
  eq(takeOver([m(1, 0, 50)], m(0, 1, 50)), [], "to the one who pays: gone");
  eq(takeOver([m(1, 0, 50), m(0, 2, 80)], m(2, 1, 50)), [m(0, 2, 30)], "to somebody who pays them: that much less comes");
  eq(takeOver([m(1, 0, 50)], m(2, 1, 60)), [m(2, 0, 50), m(2, 1, 10)], "more than there was to pay: the rest as any amount between the two");
}

// ---------- 3. what can be asked for ----------
eq(othersOf(dinner, "w").map((s) => `${s.from}>${s.to}`), ["j>s", "l>s", "l>m"], "whose he could pay: to the same person first, then the biggest");
eq([takersOf(dinner, "j"), takersOf(dinner, "l", "m")], [["w", "l", "s", "m"], ["j", "w", "s", "m"]], "who could pay his: whoever pays the same person, whoever pays anybody, then the rest");
eq([owes(dinner, "j"), owes(dinner, "s"), coverLine(dinner, { from: "w", to: "w", amount: 5 }, as()), coverLine(dinner, { from: "w", to: "j", amount: 0 }, as()), afterCover(dinner, [], "w")], [true, false, null, null, null], "nobody for themselves, nor for nothing");

// ---------- 4. how it is said ----------
{
  const { ledger: l } = cover(dinner, "w", of(dinner, "j"));
  const e = l.entries.at(-1) as Expense;
  const step = settlement(l).steps.find((s) => s.from === "w")!;
  eq([changedText(l, step, undefined, "zh"), changedText(l, step, "j", "zh"), changedText(l, step, "w", "en")], ["含阿杰的 $70.00", "含你的 $70.00", "incl. $70.00 for 阿杰"], "on the transfer: whose is in it");
  eq([calledOf(e, "zh"), offsetLine(e, l, "w", "zh"), offsetLine(e, l, "w", "en"), offsetLine(e, l, "s", "en")], ["替别人付", "你替阿杰付", "Paid by you for 阿杰", "Paid by 老王 for 阿杰"], "its line under 账目");
  ok(planText(l, settlement(l), "zh").includes("老王 给 Steve $140.00（含阿杰的 $70.00）"), "the plan as text says it");
  ok(pictureOf(l, settlement(l), "zh", 5).rows.some((r) => r.status === "含阿杰的 $70.00"), "and the picture");
  const rows = Object.fromEntries(peopleOf(l).map((p) => [p.id, [p.offset, p.covers, p.net]]));
  eq([rows.w, rows.j, rows.s], [[0, -7000, -14000], [0, 7000, 0], [0, 0, 18000]], "in each one's sums it stands by itself");
  ok(personLine(peopleOf(l)[2], "CAD", "zh").endsWith("别人替 TA 付 $70.00") && personLine(peopleOf(l)[3], "CAD", "zh").endsWith("TA 替别人付 $70.00"), "in words");
  eq([changedOn(l, step), changedFor(l, "w")].map((all) => all.map((t) => [t.e.id, t.by])), [[[e.id, 7000]], [[e.id, 7000]]], "it can be taken off the transfer, or off all that he pays");
  ok(csvOf(l, "zh").includes("替别人付"), "the file has it");
  const log = historyOf(l, [{ seq: 1, at: 1, sent: { id: "h", at: 1, change: { do: "expense", expense: e } } }, { seq: 2, at: 2, sent: { id: "i", at: 2, change: { do: "out", entry: e.id, at: 2 } } }], [], "w", "zh", 9).map((x) => x.text);
  eq(log, ["不替了：你替阿杰付 $70.00", "你替阿杰付 $70.00"], "and the record");
  // with an amount changed on it as well
  const both = applyChange(l, { do: "expense", expense: offsetOf(l, { sides: sidesOf(l, step, "s"), other: "s", way: "less", typed: 2000 }, { id: "o", at: 10, note: "" })! })!;
  const now = settlement(both).steps.find((s) => s.from === "w")!;
  eq([now.amount, changedText(both, now, undefined, "zh")], [12000, "减了 $20.00 · 含阿杰的 $70.00"], "with an amount changed on it too: both");
  // some of it only: what is left is still theirs
  const some = applyChange(dinner, { do: "expense", expense: coverLine(dinner, { from: "w", to: "j", amount: 5000 }, as())! })!;
  const rest = settlement(some).steps.find((s) => s.from === "j")!;
  eq([rest.amount, changedText(some, rest, undefined, "zh")], [2000, "老王付了 $50.00"], "some of it: the rest says who paid that");
}

// ---------- 5. with money already moving ----------
{
  const paid = pay(dinner, "t1", "w", "s", 7000);
  const after = cover(paid, "w", of(paid, "j")).ledger;
  eq(steps(after), ["l>m 3000", "l>s 4000", "w>s 7000", "w>s 7000 \u2713"], "his own is paid already: the other's is one more of his");
  const done = pay(after, "t2", "w", "s", 7000);
  eq([steps(done), settlement(done).others, openOffsets(done)], [["l>m 3000", "l>s 4000", "w>s 7000 \u2713", "w>s 7000 \u2713"], [], []], "and ticked off as it is paid");
  const whole = pay(cover(dinner, "w", of(dinner, "j")).ledger, "t3", "w", "s", 14000);
  eq(steps(whole), ["l>m 3000", "l>s 4000", "w>s 14000 \u2713"], "both in one: ticked");
  const square = pay(pay(whole, "t4", "l", "s", 4000), "t5", "l", "m", 3000);
  ok(settlement(square).clear, "all of it paid: 两清");
  const next = buy(square, "c", "s", 10000);
  eq([steps(next).filter((s) => !s.includes("\u2713")), openOffsets(next)], [["j>s 2000", "l>s 2000", "m>s 2000", "w>s 2000"], []], "the next dinner: each their own again");
  // a new expense while it stands: the line stays what it was, and each has their share of the new one
  const more = buy(cover(dinner, "w", of(dinner, "j")).ledger, "d", "s", 5000);
  eq([balances(more).j, balances(more).w], [-1000, -15000], "something bought after it: their own part of that is theirs");
}

// ---------- 6. as it travels ----------
{
  const line = coverLine(dinner, { from: "w", to: "j", amount: 7000 }, { id: "x", at: 9 })!;
  const sent = { id: "c1", at: 9, change: { do: "expense" as const, expense: line } };
  eq(parseSent(JSON.parse(JSON.stringify(sent))), sent, "the server reads it as it was sent");
  const log: Seen = new Map<string, boolean>();
  eq([accept(dinner, log, sent).took, accept(dinner, log, sent).took], ["new", "seen"], "and takes it once");
  const { offset: _off, ...bare } = line;
  eq([parseSent({ ...sent, change: { do: "expense", expense: { ...line, covers: 1 } } }), applyChange(dinner, { do: "expense", expense: bare }), applyChange(dinner, { do: "expense", expense: { ...line, split: { how: "equal", among: ["w", "l"] } } })], [null, null, null], "one that isn't between two people, or not an offset, is no change");
  const kept = (e: unknown) => asLedger({ ...dinner, entries: [e] })!.entries[0] as Expense;
  eq([kept(line).covers, kept({ ...line, covers: "yes" }).covers, kept(bare).covers], [true, undefined, undefined], "a phone reads it back; anything else in its place is as good as nothing");
}

// ---------- 7. who came as one before ----------
{
  const l = cover(dinner, "w", of(dinner, "j")).ledger;
  eq([[...cameAsOne([dinner, l])], [...cameAsOne([applyChange(l, { do: "out", entry: l.entries.at(-1)!.id, at: 3 })!])]], [["老王|阿杰"], []], "by name, off the other ledgers; not one that was taken out");
}

// ---------- 8. two thousand tables ----------
{
  let n = 7;
  const dice = () => (n = (n * 1103515245 + 12345) % 2147483648) / 2147483648;
  const pick = <T>(list: T[]) => list[Math.floor(dice() * list.length)];
  const names = Array.from({ length: 14 }, (_, i) => ({ id: `p${String(i).padStart(2, "0")}`, name: `P${i}` }));
  const key = (x: Step) => `${x.from}>${x.to} ${x.amount}`;
  const count = { tried: 0, free: 0, sums: 0, back: 0, square: 0, near: 0, still: 0, fewer: 0, ticked: 0 };
  let bad = "";
  for (let k = 0; k < 2000; k++) {
    const some = names.slice(0, 3 + Math.floor(dice() * 12));
    const ids = some.map((p) => p.id);
    let l = startLedger(`T${k}`, "桌", "CAD", some);
    for (let i = 0; i < 1 + dice() * 5; i++) l = buy(l, `e${i}`, pick(ids), 100 + Math.floor(dice() * 40000), ids.filter(() => dice() < 0.9).concat(ids[0]).filter((x, j, all) => all.indexOf(x) === j));
    if (dice() < 0.3) l = { ...l, hub: pick(ids) };
    for (const s of settlement(l).steps) if (dice() < 0.2) l = pay(l, `t${s.from}${s.to}`, s.from, s.to, s.amount);
    for (let turn = 0; turn < 3; turn++) {
      const plan = settlement(l).steps.filter((s) => !s.paid);
      const who = pick(ids);
      const theirs = othersOf(l, who).filter(() => dice() < 0.3);
      if (!plan.length || !theirs.length) continue;
      const got = cover(l, who, theirs);
      count.tried++;
      const [was, now] = [balances(l), balances(got.ledger)];
      const freed = new Map<string, number>();
      for (const s of theirs) freed.set(s.from, (freed.get(s.from) ?? 0) + s.amount);
      const all = [...freed.values()].reduce((a, b) => a + b, 0);
      if ([...freed].every(([id, much]) => now[id] === was[id] + much)) count.free++;
      if (now[who] === was[who] - all && ids.every((id) => id === who || freed.has(id) || now[id] === was[id]) && spent(got.ledger) === spent(l)) count.sums++;
      const gone = got.ledger.entries.slice(l.entries.length).reduce((x, e) => applyChange(x, { do: "out", entry: e.id, at: 9 })!, got.ledger);
      if (JSON.stringify(steps(gone)) === JSON.stringify(steps(l))) count.back++;
      const after = settlement(got.ledger);
      const left = after.steps.filter((s) => !s.paid);
      const nets = ids.map((id) => now[id]);
      for (const x of left) {
        nets[ids.indexOf(x.from)] += x.amount;
        nets[ids.indexOf(x.to)] -= x.amount;
      }
      if (nets.every((v) => v === 0)) count.square++;
      const covers = got.ledger.entries.filter((e) => e.kind === "expense" && e.covers).length;
      const least = l.hub === undefined ? settle(ids.map((id) => now[id])).length : ids.filter((id) => id !== l.hub && now[id] !== 0).length;
      if (left.length <= least + covers) count.near++;
      // nobody else's changes: every transfer that is neither of whoever pays nor of whoever is paid for stays, but where there are fewer for it
      const apart = (list: Step[]) => list.filter((s) => s.from !== who && s.to !== who && !freed.has(s.from)).map(key).join();
      if (apart(plan) === apart(left)) count.still++;
      else if (left.length < plan.length) count.fewer++;
      else bad ||= `table ${k}, turn ${turn}: ${plan.map(key).join(" | ")} → ${left.map(key).join(" | ")} (${who} for ${[...freed.keys()].join()})`;
      if (settlement(l).steps.filter((x) => x.paid).every((x) => after.steps.some((y) => y.paid === x.paid) || after.others.some((t) => t.id === x.paid))) count.ticked++;
      l = got.ledger;
    }
  }
  const { tried, free, sums, back, square, near, still, fewer, ticked } = count;
  eq([free, sums, back, square, near, ticked], [tried, tried, tried, tried, tried, tried], `${tried} at tables of up to fourteen: whoever is paid for has that much less, whoever pays that much more, nobody else is touched, taken out it is as it was, and who has paid stays ticked`);
  eq([still + fewer, bad], [tried, ""], `nobody else's transfer changes (${still}; in the other ${fewer} there are fewer in all for it)`);
}

console.log(failed ? `\n${failed} FAILED` : "\nall passed");
process.exit(failed ? 1 : 0);
