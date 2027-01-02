/**
 * 上一本没转的带过来 (src/split/carry.ts): what is still to be paid in one ledger, settled in another. The sums, and the
 * changes as the server takes them. Run with `npx tsx tests/split-carry.test.ts`.
 */
import { carryChanges, carryOf, comesTo, duesOf, fromBefore, hubAfter, isNew, leftIn, lookOver, movesOf, movesThere, paidThere, partPaid, passing, ticksOf, type Told } from "../src/split/carry";
import { accept, applyChange, parseSent, type Change, type Sent } from "../src/split/changes";
import { balances, isAmount, settle, settlement, spent, transfersOf, type Expense, type Ledger, type Transfer } from "../src/split/core";
import { csvOf } from "../src/split/csv";
import { historyOf } from "../src/split/history";
import { calledOf, carriedLine, personLine, planText } from "../src/split/lines";
import { addExpense, addTransfer, startLedger, takeOut } from "../src/split/ops";
import { peopleOf } from "../src/split/people";
import { asLedger } from "../src/split/shape";
import { suggestNames } from "../src/split/smart";
import { summaryOf } from "../src/split/summary";
import { holds } from "../src/split/sync";
import { workedOut } from "../src/split/worked";
import { randomLedger, rng } from "./split/ledgers";

let failed = 0;
function ok(cond: unknown, msg: string) {
  if (cond) console.log("ok  ", msg);
  else {
    failed++;
    console.log("FAIL", msg);
  }
}
const canon = (x: unknown): string => JSON.stringify(x, (_, v) => (v && typeof v === "object" && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1))) : v));
const eq = (got: unknown, want: unknown, msg: string) => ok(canon(got) === canon(want), canon(got) === canon(want) ? msg : `${msg}\n     got  ${canon(got)}\n     want ${canon(want)}`);

/** What the record says of a payment. */
const transferSaid = (l: Ledger, id: string) => {
  const log = l.entries.map((e, i) => ({ seq: i + 1, at: i, sent: { id: `h${i}`, at: i, change: (e.kind === "expense" ? { do: "expense", expense: e } : { do: "transfer", transfer: e }) as Change } }));
  return historyOf(l, log, [], undefined, "zh", 1000).filter((x) => x.key === `s${l.entries.findIndex((e) => e.id === id) + 1}`).map((x) => x.text.replace(/^标了已转：/, ""));
};
const people = (names: [string, string][]) => names.map(([id, name]) => ({ id, name }));
/** Through the wire and into the ledger, as the server takes it. */
function take(l: Ledger, changes: Change[]): Ledger {
  const seen = new Map<string, boolean>();
  return changes.reduce((now, change, i) => {
    const sent = parseSent(JSON.parse(JSON.stringify({ id: `sent-${i}-${Math.random().toString(36).slice(2)}`, at: 5, change })) as unknown);
    if (!sent) throw new Error(`not a change: ${JSON.stringify(change)}`);
    const got = accept(now, seen, sent as Sent);
    if (got.took !== "new") throw new Error(`took nothing: ${JSON.stringify(change)}`);
    return got.ledger;
  }, l);
}

