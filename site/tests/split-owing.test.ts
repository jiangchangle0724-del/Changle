/**
 * 提醒还没转的人 (src/split/owing.ts; what the page shows and the server mails): who there is to remind, for whoever started the
 * ledger and for anyone else, and what each of them is told. Run with `npx tsx tests/split-owing.test.ts`.
 */
import { bcDay, settlement, type Ledger } from "../src/split/core";
import { dueNow } from "../src/split/interest";
import { askText } from "../src/split/lines";
import { addExpense, addTransfer, setLate, startLedger } from "../src/split/ops";
import { leftOf, owingMe, reminderOf, stillOwing } from "../src/split/owing";
import { mailOf, mailsAgain, reminderText } from "../src/split/remind";
import { asRemindedAll } from "../src/split/shape";
import { TEXT_MAX } from "../worker/notice";
import { randomLedger, rng } from "./split/ledgers";

let failed = 0;
function ok(cond: unknown, msg: string) {
  if (cond) console.log("ok  ", msg);
  else {
    failed++;
    console.log("FAIL", msg);
  }
}
const eq = (got: unknown, want: unknown, msg: string) => ok(JSON.stringify(got) === JSON.stringify(want), JSON.stringify(got) === JSON.stringify(want) ? msg : `${msg}\n     got  ${JSON.stringify(got)}\n     want ${JSON.stringify(want)}`);

/** A moment in B.C.: its day and hour there (UTC-7). */
const at = (day: string, hour = 12) => Date.parse(`${day}T${String(hour).padStart(2, "0")}:00:00-07:00`);
const now = at("2026-12-24");
// 阿美 owes Steve $20; Jason owes Steve $10 and 小王 $10
let dinner = startLedger("dinner-01", "圣诞大餐", "CAD", [["s", "Steve"], ["w", "小王"], ["m", "阿美"], ["j", "Jason"]].map(([id, name]) => ({ id, name })));
dinner = { ...dinner, members: dinner.members.map((m) => (m.id === "w" ? { ...m, pay: "wang@example.com" } : m)) };
dinner = addExpense(dinner, { id: "e1", at: at("2026-12-20"), payer: "s", amount: 4000, note: "火锅", split: { how: "equal", among: ["s", "w", "m", "j"] } });
dinner = addExpense(dinner, { id: "e2", at: at("2026-12-20"), payer: "w", amount: 2000, note: "蛋糕", split: { how: "equal", among: ["m", "j"] } });
const who = (l: Ledger, me: string | undefined, everyone: boolean) => stillOwing(l, me, everyone).map((o) => `${o.who.id}:${o.steps.map((s) => `${s.to}${s.amount}`).join("+")}`).join(" ");

// ---------- 1. whom ----------
eq(who(dinner, "s", true), "m:s2000 j:s1000+w1000", "whoever started it: everyone who hasn't paid, each with all of theirs");
eq([who(dinner, "s", false), who(dinner, "w", false), who(dinner, "m", false)], ["m:s2000 j:s1000", "j:w1000", ""], "anyone else: those who owe them, and that part only");
eq(who(dinner, "w", true), "j:w1000+s1000 m:s2000", "what is due to me first, on each and in the order");
eq(who(dinner, "m", true), "j:s1000+w1000", "never what I have to pay myself");
const paid = addTransfer(dinner, { id: "p1", at: now, from: "j", to: "s", amount: 1000 });
eq([who(paid, "s", true), who(paid, "s", false)], ["m:s2000 j:w1000", "m:s2000"], "a transfer made is left out; what else they have isn't");
eq(who(addTransfer(addTransfer(paid, { id: "p2", at: now, from: "j", to: "w", amount: 1000 }), { id: "p3", at: now, from: "m", to: "s", amount: 2000 }), "s", true), "", "all paid: nobody");
eq(who(startLedger("empty-0001", "空的", "CAD", dinner.members), "s", true), "", "nothing spent: nobody");

// ---------- 2. 都转给一个人: whoever collects passes it on once they have it ----------
const hub = { ...dinner, hub: "w" };
eq(settlement(hub).steps.map((s) => `${s.from}${s.to}${s.amount}`), ["ws3000", "mw2000", "jw2000"], "(through 小王: he pays Steve on, and everyone pays him)");
eq([who(hub, "s", true), who(hub, "s", false)], ["m:w2000 j:w2000", ""], "he isn't chased for what is still to come to him");
eq(owingMe(hub, "s").map((o) => o.who.id), ["w"], "(asked about him alone, from his own transfer, he can be)");
const one = addTransfer(hub, { id: "h1", at: now, from: "m", to: "w", amount: 2000 });
eq(who(one, "s", true), "j:w2000", "one still to pay him: not yet");
const all = addTransfer(one, { id: "h2", at: now, from: "j", to: "w", amount: 2000 });
eq([who(all, "s", true), who(all, "s", false)], ["w:s3000", "w:s3000"], "everyone has paid him: now it is his turn");
eq(who({ ...dinner, hub: "s" }, "s", false), "m:s2000 j:s2000", "through me: everyone pays me, minus what 小王 is owed");

