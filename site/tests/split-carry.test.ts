/**
 * 上一本没转的带过来 (src/split/carry.ts): what is still to be paid in one ledger, settled in another. The sums, and the
 * changes as the server takes them. Run with `npx tsx tests/split-carry.test.ts`.
 */
import { carriesTo, carryChanges, carryOf, ticksOf } from "../src/split/carry";
import { accept, applyChange, parseSent, type Change, type Sent } from "../src/split/changes";
import { balances, isAmount, settlement, spent, type Expense, type Ledger, type Transfer } from "../src/split/core";
import { csvOf } from "../src/split/csv";
import { historyOf } from "../src/split/history";
import { calledOf, carriedLine, personLine, planText } from "../src/split/lines";
import { addExpense, addTransfer, startLedger, takeOut } from "../src/split/ops";
import { peopleOf, statementOf } from "../src/split/people";
import { asLedger } from "../src/split/shape";
import { suggestNames } from "../src/split/smart";
import { summaryOf } from "../src/split/summary";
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
  eq([e.payer, e.payers, e.split, e.carried], ["p1", undefined, { how: "exact", amounts: { p0: 2_050, p2: 1_800, p3: 6_400, p4: 1_800 } }, { from: "dinner-01", name: "生日聚餐" }], "one entry: whoever was owed paid it, whoever owed bears it");
  // nothing was spent here
  eq([spent(into), summaryOf(into).count, summaryOf(into).paidMost, suggestNames(into, Date.UTC(2026, 11, 24, 12), "zh").some((n) => n.name.includes("生日"))], [0, 0, null, false], "nothing was spent here: not in the total, the count, who paid the most, nor among the names to pick again");
  eq(peopleOf(into).map((p) => [p.paid, p.share, p.carried, p.net]), [[0, 0, -2_050, -2_050], [0, 0, 12_050, 12_050], [0, 0, -1_800, -1_800], [0, 0, -6_400, -6_400], [0, 0, -1_800, -1_800]], "每个人: what came with it is said by itself");
  eq([personLine(peopleOf(into)[1], "CAD", "zh"), personLine(peopleOf(into)[0], "CAD", "en")], ["付了 $0.00 · 摊 $0.00 · 上一本该收 $120.50", "Paid $0.00 · Share $0.00 · Owing from before $20.50"], "…in words");
  eq(statementOf(into, "p1").expenses, [], "and it isn't an expense on anyone's statement");
  eq([calledOf(e, "zh"), calledOf(e, "en"), carriedLine(e, into, "p0", "zh"), carriedLine(e, into, undefined, "en")], ["《生日聚餐》没转的", "Unpaid from 生日聚餐", "Ann该收 · 4 人该给", "Owed to Ann · owed by 4"], "its row says what it is");
  ok(csvOf(into, "zh").includes("上一本没转的") && csvOf(old, "zh").includes("带到下一本"), "the file says so too, in both");
  ok(planText(old, settlement(old), "zh").includes("（带到下一本了）") && !planText(old, settlement(old), "zh").includes("（已转）"), "the old plan as text: taken on, not paid");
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
  eq(log(gone, [made.expense, { do: "out", entry: made.expense.expense.id, at: 400 }], "zh"), [["把《生日聚餐》没转的 $120.50 退回去了", false], ["带来《生日聚餐》没转的 $120.50", false]], "改动记录 in the new ledger; and it isn't offered back from this end alone");
  eq(log(back, [made.ticks[0], { do: "out", entry: made.ticks[0].transfer.id, at: 400 }], "zh").map(([t]) => t), ["从《圣诞大餐》退回来了：Steve 给 Ann $20.50", "带到《圣诞大餐》了：Steve 给 Ann $20.50"], "…and in the old one");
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
  eq([carriesTo(here, all, undefined).map((x) => x.from.name), carriesTo(here, all, undefined, true).map((x) => x.from.name), carriesTo(second, all, undefined, true).length], [["跨年", "生日聚餐", "九月火锅"], ["生日聚餐", "九月火锅"], 3], "asked about by itself: only what was there before this one, the latest first");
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

// ---------- 5. two thousand pairs of made-up ledgers ----------
{
  const r = rng(1224);
  let bad = "", went = 0, some = 0;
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
  }
  eq(bad, "", `2,000 pairs (${went} with something to bring, ${some} of them leaving some behind): what left the one is in the other to the cent`);
}

console.log(failed ? `\n${failed} failure(s)` : "\nall passed");
if (failed) process.exit(1);