// ---------- 1. two dinners with the same people ----------
let first = startLedger("dinner-01", "生日聚餐", "CAD", people([["s", "Steve"], ["a", "Ann"], ["b", "Ben"], ["c", "Cam"], ["d", "Dee"]]));
first = addExpense(first, { id: "e1", at: 100, payer: "a", amount: 12_050, note: "蛋糕", split: { how: "exact", amounts: { s: 2_050, b: 1_800, c: 6_400, d: 1_800 } } });
const second = startLedger("dinner-02", "圣诞大餐", "CAD", people([["p0", "steve "], ["p1", "Ann"], ["p2", "Ben"], ["p3", "Cam"], ["p4", "Dee"]]));
{
  const c = carryOf(first, second, {})!;
  eq([c.amount, c.nets, c.steps.length, c.stay], [12_050, { p0: -2_050, p1: 12_050, p2: -1_800, p3: -6_400, p4: -1_800 }, 4, []], "all four transfers go, by name (steve is Steve): Ann is owed $120.50, the other four owe their part");
  const made = carryChanges(c, second, { at: 200, note: "《生日聚餐》没转的" })!;
  const into = take(second, [made.expense]);
  const old = take(first, made.ticks);
  eq([balances(into), settlement(into).steps.length], [{ p0: -2_050, p1: 12_050, p2: -1_800, p3: -6_400, p4: -1_800 }, 4], "in the new ledger everyone stands where they stood");
  eq([settlement(old).clear, Object.values(balances(old)).every((n) => n === 0), ticksOf(old, made.expense.expense.id).length], [true, true, 4], "and the old one is clear: its four transfers are ticked as taken there");
  eq((old.entries.at(-1) as Transfer).moved, { to: "dinner-02", name: "圣诞大餐", as: made.expense.expense.id }, "each says where it went, and into which entry");
  const e = into.entries[0] as Expense;
  eq([e.payer, e.payers, e.split, e.carried?.from, e.carried?.name], ["p1", undefined, { how: "exact", amounts: { p0: 2_050, p2: 1_800, p3: 6_400, p4: 1_800 } }, "dinner-01", "生日聚餐"], "one entry: whoever was owed paid it, whoever owed bears it");
  eq(e.carried?.moves, made.ticks.map((t) => ({ tick: t.transfer.id, from: c.who.get(t.transfer.from), to: c.who.get(t.transfer.to), amount: t.transfer.amount })), "and it keeps the four transfers it stands for, each with its tick in the old one");
  // nothing was spent here
  eq([spent(into), summaryOf(into).count, summaryOf(into).paidMost, suggestNames(into, Date.UTC(2026, 11, 24, 12), "zh").some((n) => n.name.includes("生日"))], [0, 0, null, false], "nothing was spent here: not in the total, the count, who paid the most, nor among the names to pick again");
  eq(peopleOf(into).map((p) => [p.paid, p.share, p.carried, p.net]), [[0, 0, -2_050, -2_050], [0, 0, 12_050, 12_050], [0, 0, -1_800, -1_800], [0, 0, -6_400, -6_400], [0, 0, -1_800, -1_800]], "每个人: what came with it is said by itself");
  eq([personLine(peopleOf(into)[1], "CAD", "zh"), personLine(peopleOf(into)[0], "CAD", "en")], ["付了 $0.00 · 摊 $0.00 · 上一本该收 $120.50", "Paid $0.00 · Share $0.00 · Owing from before $20.50"], "…in words");
  eq(workedOut(into, "p1", true).people.map((p) => p.lines.map((x) => [x.e.id === e.id, x.by])), [[[true, -12_050]]], "and on a statement it is a line of its own: what they were owed from before");
  eq([calledOf(e, "zh"), calledOf(e, "en"), carriedLine(e, into, "p0", "zh"), carriedLine(e, into, undefined, "en")], ["《生日聚餐》没转的", "Unpaid from 生日聚餐", "Ann该收 · 4 人该给", "Owed to Ann · owed by 4"], "its row says what it is");
  ok(csvOf(into, "zh").includes("上一本没转的") && csvOf(old, "zh").includes("导入下一本"), "the file says so too, in both");
  ok(planText(old, settlement(old), "zh").includes("（已导入下一本）") && !planText(old, settlement(old), "zh").includes("（已转）"), "the old plan as text: taken on, not paid");
  // with the second dinner in it, one round of transfers for both
  const both = addExpense(into, { id: "e2", at: 300, payer: "p0", amount: 25_000, note: "大餐", split: { how: "equal", among: ["p0", "p1", "p2", "p3", "p4"] } });
  eq([spent(both), settlement(both).steps.length, balances(both)], [25_000, 4, { p0: 17_950, p1: 7_050, p2: -6_800, p3: -11_400, p4: -6_800 }], "the two together: four transfers instead of eight");
  // carried again, there is nothing; and carried by two phones at once, it counts once
  ok(carryOf(old, into, {}) === null, "nothing is left to bring a second time");
  const twin = carryChanges(carryOf(first, second, {})!, second, { at: 999, note: "x" })!;
  ok(twin.expense.expense.id === made.expense.expense.id && twin.ticks.every((t, i) => t.transfer.id === made.ticks[i].transfer.id) && applyChange(into, twin.expense) === null, "two phones at once make the same entry and the same ticks: they count once");
  // sent back: as it was, and it can go again
  const back = ticksOf(old, made.expense.expense.id).reduce((l, t) => takeOut(l, t.id, 400), old);
  const gone = takeOut(into, made.expense.expense.id, 400);
  eq([balances(back), balances(gone)], [balances(first), balances(second)], "sent back: both ledgers are as they were");
  const again = carryChanges(carryOf(back, gone, {})!, gone, { at: 500, note: "x" })!;
  ok(again.expense.expense.id !== made.expense.expense.id && !!applyChange(gone, again.expense), "and it can be brought over again, as an entry of its own");
  // the record
  const log = (l: Ledger, changes: Change[], lang: "zh" | "en") => historyOf(l, changes.map((change, i) => ({ seq: i + 1, at: 10 + i, sent: { id: `h${i}`, at: 10 + i, change, by: undefined } })), [], undefined, lang, 1000).map((x) => [x.text, !!x.action]);
  eq(log(gone, [made.expense, { do: "out", entry: made.expense.expense.id, at: 400 }], "zh"), [["撤销导入《生日聚餐》没转的 $120.50", false], ["导入《生日聚餐》没转的 $120.50", false]], "改动记录 in the new ledger; and it isn't offered back from this end alone");
  eq(log(back, [made.ticks[0], { do: "out", entry: made.ticks[0].transfer.id, at: 400 }], "zh").map(([t]) => t), ["从《圣诞大餐》撤销导入：Steve 给 Ann $20.50", "导入《圣诞大餐》了：Steve 给 Ann $20.50"], "…and in the old one");
}

