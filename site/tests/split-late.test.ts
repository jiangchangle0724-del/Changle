/**
 * 过几天没转加利息 (src/split/core/late.ts, interest.ts): when it begins, what it comes to, what is kept when it is paid, and how
 * it is said. Run with `npx tsx tests/split-late.test.ts`.
 */
import { carryChanges, carryOf } from "../src/split/carry";
import { accept, applyChange, parseSent, type Change, type Sent } from "../src/split/changes";
import { balances, bcDay, daysLate, graceDay, interestOn, LATE_BEST, LATE_DAYS_MOST, LATE_RATE_MOST, lateOn, settlement, soundLate, type Ledger, type Transfer } from "../src/split/core";
import { csvOf } from "../src/split/csv";
import { historyOf } from "../src/split/history";
import { dayCounted, dueNow, lateAsk, lateTerms, rateDay, rateYear } from "../src/split/interest";
import { planText } from "../src/split/lines";
import { addExpense, addTransfer, setLate, startLedger, takeOut } from "../src/split/ops";
import { isStale, pictureOf, stepsPrint } from "../src/split/picture";
import { mailOf, reminderText } from "../src/split/remind";
import { asLedger } from "../src/split/shape";
import { holds } from "../src/split/sync";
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

/** A moment in B.C.: its day and hour there (UTC-7). */
const at = (day: string, hour = 12, minute = 0) => Date.parse(`${day}T${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}:00-07:00`);
const people = [["s", "Steve"], ["a", "阿甲"], ["b", "阿乙"]].map(([id, name]) => ({ id, name }));
let dinner = startLedger("dinner-01", "圣诞大餐", "CAD", people);
dinner = addExpense(dinner, { id: "e1", at: at("2026-12-20", 21), payer: "s", amount: 30_000, note: "火锅", split: { how: "equal", among: ["s", "a", "b"] } });
const late = (l: Ledger, days: number, rate: number, since: number) => setLate(l, { days, rate, since });

// ---------- 1. the day in B.C., for everyone ----------
eq([bcDay(at("2026-12-24", 0, 0)) - bcDay(at("2026-12-23", 23, 59)), bcDay(at("2026-12-24", 23, 59)) - bcDay(at("2026-12-24", 0, 0)), bcDay(at("2027-07-01", 0, 0)) - bcDay(at("2027-06-30", 23, 59))], [1, 0, 1], "a day begins at midnight in B.C., winter and summer alike");
eq([dayCounted(bcDay(at("2026-12-27", 1)), at("2026-12-24"), "zh"), dayCounted(bcDay(at("2027-01-02", 23)), at("2026-12-24"), "en"), dayCounted(bcDay(at("2026-12-31", 23)), at("2026-12-31", 23, 59), "zh")], ["12月27日", "Jan 2, 2027", "12月31日"], "and is said as that day, with its year when it is another");

// ---------- 2. off, the days with nothing added, then a little every day ----------
{
  eq([graceDay(dinner), daysLate(dinner, at("2027-06-01")), lateTerms(dinner, at("2027-06-01"), "zh"), settlement(dinner).steps.map((s) => dueNow(dinner, s, at("2027-06-01")))], [null, 0, "", [10_000, 10_000]], "off, nothing is ever added, however long it waits");
  const l = late(dinner, 3, 5, at("2026-12-20", 22));
  const step = settlement(l).steps[0];
  const on = (day: string, hour?: number) => [daysLate(l, at(day, hour)), lateOn(l, step, at(day, hour))];
  eq([on("2026-12-20", 23), on("2026-12-23", 23), on("2026-12-24", 0), on("2026-12-30"), on("2027-12-23")], [[0, 0], [0, 0], [1, 5], [7, 35], [365, 1_825]], "three days, then 5 cents a day on $100: nothing up to the end of the third day, 35 cents after a week, $18.25 after a year");
  // from the last thing that changed what is owed, or from when it was switched on
  const more = addExpense(l, { id: "e2", at: at("2026-12-22"), payer: "s", amount: 300, note: "冰", split: { how: "equal", among: ["s", "a", "b"] } });
  eq([graceDay(more)! - graceDay(l)!, graceDay(takeOut(more, "e2", at("2026-12-29")))! - graceDay(l)!], [2, 9], "another expense starts the days again; so does taking one out, so nobody is late all at once for it");
  const later = late(dinner, 3, 5, at("2027-02-01"));
  eq([daysLate(later, at("2027-02-04", 23)), daysLate(later, at("2027-02-05"))], [0, 1], "switched on a month after the dinner: the days begin that day, not a month ago");
  const changed = late(l, 7, 5, at("2026-12-29"));
  eq([daysLate(l, at("2026-12-30")), daysLate(changed, at("2026-12-30"))], [7, 0], "changed, they begin again too");
  ok(setLate(l, { days: 3, rate: 5, since: at("2027-01-05") }) === l && setLate(dinner, null) === dinner && setLate(l, null)?.late === undefined, "the same again changes nothing; off is off");
}

