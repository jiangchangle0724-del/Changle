/**
 * What is to be paid on a card, by its last statement (dues.ts): how much is left of it once what was paid is taken off,
 * wherever that was seen first; where it stands in the month's calendar; what the person says; and the day as a file for
 * the phone's calendar (ics.ts). Every account, shop and amount here is invented (SEC-12).
 */
import assert from "node:assert/strict";
import test from "node:test";
import { cardsAhead, monthPlan } from "../src/app/calendar";
import { duesOf, isPaid, settle } from "../src/app/dues";
import { homeOf } from "../src/app/home";
import { daysFile } from "../src/app/ics";
import { preview, save } from "../src/app/incoming";
import { accounts, groupOf, imports, txns } from "../src/app/ledger";
import { openLedger } from "../src/app/relationships";
import { addDays, addMonths } from "../src/core/dates";
import { newId } from "../src/core/ids";
import type { ParsedStatement } from "../src/core/model";
import { MemoryCache } from "../src/vault/memory";
import type { Store } from "../src/vault/sync";
import { testVault } from "./vaulthelp";

const TODAY = "2026-12-31";
type Made = { store: Store; bank: string; card: string; line: (account: string, posted: string, amount: number, description: string, more?: Record<string, string>) => string };
/** A bank account and a card, whose statement to 24 December asks for $523.11 by 14 January, and $10.00 at least. */
async function book(asks: Record<string, string | number | boolean> = {}, more: { cards?: number } = {}): Promise<Made & { cards: string[] }> {
  const store = await openLedger(await testVault(), new MemoryCache()), bank = newId(), cards = Array.from({ length: more.cards ?? 1 }, newId);
  const put = (kind: string, group: string, value: Record<string, string | number | boolean | object>): void => assert.ok(store.add(kind, group, value as never).ok, kind);
  put("account", "profile", { id: bank, kind: "chequing", name: "Maple daily", currency: "CAD", balance: { on: "2026-12-20", amount: 400_000 } });
  cards.forEach((id, i) => put("account", "profile", { id, kind: "credit", name: i ? `Birch card ${i + 1}` : "Birch card", currency: "CAD", last4: `000${i + 1}` }));
  put("import", "profile", { id: newId(), account: cards[0]!, parser: "pdf", at: "2026-12-26T08:00:00.000Z", from: "2026-11-25", to: "2026-12-24", lines: 1, duplicates: 0, reconciliation: "reconciled", opening: 0, closing: -52311, due: "2027-01-14", least: 1000, ...asks });
  const line: Made["line"] = (account, posted, amount, description, extra = {}) => { const id = newId(); put("txn", groupOf(account), { id, account, posted, amount, description, ...extra }); return id; };
  line(cards[0]!, "2026-12-20", -52311, "ACME WIDGETS");
  return { store, bank, card: cards[0]!, cards, line };
}
const one = (store: Store, today = TODAY) => duesOf(store, today)[0];

test("a card's last statement says how much, by when, and the least", async () => {
  const { store, card } = await book();
  assert.deepEqual(duesOf(store, TODAY).map(({ id: _, ...rest }) => rest), [{ card, name: "Birch card", currency: "CAD", on: "2026-12-24", owed: 52311, by: "2027-01-14", least: 1000, paid: 0, left: 52311, settled: false }]);
  // on its last day it is still to be paid; the day after, nothing is said of it
  assert.equal(duesOf(store, "2027-01-14").length, 1);
  assert.equal(duesOf(store, "2027-01-15").length, 0);
  assert.deepEqual(homeOf(store, TODAY, 6).accounts.map((a) => [a.name, a.pay?.left]), [["Maple daily", undefined], ["Birch card", 52311]]);
});

test("one that says no day, owes nothing, or is no card's any more asks for nothing", async () => {
  for (const asks of [{ due: "" }, { due: "14 January" }, { closing: 0 }, { closing: 2000 }, { to: "2027-01-02" }] as Record<string, string | number>[]) assert.deepEqual(duesOf((await book(asks)).store, TODAY), [], JSON.stringify(asks));
  const { store, card } = await book();
  store.change(card, { closed: true });
  assert.deepEqual(duesOf(store, TODAY), []);
});

test("the newest statement that says a day is the one that counts", async () => {
  const { store, card } = await book(), put = (value: Record<string, string | number>): void => assert.ok(store.add("import", "profile", { id: newId(), account: card, parser: "pdf", at: "2027-01-26T08:00:00.000Z", lines: 1, duplicates: 0, reconciliation: "reconciled", ...value } as never).ok);
  put({ from: "2026-10-25", to: "2026-11-24", opening: 0, closing: -9000, due: "2027-01-03" });
  // (a list off the bank's page in the middle of a month says no day: the statement before it still asks)
  put({ from: "2026-12-25", to: "2026-12-30", opening: -52311, closing: -60000, parser: "csv" });
  assert.deepEqual(duesOf(store, TODAY).map((d) => [d.owed, d.by]), [[52311, "2027-01-14"]]);
  put({ from: "2026-12-25", to: "2027-01-24", opening: -52311, closing: -70000, due: "2027-02-14" });
  assert.deepEqual(duesOf(store, "2027-01-26").map((d) => [d.owed, d.by]), [[70000, "2027-02-14"]]);
});