// ---------- 2. who is who, what stays, what can't ----------
{
  const others = startLedger("dinner-03", "火锅", "CAD", people([["x", "我"], ["y", "Ann"], ["z", "Cam"], ["w", "Zoe"]]));
  const c = carryOf(first, others, { old: "s", into: "x" })!;
  eq([[...c.who], c.nets, c.steps.length, c.stay.map((s) => s.from)], [[["s", "x"], ["a", "y"], ["c", "z"]], { x: -2_050, y: 8_450, z: -6_400 }, 2, ["b", "d"]], "you are you whatever you are called; those not in the new ledger keep theirs in the old");
  const made = carryChanges(c, others, { at: 1, note: "" })!;
  const old = take(first, made.ticks);
  eq([settlement(old).clear, balances(old)], [false, { s: 0, a: 3_600, b: -1_800, c: 0, d: -1_800 }], "…and the old ledger has just theirs left");
  ok(carryOf(first, startLedger("n1", "n", "CAD", people([["1", "Nobody"], ["2", "Ann"]])), {}) === null, "only one of them in the new one: nothing to bring");
  // two called the same but for a capital: one of them is the one in the new ledger, and nobody owes themselves
  const alike = addExpense(startLedger("n2", "n", "CAD", [{ id: "1", name: "Ann" }, { id: "2", name: "ANN" }, { id: "3", name: "Ben" }]), { id: "e", at: 1, payer: "1", amount: 3_000, note: "", split: { how: "equal", among: ["1", "2", "3"] } });
  const one = carryOf(alike, second, {})!;
  eq([[...one.who], one.nets, one.steps.length + one.stay.length], [[["1", "p1"], ["3", "p2"]], { p1: 1_000, p2: -1_000 }, 2], "two of them can't both be one person in the new ledger");
  ok(carryOf({ ...first, locked: 1 }, second, {}) === null && carryOf(first, { ...second, locked: 1 }, {}) === null && carryOf(first, first, {}) === null, "not from or to a locked ledger, nor to itself");
  const settled = settlement(first).steps.reduce((l, s, i) => addTransfer(l, { id: `t${i}`, at: 9, from: s.from, to: s.to, amount: s.amount }), first);
  ok(carryOf(settled, second, {}) === null, "one that is square has nothing to bring");
  // everyone through one person, two of them owed: the same nets, whichever way it was to be settled
  let two = addExpense(first, { id: "e2", at: 101, payer: "s", amount: 9_000, note: "酒", split: { how: "equal", among: ["b", "c", "d"] } });
  two = { ...two, hub: "s" };
  const t = carryOf(two, second, {})!;
  const m = carryChanges(t, second, { at: 1, note: "" })!;
  eq([m.expense.expense.payers, m.expense.expense.payer, m.expense.expense.amount, balances(take(second, [m.expense])), settlement(take(two, m.ticks)).clear], [{ p0: 6_950, p1: 12_050 }, "p1", 19_000, { p0: 6_950, p1: 12_050, p2: -4_800, p3: -9_400, p4: -4_800 }, true], "two who are owed, all of it going through one of them: each has what is theirs, and the old one is clear");
  // from the phone's other ledgers: the one last used first; by itself only what was there before
  const older = { ...startLedger("dinner-00", "九月火锅", "CAD", first.members), entries: [{ ...first.entries[0], id: "e0", at: 50 }] } as Ledger;
  const newer = { ...startLedger("dinner-09", "跨年", "CAD", first.members), entries: [{ ...first.entries[0], id: "e9", at: 900 }] } as Ledger;
  const here = addExpense(second, { id: "e2", at: 300, payer: "p0", amount: 100, note: "水", split: { how: "equal", among: ["p1"] } });
  const all = [older, first, newer].map((ledger) => ({ ledger }));
  const before = (into: Ledger) => fromBefore(into, leftIn(into, all, undefined)).map((x) => x.from.name);
  eq([leftIn(here, all, undefined).map((x) => x.from.name), before(here), before(second).length], [["跨年", "生日聚餐", "九月火锅"], ["生日聚餐", "九月火锅"], 3], "asked about by itself: only what was there before this one, the latest first");
}

// ---------- 3. another money ----------
{
  const yen = { ...first, currency: "JPY", entries: [{ ...(first.entries[0] as Expense), amount: 10_000, split: { how: "exact" as const, amounts: { s: 3_333, b: 3_333, c: 3_334 } } }] } as Ledger;
  const c = carryOf(yen, second, {})!;
  const m = carryChanges(c, second, { at: 1, note: "", across: (n) => Math.round(n * 0.91) })!;
  const sum = Object.values((m.expense.expense.split as { amounts: Record<string, number> }).amounts).reduce((a, b) => a + b, 0);
  eq([m.expense.expense.amount, sum, balances(take(second, [m.expense])).p1], [9_100, 9_100, 9_100], "across a rate: the sum of what they owe is just what is owed, the odd cent on whoever owes the most");
  ok(m.ticks.every((t) => c.steps.some((s) => s.amount === t.transfer.amount)), "and the old ledger's ticks are in its own money");
}

// ---------- 4. what arrives out of shape ----------
{
  const c = carryChanges(carryOf(first, second, {})!, second, { at: 1, note: "n" })!;
  const read = (change: object) => !!parseSent({ id: "s1", at: 1, change });
  const odd = (carried: unknown) => read({ do: "expense", expense: { ...c.expense.expense, carried } });
  eq([odd(c.expense.expense.carried), odd({ from: "bad id!", name: "x" }), odd(5), odd({ from: "dinner-01" }), odd({ from: "dinner-01", name: "x".repeat(500) })], [true, false, false, false, false], "where it came from, out of shape: not a change (it would count as spent here)");
  const tick = (moved: unknown) => read({ do: "transfer", transfer: { ...c.ticks[0].transfer, moved } });
  eq([tick(c.ticks[0].transfer.moved), tick("x"), tick({ to: "dinner-02", name: "x" }), tick(null)], [true, false, false, false], "where it went, out of shape: nor that (it would count as paid)");
  const own = { ...c.expense.expense, id: "own", payer: "a", split: { how: "equal" as const, among: ["b"] } };
  ok(applyChange(first, { do: "expense", expense: own }) === null && !!applyChange(first, { do: "expense", expense: { ...own, carried: { from: "dinner-07", name: "x" } } }) && applyChange(second, { do: "transfer", transfer: { id: "own", at: 1, from: "p0", to: "p1", amount: 5, moved: { to: "dinner-02", name: "x", as: "y" } } }) === null, "a ledger brings nothing over from itself, and sends nothing to itself");
  const kept = asLedger({ ...first, entries: [{ ...first.entries[0], carried: { from: 1 } }, { kind: "transfer", id: "t", at: 1, from: "s", to: "a", amount: 1, moved: "x" }] })!;
  eq([(kept.entries[0] as Expense).carried, (kept.entries[1] as Transfer).moved, kept.entries.length], [undefined, undefined, 2], "read off a damaged phone: the entries stay, without it");
}

