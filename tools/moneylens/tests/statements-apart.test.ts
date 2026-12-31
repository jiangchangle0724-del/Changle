// Statements that end on days of their own: on any day some account's last one is weeks old while another's is new. What
// is not in yet is not told as missing, stopped or less than usual, and every screen compares the same days. Every
// account, shop and amount here is invented (SEC-12).
import assert from "node:assert/strict";
import { test } from "node:test";
import { ask, type AskFigure } from "../src/app/ask";
import { usualKnown, usualOf } from "../src/app/average";
import { cardsAhead, monthPlan } from "../src/app/calendar";
import { homeOf } from "../src/app/home";
import { insightsOf } from "../src/app/insights";
import type { Standing } from "../src/app/month";
import { accounts, groupOf } from "../src/app/ledger";
import { openLedger } from "../src/app/relationships";
import { reviewDue } from "../src/app/reviewDue";
import { overviewOf } from "../src/app/overview";
import { addDays, addMonths, type Day } from "../src/core/dates";
import { newId } from "../src/core/ids";
import { MemoryCache } from "../src/vault/memory";
import type { Store } from "../src/vault/sync";
import { testVault } from "./vaulthelp";

type Of = "bank" | "a" | "b";
const NAMES = { bank: "Alder bank", a: "Alder card", b: "Birch card" } as const;
const FIRST = "2026-07-01";

/**
 * Pay on the 15th and the 28th, rent on the 1st and power that costs a dollar more each month, from the bank; groceries
 * and three monthly charges on one card; eating out and two more on the other. A statement a month for each, the last
 * one ending on the day given. `skip`: a line that never came; `came`: the day the last statements were imported.
 */
async function household(ends: Record<Of, Day>, { skip = [], came }: { skip?: string[]; came?: Day } = {}): Promise<Store> {
  const store = await openLedger(await testVault(), new MemoryCache()), ids = { bank: newId(), a: newId(), b: newId() };
  for (const key of ["bank", "a", "b"] as const) assert.ok(store.add("account", "profile", { id: ids[key], kind: key === "bank" ? "chequing" : "credit", name: NAMES[key], institution: "maple", currency: "CAD" }).ok);
  const lines: { of: Of; posted: Day; description: string; amount: number; category: string }[] = [];
  for (let m = 0; m < 8; m++) {
    const month = addMonths(FIRST, m).slice(0, 7);
    const put = (of: Of, day: number, description: string, cents: number, category: string) => lines.push({ of, posted: `${month}-${String(day).padStart(2, "0")}`, description, amount: -cents, category });
    put("bank", 1, "ALDER COURT RENT", 180000, "housing"); put("bank", 5, "RIVER POWER", 9000 + m * 100, "utilities");
    put("bank", 15, "BRIGHT FOUNDRY PAYROLL", -260000, "pay"); put("bank", 28, "BRIGHT FOUNDRY PAYROLL", -260000, "pay");
    put("a", 9, "STREAMBOX", 1899, "subscriptions"); put("a", 12, "PINWHEEL MOBILE", 5500, "utilities"); put("a", 20, "HUM GYM", 4500, "health");
    put("b", 8, "CLOUDSHELF", 399, "subscriptions"); put("b", 14, "TUNEBOX", 1199, "subscriptions");
    for (let d = 2; d <= 27; d += 2) put("a", d, `GREEN GROCER ${m}${d}`, 6200 + (d * 137) % 900, "groceries");
    for (let d = 1; d <= 27; d++) put("b", d, `NOODLE BAR ${m}${d}`, 2100 + (d * 91) % 700, "dining");
  }
  for (const of of ["bank", "a", "b"] as const) {
    let from: Day = FIRST, balance = of === "bank" ? 900000 : 0;
    for (const to of Array.from({ length: 8 }, (_, i) => addMonths(ends[of], i - 7))) {
      if (to < from) continue;
      const mine = lines.filter((l) => l.of === of && l.posted >= from && l.posted <= to && !skip.includes(`${l.posted} ${l.description}`)), id = newId(), opening = balance;
      for (const l of mine) {
        balance += l.amount;
        assert.ok(store.add("txn", groupOf(ids[of]), { id: newId(), account: ids[of], posted: l.posted, description: l.description, amount: l.amount, category: l.category, importId: id, parser: "pdf" }).ok);
      }
      assert.ok(store.add("import", "book", { id, account: ids[of], parser: "pdf", at: `${to === ends[of] && came ? came : to}T18:00:00.000Z`, from, to, lines: mine.length, duplicates: 0, reconciliation: "reconciled", opening, closing: balance }).ok);
      from = addDays(to, 1);
    }
  }
  return store;
}
const figure = (store: Store, q: string, today: Day): AskFigure => {
  const r = ask(q, store, today);
  assert.ok(r.status === "answer" && r.results.length === 1, `${q}: ${r.status}`);
  return (r as Extract<ReturnType<typeof ask>, { status: "answer" }>).results[0]!;
};
const kinds = (store: Store, today: Day): string[] => insightsOf(store, today).map((i) => i.kind);