// ---------- 3. what each is told ----------
const [mei, jason] = stillOwing(dinner, "s", true);
eq(reminderText(reminderOf(dinner, mei, "s", "Steve", now, "zh"), "zh"), "Hi 阿美，圣诞大餐的账还有 $20.00 没转给我，方便的时候转一下就好，谢谢！", "one transfer, to me: as a reminder always reads");
eq(
  mailOf({ ...reminderOf(dinner, jason, "s", "Steve", now, "zh"), from: "Steve" }, "zh").text.split("\n"),
  ["Hi Jason，圣诞大餐的账还有 2 笔没转，一共 $20.00，方便的时候转一下就好，谢谢！", "转给 Steve $10.00", "转给 小王 $10.00（收款方式：wang@example.com）", "", "这封邮件是 Steve 用 changle.ca 的两清发给你的，直接回复就能联系到 Steve。"],
  "two: how many and how much in all, then each with whom it is for and how they take it",
);
eq(
  reminderText(reminderOf(paid, stillOwing(paid, "s", true)[1], "s", "Steve", now, "zh"), "zh").split("\n"),
  ["Hi Jason，圣诞大餐的账还有 $10.00 没转给 小王，方便的时候转一下就好，谢谢！", "小王的收款方式：wang@example.com"],
  "one, to somebody else: to whom, and how they take it",
);
eq(
  reminderText(reminderOf(paid, stillOwing(paid, "s", true)[1], "s", "Steve", now, "en"), "en").split("\n"),
  ["Hi Jason, a friendly reminder about 圣诞大餐: $10.00 still to send to 小王, whenever it suits you. Thanks!", "Pay 小王 at wang@example.com"],
  "and in English",
);

// (the longest there can be: thirty people with the longest names and 收款方式, one of them owing 10, 11 or all of the others)
const long = (n: number) => {
  const members = Array.from({ length: 30 }, (_, i) => ({ id: `p${i}`, name: `${i} ${"长".repeat(20)}`.slice(0, 20), pay: `${i} ${"p".repeat(80)}`.slice(0, 80) }));
  let l: Ledger = { ...startLedger("long-00001", "很".repeat(30), "CAD", members), members };
  for (let i = 1; i <= n; i++) l = addExpense(l, { id: `e${i}`, at: now, payer: `p${i}`, amount: 99_999_999, note: "", split: { how: "equal", among: ["p0"] } });
  const [o] = stillOwing(setLate(l, { days: 1, rate: 9, since: at("2026-01-01") }), "p1", true);
  return { steps: o.steps.length, longest: Math.max(...(["zh", "en"] as const).map((lang) => mailOf({ ...reminderOf(l, o, "p1", members[1].name, now, lang), from: members[1].name }, lang).text.length)), pays: mailOf({ ...reminderOf(l, o, "p1", members[1].name, now, "zh"), from: "x" }, "zh").text.includes("收款方式") };
};
const longest = [10, 11, 29].map(long);
ok(longest.every((x, i) => x.steps === [10, 11, 29][i] && x.longest <= TEXT_MAX && x.pays === (x.steps <= 10)), `the longest mail there can be still goes through the site's door (${longest.map((x) => `${x.steps}: ${x.longest}`).join(", ")} of ${TEXT_MAX})`);

// ---------- 4. with interest ----------
const late = setLate(dinner, { days: 3, rate: 9, since: at("2026-12-20") });
const later = at("2027-01-02");
const [lateMei, lateJason] = stillOwing(late, "s", true);
eq(leftOf(late, lateJason, later), lateJason.steps.reduce((n, s) => n + dueNow(late, s, later), 0), "what is left is what the list says, interest and all");
ok(reminderText(reminderOf(late, mei, "s", "Steve", now, "zh"), "zh").split("\n")[1].startsWith("最晚 12月23日") === false && bcDay(now) > bcDay(at("2026-12-23")), "(a day late already)");
const lines = reminderText(reminderOf(late, lateJason, "s", "Steve", later, "zh"), "zh").split("\n");
ok(lines[0].includes("一共 $20.18") && lines[1] === "转给 Steve $10.09" && lines[3].startsWith("里面有利息 $0.18（晚了 10 天）"), `ten days late: the interest of both in one line (${lines.join(" / ")})`);
ok(reminderText(reminderOf(late, lateMei, "s", "Steve", later, "zh"), "zh").includes("$20.18"), "and one transfer has its own");

