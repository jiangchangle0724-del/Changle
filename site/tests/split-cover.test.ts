/**
 * 代付 (src/split/cover.ts): somebody pays for somebody else, and the two are one here from then on (Steve, 2026-12-30:
 * 点了代付后里面只会有一个谁替他付的选项，并且点完后在主界面会把他们两个人合成同一个): one sum, one transfer, one face, for what is
 * bought later too, until they are split up again (src/split/core/ledger.ts, joined). And 你一共付了多少, with those you pay for in
 * it (src/split/people.ts, outlayOf). Run with `npx tsx tests/split-cover.test.ts`.
 */
import { accept, applyChange, parseSent, type Seen } from "../src/split/changes";
import { afterCover, cameAsOne, coverLine, coverSeveral, owes, payableBy, seatsOf, takersOf } from "../src/split/cover";
import { balances, boughtOf, changedAt, collectors, coveredBy, coverOf, headOf, hubOf, oneWith, ownParts, settle, settlement, spent, type Expense, type Ledger, type Step } from "../src/split/core";
import { csvOf } from "../src/split/csv";
import { rowPart } from "../src/split/glance";
import { graphOf, pictured } from "../src/split/graph";
import { historyOf } from "../src/split/history";
import { calledOf, changedText, offsetLine, oneName, planText, standing, stepLine, whereYouAre } from "../src/split/lines";
import { changedFor, changedOn, offsetOf, sidesOf } from "../src/split/offset";
import { addExpense, startLedger } from "../src/split/ops";
import { reminderOf, stillOwing } from "../src/split/owing";
import { outlayOf, peopleOf } from "../src/split/people";
import { pictureOf } from "../src/split/picture";
import { reminderText } from "../src/split/remind";
import { asLedger } from "../src/split/shape";
import { workedOut } from "../src/split/worked";
import { randomLedger, rng } from "./split/ledgers";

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
const cover = (l: Ledger, from: string, to: string) => afterCover(l, coverLine(l, { from, to }, { id: `c${++made}`, at: 9 })!)!;
const pay = (l: Ledger, id: string, from: string, to: string, amount: number) => applyChange(l, { do: "transfer", transfer: { id, at: 20, from, to, amount } })!;
const out = (l: Ledger, id: string) => applyChange(l, { do: "out", entry: id, at: 30 })!;
const step = (l: Ledger, from: string) => settlement(l).steps.find((s) => !s.paid && s.from === from)!;

// ---------- 1. one pays for the other ----------
eq(steps(dinner), ["j>s 7000", "l>m 3000", "l>s 4000", "w>s 7000"], "as it was");
const one = cover(dinner, "w", "j");
eq([steps(one.ledger), one.who, one.own.length, one.around], [["l>m 3000", "l>s 4000", "w>s 14000"], "w", 1, []], "老王 pays for 阿杰: one transfer of the two to Steve, and 小林's stay as they were");
eq(one.ledger.entries.at(-1), { kind: "expense", id: "c1", at: 9, payer: "j", amount: 7000, note: "", split: { how: "equal", among: ["w"] }, rot: 0, category: "other", offset: true, covers: true }, "one line: for whom, who pays, and what it came to then");
eq([balances(one.ledger), spent(one.ledger), boughtOf(one.ledger).length, changedAt(one.ledger)], [{ s: 18000, m: 3000, j: 0, w: -14000, l: -7000 }, 35000, 2, changedAt(dinner)], "one sum for the two, and nothing that was spent; nobody's days start over");
eq([ownParts(one.ledger), oneWith(one.ledger, "j"), headOf(one.ledger, "j"), coverOf(one.ledger, "j")?.id, oneWith(one.ledger, "s")], [{ s: 18000, m: 3000, j: -7000, w: -7000, l: -7000 }, ["w", "j"], "w", "c1", ["s"]], "whose is what of it is known, and who is one with whom");
eq(settlement(out(one.ledger, "c1")), settlement(dinner), "split up again, everything is as it was");
eq([steps(cover(dinner, "w", "l").ledger), cover(dinner, "w", "l").around], [["j>s 7000", "w>m 3000", "w>s 11000"], []], "for one with two to make: both go where they went, one of them on top of his own");
{
  const two = cover(one.ledger, "w", "l").ledger;
  eq([steps(two), oneWith(two, "l")], [["w>m 3000", "w>s 18000"], ["w", "j", "l"]], "for two of them: three who are one");
  eq([steps(out(two, "c1")), oneWith(out(two, "c1"), "l")], [["j>s 7000", "w>m 3000", "w>s 11000"], ["w", "l"]], "and one of the two split off again");
}
eq(steps(cover(dinner, "s", "j").ledger), ["l>m 3000", "l>s 4000", "w>s 7000"], "whoever it is to lets it go: nobody pays it, and the rest pay what they did");
{
  const got = cover(dinner, "m", "j");
  eq([steps(got.ledger), got.around.map((s) => `${s.from}>${s.to} ${s.amount}`)], [["l>s 7000", "m>s 4000", "w>s 7000"], ["l>s 7000"]], "by somebody who is owed: as one they owe the difference, so they pay that, and don't pay and get paid; one transfer fewer in all");
}
eq([steps(cover(hub, "w", "l").ledger), steps(cover(hub, "m", "w").ledger)], [["j>s 7000", "s>m 3000", "w>s 14000"], ["j>s 7000", "l>s 7000", "m>s 4000"]], "everyone through one person: one transfer to them, of what the two come to");
{
  // (whoever everyone pays is paid for themselves: they pay the one who pays for him)
  const l = { ...buy(dinner, "x", "l", 100000), hub: "s" };
  const got = cover(l, "l", "s").ledger;
  eq([hubOf(got), settlement(got).steps.every((s) => [s.from, s.to].includes("l")), settlement(got).steps.some((s) => [s.from, s.to].includes("s")), collectors(got).some((c) => c.id === "s")], ["l", true, false, false], "whoever everyone pays has somebody pay for them: then it goes through that one");
}

