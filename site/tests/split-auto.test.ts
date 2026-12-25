/**
 * 过几天没转，自动提醒一次 (src/split/autoplan.ts; the page says it and the server does it): when each one goes, whom it is told of
 * the day before, and that nobody gets two. And what its two mails say (owing.ts, remind.ts). Run with
 * `npx tsx tests/split-auto.test.ts`.
 */
import { afresh, AUTO_BEST, AUTO_DAYS_MOST, autoplan, autoTime, nextLook, soundDays, toldNow, type Marks } from "../src/split/autoplan";
import { bcDay, changedAt, MAX_AMOUNT, MAX_MEMBERS, type Ledger } from "../src/split/core";
import { addExpense, addTransfer, LEDGER_NAME_MAX, NAME_MAX, setLate, startLedger, takeOut } from "../src/split/ops";
import { comingMail, reminderOf, stillOwing } from "../src/split/owing";
import { mailOf } from "../src/split/remind";
import { asAuto } from "../src/split/shape";
import { cleanNotice, SUBJECT_MAX, TEXT_MAX } from "../worker/notice";
import { rng } from "./split/ledgers";

let failed = 0;
function ok(cond: unknown, msg: string) {
  if (cond) console.log("ok  ", msg);
  else {
    failed++;
    console.log("FAIL", msg);
  }
}
const eq = (got: unknown, want: unknown, msg: string) => ok(JSON.stringify(got) === JSON.stringify(want), JSON.stringify(got) === JSON.stringify(want) ? msg : `${msg}\n     got  ${JSON.stringify(got)}\n     want ${JSON.stringify(want)}`);

/** A moment in B.C.: its day and hour there (UTC-7); and a day counted from 1970, as it is written. */
const at = (day: string, hour = 12, minute = 0) => Date.parse(`${day}T${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}:00-07:00`);
const on = (day: number | null) => (day === null ? "told" : new Date(day * 86_400_000).toISOString().slice(5, 10));
const d = (day: string) => bcDay(at(day));

// 阿美 owes Steve $20; Jason owes Steve $10 and 小王 $10. The last expense: the 20th
let dinner = startLedger("dinner-01", "圣诞大餐", "CAD", [["s", "Steve"], ["w", "小王"], ["m", "阿美"], ["j", "Jason"]].map(([id, name]) => ({ id, name })));
dinner = addExpense(dinner, { id: "e1", at: at("2026-12-19"), payer: "s", amount: 4000, note: "火锅", split: { how: "equal", among: ["s", "w", "m", "j"] } });
dinner = addExpense(dinner, { id: "e2", at: at("2026-12-20", 21), payer: "w", amount: 2000, note: "蛋糕", split: { how: "equal", among: ["m", "j"] } });
const all = (l: Ledger) => stillOwing(l, "s", true);
/** The plan as the page or the server has it at a moment: who, the day the account is told, the day it goes. */
const plan = (l: Ledger, days: number, marks: Marks, now: number) => {
  const { coming, gone } = autoplan(l, all(l), days, marks, nextLook(now));
  return [coming.map((c) => `${c.who.id} ${on(c.tell)} ${on(c.day)}`).join(", "), gone.map((g) => `${g.who.id} ${on(bcDay(g.at))}${g.no ? " no" : ""}`).join(", ")];
};

// ---------- 1. the hour ----------
eq([autoTime(d("2026-12-24")), at("2026-12-24", 11)], [at("2026-12-24", 11), at("2026-12-24", 11)], "eleven in the morning in B.C.");
eq([on(nextLook(at("2026-12-24", 10, 59))), on(nextLook(at("2026-12-24", 11))), on(nextLook(at("2026-12-24", 23)))], ["12-24", "12-25", "12-25"], "the next look: today's until then, tomorrow's from then on");
eq([1, AUTO_BEST, AUTO_DAYS_MOST, 0, 61, 2.5, "3", null].map(soundDays), [true, true, true, false, false, false, false, false], "days that can be chosen");