const today = "2026-12-22";
/** The bank's to the 15th, one card's to the 3rd, the other's to the 18th. */
const APART = { bank: "2026-12-15", a: "2026-12-03", b: "2026-12-18" } as const, TOGETHER = { bank: today, a: today, b: today } as const;

test("the calendar takes each account as far as its own statements go", async () => {
  const [plan] = monthPlan(await household(APART), today, "2026-12");
  const on = (day: string) => plan!.days.find((d) => d.day === `2026-12-${day}`)!.items.map((i) => `${i.name}: ${i.landed ? "in" : i.missing ? "missing" : "expected"}`);
  // the pay of the 15th is in the bank's own statement, though a card's is older; the power's new price is that bill, come
  assert.deepEqual(["01", "05", "15"].map(on), [["ALDER COURT RENT: in"], ["RIVER POWER: in"], ["BRIGHT FOUNDRY PAYROLL: in"]]);
  assert.deepEqual(["08", "14"].map(on), [["CLOUDSHELF: in"], ["TUNEBOX: in"]]);
  // the older card's: its days have gone by, and its statement is not in yet
  assert.deepEqual(["09", "12", "20"].map(on), [["STREAMBOX: expected"], ["PINWHEEL MOBILE: expected"], ["HUM GYM: expected"]]);
  assert.deepEqual(on("28"), ["BRIGHT FOUNDRY PAYROLL: expected"]);
  // a line that a statement should have and does not have is missing
  const [gap] = monthPlan(await household({ ...APART, a: "2026-12-14" }, { skip: ["2026-12-12 PINWHEEL MOBILE"] }), today, "2026-12");
  assert.deepEqual(gap!.days.flatMap((d) => d.items).filter((i) => i.missing).map((i) => i.name), ["PINWHEEL MOBILE"]);
});

test("what the account will have starts from its own statement", async () => {
  const store = await household(APART), bank = accounts(store).find((a) => a.name === NAMES.bank)!.id;
  const [plan] = monthPlan(store, today, "2026-12"), held = homeOf(store, today, 6).accounts.find((a) => a.id === bank)!;
  assert.deepEqual([plan!.now, plan!.account?.known], [{ amount: held.balance, on: "2026-12-15" }, "2026-12-15"]);
  assert.equal(plan!.days.at(-1)!.balance, held.balance! + 260000, "the pay of the 28th is all that is still to come by the month's end");
});

test("a month is set against another over the days the statements cover, in Ask as on the home", async () => {
  for (const ends of [APART, TOGETHER, { bank: "2026-11-30", a: "2026-12-03", b: "2026-12-18" }]) {
    const store = await household(ends), standing = homeOf(store, today, 6).months[0]!.standing("2026-12") as Standing;
    const f = figure(store, "这个月比上个月多花了多少", today);
    assert.equal(f.value - (f.same ?? f.baseline!), standing.by, JSON.stringify(ends));
    assert.equal(f.partial === true, ends !== TOGETHER);
    assert.equal(f.sameOf, "then");
    // the other way round it is the same difference
    const turned = figure(store, "上个月比这个月多花了多少", today);
    assert.deepEqual([turned.baseline! - (turned.same ?? turned.value), turned.sameOf], [standing.by, "now"]);
    // and what is usual is taken over the same days too: every month here is the same, but for a dollar on the power
    const usual = figure(store, "这个月比平时多吗", today);
    assert.ok(Math.abs(usual.value - usual.baseline!) <= 200, `${usual.value} ${usual.baseline}`);
  }
});