// ---------- 2. while it is there ----------
{
  const more = buy(one.ledger, "d", "s", 5000);
  eq([balances(more).w, balances(more).j, steps(more)], [-16000, 0, ["l>m 2000", "l>s 6000", "w>s 16000"]], "something bought after it: the two are one in that too");
  const back = buy(one.ledger, "e", "j", 50000);
  eq([balances(back).w, headOf(back, "j"), coveredBy(back, coverOf(back, "j")!)], [-14000 + 50000 - 2 * 10000, "w", 17000 - 50000], "and when the one paid for has paid for everybody: what comes to him comes to the other");
  const cycle = applyChange(one.ledger, { do: "expense", expense: { ...coverLine(dinner, { from: "j", to: "w" }, { id: "t1", at: 9 })! } })!;
  eq([headOf(cycle, "w"), headOf(cycle, "j"), steps(cycle)], ["j", "j", ["j>s 14000", "l>m 3000", "l>s 4000"]], "the other way round, from another phone: the later one counts, and 阿杰 pays for the two");
  eq([steps(out(cycle, "t1")), headOf(out(cycle, "t1"), "j")], [steps(one.ledger), "w"], "that one taken out: the first again");
  const other = applyChange(one.ledger, { do: "expense", expense: { ...coverLine(dinner, { from: "l", to: "j" }, { id: "t2", at: 9 })! } })!;
  eq([oneWith(other, "j"), oneWith(other, "w"), balances(other)], [["l", "j"], ["w"], { s: 18000, m: 3000, j: 0, w: -7000, l: -14000 }], "somebody else pays for him now: the later one counts, as if the first had never been");
  const chain = cover(one.ledger, "l", "w").ledger;
  eq([oneWith(chain, "j"), steps(chain), coveredBy(chain, coverOf(chain, "w")!), coveredBy(chain, coverOf(chain, "j")!)], [["l", "j", "w"], ["l>m 3000", "l>s 18000"], 14000, 7000], "whoever pays for the one who pays: for both");
  eq([coverLine(one.ledger, { from: "j", to: "w" }, { id: "n", at: 1 }), coverLine(one.ledger, { from: "w", to: "j" }, { id: "n", at: 1 })], [null, null], "two who are one already: nothing to make of it");
}