// ---------- 2. when ----------
eq(plan(dinner, 3, {}, at("2026-12-20", 22)), ["m 12-22 12-23, j 12-22 12-23", ""], "three days after the last expense, and the account is told the day before");
eq(plan(dinner, 1, {}, at("2026-12-20", 22)), ["m 12-21 12-22, j 12-21 12-22", ""], "one day, late in the evening: told at the next look, so a day later than that");
eq(plan(dinner, 3, {}, at("2026-12-28")), ["m 12-29 12-30, j 12-29 12-30", ""], "long due: never before the account has been told of it");
eq(plan(dinner, 3, { m: { told: at("2026-12-22", 11) }, j: { told: at("2026-12-22", 11) } }, at("2026-12-22", 12)), ["m told 12-23, j told 12-23", ""], "told: the next day's look");
eq(plan(dinner, 3, { m: { told: at("2026-12-22", 11) } }, at("2026-12-22", 12)), ["m told 12-23, j 12-23 12-24", ""], "told of one only (the other had no address, say, or came later): each waits for its own");
eq(plan(dinner, 3, { m: { told: at("2026-12-22", 11) } }, at("2026-12-27")), ["m told 12-28, j 12-28 12-29", ""], "told, and it couldn't go for days: at the next look");
{
  const more = addExpense(dinner, { id: "e3", at: at("2026-12-22", 20), payer: "s", amount: 1000, note: "咖啡", split: { how: "equal", among: ["m", "j"] } });
  eq(plan(more, 3, { m: { told: at("2026-12-22", 11) }, j: { told: at("2026-12-22", 11) } }, at("2026-12-22", 21)), ["m 12-24 12-25, j 12-24 12-25", ""], "something new recorded: counted again from that, and told again");
  eq(changedAt(takeOut(more, "e3", at("2026-12-26"))), at("2026-12-26"), "(taken out again counts as well)");
  eq(plan(addTransfer(dinner, { id: "p0", at: at("2026-12-22"), from: "j", to: "w", amount: 1000 }), 3, {}, at("2026-12-22")), ["m 12-23 12-24, j 12-23 12-24", ""], "a payment doesn't put anybody's off");
}

// ---------- 3. reminded by hand ----------
eq(plan(dinner, 3, { m: { hand: at("2026-12-22", 9) } }, at("2026-12-22", 10)), ["j 12-22 12-23, m 12-24 12-25", ""], "reminded by hand: left alone for as many days from then, the others not");
eq(plan(dinner, 3, { m: { told: at("2026-12-22", 11), hand: at("2026-12-22", 18) } }, at("2026-12-22", 19)), ["j 12-23 12-24, m 12-24 12-25", ""], "and after the account was told of it: it is told again");
eq(plan(dinner, 3, { m: { hand: at("2026-12-19", 9) } }, at("2026-12-20", 22)), ["m 12-22 12-23, j 12-22 12-23", ""], "before the last expense: that says nothing any more");