test("what a month usually comes to is taken from months that are all in", async () => {
  // on January 5 one card's December stops at the 3rd: the three whole months are September to November, all alike
  const day = "2027-01-05", store = await household(APART), usual = new Map(usualOf(store, day).map((u) => [u.category, u.amount]));
  const november = overviewOf(store, { month: "2026-11", today: day }).currencies[0]!.spending;
  for (const { category, amount } of november) if (category !== "utilities") assert.equal(usual.get(category!), amount, String(category));
  assert.ok(usualKnown(store, day, "CAD"));
  const average = figure(store, "平均每个月花多少", day), kept = figure(store, "平均每个月存多少", day);
  assert.deepEqual([average.months, average.bars.at(-1)!.label], [5, "2026-11"]);
  assert.deepEqual([kept.months, kept.bars.at(-1)!.label], [5, "2026-11"]);
  assert.notEqual(figure(store, "哪个月花得最少", day).label, "2026-12", "a month with a card's statement missing did not have the least");
});

test("a subscription is still there while its card's next statement is not", async () => {
  // the card's last is to December 3: its charges were last seen in November, and are due again in January
  for (const day of [today, "2027-01-05"]) {
    const store = await household(APART), series = figure(store, "有哪些订阅", day).series!;
    assert.deepEqual(series.map((s) => [s.merchant, s.next]).sort(), [["CLOUDSHELF", "2027-01-08"], ["STREAMBOX", "2027-01-09"], ["TUNEBOX", "2027-01-14"]], day);
    const listed = overviewOf(store, { month: "2026-12", today: day }).currencies[0]!.recurring;
    assert.equal(listed.filter((r) => ["CLOUDSHELF", "STREAMBOX", "TUNEBOX", "PINWHEEL MOBILE", "HUM GYM", "RIVER POWER", "ALDER COURT RENT"].includes(r.merchant)).length, 7, day);
  }
});

test("the findings say nothing of what is not in yet, and all of it once it is", async () => {
  const apart = kinds(await household(APART), today);
  for (const kind of ["stopped", "fall", "forecast", "weekly"]) assert.ok(!apart.includes(kind), kind);
  const together = kinds(await household(TOGETHER), today);
  assert.ok(together.includes("forecast"));
  assert.ok(!together.includes("stopped") && !together.includes("fall"));
  // on a Monday, with every statement in, the week before is told
  assert.ok(kinds(await household({ bank: "2026-12-20", a: "2026-12-20", b: "2026-12-20" }), "2026-12-21").includes("weekly"));
  // a charge its statement should have, ten days on, has not come
  const stopped = insightsOf(await household(APART, { skip: ["2026-12-08 CLOUDSHELF"] }), today).filter((i) => i.kind === "stopped");
  assert.deepEqual(stopped.map((i) => i.merchant), ["CLOUDSHELF"]);
  // last month's statements are not all in: nothing is set against it
  const january = kinds(await household({ bank: "2027-01-10", a: "2026-12-03", b: "2027-01-18" }), "2027-01-20");
  for (const kind of ["rise", "fall", "kept", "forecast"]) assert.ok(!january.includes(kind), kind);
});

test("a bill is not said to be short of money when pay comes first, nor by a balance from weeks ago", async () => {
  // rent of 1,800 on the 1st, pay of 2,600 on the 28th
  for (const [ends, day, short] of [[{ ...TOGETHER, bank: "2026-12-24" }, "2026-12-26", false], [{ ...TOGETHER, bank: "2026-12-12" }, "2026-12-26", false]] as const) {
    const store = await household(ends), bank = accounts(store).find((a) => a.name === NAMES.bank)!.id;
    assert.ok(store.change(bank, { balance: { on: ends.bank, amount: 1000 } }).ok);
    assert.equal(kinds(store, day).includes("bill"), short, ends.bank);
  }
  const store = await household({ ...TOGETHER, bank: "2026-12-29", a: "2026-12-29", b: "2026-12-29" }), bank = accounts(store).find((a) => a.name === NAMES.bank)!.id;
  assert.ok(store.change(bank, { balance: { on: "2026-12-29", amount: 1000 } }).ok);
  assert.deepEqual(insightsOf(store, "2026-12-30").filter((i) => i.kind === "bill").map((i) => i.merchant), ["ALDER COURT RENT", "RIVER POWER"], "the pay is in already, and the rent is more than is left, the power after it too");
});