// ---------- 3. with money already moving ----------
{
  const paid = pay(dinner, "t1", "w", "s", 7000);
  const after = cover(paid, "w", "j").ledger;
  eq(steps(after), ["l>m 3000", "l>s 4000", "w>s 7000", "w>s 7000 \u2713"], "his own is paid already: the other's is one more of his");
  const done = pay(after, "t2", "w", "s", 7000);
  eq([steps(done), settlement(done).others], [["l>m 3000", "l>s 4000", "w>s 7000 \u2713", "w>s 7000 \u2713"], []], "and ticked off as it is paid");
  const whole = pay(one.ledger, "t3", "w", "s", 14000);
  eq([steps(whole), balances(whole).w, ownParts(whole)], [["l>m 3000", "l>s 4000", "w>s 14000 \u2713"], 0, { s: 4000, m: 3000, j: 0, w: 0, l: -7000 }], "both in one: ticked, and that is behind them both");
  eq([steps(pay(one.ledger, "t4", "j", "s", 14000)), settlement(pay(one.ledger, "t4", "j", "s", 14000)).others], [["l>m 3000", "l>s 4000", "w>s 14000 \u2713"], []], "whichever of the two made it");
  eq(steps(out(whole, "c1")), ["j>w 7000", "l>m 3000", "l>s 4000"], "split up once it is paid: he owes it to whoever paid it for him");
  const between = pay(one.ledger, "t5", "j", "w", 7000);
  eq([steps(between), settlement(between).others.map((t) => t.id), balances(between).w, ownParts(between)], [steps(one.ledger), ["t5"], -14000, { s: 18000, m: 3000, j: 0, w: -14000, l: -7000 }], "what one gives the other is between them: nothing changes for anybody else, and it is no step");
  const some = pay(one.ledger, "t6", "w", "s", 10000);
  eq([balances(some).w, ownParts(some)], [-4000, { s: 8000, m: 3000, j: -4000, w: 0, l: -7000 }], "some of it paid: his own first, so what is left is the other's");
  const square = pay(pay(whole, "t7", "l", "s", 4000), "t8", "l", "m", 3000);
  ok(settlement(square).clear, "all of it paid: 两清");
  const next = buy(square, "c", "s", 10000);
  eq(steps(next).filter((s) => !s.includes("\u2713")), ["l>s 2000", "m>s 2000", "w>s 4000"], "the next dinner: they are still one");
}

// ---------- 4. who can be asked ----------
eq([takersOf(dinner, "j"), takersOf(dinner, "l", "m"), takersOf(dinner, "j", undefined, "m"), takersOf(one.ledger, "l"), takersOf(one.ledger, "w")], [["w", "l", "s", "m"], ["j", "w", "s", "m"], ["m", "w", "l", "s"], ["w", "s", "m"], ["l", "s", "m"]], "who could pay his: whoever pays the same person, whoever pays anybody, then the rest; you before them all; two who are one, once");
eq([owes(dinner, "j"), owes(dinner, "s"), owes(one.ledger, "j"), coverLine(dinner, { from: "w", to: "w" }, { id: "n", at: 1 }), coverLine(dinner, { from: "w", to: "s" }, { id: "n", at: 1 })], [true, false, false, null, null], "nobody for themselves, nor for somebody who owes nothing");