// ---------- 4. once ----------
const gone: Marks = { m: { told: at("2026-12-22", 11), self: at("2026-12-23", 11) }, j: { told: at("2026-12-22", 11), self: at("2026-12-23", 11) } };
eq(plan(dinner, 3, gone, at("2026-12-30")), ["", "m 12-23, j 12-23"], "it went: not again, however long they take");
{
  const more = addExpense(dinner, { id: "e3", at: at("2026-12-26"), payer: "s", amount: 1000, note: "咖啡", split: { how: "equal", among: ["m", "j"] } });
  eq(plan(more, 3, gone, at("2026-12-26")), ["", "m 12-23, j 12-23"], "nor for something new, while they still owe what it was about");
  const paid = addTransfer(dinner, { id: "p1", at: at("2026-12-24"), from: "m", to: "s", amount: 2000 });
  const after = addExpense(paid, { id: "e3", at: at("2026-12-26"), payer: "s", amount: 1000, note: "咖啡", split: { how: "equal", among: ["m", "j"] } });
  eq(plan(after, 3, gone, at("2026-12-26")), ["m 12-28 12-29", "j 12-23"], "paid since, and something new after that: a reminder of its own, told of again");
  const part = addTransfer(dinner, { id: "p1", at: at("2026-12-24"), from: "m", to: "s", amount: 500 });
  eq(plan(part, 3, gone, at("2026-12-26")), ["", "m 12-23, j 12-23"], "paid a part, and nothing new: they have had theirs");
}
eq(plan(dinner, 3, { m: { ...gone.m, no: at("2026-12-23", 11) } }, at("2026-12-24")), ["j 12-25 12-26", "m 12-23 no"], "an address there was no sending to: not tried again");
eq(plan(dinner, 3, afresh(gone), at("2026-12-30")), ["m 12-31 01-01, j 12-31 01-01", ""], "off, and on again: afresh");
eq(afresh({ m: { hand: 5, self: 7, told: 6, no: 8 }, j: { self: 7 }, w: { hand: 9 } }), { m: { hand: 5 }, w: { hand: 9 } }, "(only who was reminded by hand counts on)");

// ---------- 5. switched on: whom the page itself has told the account of ----------
{
  const now = at("2026-12-28", 15);
  const { coming } = autoplan(dinner, all(dinner), 3, {}, nextLook(now));
  const told = toldNow(coming, now);
  eq(told, ["m", "j"], "due already: the page names them, so no mail does");
  const marks = Object.fromEntries(told.map((id) => [id, { told: now }]));
  eq(plan(dinner, 3, marks, now), ["m told 12-29, j told 12-29", ""], "and they go the next day");
  const early = at("2026-12-28", 8);
  const marks8 = Object.fromEntries(toldNow(autoplan(dinner, all(dinner), 3, {}, nextLook(early)).coming, early).map((id) => [id, { told: early }]));
  eq(plan(dinner, 3, marks8, early), ["m told 12-29, j told 12-29", ""], "in the morning, before eleven: not the same day all the same");
  const soon = at("2026-12-22", 8);
  eq(toldNow(autoplan(dinner, all(dinner), 3, {}, nextLook(soon)).coming, soon), ["m", "j"], "due tomorrow: told by the page too");
  const before = at("2026-12-21");
  eq(toldNow(autoplan(dinner, all(dinner), 3, {}, nextLook(before)).coming, before), [], "due later than that: a mail tells of them, the day before");
}