// ---------- 3. never more than the law lets it be ----------
{
  eq([LATE_BEST, rateDay(LATE_BEST.rate), rateYear(LATE_BEST.rate), rateDay(LATE_RATE_MOST), rateYear(LATE_RATE_MOST)], [{ days: 3, rate: 5 }, "0.05%", "18.25%", "0.09%", "32.85%"], "what we'd pick, and the most, by the day and by the year");
  ok((LATE_RATE_MOST * 365) / 100 < 35 && ((LATE_RATE_MOST + 1) * 365) / 100 > 35, "the most is the last one under 35% a year (Criminal Code, s. 347)");
  let over = "";
  for (const amount of [1, 7, 99, 100, 555, 1_234, 9_999, 123_456, 10_000_000_000]) for (let rate = 1; rate <= LATE_RATE_MOST; rate++) for (const days of [1, 2, 3, 10, 30, 365, 3_650]) if (interestOn(amount, rate, days) * 36_500 > 35 * amount * days) over = `${amount} at ${rate} for ${days}`;
  eq(over, "", "and rounding never takes a small sum over it, on any day");
  eq([soundLate({ days: 0, rate: 5 }), soundLate({ days: 3, rate: 0 }), soundLate({ days: 3, rate: LATE_RATE_MOST + 1 }), soundLate({ days: LATE_DAYS_MOST + 1, rate: 5 }), soundLate({ days: 2.5, rate: 5 }), soundLate({ days: LATE_DAYS_MOST, rate: LATE_RATE_MOST })], [false, false, false, false, false, true], "days and a rate out of bounds can't be set");
  eq([interestOn(5_000, 5, 1), interestOn(300_000, 5, 1), interestOn(10_000, 9, 1_111), interestOn(10_000, 9, 5_000)], [2, 150, 9_999, 10_000], "rounded down to the cent (or the yen), and never more than the sum itself, however many years");
}

// ---------- 4. paid with it: squares just what was owed, and keeps what was paid on top ----------
{
  const l = late(dinner, 3, 5, at("2026-12-20", 22));
  const now = at("2026-12-30");
  const [first, second] = settlement(l).steps;
  const paid = addTransfer(l, { id: "t1", at: now, from: first.from, to: first.to, amount: first.amount, late: 35 });
  eq([balances(paid)[first.from], balances(paid).s, settlement(paid).steps.map((s) => [s.amount, !!s.paid, s.late])], [0, 10_000, [[10_000, true, 35], [10_000, false, undefined]]], "whoever paid is square, whoever is owed is owed the other one, and the plan holds still");
  const muchLater = at("2027-03-30");
  eq([lateOn(paid, settlement(paid).steps[0], muchLater), lateOn(paid, settlement(paid).steps[1], muchLater), lateOn(setLate(paid, null), settlement(paid).steps[0], muchLater)], [35, 485, 35], "what was paid on it stays what it was, whatever comes after; the other goes on growing");
  ok(!!second && settlement(takeOut(paid, "t1", now)).steps.every((s) => !s.paid && !s.late), "marked by mistake and taken back, it is unpaid and growing as before");
  const waived = addTransfer(l, { id: "t2", at: now, from: first.from, to: first.to, amount: first.amount });
  eq([(waived.entries.at(-1) as Transfer).late, settlement(waived).steps[0].late], [undefined, undefined], "let off: nothing on top");
}