// ---------- 5. one of them paid by itself (Steve, 2026-12-25: 我导入了上一份账单，这个人临时给我转了上一份的钱) ----------
{
  const made = carryChanges(carryOf(first, second, {})!, second, { at: 200, note: "x" })!;
  const old = take(first, made.ticks);
  const into = take(second, [made.expense, { do: "expense", expense: { kind: "expense", id: "e2", at: 300, payer: "p0", amount: 25_000, note: "大餐", split: { how: "equal", among: ["p0", "p1", "p2", "p3", "p4"] }, rot: 0 } }]);
  const e = into.entries[0] as Expense;
  const steps = (l: Ledger) => settlement(l).steps.map((s) => `${s.from}>${s.to} ${s.amount}${s.paid ? " \u2713" : ""}`);
  eq(movesOf(into, e).map((m) => [m.from, m.to, m.amount, !!m.paid, m.squared]), [["p0", "p1", 2_050, false, false], ["p2", "p1", 1_800, false, false], ["p3", "p1", 6_400, false, false], ["p4", "p1", 1_800, false, false]], "opened: the transfers it stands for, none paid");
  const cam = movesOf(into, e)[2];
  const one = partPaid(into, e, cam, 400);
  const now = take(into, [one]);
  eq([one.transfer.part, (now.entries.at(-1) as Transfer).part, movesOf(now, e).map((m) => !!m.paid)], [e.id, e.id, [false, false, true, false]], "Cam pays Ann his $64.00 of the last one, by itself: that one is paid");
  eq([balances(now).p3, balances(now).p1, balances(into).p3 - balances(now).p3], [-5_000, 650, -6_400], "he has that much less to pay, and she that much less to come");
  eq([steps(into), steps(now), settlement(now).others.map((t) => t.id)], [["p2>p1 6800", "p3>p0 11400", "p4>p0 6550", "p4>p1 250"], ["p2>p0 6800", "p3>p0 4350", "p3>p1 650", "p4>p0 6800"], [one.transfer.id]], "结清 is worked out without it, nobody passing money on for it, and it stands beside the plan as paid");
  const ben = take(into, [partPaid(into, e, movesOf(into, e)[1], 400)]);
  eq(steps(ben), ["p2>p1 5000", "p3>p0 11400", "p4>p0 6550", "p4>p1 250"], "between two who have a transfer between them, it comes off that one, and no other changes");
  ok(applyChange(now, partPaid(into, e, cam, 401)) === null && partPaid(now, e, cam, 402).transfer.id !== one.transfer.id, "marked on two phones at once it counts once; again after that, it would be another");
  eq([transferSaid(now, one.transfer.id), spent(now)], [["Cam 给 Ann $64.00（《生日聚餐》那份）"], 25_000], "the record says whose it was for, and nothing more was spent");
  ok(csvOf(now, "zh").includes("Cam 给 Ann · 《生日聚餐》没转的"), "the file too");
  eq(balances(takeOut(now, one.transfer.id, 500)), balances(into), "taken back, it is as it was");
  eq([balances(takeOut(now, e.id, 500)).p3, transfersOf(takeOut(now, e.id, 500)).length], [-5_000, 0], "the entry gone, what paid a part of it counts for nothing here");
  // undone with that paid: paid there, the rest unpaid there again
  const there = paidThere(old, now, e.id, {})!;
  eq(there.map((x) => [x.tick.id, x.by.id]), [[made.ticks[2].transfer.id, one.transfer.id]], "undone: which of the old ledger's it is");
  const back = there.reduce((l, x) => addTransfer(l, { id: "real", at: x.by.at, from: x.tick.from, to: x.tick.to, amount: x.tick.amount }), ticksOf(old, e.id).reduce((l, t) => takeOut(l, t.id, 500), old));
  eq(steps(back), ["s>a 2050", "b>a 1800", "c>a 6400 \u2713", "d>a 1800"], "there his is paid, and the others' are to be paid again");
  // squared up with everything else: nothing more to mark
  const all = settlement(now).steps.filter((s) => s.from === "p2").reduce((l, s, i) => addTransfer(l, { id: `z${i}`, at: 600, from: s.from, to: s.to, amount: s.amount }), now);
  eq(movesOf(all, e).map((m) => [m.from, !!m.paid, m.squared]), [["p0", false, false], ["p2", false, true], ["p3", true, false], ["p4", false, false]], "Ben has paid all he owes here: his part of the last one went with it");
  eq(settlement(all).steps.filter((s) => s.paid).length, 1, "and his transfer is ticked beside what Cam paid");
  // one from before the transfers were kept: the fewest that come to it
  const bare = { ...now, entries: now.entries.map((x) => (x.id === e.id ? { ...x, carried: { from: "dinner-01", name: "生日聚餐" } } : x)) } as Ledger;
  const e0 = bare.entries[0] as Expense;
  eq([movesOf(bare, e0).map((m) => [m.from, m.to, m.amount, !!m.paid]), paidThere(old, bare, e.id, {})?.length], [[["p0", "p1", 2_050, false], ["p2", "p1", 1_800, false], ["p3", "p1", 6_400, true], ["p4", "p1", 1_800, false]], 1], "an entry from before it kept them: the same, worked out; undone, its people are told by name");
  ok(paidThere(old, { ...bare, members: bare.members.map((m) => (m.id === "p3" ? { ...m, name: "Someone else" } : m)) }, e.id, {}) === null, "and where they can't be, it says so");
  // out of shape
  const read = (transfer: object) => !!parseSent({ id: "s1", at: 1, change: { do: "transfer", transfer: { ...one.transfer, ...transfer } } });
  eq([read({}), read({ part: 5 }), read({ part: "bad id!" }), read({ part: null })], [true, false, false, false], "what it is a part of, out of shape: not a change");
  eq([applyChange(second, one), applyChange(takeOut(into, e.id, 1), one), applyChange(into, { do: "transfer", transfer: { ...one.transfer, part: "e2" } })], [null, null, null], "nor of something that isn't here, was taken out, or wasn't brought from another ledger");
  const moves = e.carried!.moves!;
  const with_ = (m: unknown) => ({ ...made.expense.expense, id: "other", carried: { from: "dinner-01", name: "x", moves: m } }) as Expense;
  eq([applyChange(second, { do: "expense", expense: with_(moves) }) !== null, applyChange(second, { do: "expense", expense: with_(moves.slice(1)) }), applyChange(second, { do: "expense", expense: with_([...moves, moves[0]]) }), parseSent({ id: "s", at: 1, change: { do: "expense", expense: with_("x") } }), parseSent({ id: "s", at: 1, change: { do: "expense", expense: with_([]) } })], [true, null, null, null, null], "the transfers it says it stands for have to come to it");
  const kept = asLedger({ ...now, entries: [{ ...e, carried: { ...e.carried, moves: [{ tick: 1 }] } }, { ...one.transfer, kind: "transfer", part: 5 }] })!;
  eq([(kept.entries[0] as Expense).carried, (kept.entries[1] as Transfer).part, kept.entries.length], [{ from: "dinner-01", name: "生日聚餐" }, undefined, 2], "read off a damaged phone: the entries stay, without it");
}