// ---------- 6. day by day, as the server goes: a thousand made-up ledgers ----------
{
  let bad = "";
  const r = rng(1224);
  const pick = (n: number) => Math.floor(r() * n);
  for (let seed = 0; seed < 1000 && !bad; seed++) {
    let l = startLedger("ledger-01", "账", "CAD", ["s", "a", "b", "c"].map((id) => ({ id, name: id })));
    const start = d("2026-12-01");
    const days = 1 + pick(6);
    const marks: Marks = {};
    const sent: { who: string; day: number }[] = [];
    let n = 0;
    for (let day = start; day < start + 40 && !bad; day++) {
      const hour = (h: number) => day * 86_400_000 + (7 + h) * 3_600_000 + pick(3_000_000);
      const doing = (h: number) => {
        const now = hour(h);
        const x = pick(12);
        const who = ["a", "b", "c"][pick(3)];
        if (x === 0 || (day === start && h === 9)) l = addExpense(l, { id: `e${n++}`, at: now, payer: "s", amount: 300 + pick(9000), note: "", split: { how: "equal", among: ["s", "a", "b", "c"] } });
        if (x === 1) for (const o of all(l)) if (o.who.id === who) for (const s of o.steps) l = addTransfer(l, { id: `p${n++}`, at: now, from: s.from, to: s.to, amount: s.amount });
        if (x === 2 && all(l).some((o) => o.who.id === who)) marks[who] = { ...marks[who], hand: now };
      };
      doing(9);
      const now = autoTime(day) + 1000;
      for (const c of autoplan(l, all(l), days, marks, day).coming) {
        if (c.tell === null && c.day <= day) {
          const told = marks[c.who.id]?.told ?? 0;
          if (bcDay(told) >= day || !told) bad = `seed ${seed}: ${c.who.id} on ${on(day)} without a word the day before`;
          if (day - bcDay(Math.max(changedAt(l), marks[c.who.id]?.hand ?? 0)) < days) bad = `seed ${seed}: ${c.who.id} on ${on(day)}, too early`;
          const last = sent.filter((x) => x.who === c.who.id).at(-1);
          if (last && !l.entries.some((e) => e.kind === "transfer" && e.from === c.who.id && bcDay(e.at) >= last.day)) bad = `seed ${seed}: ${c.who.id} twice, ${on(last.day)} and ${on(day)}`;
          sent.push({ who: c.who.id, day });
          marks[c.who.id] = { ...marks[c.who.id], self: now };
        } else if (c.tell === day) marks[c.who.id] = { ...marks[c.who.id], told: now };
      }
      doing(15);
      doing(20);
    }
    if (!bad && seed % 100 === 0 && !sent.length) bad = `seed ${seed}: nothing ever went`;
    // left alone from here, whoever still owes has had theirs, or gets it
    const end = start + 40;
    for (let day = end; day < end + days + 3; day++) {
      for (const c of autoplan(l, all(l), days, marks, day).coming) marks[c.who.id] = { ...marks[c.who.id], ...(c.tell === null && c.day <= day ? { self: autoTime(day) } : c.tell === day ? { told: autoTime(day) } : {}) };
    }
    if (!bad && autoplan(l, all(l), days, marks, end + days + 3).coming.length) bad = `seed ${seed}: somebody is still waiting for theirs`;
  }
  eq(bad, "", "1,000 made-up ledgers, day by day: never untold, never early, never twice for the same, and everyone in the end");
}

