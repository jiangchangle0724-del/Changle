// Savings goals (card C28). Invented records only (SEC-12).
import assert from "node:assert/strict";
import { test } from "node:test";
import { fillDemo } from "../src/app/demo";
import { settingsJson } from "../src/app/export";
import { goalAccounts, goalsOf, monthsBetween, progressOf, type Goal } from "../src/app/goals";
import { cushionOf, removeGoal, setGoal } from "../src/app/goalset";
import { accounts, BOOK, groupOf } from "../src/app/ledger";
import { MemoryCache } from "../src/vault/memory";
import type { Value } from "../src/vault/records";
import { Store } from "../src/vault/sync";
import { idOf, testVault } from "./vaulthelp";

const S = idOf(1), C = idOf(2), K = idOf(3), X = idOf(4), J = idOf(5), MADE = "2026-11-01T00:00:00.000Z", TODAY = "2026-11-28";

async function fixture() {
  const store = await Store.open(await testVault(), new MemoryCache());
  let serial = 100;
  const account = (id: string, kind: string, currency = "CAD", closed = false) => assert.ok(store.add("account", BOOK, { id, kind, currency, closed, name: `Invented ${kind}` }).ok);
  /** A goal record as another device (or another version of the app) might have written it. */
  const record = (fields: Record<string, unknown>, id = idOf(++serial)): string => {
    assert.ok(store.add("goal", BOOK, { id, name: "Invented fund", target: 1500000, account: S, made: MADE, ...fields } as Value).ok);
    return id;
  };
  /** An import record for an account: its statement's end and, if any, its balance there. */
  const statement = (account: string, to: string | undefined, closing: number | undefined, at = `${to ?? "2026-01-01"}T12:00:00.000Z`, id = idOf(++serial)): string => {
    assert.ok(store.add("import", BOOK, { id, account, parser: "invented", at, lines: 1, duplicates: 0, reconciliation: "reconciled", ...(to ? { from: to, to } : {}), ...(closing !== undefined ? { closing } : {}) } as Value).ok);
    return id;
  };
  account(S, "savings"); account(C, "chequing"); account(K, "credit"); account(X, "savings", "CAD", true); account(J, "savings", "JPY");
  return { store, record, statement };
}
const goal = (fields: Partial<Goal> = {}): Goal => ({ id: idOf(900), name: "Invented fund", target: 1500000, account: S, made: MADE, currency: "CAD", ...fields });

test("a goal counts only with a name of 1 to 60 characters, a whole target above 0, an open account that is not a card, a day or none, and a time", async () => {
  const { store, record } = await fixture();
  const good = [
    record({}), record({ account: C }), record({ name: "  padded  " }), record({ name: "你".repeat(60) }), record({ name: "🙂".repeat(60) }),
    record({ by: "2027-06-30" }), record({ made: "2026-11-01T08:30:00Z" }), record({ account: J, target: 300000 }),
  ];
  for (const fields of [
    { name: "" }, { name: "   " }, { name: "x".repeat(61) }, { name: 7 }, { name: null },
    { target: 0 }, { target: -500 }, { target: 12.5 }, { target: 1e14 }, { target: "1500" },
    { account: K }, { account: X }, { account: idOf(77) }, { account: 3 },
    { by: "2027-02-30" }, { by: "2027-6-30" }, { by: null }, { by: 20270630 },
    { made: "yesterday" }, { made: "2026-11-01" }, { made: 5 }, { made: "+275760-09-13T00:00:00.000Z" },
  ]) record(fields);
  assert.ok(store.add("goal", BOOK, { id: idOf(800), name: "no time", target: 100, account: S } as Value).ok);
  const counted = goalsOf(store);
  assert.deepEqual(counted.map((g) => g.id).sort(), good.sort());
  assert.equal(store.list("goal").length, good.length + 23, "the ones that do not count stay in the store");
  assert.equal(counted.find((g) => g.id === good[2])!.name, "padded", "the name is read trimmed");
  assert.deepEqual([...new Set(counted.map((g) => `${g.account}:${g.currency}`))].sort(), [`${C}:CAD`, `${J}:JPY`, `${S}:CAD`].sort(), "a goal's currency is its account's");
});