// ---------- 5. how it is said ----------
{
  const l = one.ledger;
  const e = coverOf(l, "j")!;
  const s = step(l, "w");
  eq([oneName(l, "j", undefined, "zh"), oneName(l, "w", "j", "zh"), oneName(l, "j", "w", "en"), oneName(l, "s", "s", "zh"), oneName(cover(l, "w", "l").ledger, "l", undefined, "zh"), oneName(cover(l, "w", "l").ledger, "l", "l", "en")], ["老王和阿杰", "你和老王", "You & 阿杰", "你", "老王和另外 2 人", "You +2"], "by name, as one: you first, or else whoever pays");
  eq([stepLine(l, s, undefined, "zh"), stepLine(l, s, "s", "zh"), stepLine(l, s, "s", "en"), stepLine(l, s, "w", "en"), stepLine(l, step(l, "l"), undefined, "zh")], ["老王和阿杰 给 Steve", "老王和阿杰 给 你", "老王 & 阿杰 pay you", "You & 阿杰 pay Steve", "小林 给 Steve"], "their transfer");
  eq([changedText(l, s, undefined, "zh"), changedText(l, s, "j", "zh"), changedText(l, s, "w", "en")], ["含阿杰的 $70.00", "含你的 $70.00", "incl. $70.00 for 阿杰"], "and whose is in it");
  const by = cover(dinner, "w", "l").ledger;
  eq(settlement(by).steps.filter((x) => x.from === "w").map((x) => changedText(by, x, undefined, "zh")), ["含小林的 $40.00", "都是小林的"], "of two transfers, each says its own");
  const owed = cover(dinner, "m", "j").ledger;
  eq([changedText(owed, step(owed, "m"), undefined, "zh"), changedText(owed, step(owed, "m"), undefined, "en")], ["含阿杰的 $70.00 · 扣掉小美该收的 $30.00", "incl. $70.00 for 阿杰 · less $30.00 owed to 小美"], "more than all of it: and what comes off");
  const three = cover(l, "w", "l").ledger;
  eq(changedText(three, settlement(three).steps.find((x) => x.to === "s")!, undefined, "zh"), "含阿杰、小林的 $110.00", "of several, together");
  eq(settlement(cover(dinner, "s", "j").ledger).steps.map((x) => changedText(l, x, undefined, "zh")), ["", "", ""], "several who pay somebody say nothing of it: each pays what they owe");
  eq([calledOf(e, "zh"), offsetLine(e, l, "w", "zh"), offsetLine(e, l, "w", "en"), offsetLine(e, l, "s", "zh", -1)], ["代付", "你替阿杰付", "Paid by you for 阿杰", "老王替阿杰收"], "its line under 账目");
  eq([rowPart(e, l, "w"), rowPart(e, l, "j"), rowPart(e, l, "s"), rowPart(e, buy(l, "d", "s", 5000), "w")], [{ word: "rowBorrowed", amount: 7000 }, { word: "rowLent", amount: 7000 }, { word: "rowNone", amount: 0 }, { word: "rowBorrowed", amount: 8000 }], "what it leaves each of the two, as things are now");
  ok(planText(l, settlement(l), "zh").includes("老王和阿杰 给 Steve $140.00（含阿杰的 $70.00）") && planText(l, settlement(l), "en").includes("老王 & 阿杰 pay Steve $140.00 (incl. $70.00 for 阿杰)"), "the plan as text");
  const row = pictureOf(l, settlement(l), "zh", 5).rows.find((r) => r.status === "含阿杰的 $70.00")!;
  eq([row.from.name, row.from.mark, row.from.with, row.to.name, row.to.with], ["老王和阿杰", "王", { mark: "杰", tone: 2 }, "Steve", undefined], "and the picture: one coin for the two");
  eq(pictureOf(three, settlement(three), "zh", 5).rows[0].from.with, { mark: "+2" }, "of three, how many more");
  const drawn = graphOf(pictured(settlement(pay(l, "t", "j", "s", 14000)), pay(l, "t", "j", "s", 14000)), everyone, () => 60)!;
  eq(drawn.nodes.map((n) => n.id).sort(), ["l", "m", "s", "w"], "on the page too, whichever of them paid: one face");
  eq(pictured(settlement(pay(l, "t", "j", "w", 500)), pay(l, "t", "j", "w", 500)).steps.length, 3, "and nothing drawn of what one gave the other");
  eq([standing(l, "j", "zh"), whereYouAre(l, "j", "zh")?.by, standing(l, "w", "zh"), standing(pay(l, "t", "w", "s", 14000), "j", "zh")], ["老王替你付 $70.00", "w", "你该给 $140.00", "你两清了"], "for whoever is paid for: who pays, and what of it is theirs");
  const rows = Object.fromEntries(peopleOf(l).map((p) => [p.id, [p.share, p.net]]));
  eq(rows, { s: [7000, 18000], m: [7000, 3000], w: [14000, -14000], l: [7000, -7000] }, "one row for the two under 每个人, with both their shares");
  eq([workedOut(l, "w", true).people.map((p) => [p.id, p.lines.map((x) => x.share)]), workedOut(l, "j", true).by], [[["w", [2000, 5000]], ["j", [2000, 5000]]], 14000], "and one statement: each one's own bills, and what they come to together");
  eq([changedOn(l, s).map((t) => [t.e.id, t.by]), changedFor(l, "w")], [[[e.id, 7000]], []], "it can be taken off the transfer; an amount changed it is not");
  const asked = stillOwing(l, "s", true).find((o) => o.who.id === "w")!;
  eq([reminderText(reminderOf(l, asked, "s", "Steve", 1, "zh"), "zh").split("\n")[1], stillOwing(l, "s", true).map((o) => o.who.id)], ["里面有阿杰的 $70.00，说好由你一起付。", ["w", "l"]], "a reminder goes to whoever pays, and says whose is in it");
  const lessOf = (lang: "zh" | "en") => reminderText(reminderOf(owed, stillOwing(owed, "s", true).find((o) => o.who.id === "m")!, "s", "Steve", 1, lang), lang).split("\n")[1];
  eq([lessOf("zh"), lessOf("en")], ["阿杰该给的 $70.00 说好由你来付，减掉你该收的 $30.00。", "阿杰 owes $70.00, which you are paying, less the $30.00 owed to you."], "theirs is more than all of it: what comes off, and whose");
  const table = csvOf(pay(l, "t9", "j", "w", 7000), "zh").trim().split("\r\n").map((line) => line.split(",").slice(-5).map(Number));
  const sums = table.slice(1, -1).reduce((all, line) => all.map((n, i) => n + line[i]), [0, 0, 0, 0, 0]);
  eq([table.at(-1), sums.map((n) => Math.round(n * 100) / 100)], [[180, 30, 0, -140, -70], [180, 30, 0, -140, -70]], "in the exported file each one's column comes to where they stand");
  const log = historyOf(l, [{ seq: 1, at: 1, sent: { id: "h", at: 1, change: { do: "expense", expense: e } } }, { seq: 2, at: 2, sent: { id: "i", at: 2, change: { do: "out", entry: e.id, at: 2 } } }], [], "w", "zh", 9).map((x) => x.text);
  eq(log, ["拆开了：你替阿杰付 $70.00", "你替阿杰付 $70.00"], "and the record");
  // with an amount changed on it as well
  const both = applyChange(l, { do: "expense", expense: offsetOf(l, { sides: sidesOf(l, s, "s"), other: "s", way: "less", typed: 2000 }, { id: "o", at: 10, note: "" })! })!;
  eq([step(both, "w").amount, changedText(both, step(both, "w"), undefined, "zh")], [12000, "减了 $20.00 · 含阿杰的 $70.00"], "with an amount changed on it too: both");
}

