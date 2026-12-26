/**
 * 改金额 (src/split/offset.ts): what somebody pays is made less, more, or set to a sum, and one other makes up the
 * difference; one line of the ledger's, in what everyone owes and in nothing that was spent. The transfer between the two
 * takes it, and the others stay as they were (src/split/core/settle.ts, bend). Run with `npx tsx tests/split-offset.test.ts`.
 */
import { accept, applyChange, parseSent, type Seen } from "../src/split/changes";
import { balances, bend, boughtOf, changedAt, openOffsets, settle, settlement, spent, type Expense, type Ledger, type Move, type Step } from "../src/split/core";
import { after, changedFor, changedOn, offsetOf, sidesFor, sidesOf, WAYS, type Sides, type Way } from "../src/split/offset";
import { addExpense, startLedger } from "../src/split/ops";
import { peopleOf } from "../src/split/people";
import { asLedger } from "../src/split/shape";
import { summaryOf } from "../src/split/summary";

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
const as = { id: "o1", at: 9, note: "上次打车" };
const steps = (l: Ledger) => settlement(l).steps.map((s) => `${s.from}>${s.to} ${s.amount}${s.paid ? " \u2713" : ""}`).sort();
const of = (l: Ledger, who: string) => steps(l).filter((s) => s.startsWith(`${who}>`) || s.includes(`>${who} `)).join();
/** a transfer still to be made, as it is tapped on */
const on = (l: Ledger, from: string, to: string): Step => settlement(l).steps.find((s) => !s.paid && s.from === from && s.to === to)!;
const put = (l: Ledger, sides: Sides, way: Way, typed: number, id = "o1", other = sides.others[0]) => applyChange(l, { do: "expense", expense: offsetOf(l, { sides, other, way, typed }, { ...as, id })! })!;
const pay = (l: Ledger, id: string, from: string, to: string, amount: number) => applyChange(l, { do: "transfer", transfer: { id, at: 20, from, to, amount } })!;

// ---------- 1. whose amount, and who makes it up ----------
{
  eq(sidesOf(hub, on(hub, "w", "s"), "s"), { who: "w", amount: 7000, pays: true, others: ["s"], on: ["w", "s"] }, "a transfer to me: what they pay, made up by me");
  eq(sidesOf(hub, on(hub, "s", "m"), "s"), { who: "m", amount: 3000, pays: false, others: ["s"], on: ["s", "m"] }, "one of mine: what they get, made up by me");
  eq([sidesOf(dinner, on(dinner, "w", "s"), "m").who, sidesOf(dinner, on(dinner, "w", "s"), "m").others, sidesOf(hub, on(hub, "w", "s"), "l").others, sidesOf(hub, on(hub, "w", "s"), undefined).others], ["w", ["m", "s"], ["l", "s"], ["s"]], "between two others: the payer's, by me or by whoever is paid");
  eq(sidesOf(dinner, on(dinner, "l", "m"), "s").others, ["m"], "but not by me where they pay me too: it is that one that would change");
  eq(sidesFor(hub, "w", "s"), { who: "w", amount: 7000, pays: true, others: ["s"] }, "from their statement: all they pay");
  eq([sidesFor(hub, "m", "s")!.pays, sidesFor(hub, "m", "j")!.others, sidesFor(hub, "s", "j")!.others], [false, ["j", "s"], ["j", "w", "l"]], "or get; by me first, then by whoever they pay or are paid by, the biggest first, three at the most");
  eq([sidesFor(hub, "s", "s"), sidesFor(put(hub, sidesOf(hub, on(hub, "w", "s"), "s"), "to", 0), "w", "s")], [null, null], "not my own, nor for somebody who is square");
}