test("a goal's name is tidied as it is read: spaces run together, control and direction marks out", async () => {
  const { store, record } = await fixture();
  record({ name: "  旅行\t\t基金\u2066 2027 \u0000" });
  assert.equal(goalsOf(store)[0]!.name, "旅行 基金 2027");
  record({ name: " \u200b\u2066 " });
  assert.equal(goalsOf(store).length, 1, "nothing left of a name: not a goal");
});

test("goals are in the order they were made; at the same time, by id", async () => {
  const { store, record } = await fixture();
  const [x, y] = [idOf(700), idOf(701)].sort();
  const third = record({ made: "2026-11-03T00:00:00.000Z" });
  const first = record({ made: "2026-10-01T00:00:00.000Z" });
  record({ made: MADE }, y!); record({ made: MADE }, x!);
  assert.deepEqual(goalsOf(store).map((g) => g.id), [first, x, y, third]);
});

test("setGoal adds one, then changes it by its id (keeping its place); removeGoal takes it away", async () => {
  const { store, record } = await fixture();
  const older = record({ made: "2026-10-01T00:00:00.000Z" });
  assert.deepEqual(setGoal(store, { name: " Invented trip ", target: 250000, account: S, by: "2027-06-30" }), { ok: true });
  const added = goalsOf(store).at(-1)!;
  assert.deepEqual([added.name, added.target, added.account, added.by, added.currency], ["Invented trip", 250000, S, "2027-06-30", "CAD"]);
  assert.ok(Math.abs(Date.parse(added.made) - Date.now()) < 60_000, "made now");
  assert.deepEqual(setGoal(store, { id: older, name: "Invented fund", target: 1600000, account: C, by: "2028-01-31" }), { ok: true });
  assert.deepEqual(goalsOf(store).map((g) => [g.id, g.target, g.account, g.by]), [[older, 1600000, C, "2028-01-31"], [added.id, 250000, S, "2027-06-30"]]);
  // its day taken away
  assert.deepEqual(setGoal(store, { id: older, name: "Invented fund", target: 1600000, account: C, by: null }), { ok: true });
  assert.equal(goalsOf(store)[0]!.by, undefined);
  assert.equal(Object.hasOwn(store.get(older)!, "by"), false);
  assert.equal(store.list("goal").length, 2);
  assert.deepEqual(removeGoal(store, older), { ok: true });
  assert.deepEqual(goalsOf(store).map((g) => g.id), [added.id]);
  assert.deepEqual(removeGoal(store, older), { ok: false, why: "unknown" });
  assert.deepEqual(removeGoal(store, "not an id"), { ok: false, why: "invalid" });
  assert.deepEqual(setGoal(store, { id: older, name: "gone", target: 100, account: S }), { ok: false, why: "unknown" });
  // a record that did not count (its time was no time) counts once changed
  const bad = record({ made: "yesterday" });
  assert.ok(setGoal(store, { id: bad, name: "Invented mended", target: 100, account: S }).ok);
  assert.ok(goalsOf(store).some((g) => g.id === bad));
});

test("a goal added after one from a device whose clock is ahead comes just after it, and last", async () => {
  const { store, record } = await fixture();
  const ahead = record({ made: "2030-01-01T00:00:00.000Z" });
  record({ made: "yesterday" }); // (a time that is not one does not stop the newest being found)
  assert.ok(setGoal(store, { name: "Invented later", target: 100, account: S }).ok);
  assert.deepEqual(goalsOf(store).map((g) => [g.id === ahead ? "ahead" : g.name, g.made]), [["ahead", "2030-01-01T00:00:00.000Z"], ["Invented later", "2030-01-01T00:00:00.001Z"]]);
  record({ made: "9999-12-31T23:59:59.999Z" });
  assert.ok(setGoal(store, { name: "Invented last", target: 100, account: S }).ok);
  assert.equal(goalsOf(store).find((g) => g.name === "Invented last")!.made, "9999-12-31T23:59:59.999Z");
});