// ---------- 6. 你一共付了多少 ----------
{
  const all = (l: Ledger, id: string) => {
    const x = outlayOf(l, id);
    if (x) eq(x.own + x.others.reduce((n, o) => n + o.amount, 0) + x.brought + x.lent, x.total, `(its parts add up: ${id})`);
    return x && [x.total, x.left, x.own, x.others.map((o) => `${o.id} ${o.amount}`).join(), x.brought, x.lent];
  };
  const l = one.ledger;
  eq([all(l, "l"), all(l, "w"), all(l, "s"), all(l, "j")], [[7000, 7000, 7000, "", 0, 0], [14000, 14000, 7000, "j 7000", 0, 0], [25000, 0, 7000, "", 0, 18000], null], "still to pay: his own; his own and the other's; what he paid at the till, most of it for the rest; and nothing for who is paid for");
  const paid = pay(l, "t", "w", "s", 14000);
  eq([all(paid, "w"), all(paid, "s")], [[14000, 0, 7000, "j 7000", 0, 0], [25000, 0, 7000, "", 0, 18000]], "once it is transferred: the same, and paid; what came back to the other takes nothing off what he paid");
  const own = cover(dinner, "s", "j").ledger;
  eq(all(own, "s"), [25000, 0, 7000, "j 7000", 0, 11000], "somebody who paid at the till pays for one of the others: that is in what he paid already, and no longer lent");
  const mixed = buy(l, "x", "w", 5000);
  eq(all(mixed, "w"), [5000 + 11000, 11000, 8000, "j 8000", 0, 0], "some at the till, the rest to transfer");
  eq(all(buy(l, "y", "j", 1000), "j"), [1000, 0, 1000, "", 0, 0], "who is paid for, but bought something: that");
  const middle = { ...dinner, hub: "m" };
  const through = pay(pay(pay(middle, "p1", "j", "m", 7000), "p2", "w", "m", 7000), "p3", "l", "m", 7000);
  eq(all(pay(through, "p4", "m", "s", 18000), "m"), [10000, 0, 7000, "", 0, 3000], "money that only goes through somebody is none of theirs");
  const brought = applyChange(dinner, { do: "expense", expense: { kind: "expense", id: "z", at: 5, payer: "s", amount: 4200, note: "", split: { how: "equal", among: ["w"] }, rot: 0, category: "other", carried: { from: "old", name: "上一本" } } })!;
  eq([all(brought, "w"), all(brought, "s")], [[7000 + 4200, 7000 + 4200, 7000, "", 4200, 0], [25000, 0, 2800, "", 0, 22200]], "what he owed in the ledger before is said by itself");
  const back = applyChange(dinner, { do: "expense", expense: { kind: "expense", id: "r", at: 5, payer: "s", amount: 5000, note: "", split: { how: "equal", among: everyone }, rot: 0, category: "other", refund: true } })!;
  eq(all(back, "s"), [20000, 0, 6000, "", 0, 14000], "a refund comes off what he paid");
  eq(all(startLedger("N", "空的", "CAD", people), "s"), null, "nothing bought: nothing to say");
}

