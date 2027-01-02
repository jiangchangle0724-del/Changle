/*
 * 两清's screens, the parts of them that are rules and not pictures (src/split/, outside core/).
 * Run with `npx tsx tests/split-screens.test.ts`
 *  1. The keypad: what the amount reads after each key, and what a typed field lets through.
 *  2. Money as it is written for a person to read.
 *  3. 记一笔 while it is filled in: a draft, the three ways of sharing, moving between them;
 *     and paid in another currency: the rate it starts with, what it comes to, what is kept.
 *  4. What can be done to a ledger: every change, and every change that is refused.
 *  5. The plan's example weekend, recorded the way the screens record it, and the lines they say.
 *  6. What is kept on the phone, and what the server answers, however either comes back.
 *  7. What the screens say about the server: nothing while in step, and what didn't stick by name.
 *  8. An invitation: the link, the key in it, what is pasted into the chat, the code to scan.
 *  9. Words: both languages for every one, the same blanks in each, none left unused.
 * 10. The screens write nothing of their own: tokens only, and no words outside the table. The
 *     site's sign-in is read by the name the site keeps it under.
 * 11. On the Tools tab: its card, robots.txt and the sitemap; nothing else names it.
 * 12. The ledger's record (改动记录): every kind of line, who and when, what an edit changed, and
 *     what a line offers (an expense changed back, or brought back within 30 days).
 * 13. The 结清图: what the picture of the plan says, when it is out of date, and what the phone
 *     keeps of it.
 * 14. 导出账目: the ledger as CSV, each person's column adding up to where they stand.
 * 15. Receipt photos: how small a photo is made, how its room is said, why one didn't go.
 */
import QRCode from "qrcode";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { alongside, balances, convert, expensesOf, isRate, ITEM_NAME_MAX, itemPortions, MAX_AMOUNT, MAX_ITEMS, MAX_MEMBERS, MAX_PORTION, nextRot, portions, settlement, sinceSquare, spent, toMinor, fromMinor, transfersOf, type Decimals, type Expense, type Item, type Ledger, type Split } from "../src/split/core";
import { abroad, amountOf, blankDraft, draftOf, draftProblem, extrasOf, extrasOver, mostPaid, paidOf, payersOf, payersProblem, payIn, rated, readInto, saying, shareBy, sharers, splitOf, withSaid, type Draft } from "../src/split/draft";
import { readSentence } from "../src/split/sentence";
import { brief, currencyName, dayBefore, decimalsOf, localDay, money, signedMoney, signOf, typed } from "../src/split/format";
import { asAmountText, keyed, MAX_TERMS, pickAmount, press, there, totalOf, type Key, type Typing } from "../src/split/input";
import { inviteLink, inviteText, keyFrom, qrPath, viewKeyFrom, viewKeyOf, viewLink, viewText } from "../src/split/invite";
import { fromLegacyHash, parse, pathOf } from "../src/router";
import { applyChange, type Change, type Sent } from "../src/split/changes";
import { aroundLine, calledOf, byDay, CATEGORY_WORD, dayLabel, extrasText, lostLine, mine, nameFor, paidBy, paysLine, personLine, personStands, planText, saidParts, sharedHow, spentOn, standing, summaryLines, syncLine, transferLine } from "../src/split/lines";
import { inLedger, summaryOf } from "../src/split/summary";
import { addExpense, addMember, addTransfer, editExpense, inAnyEntry, LEDGER_NAME_MAX, NAME_MAX, nameTaken, NOTE_MAX, paidId, putBack, removeMember, renameLedger, renameMember, startLedger, takeOut, tidy } from "../src/split/ops";
import { asRateText, lastPaidIn, paidInOf, rateText, RECENT, settled, startingRate, todaysRate } from "../src/split/rates";
import { SESSION_KEY } from "../src/split/net";
import { historyOf, RESTORE_DAYS, whenInLine, whenText, type Logged } from "../src/split/history";
import { dayText, gathered, isStale, pictureOf, POSTER_URL, stepsPrint, type Made, type Picture } from "../src/split/picture";
import { FACE_GELS } from "../src/split/paint";
import { momentOf } from "../src/split/moment";
import { ticketOf } from "../src/split/ticket";
import { mineFirst, pictured } from "../src/split/Flow";
import { GRAPH, graphOf, nameUnder, nameWide } from "../src/split/graph";
import { nextPayer } from "../src/split/next";
import { SAMPLE_ME, sampleLedger } from "../src/split/sample";
import { DAYS_SHOWN, inTeas, reviewOf, reviewPicture } from "../src/split/review";
import { csvOf } from "../src/split/csv";
import { datedName } from "../src/split/share";
import { markOf, peopleOf, tonesOf, TONES } from "../src/split/people";
import { CATEGORIES, isCategory } from "../src/split/categories";
import { byKind, categoryOf, guessed } from "../src/split/kinds";
import { bare as bareText, matches, sumOf } from "../src/split/search";
import { fitWithin, megabytes, PHOTO_EDGE, QUOTA, receiptsLeft, TROUBLE_WORD, troubleOf, type PhotoTrouble } from "../src/split/photos";
import { emailFor } from "../src/split/mailbook";
import { asDone, asItemsReply, asMine, asPushed, asReadReply, asReminded, asSince, asSnapshot, asBook, asThanking, asThanks } from "../src/split/shape";
import { holders, linesOf, progressOf, withPortion } from "../src/split/items";
import { addressOf, contactOf, dialOf, isEmail, isPhone, keepContact, mailHref, mailOf, markReminded, remindedAt, reminderText, signedBy, smsHref, thanksOf, tidyEmail } from "../src/split/remind";
import { newId, newKey, parseSaved } from "../src/split/store";
import { hold, shown, type Held } from "../src/split/sync";
import { listed } from "../src/split/syncing";
import { WORLDS } from "../src/split/worlds";
import { joinBill, sameBill, saidOf, twinIn, twinsOf, type Said } from "../src/split/twins";
import { say, W, type Word } from "../src/split/words";
import { workedOut } from "../src/split/worked";
import { CURRENCIES } from "../src/tools/money";
import { randomLedger, rng } from "./split/ledgers";

let failed = 0;
function ok(cond: unknown, msg: string) {
  if (cond) console.log("ok  ", msg);
  else {
    failed++;
    console.log("FAIL", msg);
  }
}
const eq = (got: unknown, want: unknown, msg: string) => {
  const g = JSON.stringify(got);
  const w = JSON.stringify(want);
  ok(g === w, `${msg} → ${g}${g === w ? "" : `, wanted ${w}`}`);
};
/** A person's statement: every bill they are in on, and every transfer, as 怎么算出来的 has them (worked.ts). */
const statementOf = (l: Ledger, id: string) => {
  const w = workedOut(l, id, true);
  return { expenses: w.people.flatMap((p) => p.lines), transfers: w.transfers.map((x) => x.t) };
};

// ---------- 1. the keypad ----------
/** Keys pressed one after another; "<" is the delete key. */
const keys = (pressed: string, decimals: Decimals, from = "") => [...pressed].reduce((text, k) => press(text, (k === "<" ? "back" : k) as Key, decimals), from);
eq(keys("186", 2), "186", "1 8 6");
eq(keys("81.50", 2), "81.50", "8 1 . 5 0");
eq(keys("81.505", 2), "81.50", "a third decimal doesn't go in");
eq(keys(".5", 2), "0.5", "the point first reads 0.");
eq(keys("1..5", 2), "1.5", "a second point does nothing");
eq(keys("007", 2), "7", "zeros don't pile up in front");
eq(keys("0.07", 2), "0.07", "but 0.07 is typed as it reads");
eq(keys("123456789", 2), "12345678", "eight digits before the point, for dollars");
eq(keys("99999999.99", 2), "99999999.99", "the most an entry can be, typed whole");
eq(toMinor(keys("99999999.99", 2), 2), MAX_AMOUNT, "and that is exactly the most an entry can be");
eq(keys("3000.5", 0), "30005", "yen has no point: the key does nothing");
eq(keys("12345678901", 0), "1234567890", "ten digits of yen");
eq(toMinor(keys("9999999999", 0), 0), MAX_AMOUNT, "the most an entry can be, in yen");
eq(keys("12<", 2), "1", "delete takes the last digit");
eq(keys("1.<", 2), "1", "or the point");
eq(keys("<", 2), "", "and does nothing to nothing");
eq(keys("5", 2, "81.50"), "81.50", "an amount opened to change it, already at its cents, takes no more digits until one is deleted");
{
  // whatever is pressed, what the screen holds is an amount or on its way to one, never past the most
  const all = ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9", ".", "back"] as Key[];
  let bad = "";
  for (const decimals of [0, 2] as const) {
    const r = rng(decimals + 7);
    for (let run = 0; run < 2000 && !bad; run++) {
      let text = "";
      for (let i = 0; i < 24; i++) {
        text = press(text, all[Math.floor(r() * (r() < 0.2 ? 12 : 11))], decimals);
        const n = toMinor(text, decimals);
        const shaped = decimals ? /^$|^(0|[1-9]\d{0,7})(\.\d{0,2})?$/.test(text) : /^$|^(0|[1-9]\d{0,9})$/.test(text);
        if (!shaped || (text !== "" && (n === null || n > MAX_AMOUNT))) bad = `${JSON.stringify(text)} with ${decimals} decimals`;
      }
    }
  }
  ok(!bad, `4,000 runs of random keys never leave anything but an amount on the screen${bad ? ` (found ${bad})` : ""}`);
}
// the keypad's + (2026-11-26): amounts typed one after another come to their sum
eq([keys("12.50+8.75", 2), totalOf(keys("12.50+8.75", 2), 2)], ["12.50+8.75", "21.25"], "12.50 + 8.75: typed as it reads, and comes to 21.25");
eq([keys("12+8", 2), totalOf("12+8", 2), totalOf("12.5+0.5", 2), totalOf("12.5", 2)], ["12+8", "20", "13", "12.5"], "whole dollars come to whole dollars; with no + the text is itself");
eq([keys("12+", 2), totalOf("12+", 2)], ["12+", "12"], "a + with nothing after it yet: what is before it");
eq([keys("+", 2), keys("0+", 2), keys("0.+", 2), keys("12++", 2), keys("12.+", 2)], ["", "0", "0.", "12+", "12+"], "no + before an amount, after nothing but zero, or twice; a point left hanging comes off");
eq([keys("12+5<", 2), keys("12+5<<", 2), keys("12+5<<<", 2)], ["12+", "12", "1"], "delete takes the last amount's digits, then the +, then the first amount's");
eq([keys("12+.5", 2), totalOf("12+0.5", 2), keys("12+1.505", 2)], ["12+0.5", "12.50", "12+1.50"], "each amount by an amount's own rules: the point first reads 0., no third decimal");
eq([keys("3000+500", 0), totalOf("3000+500", 0), keys("30.5+5", 0)], ["3000+500", "3500", "305+5"], "in yen: whole yen, and no point");
eq([keys("99999999+1", 2), keys("99999998+1", 2), totalOf("99999998+1", 2)], ["99999999+", "99999998+1", "99999999"], "a sum never comes to more than an entry can be: the key that would take it past does nothing");
eq([MAX_TERMS, keys("1+".repeat(25) + "1", 2).split("+").length, keys("1+".repeat(25) + "1", 2).endsWith("+1111111")], [20, 20, true], "at most 20 amounts in one sum: a + after the twentieth does nothing, and the digits go on into it");
{
  // whatever is pressed with the +, the screen holds amounts with a + between them, and they never come to more than the most
  const all = ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9", ".", "back", "+"] as Key[];
  let bad = "";
  for (const decimals of [0, 2] as const) {
    const r = rng(decimals + 11);
    for (let run = 0; run < 2000 && !bad; run++) {
      let text = "";
      for (let i = 0; i < 40; i++) {
        text = press(text, all[Math.floor(r() * 13)], decimals);
        const terms = text.split("+");
        const term = decimals ? /^(0|[1-9]\d{0,7})(\.\d{0,2})?$/ : /^(0|[1-9]\d{0,9})$/;
        const shaped = text === "" || (terms.slice(0, -1).every((t) => term.test(t) && /[1-9]/.test(t) && !t.endsWith(".")) && (terms[terms.length - 1] === "" ? terms.length > 1 : term.test(terms[terms.length - 1])));
        const sum = terms.reduce((a, t) => a + (t ? toMinor(t, decimals) ?? NaN : 0), 0);
        if (!shaped || terms.length > MAX_TERMS || !(sum <= MAX_AMOUNT) || toMinor(totalOf(text, decimals) || "0", decimals) !== sum) bad = `${JSON.stringify(text)} with ${decimals} decimals`;
      }
    }
  }
  ok(!bad, `4,000 runs of random keys with the + leave amounts with a + between them, never past the most, and totalOf is what they come to${bad ? ` (found ${bad})` : ""}`);
}
eq(asAmountText("12.50", 2), "12.50", "a typed field takes an amount as it is");
eq(asAmountText("12,5", 2), "12.5", "a comma is the point (a French keyboard's number pad)");
eq(asAmountText("12。50", 2), "12.50", "so is a Chinese full stop");
eq(asAmountText("$1 2a3", 2), "123", "anything that isn't a digit or the point is dropped");
eq(asAmountText("1.2.3", 2), "1.23", "one point");
eq(asAmountText("12.5", 0), "125", "no point for yen");
eq(asAmountText("0012.345", 2), "12.34", "and the keypad's rules all the same");

// ----- the keys on an amount that was there already (a receipt's, a saved expense's), or is picked -----
{
  // (one character a key: < deletes, _ is delete going on by itself, * taps the amount)
  const on = (d: Typing, pressed: string, decimals: Decimals = 2) => [...pressed].reduce((x, k) => (k === "*" ? pickAmount(x, !x.pad?.picked) : keyed(x, (k === "<" || k === "_" ? "back" : k) as Key, decimals, k === "_")), d);
  const reads = (d: Typing, pressed: string, decimals: Decimals = 2) => {
    const x = on(d, pressed, decimals);
    return x.terms ?? x.text;
  };
  const receipt = there({ text: "128.46" });
  const hand = (text: string): Typing => ({ text });
  eq(there(hand("")), { text: "" }, "nothing there is nothing there");
  eq([reads(receipt, "1"), reads(receipt, "130.5"), reads(receipt, "0")], ["1", "130.5", "0"], "a receipt's amount, with its cents: a digit takes its place, and the next ones go on from that");
  eq([reads(receipt, "."), reads(receipt, ".5")], ["0.", "0.5"], "so does the point, where it can't go on from it");
  eq([reads(there(hand("86")), ".5"), reads(there(hand("86")), "9")], ["86.5", "9"], "on $86 said in a sentence the point goes on from it; a digit takes its place");
  eq([reads(receipt, "<"), reads(receipt, "<9"), reads(receipt, "<<<<<<"), reads(receipt, "<<<<<<<5<")], ["128.4", "128.49", "", ""], "delete takes off its last digit as ever, down to nothing, and it stays gone");
  eq([reads(receipt, "+"), reads(receipt, "+5"), on(receipt, "+5").text], ["128.46+", "128.46+5", "133.46"], "+ goes on from it");
  eq([reads(receipt, "5<"), reads(receipt, "13<<"), reads(receipt, "13<<9"), on(receipt, "5<").pad], ["128.46", "128.46", "9", { there: true }], "typed over by a slip and deleted again: it is back, and as it was");
  eq([reads(receipt, "13__"), reads(receipt, "13__<"), reads(receipt, "13___7<")], ["", "", ""], "delete held down empties it, and it stays empty");
  eq([reads(receipt, "+<"), reads(receipt, "+<9"), reads(receipt, "+5<<9"), reads(receipt, "+5<<<")], ["128.46", "9", "9", "128.4"], "a + taken back: it is there as it was");
  eq([reads(receipt, "*5"), reads(receipt, "*<"), reads(receipt, "*<<"), reads(receipt, "*<5<"), reads(receipt, "*+2"), reads(receipt, "**<")], ["5", "", "", "", "128.46+2", "128.4"], "picked: a digit takes its place, delete takes all of it for good, + goes on; let go again, it is as it was");
  eq([reads(hand("86.4"), "*5"), reads(hand("86.4"), "*.5"), reads(hand("86.4"), "*5<"), reads(hand("86.4"), "**0"), reads(hand("86.4"), "*<")], ["5", "0.5", "86.4", "86.40", ""], "an amount typed here, picked: the same, and let go it is typed on");
  eq(pickAmount(hand(""), true), { text: "" }, "there is nothing to pick before there is an amount");
  const full = hand("86.40");
  ok((["0", "5", "."] as Key[]).every((k) => keyed(full, k, 2) === full) && keyed(hand(""), "back", 2).text === "", "a digit after the cents of an amount typed here has nowhere to go: the very same draft comes back, for the screen to say so");
  const empty = hand("");
  ok(keyed(empty, "back", 2) === empty && keyed(empty, "+", 2) === empty && keyed(there(hand("3200")), ".", 0).text === "3200", "nor has delete or + on nothing, or the point in yen");
  eq([reads(there(hand("1200")), "12000", 0), reads(there(hand("1200")), "12005", 0)], ["12000", "12005"], "typing over it what it already said is typing all the same: the next digit goes on");
  const sum = there({ text: "20", terms: "12+8" });
  eq([reads(sum, "+1"), reads(sum, "5"), reads(sum, "5<"), reads(sum, "<")], ["12+8+1", "5", "12+8", "12+"], "a sum that was there: the same, as the sum it is");
  // what is typed here is as the keypad's own rules have it, whatever the keys; and wherever it starts, it always reads as an amount
  const r = rng(20270101);
  const all: Key[] = ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9", ".", "+", "back"];
  let bad = "";
  for (let i = 0; i < 4000 && !bad; i++) {
    const decimals: Decimals = r() < 0.7 ? 2 : 0;
    const starts = decimals ? ["128.46", "86", "0.05", "99999999.99"] : ["3200", "9999999999", "5"];
    const given = r() < 0.5;
    let x: Typing = given ? there({ text: starts[Math.floor(r() * starts.length)] }) : { text: "" };
    let plain = "";
    for (let j = 0; j < 14 && !bad; j++) {
      const k = all[Math.floor(r() * all.length)];
      if (given && r() < 0.15) x = pickAmount(x, !x.pad?.picked);
      const next = keyed(x, k, decimals, r() < 0.3);
      if (!given) plain = press(plain, k, decimals);
      const now = next.terms ?? next.text;
      if (!given && now !== plain) bad = `${plain} on the keypad, ${now} here`;
      else if (!/^(\d*(\.\d{0,2})?)(\+\d*(\.\d{0,2})?)*$/.test(now) || totalOf(now, decimals) !== next.text) bad = `${JSON.stringify(x)} and ${k}: ${JSON.stringify(next)}`;
      else if (given && /^[0-9]$/.test(k) && (x.pad?.there || x.pad?.picked) && now !== k) bad = `${JSON.stringify(x)} and ${k}: ${now}, not ${k}`;
      else if (next === x && k !== "back" && k !== "+" && x.pad?.there && k !== ".") bad = `${k} did nothing to ${JSON.stringify(x)}`;
      x = next;
    }
  }
  ok(!bad, `4,000 times any fourteen keys: typed here, just what the keypad's rules say; on one that was there, a digit always does something${bad ? ` (${bad})` : ""}`);
}

// ---------- 2. money for a person to read ----------
eq(money(4250, "CAD", "zh"), "$42.50", "4250 cents");
eq(money(-4250, "CAD", "zh"), "$42.50", "never a minus: the words beside it say who owes whom");
eq(money(123456789, "CAD", "en"), "$1,234,567.89", "digits in threes");
eq(money(123456789, "CAD", "zh"), "$1,234,567.89", "in Chinese too");
eq(money(0, "CAD", "en"), "$0.00", "nothing");
eq([brief(4250, "CAD", "zh"), brief(-123456, "CAD", "en"), brief(333333266700, "CNY", "zh"), brief(3333332667, "JPY", "zh"), brief(-3333332667, "JPY", "en")], ["$42.50", "$1,234.56", "¥33.3亿", "JP¥33.3亿", "JP¥3.3B"], "under a face: written out while there is room, rounded past that");
eq(money(5, "CAD", "en"), "$0.05", "five cents");
eq(money(3000, "JPY", "zh"), "JP¥3,000", "yen has no decimals");
eq(money(MAX_AMOUNT, "JPY", "en"), "JP¥9,999,999,999", "the most an entry can be, in yen");
eq(money(MAX_AMOUNT, "CAD", "en"), "$99,999,999.99", "and in dollars");
eq(money(MAX_AMOUNT * 30, "CAD", "en"), "$2,999,999,999.70", "a balance past what one entry can be still reads right");
eq(money(150, "XYZ", "en"), "XYZ 1.50", "a currency the site doesn't know stands for itself, in cents");
eq([typed("", "CAD", "zh"), typed("1234", "CAD", "zh"), typed("1234.", "CAD", "zh"), typed("1234.5", "CAD", "zh"), typed("0.05", "CAD", "zh")], ["$0", "$1,234", "$1,234.", "$1,234.5", "$0.05"], "while typing, exactly as far as it has been typed");
eq(typed("3000", "JPY", "en"), "JP¥3,000", "yen while typing");
eq([decimalsOf("CAD"), decimalsOf("JPY"), decimalsOf("KRW"), decimalsOf("???")], [2, 0, 0, 2], "decimals by currency");
eq([currencyName("CAD", "zh"), currencyName("CAD", "en"), currencyName("???", "en")], ["加元", "Canadian dollar", "???"], "a currency's name");
{
  // 复制金额 copies the amount with everything but digits and the point taken off: that must be the amount itself
  const r = rng(11);
  let bad = "";
  for (const c of CURRENCIES) {
    ok(!/[0-9.]/.test(signOf(c.code)), `${c.code}'s sign (${signOf(c.code)}) has no digit or point in it`);
    for (let i = 0; i < 300 && !bad; i++) {
      const n = Math.floor(r() * (i % 3 ? 1_000_000 : MAX_AMOUNT)) + 1;
      for (const lang of ["zh", "en"] as const) if (money(n, c.code, lang).replace(/[^0-9.]/g, "") !== fromMinor(n, decimalsOf(c.code))) bad = `${c.code} ${n}`;
    }
  }
  ok(!bad, `in all ${CURRENCIES.length} currencies, an amount with its sign and commas taken off is the amount${bad ? ` (not ${bad})` : ""}`);
}