test("what was paid since comes off it, seen on the card, on the account it left, or on both", async () => {
  for (const [how, paid, left] of [["card", 20000, 32311], ["bank", 20000, 32311], ["both", 20000, 32311], ["paired", 20000, 32311], ["all", 52311, 0], ["more", 60000, 0]] as const) {
    const { store, bank, card, line } = await book(), amount = how === "all" ? 52311 : how === "more" ? 60000 : 20000, pair = newId();
    if (how === "paired") {
      const out = line(bank, "2026-12-28", -amount, "CARD PAYMENT"), into = line(card, "2026-12-29", amount, "PAYMENT - THANK YOU", { pair: out });
      store.change(out, { pair: into });
    } else {
      if (how !== "card") line(bank, "2026-12-28", -amount, "BIRCH MASTERCARD PAYMENT");
      if (how === "card" || how === "both") line(card, "2026-12-29", amount, "PAYMENT - THANK YOU");
    }
    assert.ok(pair);
    const due = one(store)!;
    assert.deepEqual([due.paid, due.left, isPaid(due)], [paid, left, left === 0], how);
  }
  // what came before the statement's end is in it already; what was brought back to a shop pays nothing
  const { store, card, line } = await book();
  line(card, "2026-12-24", 20000, "PAYMENT - THANK YOU");
  line(card, "2026-12-27", 3000, "ACME WIDGETS REFUND", { category: "shopping" });
  assert.deepEqual([one(store)!.paid, one(store)!.left], [0, 52311]);
});

test("with two cards, money that says nothing of which goes to neither, and to the one it always went to before", async () => {
  const { store, bank, card, cards, line } = await book({}, { cards: 2 });
  line(bank, "2026-12-28", -20000, "BIRCH MASTERCARD PAYMENT");
  assert.equal(one(store)!.paid, 0);
  for (const day of ["2026-10-12", "2026-11-12"]) {
    const out = line(bank, day, -5000, "BIRCH MASTERCARD PAYMENT"), into = line(card, day, 5000, "PAYMENT - THANK YOU", { pair: out });
    store.change(out, { pair: into });
  }
  assert.equal(one(store)!.paid, 20000);
  assert.ok(cards[1]);
});

test("the person can say that it is paid, and take it back", async () => {
  const { store, card } = await book();
  assert.ok(settle(store, one(store)!, true));
  assert.deepEqual([isPaid(one(store)!), homeOf(store, TODAY, 6).accounts.some((a) => a.pay), cardsAhead(store, TODAY, TODAY, "2027-01-31")], [true, false, []]);
  assert.ok(settle(store, one(store)!, false));
  assert.deepEqual([isPaid(one(store)!), imports(store).some((r) => "settled" in r && r.settled), homeOf(store, TODAY, 6).accounts.find((a) => a.id === card)?.pay?.left], [false, false, 52311]);
});

test("where nothing says how the card is paid, the calendar has it on its last day: out of the one chequing account, or, of two, out of neither", async () => {
  for (const more of [false, true]) {
    const { store, bank, card, line } = await book();
    for (let i = -5; i <= 0; i++) for (const day of ["01", "15"]) line(bank, `${addMonths("2026-12-01", i).slice(0, 7)}-${day}`, 200_000, "ACME WIDGETS PAYROLL", { category: "pay" });
    if (more) assert.ok(store.add("account", "profile", { id: newId(), kind: "chequing", name: "Cedar bills", currency: "CAD" }).ok);
    const plan = monthPlan(store, TODAY, "2027-01")[0]!, at = plan.days.flatMap((d) => d.items.filter((x) => x.kind === "card").map((x) => ({ on: d.day, ...x })));
    assert.deepEqual(at.map(({ on, amount, account, name, landed, ...x }) => [on, amount, account, name, landed, "by" in x && x.by]), [["2027-01-14", 52311, more ? card : bank, "Birch card", false, "2027-01-14"]]);
    assert.equal(plan.days[13]!.balance, plan.days[12]!.balance! - (more ? 0 : 52311));
  }
  const { store } = await book();
  assert.deepEqual(cardsAhead(store, TODAY, TODAY, "2027-01-31")[0]!.items.map((d) => [d.day, d.amount, d.by, d.stated]), [["2027-01-14", 52311, "2027-01-14", true]]);
});