// ---------- 8. as it travels ----------
{
  const line = coverLine(dinner, { from: "w", to: "j" }, { id: "x", at: 9 })!;
  const sent = { id: "c1", at: 9, change: { do: "expense" as const, expense: line } };
  eq(parseSent(JSON.parse(JSON.stringify(sent))), sent, "the server reads it as it was sent");
  const log: Seen = new Map<string, boolean>();
  eq([accept(dinner, log, sent).took, accept(dinner, log, sent).took], ["new", "seen"], "and takes it once");
  const { offset: _off, ...bare } = line;
  eq([parseSent({ ...sent, change: { do: "expense", expense: { ...line, covers: 1 } } }), applyChange(dinner, { do: "expense", expense: bare }), applyChange(dinner, { do: "expense", expense: { ...line, split: { how: "equal", among: ["w", "l"] } } })], [null, null, null], "one that isn't between two people, or not an offset, is no change");
  const kept = (e: unknown) => asLedger({ ...dinner, entries: [e] })!.entries[0] as Expense;
  eq([kept(line).covers, kept({ ...line, covers: "yes" }).covers, kept(bare).covers], [true, undefined, undefined], "a phone reads it back; anything else in its place is as good as nothing");
}

// ---------- 9. who came as one before ----------
{
  const l = cover(dinner, "w", "j").ledger;
  eq([[...cameAsOne([dinner, l])], [...cameAsOne([applyChange(l, { do: "out", entry: l.entries.at(-1)!.id, at: 3 })!])]], [["老王|阿杰"], []], "by name, off the other ledgers; not one that was taken out");
}