// ---------- 2. less, more, or so much ----------
eq(steps(hub), ["j>s 7000", "l>s 7000", "s>m 3000", "w>s 7000"], "as it was, everyone paying Steve");
const theirs = sidesOf(hub, on(hub, "w", "s"), "s");
const mine = sidesOf(hub, on(hub, "s", "m"), "s");
const less = put(hub, theirs, "less", 2000);
eq(steps(less), ["j>s 7000", "l>s 7000", "s>m 3000", "w>s 5000"], "Steve owed 老王 $20 from something else: 老王 pays $20 less, and nobody else's changes");
eq(less.entries.at(-1), { kind: "expense", id: "o1", at: 9, payer: "w", amount: 2000, note: "上次打车", split: { how: "equal", among: ["s"] }, rot: 0, category: "other", offset: true }, "one line: who it goes to, who makes it up, how much and why");
eq(of(put(hub, theirs, "more", 550), "w"), "w>s 7550", "more");
eq([of(put(hub, theirs, "to", 5000), "w"), of(put(hub, theirs, "to", 9000), "w")], ["w>s 5000", "w>s 9000"], "so much in all, under or over");
eq(steps(put(hub, theirs, "to", 0)), ["j>s 7000", "l>s 7000", "s>m 3000"], "nothing at all: 老王 has none to make");
eq(of(put(hub, theirs, "less", 8000), "w"), "s>w 1000", "more than they owed: it is Steve who pays them");
eq([of(put(hub, mine, "less", 1000), "m"), of(put(hub, mine, "more", 1000), "m")], ["s>m 2000", "s>m 4000"], "somebody who is paid gets less, or more");
eq(steps(put(hub, sidesOf(hub, on(hub, "w", "s"), "l"), "less", 2000)), ["j>s 7000", "l>s 9000", "s>m 3000", "w>s 5000"], "made up by somebody else: through Steve, as everything there");
eq([offsetOf(hub, { sides: theirs, other: "s", way: "less", typed: 0 }, as), offsetOf(hub, { sides: theirs, other: "s", way: "to", typed: 7000 }, as), offsetOf(hub, { sides: theirs, other: "w", way: "less", typed: 5 }, as), offsetOf(hub, { sides: theirs, other: "s", way: "less", typed: 1.5 }, as)], [null, null, null, null], "nothing to change, or nobody to make it up: no line");

// ---------- 3. the fewest transfers: the one that is changed, and no other ----------
{
  eq(steps(dinner), ["j>s 7000", "l>m 3000", "l>s 4000", "w>s 7000"], "the fewest transfers, as they were");
  const small = put(dinner, sidesOf(dinner, on(dinner, "l", "s"), "s"), "less", 1000);
  eq(steps(small), ["j>s 7000", "l>m 3000", "l>s 3000", "w>s 7000"], "somebody with two to make: the one that was opened is less, the other stays");
  eq(steps(put(dinner, sidesOf(dinner, on(dinner, "l", "s"), "s"), "to", 500)), ["j>s 7000", "l>m 3000", "l>s 500", "w>s 7000"], "set to a sum, it is that transfer's");
  const all = sidesFor(dinner, "l", "s")!;
  eq([all.amount, of(put(dinner, all, "to", 5000), "l")], [7000, "l>m 3000,l>s 2000"], "from their statement it is what they pay in all");
  const third = sidesOf(dinner, on(dinner, "w", "s"), "m");
  const seen = after(dinner, offsetOf(dinner, { sides: third, other: "m", way: "less", typed: 2000 }, as)!, third)!;
  eq([seen.own, seen.around].map((x) => x.map((s) => `${s.from}>${s.to} ${s.amount}`)), [["w>s 5000"], ["l>s 6000", "l>m 1000"]], "made up by a third: it runs along the transfers between them, and which ones is known before it is recorded");
  eq(after(hub, offsetOf(hub, { sides: theirs, other: "s", way: "less", typed: 2000 }, as)!, theirs)!.around, [], "between the two themselves: nobody else's");
  const gone = after(hub, offsetOf(hub, { sides: theirs, other: "s", way: "to", typed: 0 }, as)!, theirs)!;
  eq([gone.own, gone.around], [[], []], "nothing left of it");
  // laid on a plan by itself
  const m = (from: number, to: number, amount: number): Move => ({ from, to, amount });
  eq(bend([m(1, 0, 50), m(2, 0, 70)], m(0, 1, 20)), [m(1, 0, 30), m(2, 0, 70)], "bend: what one was to pay the other comes down");
  eq([bend([m(1, 0, 50)], m(1, 0, 20)), bend([m(1, 0, 50)], m(0, 1, 50)), bend([m(1, 0, 50)], m(0, 1, 60))], [[m(1, 0, 70)], [], [m(0, 1, 10)]], "or goes up, or to nothing, or turns round");
  eq(bend([m(1, 0, 50), m(2, 0, 70)], m(1, 2, 20)), [m(1, 0, 70), m(2, 0, 50)], "two who both pay somebody: through them, as many transfers as before");
  eq(bend([m(1, 0, 50), m(3, 2, 70)], m(2, 1, 20)), [m(1, 0, 30), m(2, 0, 20), m(3, 2, 70)], "nothing between the two: one pays that much less to whoever they pay, and the other pays it there");
  eq([bend([m(0, 1, 50)], m(1, 2, 20)), bend([m(0, 1, 50)], m(2, 1, 20)), bend([], m(2, 1, 20))], [[m(0, 1, 30), m(0, 2, 20)], [m(0, 1, 50), m(2, 1, 20)], [m(2, 1, 20)]], "or whoever pays the one pays the other instead; or the one just pays the other");
  eq([bend([m(1, 0, 50), m(2, 0, 70)], m(1, 2, 20), 0), bend([], m(1, 2, 20), 0)], [[m(1, 0, 70), m(2, 0, 50)], [m(0, 2, 20), m(1, 0, 20)]], "everyone through one person: through them, always");
}