test("and on the day it is usually paid, for what is left of it, once that is known; on the last day, where that one has gone by", async () => {
  const { store, bank, card, line } = await book();
  for (let i = -5; i <= 0; i++) for (const day of ["01", "15"]) line(bank, `${addMonths("2026-12-01", i).slice(0, 7)}-${day}`, 200_000, "ACME WIDGETS PAYROLL", { category: "pay" });
  for (const day of ["2026-09-09", "2026-10-09", "2026-11-09", "2026-12-09"]) {
    const out = line(bank, day, -30000, "BIRCH MASTERCARD PAYMENT"), into = line(card, day, 30000, "PAYMENT - THANK YOU", { pair: out });
    store.change(out, { pair: into });
  }
  const cards = (today: string) => monthPlan(store, today, "2027-01")[0]!.days.flatMap((d) => d.items.filter((x) => x.kind === "card").map((x) => [d.day, x.amount, x.account === bank, "by" in x ? x.by : undefined]));
  assert.deepEqual(cards(TODAY), [["2027-01-09", 52311, true, "2027-01-14"]]);
  const plan = monthPlan(store, TODAY, "2027-01")[0]!;
  assert.equal(plan.days[8]!.balance, plan.days[7]!.balance! - 52311, "the account it is paid from is down by it");
  // some of it paid: what is left
  line(bank, "2026-12-30", -20000, "BIRCH MASTERCARD PAYMENT");
  assert.deepEqual(cards(TODAY), [["2027-01-09", 32311, true, "2027-01-14"]]);
  // (the twelfth of January, and nothing was seen on the ninth)
  assert.deepEqual(cards("2027-01-12").filter(([, , , by]) => by), [["2027-01-14", 32311, true, "2027-01-14"]]);
});

const statement = (more: Partial<ParsedStatement> = {}): ParsedStatement => ({
  parser: "pdf", account: { kind: "credit", currency: "CAD", last4: "0001" }, from: "2026-11-25", to: "2026-12-24", opening: 0, closing: -4200,
  lines: [{ posted: "2026-12-02", amount: -4200, description: "CAFE MAPLE #12" }], unread: 0, warnings: [], ...more,
});
test("a statement brought in keeps its day; one brought in before the app read it can be brought in again for that alone", async () => {
  const store = await openLedger(await testVault(), new MemoryCache());
  const first = save(store, preview(store, statement()), { account: { name: "Birch card", kind: "credit" } });
  assert.ok(first.ok);
  assert.deepEqual([imports(store)[0]!.due, duesOf(store, TODAY)], [undefined, []]);
  const again = preview(store, statement({ due: "2027-01-14", least: 1000 }), first.ok ? first.account : undefined);
  assert.deepEqual([again.counts.fresh, again.due], [0, imports(store)[0]!.id]);
  const saved = save(store, again, { account: again.account!.id });
  assert.deepEqual([saved.ok, saved.ok && saved.added, imports(store).length, txns(store).length, one(store)?.by, one(store)?.least], [true, 0, 1, 1, "2027-01-14", 1000]);
  // once noted there is nothing more to bring it in for
  assert.equal(preview(store, statement({ due: "2027-01-14", least: 1000 }), accounts(store)[0]!.id).due, undefined);
  // and the next statement comes with its own
  const next = preview(store, statement({ from: "2026-12-25", to: "2027-01-24", opening: -4200, closing: -5200, due: "2027-02-14", lines: [{ posted: "2027-01-03", amount: -1000, description: "CAFE MAPLE #12" }] }), accounts(store)[0]!.id);
  assert.ok(save(store, next, { account: next.account!.id }).ok);
  assert.deepEqual(duesOf(store, "2027-01-26").map((d) => [d.owed, d.by, d.least]), [[5200, "2027-02-14", undefined]]);
});

test("the days as a file for the phone's calendar: an event each, a reminder days before, nothing cut or left open", () => {
  const made = new Date("2026-12-31T20:15:30.123Z"), one = { day: "2027-01-14", title: "还信用卡：Birch, 卡; \\白桦\n二", words: `${"很长的一句话，".repeat(20)}$523.11`, id: "AbC-123" };
  const file = daysFile([one], { before: 3, made }), lines = file.split("\r\n");
  assert.ok(file.endsWith("END:VCALENDAR\r\n") && lines.every((line) => new TextEncoder().encode(line).length <= 75), "no line is over 75 bytes");
  const whole = file.replace(/\r\n /g, "").split("\r\n");
  for (const line of ["DTSTART;VALUE=DATE:20270114", "DTEND;VALUE=DATE:20270115", "DTSTAMP:20261231T201530Z", "UID:AbC-123@money.changle.ca", "TRIGGER:-PT63H", "SUMMARY:还信用卡：Birch\\, 卡\\; \\\\白桦\\n二", `DESCRIPTION:${"很长的一句话，".repeat(20)}$523.11`]) assert.ok(whole.includes(line), line);
  const two = daysFile([one, { ...one, day: "2027-12-31", id: "D" }], { before: 3, made }).split("\r\n");
  for (const [mark, n] of [["BEGIN:VCALENDAR", 1], ["BEGIN:VEVENT", 2], ["END:VEVENT", 2], ["BEGIN:VALARM", 2], ["END:VALARM", 2], ["DTEND;VALUE=DATE:20280101", 1], ["END:VCALENDAR", 1]] as const) assert.equal(two.filter((line) => line === mark).length, n, mark);
  assert.equal(addDays("2027-01-14", -3), "2027-01-11");
});