// ---------- 10. two thousand tables, against a second way of working it out ----------
{
  let n = 7;
  const dice = () => (n = (n * 1103515245 + 12345) % 2147483648) / 2147483648;
  const pick = <T>(list: T[]) => list[Math.floor(dice() * list.length)];
  const names = Array.from({ length: 14 }, (_, i) => ({ id: `p${String(i).padStart(2, "0")}`, name: `P${i}` }));
  const key = (x: Step) => `${x.from}>${x.to} ${x.amount}`;
  const count: Record<string, number> = {};
  const wrong: string[] = [];
  const note = (what: string, good: boolean) => {
    count[what] = (count[what] ?? 0) + 1;
    if (!good && wrong.length < 5) wrong.push(what);
  };
  /** each one's own by hand: what they paid, less an even share with the odd cents in turn, and the transfers */
  const byHand = (l: Ledger) => {
    const own = Object.fromEntries(l.members.map((m) => [m.id, 0]));
    for (const e of l.entries) {
      if (e.gone !== undefined || (e.kind === "expense" && e.covers)) continue;
      if (e.kind === "transfer") {
        own[e.from] += e.amount;
        own[e.to] -= e.amount;
        continue;
      }
      own[e.payer] += e.amount;
      const among = l.members.map((m) => m.id).filter((id) => (e.split as { among: string[] }).among.includes(id));
      among.forEach((id) => (own[id] -= Math.floor(e.amount / among.length)));
      for (let i = 0; i < e.amount % among.length; i++) own[among[(e.rot + i) % among.length]] -= 1;
    }
    return own;
  };
  for (let k = 0; k < 2000; k++) {
    const some = names.slice(0, 3 + Math.floor(dice() * (dice() < 0.3 ? 12 : 5)));
    const ids = some.map((p) => p.id);
    let l = startLedger(`T${k}`, "桌", "CAD", some);
    const bought = () => (l = buy(l, `e${l.entries.length}`, pick(ids), 100 + Math.floor(dice() * 40000), ids.filter(() => dice() < 0.9).concat(ids[0]).filter((x, j, all) => all.indexOf(x) === j)));
    for (let i = 0; i < 1 + dice() * 5; i++) bought();
    if (dice() < 0.3) l = { ...l, hub: pick(ids) };
    for (let turn = 0; turn < 6; turn++) {
      const plan = settlement(l);
      const open = plan.steps.filter((s) => !s.paid);
      const what = dice();
      if (what < 0.45) {
        const who = pick(ids.filter((id) => owes(l, id)));
        const from = who && pick(takersOf(l, who));
        if (!who || !from) continue;
        const line = coverLine(l, { from, to: who }, { id: `c${l.entries.length}`, at: 9 })!;
        const got = afterCover(l, line)!;
        note("the two are one", headOf(got.ledger, who) === headOf(got.ledger, from) && oneWith(got.ledger, who).includes(from));
        note("split up, it is as it was", JSON.stringify(settlement(out(got.ledger, line.id))) === JSON.stringify(plan));
        note("who has paid stays ticked", plan.steps.filter((s) => s.paid && headOf(got.ledger, s.from) !== headOf(got.ledger, s.to)).every((s) => settlement(got.ledger).steps.some((x) => x.paid === s.paid)));
        note("others' change only where one of the two is owed and the other owes, or there are fewer for it", !got.around.length || balances(l)[headOf(l, from)] > 0 || settlement(got.ledger).steps.filter((s) => !s.paid).length < open.length);
        l = got.ledger;
      } else if (what < 0.85) {
        if (!open.length) continue;
        const s = pick(open);
        l = pay(l, `t${l.entries.length}`, s.from, s.to, s.amount);
        const now = settlement(l);
        note("a payment ticks its transfer and no other changes", now.steps.some((x) => x.paid === `t${l.entries.length - 1}`) ? JSON.stringify(now.steps.filter((x) => !x.paid).map(key).sort()) === JSON.stringify(open.filter((x) => x !== s).map(key).sort()) : plan.others.length > 0 || l.entries.some((e) => e.kind === "transfer"));
      } else bought();
      const now = settlement(l);
      const at = balances(l);
      const own = byHand(l);
      note("the sums, by hand", ids.every((id) => at[id] === (headOf(l, id) === id ? ids.filter((x) => headOf(l, x) === id).reduce((sum, x) => sum + own[x], 0) : 0)));
      const left = now.steps.filter((s) => !s.paid);
      const nets = { ...at };
      for (const s of left) {
        nets[s.from] += s.amount;
        nets[s.to] -= s.amount;
      }
      note("what is left squares everyone, between those who pay for themselves", Object.values(nets).every((v) => v === 0) && left.every((s) => s.amount > 0 && headOf(l, s.from) === s.from && headOf(l, s.to) === s.to && s.from !== s.to));
      const through = hubOf(l);
      note("in the fewest there can be", left.length === (through === undefined ? settle(ids.map((id) => at[id])).length : ids.filter((id) => id !== through && at[id] !== 0).length));
      if (through === undefined) note("nobody pays and is paid", !left.some((s) => left.some((x) => x.to === s.from)));
      const parts = ownParts(l);
      note("each one's own comes to it", ids.every((id) => headOf(l, id) !== id || oneWith(l, id).reduce((sum, x) => sum + parts[x], 0) === at[id]));
      for (const id of ids) {
        const [first, e] = [headOf(l, id), coverOf(l, id)];
        const mine = left.filter((s) => s.from === first || s.to === first);
        if (!e || first === through || !mine.length || (mine[0].to === first && mine.length > 1)) continue;
        note("and is what its transfers say", mine.reduce((sum, s) => sum + (s.changed ?? []).reduce((m, c) => m + (c.id === e.id ? (s.from === first ? -c.by : c.by) : 0), 0), 0) === parts[id]);
      }
      for (const id of ids) {
        const x = outlayOf(l, id);
        if (!x || headOf(l, id) !== id) continue;
        const paid = l.entries.reduce((sum, e) => sum + (e.kind === "expense" && !e.offset && e.payer === id ? e.amount : 0), 0);
        note("what somebody pays in all is what they paid at the till, or that and what they still do", x.total === Math.max(paid, x.own + x.others.reduce((sum, o) => sum + o.amount, 0)) || x.others.length < oneWith(l, id).length - 1);
      }
      note("nothing spent changes", spent(l) === l.entries.reduce((sum, e) => sum + (e.kind === "expense" && !e.offset ? e.amount : 0), 0));
    }
  }
  eq(wrong, [], Object.entries(count).map(([what, times]) => `${what} (${times})`).join("; "));
}