// ---------- 5b. an entry from before it kept its transfers is told them (Steve, 2026-12-26: 新的账单的算法和旧账单的算法没有保持一致) ----------
{
  // everyone pays Steve, who pays Ann on: worked out from what each is owed, Cam would pay Ann straight
  const lunch = { ...startLedger("lunch-01", "生日", "CAD", people([["s", "Steve"], ["a", "Ann"], ["c", "Cam"]])), hub: "s" } as Ledger;
  const old = addExpense(lunch, { id: "e1", at: 100, payer: "a", amount: 9_000, note: "饭", split: { how: "exact", amounts: { s: 4_000, c: 5_000 } } });
  const next = startLedger("lunch-02", "圣诞", "CAD", people([["p0", "Steve"], ["p1", "Ann"], ["p2", "Cam"]]));
  const made = carryChanges(carryOf(old, next, {})!, next, { at: 200, note: "x" })!;
  const moves = made.expense.expense.carried!.moves!;
  const bare = { ...made.expense, expense: { ...made.expense.expense, carried: { from: "lunch-01", name: "生日" } } };
  const into = take(next, [bare]);
  const said = (l: Ledger) => movesOf(l, l.entries[0] as Expense).map((m) => `${m.from}>${m.to} ${m.amount}${m.paid ? " \u2713" : ""}`);
  const tell: Change = { do: "moves", entry: bare.expense.id, moves };
  eq([settlement(old).steps.map((s) => `${s.from}>${s.to} ${s.amount}`), said(into), said(take(into, [tell]))], [["s>a 9000", "c>s 5000"], ["p0>p1 4000", "p2>p1 5000"], ["p0>p1 9000", "p2>p0 5000"]], "told what it stands for, it says who pays whom as the old ledger does: Cam to Steve, Steve to Ann");
  const now = take(into, [tell]);
  eq([balances(now), settlement(now).steps, now.entries.length], [balances(into), settlement(into).steps, 1], "and nobody owes anything else for it");
  eq([applyChange(now, tell), applyChange(into, { ...tell, moves: moves.slice(1) }), applyChange(into, { ...tell, entry: "nothing" }), applyChange(takeOut(into, bare.expense.id, 300), tell)], [null, null, null, null], "once; never what doesn't come to it; nor one that isn't here, or was taken out");
  const straight = partPaid(into, into.entries[0] as Expense, movesOf(into, into.entries[0] as Expense)[1], 300);
  eq([applyChange(take(into, [straight]), tell), said(take(take(into, [tell]), [partPaid(now, now.entries[0] as Expense, movesOf(now, now.entries[0] as Expense)[1], 300)]))], [null, ["p0>p1 9000", "p2>p0 5000 \u2713"]], "nor over a payment made meanwhile that isn't one of them; told first, Cam's is ticked as paid to Steve");
  const read = (change: object) => !!parseSent({ id: "s1", at: 1, change });
  eq([read(tell), read({ ...tell, moves: [] }), read({ ...tell, moves: "x" }), read({ do: "moves", moves }), read({ ...tell, entry: "bad id!" }), read({ ...tell, moves: [{ ...moves[0], tick: 5 }] })], [true, false, false, false, false, false], "out of shape: not a change");
  const log = [bare, tell].map((change, i) => ({ seq: i + 1, at: 10 + i, sent: { id: `h${i}`, at: 10 + i, change: change as Change, by: undefined } }));
  eq(historyOf(now, log, [], undefined, "zh", 1000).map((x) => x.text), ["导入《生日》没转的 $90.00"], "the record says nothing of it: nobody did anything");
  ok(holds(now, tell) && holds(into, tell), "one that doesn't stick is nothing to tell anybody of");

  // a phone that has both works it out from the old ledger's own ticks
  const there = take(old, made.ticks);
  const entry = into.entries[0] as Expense;
  const called = (l: Ledger, names: Record<string, string>): Ledger => ({ ...l, members: l.members.map((m) => ({ ...m, name: names[m.id] ?? m.name })) });
  eq(movesThere(there, into, entry, {}), moves, "a phone with both ledgers reads them off the old one: the transfers it was imported with");
  eq([movesThere(there, called(into, { p2: "Camille" }), entry, {}), movesThere(there, called(into, { p0: "我" }), entry, { old: "s", into: "p0" })], [moves, moves], "somebody called something else since is known by what they left with, this phone's owner by who they are");
  const even = addExpense({ ...lunch, id: "lunch-03" } as Ledger, { id: "e1", at: 100, payer: "a", amount: 9_000, note: "饭", split: { how: "exact", amounts: { s: 4_500, c: 4_500 } } });
  const evened = carryChanges(carryOf(even, next, {})!, next, { at: 200, note: "x" })!;
  const alikes = take(next, [{ ...evened.expense, expense: { ...evened.expense.expense, carried: { from: "lunch-03", name: "生日" } } }]);
  const both = (names: Record<string, string>) => movesThere(take(even, evened.ticks), called(alikes, names), alikes.entries[0] as Expense, {});
  eq([both({ p2: "Camille" })?.length, both({ p0: "Stefan", p2: "Camille" })], [2, null], "two of them who left with just as much: which is which can't be said, so nothing is");
  eq([movesThere(old, into, entry, {}), movesThere(take(there, [{ do: "out", entry: made.ticks[0].transfer.id, at: 400 }]), into, entry, {}), movesThere(there, now, now.entries[0] as Expense, {}), movesThere(there, { ...into, currency: "USD" }, entry, {}), movesThere(there, take(into, [straight]), entry, {})], [null, null, null, null, null], "not without its ticks, nor with one of them taken back there; not told twice; not in other money; not over a payment that isn't one of them");
  const slow = carryChanges(carryOf({ ...old, late: { days: 3, rate: 5, since: 100 } }, next, {}, 100 + 40 * 86_400_000)!, next, { at: 200, note: "x" })!;
  const late = take(next, [{ ...slow.expense, expense: { ...slow.expense.expense, carried: { from: "lunch-01", name: "生日" } } }]);
  ok(slow.ticks.every((t) => t.transfer.late) && canon(movesThere(take(old, slow.ticks), late, late.entries[0] as Expense, {})) === canon(slow.expense.expense.carried!.moves), "with the interest they had grown by");

  // money that goes through somebody is in two of the lines, and once in what they come to
  eq([comesTo(moves), passing(moves), passing(movesOf(into, entry)), passing([moves[0]])], [9_000, { who: ["p0"], amount: 5_000 }, { who: [], amount: 0 }, { who: [], amount: 0 }], "$140 in two lines comes to $90: $50 of it only goes through Steve");
}