// ---------- 5. as it is said ----------
{
  const l = late(dinner, 3, 5, at("2026-12-20", 22));
  const [step] = settlement(l).steps;
  const before = at("2026-12-22");
  const after = at("2026-12-30");
  eq([lateTerms(l, before, "zh"), lateTerms(l, before, "en")], ["最晚 12月23日 转，不加利息；之后每天加 0.05%（一年 18.25%）。", "No interest if paid by Dec 23; after that 0.05% a day (18.25% a year)."], "before it begins: by when, and what after that");
  eq([lateTerms(l, after, "zh"), lateTerms(l, at("2026-12-24"), "en")], ["晚了 7 天，利息算到 12月30日；每天加 0.05%（一年 18.25%）。", "1 day late, with interest up to Dec 24: 0.05% a day (18.25% a year)."], "after: how late, and what it is");
  eq(planText(l, settlement(l), "zh", after).split("\n"), ["圣诞大餐 · 结清", "阿甲 给 Steve $100.35（含利息 $0.35）", "阿乙 给 Steve $100.35（含利息 $0.35）", "晚了 7 天，利息算到 12月30日；每天加 0.05%（一年 18.25%）。"], "the plan as text");
  eq(planText(l, settlement(l), "en", before).split("\n").slice(1), ["阿甲 pays Steve $100.00", "阿乙 pays Steve $100.00", "No interest if paid by Dec 23; after that 0.05% a day (18.25% a year)."], "…before it begins");
  const p = pictureOf(l, settlement(l), "zh", after);
  eq([p.rows.map((r) => [r.amount, r.status]), p.late], [[["$100.35", "含利息 $0.35"], ["$100.35", "含利息 $0.35"]], "晚了 7 天，利息算到 12月30日；每天加 0.05%（一年 18.25%）。"], "the picture");
  eq([pictureOf(dinner, settlement(dinner), "zh", after).late, pictureOf(dinner, settlement(dinner), "zh", after).rows[0].status], ["", "还没转"], "…which says nothing of it while it is off");
  const made = { at: before, print: stepsPrint(settlement(l), l.late) };
  eq([isStale(made, settlement(l), l.late), isStale(made, settlement(l), late(l, 7, 5, after).late), isStale({ at: before, print: stepsPrint(settlement(dinner)) }, settlement(l), l.late), isStale(made, settlement(l), undefined)], [false, true, true, true], "a picture sent before it was switched on, changed or off is out of date; the days going by don't make it so");
  const said = { who: "阿甲", ledger: l.name, amount: "$100.35" };
  eq([lateAsk(l, step, before, "zh"), lateAsk(l, step, after, "zh"), lateAsk(l, { amount: 100 }, at("2026-12-24"), "zh"), lateAsk(dinner, step, after, "zh")], ["最晚 12月23日 转，不加利息。", "里面有利息 $0.35（晚了 7 天），每过一天会再多一点。", "", ""], "in a reminder");
  ok(reminderText({ ...said, late: lateAsk(l, step, after, "zh"), pay: "steve@example.com" }, "zh").split("\n")[1] === lateAsk(l, step, after, "zh") && mailOf({ ...said, late: lateAsk(l, step, after, "en"), from: "Steve" }, "en").text.includes("That has $0.35 interest in it (7 days late), and it grows a little every day.") && reminderText(said, "zh").split("\n").length === 1, "…after what is owed, by text and by mail; none, no line");
  const paid = addTransfer(l, { id: "t1", at: after, from: "a", to: "s", amount: 10_000, late: 35 });
  ok(csvOf(paid, "zh").includes("另付利息 $0.35") && csvOf(paid, "zh").includes(",100.00,CAD"), "the file: the payment as it squares, and the interest beside it");
  const changes: Change[] = [{ do: "late", late: { days: 3, rate: 5, since: 1 } }, { do: "transfer", transfer: { id: "t1", at: 2, from: "a", to: "s", amount: 10_000, late: 35 } }, { do: "late", late: null }];
  eq(historyOf(paid, changes.map((change, i) => ({ seq: i + 1, at: 10 + i, sent: { id: `h${i}`, at: 10 + i, change, by: "s" } })), [], "s", "zh", 1000).map((x) => x.text), ["关掉了利息", "标了已转：阿甲 给 Steve $100.35（含利息 $0.35）", "打开了利息：3 天以后没转的，每天加 0.05%（一年 18.25%）"], "and the record");
}