// ---------- 4. what it counts in, and what it says on an amount ----------
eq([spent(less), boughtOf(less).length, summaryOf(less).count, summaryOf(less).spent, summaryOf(less).spentMost], [35000, 2, 2, 35000, summaryOf(hub).spentMost], "it is nothing that was spent");
eq(changedAt(less), changedAt(hub), "nobody's days start over for it");
const rows = Object.fromEntries(peopleOf(less).map((p) => [p.id, [p.paid, p.share, p.offset, p.net]]));
eq([rows.w, rows.s, rows.j], [[0, 7000, 2000, -5000], [25000, 7000, -2000, 16000], [0, 7000, 0, -7000]], "in each one's sums it stands by itself");
eq(peopleOf(less).map((p) => p.net), Object.values(balances(less)), "which come to the ledger's balances");
const tell = (l: Ledger, from: string, to: string) => changedOn(l, on(l, from, to)).map((x) => [x.e.id, x.by]);
const twice = put(less, sidesOf(less, on(less, "w", "s"), "l"), "more", 300, "o2");
eq([tell(less, "w", "s"), tell(less, "j", "s"), tell(twice, "w", "s"), tell(twice, "l", "s")], [[["o1", -2000]], [], [["o2", 300], ["o1", -2000]], [["o2", -300]]], "a transfer says what was changed on it, the newest first, and nobody else's does");
eq(changedFor(twice, "w").map((x) => [x.e.id, x.by]), [["o2", 300], ["o1", -2000]], "as does what somebody pays in all");
eq([changedFor(twice, "l").map((x) => x.by), changedFor(twice, "j")], [[-300], []], "and for whoever made it up, the other way round");
const turned = put(hub, theirs, "less", 8000);
eq(tell(turned, "s", "w"), [["o1", 8000]], "one that turned round: all of it is there for that");
eq(steps(applyChange(less, { do: "out", entry: "o1", at: 10 })!), steps(hub), "taken out, everything is as it was");