// ---------- 5c. everyone pays one person in the old ledger: in the new one too, where that makes sense ----------
{
  const lunch = { ...startLedger("lunch-01", "生日", "CAD", people([["s", "Steve"], ["a", "Ann"], ["c", "Cam"]])), hub: "s" } as Ledger;
  const old = addExpense(lunch, { id: "e1", at: 100, payer: "a", amount: 9_000, note: "饭", split: { how: "exact", amounts: { s: 4_000, c: 5_000 } } });
  const next = startLedger("lunch-02", "圣诞", "CAD", people([["p0", "Steve"], ["p1", "Ann"], ["p2", "Cam"]]));
  const dinner = (l: Ledger, payer: string, amount = 30_000) => addExpense(l, { id: "d1", at: 150, payer, amount, note: "大餐", split: { how: "equal", among: l.members.map((m) => m.id) } });
  const after = (into: Ledger, from = old) => hubAfter(carryOf(from, into, {})!, into);
  eq([after(dinner(next, "p0")), after(next), after(dinner(next, "p1"))], ["p0", null, null], "Steve is owed here too: everyone goes on paying him. Not where he'd only pass the money on");
  eq([after(dinner(next, "p0"), { ...old, hub: undefined }), after({ ...dinner(next, "p0"), hub: "p1" }), after(addTransfer(dinner(next, "p0"), { id: "t1", at: 160, from: "p2", to: "p0", amount: 100 }))], [null, null, null], "nor where they didn't there, somebody here is picked already, or somebody has paid already");
  const two = startLedger("lunch-04", "两个人", "CAD", people([["p0", "Steve"], ["p1", "Ann"]]));
  eq(after(addExpense(two, { id: "d1", at: 150, payer: "p0", amount: 50_000, note: "", split: { how: "equal", among: ["p1"] } })), null, "nor between two, where there is one way only");
  const c = carryOf(old, dinner(next, "p0"), {})!;
  const made = carryChanges(c, dinner(next, "p0"), { at: 200, note: "x" })!;
  const into = take(dinner(next, "p0"), [made.expense, { do: "hub", member: "p0" }]);
  eq(settlement(into).steps.map((s) => `${s.from}>${s.to} ${s.amount}`), ["p1>p0 1000", "p2>p0 15000"], "and the plan there is all to him");
}