test("last month's review waits for the last of its statements, and is there for a week from then", async () => {
  const day = (d: number) => `2027-01-${String(d).padStart(2, "0")}`;
  const waiting = await household({ bank: "2026-12-31", a: "2026-12-03", b: "2026-12-18" });
  for (let d = 1; d <= 20; d++) assert.equal(reviewDue(waiting, day(d)), null, day(d));
  const store = await household({ bank: "2026-12-31", a: "2027-01-03", b: "2027-01-18" }, { came: "2027-01-19" });
  assert.deepEqual([19, 20, 25, 26].map((d) => reviewDue(store, day(d))), ["2026-12", "2026-12", "2026-12", null]);
  const early = await household({ bank: "2026-12-31", a: "2026-12-31", b: "2026-12-31" });
  assert.deepEqual([1, 7, 8].map((d) => reviewDue(early, day(d))), ["2026-12", "2026-12", null]);
});

test("a card that is paid what its statement said is expected to be paid what its last one says", async () => {
  /** A statement on the 3rd of each month, paid from the bank on the 25th: `paid` of it, or all. `day`: once the 25th has gone by, December's payment is in the bank's statement; the card's own is not in yet. */
  const cards = async (paid?: number, day = "2026-12-20") => {
    const store = await openLedger(await testVault(), new MemoryCache()), bank = newId(), card = newId();
    assert.ok(store.add("account", "profile", { id: bank, kind: "chequing", name: "Alder bank", currency: "CAD" }).ok && store.add("account", "profile", { id: card, kind: "credit", name: "Alder card", currency: "CAD" }).ok);
    let owed = 0;
    const line = (account: string, posted: Day, amount: number, description: string, more: object = {}) => { const id = newId(); assert.ok(store.add("txn", groupOf(account), { id, account, posted, amount, description, ...more }).ok); return id; };
    for (const [i, m] of ["2026-08", "2026-09", "2026-10", "2026-11", "2026-12"].entries()) {
      for (const d of [15, 28]) if (`${m}-${d}` <= day) line(bank, `${m}-${d}`, 260000, "BRIGHT FOUNDRY PAYROLL", { category: "pay" });
      owed += [40000, 55000, 47000, 61000, 52000][i]!;
      assert.ok(store.add("import", "book", { id: newId(), account: card, parser: "pdf", at: `${m}-04T00:00:00.000Z`, from: `${addMonths(`${m}-04`, -1)}`, to: `${m}-03`, lines: 1, duplicates: 0, reconciliation: "reconciled", closing: -owed }).ok);
      if (m === "2026-12") {
        if (day > "2026-12-25") line(bank, "2026-12-25", -52000, "CARD PAYMENT", { category: "card-payment" });
        continue;
      }
      const amount = paid ?? owed, out = line(bank, `${m}-25`, -amount, "CARD PAYMENT", { pairKind: "card-payment" }), into = line(card, `${m}-25`, amount, "PAYMENT THANK YOU", { pairKind: "card-payment", pair: out });
      assert.ok(store.change(out, { pair: into }).ok);
      owed -= amount;
    }
    if (day > "2026-12-25") assert.deepEqual(monthPlan(store, day, "2026-12")[0]!.days.flatMap((d) => d.items).filter((d) => d.kind === "card").map((d) => [d.name, d.day, d.landed]), [["Alder card", "2026-12-25", true]], "known by the bank's own words");
    return cardsAhead(store, day, day, "2027-01-31")[0]!.items.map((d) => [d.day, d.amount, d.stated === true]);
  };
  assert.deepEqual(await cards(), [["2026-12-25", 52000, true], ["2027-01-25", 47000, false]], "all of it each time: then all of the last one, and after that what is usual");
  assert.deepEqual(await cards(30000), [["2026-12-25", 30000, false], ["2027-01-25", 30000, false]], "part of it: what is usual");
  assert.deepEqual(await cards(undefined, "2026-12-29"), [["2027-01-25", 52000, false]], "it is paid: what is usual, until the next one is in");
});