// ---------- 5. with money already moving ----------
{
  const paid = pay(hub, "t1", "j", "s", 7000);
  eq(steps(put(paid, theirs, "less", 2000)), ["j>s 7000 \u2713", "l>s 7000", "s>m 3000", "w>s 5000"], "somebody has paid: theirs stays ticked");
  const done = pay(less, "t1", "w", "s", 5000);
  eq([steps(done), settlement(done).others], [["j>s 7000", "l>s 7000", "s>m 3000", "w>s 5000 \u2713"], []], "and it is paid as it was changed: ticked off, the rest as they were");
  const late = put(pay(hub, "t1", "w", "s", 7000), theirs, "less", 2000);
  eq(steps(late), ["j>s 7000", "l>s 7000", "s>m 3000", "s>w 2000", "w>s 7000 \u2713"], "changed on one phone as it is paid on another: what was paid stays, and the difference goes back");
  // months in one ledger: what was changed the first time round says nothing on the next
  const square = [["j", "s", 7000], ["l", "s", 7000], ["s", "m", 3000]].reduce((l, [from, to, n], i) => pay(l, `r${i}`, from as string, to as string, n as number), done);
  ok(settlement(square).clear, "all of it paid: 两清");
  const next = buy(square, "c", "s", 10000);
  eq([of(next, "w"), changedFor(next, "w"), openOffsets(next), on(next, "w", "s").changed], ["w>s 2000", [], [], undefined], "the next dinner: a share of that, and nothing of the last time's change on it");
  const more = put(next, sidesOf(next, on(next, "w", "s"), "s"), "less", 500, "o3");
  eq([of(more, "w"), tell(more, "w", "s"), steps(more).filter((s) => !s.includes("w"))], ["w>s 1500", [["o3", -500]], steps(next).filter((s) => !s.includes("w"))], "changed again: that one only, and the others stay as they were, with what was paid before beside them");
}

// ---------- 6. as it travels ----------
const line = offsetOf(hub, { sides: theirs, other: "s", way: "less", typed: 2000 }, as)!;
const sent = { id: "c1", at: 9, change: { do: "expense" as const, expense: line } };
eq(parseSent(JSON.parse(JSON.stringify(sent))), sent, "the server reads it as it was sent");
const log: Seen = new Map<string, boolean>();
eq([accept(hub, log, sent).took, accept(hub, log, sent).took], ["new", "seen"], "and takes it once");
eq([parseSent({ ...sent, change: { do: "expense", expense: { ...line, offset: 1 } } }), applyChange(hub, { do: "expense", expense: { ...line, split: { how: "equal", among: ["s", "l"] } } }), applyChange(hub, { do: "expense", expense: { ...line, payers: { w: 1000, l: 1000 } } }), applyChange(hub, { do: "expense", expense: { ...line, split: { how: "equal", among: ["w"] } } })], [null, null, null, null], "one that isn't between two people, or doesn't say so by true, is no change");
eq(applyChange(less, { do: "edit", entry: "o1", to: { payer: "w", amount: 2000, note: "", split: { how: "equal", among: ["s", "l"] } } }), null, "nor does an edit make it one");
eq([(asLedger(less)!.entries.at(-1) as Expense).offset, (asLedger({ ...less, entries: [{ ...line, offset: "yes" }] })!.entries[0] as Expense).offset], [true, undefined], "a phone reads it back; anything else in its place is as good as nothing");