// ---------- 6. people under other names ----------
{
  const told = (list: [string, Told][]) => new Map(list);
  const next = startLedger("dinner-08", "跨年", "CAD", people([["m1", "Steve"], ["m2", "Ann"], ["m3", "Camm"], ["m4", "Zoe"]]));
  const alike = (a: string, b: string) => (a === "Cam" && b === "Camm" ? 0.9 : a === "Dee" && b === "Zoe" ? 0.3 : 0);
  const look = lookOver(first, next, {}, 0, { alike })!;
  eq([look.steps.map((s) => s.from), look.stay.map((s) => s.from), look.ask, look.amount], [["s"], ["b", "c", "d"], [{ id: "b", name: "Ben" }, { id: "c", name: "Cam", maybe: "m3" }, { id: "d", name: "Dee" }], 2_050], "whoever isn't here by that name is asked about: Cam might be Camm");
  const yes = lookOver(first, next, {}, 0, { alike, told: told([["c", { is: "m3" }]]) })!;
  eq([yes.amount, yes.nets, yes.ask.map((a) => a.id), yes.who.get("c")], [8_450, { m1: -2_050, m2: 8_450, m3: -6_400 }, ["b", "d"], "m3"], "yes: his goes too");
  eq(lookOver(first, next, {}, 0, { alike, told: told([["c", { not: "m3" }]]) })!.ask[1], { id: "c", name: "Cam" }, "no: he isn't asked about again");
  const hand = lookOver(first, next, {}, 0, { told: told([["b", { is: "m4" }], ["c", { is: "m4" }]]) })!;
  eq([hand.who.get("b"), hand.who.has("c")], ["m4", false], "picked by hand: nobody is two of them");
  const come = lookOver(first, next, {}, 0, { told: told([["d", { join: "new1" }], ["b", { join: "new2" }]]) })!;
  const made = carryChanges(come, next, { at: 5, note: "" })!;
  const into = take(next, [...made.members, made.expense]);
  eq([come.join, into.members.length, balances(into)], [[{ id: "new2", name: "Ben" }, { id: "new1", name: "Dee" }], 6, { m1: -2_050, m2: 5_650, m3: 0, m4: 0, new2: -1_800, new1: -1_800 }], "or they come along as somebody new here");
  eq([settlement(take(first, made.ticks)).steps.filter((s) => !s.paid).map((s) => s.from)], [["c"]], "and in the old ledger only what stayed is left");
  const less = lookOver(first, next, {}, 0, { alike, told: told([["c", { is: "m3" }]]), leave: new Set(["s>a"]) })!;
  eq([less.amount, less.steps.map((s) => s.from), less.all.length], [6_400, ["c"], 4], "one of them left out: it stays there");
  const same = (a: string, b: string) => a === "Camm" && b === "Cam";
  eq(lookOver(first, next, {}, 0, { same })!.steps.map((s) => s.from), ["s", "c"], "two names said to be one before are one");
  eq([lookOver(first, next, {}, 0, { same, told: told([["c", { not: "m3" }]]) })!.who.has("c"), lookOver(first, next, {}, 0, { same, told: told([["c", { is: "m4" }]]) })!.who.get("c")], [false, "m4"], "unless something else is said of them now");
  const none = startLedger("dinner-10", "新的", "CAD", people([["q", "Solo"]]));
  const all = leftIn(none, [{ ledger: first }], undefined);
  eq([all.length, fromBefore(none, all).length, all[0].may], [1, 0, { who: [], amount: 0 }], "a ledger with nobody of the old one's in it: offered to pick, not asked about by itself");
  eq([look.may.who, yes.may.who, duesOf(look, "c").map((s) => [s.from, s.to, s.amount])], [["s", "a", "c"], ["s", "a", "c"], [["c", "a", 6_400]]], "by itself it asks about those who are here, and those who might be, with what is between them");
  const owed = Object.values(balances(first)).reduce((sum, n) => sum + Math.max(0, n), 0);
  eq([look.amount, look.may.amount, look.left, yes.left], [yes.amount - 6_400, yes.amount, owed, owed], "how much goes as it stands, how much at most, and what is still to be paid there in all");
  eq([isNew(next), isNew(addExpense(next, { id: "n", at: Date.now() - 86_400_000, payer: "m1", amount: 5, note: "", split: { how: "equal", among: ["m1"] } })), isNew(addExpense(next, { id: "n", at: Date.now() - 5 * 86_400_000, payer: "m1", amount: 5, note: "", split: { how: "equal", among: ["m1"] } }))], [true, true, false], "while it is new");
  ok(lookOver(settlement(first).steps.reduce((l, s, i) => addTransfer(l, { id: `t${i}`, at: 9, from: s.from, to: s.to, amount: s.amount }), first), next, {}) === null, "nothing left in it: not offered");
}