// ---------- 6. over the wire, and off a damaged phone ----------
{
  const read = (change: object) => parseSent(JSON.parse(JSON.stringify({ id: "s1", at: 5, change })))?.change;
  eq([read({ do: "late", late: { days: 3, rate: 5, since: 1, more: "x" } }), read({ do: "late", late: null })], [{ do: "late", late: { days: 3, rate: 5, since: 1 } }, { do: "late", late: null }], "it travels, and nothing else rides in with it");
  eq([{ days: 3, rate: 10, since: 1 }, { days: 0, rate: 5, since: 1 }, { days: 3, rate: 5 }, { days: "3", rate: 5, since: 1 }, 5, undefined].map((x) => read({ do: "late", late: x })), [undefined, undefined, undefined, undefined, undefined, undefined], "a rate past the most, or days that can't be chosen: not a change");
  const pay = (x: unknown) => read({ do: "transfer", transfer: { id: "t", at: 1, from: "a", to: "s", amount: 100, late: x } });
  eq([pay(5), pay(0), pay(101), pay(-1), pay(1.5), pay("5")].map((c) => (c?.do === "transfer" ? (c.transfer.late ?? 0) : null)), [5, 0, null, null, null, null], "interest on a payment: a whole sum, no more than what it is on");
  const set: Change = { do: "late", late: { days: 3, rate: 5, since: 9 } };
  const on = applyChange(dinner, set)!;
  ok(on.late?.since === 9 && applyChange(on, set) === null && applyChange(on, { do: "late", late: { days: 3, rate: 5, since: 99 } }) === null && applyChange(dinner, { do: "late", late: null }) === null, "set once, the same again is nothing");
  ok(holds(on, { do: "late", late: { days: 3, rate: 5, since: 99 } }) && !holds(dinner, set) && holds(dinner, { do: "late", late: null }) && !holds(on, { do: "late", late: null }), "a phone knows whether the ledger already says so");
  eq([asLedger(on)?.late, asLedger({ ...on, late: { days: 3, rate: 50, since: 9 } })?.late, asLedger({ ...on, late: "x" })?.late], [{ days: 3, rate: 5, since: 9 }, undefined, undefined], "kept on the phone; out of bounds or out of shape, it is off");
  // two phones, one sets it as the other marks a payment, in either order: the same ledger
  const sent = (id: string, change: Change): Sent => ({ id, at: 1, change });
  const both = [sent("x", set), sent("y", { do: "transfer", transfer: { id: "t", at: 1, from: "a", to: "s", amount: 10_000 } })];
  const run = (order: Sent[]) => order.reduce((l, s) => accept(l, new Map(), s).ledger, dinner);
  eq(run(both), run([...both].reverse()), "whichever of two changes comes first");
}

// ---------- 7. carried to the next ledger: what it had come to goes with it ----------
{
  const l = late(dinner, 3, 5, at("2026-12-20", 22));
  const next = startLedger("dinner-02", "跨年", "CAD", people);
  const now = at("2026-12-30");
  const c = carryOf(l, next, {}, now)!;
  eq([c.amount, c.nets, c.late, carryOf(l, next, {}, at("2026-12-22"))!.late], [20_070, { s: 20_070, a: -10_035, b: -10_035 }, true, false], "a week late, both of them with 35 cents on them");
  const made = carryChanges(c, next, { at: now, note: "x" })!;
  const old = made.ticks.reduce((x, t) => applyChange(x, t)!, l);
  eq([balances(applyChange(next, made.expense)!), balances(old), old.entries.slice(1).map((e) => (e as Transfer).late)], [{ s: 20_070, a: -10_035, b: -10_035 }, { s: 0, a: 0, b: 0 }, [35, 35]], "the new ledger has it all, and the old one is square to the cent, its ticks saying how much was interest");
}

// ---------- 8. a thousand made-up ledgers: what everyone owes takes no notice of it ----------
{
  const r = rng(355);
  let bad = "";
  for (let seed = 1; seed <= 1000 && !bad; seed++) {
    const l = randomLedger(seed);
    const on = late(l, 1 + Math.floor(r() * 30), 1 + Math.floor(r() * 9), 0);
    const now = Date.now() + Math.floor(r() * 4e10);
    const plan = settlement(on);
    if (canon(plan) !== canon(settlement(l)) || canon(balances(on)) !== canon(balances(l))) bad = `seed ${seed}: the plan moved`;
    // everyone pays with their interest: all square, and what was paid on top is what it said
    let paid = on;
    let sum = 0;
    plan.steps.forEach((s, i) => {
      if (s.paid) return;
      const extra = lateOn(on, s, now);
      sum += extra;
      if (extra < 0 || extra > s.amount * 3) bad ||= `seed ${seed}: ${extra} on ${s.amount}`;
      paid = addTransfer(paid, { id: `p${i}`, at: now, from: s.from, to: s.to, amount: s.amount, ...(extra ? { late: extra } : {}) });
    });
    if (!bad && (!settlement(paid).clear || Object.values(balances(paid)).some((n) => n))) bad = `seed ${seed}: not square once everyone has paid`;
    const kept = paid.entries.reduce((a, e) => a + (e.kind === "transfer" && e.id.startsWith("p") ? (e.late ?? 0) : 0), 0);
    if (!bad && kept !== sum) bad = `seed ${seed}: ${kept} kept, ${sum} paid`;
  }
  eq(bad, "", "1,000 made-up ledgers: the same plan and the same balances with it on, and square once everyone has paid with theirs");
}

console.log(failed ? `\n${failed} failure(s)` : "\nall passed");
if (failed) process.exit(1);