// ---------- 3. 记一笔 while it is filled in ----------
const five: Ledger = startLedger("L", "惠斯勒周末", "CAD", [
  { id: "s", name: "Steve" },
  { id: "w", name: "小王" },
  { id: "m", name: "阿美" },
  { id: "j", name: "Jason" },
  { id: "l", name: "小李" },
]);
const roster = five.members.map((x) => x.id);
/** The moment the drafts here are made at. */
const NOW = Date.UTC(2026, 10, 13, 19, 0);
{
  eq(parse("/split/sample", ""), { kind: "split", id: "sample" }, "the example has its own address");
  eq(parse("/split/learn", ""), { kind: "split", id: "learn" }, "and so has the lesson on it");
  const now = new Date(2026, 2, 9, 0, 0).getTime();
  const today = localDay(now);
  for (const lang of ["zh", "en"] as const) {
    const trip = sampleLedger("sample", lang, now);
    const expenses = expensesOf(trip);
    const plan = settlement(trip);
    eq(trip.name, lang === "zh" ? "惠斯勒周末" : "Whistler weekend", "the example weekend in this language");
    eq(trip.members.map((m) => m.id), roster, "you and the same four friends");
    if (lang === "zh") eq(trip.members, five.members, "the example uses the cast of the original weekend");
    eq([...new Set(expenses.map((e) => e.category))].sort(), ["food", "fun", "groceries", "lodging", "transport"], "the five kinds of spending on the trip");
    ok(trip.entries.every((e) => e.at <= now), "no entry is dated in the future");
    eq(byDay(expenses).map(([day]) => day), [today, dayBefore(today), dayBefore(dayBefore(today))], "three local days, even at midnight after a clock change");
    eq([expenses.length, spent(trip), balances(trip)[SAMPLE_ME]], [7, 118750, 4250], "seven expenses leave you owed the amount on the welcome card");
    eq(expenses.filter((e) => e.payers).map((e) => e.payers), [{ w: 34000, s: 16000 }], "two people paid for the lodging");
    eq(expenses.filter((e) => e.paidIn).map((e) => [e.paidIn, e.amount]), [[{ currency: "USD", amount: 2500, rate: "1.4" }, 3500]], "US dollars at the recorded rate");
    eq([trip.entries.length, plan.steps.filter((s) => s.paid).length, plan.others.length, plan.clear], [8, 1, 0, false], "one real step marked paid, more to explore");
    eq(sampleLedger("sample", lang, now), trip, "the same trip for the same clock and language");
    ok(sampleLedger("sample", lang, now).entries !== trip.entries, "another visit gets independent entries");
  }
}
{
  const blank = blankDraft(five, "s", NOW);
  eq([blank.payer, blank.how, blank.among, blank.text, blank.currency, blank.rate], ["s", "equal", roster, "", "CAD", ""], "a new expense starts paid by you, shared equally by everyone, in the ledger's currency");
  eq(blankDraft(five, undefined, NOW).payer, "s", "with nobody known as you, by the first on the roster");
  eq(blankDraft(five, "gone", NOW).payer, "s", "and the same when 'you' is no longer in the ledger");
  eq(draftProblem(blank, five), { what: "amount" }, "nothing typed yet");
  eq(draftProblem({ ...blank, text: "0" }, five), { what: "amount" }, "zero isn't an amount");
  eq(draftProblem({ ...blank, text: "0.00" }, five), { what: "amount" }, "nor is 0.00");
  const d: Draft = { ...blank, text: "86.40" };
  eq(draftProblem(d, five), null, "86.40 between five can be recorded");
  eq(amountOf(d, five), 8640, "as 8640 cents");
  eq(splitOf(d, 2), { how: "equal", among: roster }, "shared equally by all five");

  // four of the five
  const four: Draft = { ...d, among: ["s", "w", "m", "j"] };
  eq(sharers(four, five, 2), ["s", "w", "m", "j"], "one person left out");
  eq(sharers({ ...d, among: ["j", "s"] }, five, 2), ["s", "j"], "who takes part is read in roster order, whatever order they were ticked in");
  eq(draftProblem({ ...d, among: [] }, five), { what: "nobody" }, "everyone left out");

  // by shares: the same people, one share each to start
  const byShares = shareBy(four, "shares", five, 2, 0);
  eq([byShares.how, byShares.shares], ["shares", { s: 1, w: 1, m: 1, j: 1 }], "by shares starts with one share each for the same people");
  eq(shareBy(byShares, "shares", five, 2, 0) === byShares, true, "choosing the way it is already shared changes nothing");
  const family: Draft = { ...byShares, shares: { ...byShares.shares, s: 2, j: 0 } };
  eq(sharers(family, five, 2), ["s", "w", "m"], "no shares takes no part");
  eq(splitOf(family, 2), { how: "shares", shares: { s: 2, w: 1, m: 1 } }, "and isn't kept");
  eq(draftProblem(family, five), null, "2 : 1 : 1 can be recorded");
  eq(shareBy({ ...d, among: [] }, "shares", five, 2, 0).shares, { s: 1, w: 1, m: 1, j: 1, l: 1 }, "from nobody, by shares starts with everyone");

  // by amounts: each starts from exactly what they bore the way it was shared before, whoever's turn the odd cents are
  for (const rot of [0, 1, 2, 3, 7]) {
    const fromShares = shareBy(family, "exact", five, 2, rot);
    const was = portions(8640, splitOf(family, 2), rot, roster);
    eq(Object.fromEntries(Object.entries(fromShares.amounts).map(([id, text]) => [id, toMinor(text, 2)])), was, `turn ${rot}: by amounts starts from what 2 : 1 : 1 gave each`);
    ok(draftProblem(fromShares, five) === null, `turn ${rot}: and adds up before anyone changes a figure`);
    const odd: Draft = { ...d, text: "100", among: ["s", "w", "m"] };
    eq(Object.fromEntries(Object.entries(shareBy(odd, "exact", five, 2, rot).amounts).map(([id, text]) => [id, toMinor(text, 2)])), portions(10000, splitOf(odd, 2), rot, roster), `turn ${rot}: $100 between three, the odd cent where the sheet showed it`);
  }
  const typedOut = shareBy(four, "exact", five, 2, 0);
  eq(typedOut.amounts, { s: "21.60", w: "21.60", m: "21.60", j: "21.60" }, "86.40 between four, typed out");
  eq(draftProblem({ ...typedOut, amounts: { ...typedOut.amounts, s: "40" } }, five), { what: "sum", off: -1840 }, "40 for one of them is 18.40 too much");
  eq(draftProblem({ ...typedOut, amounts: { s: "40", w: "40" } }, five), { what: "sum", off: 640 }, "40 and 40 leaves 6.40 to share");
  eq(sharers({ ...typedOut, amounts: { s: "40", w: "0", m: "", j: "0.00" } }, five, 2), ["s"], "0, 0.00 and nothing typed take no part");
  eq(draftProblem({ ...typedOut, amounts: {} }, five), { what: "nobody" }, "no figures at all");
  eq(shareBy({ ...typedOut, amounts: { s: "40", w: "46.40" } }, "equal", five, 2, 0).among, ["s", "w"], "back to equal keeps who had a figure");
  eq(shareBy({ ...blank, how: "shares", shares: {} }, "exact", five, 2, 0).amounts, {}, "with no amount typed, by amounts starts empty");

  // yen
  const yen = startLedger("Y", "北海道", "JPY", five.members);
  const y: Draft = { ...blankDraft(yen, "s", NOW), text: "1000", among: ["s", "w", "m"] };
  eq(shareBy(y, "exact", yen, 0, 1).amounts, { s: "333", w: "334", m: "333" }, "1,000 yen between three, the odd yen on the second");
  eq(draftProblem({ ...y, text: "12.5" }, yen), { what: "amount" }, "12.5 yen isn't an amount");
}
{
  // ----- paid in another currency -----
  const HOUR = 3_600_000;
  const DAY = 24 * HOUR;
  /** The site's rates as its server gives them: so many of each for one US dollar. */
  const RATES = { CAD: 1.4012, CNY: 7.1, USD: 1, HKD: 7.8, EUR: 0.92, GBP: 0.79, JPY: 153.6, KRW: 1389.5, TWD: 32.3, SGD: 1.34, AUD: 1.52 };
  const even: Split = { how: "equal", among: roster };
  const plain = (l: Ledger, id: string, at: number, cents: number) => applyChange(l, { do: "expense", expense: { kind: "expense", id, at, payer: "s", amount: cents, note: "", split: even, rot: nextRot(l) } })!;
  const inUsd = (l: Ledger, id: string, at: number, cents: number, rate: string, over: Partial<Expense> = {}) =>
    applyChange(l, { do: "expense", expense: { kind: "expense", id, at, payer: "s", amount: convert(cents, 2, rate, 2)!, note: "", split: even, rot: nextRot(l), paidIn: { currency: "USD", amount: cents, rate }, ...over } })!;
  const startsIn = (l: Ledger) => {
    const d = blankDraft(l, "s", NOW);
    return [d.currency, d.rate, d.asking];
  };

  // how a rate is written, and typed
  eq(
    [1.4012345, 150.1234, 0.0091234567, 0.00098765432, 1, 100, 1389.5, 12345.678, 0, -1, Number.NaN, Number.POSITIVE_INFINITY, 1e9, 1e-9].map(rateText),
    ["1.4012", "150.12", "0.0091235", "0.00098765", "1", "100", "1389.5", "12346", "", "", "", "", "", ""],
    "a rate is written with five figures that count, at most 8 decimals and no zeros trailing; what isn't a rate is written as nothing",
  );
  {
    const r = rng(77);
    let bad = "";
    for (let i = 0; i < 3000 && !bad; i++) {
      const x = 10 ** (-6 + r() * 14);
      const text = rateText(x);
      if (!isRate(text) || /e/i.test(text)) bad = `${x} is written "${text}"`;
      else if (x >= 1e-3 && Math.abs(Number(text) - x) > x * 6e-5) bad = `${x} is written "${text}", which is another rate`;
    }
    ok(!bad, `3,000 rates from a millionth to a hundred million are each written as a rate, and the same rate to five figures${bad ? ` (${bad})` : ""}`);
  }
  eq(
    [todaysRate(RATES, "USD", "CAD"), todaysRate(RATES, "JPY", "CAD"), todaysRate(RATES, "CAD", "JPY"), todaysRate(RATES, "KRW", "CAD"), todaysRate(RATES, "CAD", "CAD")],
    ["1.4012", "0.0091224", "109.62", "0.0010084", "1"],
    "today's rate between two currencies comes out of the site's rates per US dollar: so many of the second for one of the first",
  );
  eq([todaysRate(null, "USD", "CAD"), todaysRate(undefined, "USD", "CAD"), todaysRate({ CAD: 1.4 }, "USD", "CAD"), todaysRate({ ...RATES, USD: 0 }, "USD", "CAD"), todaysRate(RATES, "XAU", "CAD")], ["", "", "", "", ""], "with no rates, or either currency missing, there is none");
  eq(
    ["1.4", "1.40", "01.4", ".5", "1..2", "1,38", "1。38", "abc", "1.123456789", "1234567890", "0.0", "00", "1.2.3", "$ 1.38 "].map(asRateText),
    ["1.4", "1.40", "1.4", "0.5", "1.2", "1.38", "1.38", "", "1.12345678", "123456789", "0.0", "0", "1.23", "1.38"],
    "a rate typed or pasted is held to digits and one point, 9 before it and 8 after; a comma or a Chinese full stop is the point",
  );
  eq(["1.", "1.40", "5", "0", "0.0", "0.", "", "."].map(settled), ["1", "1.40", "5", "", "", "", "", ""], "the rate as it is used: a point left hanging is dropped, and nothing, or zero, is no rate");

  // which currency a new expense starts in
  eq(startsIn(five), ["CAD", "", false], "an empty ledger: the ledger's own");
  const trip = inUsd(five, "u1", NOW - HOUR, 3000, "1.38");
  eq(startsIn(trip), ["USD", "1.38", false], "the last expense was paid in US dollars an hour ago: the next starts in dollars at that one's rate, with nothing to ask for");
  eq(startsIn(plain(trip, "c1", NOW - 60_000, 500)), ["CAD", "", false], "an expense in the ledger's own currency since then: back to that");
  eq([startsIn(inUsd(five, "u1", NOW - RECENT, 3000, "1.38")), startsIn(inUsd(five, "u1", NOW - RECENT - 1, 3000, "1.38"))], [["USD", "1.38", false], ["CAD", "", false]], "it leads for thirty days and no longer");
  eq(startsIn(applyChange(plain(trip, "c1", NOW - 60_000, 500), { do: "out", entry: "c1", at: NOW })!), ["USD", "1.38", false], "an expense taken out leads nothing: the one before it does");
  eq(startsIn(applyChange(trip, { do: "out", entry: "u1", at: NOW })!), ["CAD", "", false], "(and the same the other way)");
  eq(
    [startsIn(inUsd(five, "u1", NOW - HOUR, 3000, "1.38", { amount: 9999 })), startsIn(inUsd(five, "u1", NOW - HOUR, 3000, "1.38", { paidIn: { currency: "XAU", amount: 3000, rate: "1.38" } })), startsIn(inUsd(five, "u1", NOW - HOUR, 3000, "1.38", { paidIn: { currency: "CAD", amount: 4140, rate: "1" } }))],
    [["CAD", "", false], ["CAD", "", false], ["CAD", "", false]],
    "an other currency the screens can't vouch for leads nothing: one that doesn't come to the amount, one the site doesn't know, the ledger's own written as if it were another",
  );

  // what an expense says it was paid in, when it can be shown
  const u1 = trip.entries[0] as Expense;
  eq([paidInOf(u1, trip), paidInOf({ ...u1, amount: 4141 }, trip), paidInOf({ ...u1, paidIn: { currency: "USD", amount: 3000, rate: "0" } }, trip), paidInOf({ ...u1, paidIn: { currency: "USD", amount: 0, rate: "1.38" } }, trip), paidInOf(u1, { currency: "USD" }), paidInOf(plain(five, "c", 1, 500).entries[0] as Expense, five)], [{ currency: "USD", amount: 3000, rate: "1.38" }, null, null, null, null, null], "30 dollars at 1.38 that counts for 41.40 can be shown; a cent out, no rate, nothing paid, the ledger's own currency, or no other currency at all can't");
  const yenTrip = applyChange(startLedger("Y", "北海道", "JPY", five.members), { do: "expense", expense: { kind: "expense", id: "u", at: NOW, payer: "s", amount: 4608, note: "", split: even, rot: 0, paidIn: { currency: "USD", amount: 3000, rate: "153.6" } } })!;
  eq(paidInOf(yenTrip.entries[0] as Expense, yenTrip)?.amount, 3000, "(a ledger in yen: 30 dollars at 153.6 is 4,608 yen, with no cents to it)");
  const twice = inUsd(inUsd(trip, "u2", NOW - 30 * 60_000, 1000, "1.39"), "u3", NOW - 60_000, 1000, "1.41", { amount: 1 });
  eq([lastPaidIn(twice, "USD"), lastPaidIn(twice, "JPY"), lastPaidIn(applyChange(twice, { do: "out", entry: "u2", at: NOW })!, "USD")], [{ rate: "1.39", at: NOW - 30 * 60_000 }, null, { rate: "1.38", at: NOW - HOUR }], "the last expense in a currency is the last one still in the ledger that can be shown");

  // picking a currency
  const typed864: Draft = { ...blankDraft(five, "s", NOW), text: "86.40" };
  const picked = payIn(typed864, "USD", five, RATES, NOW);
  eq([picked.currency, picked.rate, picked.asking, picked.text, paidOf(picked), amountOf(picked, five), abroad(picked, five)], ["USD", "1.4012", false, "86.40", 8640, 12106, true], "US dollars picked with today's rates known: 86.40 dollars at 1.4012 comes to 121.06");
  ok(payIn(picked, "USD", five, RATES, NOW) === picked, "picking the currency it is already in changes nothing");
  eq([startingRate(trip, "USD", RATES, NOW), startingRate(trip, "USD", RATES, NOW + RECENT), startingRate(trip, "JPY", RATES, NOW), startingRate(trip, "USD", null, NOW + RECENT), startingRate(five, "USD", undefined, NOW)], ["1.38", "1.4012", "0.0091224", "", ""], "the rate it starts with: the last one's in that currency while that is recent, else today's, else none yet");
  const waiting = payIn(typed864, "USD", five, null, NOW);
  eq([waiting.rate, waiting.asking, amountOf(waiting, five), draftProblem(waiting, five)], ["", true, null, { what: "rate" }], "picked with no rate to be had yet: it asks, comes to nothing yet, and can't be recorded");
  eq([payIn(typed864, "JPY", five, RATES, NOW).text, payIn(payIn(typed864, "JPY", five, RATES, NOW), "CAD", five, RATES, NOW).text, payIn({ ...typed864, text: "86." }, "KRW", five, RATES, NOW).text, payIn({ ...typed864, text: "" }, "JPY", five, RATES, NOW).text], ["86", "86", "86", ""], "a currency with no cents keeps the digits before the point");
  {
    // (typed over, then in yen: what comes back has lost its cents as well)
    const over = keyed(there(typed864), "5", 2);
    const inYen = payIn(over, "JPY", five, RATES, NOW);
    eq([inYen.text, keyed(inYen, "back", 0).text, payIn(there(typed864), "JPY", five, RATES, NOW).pad], ["5", "86", { there: true }], "the currency picked after typing over an amount: the one that comes back fits it too, and one that was there is still there");
  }
  const home = payIn(picked, "CAD", five, RATES, NOW);
  eq([home.currency, home.rate, home.asking, amountOf(home, five), abroad(home, five)], ["CAD", "", false, 8640, false], "back to the ledger's own: no rate, and the amount is what was typed");

  // today's rates come, or don't
  eq([rated(waiting, five, RATES, false).rate, rated(waiting, five, RATES, false).asking], ["1.4012", false], "today's rates come: a draft that was asking takes today's");
  ok(rated(waiting, five, null, false) === waiting && rated(waiting, five, { CAD: 1.4 }, false) === waiting, "not here yet: it goes on asking");
  eq([rated(waiting, five, null, true).rate, rated(waiting, five, null, true).asking, draftProblem(rated(waiting, five, null, true), five)], ["", false, { what: "rate" }], "they won't come, and the ledger has no expense in that currency: it stops asking, and the rate is left to be typed");
  const old = inUsd(five, "u1", NOW - 40 * DAY, 3000, "1.33");
  const stale = payIn({ ...blankDraft(old, "s", NOW), text: "10" }, "USD", old, null, NOW);
  eq([stale.asking, rated(stale, old, null, true).rate, rated(stale, old, RATES, true).rate], [true, "1.33", "1.4012"], "they won't come, and the last expense in that currency is from forty days ago: its rate is better than none (today's, when there is one, is better than it)");
  const byHand: Draft = { ...picked, rate: "1.5" };
  ok(rated(byHand, five, RATES, false) === byHand && rated({ ...byHand, rate: "" }, five, RATES, true).rate === "", "a draft that isn't asking is left alone: a rate someone typed, or cleared, is never replaced");

  // what it comes to, and what stops it
  const thirty: Draft = { ...picked, text: "30", rate: "1.40" };
  eq([amountOf(thirty, five), amountOf({ ...thirty, rate: "1." }, five), amountOf({ ...thirty, rate: "" }, five), amountOf({ ...thirty, text: "" }, five)], [4200, 3000, null, null], "30 dollars at 1.40 counts for 42.00; a rate still being typed (1.) is 1; no rate or no amount comes to nothing");
  eq(amountOf(payIn({ ...typed864, text: "3000" }, "JPY", five, RATES, NOW), five), 2737, "3,000 yen at 0.0091224 counts for 27.37");
  eq(amountOf({ ...blankDraft(yenTrip, "s", NOW - 40 * DAY), text: "30", currency: "USD", rate: "153.6" }, yenTrip), 4608, "in a ledger kept in yen, 30 dollars at 153.6 counts for 4,608 yen");
  eq([draftProblem({ ...thirty, currency: "KRW", text: "1", rate: "0.001" }, five), draftProblem({ ...thirty, currency: "JPY", text: "1", rate: "0.005" }, five)], [{ what: "amount" }, null], "one won at 0.001 comes to a tenth of a cent, which is no amount; one yen at 0.005 is half a cent, which is one");
  const won = startLedger("K", "首尔", "KRW", five.members);
  eq(draftProblem({ ...blankDraft(won, "s", NOW), text: "99999999.99", currency: "USD", rate: "1400" }, won), { what: "amount" }, "an amount that comes to more than one expense can be can't be recorded");
  const byAmounts = shareBy({ ...thirty, among: ["s", "w"] }, "exact", five, 2, 0);
  eq([byAmounts.amounts, draftProblem(byAmounts, five), draftProblem({ ...byAmounts, amounts: { s: "15", w: "15" } }, five)], [{ s: "21.00", w: "21.00" }, null, { what: "sum", off: 1200 }], "shared by amounts, the amounts are in the ledger's currency and add up to what it comes to: 15 and 15 leaves 12.00 of the 42.00");

  // what is said to the ledger
  eq(saying(thirty, five), { payer: "s", payers: null, amount: 4200, note: "", split: even, date: "2026-11-13", merchant: null, place: null, payment: null, category: null, refund: null, items: null, paidIn: { currency: "USD", amount: 3000, rate: "1.40" }, tip: null, tax: null }, "paid in another currency, an expense says both amounts and the rate as it was typed (and no tip or tax, and the day: today, for a new one)");
  eq(saying({ ...thirty, rate: "1." }, five)?.paidIn, { currency: "USD", amount: 3000, rate: "1" }, "(a rate left at 1. is kept as 1)");
  eq([saying(home, five), saying(waiting, five), saying({ ...thirty, text: "" }, five)], [{ payer: "s", payers: null, amount: 8640, note: "", split: even, date: "2026-11-13", merchant: null, place: null, payment: null, category: null, refund: null, items: null, paidIn: null, tip: null, tax: null }, null, null], "in the ledger's own, it says there is no other currency (and no tip or tax); while something is wrong with it, it says nothing at all");

  // opened again
  const recorded = applyChange(five, { do: "expense", expense: { kind: "expense", id: "e", at: NOW - HOUR, ...(({ paidIn, files, tip, tax, date, merchant, place, payment, ...said }) => ({ ...said, ...(date ? { date } : {}), ...(merchant ? { merchant } : {}), ...(place ? { place } : {}), ...(payment ? { payment } : {}) }))(saying(thirty, five)!), rot: 0, paidIn: saying(thirty, five)!.paidIn! } })!;
  const again = draftOf(recorded.entries[0] as Expense, recorded);
  eq([again.text, again.currency, again.rate, again.asking, again.untouched], ["30.00", "USD", "1.40", false, false], "an expense paid in dollars opens in dollars, at the rate it was recorded at");
  eq([saying(again, recorded), applyChange(recorded, { do: "edit", entry: "e", to: saying(again, recorded)! })], [saying(thirty, five), null], "saved untouched, it says what it said, and nothing changes");
  ok(rated(again, recorded, { ...RATES, CAD: 1.5 }, false) === again, "today's rate, whatever it is by then, doesn't touch it");
  const dearer = applyChange(recorded, { do: "edit", entry: "e", to: saying({ ...again, text: "35" }, recorded)! })!;
  eq([(dearer.entries[0] as Expense).amount, (dearer.entries[0] as Expense).paidIn], [4900, { currency: "USD", amount: 3500, rate: "1.40" }], "changed to 35 dollars: it counts for 49.00 at the same rate, and the ledger holds both");
  const inCad = applyChange(recorded, { do: "edit", entry: "e", to: saying(payIn(again, "CAD", recorded, RATES, NOW), recorded)! })!;
  eq([(inCad.entries[0] as Expense).amount, "paidIn" in inCad.entries[0]], [3000, false], "changed to the ledger's own currency: 30.00, and no other currency left in the ledger");
  const odd = inUsd(five, "x", NOW - HOUR, 3000, "1.38", { amount: 9999 });
  const cant = draftOf(odd.entries[0] as Expense, odd);
  eq([cant.text, cant.currency, cant.untouched, "paidIn" in saying(cant, odd)!, applyChange(odd, { do: "edit", entry: "x", to: saying({ ...cant, note: "lunch" }, odd)! })?.entries[0]], ["99.99", "CAD", true, false, { ...odd.entries[0], note: "lunch" }], "an expense whose other currency can't be shown opens as what it counts for, and a change to it says nothing of that currency: its note changed, the rest is as it was");
  eq([payIn(cant, "USD", odd, RATES, NOW).untouched, saying(payIn(cant, "USD", odd, RATES, NOW), odd)?.paidIn, saying(payIn(payIn(cant, "USD", odd, RATES, NOW), "CAD", odd, RATES, NOW), odd)?.paidIn], [false, { currency: "USD", amount: 9999, rate: "1.4012" }, null], "once a currency is picked for it here, the change speaks for it");

  // any amount, any currency: recorded, shown, opened and saved again, it is the same expense
  {
    const r = rng(2026);
    let bad = "";
    let done = 0;
    for (let i = 0; i < 2000 && !bad; i++) {
      const settle = CURRENCIES[Math.floor(r() * CURRENCIES.length)].code;
      const other = CURRENCIES.filter((c) => c.code !== settle)[Math.floor(r() * (CURRENCIES.length - 1))].code;
      const l = startLedger("L", "x", settle, five.members);
      const text = decimalsOf(other) ? fromMinor(1 + Math.floor(r() * 10 ** (1 + Math.floor(r() * 7))), 2) : String(1 + Math.floor(r() * 10 ** (1 + Math.floor(r() * 7))));
      const d = payIn({ ...blankDraft(l, "s", NOW), text }, other, l, RATES, NOW);
      const to = saying(d, l);
      if (!to) {
        if (draftProblem(d, l)?.what !== "amount") bad = `${text} ${other} in a ${settle} ledger: ${JSON.stringify(draftProblem(d, l))}`;
        continue;
      }
      const { paidIn, files: _files, tip: _tip, tax: _tax, date, merchant: _m, place: _p, payment: _w, ...said } = to;
      const made = applyChange(l, { do: "expense", expense: { kind: "expense", id: "e", at: NOW, ...said, ...(date ? { date } : {}), rot: 0, ...(paidIn ? { paidIn } : {}) } });
      const e = made?.entries[0] as Expense | undefined;
      if (!made || !e || JSON.stringify(paidInOf(e, made)) !== JSON.stringify(paidIn) || e.amount !== convert(paidIn?.amount ?? 0, decimalsOf(other), paidIn?.rate ?? "", decimalsOf(settle))) bad = `${text} ${other} in a ${settle} ledger isn't kept as it was said`;
      else if (JSON.stringify(saying(draftOf(e, made), made)) !== JSON.stringify(to) || applyChange(made, { do: "edit", entry: "e", to: saying(draftOf(e, made), made)! }) !== null) bad = `${text} ${other} in a ${settle} ledger: opened and saved untouched, it changed`;
      done++;
    }
    ok(!bad && done > 1500, `${done} expenses in every pair of the site's currencies: each is kept as it was said, can be shown, and opened and saved untouched changes nothing${bad ? ` (${bad})` : ""}`);
  }
}
{
  // an expense opened and saved untouched is the same expense: over the made-up ledgers
  let checked = 0;
  let bad = "";
  for (let seed = 1; seed <= 400 && !bad; seed++) {
    const l = randomLedger(seed);
    const dec = decimalsOf(l.currency);
    const before = JSON.stringify([balances(l), nextRot(l), spent(l)]);
    let now = l;
    for (const e of expensesOf(l)) {
      const d = draftOf(e, l);
      const to = saying(d, l);
      if (!to || amountOf(d, l) !== e.amount || d.payer !== e.payer || JSON.stringify(to.split) !== JSON.stringify(splitOf(d, dec))) bad = `seed ${seed} ${e.id}: the draft isn't the expense`;
      // (these ledgers' other currencies are made up and don't come to their amounts: the screens can't show them, and leave them be)
      if (to && (abroad(d, l) || "paidIn" in to !== (e.paidIn === undefined))) bad = `seed ${seed} ${e.id}: a made-up other currency was read as a real one, or spoken for`;
      if (to) now = editExpense(now, e.id, to);
      checked++;
    }
    if (!bad && JSON.stringify(now.entries.map((e) => (e.kind === "expense" ? e.paidIn : 0))) !== JSON.stringify(l.entries.map((e) => (e.kind === "expense" ? e.paidIn : 0)))) bad = `seed ${seed}: saving untouched changed what an expense says it was paid in`;
    if (!bad && JSON.stringify([balances(now), nextRot(now), spent(now)]) !== before) bad = `seed ${seed}: saving untouched moved a balance`;
    if (!bad && now.entries.some((e, i) => e.kind === "expense" && (e.rot !== (l.entries[i] as Expense).rot || e.at !== l.entries[i].at || e.id !== l.entries[i].id))) bad = `seed ${seed}: an edit moved an id, a time or a turn`;
  }
  ok(!bad && checked > 3000, `${checked} expenses in 400 made-up ledgers: opened and saved untouched, nothing moves${bad ? ` (${bad})` : ""}`);
}

// ---------- 4. what can be done to a ledger ----------
{
  eq(tidy("  小  王 \n", NAME_MAX), "小 王", "a name loses its stray spaces");
  eq(tidy("x".repeat(50), NAME_MAX).length, NAME_MAX, "and is no longer than a name can be");
  eq(tidy(`a${"🐱".repeat(10)}`, NAME_MAX), `a${"🐱".repeat(9)}`, "a cut never leaves half an emoji");
  eq(tidy("abcd efgh", 5), "abcd", "or a space at the end");
  const made = startLedger("id1", `  ${"惠".repeat(40)}  `, "CAD", [{ id: "a", name: " A " }, { id: "b", name: "B" }]);
  eq([made.name.length, made.members, made.entries], [LEDGER_NAME_MAX, [{ id: "a", name: "A" }, { id: "b", name: "B" }], []], "a new ledger: its name cut to length, names tidied, no entries");
  eq(startLedger("x", "x", "CAD", Array.from({ length: 40 }, (_, i) => ({ id: `p${i}`, name: `P${i}` }))).members.length, MAX_MEMBERS, "never more people than a ledger holds");

  const exp = (id: string, payer: string, amount: number, split: Split = { how: "equal", among: roster }, note = "") => ({ id, at: 1, payer, amount, note, split });
  let l = addExpense(five, exp("e1", "w", 18600, undefined, `  晚饭 ${"x".repeat(60)}`));
  eq([l.entries.length, (l.entries[0] as Expense).rot, (l.entries[0] as Expense).note.length], [1, 0, NOTE_MAX], "an expense goes in with the first turn and its note cut to length");
  ok(five.entries.length === 0, "the ledger before is left as it was");
  eq(addExpense(l, exp("e1", "s", 100)) === l, true, "the same expense sent twice is still one");
  eq(addExpense(l, exp("e2", "nobody", 100)) === l, true, "an expense paid by someone not in the ledger is refused");
  eq(addExpense(l, exp("e2", "s", 0)) === l, true, "so is one for nothing");
  eq(addExpense(l, exp("e2", "s", 1.5)) === l, true, "or for half a cent");
  eq(addExpense(l, exp("e2", "s", MAX_AMOUNT + 1)) === l, true, "or past the most an entry can be");
  eq(addExpense(l, exp("e2", "s", 100, { how: "exact", amounts: { s: 60, w: 30 } })) === l, true, "or with parts that don't add up");
  // the odd cents take turns: $100 between three leaves one cent, and the next expense's turn has moved on by it
  l = addExpense(l, exp("e2", "s", 10000, { how: "equal", among: ["s", "w", "m"] }));
  l = addExpense(l, exp("e3", "s", 10000, { how: "equal", among: ["s", "w", "m"] }));
  eq([(l.entries[1] as Expense).rot, (l.entries[2] as Expense).rot], [0, 1], "each expense is given the turn the ledger has reached");
  eq([portions(10000, (l.entries[1] as Expense).split, 0, roster).s, portions(10000, (l.entries[2] as Expense).split, 1, roster).w], [3334, 3334], "so the odd cent goes to Steve, then to 小王");

  const edited = editExpense(l, "e2", { payer: "w", amount: 9000, note: " 改过 ", split: { how: "equal", among: ["s", "w"] } });
  const e2 = edited.entries[1] as Expense;
  eq([e2.id, e2.at, e2.rot, e2.payer, e2.amount, e2.note, e2.split], ["e2", 1, 0, "w", 9000, "改过", { how: "equal", among: ["s", "w"] }], "an edit changes who paid, how much, the note and the sharing; its id, time and turn stay");
  eq(editExpense(l, "e2", { payer: "w", amount: 0, note: "", split: { how: "equal", among: ["s"] } }) === l, true, "an edit that isn't sound is refused");
  eq(JSON.stringify(editExpense(l, "nope", { payer: "w", amount: 100, note: "", split: { how: "equal", among: ["s"] } })) === JSON.stringify(l), true, "an edit to an expense that isn't there changes nothing");

  const out = takeOut(l, "e3", 99);
  eq([(out.entries[2] as Expense).gone, expensesOf(out).length, nextRot(out)], [99, 2, nextRot(l)], "an expense taken out counts for nothing, and nobody else's odd cent moves");
  eq(JSON.stringify(putBack(out, "e3")) === JSON.stringify(l), true, "put back, the ledger is as it was");
  ok(!("gone" in putBack(out, "e3").entries[2]), "with no mark left on it");
  const outAtZero = takeOut(l, "e3", 0);
  eq([(outAtZero.entries[2] as Expense).gone, expensesOf(outAtZero).length, balances(outAtZero)], [0, 2, balances(out)], "taken out at time 0 is taken out all the same");

  const paid = addTransfer(l, { id: "t1", at: 5, from: "j", to: "w", amount: 7750 });
  eq(paid.entries.length, 4, "a transfer goes in");
  eq(addTransfer(paid, { id: "t1", at: 6, from: "j", to: "w", amount: 7750 }) === paid, true, "once, however many times it is sent");
  eq(addTransfer(l, { id: "t2", at: 5, from: "j", to: "j", amount: 100 }) === l, true, "nobody pays themselves");
  eq(addTransfer(l, { id: "t2", at: 5, from: "j", to: "zz", amount: 100 }) === l, true, "or someone who isn't in the ledger");
  eq(addTransfer(l, { id: "t2", at: 5, from: "j", to: "w", amount: 0 }) === l, true, "or nothing");

  // people
  eq(addMember(l, { id: "c", name: " 老陈 " }).members.at(-1), { id: "c", name: "老陈" }, "a new person goes on the end of the roster, name tidied");
  eq(addMember(l, { id: "c", name: "  " }) === l, true, "nobody without a name");
  eq(addMember(l, { id: "c", name: "jason" }) === l, true, "nobody with a name already taken, whatever the capitals");
  eq(addMember(l, { id: "s", name: "新人" }) === l, true, "nobody with an id already there");
  let full = l;
  for (let i = 0; i < 40; i++) full = addMember(full, { id: `x${i}`, name: `X${i}` });
  eq(full.members.length, MAX_MEMBERS, "and never past what a ledger holds");
  eq([nameTaken(l, "STEVE"), nameTaken(l, "Steve", "s"), nameTaken(l, " steve  ")], [true, false, true], "a name is taken whatever its capitals or spaces, except by its own holder");
  eq(renameMember(l, "s", " 斯蒂夫 ").members[0], { id: "s", name: "斯蒂夫" }, "a rename");
  eq(renameMember(l, "s", "STEVE").members[0].name, "STEVE", "someone can change the capitals of their own name");
  eq(renameMember(l, "s", "小王") === l, true, "but not take someone else's name");
  eq(renameMember(l, "s", "   ") === l, true, "or none");
  eq([inAnyEntry(l, "w"), inAnyEntry(l, "m"), inAnyEntry(l, "nobody")], [true, true, false], "who an entry names: whoever paid, whoever shares");
  eq(inAnyEntry(takeOut(addExpense(startLedger("z", "z", "CAD", five.members), exp("only", "l", 500, { how: "exact", amounts: { j: 500 } })), "only", 1), "j"), false, "one taken out names nobody any more");
  eq(inAnyEntry(paid, "j"), true, "and so does a transfer");
  const withNew = addMember(l, { id: "c", name: "老陈" });
  eq(removeMember(withNew, "c").members.length, 5, "someone no entry names can be taken off");
  eq(removeMember(withNew, "w") === withNew, true, "someone with entries can't");
  // (only in what was taken out: they can go, and what named them stays out)
  const leaving = takeOut(addExpense(withNew, exp("gone", "c", 500, { how: "equal", among: ["c", "s"] })), "gone", 1);
  const without = applyChange(leaving, { do: "remove", member: "c", name: "老陈" })!;
  eq([without.members.some((m) => m.id === "c"), applyChange(leaving, { do: "back", entry: "gone" }) !== null, applyChange(without, { do: "back", entry: "gone" })], [false, true, null], "someone only a deleted expense names can go too; it can't come back without them");
  const goneLog: Logged[] = [{ do: "out", entry: "gone", at: 1 } as Change, { do: "remove", member: "c", name: "老陈" } as Change].map((change, i) => ({ seq: i + 1, at: 5 + i, sent: { id: `g${i}`, at: 5 + i, change } }));
  eq(historyOf(without, goneLog, [], "s", "zh", 10).map((x) => [x.text, x.action?.word]), [["去掉了一个人：老陈", undefined], ["删了一笔：没写备注", undefined]], "and the record still says who they were, and doesn't offer it");
  const awayLog: Logged[] = [{ do: "away", member: "w", away: true } as Change, { do: "away", member: "w", away: false } as Change].map((change, i) => ({ seq: i + 1, at: 5 + i, sent: { id: `h${i}`, at: 5 + i, change } }));
  eq([historyOf(l, awayLog, [], "s", "zh", 10).map((x) => x.text), historyOf(l, awayLog, [], "s", "en", 10).map((x) => x.text)], [["小王又算进来了", "以后不算小王"], ["小王 is counted again", "小王 is left out from now on"]], "somebody left out from here on, and counted again, in the record");
  const two = startLedger("t", "t", "CAD", [{ id: "a", name: "A" }, { id: "b", name: "B" }]);
  const one = removeMember(two, "b");
  eq([one.members.length, removeMember(one, "a") === one], [1, true], "and a ledger keeps at least one person");
  eq([renameLedger(l, "  新名字 ").name, renameLedger(l, "   ") === l], ["新名字", true], "a ledger renamed; not to nothing");
}

// ---------- 5. the plan's weekend, as the screens record it ----------
{
  let l = five;
  const record = (id: string, me: string, text: string, payer: string | null, note: string) => {
    const d = { ...blankDraft(l, me, NOW), text, note, ...(payer ? { payer } : {}) };
    // (记一笔 sends the expense as a change, with the turn for the odd cents the ledger shows it then)
    const expense = { kind: "expense" as const, id, at: l.entries.length + 1, payer: d.payer, amount: amountOf(d, l)!, note: d.note, split: splitOf(d, 2), rot: nextRot(l) };
    const sameAsBefore = addExpense(l, expense);
    l = applyChange(l, { do: "expense", expense }) ?? l;
    ok(JSON.stringify(l) === JSON.stringify(sameAsBefore), `${note}: recorded as a change, the ledger is what recording it on the phone alone made it`);
  };
  eq(standing(l, "s", "zh"), "还没记账", "before anything is recorded");
  record("e1", "s", "186", "w", "晚饭");
  record("e2", "s", "120", null, "油费");
  record("e3", "s", "81.50", "m", "早餐");
  eq(spent(l), 38750, "three expenses, $387.50");
  eq(balances(l), { s: 4250, w: 10850, m: 400, j: -7750, l: -7750 }, "who is owed what");
  eq([standing(l, "s", "zh"), standing(l, "s", "en")], ["你该收 $42.50", "You're owed $42.50"], "the ledger's card, for Steve");
  eq([standing(l, "j", "zh"), standing(l, "j", "en")], ["你该给 $77.50", "You owe $77.50"], "and for Jason");
  eq([standing(l, undefined, "zh"), standing(l, "left", "zh"), mine(l, "left"), mine(l, "s")], ["", "", undefined, "s"], "a phone that doesn't know who you are says nothing about you");
  const first = l.entries[0] as Expense;
  eq([paidBy(first, l, "s", "zh"), paidBy(first, l, "w", "zh"), paidBy(first, l, "s", "en"), paidBy(first, l, "w", "en")], ["小王付", "你付", "小王 paid", "You paid"], "who paid, on a row");
  eq([sharedHow(first, l, "s", "zh"), sharedHow(first, l, "s", "en")], ["5 人平分", "split 5 ways"], "how it was shared, on a row");
  const alone = (who: string): Expense => ({ ...first, split: { how: "equal", among: [who] } });
  eq([sharedHow(alone("s"), l, "s", "zh"), sharedHow(alone("j"), l, "s", "zh"), sharedHow(alone("j"), l, "s", "en")], ["你一个人的", "Jason一个人的", "all Jason's"], "an expense that is all one person's");
  eq([sharedHow({ ...first, split: { how: "shares", shares: { s: 2, w: 1 } } }, l, "s", "zh"), sharedHow({ ...first, split: { how: "exact", amounts: { s: 18600 } } }, l, "s", "zh")], ["按份数分", "按金额分"], "by shares, by amounts");
  eq([nameFor(l, "s", "s", "zh"), nameFor(l, "s", "s", "en"), nameFor(l, "w", "s", "zh"), nameFor(l, "zz", "s", "zh")], ["你", "You", "小王", ""], "a name as you read it");

  const plan = settlement(l);
  eq(plan.steps, [
    { from: "j", to: "w", amount: 7750 },
    { from: "l", to: "s", amount: 4250 },
    { from: "l", to: "w", amount: 3100 },
    { from: "l", to: "m", amount: 400 },
  ], "four transfers square it up");
  eq(plan.steps.map((s) => paysLine(l, s.from, s.to, "s", "zh")), ["Jason 给 小王", "小李 给 你", "小李 给 小王", "小李 给 阿美"], "as Steve reads them");
  eq(plan.steps.map((s) => paysLine(l, s.from, s.to, "l", "en")), ["Jason pays 小王", "You pay Steve", "You pay 小王", "You pay 阿美"], "as 小李 reads them, in English");
  eq(planText(l, plan, "zh"), "惠斯勒周末 · 结清\nJason 给 小王 $77.50\n小李 给 Steve $42.50\n小李 给 小王 $31.00\n小李 给 阿美 $4.00", "the plan, as pasted into the group chat: names, never 你");
  eq(planText(l, plan, "en"), "惠斯勒周末: settling up\nJason pays 小王 $77.50\n小李 pays Steve $42.50\n小李 pays 小王 $31.00\n小李 pays 阿美 $4.00", "and in English");

  // one by one they pay: the plan holds still, and at the end everyone is square
  l = addTransfer(l, { id: "t1", at: 10, ...plan.steps[0] });
  const one = settlement(l);
  eq([one.steps.map((s) => [s.from, s.to, s.amount]), one.steps.map((s) => s.paid), one.clear], [plan.steps.map((s) => [s.from, s.to, s.amount]), ["t1", undefined, undefined, undefined], false], "one marked: the same four lines, the first ticked");
  ok(planText(l, one, "zh").split("\n")[1] === "Jason 给 小王 $77.50（已转）" && planText(l, one, "en").split("\n")[1] === "Jason pays 小王 $77.50 (paid)", "and the pasted plan says which is paid");
  plan.steps.slice(1).forEach((s, i) => (l = addTransfer(l, { id: `t${i + 2}`, at: 11 + i, ...s })));
  const done = settlement(l);
  eq([done.clear, done.steps.every((s) => s.paid), Object.values(balances(l)).every((n) => n === 0)], [true, true, true], "all four marked: everyone is square");
  eq(standing(l, "s", "zh"), "你两清了", "and the card says so");
  ok(planText(l, done, "zh").endsWith("\n全部两清了。"), "and so does the pasted plan");
  const undone = takeOut(l, "t2", 20);
  eq([settlement(undone).clear, standing(undone, "s", "zh")], [false, "你该收 $42.50"], "a mark taken back: Steve is owed again");
  eq(settlement(putBack(undone, "t2")).clear, true, "and put back, square again");

  // the same payment marked on two phones (the one who paid, and the one paid): one id, so it counts once
  {
    const ready = l.entries.filter((e) => e.kind === "expense").reduce((m, e) => addExpense(m, e as Expense), startLedger(l.id, l.name, l.currency, l.members));
    const step = settlement(ready).steps[0];
    const onPhoneA = paidId(ready, step);
    const onPhoneB = paidId(JSON.parse(JSON.stringify(ready)) as Ledger, { ...step });
    eq([onPhoneA, /^[A-Za-z0-9_-]{1,64}$/.test(onPhoneA), onPhoneA.length < newId().length], [onPhoneB, true, true], "the same step of the same ledger: the same id on any phone, one the rules take, and never one a phone makes up at random");
    const once = addTransfer(ready, { id: onPhoneA, at: 30, ...step });
    eq([addTransfer(once, { id: onPhoneB, at: 31, ...step }) === once, settlement(once).steps[0].paid], [true, onPhoneA], "marked on both: the step is paid once, and the plan holds still");
    const others = settlement(ready).steps.slice(1).map((s) => paidId(ready, s));
    eq(new Set([onPhoneA, ...others]).size, 4, "each step its own id");
    eq([paidId(ready, { ...step, amount: step.amount + 1 }) !== onPhoneA, paidId({ ...ready, id: "other-ledger" }, step) !== onPhoneA], [true, true], "another amount, another ledger: another id");
    const markedAgain = paidId(once, step);
    const takenBack = takeOut(once, onPhoneA, 40);
    eq([markedAgain !== onPhoneA, paidId(takenBack, step) === markedAgain], [true, true], "marked once already (taken back or not), marking it again is a new transfer");
    const after = addTransfer(takenBack, { id: paidId(takenBack, step), at: 41, ...step });
    eq([settlement(after).steps[0].paid, after.entries.length], [markedAgain, once.entries.length + 1], "so a payment taken back can be marked again");
    const moreSpent = addExpense(ready, { id: "e9", at: 50, payer: "s", amount: 1000, note: "", split: { how: "equal", among: ["s", "w"] } });
    const goneAgain = takeOut(moreSpent, "e9", 51);
    eq([settlement(goneAgain).steps[0], paidId(goneAgain, step) !== onPhoneA], [step, true], "an expense recorded and taken out again leaves the plan as it was, and its id new: the step is worked out from other expenses now");
  }
}