// ---------- 5. the same, once, for the group chat ----------
eq(
  askText(dinner, stillOwing(dinner, "s", true).flatMap((o) => o.steps), "zh", now, "https://changle.ca/split/x#v=y").split("\n"),
  ["圣诞大餐的账，还有 3 笔没转：", "阿美 给 Steve $20.00", "Jason 给 Steve $10.00", "Jason 给 小王 $10.00", "小王的收款方式：wang@example.com", "方便的时候转一下就好，谢谢大家！", "账目在这里：https://changle.ca/split/x#v=y"],
  "each transfer still to be made, how those to be paid take money, and where to look",
);
eq(askText(paid, stillOwing(paid, "w", false).flatMap((o) => o.steps), "en", now, null).split("\n"), ["圣诞大餐: 1 transfer still to make", "Jason pays 小王 $10.00", "Pay 小王 at wang@example.com", "Whenever it suits you. Thanks, everyone!"], "one, in English, with no link");
ok(askText(late, lateJason.steps, "zh", later, null).includes("（含利息 $0.09）") && askText(late, lateJason.steps, "zh", later, null).includes("每天加 0.09%"), "with interest: how much of it is, and the rule");

// ---------- 6. whatever the ledger ----------
const random = rng(20261224);
let asked = 0;
let wrong = "";
for (let i = 0; i < 3000; i++) {
  let l = randomLedger(random);
  if (random() < 0.5) l = { ...l, hub: l.members[Math.floor(random() * l.members.length)].id };
  const me = l.members[Math.floor(random() * l.members.length)].id;
  const left = settlement(l).steps.filter((s) => !s.paid);
  for (const everyone of [true, false]) {
    const list = stillOwing(l, me, everyone);
    const steps = list.flatMap((o) => o.steps);
    asked += steps.length;
    const fine =
      new Set(list.map((o) => o.who.id)).size === list.length &&
      steps.every((s) => left.includes(s) || left.some((x) => x.from === s.from && x.to === s.to && x.amount === s.amount)) &&
      list.every((o) => o.who.id !== me && o.steps.length > 0 && o.steps.every((s) => s.from === o.who.id && (everyone || s.to === me))) &&
      left.filter((s) => s.from !== me && (everyone || s.to === me) && !steps.some((x) => x.from === s.from && x.to === s.to)).every((s) => s.from === l.hub && left.some((x) => x.to === l.hub));
    if (!fine) wrong ||= `${JSON.stringify(l)} for ${me}, ${everyone}`;
  }
}
ok(!wrong && asked > 1000, `in 6000 made-up cases (${asked} transfers): everybody once, only what is still to be made, nobody missing but one who is collecting ${wrong}`);

// ---------- 7. what came of each, as the phone reads it ----------
eq([asRemindedAll({ reminded: { m: "sent", j: "again", x: "odd" } }), asRemindedAll({ reminded: {} }), asRemindedAll({ sent: true }), asRemindedAll(null)], [{ came: { m: "sent", j: "again" } }, { came: {} }, null, null], "read by person; anything it doesn't know is left out");
eq([asRemindedAll({ reminded: { m: "today" }, in: 60_000 }, 1000), asRemindedAll({ reminded: { m: "today" }, in: -1 }, 1000), asRemindedAll({ reminded: { m: "today" }, in: "soon" }, 1000)], [{ came: { m: "today" }, more: 61_000 }, { came: { m: "today" } }, { came: { m: "today" } }], "with no mails left, when there are more, by this phone's clock");
{
  const at = (time: string) => Date.parse(`2026-12-31T${time}Z`);
  eq([mailsAgain(at("05:24:01"), at("05:00:00")), mailsAgain(at("05:25:00"), at("05:00:00")), mailsAgain(undefined, at("05:00:00"))], [at("05:25:00"), at("05:25:00"), Date.parse("2027-01-01T00:00:00Z")], "said to the five minutes after it; without the server's word, as the mail service's day turns");
}

console.log(failed ? `\n${failed} failed` : "\nall passed");
process.exit(failed ? 1 : 0);