// ---------- for several at once, from the ledger's own page (Steve, 2027-01-01: 这个上面应该要有一个替别人支付的选项) ----------
{
  const several = (l: Ledger, from: string, whom: string[]) => coverSeveral(l, from, whom, 9, (i) => `several-${i}`);
  const two = several(dinner, "w", ["j", "l"])!;
  eq(two.lines.map((e) => [e.id, e.at, e.payer, e.split.how === "equal" && e.split.among, e.amount, e.covers]), [["several-0", 9, "j", ["w"], 7000, true], ["several-1", 10, "l", ["w"], 7000, true]], "老王 pays for 阿杰 and 小林: a line for each, one after the other");
  eq([steps(two.ledger), two.who, oneWith(two.ledger, "j"), two.own.length, two.around], [["w>m 3000", "w>s 18000"], "w", ["w", "j", "l"], 2, []], "three who are one, and what comes of it");
  eq(steps(two.ledger), steps(cover(cover(dinner, "w", "j").ledger, "w", "l").ledger), "the same as one and then the other");
  eq(steps(two.lines.reduce((l, e) => out(l, e.id), two.ledger)), steps(dinner), "all of them taken back: as it was");
  eq([steps(several(dinner, "s", ["j", "w", "l"])!.ledger), several(dinner, "s", ["j", "w", "l"])!.own.map((x) => [x.from, x.to, x.amount])], [["s>m 3000"], [["s", "m", 3000]]], "Steve's treat: nobody pays him, and he pays 小美 what is hers");
  eq([several(dinner, "w", []), several(dinner, "w", ["m"]), several(dinner, "w", ["j", "s"]), several(dinner, "w", ["j", "j"]), several(dinner, "w", ["w"])], [null, null, null, null, null], "for nobody, for somebody with nothing to pay, for the same one twice, or for themselves: nothing to keep");
  // who is asked about: everybody with something to pay but whoever pays, a seat each
  eq([seatsOf(dinner, dinner.members), payableBy(dinner, everyone, "s"), payableBy(dinner, everyone, "w"), payableBy(dinner, everyone, undefined)], [everyone, ["j", "w", "l"], ["j", "l"], ["j", "w", "l"]], "those who still have something to pay, but whoever pays");
  eq(payableBy(dinner, everyone, "s", (id) => id === "l"), ["l", "j", "w"], "whoever came along last time comes first");
  eq([seatsOf(two.ledger, two.ledger.members), payableBy(two.ledger, seatsOf(two.ledger, two.ledger.members), "s")], [["s", "m", "w"], ["w"]], "those who are one have one seat, and are paid for together");
  const chain = coverSeveral(two.ledger, "s", ["w"], 20, () => "then")!;
  eq([steps(chain.ledger), oneWith(chain.ledger, "l"), chain.lines[0].amount], [["s>m 3000"], ["s", "j", "w", "l"], 21000], "somebody who pays for two others, paid for: all of theirs");
  const gone: Ledger = { ...dinner, members: dinner.members.map((m) => (m.id === "j" ? { ...m, away: 1 } : m)) };
  eq([seatsOf(gone, gone.members), seatsOf(pay(gone, "t", "j", "s", 7000), gone.members), seatsOf(pay(gone, "t", "j", "s", 7000), gone.members, "j")], [everyone, ["s", "m", "w", "l"], everyone], "somebody who isn't counted any more has a seat until they have paid (or it is their own phone)");
  // whatever the ledger: whoever pays stands at their own and theirs, nobody else's sum changes, and nothing is spent
  let bad = "";
  let tried = 0;
  const r = rng(101);
  for (let seed = 1; seed <= 300 && !bad; seed++) {
    const l = randomLedger(seed);
    const seats = seatsOf(l, l.members);
    const payer = seats[Math.floor(r() * seats.length)];
    const whom = payableBy(l, seats, payer).filter(() => r() < 0.6);
    const then = coverSeveral(l, payer, whom, 5);
    if (!whom.length) {
      if (then) bad = `seed ${seed}: for nobody, and something all the same`;
      continue;
    }
    if (!then) continue;
    const [was, is] = [balances(l), balances(then.ledger)];
    if (is[payer] !== was[payer] + whom.reduce((sum, id) => sum + was[id], 0)) bad = `seed ${seed}: whoever pays stands at ${is[payer]}`;
    else if (seats.some((id) => id !== payer && is[id] !== (whom.includes(id) ? 0 : was[id]))) bad = `seed ${seed}: somebody else's sum changed`;
    else if (spent(then.ledger) !== spent(l) || then.lines.length !== whom.length) bad = `seed ${seed}: something was spent, or a line is missing`;
    else if (then.own.some((s) => s.from !== payer && s.to !== payer) || settlement(then.ledger).steps.some((s) => !s.paid && (whom.includes(s.from) || whom.includes(s.to)))) bad = `seed ${seed}: one who is paid for has a transfer of their own`;
    tried++;
  }
  ok(!bad && tried > 150, `${tried} made-up ledgers, somebody paying for some of the others: their sums are one, nobody else's change, and nothing is spent${bad ? ` (${bad})` : ""}`);
}

console.log(failed ? `\n${failed} FAILED` : "\nall passed");
process.exit(failed ? 1 : 0);