// ---------- 6. what is kept on the phone, and what the server answers ----------
{
  const l = addTransfer(addExpense(five, { id: "e1", at: 1, payer: "w", amount: 18600, note: "晚饭", split: { how: "equal", among: roster } }), { id: "t1", at: 2, from: "j", to: "w", amount: 100 });
  const key = "k".repeat(43);
  const waiting: Sent = { id: "c1", at: 5, change: { do: "expense", expense: { kind: "expense", id: "e2", at: 5, payer: "s", amount: 1200, note: "油费", split: { how: "equal", among: roster }, rot: 1 } } };
  const lost: Sent = { id: "c0", at: 4, change: { do: "rename", member: "w", name: "阿美" } };
  const h: Held = { key, made: true, seq: 2, server: l, waiting: [waiting], lost: [lost] };
  const saved = { held: [h], me: { L: "s" } };
  eq(parseSaved(JSON.stringify(saved)), saved, "what was saved comes back as it was: the server's ledger, the key, what is waiting, what didn't stick");
  eq(shown(parseSaved(JSON.stringify(saved)).held[0]).entries.map((e) => e.id), ["e1", "t1", "e2"], "and what was recorded with no signal is on the screen again after the page is closed and opened");
  eq(parseSaved(null), { held: [], me: {} }, "nothing saved");
  for (const junk of ["", "{", "null", "[]", "42", '"x"', '{"held":7,"me":[]}', '{"held":[null,7,"x",{}],"me":{"a":1}}']) eq(parseSaved(junk), { held: [], me: {} }, `${junk || "(empty)"} is no ledgers, and no crash`);
  eq(parseSaved(JSON.stringify({ ledgers: [l], me: {} })).held, [], "the first sample's record (ledgers kept on the phone alone) holds nothing this reads as a ledger");
  const damaged = JSON.stringify({
    held: [
      {
        ...h,
        server: { ...l, entries: [...l.entries, { kind: "expense", id: "bad" }, null, { kind: "what" }, { kind: "transfer", id: "t9", at: 1, amount: "5", from: "j", to: "w" }], members: [...l.members, { id: 5 }, "x"], extra: true },
        waiting: [waiting, null, { id: "c2" }, { id: "c3", at: 1, change: { do: "what" } }, { id: "c4", at: 1, change: { do: "expense", expense: { id: "e9" } } }],
        lost: [lost, 7],
        extra: true,
      },
      { ...h, server: { id: "nobody", name: "x", currency: "CAD", members: [], entries: [] } },
      { ...h, key: "short" },
      { ...h, key: undefined },
      { ...h, made: "yes" },
      { ...h, seq: -1 },
      { ...h, seq: 1.5 },
      { ...h, server: { id: "half" } },
      { id: "L" },
    ],
    me: { L: "s", other: 3 },
  });
  eq(parseSaved(damaged), saved, "a damaged record keeps every ledger, person, entry and waiting change that is still whole, and drops the rest");
  eq(parseSaved(JSON.stringify({ held: [{ ...h, waiting: 5, lost: null }], me: {} })).held[0], { ...h, waiting: [], lost: [] }, "a ledger whose list of waiting changes is gone is still a ledger, with nothing waiting");
  const odd = parseSaved(JSON.stringify({ held: [{ ...h, waiting: [], server: { ...l, entries: [{ kind: "expense", id: "e", at: 1, payer: "zz", amount: -5, note: "", rot: 0, split: { how: "equal", among: [] } }] } }], me: {} })).held[0].server;
  eq([odd.entries.length, expensesOf(odd).length, Object.values(balances(odd)).every((n) => n === 0)], [1, 0, true], "an entry that has the shape but isn't sound is kept and counts for nothing");
  const zero = parseSaved(JSON.stringify({ held: [{ ...h, waiting: [], server: { ...l, entries: l.entries.map((e) => ({ ...e, gone: 0 })) } }], me: {} })).held[0].server;
  eq([zero.entries.length, expensesOf(zero).length, settlement(zero).clear, Object.values(balances(zero)).every((n) => n === 0)], [2, 0, true, true], "entries saved as taken out at time 0 come back taken out, and count for nothing");

  // what the server answers is read the same way: only what has the shape of an answer is one
  eq(asSnapshot({ seq: 2, ledger: l, extra: 1 }), { seq: 2, ledger: l }, "the server saying where a ledger stands");
  for (const [what, x] of [["nothing", null], ["a page from a hotel's sign-in", "<html>"], ["no number", { ledger: l }], ["a number that isn't one", { seq: "2", ledger: l }], ["a number below 0", { seq: -1, ledger: l }], ["no ledger", { seq: 2 }], ["a ledger with nobody in it", { seq: 2, ledger: { ...l, members: [] } }]] as [string, unknown][])
    ok(asSnapshot(x) === null, `${what} is not an answer`);
  eq(asPushed({ seq: 3, ledger: l, took: ["new", "seen", "nothing"] }, 3), { seq: 3, ledger: l, took: ["new", "seen", "nothing"] }, "the answer to three changes says what became of each");
  ok(asPushed({ seq: 3, ledger: l, took: ["new"] }, 3) === null && asPushed({ seq: 3, ledger: l, took: ["new", "yes", "seen"] }, 3) === null && asPushed({ seq: 3, ledger: l }, 0) === null, "one that says so for fewer, or in another word, or not at all, is not an answer");

  const ids = Array.from({ length: 2000 }, newId);
  ok(ids.every((id) => /^[A-Za-z0-9_-]{22}$/.test(id)), "a new id is 22 letters, digits, - or _: it fits an address (src/router.ts takes 6 to 64 of them)");
  ok(new Set(ids).size === ids.length, "2,000 new ids, no two alike");
  const keys = Array.from({ length: 2000 }, newKey);
  ok(keys.every((k) => /^[A-Za-z0-9_-]{43}$/.test(k)) && new Set(keys).size === keys.length, "a new key is 43 of the same, 32 random bytes: what the server takes for one (22 to 128), and no two alike");
  ok([...ids, ...keys].every((x) => /^[A-Za-z0-9]/.test(x) && /[A-Za-z0-9]$/.test(x)) && [...ids, ...keys].some((x) => /[-_]/.test(x)), "each begins and ends with a letter or a digit (a chat app leaves a last - or _ out of a link), with - and _ only inside");
  ok(parseSaved(JSON.stringify({ held: [hold(five, keys[0])], me: {} })).held[0].key === keys[0], "and a ledger just opened is kept with its key");

  // its owner's phone keeps a second key, and for a moment a third (the one it is changing to); a locked ledger says so
  const owner = "o".repeat(43);
  const next = "n".repeat(43);
  const back = (x: unknown) => parseSaved(JSON.stringify({ held: [x], me: {} })).held[0];
  eq([hold(five, key, owner).owner, "owner" in hold(five, key), back(hold(five, key, owner)).owner], [owner, false, owner], "a ledger opened on this phone is kept with its owner's key; one opened without has none");
  eq(back({ ...h, owner, next }), { ...h, owner, next }, "a key the owner is changing to is kept too, so a phone that closes before the answer still has it");
  eq([back({ ...h, owner: "short" }), back({ ...h, owner: 5 }), back({ ...h, owner: key }), back({ ...h, next }), back({ ...h, owner, next: key }), back({ ...h, owner, next: owner }), back({ ...h, owner, next: "short" })], [h, h, h, h, { ...h, owner }, { ...h, owner }, { ...h, owner }],
    "what isn't a key is neither: an owner's key that is the ledger's own, a key in waiting with no owner, or one that is a key the phone already has");
  const lockedAt = { ...l, locked: 1_700_000_000_000 };
  eq([asSnapshot({ seq: 3, ledger: lockedAt })?.ledger.locked, back({ ...h, server: lockedAt }).server.locked, asSnapshot({ seq: 3, ledger: { ...l, locked: 0 } })?.ledger.locked], [1_700_000_000_000, 1_700_000_000_000, 0], "a locked ledger comes back locked, from the server and from the phone's own storage (any number means locked, 0 too)");
  eq(["locked" in asSnapshot({ seq: 3, ledger: { ...l, locked: "yes" } })!.ledger, "locked" in asSnapshot({ seq: 3, ledger: { ...l, locked: null } })!.ledger, "locked" in asSnapshot({ seq: 3, ledger: l })!.ledger], [false, false, false], "and one that isn't, or says so in something that isn't a number, comes back open");
  const afterLock = shown({ ...h, server: lockedAt });
  eq([afterLock.locked, afterLock.entries.map((e) => e.id)], [1_700_000_000_000, ["e1", "t1", "e2"]], "what a phone recorded with no signal still shows on a ledger that was locked meanwhile");

  // which account's "my ledgers" a ledger is in, on this phone; and the server's list of them
  eq([back({ ...h, acct: "u1a2b3c4d5e6f" }).acct, back({ ...h, acct: "" }).acct, back({ ...h, acct: 7 }).acct, back({ ...h, acct: "has space" }).acct, back({ ...h, acct: "x".repeat(65) }).acct], ["u1a2b3c4d5e6f", undefined, undefined, undefined, undefined], "a ledger kept with the account it is in comes back with it; what isn't an account's id, without");
  ok(listed({}, null) && listed({}, "u1") && listed({ acct: "u1" }, "u1") && !listed({ acct: "u1" }, null) && !listed({ acct: "u1" }, "u2"), "the list shows the phone's own ledgers, and the account's to that account signed in only");
  const m1 = { id: "ledger-1", key, at: 5, owner, me: "s" };
  eq(asMine({ ledgers: [{ me: "s", owner, at: 5, key, id: "ledger-1" }, { id: "ledger-2", key, at: 6, extra: 1 }] }), [m1, { id: "ledger-2", key, at: 6 }], "the server's list of my ledgers is read with what each has, and nothing extra");
  eq(asMine({ ledgers: [{ ...m1, id: "x" }, { ...m1, key: "short" }, { ...m1, at: -1 }, { ...m1, owner: key }, { ...m1, me: 5 }, { ...m1, me: "has space" }, null, 7] }), [{ id: "ledger-1", key, at: 5, me: "s" }, { id: "ledger-1", key, at: 5, owner }, { id: "ledger-1", key, at: 5, owner }], "one that isn't a ledger's is left out (an id or a key that isn't one, no time); an owner's key that is the key, or who they are that isn't an id, is left off it");
  for (const x of [null, [], { ledgers: 5 }, { error: "signin" }]) ok(asMine(x) === null, `${JSON.stringify(x)} is no list`);
  ok(asDone({ ok: true }) === true && asDone({ ok: 1 }) === null && asDone(null) === null, "the server saying it is done, and only that");
}

// ---------- 7. what the screens say about the server ----------
{
  const l = addExpense(five, { id: "e1", at: 1, payer: "w", amount: 18600, note: "晚饭", split: { how: "equal", among: roster } });
  const sent = (change: Change): Sent => ({ id: "c", at: 1, change });
  const waits = (n: number) => ({ made: true, waiting: Array.from({ length: n }, () => sent({ do: "title", name: "x" })) });
  const well = { away: false, trouble: null };
  const away = { away: true, trouble: null };
  eq([syncLine(waits(0), well, "zh"), syncLine(waits(2), well, "zh"), syncLine({ made: false, waiting: [] }, well, "zh")], [null, null, null], "in step, or a change simply on its way, or a ledger being made: nothing is said");
  eq(syncLine(waits(0), away, "zh"), { text: "没连上，看到的可能不是最新的。", loud: false }, "no signal and nothing waiting: said quietly");
  eq([syncLine(waits(1), away, "zh")?.text, syncLine(waits(1), away, "en")?.text], ["有 1 处改动还没发出去，有信号就发。", "1 change hasn't been sent yet. It goes when there's a signal."], "one change waiting");
  eq([syncLine(waits(3), away, "zh")?.text, syncLine(waits(3), away, "en")?.text, syncLine(waits(3), away, "en")?.loud], ["有 3 处改动还没发出去，有信号就发。", "3 changes haven't been sent yet. They go when there's a signal.", false], "three waiting: quiet too, they will go by themselves");
  eq(syncLine({ made: false, waiting: waits(2).waiting }, away, "zh")?.text, "这个账本还没存到云端，有信号就存。", "a ledger the server hasn't made yet says that, not how many changes");
  for (const trouble of ["limit", "gone", "key", "taken", "stuck"] as const) {
    const said = syncLine(waits(1), { away: true, trouble }, "zh");
    const en = syncLine(waits(1), { away: false, trouble }, "en");
    ok(said?.loud && en?.loud && said.text.length > 8 && en.text.length > 20 && said.text !== syncLine(waits(1), away, "zh")?.text, `${trouble}: the phone can't go on sending, said in the strong voice, whatever the signal → ${said?.text}`);
  }
  eq(new Set((["limit", "gone", "key", "taken", "stuck"] as const).map((trouble) => syncLine(waits(0), { away: false, trouble }, "zh")?.text)).size, 5, "and each of the five in words of its own");

  const expense = { kind: "expense" as const, id: "e9", at: 1, payer: "s", amount: 4250, split: { how: "equal" as const, among: ["s", "gone"] }, rot: 0 };
  eq([lostLine(l, sent({ do: "expense", expense: { ...expense, note: "  打车 " } }), "zh"), lostLine(l, sent({ do: "expense", expense: { ...expense, note: "" } }), "en")], ["记一笔：打车 $42.50", "New expense: No note $42.50"], "an expense that didn't stick is named by its note and amount");
  const edited = sent({ do: "edit", entry: "e1", to: { payer: "s", amount: 20000, note: "晚饭", split: { how: "equal", among: ["gone"] } } });
  eq([lostLine(l, edited, "zh"), lostLine(l, edited, "en")], ["改一笔：晚饭 $200.00", "Edit: 晚饭 $200.00"], "a change to one, by what it was changed to");
  eq([lostLine(l, sent({ do: "transfer", transfer: { id: "t", at: 1, from: "l", to: "w", amount: 3100 } }), "zh"), lostLine(l, sent({ do: "transfer", transfer: { id: "t", at: 1, from: "l", to: "w", amount: 3100 } }), "en")], ["标成已转：小李 给 小王 $31.00", "Marked as paid: 小李 pays 小王 $31.00"], "a transfer, by who was to pay whom, in real names");
  eq([lostLine(l, sent({ do: "member", member: { id: "n", name: " 老陈 " } }), "zh"), lostLine(l, sent({ do: "member", member: { id: "n", name: "Ann" } }), "en")], ["加人：老陈", "New person: Ann"], "someone added, by name");
  eq([lostLine(l, sent({ do: "rename", member: "w", name: " Zed " }), "zh"), lostLine(l, sent({ do: "rename", member: "w", name: "Zed" }), "en")], ["改名：小王 改成 Zed", "Rename: 小王 to Zed"], "someone renamed, by who they are and what they were to be called");
  eq([lostLine(l, sent({ do: "remove", member: "j" }), "zh"), lostLine(l, sent({ do: "remove", member: "j" }), "en")], ["去掉：Jason", "Removed: Jason"], "someone taken out, by name");
  eq(
    [
      lostLine(l, sent({ do: "remove", member: "nobody" }), "zh"),
      lostLine(l, sent({ do: "rename", member: "nobody", name: "Zed" }), "zh"),
      lostLine(l, sent({ do: "transfer", transfer: { id: "t", at: 1, from: "nobody", to: "w", amount: 5 } }), "zh"),
      lostLine(l, sent({ do: "out", entry: "e1", at: 2 }), "en"),
      lostLine(l, sent({ do: "back", entry: "e1" }), "en"),
      lostLine(l, sent({ do: "title", name: "x" }), "zh"),
    ],
    ["一处别的改动", "一处别的改动", "一处别的改动", "Another change", "Another change", "一处别的改动"],
    "and anything it can't name is still counted",
  );
}

// ---------- 8. an invitation ----------
{
  const id = "Ab3-_xyzAb3-_xyzAb3-_x";
  const key = newKey();
  const link = inviteLink("https://changle.ca", id, key);
  // (said with ok, not eq: eq writes what it compared into the log, and a key, even a made-up one, has no place there)
  const scan = inviteLink("https://changle.ca", id, key, "qr");
  const address = `https://changle.ca/split/${id}`;
  ok(link === `${address}?from=friend#k=${key}` && scan === `${address}?from=qr#k=${key}`, "a friend and a scan have different sources before the #");
  for (const invitation of [link, scan, `${address}#k=${key}`]) {
    const url = new URL(invitation);
    eq(parse(url.pathname, url.search), { kind: "split", id }, "old and new invitations open the ledger's page");
    ok(keyFrom(url.hash) === key && !url.pathname.includes(key) && !url.search.includes(key), "only the fragment contains the key");
    ok(fromLegacyHash(url.hash) === null, "and it isn't mistaken for one of the site's old #/ links");
  }
  // sent as a link, it names the ledger's little world for the picture a chat shows; the plain world needs no name, and a code has none
  const snowy = inviteLink("https://changle.ca", id, key, "friend", "snow");
  ok(snowy === `${address}/snow?from=friend#k=${key}` && inviteLink("https://changle.ca", id, key, "friend", "table") === link, "a link says which world the ledger stands on, after its id");
  eq([parse(new URL(snowy).pathname, new URL(snowy).search), pathOf({ kind: "split", id })], [{ kind: "split", id }, `/split/${id}`], "and opens the same page, whose own address doesn't");
  ok(keyFrom(new URL(snowy).hash) === key, "with the key where it was");
  ok([`#k=${key}&from=singlemessage`, `#from=timeline&k=${key}`, `#a=1&k=${key}&b=2`].every((hash) => keyFrom(hash) === key), "whatever else an app adds after the #, before or behind, the key is still found");
  ok([".", ")", "。", "%EF%BC%8C%E5%BF%AB%E6%9D%A5", "/", "?x=1"].every((tail) => keyFrom(`#k=${key}${tail}`) === key), "and so is one with the end of a sentence stuck to it (a full stop, a bracket, the next words)");
  for (const [what, hash] of [["no # part", ""], ["an empty one", "#"], ["no key", "#k="], ["a key too short", "#k=abc"], ["a key too long", `#k=${"a".repeat(129)}`], ["one with something that isn't in a key", `#k=${key.slice(0, 20)}+${key.slice(21)}`], ["another name", `#key=${key}`], ["a name that only ends in k", `#ok=${key}`], ["an old site link", "#/g/truth"]] as [string, string][])
    ok(keyFrom(hash) === null, `${what} is no invitation`);
  const made = Array.from({ length: 300 }, () => inviteLink("https://changle.ca", newId(), newKey()));
  ok(made.every((l) => /[A-Za-z0-9]$/.test(l) && !/\s/.test(l) && l.length === 105), "300 tagged links: each ends in a letter or digit, has no spaces, and is 105 characters long");

  ok(inviteText("惠斯勒周末", link, "zh") === `来「惠斯勒周末」一起记账：\n${link}`, "what is pasted into the group chat: what this is, then the link on a line of its own");
  ok(inviteText("Whistler", link, "en") === `Join the ledger "Whistler" on All Square:\n${link}`, "and in English");

  // the code to scan: every dark square the library worked out is in the drawing, and nothing else is
  const qr = qrPath(scan);
  const want = QRCode.create(scan, { errorCorrectionLevel: "M" }).modules;
  const drawn = new Uint8Array(want.size * want.size);
  let whole = !!qr;
  for (const m of (qr?.d ?? "").matchAll(/M(\d+) (\d+)h(\d+)v1h-(\d+)z/g)) {
    const [x, y, run, back] = m.slice(1).map(Number);
    if (run !== back || x + run > want.size) whole = false;
    for (let i = 0; i < run; i++) drawn[y * want.size + x + i] += 1;
  }
  ok(whole && qr?.size === want.size && want.size >= 21 && (qr?.d ?? "").replace(/M\d+ \d+h\d+v1h-\d+z/g, "") === "", `the code is drawn on a grid ${want.size} squares wide, in rectangles one square tall and nothing else`);
  ok(drawn.every((n, i) => n === (want.data[i] ? 1 : 0)), "every dark square is drawn once, and no light one");
  ok(qrPath("x".repeat(5000)) === null, "a text too long for a code draws nothing, and doesn't throw");
}

// ---------- 8b. a 查看链接 ----------
{
  const id = "Ab3-_xyzAb3-_xyzAb3-_x";
  const key = newKey();
  const view = await viewKeyOf(key);
  // (ok, not eq: no key goes into the log)
  ok(/^[A-Za-z0-9_-]{43}$/.test(view) && view !== key, "its key: 32 bytes written as a ledger's key is, and not the ledger's key");
  ok((await viewKeyOf(key)) === view, "the same ledger key always makes the same one, so every phone in the ledger sends the same link");
  const others = await Promise.all(Array.from({ length: 50 }, () => viewKeyOf(newKey())));
  ok(new Set([view, ...others]).size === 51, "and another key makes another one (50 of them, none the same)");
  ok(!view.includes(key.slice(0, 8)) && !key.includes(view.slice(0, 8)), "nothing of the ledger's key shows in it");
  const link = viewLink("https://changle.ca", id, view);
  ok(link === `https://changle.ca/split/${id}?from=friend#v=${view}`, "the shared view link puts its source before the # and its key after");
  for (const address of [link, `https://changle.ca/split/${id}#v=${view}`]) {
    const url = new URL(address);
    eq(parse(url.pathname, url.search), { kind: "split", id }, "old and new view links open the ledger's address");
    ok(viewKeyFrom(url.hash) === view && keyFrom(url.hash) === null && !url.search.includes(view), "the fragment opens a view and cannot be used to join");
  }
  ok(viewKeyFrom(`#k=${key}`) === null, "nor is an invitation a 查看链接");
  ok([`#v=${view}&from=singlemessage`, `#from=timeline&v=${view}`].every((hash) => viewKeyFrom(hash) === view) && viewKeyFrom(`#v=${view}。`) === view, "whatever an app adds around it, or a full stop stuck to it, the key is still found");
  for (const [what, hash] of [["no # part", ""], ["no key", "#v="], ["a key too short", "#v=abc"], ["another name", `#view=${view}`], ["a name that only ends in v", `#dev=${view}`]] as [string, string][])
    ok(viewKeyFrom(hash) === null, `${what} is no 查看链接`);
  ok(viewText("惠斯勒周末", link, "zh") === `「惠斯勒周末」的账在这里，点开选自己，就看得到哪几笔有你、该付多少：\n${link}`, "what is pasted into the group: what it is, then the link on a line of its own");
  ok(viewText("Whistler", link, "en") === `Open this and pick your name to see your part of "Whistler" on All Square:\n${link}`, "and in English");
}