// ---------- 7. a thousand tables ----------
{
  let n = 11;
  const dice = () => (n = (n * 1103515245 + 12345) % 2147483648) / 2147483648;
  const pick = <T>(list: T[]) => list[Math.floor(dice() * list.length)];
  const names = Array.from({ length: 14 }, (_, i) => ({ id: `p${String(i).padStart(2, "0")}`, name: `P${i}` }));
  const count = { tried: 0, right: 0, nobody: 0, back: 0, fewest: 0, between: 0, alone: 0, away: 0, paid: 0, told: 0, opened: 0, moved: 0 };
  for (let k = 0; k < 1000; k++) {
    const some = names.slice(0, 2 + Math.floor(dice() * 13));
    const ids = some.map((p) => p.id);
    let l = startLedger(`T${k}`, "桌", "CAD", some);
    for (let i = 0; i < 1 + dice() * 5; i++) l = buy(l, `e${i}`, pick(ids), 100 + Math.floor(dice() * 40000), ids.filter(() => dice() < 0.9).concat(ids[0]).filter((x, j, all) => all.indexOf(x) === j));
    if (dice() < 0.4) l = { ...l, hub: pick(ids) };
    // some have paid
    for (const s of settlement(l).steps) if (dice() < 0.25) l = pay(l, `t${s.from}${s.to}`, s.from, s.to, s.amount);
    for (let turn = 0; turn < 3; turn++) {
      const plan = settlement(l).steps.filter((s) => !s.paid);
      if (!plan.length) break;
      const s = pick(plan);
      const me = dice() < 0.6 ? pick([s.from, s.to]) : dice() < 0.8 ? pick(ids) : undefined;
      const sides = dice() < 0.75 ? sidesOf(l, s, me) : sidesFor(l, s.from, me);
      if (!sides) continue;
      const other = pick(sides.others);
      const way = pick(WAYS);
      const typed = Math.floor(dice() * 9000);
      const expense = offsetOf(l, { sides, other, way, typed }, { ...as, id: `o${turn}` });
      if (!expense) continue;
      count.tried++;
      const next = applyChange(l, { do: "expense", expense })!;
      const [was, now] = [balances(l), balances(next)];
      const by = (now[sides.who] - was[sides.who]) * (sides.pays ? -1 : 1);
      if (by === (way === "to" ? typed - sides.amount : way === "less" ? -typed : typed)) count.right++;
      if (Object.values(now).reduce((a, b) => a + b, 0) === 0 && ids.every((id) => id === sides.who || id === other || now[id] === was[id]) && spent(next) === spent(l)) count.nobody++;
      if (JSON.stringify(steps(applyChange(next, { do: "out", entry: `o${turn}`, at: 10 })!)) === JSON.stringify(steps(l))) count.back++;
      // the plan squares everyone up, in no more transfers than there have to be
      const after = settlement(next);
      const left = after.steps.filter((x) => !x.paid);
      const nets = ids.map((id) => now[id]);
      for (const x of left) {
        nets[ids.indexOf(x.from)] += x.amount;
        nets[ids.indexOf(x.to)] -= x.amount;
      }
      const least = l.hub === undefined ? settle(ids.map((id) => now[id])).length : ids.filter((id) => id !== l.hub && now[id] !== 0).length;
      if (nets.every((v) => v === 0) && left.length <= least) count.fewest++;
      // between the two themselves: that transfer changes, and no other, unless there are fewer for it
      const key = (x: Step) => `${x.from}>${x.to} ${x.amount}`;
      if (sides.on?.includes(other) && sides.on.includes(sides.who)) {
        count.between++;
        const others = (list: Step[]) => list.filter((x) => !(sides.on!.includes(x.from) && sides.on!.includes(x.to))).map(key).join();
        if (others(plan) === others(left)) count.alone++;
        else if (left.length < plan.length) count.away++;
      }
      // whoever has paid stays ticked
      if (settlement(l).steps.filter((x) => x.paid).every((x) => after.steps.some((y) => y.paid === x.paid) || after.others.some((t) => t.id === x.paid))) count.paid++;
      // and what a transfer says was changed on it is what it was changed by
      if (sides.on && plan.length <= left.length) {
        count.opened++;
        if (!left.some((x) => key(x) === key(s))) count.moved++;
      }
      if (sides.on?.includes(other)) {
        const told = left.find((x) => sides.on!.includes(x.from) && sides.on!.includes(x.to))?.changed?.find((c) => c.id === `o${turn}`);
        if (!told || Math.abs(told.by) === expense.amount) count.told++;
      } else count.told++;
      l = next;
    }
  }
  const { tried, right, nobody, back, fewest, between, alone, away, paid, told, opened, moved } = count;
  eq([right, nobody, back, paid, told], [tried, tried, tried, tried, tried], `${tried} changes at tables of up to fourteen: it comes to what was asked, only the other one's does with it, taken out it is as it was, and who has paid stays ticked`);
  eq(fewest, tried, "everyone comes out square, in no more transfers than there have to be");
  ok(moved >= opened * 0.99, `whoever makes it up, the transfer that was opened is the one that changes (${moved} of ${opened})`);
  ok(alone + away === between && alone > between * 0.95, `between the two themselves, no other transfer changes (${alone} of ${between}; in the other ${away} there are fewer for it)`);
}

console.log(failed ? `\n${failed} FAILED` : "\nall passed");
process.exit(failed ? 1 : 0);