// ---------- 7. what they say ----------
const now = at("2026-12-22", 11);
const [mei, jason] = all(dinner);
eq(
  mailOf({ ...reminderOf(dinner, mei, "s", "Steve", at("2026-12-23", 11), "zh"), from: "Steve", after: 3 }, "zh"),
  { subject: "圣诞大餐的账", text: "Hi 阿美，圣诞大餐的账还有 $20.00 没转给我，方便的时候转一下就好，谢谢！\n\n过了 3 天还没转，两清替 Steve 自动提醒一次。\n已经转了的话，直接回复告诉 Steve 一声就好。" },
  "the reminder: as one sent by hand, but for its end, which says it went by itself and what to do if they have paid",
);
eq(mailOf({ ...reminderOf(dinner, mei, "s", "Steve", now, "en"), from: "Steve", after: 1 }, "en").text.split("\n\n")[1], "It's been 1 day, so All Square on changle.ca sent this for Steve by itself, just once.\nAlready paid? Reply to this email and let Steve know.", "and in English");
ok(!mailOf({ ...reminderOf(dinner, mei, "s", "Steve", now, "zh"), from: "Steve" }, "zh").text.includes("自动"), "(one sent by hand says nothing of that)");
eq(
  comingMail(dinner, [mei, jason], "s", (m) => (m.id === "j" ? null : "mei@example.com"), now, "zh"),
  { subject: "圣诞大餐：明天自动提醒还没转的人", text: "明天（12月23日周三）上午 11 点，该自动提醒还没转的人了：\n\n阿美 $20.00，发到 mei@example.com\nJason $20.00（转给 你、小王），还没有邮箱，填上才发得出去\n\n谁已经转了，打开账本勾一下，就不发了。\n不想自动提醒了，在「结清」里关掉就行。" },
  "the day before, to the account: who, how much, to whom when it isn't all theirs, where the mail goes, and who has no email",
);
eq(
  comingMail(dinner, [jason], "s", () => "jason@example.com", now, "en"),
  { subject: "圣诞大餐: reminders go tomorrow", text: 'Tomorrow (Wed, Dec 23) at 11 am, whoever still hasn\'t paid gets a reminder:\n\nJason: $20.00 (to you, 小王), at jason@example.com\n\nIf someone has paid, open the ledger and tick them, and theirs won\'t go.\nTo stop these, turn them off under "Settle up".' },
  "and in English",
);
eq(comingMail(setLate(dinner, { days: 1, rate: 9, since: at("2026-12-20") }), [mei], "s", () => "mei@example.com", at("2026-12-31", 11), "zh").text.split("\n")[2], "阿美 $20.18，发到 mei@example.com", "with 利息 on, what they would pay that day; and over a new year");
ok(comingMail(dinner, [mei], "s", () => null, at("2026-12-31", 11), "zh").text.startsWith("明天（1月1日周五）"), "the first of January is tomorrow on the last of December, with no year to it");
{
  // the most it can be: a full ledger of long names and long addresses, the first of them with as many transfers each as a plan can have
  const long = (i: number) => `${"长".repeat(18)}${String(i).padStart(2, "0")}`;
  const big = startLedger("ledger-02", "字".repeat(LEDGER_NAME_MAX), "KRW", Array.from({ length: MAX_MEMBERS }, (_, i) => ({ id: `p${i}`, name: long(i) })));
  const everyone = big.members.slice(1).map((who, i) => ({ who, steps: Array.from({ length: i < 5 ? 3 : i < 12 ? 2 : 1 }, (_, k) => ({ from: who.id, to: `p${MAX_MEMBERS - 1 - k}`, amount: MAX_AMOUNT })) }));
  ok(everyone[0].steps.length === 3 && big.members.every((m) => m.name.length === NAME_MAX), "(names as long as they can be)");
  const email = `${"a".repeat(120 - "@example.com".length)}@example.com`;
  for (const lang of ["zh", "en"] as const) {
    for (const [what, emailOf] of [["no emails", () => null], ["long ones", () => email], ["short ones", () => "a@b.ca"]] as const) {
      const m = comingMail(big, everyone, "p0", emailOf, now, lang);
      const named = big.members.filter((x) => m.text.includes(`\n${x.name}`)).length;
      const more = Number((lang === "zh" ? /\n还有 (\d+) 个人\n/ : /\nand (\d+) more\n/).exec(m.text)?.[1] ?? 0);
      ok(m.text.length <= TEXT_MAX && m.subject.length <= SUBJECT_MAX && typeof cleanNotice({ app: "split", to: "self", by: "u1", lang, ...m }) !== "string" && named + more === everyone.length && named >= 7, `the longest there can be fits the mail door (${lang}, ${what}: ${m.text.length} characters, ${named} named and ${more} more)`);
    }
  }
}

// ---------- 8. the server's answer, read ----------
eq(asAuto({ days: 3, skip: ["m"], marks: { j: { hand: 5, self: 6, told: 4, no: 7, other: 1 }, w: {} } }), { days: 3, skip: ["m"], marks: { j: { hand: 5, self: 6, no: 7, told: 4 }, w: {} } }, "read as it is, and nothing that isn't it");
eq(asAuto({ days: null, skip: [], marks: {} }), { days: null, skip: [], marks: {} }, "off");
eq([asAuto(null), asAuto({ days: 0, skip: [], marks: {} }), asAuto({ days: 3, marks: {} }), asAuto({ days: 3, skip: [] })], [null, null, null, null], "anything else isn't an answer");
eq(asAuto({ days: 3, skip: ["m", 4], marks: { j: { hand: "5" }, w: 7 } }), { days: 3, skip: ["m"], marks: { j: {} } }, "what is damaged in one is left out");

console.log(failed ? `\n${failed} failure(s)` : "\nall passed");
if (failed) process.exit(1);