test("setGoal with wrong input writes nothing", async () => {
  const { store, record } = await fixture();
  const held = record({});
  const before = store.status().records;
  const ok = { name: "Invented fund", target: 100, account: S };
  for (const g of [
    { ...ok, name: "" }, { ...ok, name: "   " }, { ...ok, name: "x".repeat(61) }, { ...ok, name: 5 as unknown as string },
    { ...ok, target: 0 }, { ...ok, target: -1 }, { ...ok, target: 0.5 }, { ...ok, target: 1e14 }, { ...ok, target: Number.NaN },
    { ...ok, account: K }, { ...ok, account: X }, { ...ok, account: idOf(77) },
    { ...ok, by: "2027-02-30" }, { ...ok, by: "tomorrow" },
    { ...ok, id: "not an id" }, { ...ok, id: held, target: 0 },
    null as unknown as typeof ok,
  ]) assert.deepEqual(setGoal(store, g), { ok: false, why: "invalid" }, JSON.stringify(g));
  assert.equal(store.status().records, before);
  assert.equal(goalsOf(store)[0]!.target, 1500000);
});

test("only open accounts that are not cards can hold a goal", async () => {
  const { store } = await fixture();
  assert.deepEqual(goalAccounts(store).map((a) => a.id).sort(), [S, C, J].sort());
});

test("saved is the balance at the end of the latest statement that states one; none without", async () => {
  const { store, statement } = await fixture();
  assert.deepEqual(progressOf(goal(), store, TODAY), { currency: "CAD", target: 1500000, state: "none" });
  statement(S, "2026-11-25", undefined); // the latest, with no balance
  statement(C, "2026-11-26", 9_999_900); // another account's
  assert.equal(progressOf(goal(), store, TODAY).state, "none");
  statement(S, "2026-09-30", 1000000);
  statement(S, "2026-10-31", 1100000, "2026-11-01T00:00:00.000Z");
  statement(S, "2026-08-31", 1300000, "2026-11-20T00:00:00.000Z"); // saved last, but an older statement
  assert.deepEqual(progressOf(goal(), store, TODAY), { currency: "CAD", target: 1500000, state: "open", saved: 1100000, asOf: "2026-10-31", left: 400000 });
  // two statements ending the same day: the one saved last
  statement(S, "2026-10-31", 1200000, "2026-11-02T00:00:00.000Z");
  assert.equal((progressOf(goal(), store, TODAY) as { saved: number }).saved, 1200000);
  // reached: nothing left; the target exactly is reached too
  assert.deepEqual(progressOf(goal({ target: 1200000 }), store, TODAY), { currency: "CAD", target: 1200000, state: "reached", saved: 1200000, asOf: "2026-10-31", left: 0 });
  assert.equal(progressOf(goal({ target: 900000, by: "2026-01-01" }), store, TODAY).state, "reached", "reached comes before passed");
  assert.equal(progressOf(goal({ target: 1200001 }), store, TODAY).state, "open");
});

test("months from the statement's end to the day, a part month as one; per month rounded up", async () => {
  assert.equal(monthsBetween("2026-11-20", "2026-12-20"), 1);
  assert.equal(monthsBetween("2026-11-20", "2026-12-21"), 2, "a part month counts as one");
  assert.equal(monthsBetween("2026-11-20", "2026-11-21"), 1);
  assert.equal(monthsBetween("2026-11-20", "2027-06-30"), 8);
  // from the last day of a month, a month later is the last day of the next
  assert.equal(monthsBetween("2026-11-30", "2027-06-30"), 7);
  assert.equal(monthsBetween("2026-02-28", "2026-03-31"), 1);
  assert.equal(monthsBetween("2026-01-31", "2026-02-28"), 1);
  assert.equal(monthsBetween("2028-01-31", "2028-02-29"), 1);
  assert.equal(monthsBetween("2028-02-29", "2028-03-31"), 1);
  assert.equal(monthsBetween("2028-02-28", "2028-03-28"), 1);
  assert.equal(monthsBetween("2028-02-28", "2028-03-29"), 2);
  assert.equal(monthsBetween("2026-01-15", "2026-02-28"), 2);
  assert.equal(monthsBetween("2026-10-31", "2028-10-31"), 24);
  const { store, statement } = await fixture();
  statement(S, "2026-11-20", 1200000);
  assert.deepEqual(progressOf(goal({ by: "2027-06-30" }), store, TODAY), { currency: "CAD", target: 1500000, state: "plan", saved: 1200000, asOf: "2026-11-20", left: 300000, by: "2027-06-30", months: 8, perMonth: 37500 });
  const p = progressOf(goal({ by: "2027-06-20" }), store, TODAY) as { months: number; perMonth: number };
  assert.deepEqual([p.months, p.perMonth], [7, 42858], "300000 / 7, rounded up to a whole cent");
});