// ---------- 7. two thousand pairs of made-up ledgers ----------
{
  const r = rng(1224);
  let bad = "", went = 0, some = 0, parts = 0, calm = 0, other = 0;
  for (let seed = 1; seed <= 2000 && !bad; seed++) {
    let old = randomLedger(seed);
    if (r() < 0.4) old = { ...old, hub: old.members[Math.floor(r() * old.members.length)].id };
    for (const s of settlement(old).steps) if (r() < 0.3) old = addTransfer(old, { id: `p${s.from}${s.to}`, at: 1e12, from: s.from, to: s.to, amount: s.amount });
    // (the new one has some of the same people, in another order, and a few more)
    const same = old.members.filter(() => r() < 0.85).reverse();
    if (same.length < 2) continue;
    let into = startLedger(`into-${seed}`, "下一本", old.currency, [...same.map((m, i) => ({ id: `n${i}`, name: m.name })), { id: "zz", name: "新来的" }]);
    into = addExpense(into, { id: "x1", at: 1, payer: "zz", amount: 10_007, note: "x", split: { how: "equal", among: into.members.map((m) => m.id) } });
    const c = carryOf(old, into, {});
    if (!c) {
      if (settlement(old).steps.some((s) => !s.paid && same.some((m) => m.id === s.from) && same.some((m) => m.id === s.to))) bad = `seed ${seed}: something could go, and nothing does`;
      continue;
    }
    const m = carryChanges(c, into, { at: 2, note: "n" });
    if (!m) {
      if (isAmount(c.amount)) bad = `seed ${seed}: refused`;
      continue;
    }
    const was = [balances(old), balances(into)];
    const now = [balances(take(old, m.ticks)), balances(take(into, [m.expense]))];
    went++;
    if (c.stay.length) some++;
    const at = (id: string) => c.who.get(id);
    // whatever left one is in the other, to the cent, and nobody else's moved
    if (Object.keys(was[0]).some((id) => was[0][id] - now[0][id] !== (at(id) ? now[1][at(id)!] - was[1][at(id)!] : 0))) bad = `seed ${seed}: a cent went astray`;
    else if (Object.values(now[1]).reduce((a, b) => a + b, 0) !== 0) bad = `seed ${seed}: the new ledger doesn't come to zero`;
    else if (!c.stay.length && !settlement(take(old, m.ticks)).clear) bad = `seed ${seed}: all of it went, and the old ledger isn't clear`;
    else if (c.stay.length && settlement(take(old, m.ticks)).steps.filter((s) => !s.paid).length !== c.stay.length) bad = `seed ${seed}: what stayed isn't what is left`;
    else if (spent(take(into, [m.expense])) !== 10_007) bad = `seed ${seed}: it counts as spent`;
    // some of it paid by itself: that much less for each of the two, the plan squares everyone, and the others' transfers stay
    let there = take(into, [m.expense]);
    const e = there.entries.at(-1) as Expense;
    const moves = movesOf(there, e);
    if (moves.length !== c.steps.length) bad ||= `seed ${seed}: it stands for ${c.steps.length}, and says ${moves.length}`;
    // (from before it kept them: read off the old ledger they are the very same, and the server takes them)
    const kept = e.carried!.moves!;
    const bare = take(into, [{ do: "expense", expense: { ...m.expense.expense, carried: { from: old.id, name: old.name } } }]);
    const read = movesThere(take(old, m.ticks), bare, bare.entries.at(-1) as Expense, {});
    if (canon(read) !== canon(kept)) bad ||= `seed ${seed}: read off the old ledger as others than it was imported with`;
    else if (canon(balances(take(bare, [{ do: "moves", entry: e.id, moves: read! }]))) !== canon(now[1])) bad ||= `seed ${seed}: told them, somebody owes something else`;
    if (movesOf(bare, bare.entries.at(-1) as Expense).map((x) => `${x.from}>${x.to}`).sort().join() !== kept.map((x) => `${x.from}>${x.to}`).sort().join()) other++;
    const all = kept.reduce((sum, x) => sum + x.amount, 0);
    if (comesTo(kept) !== e.amount || all - comesTo(kept) !== passing(kept).amount) bad ||= `seed ${seed}: what goes through somebody isn't what the lines are over`;
    for (const move of moves) {
      if (r() < 0.5) continue;
      const [before, plan] = [balances(there), settlement(there)];
      const next = take(there, [partPaid(there, e, move, 3)]);
      const [after, then] = [balances(next), settlement(next)];
      parts++;
      if (Object.keys(before).some((id) => after[id] - before[id] !== (id === move.from ? move.amount : id === move.to ? -move.amount : 0))) bad ||= `seed ${seed}: a part paid moved somebody else`;
      const nets = { ...after };
      for (const s of then.steps.filter((x) => !x.paid)) {
        nets[s.from] += s.amount;
        nets[s.to] -= s.amount;
      }
      if (Object.values(nets).some((n) => n !== 0)) bad ||= `seed ${seed}: the plan doesn't square them`;
      if (then.steps.filter((x) => !x.paid).length > settle(next.members.map((x) => after[x.id])).length) bad ||= `seed ${seed}: more transfers than there have to be`;
      const key = (s: { from: string; to: string; amount: number }) => `${s.from}>${s.to} ${s.amount}`;
      if (plan.steps.filter((s) => !then.steps.some((t) => key(t) === key(s))).length <= 2) calm++;
      there = next;
    }
    if (movesOf(there, e).some((x) => x.paid && x.paid.amount !== x.amount)) bad ||= `seed ${seed}: a part marked wrong`;
  }
  eq(bad, "", `2,000 pairs (${went} with something to bring, ${some} of them leaving some behind): what left the one is in the other to the cent; ${parts} of them paid by itself after that (for ${calm}, two transfers at most changed); told afterwards, an older entry says the old ledger's own (${other} said others)`);
}

console.log(failed ? `\n${failed} failure(s)` : "\nall passed");
if (failed) process.exit(1);