// ---------- 9. words ----------
const here = fileURLToPath(new URL("..", import.meta.url));
const read = (p: string) => readFileSync(join(here, p), "utf8");
function walk(dir: string): string[] {
  return readdirSync(join(here, dir)).flatMap((n) => {
    const p = join(dir, n).replace(/\\/g, "/");
    return statSync(join(here, p)).isDirectory() ? walk(p) : [p];
  });
}
const source = walk("src/split").filter((p) => /\.(tsx?|css)$/.test(p));
const code = source.filter((p) => /\.tsx?$/.test(p) && p !== "src/split/words.ts");
/** A file with its comments taken out (what is left is what runs or shows). */
const bare = (p: string) => read(p).replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/.*$/gm, "$1");
{
  const blanks = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(",");
  const words = Object.keys(W) as Word[];
  ok(words.every((k) => W[k].zh.trim() && W[k].en.trim()), `all ${words.length} lines are written in Chinese and in English`);
  const uneven = words.filter((k) => blanks(W[k].zh) !== blanks(W[k].en));
  ok(!uneven.length, `each has the same blanks to fill in both languages${uneven.length ? ` (not ${uneven.join(", ")})` : ""}`);
  const cjkInEnglish = words.filter((k) => /[㐀-鿿　-〿＀-￯]/.test(W[k].en));
  ok(!cjkInEnglish.length, `no Chinese, or Chinese punctuation, in an English line${cjkInEnglish.length ? ` (${cjkInEnglish.join(", ")})` : ""}`);
  const sameBoth = words.filter((k) => W[k].zh === W[k].en);
  ok(!sameBoth.length, `none is the same in both, a line left untranslated${sameBoth.length ? ` (${sameBoth.join(", ")})` : ""}`);
  eq(say("zh", "transfers", { n: 4 }), "4 笔转账，全部两清", "a blank filled in");
  eq(say("en", "pays", { from: "A", to: "B" }), "A pays B", "two blanks");
  eq(say("zh", "remove", { who: "{who}" }), "去掉 {who}", "a name that looks like a blank is left as the name it is");
  // (or by the pictures a chat shows with a link)
  const all = [...code, "scripts/split_cards.ts"].map(bare).join("\n");
  const unused = words.filter((k) => !new RegExp(`["']${k}["']|\\bW\\.${k}\\b`).test(all));
  ok(!unused.length, `every line is used by a screen${unused.length ? ` (unused: ${unused.join(", ")})` : ""}`);
  const asked = [...all.matchAll(/\bsay\(\s*lang\s*,\s*"(\w+)"/g)].map((m) => m[1]).filter((k) => !(k in W));
  ok(!asked.length, `and every line a screen asks for is in the table${asked.length ? ` (missing: ${asked.join(", ")})` : ""}`);
  // a line break inside a line marks where it may wrap first (Chinese has no spaces to say so): it is
  // in both languages, and the line is shown by something that keeps it
  const broken = words.filter((k) => W[k].zh.includes("\n") || W[k].en.includes("\n"));
  const lopsided = broken.filter((k) => W[k].zh.split("\n").length !== W[k].en.split("\n").length);
  ok(broken.length > 0 && !lopsided.length, `a line broken in two is broken in both languages${lopsided.length ? ` (not ${lopsided.join(", ")})` : ""}`);
  const dropped = broken.filter((k) => !new RegExp(`<Sentences text=\\{say\\(lang, "${k}"[,)]|\\bbody=\\{say\\(lang, "${k}"\\)\\}`).test(all));
  ok(!dropped.length, `and is shown by something that keeps the break: Sentences, or the empty state's words${dropped.length ? ` (not ${dropped.join(", ")})` : ""}`);
}

// ---------- 10. tokens only, and no words outside the table ----------
{
  for (const p of code) {
    const src = bare(p);
    // (alike.ts knows how names are written and said, a table nobody reads; manualWords.ts is the manual's own words, held to
    // both languages and to the buttons by split-manual.test.ts. Each comes to the phone only when it is needed)
    const cjk = ["src/split/alike.ts", "src/split/manualWords.ts"].includes(p) ? [] : (src.match(/[㐀-鿿]+/g) ?? []);
    ok(!cjk.length, `${p}: nothing a player reads is written here, only in words.ts${cjk.length ? ` (found ${cjk.slice(0, 3).join(", ")})` : ""}`);
  }
  for (const p of source.filter((x) => x !== "src/split/words.ts")) {
    const src = bare(p);
    const hex = src.match(/#[0-9a-fA-F]{3,8}\b/g) ?? [];
    const colors = src.match(/\b(rgba?|hsla?|oklch|oklab|lab|lch)\(/g) ?? [];
    ok(!hex.length && !colors.length, `${p}: no colors of its own${hex.length || colors.length ? ` (found ${[...hex, ...colors].slice(0, 3).join(", ")})` : ""}`);
    const inline = src.match(/\bstyle=\{/g) ?? [];
    ok(!inline.length, `${p}: no styles written on an element`);
  }
  // (the page may be scrolling in a box of its own, on an iPhone stuck where its keyboard had it: lib/ownScroll.ts)
  const windows = code.filter((p) => /window\.scroll(To|By|Y)\b|\bscrollingElement\b|pageYOffset/.test(read(p)));
  ok(!windows.length, `nobody moves the window or asks it how far down it is, but through lib/ownScroll.ts${windows.length ? ` (${windows.join(", ")})` : ""}`);
  for (const p of source.filter((x) => x.endsWith(".css"))) {
    const css = bare(p);
    // every length is a token, but for hairlines and rings (1 to 3px), the heights a phone's screen is asked about,
    // and the whole of that screen (100svh: like 100%, it is the phone's length and none of ours)
    const rules = css.replace(/@media[^{]*\{/g, "@media {");
    const lengths = (rules.match(/(?<![\w.-])\d*\.?\d+(px|rem|em|vh|vw|dvh|svh|lvh|ch|pt)\b/g) ?? []).filter((v) => !/^[123]px$/.test(v) && v !== "100svh");
    ok(!lengths.length, `${p}: sizes and spacing come from tokens${lengths.length ? ` (found ${[...new Set(lengths)].slice(0, 5).join(", ")})` : ""}`);
    const times = rules.match(/(?<![\w.-])\d*\.?\d+m?s\b/g) ?? [];
    ok(!times.length, `${p}: timings come from tokens${times.length ? ` (found ${times.slice(0, 3).join(", ")})` : ""}`);
    const fonts = (rules.match(/font(-size)?\s*:[^;]+;/g) ?? []).filter((f) => !/var\(--text-/.test(f) && !/font\s*:\s*inherit/.test(f));
    ok(!fonts.length, `${p}: every font size is a step of the scale${fonts.length ? ` (found ${fonts.slice(0, 2).join(" ")})` : ""}`);
    // (or one 两清's own styles set, from tokens: split.css's --tone, each person's colour; or what an iPhone's screen is off by, lib/unstick.ts)
    const unknown = [...new Set([...rules.matchAll(/var\((--[\w-]+)/g)].map((m) => m[1]))].filter((v) => !new RegExp(`${v}\\s*:`).test(read("src/styles/tokens.css")) && !new RegExp(`${v}\\s*:[^;]*var\\(--`).test(rules + bare("src/split/split.css")) && v !== "--screen-off");
    ok(!unknown.length, `${p}: every token it uses is one tokens.css defines${unknown.length ? ` (not ${unknown.join(", ")})` : ""}`);
    ok(/prefers-reduced-motion/.test(css), `${p}: says what happens with reduced motion`);
    const classes = [...new Set([...rules.matchAll(/\.([a-zA-Z][\w-]*)/g)].map((m) => m[1]))].filter((c) => !/^(split|is|ui)-|^(split|field|field-label)$/.test(c));
    ok(!classes.length, `${p}: styles only its own classes (split-…), the shared components' (ui-…) and the site's form field${classes.length ? ` (also ${classes.join(", ")})` : ""}`);
  }
}

// the site's sign-in, read by the name the site keeps it under (net.ts can't import it): if the site renames it, this says so
ok(read("src/lib/api.ts").includes(`const TOKEN = "${SESSION_KEY}";`), `两清 sends the site's sign-in, read from where the site keeps it (${SESSION_KEY}, src/lib/api.ts)`);

// ---------- 11. on the Tools tab ----------
{
  // 两清 went on the Tools tab on 2026-11-15 (Steve: once the purchase date was done, without waiting
  // for his ten expenses on a phone). Its card is the way in; the router and the app shell know its
  // pages; the build gives /split its own head and first picture and puts it in the sitemap; robots.txt keeps the API out.
  // The wish jar sends whoever wishes for such a thing to it (src/home/wish/have.ts).
  // Nothing else in the site names it (its own check in a browser, scripts/split_check.ts, what takes the pictures of
  // its manual, and what films its lesson, open it by its address).
  const mayNameIt = new Set(["src/router.ts", "src/screens.tsx", "src/tools/Split.tsx", "src/home/wish/have.ts", "scripts/postbuild.ts", "scripts/openingDrawn.ts", "scripts/found.ts", "scripts/split_check.ts", "scripts/split_manual_shots.ts", "scripts/split_film.ts"]);
  const elsewhere = [...walk("src"), ...walk("scripts"), "index.html"].filter((p) => /\.(tsx?|mjs|js|json|html|css)$/.test(p) && !p.startsWith("src/split/") && !mayNameIt.has(p));
  const naming = elsewhere.filter((p) => /["'`(]\/split(\/|["'`)])|kind:\s*["']split["']|split\/SplitApp/.test(read(p)));
  ok(!naming.length, `only its card, the router, the app shell, the wish jar and the build name /split (${elsewhere.length} other files looked at)${naming.length ? `: ${naming.join(", ")}` : ""}`);
  const card = read("src/tools/Split.tsx");
  ok(/export const SPLIT = "\/split";/.test(card) && /href=\{SPLIT\}/.test(card) && /category="tool"/.test(card) && /<Split \/>/.test(read("src/tools/ToolsTab.tsx")), "its card is on the Tools tab, a tool's, and leads to /split");
  ok(/^Disallow: \/split\/api\/$/m.test(read("public/robots.txt")), "robots.txt keeps its API out");
  const build = read("scripts/postbuild.ts");
  ok(/^inEach\("\/split", \{ \.\.\.SPLIT, /m.test(build) && /^ {2}"\/split": \{/m.test(read("scripts/found.ts")) && /listed\.push\(path, /.test(build) && /const paths = \[\.\.\.listed, /.test(build), "the build gives /split a page of its own, and one in each language, and puts them in the sitemap");
  ok(/^\/split\/\*\n {2}X-Robots-Tag: noindex$/m.test(read("public/_headers")), "a ledger's own address still isn't indexed");
  // a ledger's own address (an invite link) is the 两清 page, so a chat app's preview says 两清; to
  // /split, not /split.html: Pages sends /split.html on to /split, and the ledger's id would be lost
  ok(/^\/split\/\* \/split 200$/m.test(read("public/_redirects")) && !read("public/_redirects").split("\n").some((l) => !l.startsWith("#") && l.includes("split.html")), "a ledger's own address is the 两清 page, the address kept");
  // a link that is sent names the ledger's world: each has its line, before the plain one's, and its picture, no heavier than a chat will show
  const lines = read("public/_redirects").split("\n").filter((l) => l.startsWith("/split/"));
  eq([lines.at(-1), lines.slice(0, -1).sort()], ["/split/* /split 200", ["/split/guide /split-in/guide 200", ...WORLDS.filter((w) => w !== "table").map((w) => `/split/:ledger/${w} /split-in/${w} 200`)].sort()], "every world's link gets that world's page, the manual its own, and any other the plain one");
  eq([...WORLDS, "guide"].filter((w) => !existsSync(`public/og/split/${w}.jpg`) || statSync(`public/og/split/${w}.jpg`).size > 300_000), [], "and every world has a picture for the chat, under 300 KB, as the manual has");
  ok(/^\/split\/guide\n {2}! X-Robots-Tag$/m.test(read("public/_headers")) && /^write\("split-in\/guide\.html", /m.test(build) && /const paths = \[\.\.\.listed, "\/split\/guide", /.test(build), "怎么用, the manual, has a page of its own that search engines may find");
  const sample = Object.entries(W).filter(([, w]) => /小样|first look|preview/i.test(`${w.zh} ${w.en}`)).map(([k]) => k);
  ok(!sample.length, `nothing a player reads calls it a first look any more${sample.length ? `: ${sample.join(", ")}` : ""}`);
}

// ---------- 12. the ledger's record ----------
{
  const day = 86_400_000;
  const clock = new Date(2026, 10, 14, 9, 43).getTime();
  const start = startLedger("R", "周末", "CAD", [
    { id: "s", name: "Steve" },
    { id: "w", name: "小王" },
    { id: "m", name: "阿美" },
  ]);
  const dinner: Expense = { kind: "expense", id: "e1", at: 1, payer: "w", amount: 18600, note: "晚饭", split: { how: "equal", among: ["s", "w", "m"] }, rot: 0 };
  const gas: Expense = { kind: "expense", id: "e2", at: 2, payer: "w", amount: 12000, note: "油费", split: { how: "equal", among: ["s", "w"] }, rot: 1 };
  const steps: [Change, string | undefined, number][] = [
    [{ do: "expense", expense: dinner }, "s", clock - 3 * day],
    [{ do: "expense", expense: gas }, "w", clock - 3 * day + 60_000],
    [{ do: "edit", entry: "e1", to: { payer: "s", amount: 20000, note: "晚饭和酒", split: dinner.split } }, "m", clock - 2 * day],
    [{ do: "out", entry: "e2", at: clock - day }, "w", clock - day],
    [{ do: "member", member: { id: "j", name: "Jason" } }, "s", clock - day + 1],
    [{ do: "rename", member: "j", name: "JJ" }, "w", clock - day + 2],
    [{ do: "rename", member: "m", name: "美美" }, "m", clock - day + 3],
    [{ do: "transfer", transfer: { id: "t1", at: clock - 1000, from: "w", to: "s", amount: 5000 } }, "w", clock - 1000],
    [{ do: "out", entry: "t1", at: clock - 900 }, "s", clock - 900],
    [{ do: "title", name: "周末二" }, undefined, clock - 500],
    [{ do: "title", name: "周末三" }, "gone-person", clock - 400],
  ];
  let now = start;
  const log: Logged[] = [];
  steps.forEach(([change, by, at], i) => {
    now = applyChange(now, change) ?? now;
    // (the server's time is when it got there: a few seconds after the phone made it)
    log.push({ seq: i + 1, at: at + 5_000, sent: { id: `c${i}`, at, change, ...(by ? { by } : {}) } });
  });
  // locked and opened again, between the payment and the titles
  log.push({ seq: 99, at: clock - 800, lock: true }, { seq: 100, at: clock - 700, lock: false });
  const lines = historyOf(now, log, [], "s", "zh", clock);
  eq(lines.map((l) => l.text), [
    "打开了账本",
    "锁上了账本",
    "改了账本名：周末三",
    "改了账本名：周末二",
    "撤销了已转：小王 给 Steve $50.00",
    "标了已转：小王 给 Steve $50.00",
    "改名：改成 美美",
    "改名：Jason 改成 JJ",
    "加了一个人：Jason",
    "删了一笔：油费 $120.00",
    "改了一笔：晚饭和酒 $200.00",
    "记了一笔：油费 $120.00",
    "记了一笔：晚饭 $186.00",
  ], "every kind of line, newest first by the record's numbers (a lock among them where it came), in the words of what didn't stick");
  eq(lines.map((l) => l.who), ["开账本的人", "开账本的人", "有人", "有人", "你", "小王", "美美", "小王", "你", "小王", "美美", "小王", "你"], "who: you, by today's names; whoever started it for a lock; someone for a phone that didn't say, or a person no longer in the ledger");
  eq(lines.find((l) => l.text.startsWith("改了一笔"))?.detail, "金额 $186.00 改成 $200.00，改成你付，备注改成 晚饭和酒", "an edit says what it changed");
  const edit = lines.find((l) => l.text.startsWith("改了一笔"))?.action;
  eq(edit, { word: "revert", change: { do: "edit", entry: "e1", to: { payer: "w", amount: 18600, note: "晚饭", split: dinner.split, paidIn: null, files: null, tip: null, tax: null, date: null, merchant: null, place: null, payment: null, category: null, refund: null, payers: null, items: null } } }, "the latest edit of an expense still in the ledger offers to change it back to what it was");
  const backAgain = applyChange(now, edit!.change)!;
  const { rot: _r1, ...was } = dinner;
  const { rot: _r2, ...isNow } = backAgain.entries.find((e) => e.id === "e1") as Expense;
  eq(isNow, was, "and changing it back makes it what it was, field for field");
  eq(lines.find((l) => l.text.startsWith("删了一笔"))?.action, { word: "restore", change: { do: "back", entry: "e2" } }, "a deleted expense offers to come back");
  eq(lines.filter((l) => l.action).length, 2, "nothing else offers anything (a payment taken back is marked again on the settle tab)");
  eq(lines.map((l) => l.at), [...log].sort((a, b) => a.seq - b.seq).map((l) => ("sent" in l ? l.sent.at : l.at)).reverse(), "each line is when it was done: on the phone that did it (the server's time only for a lock)");
  eq(historyOf(now, [...log].reverse(), [], "s", "zh", clock), lines, "the record goes by its numbers, whatever order its lines came in");

  // what this phone hasn't sent: on top, and the latest edit now
  const waiting = [{ id: "p1", at: clock - 10, by: "s", change: { do: "edit", entry: "e1", to: { payer: "s", amount: 21000, note: "晚饭和酒", split: dinner.split } } as Change }];
  const withWaiting = historyOf(applyChange(now, waiting[0].change)!, log, waiting, "s", "zh", clock);
  eq([withWaiting[0].text, withWaiting[0].pending, withWaiting[0].detail, withWaiting[0].action?.word], ["改了一笔：晚饭和酒 $210.00", true, "金额 $200.00 改成 $210.00", "revert"], "what this phone hasn't sent is on top, said the same way");
  eq(withWaiting.filter((l) => l.action?.word === "revert").length, 1, "only the latest edit of an expense offers to change it back");

  // locked: nothing to offer; deleted too long ago: no coming back; brought back already: nothing to bring
  eq(historyOf({ ...now, locked: clock - 600 }, log, [], "s", "zh", clock).filter((l) => l.action).length, 0, "a locked ledger offers nothing");
  eq(historyOf(now, log, [], "s", "zh", clock + RESTORE_DAYS * day).find((l) => l.text.startsWith("删了一笔"))?.action, undefined, `deleted more than ${RESTORE_DAYS} days ago: it can't be brought back from here`);
  eq(historyOf(now, log, [], "s", "zh", clock + RESTORE_DAYS * day - day - 1).find((l) => l.text.startsWith("删了一笔"))?.action?.word, "restore", `within ${RESTORE_DAYS} days it can`);
  const restored = applyChange(now, { do: "back", entry: "e2" })!;
  const restoredLog: Logged[] = [...log, { seq: 101, at: clock, sent: { id: "c101", at: clock, by: "w", change: { do: "back", entry: "e2" } } }];
  const afterBack = historyOf(restored, restoredLog, [], "s", "zh", clock);
  eq([afterBack[0].text, afterBack.find((l) => l.text.startsWith("删了一笔"))?.action], ["恢复了一笔：油费 $120.00", undefined], "brought back: the line says so, and the deletion offers nothing more");
  const goneAgain = applyChange(now, { do: "out", entry: "e1", at: clock })!;
  eq(historyOf(goneAgain, [...log, { seq: 101, at: clock, sent: { id: "c101", at: clock, change: { do: "out", entry: "e1", at: clock } } }], [], "s", "zh", clock).find((l) => l.text.startsWith("改了一笔"))?.action, undefined, "an expense deleted since offers no changing back");

  // whoever paid it before has been taken off since: changing it back wouldn't go through, so it isn't offered
  {
    const e3: Expense = { kind: "expense", id: "e3", at: 3, payer: "j", amount: 3000, note: "门票", split: { how: "equal", among: ["s", "w"] }, rot: 0 };
    const more: Change[] = [
      { do: "member", member: { id: "j", name: "Jason" } },
      { do: "expense", expense: e3 },
      { do: "edit", entry: "e3", to: { payer: "s", amount: 3000, note: "门票", split: e3.split } },
    ];
    let l = start;
    const lg: Logged[] = [];
    const go = (change: Change) => {
      const next = applyChange(l, change);
      ok(next !== null, `${change.do} goes through`);
      l = next ?? l;
      lg.push({ seq: lg.length + 1, at: clock, sent: { id: `d${lg.length}`, at: clock, change } });
    };
    more.forEach(go);
    eq(historyOf(l, lg, [], "s", "zh", clock)[0].action?.word, "revert", "Jason still in the ledger: the change of who paid can be changed back");
    go({ do: "remove", member: "j" });
    const offers = historyOf(l, lg, [], "s", "zh", clock);
    eq([offers[0].text, offers.find((x) => x.text.startsWith("改了一笔"))?.action], ["去掉了一个人：Jason", undefined], "Jason taken off since: changing it back to him wouldn't go through, so it isn't offered");
  }

  // a few changes, each as the server keeps it
  const play = (changes: Change[]) => {
    let l = start;
    const lg: Logged[] = [];
    for (const change of changes) {
      const next = applyChange(l, change);
      ok(next !== null, `${change.do} goes through`);
      l = next ?? l;
      lg.push({ seq: lg.length + 1, at: clock, sent: { id: `f${lg.length}`, at: clock, change } });
    }
    return { l, lg };
  };

  // photos added, then one taken off: the record says so, and changing it back puts them back as they were
  {
    const { l, lg } = play([
      { do: "expense", expense: { ...gas, files: ["p1"] } },
      { do: "edit", entry: "e2", to: { payer: "w", amount: 12000, note: "油费", split: gas.split, files: ["p1", "p2"] } },
      { do: "edit", entry: "e2", to: { payer: "w", amount: 12000, note: "油费", split: gas.split, files: ["p2"] } },
    ]);
    const lines = historyOf(l, lg, [], "s", "zh", clock);
    eq(lines.map((x) => x.detail ?? ""), ["去掉了照片", "加了照片", ""], "photos added, then one taken off: each edit says which");
    eq(historyOf(l, lg, [], "s", "en", clock).map((x) => x.detail ?? ""), ["Photo taken off", "Photo added", ""], "in English");
    eq((applyChange(l, lines[0].action!.change)!.entries[0] as Expense).files, ["p1", "p2"], "changed back: both photos again");
    const swapped = play([{ do: "expense", expense: { ...gas, files: ["p1"] } }, { do: "edit", entry: "e2", to: { payer: "w", amount: 13000, note: "油费", split: gas.split, files: ["p3"] } }]);
    eq(historyOf(swapped.l, swapped.lg, [], "s", "zh", clock)[0].detail, "金额 $120.00 改成 $130.00，加了照片，去掉了照片", "one swapped for another, with the amount: all of it said");
    const untold = play([{ do: "expense", expense: { ...gas, files: ["p1"] } }, { do: "edit", entry: "e2", to: { payer: "w", amount: 12000, note: "油", split: gas.split } }]);
    eq([historyOf(untold.l, untold.lg, [], "s", "zh", clock)[0].detail, (untold.l.entries[0] as Expense).files], ["备注改成 油", ["p1"]], "an edit that doesn't mention the photos (a page from before them): they stay, and nothing is said of them");
  }

  // a tip and tax: the record says what became of them (in the currency paid in), and changing it back puts them back
  {
    const { l, lg } = play([
      { do: "expense", expense: { ...gas, tip: 1500, tax: 600 } },
      { do: "edit", entry: "e2", to: { payer: "w", amount: 12000, note: "油费", split: gas.split, tip: 2000 } },
      { do: "edit", entry: "e2", to: { payer: "w", amount: 12000, note: "油费", split: gas.split, tip: null, tax: null } },
    ]);
    const lines = historyOf(l, lg, [], "s", "zh", clock);
    eq(lines.map((x) => x.detail ?? ""), ["去掉了小费，去掉了税", "小费改成 $20.00", ""], "the tip changed, then both taken off: each edit says which");
    eq(historyOf(l, lg, [], "s", "en", clock).map((x) => x.detail ?? ""), ["Tip taken off, tax taken off", "Tip now $20.00", ""], "in English");
    eq([(applyChange(l, lines[0].action!.change)!.entries[0] as Expense).tip, (applyChange(l, lines[0].action!.change)!.entries[0] as Expense).tax], [2000, 600], "changed back: the tip and tax it had");
    const abroadTip = play([
      { do: "expense", expense: { ...gas, amount: 16000, paidIn: { currency: "USD", amount: 12000, rate: "1.3333" } } },
      { do: "edit", entry: "e2", to: { payer: "w", amount: 16000, note: "油费", split: gas.split, paidIn: { currency: "USD", amount: 12000, rate: "1.3333" }, tax: 900 } },
    ]);
    eq(historyOf(abroadTip.l, abroadTip.lg, [], "s", "zh", clock)[0].detail, "税改成 US$9.00", "paid in another currency: said in that one");
    const untold = play([{ do: "expense", expense: { ...gas, tip: 1500 } }, { do: "edit", entry: "e2", to: { payer: "w", amount: 12000, note: "油", split: gas.split } }]);
    eq([historyOf(untold.l, untold.lg, [], "s", "zh", clock)[0].detail, (untold.l.entries[0] as Expense).tip], ["备注改成 油", 1500], "an edit that doesn't mention them (a page from before them), the amount the same: they stay, and nothing is said of them");
    const dayed = play([
      { do: "expense", expense: { ...gas, at: Date.UTC(2026, 10, 15) } },
      { do: "edit", entry: "e2", to: { payer: "w", amount: 12000, note: "油费", split: gas.split, date: "2026-11-12" } },
      { do: "edit", entry: "e2", to: { payer: "w", amount: 12000, note: "油费", split: gas.split, date: "2025-12-31" } },
      { do: "edit", entry: "e2", to: { payer: "w", amount: 12000, note: "油费", split: gas.split, date: null } },
    ]);
    const dayLines = historyOf(dayed.l, dayed.lg, [], "s", "zh", clock);
    eq(dayLines.map((x) => x.detail ?? ""), ["去掉了日期", "日期改成 2025年12月31日", "日期改成 11月12日", ""], "the day it was spent: said as a day, with its year when it isn't the year the expense was recorded in");
    eq(historyOf(dayed.l, dayed.lg, [], "s", "en", clock)[2].detail, "Date now Nov 12", "in English");
    eq((applyChange(dayed.l, dayLines[0].action!.change)!.entries[0] as Expense).date, "2025-12-31", "changed back: the day it had");
    const shopped = play([
      { do: "expense", expense: { ...gas, merchant: "Shell", place: "Langley, BC", payment: "Visa" } },
      { do: "edit", entry: "e2", to: { payer: "w", amount: 12000, note: "油费", split: gas.split, merchant: "Chevron", payment: null } },
      { do: "edit", entry: "e2", to: { payer: "w", amount: 12000, note: "油费", split: gas.split, place: "Aldergrove, BC", payment: "Mastercard" } },
    ]);
    const shopLines = historyOf(shopped.l, shopped.lg, [], "s", "zh", clock);
    eq(shopLines.map((x) => x.detail ?? ""), ["地点改成 Aldergrove, BC，支付方式改成 Mastercard", "名称改成 Chevron，去掉了支付方式", ""], "the business, the place and what paid: what each was changed to, or that it was taken off");
    eq(historyOf(shopped.l, shopped.lg, [], "s", "en", clock)[1].detail, "Name now Chevron, paid with taken off", "in English");
    const backShop = applyChange(shopped.l, shopLines[0].action!.change)!.entries[0] as Expense;
    eq([backShop.merchant, backShop.place, backShop.payment], ["Chevron", "Langley, BC", undefined], "changed back: the place it had, and no payment again");
    const moved = play([{ do: "expense", expense: { ...gas, tip: 1500 } }, { do: "edit", entry: "e2", to: { payer: "w", amount: 13000, note: "油费", split: gas.split } }]);
    eq([historyOf(moved.l, moved.lg, [], "s", "zh", clock)[0].detail, (moved.l.entries[0] as Expense).tip], ["金额 $120.00 改成 $130.00，去掉了小费", undefined], "one that changes the amount and doesn't mention them: the tip goes, and the record says so");
  }

  // deleted, brought back and deleted again: only the latest deletion offers to bring it back
  {
    const { l, lg } = play([{ do: "expense", expense: gas }, { do: "out", entry: "e2", at: clock - 3000 }, { do: "back", entry: "e2" }, { do: "out", entry: "e2", at: clock - 1000 }]);
    eq(historyOf(l, lg, [], "s", "zh", clock).map((x) => x.action?.word ?? ""), ["restore", "", "", ""], "deleted twice: only the latest deletion offers to bring it back");
  }

  // paid in another currency, its amount changed without saying: the other currency goes, and changing back brings it back
  {
    const car: Expense = { kind: "expense", id: "e5", at: 5, payer: "s", amount: 4200, note: "租车", split: { how: "equal", among: ["s", "w"] }, rot: 0, paidIn: { currency: "USD", amount: 3000, rate: "1.4" } };
    const { l, lg } = play([{ do: "expense", expense: car }, { do: "edit", entry: "e5", to: { payer: "s", amount: 5000, note: "租车", split: car.split } }]);
    const [edit] = historyOf(l, lg, [], "s", "zh", clock);
    eq([edit.detail, (l.entries[0] as Expense).paidIn], ["金额 $42.00 改成 $50.00，货币或汇率改了", undefined], "an amount changed without saying the currency: no longer in US dollars, and the record says so");
    const { rot: _r3, ...back } = applyChange(l, edit.action!.change)!.entries[0] as Expense;
    const { rot: _r4, ...asWas } = car;
    eq(back, asWas, "changed back: paid in US dollars again, at the same rate, as it was");
  }

  // in English, and a record that is empty
  const en = historyOf(now, log, [], "s", "en", clock);
  eq([en.at(-1)?.text, en.find((l) => l.text.startsWith("Edited"))?.detail, en.at(-7)?.text, en[0].who, en.at(-1)?.who], ["New expense: 晚饭 $186.00", "Amount $186.00 to $200.00, now paid by you, note now 晚饭和酒", "Renamed someone 美美", "Whoever started it", "You"], "in English: the same lines, the detail starting as a sentence does");
  eq(historyOf(start, [], [], "s", "zh", clock), [], "nothing done yet: an empty record");

  // when, as the record says it
  const at = (d: number, h: number, mi: number, y = 2026, mo = 10) => new Date(y, mo, d, h, mi).getTime();
  eq([whenText(at(14, 9, 5), clock, "zh"), whenText(at(13, 21, 30), clock, "zh"), whenText(at(2, 8, 0), clock, "zh"), whenText(at(30, 18, 0, 2025, 11), clock, "zh")], ["今天 09:05", "昨天 21:30", "11月2日 08:00", "2025年12月30日 18:00"], "when, in 中文: today, yesterday, a day this year, a day another year");
  eq([whenText(at(15, 17, 5), clock, "zh"), whenInLine(at(15, 17, 5), clock, "en").replace(/\s/g, " "), whenInLine(at(14, 22, 25), clock, "en").replace(/\s/g, " "), whenInLine(at(2, 8, 0), clock, "en").replace(/\s/g, " ")], ["明天 17:05", "tomorrow 5:05 p.m.", "today 10:25 p.m.", "Nov 2 8:00 a.m."], "and tomorrow, of what is still to come; small in the middle of a line in English");
  eq([whenText(at(14, 9, 5), clock, "en"), whenText(at(13, 21, 30), clock, "en"), whenText(at(2, 8, 0), clock, "en")].map((x) => x.replace(/\s/g, " ")), ["Today 9:05 a.m.", "Yesterday 9:30 p.m.", "Nov 2 8:00 a.m."], "and in English");

  // the record as the server answers it
  const read = asSince({ seq: 3, changes: [{ seq: 1, at: 5, sent: { id: "c1", at: 4, by: "w", change: { do: "title", name: "x" }, extra: 1 } }, { seq: 2, at: 6, lock: true }, { seq: 3, at: 7, sent: { id: "c3" } }, null, { seq: -1, at: 1, lock: false }, { seq: 4, at: "8", lock: true }] });
  eq(read, { seq: 3, changes: [{ seq: 1, at: 5, sent: { id: "c1", at: 4, change: { do: "title", name: "x" }, by: "w" } }, { seq: 2, at: 6, lock: true }] }, "the server's record is read line by line: a change as any change is read, a lock; what is neither is left out");
  for (const x of [null, [], { seq: 1 }, { seq: "1", changes: [] }, { changes: [] }]) ok(asSince(x) === null, `${JSON.stringify(x)} is no record`);

  // 一起认领: one person's claims on one expense in a row are one line; for someone else, they're named
  {
    const hotpot: Expense = { kind: "expense", id: "h", at: 1, payer: "s", amount: 6900, note: "火锅", split: { how: "equal", among: ["s", "w", "m"] }, rot: 0, items: [{ id: "a", name: "牛肉", amount: 3000 }, { id: "b", name: "啤酒", amount: 1200 }, { id: "c", name: "饺子", amount: 1800 }] };
    const claim = (item: string, member: string, portion: number): Change => ({ do: "claim", entry: "h", item, member, portion });
    const steps2: [Change, string][] = [
      [{ do: "expense", expense: hotpot }, "s"],
      [claim("a", "w", 1), "w"],
      [claim("c", "w", 1), "w"],
      [claim("b", "m", 1), "s"],
      [claim("c", "w", 2), "w"],
      [claim("a", "w", 0), "w"],
      [{ do: "edit", entry: "h", to: { payer: "s", amount: 6900, note: "火锅", split: hotpot.split, items: [...hotpot.items!, { id: "d", name: "可乐", amount: 600 }] } }, "s"],
    ];
    let l = start;
    const lg: Logged[] = steps2.map(([change, by], i) => {
      l = applyChange(l, change) ?? l;
      return { seq: i + 1, at: clock + i, sent: { id: `h${i}`, at: clock + i, change, by } };
    });
    const said = historyOf(l, lg, [], "s", "zh", clock + 10);
    eq(said.map((x) => [x.who, x.text, x.detail ?? ""]), [
      ["你", "改了一笔：火锅 $69.00", "小票明细改了"],
      ["小王", "不要 牛肉 了", ""],
      ["小王", "改了 饺子 2 份", ""],
      ["你", "替阿美认领了 啤酒", ""],
      ["小王", "认领了 牛肉、饺子", ""],
      ["你", "记了一笔：火锅 $69.00", ""],
    ], "claims: 小王's two in a row are one line; Steve claiming for 阿美 names her; 2 portions said; unclaiming said; an edit to the lines says so");
    eq(historyOf(l, lg, [], "s", "en", clock + 10).slice(1, 5).map((x) => x.text), ["Unclaimed 牛肉", "Changed 饺子 ×2", "Claimed 啤酒 for 阿美", "Claimed 牛肉, 饺子"], "and in English");
    eq(said.filter((x) => x.text.includes("认领") || x.text.includes("份")).some((x) => x.action), false, "a claim offers nothing to undo: it is undone by claiming again");
  }
}

// ---------- 13. the picture of the plan (结清图) ----------
{
  const at = new Date(2026, 10, 14, 10, 12).getTime();
  const everyone = five.members.map((m) => m.id);
  const spend = (l: Ledger, id: string, payer: string, amount: number) => addExpense(l, { id, at: 1, payer, amount, note: id, split: { how: "equal", among: everyone } });
  // the plan's weekend: dinner, gas, breakfast
  const l = spend(spend(spend(five, "e1", "w", 18600), "e2", "s", 12000), "e3", "m", 8150);
  const plan = settlement(l);
  const p = pictureOf(l, plan, "zh", at);
  eq([p.mark, p.name, p.head, p.clear], ["两清 · All Square", "惠斯勒周末", "4 笔转账，全部两清", false], "the picture's top: the mark, the ledger, how many transfers settle it");
  eq([p.world, pictureOf({ ...l, world: "city" }, plan, "zh", at).world, p.grain === pictureOf(l, plan, "en", at + 1).grain, p.grain !== pictureOf({ ...l, id: "other" }, plan, "zh", at).grain], ["snow", "city", true, true], "it stands on the ledger's own little world; and the ink of its seal is always the same for the same ledger");
  eq([p.scan, p.site, POSTER_URL], ["扫码，下回一起记", "changle.ca/split", "https://changle.ca/split?from=poster"], "the poster sends strangers to the start page with no ledger id or key");
  ok(qrPath(POSTER_URL) !== null, "the public address fits in a code");
  const palette = [...read("src/split/split.css").matchAll(/\.is-tone-(\d+) \{\s*--tone: var\(--gel-([a-z]+)\)/g)];
  eq(palette.map((m) => [Number(m[1]), m[2]]), FACE_GELS.map((gel, i) => [i, gel]), "the poster uses the ledger's face palette in the same order");
  eq(FACE_GELS.length, TONES, "every ledger tone is covered");
  eq(p.rows.map((r) => [r.from.name, r.to.name, r.amount, r.status, r.paid]), [["Jason", "小王", "$77.50", "还没转", false], ["小李", "Steve", "$42.50", "还没转", false], ["小李", "小王", "$31.00", "还没转", false], ["小李", "阿美", "$4.00", "还没转", false]], "each transfer by name, never 你: the whole group reads it");
  const tones = tonesOf(l.members);
  eq(p.rows.map((r) => [r.from.mark, r.from.tone, r.to.mark, r.to.tone]), plan.steps.map((s) => [markOf(nameFor(l, s.from, undefined, "zh")), tones[s.from], markOf(nameFor(l, s.to, undefined, "zh")), tones[s.to]]), "both faces use the ledger's initials and roster colours");
  eq(p.asOf, "11月14日 10:12 的方案。之后又记了账的话，以两清里的为准。", "when it was made, as a date (it is read later), and what to go by after that");
  eq(p.summary, [{ term: "一共花了", value: "$387.50", more: "3 笔" }, { term: "付得最多", value: "小王", more: "$186.00" }, { term: "花得最多", value: "一样多", more: "每人 $77.50" }], "总结 under the plan, by name (no tips or tax recorded: no lines for them; everything shared by all five: 一样多)");
  eq(p.text, [planText(l, plan, "zh"), "一共花了 $387.50 · 3 笔", "付得最多 小王 · $186.00", "花得最多 一样多 · 每人 $77.50", p.asOf, p.scan, p.site].join("\n"), "a screen reader gets the plan, summary, date and public address");
  const en = pictureOf(l, plan, "en", at);
  eq([en.head, en.rows[1].from, en.rows[1].to, en.rows[1].status, en.asOf.replace(/\s/g, " "), en.scan], ["4 transfers and everyone is square", p.rows[1].from, p.rows[1].to, "Not yet", "The plan as of Nov 14, 10:12 a.m.; if more has been recorded since, All Square has the latest.", "Scan to split the next one"], "in English, with the same faces");
  const jan = new Date(2026, 0, 3, 21, 5).getTime();
  eq([dayText(at, "zh"), dayText(at, "en"), dayText(jan, "zh"), dayText(jan, "en")].map((x) => x.replace(/\s/g, " ")), ["11月14日 10:12", "Nov 14, 10:12 a.m.", "1月3日 21:05", "Jan 3, 9:05 p.m."], "the day and time, in either language");

  // paid one by one, then everyone square
  let paid = addTransfer(l, { id: "t1", at: 10, ...plan.steps[0] });
  const one = pictureOf(paid, settlement(paid), "zh", at);
  eq(one.rows.map((r) => [r.status, r.paid]), [["已转", true], ["还没转", false], ["还没转", false], ["还没转", false]], "a transfer marked as paid says so");
  plan.steps.slice(1).forEach((s, i) => (paid = addTransfer(paid, { id: `t${i + 2}`, at: 11 + i, ...s })));
  const square = pictureOf(paid, settlement(paid), "zh", at);
  eq([square.head, square.clear, square.rows.every((r) => r.paid), square.text.split("\n").includes("全部两清了。")], ["全部两清", true, true, true], "everyone square: the picture says so, and is stamped");
  const pair = addExpense(startLedger("p", "两个人", "CAD", five.members.slice(0, 2)), { id: "x", at: 1, payer: "s", amount: 1000, note: "", split: { how: "equal", among: ["s", "w"] } });
  eq(pictureOf(pair, settlement(pair), "en", at).head, "One transfer and everyone is square", "one transfer");

  // a table of many, by who is paid (Steve's Christmas, 2026-12-25: a row each was more than two screens for fourteen people)
  const said = (x: Picture) => [...x.groups.map((g) => `${[g.before, g.who.name, g.after].filter(Boolean).join(" ")} ${g.total}: ${g.rows.map((r) => `${(g.pays ? r.to : r.from).name} ${r.amount}`).join("、")}`), ...x.alone.map((r) => `${r.from.name} > ${r.to.name} ${r.amount}`)];
  eq(said(p), ["转给 小王 $108.50: Jason $77.50、小李 $31.00", "小李 > Steve $42.50", "小李 > 阿美 $4.00"], "whoever is paid by several, with all they get over who pays it; the others alone");
  const table = Array.from({ length: 9 }, (_, i) => ({ id: `p${i}`, name: `客${i}` }));
  const shared = (l: Ledger, id: string, payer: string, amount: number) => addExpense(l, { id, at: 1, payer, amount, note: id, split: { how: "equal", among: table.map((m) => m.id) } });
  let big: Ledger = startLedger("big", "大桌", "CAD", table);
  for (const [i, amount] of [36000, 9900, 9000, 8100].entries()) big = shared(big, `e${i}`, `p${i}`, amount);
  const hub: Ledger = { ...big, hub: "p0" };
  eq(said(pictureOf(hub, settlement(hub), "zh", at)), ["转给 客0 $350.00: 客4 $70.00、客5 $70.00、客6 $70.00、客7 $70.00、客8 $70.00", "客0 转给 $60.00: 客1 $29.00、客2 $20.00、客3 $11.00"], "都转给一个人: everyone to the one who collects, and what that one passes on");
  eq(said(pictureOf(hub, settlement(hub), "en", at))[1].slice(0, 14), "客0 pays $60.00", "in English");
  let [alike, kept, whole] = [0, 0, 0];
  const dice = (() => { let n = 7; return () => (n = (n * 1103515245 + 12345) % 2147483648) / 2147483648; })();
  for (let k = 0; k < 400; k++) {
    let l = startLedger(`r${k}`, "随便", "CAD", table.slice(0, 3 + Math.floor(dice() * 7)));
    const ids = l.members.map((m) => m.id);
    for (let i = 0; i < 1 + dice() * 6; i++) l = addExpense(l, { id: `e${i}`, at: 1, payer: ids[Math.floor(dice() * ids.length)], amount: 100 + Math.floor(dice() * 30000), note: "", split: { how: "equal", among: ids } });
    if (dice() < 0.3) l = { ...l, hub: ids[Math.floor(dice() * ids.length)] };
    const { steps } = settlement(l);
    const { groups, alone } = gathered(steps);
    const line = (s: { from: string; to: string; amount: number }) => `${s.from}>${s.to}:${s.amount}`;
    if ([...groups.flatMap((g) => g.steps), ...alone].map(line).sort().join() === steps.map(line).sort().join()) alike++;
    if (groups.every((g) => g.steps.length > 1 && g.steps.every((s) => (g.pays ? s.from : s.to) === g.id))) kept++;
    if (groups.every((g) => g.pays || steps.filter((s) => s.to === g.id).length === g.steps.length)) whole++;
  }
  eq([alike, kept, whole], [400, 400, 400], "four hundred tables: every transfer in one place, under the one it has in common with the rest, and over whoever is paid all that they get");

  // out of date: once who pays whom, or how much, is no longer what the picture says
  const made: Made = { at, print: stepsPrint(plan) };
  eq([isStale(made, plan), isStale(undefined, plan)], [false, false], "just made: up to date; never made: nothing to be out of date");
  for (const m of l.members) eq(isStale(made, mineFirst(plan, m.id)), false, `just made, it is up to date for ${m.name} too, whose own transfers the page lists first`);
  eq(isStale(made, settlement(addTransfer(l, { id: "t1", at: 10, ...plan.steps[0] }))), false, "a transfer marked as paid since: what the picture says to pay is still right");
  eq(isStale(made, settlement(paid)), false, "everyone paid since: still right");
  const more = spend(l, "e4", "j", 5000);
  eq(isStale(made, settlement(more)), true, "an expense recorded since changes who pays whom: out of date");
  eq(isStale(made, settlement(takeOut(more, "e4", 9))), false, "taken out again: the picture is right again");
  eq(isStale(made, settlement(editExpense(l, "e3", { payer: "m", amount: 8250, note: "e3", split: { how: "equal", among: everyone } }))), true, "an amount changed: out of date");
  eq(isStale({ at, print: stepsPrint(settlement(five)) }, settlement(l)), true, "made before anything was recorded: out of date once something is");

  // a long press on the picture opens the phone's menu (in WeChat's own browser the only way to send it), and on a 收款码
  // (WeChat reads it and pays: what its line under it says, 2026-12-12); on nothing else in 两清
  const css = read("src/split/split.css");
  ok(
    /\}\s*\.split-picture img \{[^}]*-webkit-touch-callout: default;/.test(css) && /\}\s*\.split-qr img \{[^}]*-webkit-touch-callout: default;/.test(css) && (css.match(/-webkit-touch-callout/g) ?? []).length === 2,
    "a long press opens the phone's menu on the picture and on a 收款码, and on nothing else in 两清",
  );

  // what the phone keeps of it, however damaged
  eq(parseSaved(JSON.stringify({ held: [], me: {}, pictures: { L: made, bad: { at: "x", print: 1 }, worse: null, gone: { at: Infinity, print: "" } } })), { held: [], me: {}, pictures: { L: made } }, "the phone's note of each picture comes back as it was; a damaged one doesn't");
  eq(parseSaved(JSON.stringify({ held: [], me: {}, pictures: { bad: 1 } })), { held: [], me: {} }, "and with none whole, there is none");
}

// ---------- 14. the ledger as CSV (导出账目) ----------
{
  const at = (d: number, h: number, mi: number) => new Date(2026, 10, d, h, mi).getTime();
  const everyone = five.members.map((m) => m.id);
  const spend = (l: Ledger, id: string, when: number, payer: string, amount: number, note: string, more: Partial<Expense> = {}) => addExpense(l, { id, at: when, payer, amount, note, split: { how: "equal", among: everyone }, ...more });
  const l = spend(spend(spend(five, "e1", at(13, 19, 30), "w", 18600, "晚饭"), "e2", at(14, 9, 5), "s", 12000, "油费"), "e3", at(14, 10, 0), "m", 8150, "早餐");
  const rows = (csv: string) => csv.slice(1).split("\r\n").slice(0, -1);
  const csv = csvOf(l, "zh");
  eq([csv.charCodeAt(0), csv.endsWith("\r\n"), csv.split("\r\n").length], [0xfeff, true, 6], "a byte-order mark first (so Excel reads Chinese), and every line ends CR LF");
  eq(rows(csv), [
    "日期,类型,备注,分类,谁付的,金额,货币,Steve,小王,阿美,Jason,小李",
    "2026-11-13,花销,晚饭,餐饮,小王,186.00,CAD,-37.20,148.80,-37.20,-37.20,-37.20",
    "2026-11-14,花销,油费,交通,Steve,120.00,CAD,96.00,-24.00,-24.00,-24.00,-24.00",
    "2026-11-14,花销,早餐,餐饮,阿美,81.50,CAD,-16.30,-16.30,65.20,-16.30,-16.30",
    ",合计,,,,387.50,CAD,42.50,108.50,4.00,-77.50,-77.50",
  ], "the plan's weekend: a row for each expense (the day it was spent: the day it was recorded, when it says none), its kind of spending, a column for each person, and the totals: where everyone stands");

  // a payment, one taken out, and each column adding up to where its person stands
  const paid = takeOut(addTransfer(spend(l, "e4", at(14, 11, 0), "j", 999, "咖啡"), { id: "t1", at: at(14, 12, 0), from: "j", to: "w", amount: 7750 }), "e4", at(14, 11, 5));
  const lines = rows(csvOf(paid, "zh"));
  eq([lines.length, lines[4], lines.at(-1)], [6, "2026-11-14,转账,Jason 给 小王,,Jason,77.50,CAD,0.00,-77.50,0.00,77.50,0.00", ",合计,,,,387.50,CAD,42.50,31.00,4.00,0.00,-77.50"], "a payment: for the one who made it, against the one paid; a deleted expense isn't there");
  const nums = (line: string) => line.split(",").slice(7).map((x) => Math.round(Number(x) * 100));
  const body = lines.slice(1, -1).map(nums);
  ok(body.every((r) => r.reduce((a, b) => a + b, 0) === 0), "every row adds up to nothing across the people");
  eq(everyone.map((_, i) => body.reduce((a, r) => a + r[i], 0)), everyone.map((id) => balances(paid)[id]), "and each person's column adds up to where they stand");
  eq(nums(lines.at(-1)!), everyone.map((id) => balances(paid)[id]), "which is the last row");

  // paid in another currency: three columns more, in a ledger that has any
  const away = spend(spend(l, "e5", at(14, 13, 0), "s", 4200, "租车", { paidIn: { currency: "USD", amount: 3000, rate: "1.4" } }), "e6", at(14, 14, 0), "w", 2730, "拉面", { paidIn: { currency: "JPY", amount: 3000, rate: "0.0091" } });
  const abroad = rows(csvOf(away, "en"));
  eq([abroad[0], abroad[1], abroad[4], abroad[5]], [
    "Date,Type,Note,Category,Paid by,Amount,Currency,Paid in,Amount paid,Rate,Steve,小王,阿美,Jason,小李",
    "2026-11-13,Expense,晚饭,Food & drink,小王,186.00,CAD,,,,-37.20,148.80,-37.20,-37.20,-37.20",
    "2026-11-14,Expense,租车,Transport,Steve,42.00,CAD,USD,30.00,1.4,33.60,-8.40,-8.40,-8.40,-8.40",
    "2026-11-14,Expense,拉面,Food & drink,小王,27.30,CAD,JPY,3000,0.0091,-5.46,21.84,-5.46,-5.46,-5.46",
  ], "in English; paid in another currency: what was paid, in that currency's own units, and at what rate");

  // the day it says it was spent; and the tips and tax, in the ledger's currency, in a ledger that has any
  const tipped = spend(spend(l, "e7", at(15, 9, 0), "s", 12300, "Joe's", { tip: 1800, tax: 525, date: "2026-11-12" }), "e8", at(15, 10, 0), "w", 4000, "Lunch", { paidIn: { currency: "USD", amount: 3000, rate: "1.3333" }, tip: 450 });
  const withExtras = rows(csvOf(tipped, "zh"));
  eq([withExtras[0], withExtras[4], withExtras[5], withExtras.at(-1)], [
    "日期,类型,备注,分类,谁付的,金额,货币,原来付的货币,原来付了多少,汇率,小费,税,Steve,小王,阿美,Jason,小李",
    "2026-11-12,花销,Joe's,其他,Steve,123.00,CAD,,,,18.00,5.25,98.40,-24.60,-24.60,-24.60,-24.60",
    "2026-11-15,花销,Lunch,餐饮,小王,40.00,CAD,USD,30.00,1.3333,6.00,,-8.00,32.00,-8.00,-8.00,-8.00",
    ",合计,,,,550.50,CAD,,,,24.00,5.25,132.90,115.90,-28.60,-110.10,-110.10",
  ], "the day an expense says it was spent; tips and tax, the other currency's at its own rate, and their totals");
  const shopped = rows(csvOf(spend(spend(l, "e9", at(15, 9, 0), "s", 2000, "", { merchant: "McDonald's", place: "Aldergrove, BC", payment: "Mastercard" }), "e10", at(15, 10, 0), "w", 1000, "茶", { payment: "现金" }), "en"));
  eq([shopped[0], shopped[4], shopped[5], shopped.at(-1)], [
    "Date,Type,Note,Category,Name,Place,Paid with,Paid by,Amount,Currency,Steve,小王,阿美,Jason,小李",
    "2026-11-15,Expense,,Food & drink,McDonald's,\"Aldergrove, BC\",Mastercard,Steve,20.00,CAD,16.00,-4.00,-4.00,-4.00,-4.00",
    "2026-11-15,Expense,茶,Food & drink,,,现金,小王,10.00,CAD,-2.00,8.00,-2.00,-2.00,-2.00",
    ",Total,,,,,,,417.50,CAD,56.50,112.50,-2.00,-83.50,-83.50",
  ], "where it was bought and how it was paid: three columns after the note, in a ledger that has any, blank where an expense says none");

  // what someone typed: quoted where CSV needs it, and never taken for a formula
  const odd = addExpense(startLedger("o", "o", "JPY", [{ id: "a", name: "=A" }, { id: "b", name: "B,C" }]), { id: "x", at: at(14, 8, 0), payer: "b", amount: 3001, note: '晚饭, "大"餐', split: { how: "equal", among: ["a", "b"] } });
  const oddRows = csvOf(odd, "zh").slice(1).split("\r\n");
  eq([oddRows[0], oddRows[1]], ["日期,类型,备注,分类,谁付的,金额,货币,'=A,\"B,C\"", "2026-11-14,花销,\"晚饭, \"\"大\"\"餐\",餐饮,\"B,C\",3001,JPY,-1501,1501"], "a comma or a quote: in quotes; a name like a formula: shown, not run; yen in whole yen, the odd one to whose turn it is");
  const formulas = ["=1+1", "+1", "-1", "@x"].map((note, i) => rows(csvOf(spend(five, `f${i}`, at(14, 8, 0), "s", 500, note), "zh"))[1].split(",")[2]);
  eq(formulas, ["'=1+1", "'+1", "'-1", "'@x"], "a note that starts like a formula gets a ' in front");
  eq(rows(csvOf(five, "zh")).length, 2, "nothing recorded: the headings and the totals");
  eq([datedName(at(14, 10, 12), "csv"), datedName(new Date(2026, 0, 3).getTime(), "png")], ["all-square-2026-11-14.csv", "all-square-2026-01-03.png"], "the file's name: plain letters, and the day");
}

// ---------- 15. receipt photos ----------
{
  eq([fitWithin(4032, 3024), fitWithin(3024, 4032), fitWithin(1200, 900), fitWithin(1600, 10), fitWithin(20000, 1)], [{ width: 1600, height: 1200 }, { width: 1200, height: 1600 }, { width: 1200, height: 900 }, { width: 1600, height: 10 }, { width: PHOTO_EDGE, height: 1 }], "a phone's photo, its long side made 1600, its shape kept; one smaller already left as it is; never thinner than a pixel");
  eq([megabytes(0), megabytes(1), megabytes(1024 * 1024), megabytes(412.4 * 1024 * 1024), megabytes(500 * 1024 * 1024)], ["0", "1", "1", "412", "500"], "megabytes as they are said: whole ones, and never 0 for something that takes room");
  const cases: [number, unknown, PhotoTrouble][] = [
    [401, "signin", "signin"],
    [413, "quota", "quota"],
    [413, "big", "big"],
    [429, "limit", "limit"],
    [423, "locked", "locked"],
    [403, "key", "key"],
    [404, "gone", "gone"],
    // (an address the server doesn't have: as good as no answer)
    [404, "notfound", "away"],
    [400, "bad", "bad"],
    [0, undefined, "away"],
  ];
  eq(cases.map(([status, error]) => troubleOf(status, error)), cases.map(([, , t]) => t), "each answer of the server's said as its own trouble; no answer is no connection");
  const words = Object.values(TROUBLE_WORD);
  ok(words.every((w) => W[w].zh.endsWith("。") && /[.]$/.test(W[w].en)), "and each trouble said in a sentence, in both languages");

  // 照片空间: the room left, in receipts
  const MB = 1024 * 1024;
  eq([receiptsLeft(0, QUOTA), receiptsLeft(412 * MB, QUOTA), receiptsLeft(499.9 * MB, QUOTA), receiptsLeft(QUOTA, QUOTA), receiptsLeft(QUOTA + 5, QUOTA)], [1_700, 307, 0, 0, 0], "about how many more receipts fit: in hundreds past a thousand, never below none");
  ok(W.storageNone.zh.includes(new Intl.NumberFormat("zh-CN").format(receiptsLeft(0, QUOTA))) && W.storageNone.en.includes(new Intl.NumberFormat("en-CA").format(receiptsLeft(0, QUOTA))), "an empty room says the receipts it holds as the room left would say them");
}

// ---------- 16. a receipt's tip and tax on the screen, and the summary ----------
{
  const people = [{ id: "s", name: "Steve" }, { id: "w", name: "小王" }, { id: "m", name: "阿美" }];
  const start = startLedger("X", "周末", "CAD", people);
  const even: Split = { how: "equal", among: ["s", "w", "m"] };
  const dinner: Expense = { kind: "expense", id: "e1", at: 1, payer: "s", amount: 12300, note: "Joe's", split: even, rot: 0, tip: 1800, tax: 525 };
  const withDinner: Ledger = { ...start, entries: [dinner] };

  // the draft: none to start; an expense opened says its own, in the currency it was paid in
  const fresh = blankDraft(start, "s", 1);
  eq([fresh.tip, fresh.tax], ["", ""], "a new expense starts with no tip or tax");
  const opened = draftOf(dinner, withDinner);
  eq([opened.tip, opened.tax], ["18.00", "5.25"], "an expense opened says the tip and tax it keeps");
  eq([saying(opened, withDinner)?.tip, saying(opened, withDinner)?.tax], [1800, 525], "and saved as it is, says them as they were");
  const usdDinner: Expense = { ...dinner, amount: 16000, paidIn: { currency: "USD", amount: 12000, rate: "1.3333" }, tip: 1800, tax: 900 };
  const inUsd = draftOf(usdDinner, { ...start, entries: [usdDinner] });
  eq([inUsd.currency, inUsd.tip, inUsd.tax], ["USD", "18.00", "9.00"], "paid in US dollars: said in US dollars");
  const yen: Expense = { ...dinner, amount: 3488, paidIn: { currency: "JPY", amount: 3200, rate: "0.0109" }, tip: 300, tax: 290 };
  eq([draftOf(yen, { ...start, entries: [yen] }).tip, draftOf(yen, { ...start, entries: [yen] }).tax], ["300", "290"], "in yen: whole yen");
  const odd: Expense = { ...dinner, paidIn: { currency: "XTS", amount: 9000, rate: "1.3667" }, tip: 1000 };
  const oddDraft = draftOf(odd, { ...start, entries: [odd] });
  eq([oddDraft.tip, "tip" in (saying(oddDraft, { ...start, entries: [odd] }) ?? {})], ["", false], "paid in a currency these screens can't show: not shown, and left unsaid (the ledger keeps it)");
  // a currency picked anew empties them: they were in the old one
  eq([payIn(opened, "USD", withDinner, null, 1).tip, payIn(opened, "USD", withDinner, null, 1).tax], ["", ""], "a currency picked anew: no tip or tax");
  eq([payIn(inUsd, "CAD", withDinner, null, 1).tip, payIn(inUsd, "USD", withDinner, null, 1).tip], ["", "18.00"], "back to the ledger's own: none either; the same one again changes nothing");
  // what is kept: sums in that currency, and none when together they are more than the amount
  eq(extrasOf({ ...opened, tip: "20", tax: "" }), { tip: 2000, tax: null }, "a tip typed, the tax emptied");
  eq(extrasOf({ ...opened, tip: "abc", tax: "0" }), { tip: null, tax: null }, "a tip that isn't a sum, a tax of nothing: none");
  eq(extrasOf({ ...opened, tip: "18.005" }), { tip: null, tax: 525 }, "a tip with more cents than dollars have: none");
  eq([extrasOf({ ...opened, tip: "100", tax: "30" }), extrasOver({ ...opened, tip: "100", tax: "30" })], [{ tip: null, tax: null }, true], "together more than the amount ($123.00): neither is kept, and the sheet says so");
  eq([extrasOf({ ...opened, tip: "100", tax: "23" }), extrasOver({ ...opened, tip: "100", tax: "23" })], [{ tip: 10000, tax: 2300 }, false], "together all of it: both kept");
  eq([extrasOf({ ...opened, text: "10" }), extrasOver({ ...opened, text: "10" })], [{ tip: null, tax: null }, true], "the amount typed down below them: neither");
  eq([saying({ ...opened, text: "10" }, withDinner)?.tip, saying({ ...opened, text: "10" }, withDinner)?.tax], [null, null], "and saved so, it says there are none");
  const saved = applyChange(withDinner, { do: "edit", entry: "e1", to: saying({ ...opened, tip: "20" }, withDinner)! });
  eq([(saved?.entries[0] as Expense | undefined)?.tip, (saved?.entries[0] as Expense | undefined)?.tax], [2000, 525], "a tip put right in the sheet goes into the ledger");

  // said on the row and under the amount: in the currency it was paid in
  eq([extrasText(1800, 525, "CAD", "zh"), extrasText(1800, 525, "CAD", "en")], ["小费 $18.00 · 税 $5.25", "tip $18.00 · tax $5.25"], "a tip and tax, in both languages");
  eq([extrasText(null, 900, "USD", "zh"), extrasText(300, undefined, "JPY", "en"), extrasText(undefined, null, "CAD", "zh")], ["税 US$9.00", "tip JP¥300", null], "one of them, in the currency paid in; neither: nothing to say");

  // the summary
  const tickets: Expense = { kind: "expense", id: "e2", at: 2, payer: "w", amount: 6000, note: "票", split: { how: "shares", shares: { w: 2, m: 1 } }, rot: 0 };
  const usdLunch: Expense = { kind: "expense", id: "e3", at: 3, payer: "s", amount: 4000, note: "午饭", split: even, rot: 0, paidIn: { currency: "USD", amount: 3000, rate: "1.3333" }, tip: 450, tax: 300 };
  const gone: Expense = { kind: "expense", id: "e4", at: 4, payer: "m", amount: 99900, note: "删掉的", split: even, rot: 0, tip: 5000, gone: 5 };
  const paidBack = { kind: "transfer" as const, id: "t1", at: 6, from: "w", to: "s", amount: 2000 };
  const trip: Ledger = { ...start, entries: [dinner, tickets, usdLunch, gone, paidBack] };
  const sum = summaryOf(trip);
  eq([sum.spent, sum.count], [12300 + 6000 + 4000, 3], "spent in all, over the expenses that count (not one deleted, not a transfer)");
  eq([inLedger(450, usdLunch), inLedger(300, usdLunch), inLedger(1800, dinner)], [600, 400, 1800], "a tip or tax paid in another currency comes across at its expense's own rate");
  eq([sum.tips, sum.tipped, sum.tax, sum.taxed], [1800 + 600, 2, 525 + 400, 2], "the tips and tax the receipts said, and on how many");
  eq(sum.paidMost, { who: ["s"], amount: 12300 + 4000 }, "who paid the most");
  const shares = (id: string) => [dinner, tickets, usdLunch].reduce((a, e) => a + (portions(e.amount, e.split, e.rot, ["s", "w", "m"])[id] ?? 0), 0);
  eq(sum.spentMost, { who: ["w"], amount: shares("w") }, `whose share came to the most (小王 ${shares("w")}, against 阿美 ${shares("m")} and Steve ${shares("s")})`);
  const pair = summaryOf({ ...start, entries: [{ ...tickets, payer: "w", split: { how: "equal", among: ["m", "w"] } }, { ...tickets, id: "e5", payer: "s", split: { how: "equal", among: ["w", "m"] } }] });
  eq([pair.paidMost, pair.spentMost], [{ who: ["s", "w"], amount: 6000 }, { who: ["w", "m"], amount: 6000 }], "two who came to the same: both, in the roster's order");
  // fourteen share $1,239.90: odd cents make nobody the one who spent the most
  const crowd = Array.from({ length: 14 }, (_, i) => ({ id: `c${i}`, name: `客${i}` }));
  const all14 = { how: "equal" as const, among: crowd.map((m) => m.id) };
  const big: Ledger = { ...start, members: crowd, entries: [{ ...tickets, payer: "c0", amount: 51660, split: all14 }, { ...tickets, id: "e6", payer: "c1", amount: 72330, split: all14, rot: 1 }] };
  eq([summaryOf(big).spentMost!.who.length, summaryOf(big).spentMost!.about, summaryLines(big, undefined, "zh").at(-1), summaryLines(big, undefined, "en").at(-1)!.more], [14, true, { term: "花得最多", value: "一样多", more: "每人约 $88.57" }, "about $88.57 each"], "a cent apart is the same: 一样多, about so much each");
  const dozen: Ledger = { ...big, entries: [...big.entries, { ...tickets, id: "e7", payer: "c0", amount: 12000, split: { how: "equal", among: crowd.slice(2).map((m) => m.id) } }] };
  eq([summaryLines(dozen, undefined, "zh").at(-1), summaryLines(dozen, undefined, "en").at(-1)!.value], [{ term: "花得最多", value: "12 个人一样多", more: "每人约 $98.57" }, "12 people, the same"], "twelve of them: how many, not a dozen names");
  eq(summaryOf(start), { spent: 0, count: 0, refunds: 0, refunded: 0, tips: 0, tipped: 0, tax: 0, taxed: 0, paidMost: null, spentMost: null }, "nothing spent: nothing to say of anyone");
}

// ---------- 17. the day it was spent, on the screen ----------
{
  const people = [{ id: "s", name: "Steve" }, { id: "w", name: "小王" }];
  const start = startLedger("Y", "周末", "CAD", people);
  const both: Split = { how: "equal", among: ["s", "w"] };
  const noon = (m: number, d: number) => new Date(2026, m - 1, d, 12).getTime();
  // a day on this phone's calendar, and the one before it
  eq([localDay(noon(11, 15)), localDay(new Date(2026, 0, 1, 0, 0).getTime()), localDay(new Date(2026, 11, 31, 23, 59).getTime())], ["2026-11-15", "2026-01-01", "2026-12-31"], "the day a moment falls on, on this phone");
  eq([dayBefore("2026-11-15"), dayBefore("2026-03-01"), dayBefore("2028-03-01"), dayBefore("2026-01-01")], ["2026-11-14", "2026-02-28", "2028-02-29", "2025-12-31"], "the day before: over a month, a leap year and a year");
  // a day as a person reads it
  eq([dayLabel("2026-11-15", "2026-11-15", "zh"), dayLabel("2026-11-14", "2026-11-15", "zh"), dayLabel("2026-11-12", "2026-11-15", "zh"), dayLabel("2026-11-12", "2026-11-15", "zh", true), dayLabel("2025-12-31", "2026-11-15", "zh")], ["今天", "昨天", "11月12日", "11月12日周四", "2025年12月31日"], "今天, 昨天, a day, with its weekday, from another year");
  eq([dayLabel("2026-11-15", "2026-11-15", "en"), dayLabel("2026-11-14", "2026-11-15", "en"), dayLabel("2026-11-12", "2026-11-15", "en", true), dayLabel("2025-12-31", "2026-11-15", "en")], ["Today", "Yesterday", "Thu, Nov 12", "Dec 31, 2025"], "in English");
  eq(dayLabel("2026-01-01", "2026-01-02", "zh"), "昨天", "yesterday across a year's end");

  // the draft: today for a new one; for one opened, the day it says, or none
  eq(blankDraft(start, "s", noon(11, 15)).date, "2026-11-15", "a new expense is spent today");
  const dated: Expense = { kind: "expense", id: "e1", at: noon(11, 15), payer: "s", amount: 2000, note: "午饭", split: both, rot: 0, date: "2026-11-12" };
  const undated: Expense = { ...dated, id: "e2" };
  delete undated.date;
  eq([draftOf(dated, { ...start, entries: [dated] }).date, draftOf(undated, { ...start, entries: [undated] }).date], ["2026-11-12", ""], "opened: the day it says; one that says none: none (the day it was recorded stands for it)");
  eq([saying(draftOf(dated, { ...start, entries: [dated] }), start)?.date, "date" in (saying(draftOf(undated, { ...start, entries: [undated] }), start) ?? {})], ["2026-11-12", false], "saved: the day it says, and nothing said of one it doesn't");
  eq(saying({ ...draftOf(undated, { ...start, entries: [undated] }), date: "2026-11-10" }, start)?.date, "2026-11-10", "a day picked for one that said none: said");
  const odd: Expense = { ...dated, paidIn: { currency: "XTS", amount: 9000, rate: "1.3667" } };
  eq(saying(draftOf(odd, { ...start, entries: [odd] }), start)?.date, "2026-11-12", "paid in a currency these screens can't show: the day is still said (it has nothing to do with the currency)");
  eq(payIn(draftOf(dated, { ...start, entries: [dated] }), "USD", start, null, 1).date, "2026-11-12", "another currency picked: the day stays");

  // the expenses by day: the latest day first; in a day, the latest recorded first; one with no day goes by the day it was recorded
  const e = (id: string, at: number, date?: string): Expense => ({ kind: "expense", id, at, payer: "s", amount: 100, note: id, split: both, rot: 0, ...(date ? { date } : {}) });
  const days = byDay([e("a", noon(11, 13)), e("b", noon(11, 15), "2026-11-12"), e("c", noon(11, 14)), e("d", noon(11, 14) + 1000), e("f", noon(11, 15))]);
  eq(days.map(([day, xs]) => [day, xs.map((x) => x.id)]), [["2026-11-15", ["f"]], ["2026-11-14", ["d", "c"]], ["2026-11-13", ["a"]], ["2026-11-12", ["b"]]], "by day, latest first; a receipt from three days ago under its own day");
  eq([spentOn(e("x", noon(11, 15))), spentOn(e("y", noon(11, 15), "2026-01-02"))], ["2026-11-15", "2026-01-02"], "the day each was spent");

  // the summary's lines: 你 on the page, names on the picture; tips and tax on how many expenses
  const three = startLedger("Z", "周末", "CAD", [...people, { id: "m", name: "阿美" }]);
  const tipped: Ledger = { ...three, entries: [{ ...dated, tip: 300 }, { ...undated, payer: "w", tip: 200, tax: 100 }] };
  eq(summaryLines(tipped, "s", "zh"), [
    { term: "一共花了", value: "$40.00", more: "2 笔" },
    { term: "小费", value: "$5.00", more: "2 笔里的" },
    { term: "税", value: "$1.00", more: "1 笔里的" },
    { term: "付得最多", value: "你、小王", more: "$20.00" },
    { term: "花得最多", value: "你、小王", more: "$20.00" },
  ], "the page's summary: what each line is, its sum, and what it is over (two of the three came to the most: both)");
  eq(summaryLines(tipped, undefined, "en").map((x) => `${x.term}: ${x.value} (${x.more})`), ["Spent: $40.00 (2 expenses)", "Tips: $5.00 (on 2 expenses)", "Tax: $1.00 (on 1 expense)", "Paid the most: Steve, 小王 ($20.00)", "Spent the most: Steve, 小王 ($20.00)"], "in English, by name");
  const evenly: Ledger = { ...start, entries: tipped.entries };
  eq(summaryLines(evenly, "s", "zh").slice(3), [{ term: "付得最多", value: "一样多", more: "每人 $20.00" }, { term: "花得最多", value: "一样多", more: "每人 $20.00" }], "everyone in the ledger came to the most: 一样多, and what each came to");
  eq(summaryLines(evenly, undefined, "en").slice(3).map((x) => `${x.term}: ${x.value} (${x.more})`), ["Paid the most: All the same ($20.00 each)", "Spent the most: All the same ($20.00 each)"], "in English");
  eq(summaryLines(start, "s", "zh"), [], "nothing spent: no summary at all");
}

// ---------- 18. where it was bought and how it was paid, on the screen ----------
{
  const people = [{ id: "s", name: "Steve" }, { id: "w", name: "小王" }];
  const start = startLedger("Z", "周末", "CAD", people);
  const both: Split = { how: "equal", among: ["s", "w"] };
  const fresh = blankDraft(start, "s", Date.now());
  eq([fresh.merchant, fresh.place, fresh.payment], ["", "", ""], "a new expense: no business, place or what paid");
  const bought: Expense = { kind: "expense", id: "e1", at: 1, payer: "s", amount: 2000, note: "", split: both, rot: 0, merchant: "McDonald's", place: "Aldergrove, BC", payment: "Mastercard" };
  const opened = draftOf(bought, { ...start, entries: [bought] });
  eq([opened.merchant, opened.place, opened.payment], ["McDonald's", "Aldergrove, BC", "Mastercard"], "one opened: what it says");
  const typed = saying({ ...fresh, text: "20", merchant: "  Tim Hortons ", place: "", payment: "Visa" }, start);
  eq([typed?.merchant, typed?.place, typed?.payment], ["Tim Hortons", null, "Visa"], "saved: each as typed, and one left empty said as none, so one emptied here is taken off");
  const emptied = applyChange({ ...start, entries: [bought] }, { do: "edit", entry: "e1", to: saying({ ...opened, place: "" }, { ...start, entries: [bought] })! });
  eq([(emptied?.entries[0] as Expense).merchant, (emptied?.entries[0] as Expense).place], ["McDonald's", undefined], "an expense opened and its place emptied: the place goes, the rest stays");
  eq(applyChange({ ...start, entries: [bought] }, { do: "edit", entry: "e1", to: saying(opened, { ...start, entries: [bought] })! }), null, "opened and saved untouched: nothing changes");
  // a change that didn't get to the server, said by what it was for: the note, or else the business
  eq(lostLine(start, { id: "c", at: 1, change: { do: "expense", expense: bought } }, "zh"), "记一笔：McDonald's $20.00", "a change that didn't get there, with no note: said by the business");
}

// ---------- 19. a receipt read, put into an expense (记一笔, and each of 几张小票) ----------
{
  const start = startLedger("R", "周末", "CAD", [{ id: "s", name: "Steve" }, { id: "w", name: "小王" }]);
  const d = blankDraft(start, "s", Date.now());
  const read = { total: "20.00", currency: "CAD", merchant: "McDonald's", tip: null, tax: "1.38", date: "2026-11-16", place: "Aldergrove, BC", payment: "Mastercard" };
  const got = readInto(d, read, start, null, Date.now());
  eq(got && [got.text, got.currency, got.merchant, got.place, got.payment, got.tip, got.tax, got.date, got.note], ["20.00", "CAD", "McDonald's", "Aldergrove, BC", "Mastercard", "", "1.38", "2026-11-16", ""], "the total, the business, place and what paid, the tax, the day; the note left as it was");
  const typed = readInto({ ...d, merchant: "麦当劳", payment: "Visa" }, read, start, null, Date.now());
  eq([typed?.merchant, typed?.place, typed?.payment], ["麦当劳", "Aldergrove, BC", "Visa"], "what was typed before it was read stays");
  eq(readInto(d, read, start, null, Date.now(), true)?.date, d.date, "a day picked by hand stays");
  eq(readInto(d, { ...read, currency: "JPY", total: "12.50" }, start, null, Date.now()), null, "a total the currency can't be (cents in yen): none");
  eq(readInto(d, { ...read, currency: "USD" }, start, null, Date.now())?.currency, "USD", "in another currency the site knows: that one");
  const usd = readInto(d, { ...read, currency: "USD" }, start, null, Date.now())!;
  eq([draftProblem(usd, start)?.what, saying(usd, start)], ["rate", null], "in another currency with no rate to be had: not recorded as it is (几张小票 says so on its row)");
  const usdRated = readInto(d, { ...read, currency: "USD" }, start, { USD: 1, CAD: 1.4 } as never, Date.now())!;
  eq(draftProblem(usdRated, start), null, "with today's rates: recorded, converted");
  eq(readInto(d, { ...read, tip: "99.999" }, start, null, Date.now())?.tip, "", "a tip that isn't a sum in it: none");
}

// ---------- 20. one bill seen before, or twice (几张小票 leaves it out or takes it in, 记一笔 says so) ----------
{
  const both: Split = { how: "equal", among: ["s", "w"] };
  const mc: Expense = { kind: "expense", id: "e1", at: Date.parse("2026-11-16T20:00:00"), payer: "s", amount: 2000, note: "", split: both, rot: 0, merchant: "McDonald's", date: "2026-11-16" };
  const typedOnly: Expense = { kind: "expense", id: "e2", at: Date.parse("2026-11-17T20:00:00"), payer: "s", amount: 850, note: "咖啡", split: both, rot: 1, date: "2026-11-17" };
  const abroadOne: Expense = { kind: "expense", id: "e3", at: Date.parse("2026-11-17T21:00:00"), payer: "s", amount: 1401, note: "", split: both, rot: 0, merchant: "Starbucks", date: "2026-11-17", paidIn: { currency: "USD", amount: 1000, rate: "1.4012" } };
  const gone: Expense = { kind: "expense", id: "e4", at: Date.parse("2026-11-15T20:00:00"), payer: "s", amount: 1500, note: "", split: both, rot: 1, merchant: "Kiosk", date: "2026-11-15", gone: 5 };
  const l = { ...startLedger("T", "周末", "CAD", [{ id: "s", name: "Steve" }, { id: "w", name: "小王" }]), entries: [mc, typedOnly, abroadOne, gone] };
  const said = (total: number, merchant: string, date = "2026-11-16", currency = "CAD", tip = 0, time?: string): Said => ({ total, tip, currency, date, merchant, ...(time ? { time } : {}) });
  eq(twinIn(l, said(2000, "McDonald's"))?.id, "e1", "the same total, day and business: the one recorded");
  eq(twinIn(l, said(2000, "MCDONALDS"))?.id, "e1", "the business told apart only by its letters and digits");
  eq([twinIn(l, said(2001, "McDonald's")), twinIn(l, said(2000, "McDonald's", "2026-11-17")), twinIn(l, said(2000, "Wendy's"))], [null, null, null], "another total, day or business: not the same");
  eq(twinIn(l, said(2000, "")), null, "a business read on one side only: not the same");
  eq(twinIn(l, said(850, "", "2026-11-17"))?.id, "e2", "a business read on neither: the total and the day say it");
  eq(twinIn(l, said(1000, "Starbucks", "2026-11-17", "USD"))?.id, "e3", "paid in another currency: what was paid in it");
  eq(twinIn(l, said(1401, "Starbucks", "2026-11-17")), null, "and not what it came to");
  eq(twinIn(l, said(1500, "Kiosk", "2026-11-15")), null, "one taken out of the ledger doesn't count");
  eq(twinIn(l, said(2000, "McDonald's"), "e1"), null, "the one being changed doesn't count");
  const noDay: Expense = { ...mc, id: "e5", date: undefined, at: Date.parse("2026-11-18T12:00:00") };
  eq(twinIn({ ...l, entries: [noDay] }, said(2000, "McDonald's", localDay(noDay.at)))?.id, "e5", "one with no day: the day it was recorded");
  const draft = { ...blankDraft(l, "s", Date.now()), currency: "CAD", text: "20.00", merchant: " McDonald's ", date: "" };
  eq(saidOf(draft, "2026-11-16"), said(2000, "McDonald's"), "what an expense being typed says (no day picked: today's)");
  eq(saidOf({ ...draft, tip: "2.50" }, "2026-11-16", "21:04"), said(2000, "McDonald's", "2026-11-16", "CAD", 250, "21:04"), "with the tip in it and the time read");
  eq(saidOf({ ...draft, text: "" }, "2026-11-16"), null, "nothing without an amount");
  ok(sameBill(said(2000, "McDonald's"), said(2000, "mcdonalds")), "two receipts the same");
  // an itemized receipt and its card slip (Steve, 2026-11-21: Deer Garden, $40.45; the slip, $45.30 with a $4.85 tip)
  const receipt = said(4045, "Deer Garden", "2026-10-15", "CAD", 0, "21:01");
  const slip = said(4530, "DEER GARDEN SIGNATURE", "2026-10-15", "CAD", 485, "21:04");
  ok(sameBill(receipt, slip) && sameBill(slip, receipt), "a receipt and the slip that adds the tip: one bill (what was paid before the tip, the day, the name inside the other, the time)");
  ok(sameBill(receipt, { ...slip, merchant: "SQ *DEER GARDEN" }) && sameBill(receipt, { ...slip, time: undefined }), "a slip's name with something before it; a time read on one only");
  eq(
    [sameBill(receipt, { ...slip, tip: 400 }), sameBill(receipt, { ...slip, date: "2026-10-16" }), sameBill(receipt, { ...slip, time: "23:05" }), sameBill(receipt, { ...slip, merchant: "Deer Run" }), sameBill(receipt, { ...slip, currency: "USD" })],
    [false, false, false, false, false],
    "not one bill: another sum before the tip, another day, more than two hours apart, another business, another currency",
  );
  eq([sameBill(said(900, "A&W"), said(900, "AWESOME SUSHI")), sameBill(said(900, "A&W"), said(900, "a&w"))], [false, true], "a name of fewer than four letters only as itself");
  eq(sameBill(receipt, { ...slip, merchant: "" }), false, "a name read on one only: not the same");
  const join = joinBill(
    { ...draft, text: "40.45", tax: "1.93", merchant: "Deer Garden", place: "Vancouver, BC", payment: "", date: "2026-10-15" },
    { ...draft, text: "45.30", tip: "4.85", merchant: "Deer Garden Signature", place: "", payment: "Debit", date: "2026-10-15" },
  );
  eq([join.text, join.tip, join.tax, join.merchant, join.place, join.payment, join.date], ["45.30", "4.85", "1.93", "Deer Garden", "Vancouver, BC", "Debit", "2026-10-15"], "put together: the total with the tip and its tip, the tax, the shorter name, where and how it was paid");
  eq(joinBill({ ...draft, text: "45.30", tip: "4.85" }, { ...draft, text: "40.45", tax: "1.93" }).text, "45.30", "the slip first: the same");
  const dinner: Expense = { ...mc, id: "e6", amount: 4045, merchant: "Deer Garden", date: "2026-10-15", tax: 193 };
  eq(twinIn({ ...l, entries: [dinner] }, slip)?.id, "e6", "its card slip, once the receipt is recorded: the bill recorded");
  eq(twinIn({ ...l, entries: [{ ...dinner, amount: 4530, tip: 485 }] }, receipt)?.id, "e6", "and the receipt, once the slip with its tip is");
  // a batch, read in any order: of two the first stays; one recorded already comes first
  const a = said(500, "Tim Hortons", "2026-11-18");
  eq(twinsOf([{ said: a, kept: true }, { said: a, kept: true }, { said: null, kept: false }], l), [null, { row: 0 }, null], "the second of two: like the first; one not read: nothing yet");
  eq(twinsOf([{ said: null, kept: false }, { said: a, kept: true }], l), [null, null], "the first not read yet: the second stands for now");
  eq(twinsOf([{ said: a, kept: true }, { said: a, kept: true }], l)[1], { row: 0 }, "once the first is read, the second is like it (read in the other order)");
  eq(twinsOf([{ said: a, kept: false }, { said: a, kept: true }], l), [null, null], "the first left out by hand: the second is the one recorded");
  eq(twinsOf([{ said: said(2000, "McDonald's"), kept: true }, { said: said(2000, "McDonald's"), kept: true }], l), [{ ledger: mc }, { ledger: mc }], "both like one recorded: both say so");
  eq(twinsOf([{ said: receipt, kept: true }, { said: said(900, "Wendy's", "2026-10-15"), kept: true }, { said: slip, kept: true }], l), [null, null, { row: 0 }], "a slip two rows after its receipt: that row's bill");
}

// ---------- 21. 每个人: everyone's sums, and one person's statement ----------
{
  const people = [{ id: "s", name: "Steve" }, { id: "w", name: "小王" }, { id: "m", name: "阿美" }, { id: "j", name: "Jason" }];
  const start = startLedger("X", "周末", "CAD", people);
  const dinner: Expense = { kind: "expense", id: "e1", at: 1, payer: "s", amount: 12000, note: "晚饭", split: { how: "equal", among: ["s", "w", "m"] }, rot: 0, date: "2026-11-20" };
  const taxi: Expense = { kind: "expense", id: "e2", at: 2, payer: "w", amount: 3000, note: "", merchant: "Uber", split: { how: "equal", among: ["s", "w"] }, rot: 0, date: "2026-11-21" };
  const gone: Expense = { ...taxi, id: "e3", at: 3, amount: 99900, gone: 4 };
  const back = { kind: "transfer" as const, id: "t1", at: 5, from: "w", to: "s", amount: 2000 };
  const l: Ledger = { ...start, entries: [dinner, taxi, gone, back] };
  const [steve, wang, mei, jason] = peopleOf(l);
  eq(steve, { id: "s", paid: 12000, share: 5500, sent: 0, received: 2000, carried: 0, offset: 0, net: 4500 }, "Steve: paid $120, his share $40 + $15, received $20 from 小王: gets $45 back");
  eq(wang, { id: "w", paid: 3000, share: 5500, sent: 2000, received: 0, carried: 0, offset: 0, net: -500 }, "小王: paid $30, share $55, sent $20: owes $5");
  eq([mei.net, jason], [-4000, { id: "j", paid: 0, share: 0, sent: 0, received: 0, carried: 0, offset: 0, net: 0 }], "阿美 owes her $40; Jason, in nothing, is at zero; an expense taken out counts for nobody");
  eq(peopleOf(l).map((p) => p.net), l.members.map((m) => balances(l)[m.id]), "where each stands is the ledger's own balance");
  eq(personLine(steve, "CAD", "zh"), "付了 $120.00 · 摊 $55.00 · 已收 $20.00", "Steve's line: paid, share, received");
  eq(personLine(wang, "CAD", "en"), "Paid $30.00 · Share $55.00 · Sent $20.00", "小王's, in English: what he sent instead");
  eq(personLine(mei, "CAD", "zh"), "付了 $0.00 · 摊 $40.00", "阿美's: nothing paid, and nothing sent or received to say");
  eq([personLine(jason, "CAD", "zh"), personLine(jason, "CAD", "en")], ["还没有账", "Nothing yet"], "Jason's: nothing yet");
  eq([personStands(steve), personStands(wang), personStands(jason)], [{ word: "personGets", amount: 4500 }, { word: "personOwes", amount: 500 }, { word: "personSquare", amount: null }], "where they stand: gets back, owes, square");
  const mine = statementOf(l, "s");
  eq(mine.expenses.map((x) => [x.e.id, x.paid, x.share]), [["e2", 0, 1500], ["e1", 12000, 4000]], "Steve's statement: the taxi (newest day first), his share of it; dinner, what he paid and his share; not the one taken out");
  eq(mine.transfers.map((t) => t.id), ["t1"], "and the transfer he received");
  eq([statementOf(l, "m").expenses.map((x) => x.e.id), statementOf(l, "m").transfers], [["e1"], []], "阿美's: only dinner, and no transfers");
  eq(statementOf(l, "j"), { expenses: [], transfers: [] }, "Jason's: nothing");
  const onlyPaid: Ledger = { ...l, entries: [{ ...dinner, split: { how: "equal", among: ["w", "m"] } }] };
  eq(statementOf(onlyPaid, "s").expenses.map((x) => [x.paid, x.share]), [[12000, 0]], "paid for the others and none of it his: there, with no share");

  // random ledgers: the sums are the ledger's, and each statement adds up to its row
  let bad = "";
  for (let seed = 1; seed <= 400 && !bad; seed++) {
    const r = randomLedger(seed);
    const rows = peopleOf(r);
    const total = spent(r);
    const moved = r.entries.filter((e) => e.kind === "transfer" && e.gone === undefined && r.members.some((m) => m.id === e.from) && r.members.some((m) => m.id === e.to) && e.from !== e.to && e.amount > 0).reduce((a, e) => a + e.amount, 0);
    if (rows.reduce((a, p) => a + p.net, 0) !== 0) bad = `seed ${seed}: the nets don't add up to zero`;
    else if (rows.some((p) => p.net !== balances(r)[p.id])) bad = `seed ${seed}: a net isn't the ledger's balance`;
    else if (rows.reduce((a, p) => a + p.paid, 0) !== total || rows.reduce((a, p) => a + p.share, 0) !== total) bad = `seed ${seed}: paid or shared doesn't come to what was spent`;
    else if (rows.reduce((a, p) => a + p.sent, 0) !== moved || rows.reduce((a, p) => a + p.received, 0) !== moved) bad = `seed ${seed}: sent or received doesn't come to the transfers`;
    for (const p of rows) {
      if (bad) break;
      const st = statementOf(r, p.id);
      if (st.expenses.reduce((a, x) => a + x.paid, 0) !== p.paid || st.expenses.reduce((a, x) => a + x.share, 0) !== p.share) bad = `seed ${seed} ${p.id}: the statement's expenses don't come to the row`;
      else if (st.transfers.reduce((a, t) => a + (t.from === p.id ? t.amount : 0), 0) !== p.sent || st.transfers.reduce((a, t) => a + (t.to === p.id ? t.amount : 0), 0) !== p.received) bad = `seed ${seed} ${p.id}: the statement's transfers don't come to the row`;
      else if (st.expenses.some((x) => !x.paid && !x.share)) bad = `seed ${seed} ${p.id}: an expense that isn't theirs is on their statement`;
      const order = byDay(expensesOf(r)).flatMap(([, day]) => day.map((e) => e.id)).filter((id) => st.expenses.some((x) => x.e.id === id));
      if (!bad && JSON.stringify(order) !== JSON.stringify(st.expenses.map((x) => x.e.id))) bad = `seed ${seed} ${p.id}: the statement isn't in the list's order`;
    }
  }
  ok(!bad, `400 random ledgers: everyone's nets are the balances and add up to zero, paid and shared each come to what was spent, and every statement adds up to its row${bad ? ` (${bad})` : ""}`);
}

// ---------- 22. 搜索账目: what a search finds ----------
{
  eq([bareText("McDonald's"), bareText("ＴＩＭ Hortons"), bareText(" 晚 饭！")], ["mcdonalds", "timhortons", "晚饭"], "compared on letters and digits alone, in one case and one width");
  eq(
    [sumOf("42"), sumOf("42.5"), sumOf("$42.50"), sumOf("42。50"), sumOf("1,234.50"), sumOf("４２"), sumOf("JP¥4,200"), sumOf("CAD 42.50"), sumOf("abc"), sumOf("a4"), sumOf("42.505"), sumOf("4 2"), sumOf("")],
    [{ whole: 42, part: null }, { whole: 42, part: "5" }, { whole: 42, part: "50" }, { whole: 42, part: "50" }, { whole: 1234, part: "50" }, { whole: 42, part: null }, { whole: 4200, part: null }, { whole: 42, part: "50" }, null, null, null, null, null],
    "a sum typed: dollars, cents as typed, a sign, a Chinese full stop, thousands, wide digits, a sign with its country, a code; not words, a letter stuck to digits, three decimals, a space inside, nothing",
  );
  const people = [{ id: "s", name: "Steve" }, { id: "w", name: "小王" }];
  const l: Ledger = { ...startLedger("X", "周末", "CAD", people), entries: [] };
  const dinner: Expense = { kind: "expense", id: "e1", at: 1, payer: "s", amount: 4250, note: "晚饭", merchant: "Deer Garden", place: "Vancouver, BC", payment: "Visa", split: { how: "equal", among: ["s", "w"] }, rot: 0 };
  const usd: Expense = { ...dinner, id: "e2", payer: "w", amount: 4200, note: "", merchant: undefined, place: undefined, payment: undefined, paidIn: { currency: "USD", amount: 3000, rate: "1.4" } };
  const find = (e: Expense, typed: string, me?: string, lang: "zh" | "en" = "zh") => matches(e, l, typed, me, lang);
  eq(["", "  "].map((q) => find(dinner, q)), [true, true], "nothing typed: every expense");
  eq(["晚", "deer", "DEERGARDEN", "deer-garden", "vancouver", "VISA", "steve"].map((q) => find(dinner, q)), [true, true, true, true, true, true, true], "the note, the business (with or without its space), the place, the payment, who paid");
  eq([find(dinner, "你", "s"), find(dinner, "you", "s", "en"), find(dinner, "你", "w"), find(dinner, "Steve", "s")], [true, true, false, true], "你 is whoever reads it, when they paid; their own name finds it too");
  eq(["42", "42.5", "42.50", "$42.50", "42.51", "4", "4250", "425"].map((q) => find(dinner, q)), [true, true, true, true, false, false, false, false], "a sum: the dollars find $42.00 to $42.99, with cents only that; not a part of it");
  eq(["30", "30.00", "42", "29"].map((q) => find(usd, q)), [true, true, true, false], "paid in US dollars: what was paid there finds it, and what it counts for here");
  eq(["小王", "晚", "zzz", "!!!"].map((q) => find(usd, q)), [true, false, false, false], "a note it doesn't have, or nothing but punctuation, finds nothing");
  const yen: Ledger = { ...startLedger("Y", "东京", "JPY", people), entries: [] };
  const ramen: Expense = { ...dinner, id: "e3", amount: 3200, note: "拉面" };
  eq(["3200", "3200.5", "32"].map((q) => matches(ramen, yen, q, undefined, "zh")), [true, false, false], "in yen: whole yen, no cents to find");
  let bad = "";
  for (let seed = 1; seed <= 200 && !bad; seed++) {
    const r = randomLedger(seed);
    for (const e of expensesOf(r)) {
      if (!matches(e, r, "", undefined, "zh")) bad = `seed ${seed} ${e.id}: nothing typed left it out`;
      else if (e.note.trim() && bareText(e.note) && !matches(e, r, e.note, undefined, "en")) bad = `seed ${seed} ${e.id}: its own note didn't find it`;
      else if (!matches(e, r, money(e.amount, r.currency, "zh"), undefined, "zh")) bad = `seed ${seed} ${e.id}: its own amount didn't find it`;
      if (bad) break;
    }
  }
  ok(!bad, `200 random ledgers: nothing typed finds all, and each expense's own note and own amount find it${bad ? ` (${bad})` : ""}`);
}

// ---------- 23. 收款方式 in the record, and when it didn't stick ----------
{
  {
    // the plan copied as text: how each one still to be paid takes money, a line each, after the transfers
    const people = [{ id: "s", name: "Steve", pay: "steve@example.com" }, { id: "w", name: "小王" }, { id: "m", name: "阿美", pay: "604 555 0101" }];
    const l: Ledger = { ...startLedger("X", "周末", "CAD", people), members: people };
    const dinner: Expense = { kind: "expense", id: "e1", at: 1, payer: "s", amount: 9000, note: "晚饭", split: { how: "equal", among: ["s", "w", "m"] }, rot: 0 };
    const lunch: Expense = { ...dinner, id: "e2", payer: "m", amount: 6000, split: { how: "equal", among: ["w"] } };
    const withBoth: Ledger = { ...l, entries: [dinner, lunch] };
    const text = planText(withBoth, settlement(withBoth), "zh").split("\n");
    eq(text.slice(-2), ["Steve的收款方式：steve@example.com", "阿美的收款方式：604 555 0101"], "each one to be paid, with how they take money, after the transfers");
    eq(planText(withBoth, settlement(withBoth), "en").split("\n").slice(-2), ["Pay Steve at steve@example.com", "Pay 阿美 at 604 555 0101"], "in English");
    const plainText = planText({ ...withBoth, members: people.map(({ id, name }) => ({ id, name })) }, settlement(withBoth), "zh");
    eq(plainText.includes("收款方式"), false, "nobody has said: nothing more than the transfers");
  }
  const start = startLedger("p", "周末", "CAD", [{ id: "s", name: "Steve" }, { id: "w", name: "小王" }]);
  const steps: Change[] = [{ do: "pay", member: "s", pay: "steve@example.com" }, { do: "pay", member: "s", pay: " " }];
  let now = start;
  const log: Logged[] = steps.map((change, i) => {
    now = applyChange(now, change) ?? now;
    return { seq: i + 1, at: 1000 + i, sent: { id: `p${i}`, at: 1000 + i, change, by: "w" } };
  });
  eq(historyOf(now, log, [], "s", "zh", 5000).map((l) => l.text), ["去掉了Steve的收款方式", "填了Steve的收款方式"], "the record says it was set, and taken off, and not what it said");
  eq(historyOf(now, log, [], "s", "en", 5000).map((l) => l.text), ["Payment details removed: Steve", "Payment details set: Steve"], "in English");
  eq(historyOf(now, log, [], "s", "zh", 5000).some((l) => l.action), false, "and offers nothing to change back");
  eq([lostLine(start, { id: "x", at: 1, change: steps[0] }, "zh"), lostLine(start, { id: "x", at: 1, change: { do: "pay", member: "zz", pay: "x" } }, "en")], ["收款方式：Steve", "Another change"], "one that didn't stick: whose it was");
  // 收款码, the same: the record says it was put on and taken off, and not what it was
  const codes: Change[] = [{ do: "code", member: "w", code: "wxp://f2f0Ab3dEf-Gh_ij1KlMn" }, { do: "code", member: "w", code: "" }];
  let coded = start;
  const codeLog: Logged[] = codes.map((change, i) => {
    coded = applyChange(coded, change) ?? coded;
    return { seq: i + 1, at: 1000 + i, sent: { id: `c${i}`, at: 1000 + i, change, by: "s" } };
  });
  eq([historyOf(coded, codeLog, [], "s", "zh", 5000).map((l) => l.text), historyOf(coded, codeLog, [], "s", "en", 5000).map((l) => l.text)], [["去掉了小王的收款码", "放了小王的收款码"], ["Payment code removed: 小王", "Payment code added: 小王"]], "收款码 in the record: put on, taken off, and not what it was");
  eq([lostLine(start, { id: "x", at: 1, change: codes[0] }, "zh"), lostLine(start, { id: "x", at: 1, change: { do: "code", member: "zz", code: "" } }, "en")], ["收款码：小王", "Another change"], "one that didn't stick: whose code it was");
}

// ---------- 24. 分类: what an expense's words say it was, and the record ----------
{
  const said = (note: string, merchant?: string) => guessed({ note, merchant });
  eq(
    [said("", "Petro-Canada"), said("加油"), said("", "Uber"), said("停车费"), said("", "BC Ferries"), said("机票")],
    ["transport", "transport", "transport", "transport", "transport", "transport"],
    "transport: a gas station, filling up, a ride, parking, a ferry, a flight",
  );
  eq([said("", "Hilton Whistler"), said("酒店"), said("", "Airbnb")], ["lodging", "lodging", "lodging"], "lodging: a hotel (酒店 isn't drink), a rental");
  eq([said("", "Costco Wholesale"), said("", "T&T Supermarket"), said("超市买菜"), said("", "BC Liquor Store"), said("", "Shoppers Drug Mart"), said("药店")], ["groceries", "groceries", "groceries", "groceries", "groceries", "groceries"], "groceries: Costco, T&T, 超市, a liquor store, a pharmacy");
  eq([said("", "Deer Garden Signature"), said("晚饭"), said("", "Tim Hortons"), said("", "Starbucks Coffee Shop"), said("火锅"), said("", "McDonald's")], [null, "food", "food", "food", "food", "food"], "food: dinner, Tim Hortons, a coffee shop (not a shop), 火锅, McDonald's; a restaurant's name alone says nothing");
  eq([said("门票"), said("", "Cineplex Cinemas"), said("", "Whistler Lift Pass")], ["fun", "fun", "fun"], "fun: tickets, a cinema, a lift pass");
  eq([said("", "Uniqlo"), said("纪念品"), said("", "Metrotown Mall")], ["shopping", "shopping", "shopping"], "shopping: clothes, souvenirs, a mall");
  eq([said("还钱"), said("", "Joe's"), said("")], [null, null, null], "words that say no kind: none");
  eq([categoryOf({ note: "晚饭", category: "fun" }), categoryOf({ note: "晚饭" }), categoryOf({ note: "还钱" })], ["fun", "food", "other"], "the kind it keeps first, then its words, then 其他");
  eq([CATEGORIES.length, CATEGORIES.every(isCategory), isCategory("petrol"), isCategory(undefined)], [7, true, false, false], "seven kinds, and nothing else is one");
  // the record: an edit says the kind it changed to, and changing it back brings the old one back
  const people = [{ id: "s", name: "Steve" }, { id: "w", name: "小王" }];
  const start = startLedger("k", "周末", "CAD", people);
  const gas: Expense = { kind: "expense", id: "e1", at: 1000, payer: "s", amount: 5800, note: "油费", split: { how: "equal", among: ["s", "w"] }, rot: 0, category: "transport" };
  const to = { payer: "s", amount: 5800, note: "油费", split: gas.split };
  const steps: Change[] = [{ do: "expense", expense: gas }, { do: "edit", entry: "e1", to: { ...to, category: "fun" } }, { do: "edit", entry: "e1", to: { ...to, category: null } }];
  let now = start;
  const log: Logged[] = steps.map((change, i) => {
    now = applyChange(now, change) ?? now;
    return { seq: i + 1, at: 1000 + i, sent: { id: `k${i}`, at: 1000 + i, change, by: "s" } };
  });
  const lines = historyOf(now, log, [], "s", "zh", 5000);
  eq(lines.map((l) => l.detail ?? ""), ["去掉了分类", "分类改成 玩乐", ""], "the record says the kind it changed to, or that it was taken off");
  eq(historyOf(now, log, [], "s", "en", 5000).map((l) => l.detail ?? ""), ["Category taken off", "Category now Fun", ""], "in English");
  const back = lines[0].action?.change;
  eq(back && (applyChange(now, back)?.entries[0] as Expense).category, "fun", "changing the last edit back brings the kind back");
}

// ---------- 24b. 退款 in the record ----------
{
  const people = [{ id: "s", name: "Steve" }, { id: "w", name: "小王" }];
  const start = startLedger("k", "周末", "CAD", people);
  const back: Expense = { kind: "expense", id: "e1", at: 1000, payer: "s", amount: 6000, note: "押金", split: { how: "equal", among: ["s", "w"] }, rot: 0, refund: true };
  const to = { payer: "s", amount: 6000, note: "押金", split: back.split };
  const steps: Change[] = [{ do: "expense", expense: back }, { do: "edit", entry: "e1", to: { ...to, refund: null } }, { do: "edit", entry: "e1", to: { ...to, refund: true } }];
  let now = start;
  const log: Logged[] = steps.map((change, i) => {
    now = applyChange(now, change) ?? now;
    return { seq: i + 1, at: 1000 + i, sent: { id: `r${i}`, at: 1000 + i, change, by: "s" } };
  });
  const lines = historyOf(now, log, [], "s", "zh", 5000);
  eq(lines.map((l) => [l.text, l.detail ?? ""]), [["改了一笔：押金 $60.00", "改成退款"], ["改了一笔：押金 $60.00", "改成花销"], ["记了一笔退款：押金 $60.00", ""]], "the record: a refund recorded says so, and an edit says which way it turned");
  eq(historyOf(now, log, [], "s", "en", 5000).map((l) => l.detail ?? ""), ["Now a refund", "Now an expense", ""], "in English");
  const undo = lines[0].action?.change;
  eq(undo && (applyChange(now, undo)?.entries[0] as Expense).refund, undefined, "changing the last edit back makes it an expense again");
}

// ---------- 24c. 几个人一起付: the sums and the record ----------
{
  const people = [{ id: "s", name: "Steve" }, { id: "w", name: "小王" }, { id: "m", name: "阿美" }];
  const three = { how: "equal" as const, among: ["s", "w", "m"] };
  const start = startLedger("p", "周末", "CAD", people);
  const dinner: Expense = { kind: "expense", id: "e1", at: 1000, payer: "s", amount: 18600, note: "晚饭", split: three, rot: 0, payers: { s: 10000, w: 8600 } };
  const l = applyChange(start, { do: "expense", expense: dinner })!;
  eq([summaryOf(l).paidMost, peopleOf(l).map((p) => [p.id, p.paid, p.net]), statementOf(l, "w").expenses.map((x) => [x.paid, x.share])], [{ who: ["s"], amount: 10000 }, [["s", 10000, 3800], ["w", 8600, 2400], ["m", 0, -6200]], [[8600, 6200]]], "总结, 每个人 and a statement: what each of them paid");
  const csv = csvOf(l, "en").slice(1).split("\r\n");
  eq(csv[1].split(",").slice(4), ['"Steve', ' 小王"', "186.00", "CAD", "38.00", "24.00", "-62.00"], "the export: both who paid it, each one's column what they paid less their part");
  // the record: who paid them, and changing back
  const to = { payer: "s", amount: 18600, note: "晚饭", split: three };
  const steps: Change[] = [{ do: "expense", expense: dinner }, { do: "edit", entry: "e1", to: { ...to, payers: null } }, { do: "edit", entry: "e1", to: { ...to, payers: { s: 9300, w: 9300 } } }];
  let now = start;
  const log: Logged[] = steps.map((change, i) => {
    now = applyChange(now, change) ?? now;
    return { seq: i + 1, at: 1000 + i, sent: { id: `p${i}`, at: 1000 + i, change, by: "s" } };
  });
  eq(historyOf(now, log, [], "s", "zh", 5000).map((x) => x.detail ?? ""), ["改成 你、小王 一起付", "改成你付", ""], "the record: who paid it together, or one alone again");
  eq(historyOf(now, log, [], "w", "en", 5000)[0].detail, "Now paid by Steve, you together", "in English");
  const undo = historyOf(now, log, [], "s", "zh", 5000)[0].action?.change;
  eq(undo && "payers" in applyChange(now, undo)!.entries[0], false, "changing the last edit back: Steve alone again");
}

// ---------- 25. 分类 on the screens: picked or read into the draft, summed up, exported, searched ----------
{
  const people = [{ id: "s", name: "Steve" }, { id: "w", name: "小王" }, { id: "m", name: "阿美" }];
  const everyone = people.map((m) => m.id);
  const start = startLedger("k", "周末", "CAD", people);
  const spend = (l: Ledger, id: string, amount: number, note: string, more: Partial<Expense> = {}) => addExpense(l, { id, at: 1000 + l.entries.length, payer: "s", amount, note, split: { how: "equal", among: everyone }, ...more });
  const l = spend(spend(spend(spend(spend(start, "e1", 18600, "晚饭"), "e2", 5800, "", { merchant: "Petro-Canada" }), "e3", 4500, "早餐"), "e4", 24000, "还钱"), "e5", 9000, "晚饭", { category: "fun" });
  eq(
    byKind(l).map((k) => [k.kind, k.amount, k.count]),
    [["food", 23100, 2], ["fun", 9000, 1], ["transport", 5800, 1], ["other", 24000, 1]],
    "按分类: what each kind came to and how many, the most first and 其他 last (however much it is); a kind picked counts, not what its words say",
  );
  eq(byKind(start), [], "nothing spent: no kinds");
  eq(byKind(takeOut(l, "e5", 2000)).map((k) => k.kind), ["food", "transport", "other"], "one taken out counts for nothing");
  let bad = "";
  for (let seed = 1; seed <= 300 && !bad; seed++) {
    const r = randomLedger(seed);
    const kinds = byKind(r);
    const order = kinds.map((k) => k.kind);
    if (kinds.reduce((a, k) => a + k.amount, 0) !== spent(r)) bad = `seed ${seed}: the kinds don't come to what was spent`;
    else if (kinds.reduce((a, k) => a + k.count, 0) !== expensesOf(r).length) bad = `seed ${seed}: the kinds don't count every expense`;
    else if (new Set(order).size !== order.length || kinds.some((k) => k.amount <= 0 || k.count <= 0)) bad = `seed ${seed}: a kind twice, or one with nothing`;
    else if (order.includes("other") && order.at(-1) !== "other") bad = `seed ${seed}: 其他 isn't last`;
    else if (kinds.some((k, i) => i > 0 && k.kind !== "other" && kinds[i - 1].amount < k.amount)) bad = `seed ${seed}: not the most first`;
  }
  eq(bad, "", "300 random ledgers: the kinds come to what was spent and count every expense, each once, the most first and 其他 last");

  // the export: each expense's kind after its note, as it counts (a payment's is blank)
  const csv = csvOf(l, "en").slice(1).split("\r\n");
  eq([csv[0].split(",")[3], csv.slice(1, 6).map((r) => r.split(",")[3])], ["Category", ["Food & drink", "Transport", "Food & drink", "Other", "Fun"]], "the export: a kind for each expense, a picked one before what its words say");

  // 搜索账目 finds an expense by its kind's name, in either language, as it counts
  const found = (typed: string) => expensesOf(l).filter((e) => matches(e, l, typed, "s", "zh")).map((e) => e.id);
  eq([found("交通"), found("Transport"), found("food"), found("玩乐"), found("其他")], [["e2"], ["e2"], ["e1", "e3"], ["e5"], ["e4"]], "search: 交通 and transport find the gas station; food what its words say; 玩乐 the one picked");

  // the draft: a kind picked stays, one read fills it when none is, and it is always said (none takes it off)
  const draft = blankDraft(l, "s", 5000);
  const read = { total: "58.00", currency: null, merchant: "Petro-Canada", tip: null, tax: null, date: null, place: null, payment: null, category: "transport" as const };
  eq([draft.category, readInto(draft, read, l, null, 5000)?.category, readInto({ ...draft, category: "fun" }, read, l, null, 5000)?.category, readInto(draft, { ...read, category: undefined }, l, null, 5000)?.category], [null, "transport", "fun", null], "a new draft has none; a receipt's fills it; one picked stays; a receipt saying none leaves none");
  const gas = expensesOf(l).find((e) => e.id === "e5")!;
  eq([draftOf(gas, l).category, saying(draftOf(gas, l), l)?.category, saying({ ...draftOf(gas, l), category: null }, l)?.category, saying({ ...draft, text: "12" }, l)?.category], ["fun", "fun", null, null], "opened, it has its kind; saved, it says it; unpicked, it says none, so an edit takes it off");
  eq([joinBill({ ...draft, category: null }, { ...draft, category: "food" }).category, joinBill({ ...draft, category: "lodging" }, { ...draft, category: "food" }).category], ["food", "lodging"], "a receipt and its card slip as one: the first's kind, else the other's");

  // read off the network: a kind the phone knows, or none
  const reply = (category: unknown) => asReadReply({ read: { total: "58.00", currency: "CAD", merchant: "Esso", category } })?.read?.category;
  eq([reply("transport"), reply("spaceflight"), reply(null), reply(7)], ["transport", undefined, undefined, undefined], "a reading's kind: kept when it is one of the seven, else none");

  // words a note or a business goes by, beside the ones in section 24
  eq([guessed({ note: "", merchant: "Uber Eats" }), guessed({ note: "", merchant: "Uber" }), guessed({ note: "Lunch" }), guessed({ note: "茶" }), guessed({ note: "", merchant: "DoorDash" })], ["food", "transport", "food", "food", "food"], "Uber Eats is food, an Uber a ride; lunch, 茶 and DoorDash are food");
  eq(CATEGORIES.map((k) => say("zh", CATEGORY_WORD[k])), ["餐饮", "超市", "交通", "住宿", "玩乐", "购物", "其他"], "the seven kinds' names, in the order they are picked from");
}

// ---------- 26. 退款 on the screens: the sums, each one's line, the export, search, the draft ----------
{
  const people = [{ id: "s", name: "Steve" }, { id: "w", name: "小王" }, { id: "m", name: "阿美" }];
  const three = { how: "equal" as const, among: ["s", "w", "m"] };
  const start = startLedger("r", "周末", "CAD", people);
  const hotel = addExpense(start, { id: "e1", at: 1000, payer: "s", amount: 30000, note: "酒店", split: three, category: "lodging" });
  const l = addExpense(hotel, { id: "e2", at: 2000, payer: "s", amount: 9000, note: "退了一晚", split: three, refund: true });
  const asIf = addExpense(start, { id: "e1", at: 1000, payer: "s", amount: 21000, note: "酒店", split: three });
  const s = summaryOf(l);
  eq([s.spent, s.count, s.refunds, s.refunded, s.paidMost, s.spentMost], [21000, 1, 9000, 1, { who: ["s"], amount: 21000 }, { who: ["s", "w", "m"], amount: 7000 }], "总结: what was spent less what came back, the refund said apart; who paid the most and spent the most, less it");
  eq(summaryLines(l, "s", "zh").slice(0, 2).map((x) => [x.term, x.value, x.more]), [["一共花了", "$210.00", "1 笔"], ["退回来的", "$90.00", "1 笔"]], "its lines: spent $210.00, and $90.00 came back");
  eq(summaryLines(l, "s", "en")[1].more, "1 refund", "in English, a refund counted as one");
  eq([signedMoney(-9000, "CAD", "zh"), signedMoney(9000, "CAD", "en"), signedMoney(0, "JPY", "en")], ["\u2212$90.00", "$90.00", "JP¥0"], "a sum below nothing has a minus in front");
  eq(peopleOf(l).map((p) => [p.id, p.paid, p.share, p.net]), peopleOf(asIf).map((p) => [p.id, p.paid, p.share, p.net]), "每个人: what each paid and shares, less the refund, as if the hotel was $210");
  eq(statementOf(l, "w").expenses.map((x) => [x.e.id, x.paid, x.share]), [["e2", 0, 3000], ["e1", 0, 10000]], "a statement: the refund with their part of it, as it is");
  const alone = addExpense(start, { id: "e9", at: 1000, payer: "s", amount: 9000, note: "押金", split: three, refund: true });
  eq(personLine(peopleOf(alone)[0], "CAD", "zh"), "付了 \u2212$90.00 · 摊 \u2212$30.00", "only money back: what they paid and share is below nothing, with a minus");
  eq(byKind(l).map((k) => [k.kind, k.amount, k.count]), [["lodging", 30000, 1]], "按分类: a refund whose words say no kind is 其他's, which comes to less than nothing, so it's left out");
  eq(byKind(addExpense(hotel, { id: "e2", at: 2000, payer: "s", amount: 9000, note: "退了一晚", split: three, refund: true, category: "lodging" })).map((k) => [k.kind, k.amount, k.count]), [["lodging", 21000, 2]], "a refund of a kind comes off it, and counts in it")
  eq(byKind(alone), [], "a kind that came to nothing or less is left out");
  // a row says who got it
  eq([paidBy(expensesOf(l)[1], l, "s", "zh"), paidBy(expensesOf(l)[1], l, "w", "zh"), paidBy(expensesOf(l)[1], l, "w", "en")], ["你收到", "Steve收到", "Steve got it"], "a refund's row: who got it back");
  // the export: 退款, with a minus, the other way round across the people
  const csv = csvOf(l, "zh").slice(1).split("\r\n");
  eq([csv[2], csv[3]], ["2026-11-27,退款,退了一晚,其他,Steve,-90.00,CAD,-60.00,30.00,30.00".replace("2026-11-27", localDay(2000)), ",合计,,,,210.00,CAD,140.00,-70.00,-70.00"], "the export: 退款, its amount with a minus, each one's part back to them, and the total less it");
  // search finds it by the word
  const found = (typed: string) => expensesOf(l).filter((e) => matches(e, l, typed, "s", "zh")).map((e) => e.id);
  eq([found("退款"), found("refund"), found("酒店")], [["e2"], ["e2"], ["e1"]], "search: 退款 or refund finds the refund");
  // never taken for a receipt already recorded
  eq(twinIn(addExpense(start, { id: "x", at: 1000, payer: "s", amount: 4250, note: "", split: three, refund: true, merchant: "Tim Hortons" }), { total: 4250, tip: 0, currency: "CAD", date: localDay(1000), merchant: "Tim Hortons" }), null, "a refund is never a receipt recorded twice");
  // the draft: a refund opened is one; it says so, and never a tip or tax
  const back = expensesOf(l)[1];
  const d = draftOf(back, l);
  eq([d.refund, saying(d, l)?.refund, saying({ ...d, tip: "5.00" }, l)?.tip, saying({ ...d, refund: false }, l)?.refund, blankDraft(l, "s", 5000).refund], [true, true, null, null, false], "a refund opened is one, saved it says so and never a tip; turned off it says null; a new one isn't");
}

// ---------- 27. 几个人一起付 on the screens: the draft, its problems, the row, search ----------
{
  const people = [{ id: "s", name: "Steve" }, { id: "w", name: "小王" }, { id: "m", name: "阿美" }];
  const l = startLedger("p", "周末", "CAD", people);
  const d = { ...blankDraft(l, "s", 5000), text: "186" };
  const two = { ...d, payers: { s: "100", w: "86" } };
  eq([payersOf(two, l), mostPaid({ s: 9300, w: 9300 }), mostPaid({ s: 100, w: 8600 }), payersOf(d, l)], [{ s: 10000, w: 8600 }, "s", "w", null], "what each typed, in cents; of two the same the first pays, else the one who paid the most; one alone: none");
  eq(
    [payersProblem(two, l), payersProblem({ ...two, payers: { s: "100", w: "80" } }, l), payersProblem({ ...two, payers: { s: "100", w: "90" } }, l), payersProblem({ ...two, payers: { s: "186", w: "" } }, l), payersProblem({ ...two, text: "" }, l), payersProblem({ ...two, currency: "USD", rate: "1.4" }, l)],
    [null, { what: "paidOff", off: 600 }, { what: "paidOff", off: -400 }, { what: "paidFew" }, null, { what: "paidAbroad" }],
    "what is wrong: $6 still to pay, $4 too much, one alone, (no amount yet: nothing to say), another currency",
  );
  eq([draftProblem({ ...two, payers: { s: "100", w: "80" } }, l), saying({ ...two, payers: { s: "100", w: "80" } }, l)], [{ what: "paidOff", off: 600 }, null], "and while it is, the draft can't be saved");
  const said = saying({ ...two, payers: { s: "86", w: "100" } }, l)!;
  eq([said.payer, said.payers], ["w", { s: 8600, w: 10000 }], "saved: what each paid, and the one who paid the most as the payer");
  const dinner = addExpense(l, { id: "e1", at: 1000, payer: "s", amount: 18600, note: "晚饭", split: { how: "equal", among: ["s", "w", "m"] }, payers: { s: 10000, w: 8600 } });
  const e = expensesOf(dinner)[0];
  eq([draftOf(e, dinner).payers, saying(draftOf(e, dinner), dinner)?.payers, saying({ ...draftOf(e, dinner), payers: null }, dinner)?.payers], [{ s: "100.00", w: "86.00" }, { s: 10000, w: 8600 }, null], "opened: what each paid, as typed; saved the same; one alone again says null");
  eq([paidBy(e, dinner, "s", "zh"), paidBy(e, dinner, "m", "zh"), paidBy(e, dinner, "w", "en"), paidBy({ ...e, refund: true }, dinner, "m", "zh")], ["你、小王一起付", "Steve、小王一起付", "Steve, you paid", "Steve、小王收到"], "its row: who paid it together (你 for you), or got it back");
  const found = (typed: string) => expensesOf(dinner).filter((x) => matches(x, dinner, typed, "m", "zh")).map((x) => x.id);
  eq([found("小王"), found("Steve"), found("阿美")], [["e1"], ["e1"], []], "search finds it by each of them who paid");
}

// ---------- 28. 一起认领 on the screens: the lines read, tapped on the draft, saved, and shown ----------
{
  const people = [{ id: "s", name: "Steve" }, { id: "w", name: "小王" }, { id: "m", name: "阿美" }];
  const l = startLedger("c", "宵夜", "CAD", people);
  const roster = people.map((p) => p.id);
  // the lines as read off a receipt: an id each, a name on one line (one read with none called by its place), the sum in cents; a line of nothing left out
  eq(
    linesOf([{ name: "  Poutine\n large ", amount: "24.00" }, { name: "", amount: "1.5" }, { name: "Water", amount: "0.00" }, { name: "Beer", amount: "27" }], 2, (n) => `#${n}`),
    [{ id: "i1", name: "Poutine large", amount: 2400 }, { id: "i2", name: "#2", amount: 150 }, { id: "i4", name: "Beer", amount: 2700 }],
    "read: each line an id, its name on one line (#2 for the one with none), in cents; the free water left out",
  );
  eq(
    [linesOf([{ name: "x".repeat(99), amount: "1" }], 2, String)[0].name.length, linesOf(Array.from({ length: 99 }, () => ({ name: "Tea", amount: "1" })), 2, String).length, linesOf([{ name: "Ramen", amount: "1200" }], 0, String)[0].amount],
    [ITEM_NAME_MAX, MAX_ITEMS, 1200],
    "a name of at most 60 characters, at most 80 lines, and yen in whole yen",
  );
  // a tap on the draft's own lines
  const tea: Item = { id: "i1", name: "Tea", amount: 900 };
  const yours = withPortion(tea, "s", 1);
  eq(
    [yours, withPortion(yours, "w", 2), withPortion(withPortion(yours, "w", 2), "s", 0), withPortion(yours, "s", 0), withPortion(tea, "s", 500).by],
    [{ ...tea, by: { s: 1 } }, { ...tea, by: { s: 1, w: 2 } }, { ...tea, by: { w: 2 } }, tea, { s: MAX_PORTION }],
    "a tap: yours; 小王 had two of it; yours off again; the last one off leaves it nobody's; never more than 99",
  );
  const lines: Item[] = [{ id: "i1", name: "Poutine", amount: 2400, by: { m: 1, s: 1, w: 1 } }, { id: "i2", name: "Burger", amount: 1850, by: { w: 1 } }, { id: "i3", name: "Beer", amount: 2700 }, { id: "i4", name: "Fries", amount: 910 }];
  eq([progressOf(lines), progressOf([]), holders(lines[0], l).map((m) => m.id)], [{ done: 2, of: 4, open: 3610 }, { done: 0, of: 0, open: 0 }, ["s", "w", "m"]], "how far it got: two of four lines claimed, $36.10 of them nobody's yet; who had a line, in the roster's order");
  // the draft: 按小票 is a way to share, kept with its lines; without lines it can't be saved
  const d = { ...blankDraft(l, "s", 5000), text: "78.60" };
  const byItems = { ...shareBy(d, "items", l, 2), items: lines };
  eq([byItems.how, sharers(byItems, l, 2), splitOf(byItems, 2)], ["items", ["s", "w", "m"], { how: "equal", among: ["s", "w", "m"] }], "按小票: everyone it is for (what nobody claimed is theirs to share), an even split underneath");
  eq([shareBy({ ...d, among: ["s", "w"] }, "items", l, 2).among, sharers({ ...shareBy({ ...d, among: ["s", "w"] }, "items", l, 2), items: [{ ...lines[1], by: { m: 1 } }] }, l, 2)], [["s", "w"], ["s", "w", "m"]], "for two of three, it stays theirs; one who claimed a line is in it too");
  eq([draftProblem({ ...byItems, items: null }, l), draftProblem({ ...byItems, items: [] }, l), draftProblem(byItems, l), draftProblem({ ...byItems, refund: true }, l)], [{ what: "items" }, { what: "items" }, null, { what: "items" }], "no lines yet, or none: can't be saved; with them it can; a refund is never by its lines");
  const said = saying(byItems, l)!;
  eq([said.items, saying(d, l)?.items, saying({ ...shareBy(byItems, "equal", l, 2) }, l)?.items], [lines, null, null], "saved: its lines, claims and all; shared any other way, none (and an edit drops them)");
  // saved, opened again, shown
  const night = addExpense(l, { id: "e1", at: 1000, payer: said.payer, amount: said.amount, note: "宵夜", split: said.split, items: said.items! });
  const e = expensesOf(night)[0];
  eq([draftOf(e, night).how, draftOf(e, night).items, draftOf(e, night).among], ["items", lines, ["s", "w", "m"]], "opened: 按小票, its lines as claimed, for everyone");
  eq([sharedHow(e, night, "s", "zh"), sharedHow(e, night, "s", "en"), sharedHow({ ...e, items: lines.map((it) => ({ ...it, by: { s: 1 } })) }, night, "s", "zh")], ["按小票 · 2 样没人认领", "by item · 2 unclaimed", "按小票分"], "its row: how many lines nobody has claimed; once all are, by item");
  const found = (typed: string) => expensesOf(night).filter((x) => matches(x, night, typed, "s", "zh")).map((x) => x.id);
  eq([found("burger"), found("Fries"), found("ramen")], [["e1"], ["e1"], []], "search finds it by what was on its receipt");
  // 2,000 receipts tapped at random on the draft: what is saved can be kept, and the parts come to what was paid
  let bad = "";
  const r = rng(28);
  for (let n = 0; n < 2000 && !bad; n++) {
    let ls = linesOf(Array.from({ length: 1 + Math.floor(r() * 9) }, (_, i) => ({ name: `L${i}`, amount: (1 + Math.floor(r() * 9000)) / 100 + "" })), 2, String);
    for (let t = Math.floor(r() * 12); t > 0; t--) {
      const it = ls[Math.floor(r() * ls.length)];
      ls = ls.map((x) => (x.id === it.id ? withPortion(x, roster[Math.floor(r() * 3)], Math.floor(r() * 4)) : x));
    }
    const total = 1 + Math.floor(r() * 50000);
    const dd = { ...shareBy({ ...blankDraft(l, "s", 5000), text: String(total / 100) }, "items", l, 2), among: roster.filter(() => r() < 0.7), items: ls };
    if (!dd.among.length) dd.among = ["w"];
    const s = saying(dd, l);
    if (!s) bad = `run ${n}: a sound draft by its lines couldn't be saved`;
    else {
      const kept = expensesOf(addExpense(l, { id: "x", at: 1, payer: s.payer, amount: s.amount, note: "", split: s.split, items: s.items! }))[0];
      const parts = kept ? itemPortions(kept.amount, kept.items!, kept.split, 0, roster) : {};
      if (!kept) bad = `run ${n}: what the draft saves isn't kept`;
      else if (Object.values(parts).reduce((a, x) => a + x, 0) !== kept.amount) bad = `run ${n}: the parts don't come to what was paid`;
      else if (Object.keys(parts).some((id) => parts[id] && !dd.among.includes(id) && !ls.some((it) => (it.by?.[id] ?? 0) > 0))) bad = `run ${n}: someone it isn't for, who claimed nothing, has a part`;
    }
  }
  eq(bad, "", "2,000 receipts tapped at random: each saves, its parts come to what was paid, and nobody it isn't for pays unless they claimed something");
  // faces: who had what at a glance, so 阿甲 and 阿乙 aren't both 阿, and each is a color of their own
  eq(
    [markOf("小王"), markOf("阿美"), markOf("老张"), markOf("小"), markOf("小 王"), markOf(" steve"), markOf("大卫"), markOf("🍺 Bob"), markOf("")],
    ["王", "美", "张", "小", "小", "S", "大", "🍺", ""],
    "a face: 小王 by 王, 阿美 by 美, 老张 by 张; 小 alone, or apart from the name, as it is; a letter in capitals; 大卫 as it starts; an emoji whole",
  );
  const crowd = Array.from({ length: 16 }, (_, i) => ({ id: `k${i * 7}q` }));
  const tones = tonesOf(crowd);
  eq(
    [new Set(crowd.slice(0, TONES).map((m) => tones[m.id])).size, Object.values(tones).every((t) => Number.isInteger(t) && t >= 0 && t < TONES), JSON.stringify(tonesOf(crowd.slice(0, 3))) === JSON.stringify(Object.fromEntries(crowd.slice(0, 3).map((m) => [m.id, tones[m.id]]))), JSON.stringify(tonesOf([...crowd])) === JSON.stringify(tones)],
    [TONES, true, true, true],
    "colors: fifteen people, fifteen colors; always one of them; nobody's changes for someone added after them; the same on every phone",
  );
  // the server's answer, as the phone takes it
  eq(
    [asItemsReply({ items: { total: "78.60", items: [{ name: " Poutine ", amount: "24.00" }, { name: "", amount: "1.00" }, { name: "Beer", amount: "lots" }] } }), asItemsReply({ items: null }), asItemsReply({ items: { total: "x", items: [{ name: "Tea", amount: "3" }] } }), asItemsReply({ items: { items: [] } }), asItemsReply({ read: null })],
    [{ items: { total: "78.60", items: [{ name: "Poutine", amount: "24.00" }] } }, { items: null }, { items: { total: null, items: [{ name: "Tea", amount: "3" }] } }, { items: null }, null],
    "the lines: those with a name and a sum; none; a total that isn't one; no lines at all; not this answer",
  );
}

// ---------- 29. 催一下: a friendly reminder, its words, where it goes, and what this phone keeps ----------
{
  const r = { who: "Nora", ledger: "Emma 生日", amount: "$36.50" };
  eq(reminderText(r, "zh"), "Hi Nora，Emma 生日的账还有 $36.50 没转给我，方便的时候转一下就好，谢谢！", "the reminder: the debt, friendly");
  eq(
    reminderText({ ...r, pay: "steve@gmail.com", link: "https://changle.ca/split/abc#v=xyz" }, "en").split("\n"),
    ["Hi Nora, a friendly reminder about Emma 生日: $36.50 still to send my way, whenever it suits you. Thanks!", "You can send it to: steve@gmail.com", "All the details: https://changle.ca/split/abc#v=xyz"],
    "with how to pay and the 查看链接, each on a line of its own, in English",
  );
  eq(reminderText({ ...r, link: null }, "zh").includes("\n"), false, "no 收款方式 and no link: the one line");
  // the site's email (tools/split, remind): the subject, the reminder without the link (the mail's button has it), and who it is from
  eq(
    mailOf({ ...r, from: "Steve", pay: "steve@gmail.com", link: "https://changle.ca/split/abc#v=xyz" }, "zh"),
    { subject: "Emma 生日的账", text: "Hi Nora，Emma 生日的账还有 $36.50 没转给我，方便的时候转一下就好，谢谢！\n收款方式：steve@gmail.com\n\n这封邮件是 Steve 用 changle.ca 的两清发给你的，直接回复就能联系到 Steve。" },
    "the site's email: the reminder, then who it is from and that a reply reaches them; the link left to the button",
  );
  eq(mailOf({ ...r, from: "Steve" }, "en").text.split("\n\n")[1], "Steve sent you this through All Square on changle.ca. Reply to this email to reach Steve.", "and in English");
  eq([asReminded({ sent: true }), asReminded({ sent: "yes" }), asReminded({ ok: true }), asReminded(null)], [true, null, null, null], "the server's \"it went out\", and nothing else, is that");
  eq(
    [isPhone("604 555 0123"), isPhone("+1 (604) 555-0123"), isPhone("604.555.0123"), isPhone("12345"), isPhone("604-555-01x3"), isPhone("+1 604 555 0123 4567 89"), isPhone("")],
    [true, true, true, false, false, false, false],
    "a phone: seven to fifteen digits, with spaces, dots, dashes, brackets and a + in front; not five digits, a letter, too many, or none",
  );
  eq(
    [isEmail("nora@gmail.com"), isEmail(" Nora.Li+split@mail.co.uk "), isEmail("nora@gmail"), isEmail("nora gmail.com"), isEmail("a@b.com?cc=x@y.com"), isEmail("")],
    [true, true, false, false, false, false],
    "an email: the plain kind; not one without a domain, with a space, or with anything an address line could take as more",
  );
  eq([dialOf("+1 (604) 555-0123"), dialOf("604.555.0123")], ["+16045550123", "6045550123"], "dialed: the digits, and the + in front");
  const text = reminderText({ ...r, pay: "e-Transfer & co" }, "zh");
  eq(smsHref("604 555 0123", text), `sms:6045550123?&body=${encodeURIComponent(text)}`, "a text: to the number, with the reminder written (as iPhone and Android both take it)");
  eq(decodeURIComponent(smsHref("604 555 0123", text).split("&body=")[1]), text, "and what it carries is the reminder, & and new lines and all");
  const mail = mailHref(" nora@gmail.com ", "Emma 生日的账", text);
  eq([mail.split("?")[0], decodeURIComponent(/subject=([^&]*)/.exec(mail)![1]), decodeURIComponent(/body=([^&]*)/.exec(mail)![1])], ["mailto:nora@gmail.com", "Emma 生日的账", text], "an email: to the address, with a subject and the reminder");
  // kept on this phone only, by name
  const kept = new Map<string, string>();
  const store = { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v) };
  eq(contactOf("Nora", store), { phone: "", email: "" }, "nobody kept yet: empty");
  keepContact(" nora ", { phone: " 604 555 0123 ", email: "nora@gmail.com" }, store);
  eq([contactOf("Nora", store), contactOf("NORA", store), contactOf("Leo", store)], [{ phone: "604 555 0123", email: "nora@gmail.com" }, { phone: "604 555 0123", email: "nora@gmail.com" }, { phone: "", email: "" }], "kept by name, however it is spaced or cased (so it carries over to Nora's other ledgers)");
  keepContact("Nora", { phone: "", email: "" }, store);
  eq([contactOf("Nora", store), JSON.parse(kept.get("lazysusan.split.contacts.v1")!)], [{ phone: "", email: "" }, {}], "both emptied: forgotten");
  for (let i = 0; i < 305; i++) keepContact(`p${i}`, { phone: "6045550123", email: "" }, store);
  eq([Object.keys(JSON.parse(kept.get("lazysusan.split.contacts.v1")!)).length, contactOf("p0", store).phone, contactOf("p304", store).phone], [300, "", "6045550123"], "at most 300 people kept: the oldest go");
  eq(remindedAt("L1", "k", store), null, "never reminded: nothing to say");
  markReminded("L1", "k", 1764300000000, store);
  eq([remindedAt("L1", "k", store), remindedAt("L2", "k", store)], [1764300000000, null], "reminded: when, for that ledger only");
  kept.set("lazysusan.split.contacts.v1", "not json");
  eq(contactOf("Nora", store), { phone: "", email: "" }, "kept words that aren't JSON: as if none");
  eq(contactOf("Nora", null), { phone: "", email: "" }, "and a browser that keeps nothing: none");
}

// ---------- 29b. 大家的邮箱: whose is whose, and what a mail to whoever paid says ----------
{
  const at = (ledger: string, member: string, name: string, email: string) => ({ ledger, member, name, email });
  const book = [at("trip", "a2", "Amy", "amy.two@example.com"), at("dinner", "a1", "amy", "amy@example.com"), at("dinner", "k", "Mia", "mia@example.com"), at("trip", "o", "Leo", "")];
  eq(
    [addressOf(book, "dinner", "a1", "Amy"), addressOf(book, "trip", "a2", "Amy"), addressOf(book, "dinner", "k", "米娅")],
    [{ email: "amy@example.com", borrowed: false }, { email: "amy.two@example.com", borrowed: false }, { email: "mia@example.com", borrowed: false }],
    "written down for someone of a ledger: theirs, whatever they are called there now; two Amys keep their own",
  );
  eq([addressOf(book, "new", "x", " AMY "), addressOf(book, "new", "y", "mia")], [{ email: "amy.two@example.com", borrowed: true }, { email: "mia@example.com", borrowed: true }], "the next ledger: by the name, the last one written down, and it says it is borrowed");
  eq([addressOf([at("dinner", "o", "Leo", "leo@example.com"), ...book], "trip", "o", "Leo"), addressOf(book, "new", "z", "小林"), addressOf([], "dinner", "a1", "Amy")], [null, null, null], "someone said to have none doesn't borrow one; nobody of that name: none");
  eq(
    [tidyEmail(" Mia@Gmail.com "), tidyEmail("Mia Li <mia.li@gmail.com>"), tidyEmail("mia＠gmail。com"), tidyEmail("我的是mia@gmail.com。谢谢"), tidyEmail("mia @ gmail.com"), tidyEmail("mia@"), tidyEmail("  ")],
    ["mia@gmail.com", "mia.li@gmail.com", "mia@gmail.com", "mia@gmail.com", "mia@gmail.com", "mia@", ""],
    "as typed or pasted: taken out of what is round it, a Chinese keyboard's ＠ and 。 put right; what isn't one stays to be looked at",
  );
  const paid = { who: "Mia", from: "Steve", ledger: "圣诞大餐", amount: "$18.00", square: true };
  eq(thanksOf(paid, "zh"), { subject: "圣诞大餐：收到了，谢谢！", text: "Hi Mia，圣诞大餐的 $18.00 收到了。\n谢谢！这本账你两清了。\n\n这封邮件是 Steve 用 changle.ca 的两清发给你的，直接回复就能联系到 Steve。" }, "收到了，谢谢: how much for which ledger, that they are done, and who it is from");
  eq(thanksOf({ ...paid, square: false }, "en").text.split("\n"), ["Hi Mia, your $18.00 for 圣诞大餐 is here.", "Thank you!", "", "Steve sent you this through All Square on changle.ca. Reply to this email to reach Steve."], "in English, from someone with more to pay: not told they are done");
  eq([signedBy("Steve", "Steve J"), signedBy("我", "Steve"), signedBy(" Me ", "Steve"), signedBy("我", " ")], ["Steve", "Steve", "Steve", "我"], "signed by the name in the ledger; someone who is only 我 there, by the account's");
  // what a field starts with, and where from
  const ledger = { ...startLedger("new", "跨年", "CAD", [{ id: "s", name: "Steve" }, { id: "a", name: "Amy" }, { id: "p", name: "Pat" }, { id: "n", name: "Nia" }]) };
  const withPay = { ...ledger, members: ledger.members.map((m) => (m.id === "p" ? { ...m, pay: "e-Transfer: Pat@Example.com" } : m.id === "n" ? { ...m, pay: "604 555 0123" } : m)) };
  const now = { people: book, on: true, is: "kept" as const };
  eq(withPay.members.slice(1).map((m) => emailFor(withPay, m, now)), [{ email: "amy.two@example.com", from: "name" }, { email: "pat@example.com", from: "pay" }, { email: "", from: null }], "a field begins with the one by that name; or, only offered, the email in their 收款方式; a phone number there is none");
  // and nothing the server says is taken for more than it is
  eq([asBook({ people: [book[1], { ...book[1], email: "nope" }, { name: "x" }, null], on: false }), asBook({ people: [] }), asBook("x")], [{ people: [book[1]], on: false }, null, null], "the account's emails, as the server lists them: what isn't one is left out");
  eq([asThanking({ state: "waiting", in: 120_000 }, 1_000), asThanking({ state: "gone", in: 5 }), asThanking({ state: "sent" }), asThanks({ thanks: { t1: { state: "later", in: 9 }, t2: { state: "?" } } }, 1), asThanks({})], [{ state: "waiting", due: 121_000 }, null, null, { t1: { state: "later", due: 10 } }, null], "and how a thank-you stands, and when it goes by this phone's own clock");
}

// ---------- 30. 一句话记账 on the screens: a sentence put into 记一笔, and the pills that say so ----------
{
  const people = [{ id: "s", name: "Steve" }, { id: "w", name: "小王" }, { id: "m", name: "阿美" }, { id: "j", name: "Jason" }];
  const l = startLedger("t", "周末", "CAD", people);
  const now = Date.UTC(2026, 11, 2, 20);
  const d = blankDraft(l, "s", now);
  const said = readSentence("昨天 晚饭 186 小王付的 我和阿美平分", l.members, "s", new Date(now).getDay());
  const filled = withSaid(d, said, l, null, now);
  eq(
    [filled.text, filled.payer, filled.how, filled.among, filled.date, filled.note, filled.currency],
    ["186", "w", "equal", ["s", "m"], dayBefore(localDay(now)), "晚饭", "CAD"],
    "filled in: the amount as if typed, 小王 paid, you and 阿美 evenly, yesterday, 晚饭; still in dollars",
  );
  eq(saidParts(d, said, l, "s", "zh", null, now).map((p) => p.text), ["$186", "小王付", "你、阿美平分", "昨天", "晚饭"], "the pills, in 记一笔's order");
  eq(saidParts(d, said, l, "s", "en", null, now).map((p) => p.text), ["$186", "小王 paid", "You, 阿美, evenly", "Yesterday", "晚饭"], "in English, a capital first");
  eq(saidParts(d, readSentence("大家平分 Jason付", l.members, "s", 3), l, "s", "zh", null, now).map((p) => p.text), ["Jason付", "全部 4 人平分"], "everyone: as 分给谁 says it");
  // in another currency, as if picked: the keypad in yen holds no decimals
  const yen = withSaid(d, readSentence("拉面 1500.50 日元", l.members, "s", 3), l, null, now);
  eq([yen.currency, yen.text, yen.asking, yen.note], ["JPY", "1500", true, "拉面"], "日元: in yen (no decimals), its rate still to come");
  eq(saidParts(d, readSentence("拉面 1500 日元", l.members, "s", 3), l, "s", "zh", null, now).map((p) => p.text), ["JP¥1,500", "日元", "拉面"], "and the pills say yen");
  // what can't be is left as it was
  const odd = { amount: "999999999999", payer: "x", among: ["x"], note: "  " };
  eq(withSaid(d, odd, l, null, now), d, "an amount the keypad won't take, someone not here, an empty note: nothing changes");
  eq(saidParts(d, odd, l, "s", "zh", null, now), [], "and no pills");
  eq(withSaid(d, { amount: "45+23.5" }, l, null, now).text, "45+23.5", "a sum, as the keypad holds it");
  eq(withSaid(d, { note: "x".repeat(60) }, l, null, now).note.length, NOTE_MAX, "a note no longer than 记一笔 keeps");
  eq(withSaid({ ...d, payers: { s: "100", w: "86" } }, { payer: "m" }, l, null, now).payers, null, "who paid, alone: several who paid give way");
  eq(withSaid(d, { daysAgo: 3 }, l, null, now).date, dayBefore(dayBefore(dayBefore(localDay(now)))), "three days back");
  // and saved, it is an expense like any other
  const kept = saying(filled, l)!;
  eq([kept.amount, kept.payer, kept.split, kept.date, kept.note], [18600, "w", { how: "equal", among: ["s", "m"] }, dayBefore(localDay(now)), "晚饭"], "saved as any other");
}

// ---------- 31. 两清时刻: what the picture of a squared ledger says ----------
{
  const people = [{ id: "s", name: "Steve" }, { id: "w", name: "小王" }, { id: "m", name: "阿美" }];
  let l = startLedger("trip7", "惠斯勒周末", "CAD", people);
  l = addExpense(l, { id: "e1", at: Date.UTC(2026, 10, 14, 20), payer: "s", amount: 6000, note: "晚饭", split: { how: "equal", among: ["s", "w", "m"] }, date: "2026-11-14" });
  l = addExpense(l, { id: "e2", at: Date.UTC(2026, 10, 16, 20), payer: "s", amount: 3000, note: "早饭", split: { how: "equal", among: ["s", "w", "m"] }, date: "2026-11-16" });
  const owing = settlement(l);
  for (const [i, s] of owing.steps.entries()) l = addTransfer(l, { id: `t${i}`, at: Date.UTC(2026, 10, 17), from: s.from, to: s.to, amount: s.amount });
  const plan = settlement(l);
  const m = momentOf(l, plan, "zh", 2026);
  eq([plan.clear, m.name, m.lines, m.days, m.scan, m.site], [true, "惠斯勒周末", ["一共花了 $90.00", "3 个人，2 笔", "2 次转账就两清了"], "11月14日 至 11月16日", "扫码，下回一起记", "changle.ca/split"], "squared: its name, what it came to, how few transfers squared it, the days it ran, and what its code is for");
  const seats = tonesOf(l.members);
  eq([m.world, m.faces, momentOf({ ...l, world: "sea" }, plan, "zh", 2026).world], ["snow", [{ mark: "S", tone: seats.s }, { mark: "王", tone: seats.w }, { mark: "美", tone: seats.m }], "sea"], "it stands on the ledger's own little world, the one its name asks for or the one picked; and everyone is on it, by their colour, unnamed");
  ok(!m.faces.some((f) => "name" in f), "nobody's name is handed to the picture");
  eq(momentOf(l, plan, "en", 2026).lines.concat(momentOf(l, plan, "en", 2026).days), ["$90.00 spent in all", "3 people, 2 expenses", "Squared in 2 transfers", "Nov 14 to Nov 16"], "in English");
  eq(momentOf(l, plan, "zh", 2027).days, "2026年11月14日 至 2026年11月16日", "another year: with the year");
  // 邀请图: the same family, but its code is the invitation, so the key is in the code and nowhere in the words
  const link = inviteLink("https://changle.ca", l.id, "K".repeat(43), "qr");
  const ticket = ticketOf(l, "s", link, "zh");
  eq([ticket.name, ticket.world, ticket.by, ticket.faces, ticket.link], ["惠斯勒周末", "snow", "Steve 邀请你一起记账", m.faces, link], "邀请图: the ledger, its world, whose invitation it is, who is in already, and the invitation itself in its code");
  eq([ticket.text.includes("KKK"), ticketOf(l, undefined, link, "zh").by, ticketOf(l, "s", link, "en").by], [false, "一起记账吧", "Steve invited you"], "its words never hold the key; not knowing who asks, it just invites");
  eq([m.text.split("\n"), m.grain === momentOf(l, plan, "en", 2026).grain, m.grain !== momentOf({ ...l, id: "trip8" }, plan, "zh", 2026).grain], [["惠斯勒周末", "全部两清", "一共花了 $90.00", "3 个人，2 笔", "2 次转账就两清了", "11月14日 至 11月16日"], true, true], "read out whole; the ink's grain the same for a ledger, another for another");
  // one transfer; nobody owing anybody; one day
  let one = addExpense(startLedger("x", "咖啡", "CAD", people), { id: "e1", at: Date.UTC(2026, 10, 14), payer: "s", amount: 900, note: "", split: { how: "equal", among: ["s", "w"] }, date: "2026-11-14" });
  const step = settlement(one).steps[0];
  one = addTransfer(one, { id: "t", at: Date.UTC(2026, 10, 15), from: step.from, to: step.to, amount: step.amount });
  eq([momentOf(one, settlement(one), "zh", 2026).lines.slice(1), momentOf(one, settlement(one), "en", 2026).lines.slice(1), momentOf(one, settlement(one), "zh", 2026).days], [["3 个人，1 笔", "1 次转账就两清了"], ["3 people, one expense", "Squared in one transfer"], "11月14日"], "one expense, one transfer; one day: the day");
  const own = addExpense(startLedger("y", "自己的", "CAD", people), { id: "e1", at: 1, payer: "s", amount: 500, note: "", split: { how: "equal", among: ["s"] }, date: "2026-11-14" });
  eq([settlement(own).clear, momentOf(own, settlement(own), "zh", 2026).lines[2]], [true, "谁也不欠谁"], "nobody owing anybody says so");
}

// ---------- 32. 结清关系图: who pays whom, laid out ----------
{
  const roster = ["a", "b", "x", "y"];
  const plan = (steps: { from: string; to: string; amount: number; paid?: string }[]) => ({ steps, others: [], clear: false });
  const w = () => 70;
  eq(
    [graphOf(plan([]), roster, w), graphOf(plan(Array.from({ length: GRAPH.full + 1 }, (_, i) => ({ from: `p${i}`, to: "x", amount: 1 }))), roster, w)],
    [null, null],
    "nobody pays anybody, or more lines than a ledger's thirty people can have: no picture",
  );
  const one = graphOf(plan([{ from: "a", to: "x", amount: 1 }]), roster, w)!;
  eq([one.nodes.map((n) => [n.id, n.y]), one.edges.length, one.edges[0].label.x > one.nodes[0].x && one.edges[0].label.x < one.nodes[1].x], [[["a", 40], ["x", 40]], 1, true], "one pays one: the two of them level, and the amount between them (there is something to push)");
  const g = graphOf(plan([{ from: "a", to: "x", amount: 3000 }, { from: "b", to: "x", amount: 2000 }, { from: "b", to: "y", amount: 1000, paid: "t1" }]), roster, w)!;
  eq(
    [g.width, g.height, g.nodes.map((n) => `${n.side}:${n.id}@${n.x},${n.y}`), g.edges.map((e) => [e.from.id, e.to.id, e.paid])],
    [320, 166, ["from:a@40,40", "from:b@40,112", "to:x@280,40", "to:y@280,112"], [["a", "x", false], ["b", "x", false], ["b", "y", true]]],
    "those who pay on the left, those paid on the right, each in the roster's order; a curve for each transfer, the paid one so marked",
  );
  eq(g.edges[0].path, "M 62 40 C 159 40, 159 40, 256 40", "a curve from the edge of one face to the edge of the other");
  const boxes = (gr: NonNullable<ReturnType<typeof graphOf>>) => gr.edges.map((e) => e.label);
  const clashes = (gr: NonNullable<ReturnType<typeof graphOf>>) => {
    const b = boxes(gr);
    let n = 0;
    for (let i = 0; i < b.length; i++) for (let j = i + 1; j < b.length; j++) if (Math.abs(b[i].x - b[j].x) < (b[i].w + b[j].w) / 2 && Math.abs(b[i].y - b[j].y) < GRAPH.labelH) n++;
    return n;
  };
  const crossing = graphOf(plan([{ from: "a", to: "y", amount: 500 }, { from: "b", to: "x", amount: 700 }]), roster, w)!;
  eq([crossing.nodes.filter((n) => n.side === "to").map((n) => n.id), crossing.edges.map((e) => e.from.y === e.to.y), clashes(crossing)], [["y", "x"], [true, true], 0], "two that would cross: the side paid turned round so they don't, each amount clear");
  const crosses = (gr: NonNullable<ReturnType<typeof graphOf>>) => {
    let n = 0;
    for (const e of gr.edges) for (const f of gr.edges) if (e.step < f.step && (e.from.y - f.from.y) * (e.to.y - f.to.y) < 0) n++;
    return n;
  };
  // (p pays a, b and c, and q pays c too: c, who goes on to q, comes after a and b, who don't go on)
  const fan = graphOf(plan([{ from: "p", to: "a", amount: 1 }, { from: "p", to: "b", amount: 1 }, { from: "p", to: "c", amount: 1 }, { from: "q", to: "c", amount: 1 }]), ["p", "q", "c", "b", "a"], w)!;
  eq([fan.nodes.filter((n) => n.side === "to").map((n) => n.id), crosses(fan)], [["b", "a", "c"], 0], "one who pays three, one of whom is paid by another too: that one last, so no curve crosses");
  const lop = graphOf(plan([{ from: "a", to: "y", amount: 1 }, { from: "b", to: "y", amount: 1 }, { from: "x", to: "y", amount: 1 }]), roster, w)!;
  const two = graphOf(plan([{ from: "a", to: "x", amount: 1 }, { from: "b", to: "x", amount: 1 }]), roster, w)!;
  eq([lop.nodes.filter((n) => n.side === "to").map((n) => n.y), two.nodes.filter((n) => n.side === "to").map((n) => n.y)], [[112], [76]], "the shorter side sits in the middle of the taller: one paid by three level with the second, one paid by two halfway between them");
  // your own first, in the plan's order among themselves
  const mixed = plan([{ from: "a", to: "x", amount: 1 }, { from: "b", to: "y", amount: 2 }, { from: "y", to: "x", amount: 3 }, { from: "b", to: "x", amount: 4 }]);
  eq([mineFirst(mixed, "b"), mineFirst(mixed, "x"), mineFirst(mixed, undefined)].map((p) => p.steps.map((s) => s.amount)), [[2, 4, 1, 3], [1, 3, 4, 2], [1, 2, 3, 4]], "结清 lists what you pay first, then what comes to you, then the rest");
  // everybody is in it, however many (Steve, 2026-12-25: the six who pay him were drawn, of fourteen)
  const crowd = plan([...Array.from({ length: 9 }, (_, i) => ({ from: `p${i}`, to: "x", amount: 1 })), { from: "a", to: "y", amount: 5 }]);
  eq([pictured(crowd) === crowd, pictured(mixed) === mixed, graphOf(crowd, [...roster, ...crowd.steps.map((s) => s.from)], w)!.edges.length], [true, true, 10], "ten transfers, or four: all of them drawn, whoever looks");
  /** What is wrong with a picture, whatever its kind: `called` says how wide a name is. */
  const faults = (gr: NonNullable<ReturnType<typeof graphOf>>, called: (id: string) => number = () => 0): string => {
    const half = GRAPH.labelH / 2;
    // (where each name is: under its face, or beside it)
    const names = gr.nodes.map((n) => {
      const wide = called(n.id);
      if (n.name === "under") return { l: n.x - wide / 2, r: n.x + wide / 2, t: n.y + n.r + 4, b: n.y + n.r + 18 };
      return n.name === "before" ? { l: n.x - n.r - 6 - wide, r: n.x - n.r - 6, t: n.y - 7, b: n.y + 7 } : { l: n.x + n.r + 6, r: n.x + n.r + 6 + wide, t: n.y - 7, b: n.y + 7 };
    });
    if (gr.nodes.some((n) => n.x - n.r < 0 || n.x + n.r > gr.width || n.y - n.r < 0 || n.y + n.r + (n.name === "under" ? 13.9 : 0) > gr.height)) return "a face outside the picture";
    if (gr.edges.some(({ label: e }) => e.x - e.w / 2 < 0 || e.x + e.w / 2 > gr.width || e.y - half < 0 || e.y + half > gr.height)) return "an amount outside the picture";
    if (clashes(gr)) return "two amounts on each other";
    if (over(gr)) return "an amount on a face";
    if (gr.edges.some(({ label: e }) => names.some((n) => n.r > n.l && e.x + e.w / 2 > n.l && e.x - e.w / 2 < n.r && e.y + half > n.t && e.y - half < n.b))) return "an amount on a name";
    if (gr.nodes.some((n, i) => gr.nodes.some((m, k) => k > i && Math.hypot(n.x - m.x, n.y - m.y) < n.r + m.r))) return "a face on another";
    if (gr.nodes.some((n, i) => names.some((m, k) => k !== i && m.r > m.l && n.x + n.r > m.l && n.x - n.r < m.r && n.y + n.r > m.t && n.y - n.r < m.b))) return "a face on a name";
    if (names.some((n, i) => names.some((m, k) => k > i && Math.min(n.r, m.r) > Math.max(n.l, m.l) && Math.min(n.b, m.b) > Math.max(n.t, m.t)))) return "a name on another";
    return "";
  };
  const over = (gr: NonNullable<ReturnType<typeof graphOf>>) => gr.edges.some((e) => gr.nodes.some((n) => Math.abs(e.label.x - n.x) < e.label.w / 2 + n.r && Math.abs(e.label.y - n.y) < GRAPH.labelH / 2 + n.r));
  // a crowd's (Steve, 2026-12-25): fourteen people, two of whom paid for the table. Everybody is there, whoever looks
  {
    const fourteen = ["me", "li", "xm", "aj", "lw", "xl", "aq", "af", "kv", "js", "em", "xz", "xy", "le"];
    const owed = [6660, 5166, 5167, 5166, 5167, 4316];
    const few = plan([
      ...owed.map((amount, i) => ({ from: fourteen[2 + i], to: "me", amount })),
      ...["af", "kv", "js", "em", "xz", "xy", "le"].map((from, i) => ({ from, to: "li", amount: i ? 5100 + i : 218 })),
    ]);
    const called = (id: string) => nameWide(id === "me" ? "你" : id === "kv" ? "Bartholomew" : "小美");
    const gr = graphOf(few, fourteen, () => 61, "me", called)!;
    const rows = gr.edges.map((e) => e.label.y).sort((a, b) => a - b);
    const from = (id: string) => gr.nodes.find((n) => n.id === id)!;
    eq([gr.nodes.length, gr.edges.length, new Set(gr.edges.map((e) => e.label.x + e.label.w / 2)).size, rows.every((v, i) => !i || v - rows[i - 1] >= GRAPH.labelH + 2), crosses(gr), faults(gr, called)], [14, 13, 1, true, 0, ""], "fourteen people, thirteen transfers: all of them drawn, the amounts under each other, no line crossing another");
    eq([gr.width, gr.height < 560, from("me").y < from("li").y, gr.nodes.filter((n) => n.side === "from").every((n) => n.name === "before"), from("me").name], [GRAPH.width, true, true, true, "under"], "as wide as any picture and no taller than a phone; those who pay you at the top; a name beside its face, and under whoever is paid");
    const his = gr.edges.filter((e) => e.from.id === "af").map((e) => [e.to.id, e.label.y - e.from.y]);
    eq(his, [["me", -14], ["li", 14]], "one who pays both has a line to each, over and under the middle of his face, and stands between the two lots");
    // through one person
    const one = plan([{ from: "li", to: "me", amount: 31648 }, ...fourteen.slice(2).map((from) => ({ from, to: "li", amount: 5166 }))]);
    const hub = graphOf(one, fourteen, () => 61, "me", called)!;
    const [a, h, m] = ["xm", "li", "me"].map((id) => hub.nodes.find((n) => n.id === id)!);
    eq([hub.nodes.length, hub.edges.length, a.x < h.x && h.x < m.x, h.y === m.y, hub.width < 430, faults(hub, called)], [14, 13, true, true, true, ""], "through one person: twelve on the left, them in the middle, you on the right, all in one picture");
    // the third of them has paid: his amount has its check, and nobody has moved for it
    const then = graphOf(plan(one.steps.map((x, i) => (i === 3 ? { ...x, paid: "t0" } : x))), fourteen, (i) => (i === 3 ? 74 : 61), "me", called)!;
    eq([then.width, then.nodes.map((n) => [n.id, n.x, n.y])], [hub.width, hub.nodes.map((n) => [n.id, n.x, n.y])], "one of them marked as paid: everybody stays where they were");
    // two have paid you straight, past them: their lines go round, on nobody's face or name
    const past = plan([...one.steps.slice(0, -2), { from: "xy", to: "me", amount: 5166, paid: "t1" }, { from: "le", to: "me", amount: 5166, paid: "t2" }]);
    const round = graphOf(past, fourteen, () => 74, "me", called)!;
    eq([round.edges.filter((e) => e.paid).length, faults(round, called)], [2, ""], "two who paid you straight are still in it, past whoever collects");
    // one who owes everybody
    const owes = plan(fourteen.slice(1).map((to) => ({ from: "me", to, amount: 5166 })));
    const out = graphOf(owes, fourteen, () => 61, "me", called)!;
    eq([out.edges.length, out.nodes.filter((n) => n.name === "after").length, out.height < 560, crosses(out), faults(out, called)], [13, 13, true, 0, ""], "one who owes thirteen: thirteen on the right, their names beside them too");
  }
  // 1,500 big tables, nine to thirty people, some with payments of every kind in them: nobody left out, nothing on anything
  let lost = "";
  let big = 0;
  let longest = 0;
  for (let seed = 1; seed <= 1500 && !lost; seed++) {
    const r = rng(seed * 77);
    const any = <X>(xs: X[]) => xs[Math.floor(r() * xs.length)];
    const ids = Array.from({ length: 9 + Math.floor(r() * 22) }, (_, i) => `m${i}`);
    let l = startLedger(`crowd${seed}`, "x", "CAD", ids.map((id) => ({ id, name: id })));
    const payers = ids.slice(0, 1 + Math.floor(r() * (r() < 0.3 ? ids.length : 5)));
    let at = 1;
    for (let i = 2 + Math.floor(r() * 9); i > 0; i--) {
      const among = r() < 0.6 ? ids : ids.filter(() => r() < 0.6);
      l = addExpense(l, { id: `e${i}`, at: at++, payer: any(payers), amount: 100 + Math.floor(r() * 90000), note: "", split: { how: "equal", among: among.length ? among : ids } });
    }
    if (r() < 0.5) l = { ...l, hub: any(ids) };
    for (let i = Math.floor(r() * 12); i > 0; i--) {
      const due = settlement(r() < 0.6 ? l : { ...l, hub: undefined }).steps.filter((x) => !x.paid);
      const d = due.length && r() < 0.8 ? any(due) : { from: any(ids), to: any(ids), amount: 1 + Math.floor(r() * 9000) };
      if (d.from !== d.to) l = addTransfer(l, { id: `x${i}`, at: at++, from: d.from, to: d.to, amount: r() < 0.7 ? d.amount : Math.max(1, Math.floor(d.amount * r())) });
    }
    const whole = settlement(l);
    const p = pictured(whole, l);
    const called = (id: string) => nameWide(["小王", "欧阳娜娜娜", "Bartholomew", "Li", "Haruka"][(ids.indexOf(id) + seed) % 5]);
    const began = performance.now();
    const gr = graphOf(p, ids, (i) => 18 + [...money(p.steps[i].amount * (seed % 5 ? 1 : 997), l.currency, "zh")].length * 7.2 + (p.steps[i].paid ? 13 : 0), r() < 0.8 ? any(ids) : undefined, called);
    longest = Math.max(longest, performance.now() - began);
    if (p.steps.length > GRAPH.most) big++;
    if (!gr ? p.steps.length > 0 : gr.edges.length !== p.steps.length || !whole.steps.every((x) => p.steps.includes(x)) || new Set(gr.nodes.map((n) => n.id)).size !== new Set(p.steps.flatMap((x) => [x.from, x.to])).size) lost = `seed ${seed}: somebody left out`;
    else if (gr && faults(gr, called)) lost = `seed ${seed}: ${faults(gr, called)} (${p.steps.length} lines)`;
    else if (gr && p.steps.length > GRAPH.most && gr.edges.some((e) => (e.path.match(/-?[\d.]+ -?[\d.]+/g) ?? []).some((x, i, all) => i % 3 === 0 && i && Number(x.split(" ")[0]) < Number(all[i - 3].split(" ")[0])))) lost = `seed ${seed}: a line that turns back (an amount is pushed across by how far right the finger is)`;
  }
  eq(lost, "", `1,500 tables of nine to thirty (${big} a crowd's picture): everybody in it, every one of the plan's lines, nothing on anything else`);
  ok(longest < 250, `the slowest worked out in ${Math.round(longest)} ms`);
  // the plans of 2,000 random ledgers: every face and curve inside the box, every transfer drawn, and amounts clear of each other
  let bad = "";
  let drawn = 0;
  for (let seed = 1; seed <= 2000 && !bad; seed++) {
    const l = randomLedger(seed);
    const p = pictured(settlement(l));
    const gr = graphOf(p, l.members.map((m) => m.id), (i) => 18 + String(p.steps[i].amount).length * 7.2);
    if (!p.steps.length) {
      if (gr) bad = `seed ${seed}: ${p.steps.length} transfers, yet a picture`;
      continue;
    }
    drawn++;
    if (!gr || gr.edges.length !== p.steps.length) bad = `seed ${seed}: a transfer not drawn`;
    else if (p.steps.length <= 5 && crosses(gr)) bad = `seed ${seed}: two curves crossing (${p.steps.length} transfers)`;
    else if (faults(gr)) bad = `seed ${seed}: ${faults(gr)} (${p.steps.length} transfers)`;
  }
  eq(bad, "", `2,000 random ledgers' plans (${drawn} pictured): everything inside the picture, every transfer drawn, no curves crossing up to five transfers (past that some must), no amount on another`);
  // 都转给一个人 (2026-12-20): through one person, with amounts as the page writes them up to the
  // biggest there can be, the one in the middle and the box wide enough that no amount sits on a face
  let wrong = "";
  let through = 0;
  for (let seed = 1; seed <= 2000 && !wrong; seed++) {
    const l = randomLedger(seed);
    const big = seed % 4 === 0;
    const hub = l.members[seed % l.members.length].id;
    const p = settlement({ ...l, hub });
    // (a quarter of them as if each amount were in the millions: only the pills' widths change)
    const width = (i: number) => 18 + [...money(big ? Math.min(p.steps[i].amount * 997, MAX_AMOUNT) : p.steps[i].amount, l.currency, "zh")].length * 7.2;
    const gr = graphOf(p, l.members.map((m) => m.id), width);
    if (!gr) continue;
    if (p.steps.some((x) => p.steps.some((z) => z.to === x.from))) through++;
    if (faults(gr)) wrong = `seed ${seed}: ${faults(gr)} (${gr.width} wide)`;
  }
  eq(wrong, "", `2,000 random ledgers settled through one of them (${through} with someone in the middle, a quarter of them in millions): everything inside, no amount on another or on a face`);
  // Whoever has paid stays in it (Steve, 2026-12-22). A ledger the shape of his, eight of them, everyone settling through him: Ben has
  // paid him, and Eve paid Gus straight, so what he has to pass on to Gus is $74.00 and not $99.00
  const names: [string, string][] = [["s", "Steve"], ["an", "Ann"], ["be", "Ben"], ["ca", "Cam"], ["de", "Dee"], ["ev", "Eve"], ["fa", "Fay"], ["gu", "Gus"]];
  let trip8 = startLedger("past01", "周末", "CAD", names.map(([id, name]) => ({ id, name })));
  trip8 = addExpense(trip8, { id: "e1", at: 1, payer: "gu", amount: 9900, note: "蛋糕", split: { how: "exact", amounts: { an: 4200, be: 4100, de: 1600 } } });
  trip8 = { ...addExpense(trip8, { id: "e2", at: 2, payer: "s", amount: 10800, note: "晚饭", split: { how: "exact", amounts: { ca: 1800, de: 4700, ev: 2500, fa: 1800 } } }), hub: "s" };
  const drawnOf = (l: Ledger, me?: string) => {
    const p = pictured(mineFirst(settlement(l), me), l);
    const amount = (i: number) => money(p.steps[i].amount, l.currency, "zh");
    const gr = graphOf(p, l.members.map((m) => m.id), (i) => 18 + [...amount(i)].length * 7.2 + (p.steps[i].paid ? 13 : 0), me);
    return { gr, lines: p.steps.map((s, i) => `${nameFor(l, s.from, undefined, "en")}>${nameFor(l, s.to, undefined, "en")} ${amount(i)}${s.paid ? " ✓" : ""}`), column: (side: "from" | "to", x: "side" | "middle") => (gr?.nodes ?? []).filter((n) => n.side === side && Math.abs(n.x - gr!.width / 2) < 1 === (x === "middle")).map((n) => n.id) };
  };
  const two0 = drawnOf(trip8, "s");
  eq([two0.lines[0], two0.lines.length], ["Steve>Gus $99.00", 7], "nobody has paid: six pay him, and he passes $99.00 on");
  const paid = addTransfer(addTransfer(trip8, { id: "t-ev", at: 3, from: "ev", to: "gu", amount: 2500 }), { id: "t-be", at: 4, from: "be", to: "s", amount: 4100 });
  const kept = drawnOf(paid, "s");
  eq(kept.lines, ["Steve>Gus $74.00", "Ann>Steve $42.00", "Cam>Steve $18.00", "Dee>Steve $63.00", "Fay>Steve $18.00", "Eve>Gus $25.00 ✓", "Ben>Steve $41.00 ✓"], "Ben has paid him and Eve has paid Gus straight: both still there, checked, and he passes $74.00 on");
  eq([kept.column("from", "side"), kept.column("to", "middle"), kept.column("to", "side")], [["an", "be", "ca", "de", "ev", "fa"], ["s"], ["gu"]], "everyone where they were: those who pay on the left in the ledger's order, paid or not, him in the middle, Gus on the right");
  {
    const s = kept.gr!.nodes.find((n) => n.id === "s")!;
    const round = kept.gr!.edges.find((e) => e.from.id === "ev")!;
    eq([over(kept.gr!), clashes(kept.gr!), round.label.y > s.y + GRAPH.r + 14, round.paid], [false, 0, true, true], "Eve's goes round him, under his name: on no face, and on no other amount");
  }
  // marked by mistake: taken back, the plan is as it was; and with only Ben's, that is one of the plan's own
  const back = takeOut(paid, "t-ev", 5);
  eq([drawnOf(back, "s").lines[0], drawnOf(back, "s").lines.filter((x) => x.endsWith("✓")), settlement(back).others.length], ["Steve>Gus $99.00", ["Ben>Steve $41.00 ✓"], 0], "Eve's taken back: $99.00 again, and Ben's still checked");
  eq(
    [aroundLine(paid, transfersOf(paid)[0], "s", "zh"), aroundLine(paid, transfersOf(paid)[0], "be", "en"), aroundLine(paid, transfersOf(paid)[0], "gu", "zh"), aroundLine(paid, transfersOf(paid)[1], "s", "zh"), aroundLine({ ...paid, hub: undefined }, transfersOf(paid)[0], "s", "zh")],
    ["没经过你，你要转给 Gus 的少了 $25.00。", "It went straight, so Steve has $25.00 less to pass on to Gus.", "直接转的，Steve 要转给 你 的少了 $25.00。", "", ""],
    "opened, Eve's says what it did to what he passes on; Ben's, which went to him, has nothing to say, nor has any where nobody collects",
  );
  eq([transferLine(paid, transfersOf(paid)[1], "s", "zh"), transferLine(paid, transfersOf(paid)[1], "be", "zh"), transferLine(paid, transfersOf(paid)[0], "gu", "en")], ["Ben 转给 你", "你 转给 Steve", say("en", "rowTransfer", { from: "Eve", to: say("en", "youInList") })], "a payment as its row says it, to whoever reads it");
  // the picture that is sent, and the text, keep them too
  {
    const plan0 = settlement(paid);
    const p = pictureOf(paid, plan0, "zh", Date.UTC(2026, 11, 23));
    eq([p.head, p.rows.map((r) => `${r.from.name}>${r.to.name} ${r.amount}${r.paid ? " ✓" : ""}`)], ["7 笔转账，全部两清", ["Steve>Gus $74.00", "Ann>Steve $42.00", "Cam>Steve $18.00", "Dee>Steve $63.00", "Fay>Steve $18.00", "Eve>Gus $25.00 ✓", "Ben>Steve $41.00 ✓"]], "the picture that is sent has all seven, two of them paid");
    const text = planText(paid, plan0, "zh").split("\n");
    eq(text.filter((x) => x.endsWith(say("zh", "planPaid"))), [say("zh", "planLine", { from: "Eve", to: "Gus", amount: "$25.00" }) + say("zh", "planPaid"), say("zh", "planLine", { from: "Ben", to: "Steve", amount: "$41.00" }) + say("zh", "planPaid")], "and so has the plan copied as text");
    eq(isStale({ at: 1, print: stepsPrint(plan0) }, plan0), false, "what has been paid is no part of what makes a sent picture out of date");
  }
  // all of it paid: everyone is still there, every line checked; and the poster counts every transfer made
  let done = paid;
  for (let i = 0; settlement(done).steps.some((x) => !x.paid); i++) {
    const d = settlement(done).steps.find((x) => !x.paid)!;
    done = addTransfer(done, { id: `t${i}`, at: 10 + i, from: d.from, to: d.to, amount: d.amount });
  }
  const all = drawnOf(done, "s");
  eq([settlement(done).clear, all.gr!.nodes.length, all.gr!.edges.length, all.gr!.edges.every((e) => e.paid), over(all.gr!), clashes(all.gr!)], [true, 8, 7, true, false, 0], "all square: all eight still in the picture, all seven lines paid");
  eq([momentOf(done, settlement(done), "zh", 2026).lines[2], pictureOf(done, settlement(done), "zh", 1).rows.length], ["7 次转账就两清了", 7], "squared, one of them paid another way than the plan said: the poster still counts all seven");
  // a new round: what was paid before everyone was square is no longer in the picture
  const later = addExpense(done, { id: "e3", at: 100, payer: "an", amount: 800, note: "奶茶", split: { how: "equal", among: names.map(([id]) => id) } });
  eq([sinceSquare(paid).map((t) => t.id), sinceSquare(done).length, sinceSquare(later).length, alongside(later, settlement(later)).length, drawnOf(later, "s").lines.length, drawnOf(later, "s").lines.some((x) => x.endsWith("✓"))], [["t-ev", "t-be"], 7, 0, 0, 7, false], "everyone square, then something new: a new round, with nothing paid in it yet");
  // several from one to the same other: one line, their sum, opened by the latest; paid back by someone who owes again: only in the list
  const twice = addTransfer(addTransfer(trip8, { id: "p1", at: 3, from: "an", to: "s", amount: 1000 }), { id: "p2", at: 4, from: "an", to: "s", amount: 500 });
  const sums = pictured(settlement(twice), twice);
  eq([sums.steps.filter((x) => x.from === "an").map((x) => [x.amount, x.paid])], [[[2700, undefined], [1500, "p2"]]], "Ann paid in two goes: what he still owes, and beside it one line for both");
  {
    const gr = drawnOf(twice, "s").gr!;
    const [a, b] = gr.edges.filter((e) => e.from.id === "an");
    eq([a.path !== b.path, clashes(gr)], [true, 0], "…the two side by side, each amount clear");
  }
  const ring = pictured({ steps: [{ from: "a", to: "b", amount: 5 }, { from: "b", to: "x", amount: 5 }], others: [{ kind: "transfer", id: "t1", at: 1, from: "x", to: "a", amount: 5 }], clear: false }, { ...startLedger("ring01", "x", "CAD", ["a", "b", "x"].map((id) => ({ id, name: id }))), entries: [{ kind: "transfer", id: "t1", at: 1, from: "x", to: "a", amount: 5 }] });
  eq(ring.steps.length, 2, "one that would send the picture round in a circle is left to the list under it");
  // 2,000 random ledgers with payments of every kind in them: the plan's own, straight past whoever collects, part of what is owed, anything at all
  let off = "";
  let pictures = 0;
  let checked = 0;
  for (let seed = 1; seed <= 2000 && !off; seed++) {
    const r = rng(seed * 31);
    const any = <X>(xs: X[]) => xs[Math.floor(r() * xs.length)];
    let l = randomLedger(seed);
    if (l.members.length > 10) continue;
    const ids = l.members.map((m) => m.id);
    let at = Math.max(...l.entries.map((e) => e.at)) + 1;
    if (r() < 0.6) l = { ...l, hub: any(ids) };
    for (let i = Math.floor(r() * 5); i > 0; i--) {
      const due = settlement(r() < 0.6 ? l : { ...l, hub: undefined }).steps.filter((x) => !x.paid);
      const d = due.length && r() < 0.8 ? any(due) : { from: ids[0], to: ids[1], amount: 1 + Math.floor(r() * 9000) };
      l = addTransfer(l, { id: `x${i}`, at: at++, from: d.from, to: d.to, amount: r() < 0.7 ? d.amount : Math.max(1, Math.floor(d.amount * r())) });
    }
    const me = r() < 0.8 ? any(ids) : undefined;
    // (a third of them with what was ticked here before the way was changed still in its place in the list: SettleView, withTicks)
    const whole = settlement(l);
    const pinned = r() < 0.33 ? whole.others.filter(() => r() < 0.7) : [];
    const plan0 = pinned.length ? { ...whole, steps: pinned.reduce((all, t) => all.toSpliced(Math.floor(r() * (all.length + 1)), 0, { from: t.from, to: t.to, amount: t.amount, paid: t.id }), whole.steps), others: whole.others.filter((t) => !pinned.includes(t)) } : whole;
    const p = pictured(plan0, l);
    // (names of every length a face can have under it)
    const called = (id: string) => nameWide(["小王", "欧阳娜娜娜", "Bartholomew", "Li", "Haruka"][(ids.indexOf(id) + seed) % 5]);
    const gr = graphOf(p, ids, (i) => 18 + [...money(p.steps[i].amount, l.currency, "zh")].length * 7.2 + (p.steps[i].paid ? 13 : 0), me, called);
    if (!gr) {
      if (p.steps.length) off = `seed ${seed}: ${p.steps.length} transfers and no picture`;
      continue;
    }
    pictures++;
    if (p.steps.some((x) => x.paid)) checked++;
    if (gr.edges.length !== p.steps.length) off = `seed ${seed}: a transfer not drawn`;
    else if (!whole.steps.every((x) => p.steps.includes(x))) off = `seed ${seed}: one of the plan's own left out`;
    else if (faults(gr, called)) off = `seed ${seed}: ${faults(gr, called)} (${p.steps.length})`;
  }
  eq(off, "", `2,000 random ledgers with payments of every kind, a third with ticks kept from another way (${pictures} pictured, ${checked} with some paid): every one of the plan's in it, everything inside, no amount on another, on a face or on a name`);
  eq(
    ["小王", "欧阳娜娜娜", "欧阳娜娜娜娜", "Bartholomew Fitzgera", "Wolfgang", "Wolfgang Wilhelmsson", "🦊小狐狸", "José María Álvarez"].map(nameUnder),
    ["小王", "欧阳娜娜娜", "欧阳娜娜…", "Bartholo…", "Wolfgang", "Wolfgang…", "🦊小狐狸", "José Mar…"],
    "a name under its face: whole up to ten letters' width (five Chinese characters), else eight letters' width and …",
  );
}

// ---------- 33. 谁该付下一笔: whoever owes the most, over the list and in 谁付的 ----------
{
  const people = [{ id: "s", name: "Steve" }, { id: "w", name: "小王" }, { id: "m", name: "阿美" }, { id: "j", name: "Jason" }];
  const all = ["s", "w", "m", "j"];
  let l = startLedger("next1", "周末", "CAD", people);
  eq(nextPayer(l), null, "nothing recorded: nobody to pay next");
  l = addExpense(l, { id: "e1", at: 1, payer: "s", amount: 8000, note: "晚饭", split: { how: "equal", among: all } });
  eq(nextPayer(l), { id: "w", owes: 2000 }, "Steve paid for four: of the three who owe the same, the first on the roster");
  l = addExpense(l, { id: "e2", at: 2, payer: "w", amount: 3000, note: "打车", split: { how: "equal", among: ["w", "m", "j"] } });
  eq(nextPayer(l), { id: "m", owes: 3000 }, "小王 paid the taxi: 阿美 and Jason owe the most now, 阿美 first on the roster");
  l = addExpense(l, { id: "e3", at: 3, payer: "m", amount: 4000, note: "咖啡", split: { how: "equal", among: all } });
  eq(nextPayer(l), { id: "j", owes: 4000 }, "阿美 got the coffee: Jason, who has paid nothing, owes the most");
  // what was transferred counts, and so does a refund
  let paid = addTransfer(l, { id: "t1", at: 4, from: "j", to: "s", amount: 4000 });
  eq(nextPayer(paid)?.id, "w", "Jason paid back what he owed: whoever owes the most after him");
  paid = addExpense(paid, { id: "r1", at: 5, payer: "w", amount: 1000, note: "退的", refund: true, split: { how: "equal", among: all } });
  eq(nextPayer(paid), { id: "w", owes: 1000 + 1000 - 250 }, "小王 got $10 back for all four: he owes that, less his own quarter of it, more");
  // squared: nobody
  let square = startLedger("next2", "两个人", "CAD", people.slice(0, 2));
  square = addExpense(square, { id: "e1", at: 1, payer: "s", amount: 1000, note: "", split: { how: "equal", among: ["s", "w"] } });
  square = addTransfer(square, { id: "t1", at: 2, from: "w", to: "s", amount: 500 });
  eq(nextPayer(square), null, "everyone square: nobody to pay next");
}

// ---------- 34. 账本回顾: a ledger's story, in numbers ----------
{
  const people = [{ id: "s", name: "Steve" }, { id: "w", name: "小王" }, { id: "m", name: "阿美" }];
  const all = ["s", "w", "m"];
  let l = startLedger("trip9", "惠斯勒", "CAD", people);
  eq(reviewOf(l), null, "nothing spent: no story yet");
  const spend = (id: string, payer: string, amount: number, note: string, date: string, more: Partial<Expense> = {}) =>
    (l = addExpense(l, { id, at: Date.parse(`${date}T20:00:00Z`) + l.entries.length, payer, amount, note, split: { how: "equal", among: all }, date, ...more }));
  spend("e1", "s", 18600, "晚饭", "2026-11-14", { category: "food" });
  spend("e2", "w", 4500, "打车", "2026-11-14", { category: "transport" });
  spend("e3", "m", 18600, "早午饭", "2026-11-16", { category: "food" });
  spend("e4", "s", 30000, "缆车票", "2026-11-16", { category: "fun", payers: { s: 20000, w: 10000 } });
  spend("r1", "w", 1500, "退的打车钱", "2026-11-16", { category: "transport", refund: true });
  const r = reviewOf(l)!;
  eq([r.count, r.spent, r.first, r.last, r.days, r.each, r.daily], [4, 70200, "2026-11-14", "2026-11-16", 3, 23400, 23400], "four bought (the refund isn't one), $702 less the $15 back, over three days counted end to end, each person's and each day's even part");
  eq(r.kinds.map((k) => [k.kind, k.amount]), [["food", 37200], ["fun", 30000], ["transport", 3000]], "where it went, the most first, the refund off its kind");
  eq([r.by, r.bars], ["day", [{ when: "2026-11-14", amount: 23100 }, { when: "2026-11-15", amount: 0 }, { when: "2026-11-16", amount: 47100 }]], "a bar a day from the first to the last, the day with nothing at nothing");
  eq([r.topDay, r.dearest.id], [{ day: "2026-11-16", amount: 47100 }, "e4"], "the day that cost the most, and the dearest single thing");
  eq(r.payers, [{ id: "s", amount: 38600 }, { id: "m", amount: 18600 }, { id: "w", amount: 13000 }], "who paid, the most first: two who paid one together each counted, and a refund off whoever got it");
  eq([r.transfers, r.done], [settlement(l).steps.length, 0], "the transfers that square it, none done yet");
  // its picture: where the money went as parts and in words, the dearest day among the days, and nobody is 你
  const rp = reviewPicture(l, r, "zh", 2026);
  eq([rp.world, rp.name, rp.days, rp.spent, rp.each], ["snow", "惠斯勒", "11月14日 至 11月16日 · 3 天", "$702.00", "平均每人 $234.00，每天 $234.00"], "回顾图's top: its world, its name, its days, what it came to");
  eq(rp.kinds, [{ kind: "food", part: 37200, said: "餐饮 53%" }, { kind: "fun", part: 30000, said: "玩乐 43%" }, { kind: "transport", part: 3000, said: "交通 4%" }], "where it went: each kind's part, and its share in words");
  eq([rp.day, rp.bars], [{ label: "哪天花得最多", what: "11月16日周一", sum: "$471.00" }, [{ part: 23100, top: false }, { part: 0, top: false }, { part: 47100, top: true }]], "the dearest day, and it stands out among the days");
  eq([rp.dearest, rp.payer], [{ label: "最贵的一笔", what: "缆车票", sum: "$300.00" }, { label: "谁付得最多", what: "Steve", sum: "55%", face: { id: "s", name: "Steve", mark: "S", tone: tonesOf(l.members).s } }], "the dearest thing and who paid most: what each came to is kept apart, so it is never cut");
  eq([rp.square, rp.end, rp.scan, rp.site], [false, "还差 2 次转账就两清", "扫码，下回一起记", "changle.ca/split"], "not square yet: how many transfers are left");
  eq(rp.text.split("\n"), ["账本回顾", "惠斯勒", "11月14日 至 11月16日 · 3 天", "一共花了 $702.00", "平均每人 $234.00，每天 $234.00", "钱花在哪：餐饮 53% · 玩乐 43% · 交通 4%", "哪天花得最多：11月16日周一 $471.00", "最贵的一笔：缆车票 $300.00", "谁付得最多：Steve 55%", "还差 2 次转账就两清"], "read out whole, a line each");
  // the total in something anyone can picture, and at what price: in every currency a ledger can be in
  eq([inTeas(53100, "CAD"), inTeas(1200, "JPY"), inTeas(700, "CAD"), inTeas(5000, "XXX")], [{ cups: 71, price: 750 }, { cups: 2, price: 600 }, null, null], "$531.00 is 71 bubble teas at $7.50; under two, or in money we have no price in, it isn't said");
  eq(CURRENCIES.filter((c) => !inTeas(10_000_000, c.code)).map((c) => c.code), [], "there is a price in each of the currencies");
  // equals: the earliest day, the first recorded, and the roster's order
  let even = startLedger("even", "两天", "CAD", people);
  even = addExpense(even, { id: "a", at: 1, payer: "w", amount: 3000, note: "a", split: { how: "equal", among: all }, date: "2026-03-02" });
  even = addExpense(even, { id: "b", at: 2, payer: "s", amount: 3000, note: "b", split: { how: "equal", among: all }, date: "2026-03-01" });
  const er = reviewOf(even)!;
  eq([er.topDay.day, er.dearest.id, er.payers.map((p) => p.id)], ["2026-03-01", "a", ["s", "w"]], "two days as dear: the earlier; two things as dear: the first recorded; two who paid as much: the roster's order");
  // a long ledger: a bar a month, the empty ones too, over the turn of a year
  let long = startLedger("flat", "合租", "CAD", people);
  for (const [i, date] of ["2026-11-03", "2027-01-20", "2027-02-01"].entries()) long = addExpense(long, { id: `x${i}`, at: i + 1, payer: "s", amount: 6000, note: "房租", split: { how: "equal", among: all }, date });
  const lr = reviewOf(long)!;
  eq([lr.by, lr.days, lr.bars.map((b) => `${b.when}:${b.amount}`)], ["month", 91, ["2026-11:6000", "2026-12:0", "2027-01:6000", "2027-02:6000"]], `past ${DAYS_SHOWN} days, a bar a month, December at nothing, over the new year`);
  // only a refund: nothing to tell; squared: all its transfers done
  const back = addExpense(startLedger("back", "退", "CAD", people), { id: "r", at: 1, payer: "s", amount: 500, note: "", split: { how: "equal", among: all }, refund: true, date: "2026-11-14" });
  eq(reviewOf(back), null, "only something given back: no story");
  let refunded = startLedger("ref", "退得多", "CAD", people);
  for (const [i, id] of ["a", "b", "c"].entries()) refunded = addExpense(refunded, { id, at: i + 1, payer: "s", amount: 1000, note: id, split: { how: "equal", among: all }, date: "2026-11-14" });
  refunded = addExpense(refunded, { id: "r", at: 9, payer: "s", amount: 2500, note: "退", split: { how: "equal", among: all }, refund: true, date: "2026-11-14" });
  eq([reviewOf(refunded)?.dearest.id, reviewOf(refunded)?.spent], ["a", 500], "something given back, even more than any one thing cost, is never the dearest thing");
  let paid = l;
  for (const [i, step] of settlement(l).steps.entries()) paid = addTransfer(paid, { id: `t${i}`, at: 100 + i, from: step.from, to: step.to, amount: step.amount });
  const pr = reviewOf(paid)!;
  eq([reviewPicture(paid, pr, "en", 2026).square, reviewPicture(paid, pr, "en", 2026).end], [true, "Squared in 2 transfers"], "every transfer made: its seal is on the picture");
  const day = addExpense(startLedger("one", "火锅", "CAD", people), { id: "a", at: 1, payer: "s", amount: 9000, note: "", split: { how: "equal", among: all }, date: "2026-11-14" });
  const dp = reviewPicture(day, reviewOf(day)!, "en", 2026);
  eq([dp.world, dp.day, dp.days, dp.dearest.what], ["dinner", undefined, "Nov 14 · one day", "A mystery expense"], "a single day has no days to compare; and what nobody wrote down is a mystery");
  eq([calledOf({ note: "晚饭", merchant: "Cactus Club", category: "food" }, "zh"), calledOf({ note: "", merchant: "Cactus Club", category: "food" }, "zh"), calledOf({ note: "", category: "food" }, "zh"), calledOf({ note: "", category: "other" }, "zh"), calledOf({ note: "" }, "en")], ["晚饭", "Cactus Club", "餐饮", null, null], "an expense goes by its note, else its shop, else the kind it was given");
  eq([pr.done, pr.transfers > 0, pr.done === pr.transfers, pr.spent], [pr.transfers, true, true, r.spent], "squared: every transfer done, and what was spent the same");
}

if (failed) {
  console.log(`\n${failed} failure(s)`);
  process.exit(1);
}
console.log("\nall passed");