test("a day on or before the statement's end, or gone by today, is passed; the day after is not", async () => {
  const { store, statement } = await fixture();
  statement(S, "2026-11-20", 1200000);
  const at = (by: string, today = TODAY) => progressOf(goal({ by }), store, today);
  assert.deepEqual(at("2026-11-20"), { currency: "CAD", target: 1500000, state: "past", saved: 1200000, asOf: "2026-11-20", left: 300000, by: "2026-11-20" });
  assert.equal(at("2026-11-19").state, "past");
  assert.equal(at("2026-11-21", "2026-11-21").state, "plan");
  assert.equal(at("2026-11-27").state, "past", "after the statement but before today");
  assert.equal(at("2026-11-28").state, "plan", "today itself is still to come");
  assert.equal(at("2026-11-18", "2026-11-15").state, "past", "on or before the statement's end, even with today before it");
});

test("currencies: a goal is in its account's, with its account's places", async () => {
  const { store, statement } = await fixture();
  statement(J, "2026-11-20", 120000);
  assert.ok(setGoal(store, { name: "Invented yen", target: 300000, account: J, by: "2027-02-20" }).ok);
  const g = goalsOf(store)[0]!;
  assert.equal(g.currency, "JPY");
  assert.deepEqual(progressOf(g, store, TODAY), { currency: "JPY", target: 300000, state: "plan", saved: 120000, asOf: "2026-11-20", left: 180000, by: "2027-02-20", months: 3, perMonth: 60000 });
  // an account's currency is read each time: another account's balance never counts
  statement(S, "2026-11-25", 9_000_000);
  assert.equal((progressOf(g, store, TODAY) as { saved: number }).saved, 120000);
});

test("the settings file holds the goals that count, in the order made, their targets as decimals", async () => {
  const { store, record } = await fixture();
  record({ name: "Invented later", target: 45050, account: C, made: "2026-11-02T00:00:00.000Z" });
  record({ name: "Invented first", target: 1500000, by: "2027-06-30", made: "2026-10-01T00:00:00.000Z" });
  record({ name: "Invented yen", target: 300000, account: J, made: "2026-11-03T00:00:00.000Z" });
  record({ name: "Invented card", account: K });
  const { goals } = JSON.parse(settingsJson(store, TODAY));
  assert.deepEqual(goals, [
    { name: "Invented first", currency: "CAD", target: "15000.00", account: S, by: "2027-06-30" },
    { name: "Invented later", currency: "CAD", target: "450.50", account: C, by: null },
    { name: "Invented yen", currency: "JPY", target: "300000", account: J, by: null },
  ]);
});

test("the demo has one goal on its savings account: above its balance, by a day next year", async () => {
  const store = await Store.open(await testVault(), new MemoryCache());
  fillDemo(store, TODAY);
  const goals = goalsOf(store);
  assert.equal(goals.length, 1);
  const [g] = goals;
  assert.equal(accounts(store).find((a) => a.id === g!.account)!.kind, "savings");
  assert.equal(g!.name, "应急备用金 · Emergency fund");
  assert.equal(g!.by, "2027-06-30");
  const p = progressOf(g!, store, TODAY);
  assert.equal(p.state, "plan");
  assert.ok(p.state === "plan" && p.saved < g!.target && p.left > 0);
});

test("money for emergencies: three months of what is usually spent, in round figures, once three months are known", async () => {
  const store = await Store.open(await testVault(), new MemoryCache());
  const account = idOf(70);
  assert.ok(store.add("account", BOOK, { id: account, currency: "CAD", kind: "chequing", name: "Invented account" }).ok);
  const spend = (n: number, posted: string, amount: number): void => {
    assert.ok(store.add("txn", groupOf(account), { id: idOf(700 + n), account, posted, amount, description: "Invented shop", category: "groceries" }).ok);
  };
  spend(1, "2026-08-05", -200000); spend(2, "2026-10-05", -250000);
  assert.equal(cushionOf(store, "2026-11-15", "CAD"), null);
  spend(3, "2026-09-05", -210000);
  assert.deepEqual(cushionOf(store, "2026-11-15", "CAD"), { month: 220000, amount: 700000 }); // $6,600, by the $500
  assert.equal(cushionOf(store, "2026-11-15", "USD"), null);
});
