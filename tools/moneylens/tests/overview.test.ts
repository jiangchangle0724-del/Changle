// C18: only invented accounts, merchants and transactions (SEC-12).
import assert from "node:assert/strict";
import { test } from "node:test";
import { BOOK, groupOf } from "../src/app/ledger";
import { overviewOf } from "../src/app/overview";
import { listed, matchesSearch } from "../src/app/transactions";
import type { Txn } from "../src/core/model";
import { MemoryCache } from "../src/vault/memory";
import type { Value } from "../src/vault/records";
import { Store } from "../src/vault/sync";
import { idOf, testVault } from "./vaulthelp";

/** The other side of a move, in an account not kept here: since C45 a pair counts only when both lines name each other. */
const OTHER = idOf(4242);
const otherSide = (store: Store, of: Txn, id: string): Txn => {
  assert.ok(store.add("txn", groupOf(OTHER), { id, account: OTHER, posted: of.posted, amount: -of.amount, description: "INVENTED OTHER SIDE", pair: of.id } as unknown as Value).ok);
  return of;
};


const A = idOf(1), B = idOf(2), TODAY = "2026-11-28";
async function vault() {
  const store = await Store.open(await testVault(), new MemoryCache());
  let serial = 100;
  const account = (id = A, currency = "CAD", closed = false) => assert.ok(store.add("account", BOOK, { id, currency, closed, kind: "chequing", name: "Invented account" }).ok);
  const line = (posted: string, amount: number, fields: Partial<Txn> = {}) => {
    const txn: Txn = { id: idOf(++serial), account: A, posted, amount, description: "INVENTED UNKNOWN SHOP", ...fields };
    assert.ok(store.add("txn", groupOf(txn.account), txn as unknown as Value).ok);
    return txn;
  };
  account();
  return { store, line, account };
}
const read = (store: Store, month?: string, today = TODAY) => overviewOf(store, { month, today });

test("no lines gives no month, asOf or currencies; an empty open account is still empty", async () => {
  const { store } = await vault();
  assert.deepEqual(read(store, "2026-10"), { months: [], month: null, asOf: null, currencies: [] });
});

test("only kept accounts supply months, currencies, totals, first flow month and recurring charges", async () => {
  const { store, account, line } = await vault();
  account(B, "USD", true);
  line("2020-01-01", -500, { account: B });
  for (const m of ["09", "10", "11", "12"]) line(`2026-${m}-01`, -1200, { account: B, description: "INVENTED CLOSED CLUB" });
  line("2026-12-01", -999, { account: idOf(99) }); // an account no longer present
  assert.deepEqual(read(store), { months: [], month: null, asOf: null, currencies: [] });
  line("2026-10-20", -123);
  assert.deepEqual(read(store).months, ["2026-10"]);
  const c = read(store).currencies[0]!;
  assert.equal(c.currency, "CAD"); assert.equal(c.totals.spending, 123);
  assert.deepEqual(c.flow.map((f) => f.month), ["2026-10"]); assert.deepEqual(c.recurring, []);
});

test("currencies stay apart, ordered by chosen-month line count then code, including currencies only in the window", async () => {
  const { store, line, account } = await vault();
  account(B, "USD"); account(idOf(3), "EUR"); account(idOf(4), "GBP"); account(idOf(5), "JPY");
  line("2026-10-02", -700);
  line("2026-10-03", 200);
  for (let i = 1; i <= 3; i++) line(`2026-10-0${i}`, -100, { account: B });
  line("2026-10-02", 990, { account: idOf(3) });
  line("2026-09-01", -555, { account: idOf(4) });
  line("2024-01-01", -999, { account: idOf(5) });
  const result = read(store, "2026-10");
  assert.deepEqual(result.currencies.map((c) => [c.currency, c.totals.income, c.totals.spending, c.totals.net]), [
    ["USD", 0, 300, -300], ["CAD", 200, 700, -500], ["EUR", 990, 0, 990], ["GBP", 0, 0, 0],
  ]);
  line("2026-10-09", -100, { account: idOf(3) });
  assert.deepEqual(read(store, "2026-10").currencies.map((c) => c.currency), ["USD", "CAD", "EUR", "GBP"]);
  line("2026-09-02", -100, { account: B });
  assert.deepEqual(read(store, "2026-09").currencies.map((c) => c.currency), ["GBP", "USD"]);
});

test("moves and transfer categories are excluded, refunds lower categories, split parts and unsorted shares count, zero shares disappear and negatives come last", async () => {
  const { store, line } = await vault();
  line("2026-10-01", -1000, { category: "shopping" });
  line("2026-10-02", 200, { category: "shopping" });
  line("2026-10-02", -100, { category: "health" });
  line("2026-10-03", 400, { category: "health" });
  line("2026-10-03", -100, { category: "gifts" });
  line("2026-10-03", 100, { category: "gifts" });
  line("2026-10-04", -600, { category: "fees", splits: [{ category: "dining", amount: -400 }, { category: null, amount: -200 }] });
  line("2026-10-04", 1200, { category: "fees", splits: [{ category: "pay", amount: 1000 }, { category: null, amount: 200 }] });
  line("2026-10-05", -50); line("2026-10-05", 30);
  line("2026-10-05", 70, { category: "interest" }); line("2026-10-05", -20, { category: "interest" });
  otherSide(store, line("2026-10-06", -9000, { pair: idOf(777), category: "shopping", splits: [{ category: "shopping", amount: -9000 }] }), idOf(777));
  otherSide(store, line("2026-10-06", 8000, { pair: idOf(778), category: "pay" }), idOf(778));
  line("2026-10-07", -7000, { category: "investing" });
  line("2026-10-07", 6000, { category: "transfer" });
  const c = read(store).currencies[0]!;
  assert.deepEqual([c.totals.income, c.totals.spending, c.totals.net, c.totals.movedOut, c.totals.movedIn, c.totals.count], [1280, 1150, 130, 16000, 14000, 16]);
  assert.deepEqual(c.spending, [{ category: "shopping", amount: 800 }, { category: "dining", amount: 400 }, { category: null, amount: 250 }, { category: "health", amount: -300 }]);
  assert.deepEqual(c.income, [{ category: "pay", amount: 1000 }, { category: null, amount: 230 }, { category: "interest", amount: 50 }]);
  assert.deepEqual(c.flow, [{ month: "2026-10", income: 1280, spending: 1150, net: 130 }]);
});

test("months are unique newest first; choose a present month, otherwise newest; asOf caps at today or the month's last calendar day", async () => {
  const { store, line } = await vault();
  line("2026-11-01", -1); line("2026-10-01", -2); line("2026-10-02", -3); line("2024-02-29", -4);
  assert.deepEqual(read(store).months, ["2026-11", "2026-10", "2024-02"]);
  assert.equal(read(store).month, "2026-11"); assert.equal(read(store).asOf, TODAY);
  assert.equal(read(store, "2026-10").asOf, "2026-10-31");
  assert.equal(read(store, "2024-02").asOf, "2024-02-29");
  assert.equal(read(store, "2026-11", "2026-10-20").asOf, "2026-10-20");
  for (const month of ["2026-09", "not-a-month", ""]) assert.deepEqual(read(store, month), read(store));
  line("2026-11-30", -10); // totals describe the chosen month, even when asOf is earlier
  assert.equal(read(store).currencies[0]!.totals.spending, 11);
});

test("the current book's rules and custom category kinds classify historical lines; reversed income and zero income shares keep their meaning", async () => {
  const { store, line } = await vault();
  const custom = idOf(60);
  assert.ok(store.add("category", BOOK, { id: custom, kind: "expense", zh: "虚构分类", en: "Invented category", hidden: true }).ok);
  const rule = { id: idOf(61), category: custom, text: "INVENTED COMET" };
  assert.ok(store.add("rule", BOOK, rule).ok);
  line("2026-10-01", -100, { description: "INVENTED COMET" });
  line("2026-10-02", 200, { category: "pay" });
  line("2026-10-03", -300, { category: "pay" });
  line("2026-10-04", 10, { category: "interest" });
  line("2026-10-05", -10, { category: "interest" });
  line("2026-10-06", 400);
  const c = read(store).currencies[0]!;
  assert.deepEqual(c.spending, [{ category: custom, amount: 100 }]);
  assert.deepEqual(c.income, [{ category: null, amount: 400 }, { category: "pay", amount: -100 }]);
  assert.deepEqual([c.totals.income, c.totals.spending, c.totals.net], [300, 100, 200]);
  assert.ok(store.change(rule.id, { category: "transfer" }).ok);
  const changed = read(store).currencies[0]!;
  assert.deepEqual(changed.spending, []); assert.equal(changed.totals.movedOut, 100);
});

test("flow starts at each currency's first month, fills gaps and stops at six months", async () => {
  const { store, line, account } = await vault(); account(B, "USD");
  line("2025-01-01", -10); line("2026-06-01", -20); line("2026-08-01", 90);
  line("2026-09-01", -12, { account: B }); line("2026-11-01", -30);
  const result = read(store);
  assert.deepEqual(result.currencies[0]!.flow, [
    { month: "2026-06", income: 0, spending: 20, net: -20 }, { month: "2026-07", income: 0, spending: 0, net: 0 },
    { month: "2026-08", income: 90, spending: 0, net: 90 }, { month: "2026-09", income: 0, spending: 0, net: 0 },
    { month: "2026-10", income: 0, spending: 0, net: 0 }, { month: "2026-11", income: 0, spending: 30, net: -30 },
  ]);
  assert.deepEqual(result.currencies[1]!.flow.map((f) => f.month), ["2026-09", "2026-10", "2026-11"]);
  // (nothing had come in by then: what came in is not known, and is not said to be none)
  assert.deepEqual(read(store, "2025-01").currencies[0]!.flow, [{ month: "2025-01", income: 0, spending: 10, net: -10, known: false }]);
});

test("recurring uses aliases or guessed merchants, whole splits, own currencies, active patterns and yearly ordering; weekly varying groceries and paired or transfer charges never count", async () => {
  const { store, line, account } = await vault(); account(B, "USD");
  assert.ok(store.add("alias", BOOK, { id: idOf(70), phrase: "INVENTED ORBIT", name: "Invented Orbit Club", category: "subscriptions" }).ok);
  for (const m of ["09", "10", "11"]) {
    line(`2026-${m}-01`, -1200, { description: "INVENTED ORBIT 12345", splits: [{ category: "shopping", amount: -500 }, { category: null, amount: -700 }] });
    line(`2026-${m}-01`, -2000, { description: "POS INVENTED ZEBRA #1234" });
    line(`2026-${m}-01`, -2000, { description: "INVENTED ALPHA" });
    line(`2026-${m}-01`, -700, { account: B, description: "INVENTED ORBIT" });
    otherSide(store, line(`2026-${m}-01`, -9900, { description: "INVENTED PAIRED", pair: idOf(2200 + Number(m)) }), idOf(2200 + Number(m)));
    line(`2026-${m}-01`, -8800, { description: "INVENTED MOVE", category: "investing" });
    line(`2026-${m}-01`, 5000, { description: "INVENTED POSITIVE" });
  }
  for (const [day, amount] of [[7, 1000], [14, 2200], [21, 3900], [28, 1600]]) line(`2026-11-${day}`, -amount!, { description: "INVENTED WEEKLY GROCER" });
  for (const m of ["01", "02", "03"]) line(`2026-${m}-01`, -5000, { description: "INVENTED ENDED" });
  const before = structuredClone(store.everything()), changes = store.changes;
  const c = read(store).currencies;
  assert.deepEqual(c[0]!.recurring.map((r) => [r.merchant, r.rhythm, r.typical, r.next, r.yearly]), [
    ["INVENTED ALPHA", "monthly", 2000, "2026-12-01", 24000], ["INVENTED ZEBRA", "monthly", 2000, "2026-12-01", 24000],
    ["Invented Orbit Club", "monthly", 1200, "2026-12-01", 14400],
  ]);
  assert.equal(c[0]!.recurringYearly, 62400);
  assert.deepEqual(c[1]!.recurring.map((r) => [r.currency, r.merchant, r.yearly]), [["USD", "Invented Orbit Club", 8400]]);
  assert.equal(c[1]!.recurringYearly, 8400);
  assert.deepEqual(store.everything(), before); assert.equal(store.changes, changes);
});

test("recurring excludes charges after asOf (including later in the chosen month), and a past month's asOf is its end", async () => {
  const { store, line } = await vault();
  for (const m of ["09", "10", "11", "12"]) line(`2026-${m}-29`, -1000, { description: "INVENTED LATE CLUB" });
  assert.deepEqual(read(store, "2026-11", "2026-11-28").currencies[0]!.recurring, []);
  assert.equal(read(store, "2026-11", "2026-11-30").currencies[0]!.recurring[0]!.count, 3);
  assert.equal(read(store, "2026-11", "2026-12-30").currencies[0]!.recurring[0]!.last, "2026-11-29");
});

test("classification is bounded on both sides including the first day fourteen months back; old-only rules cannot affect any answer", async (t) => {
  const { store, line } = await vault();
  const older = line("2024-08-31", -1000, { description: "INVENTED ANCIENT" }), old = line("2025-08-31", -1000, { description: "INVENTED ANCIENT" });
  line("2025-09-01", -1000, { description: "INVENTED YEARLY" });
  line("2026-09-01", -1000, { description: "INVENTED YEARLY" });
  line("2026-11-30", -50); line("2026-12-01", -9000);
  const before = read(store, "2026-11");
  assert.equal(before.currencies[0]!.recurring[0]!.rhythm, "yearly");
  assert.equal(before.currencies[0]!.totals.spending, 50);
  assert.ok(store.add("rule", BOOK, { id: idOf(80), text: "INVENTED ANCIENT", category: "shopping" }).ok);
  assert.deepEqual(read(store, "2026-11"), before);
  // ESM imports cannot be replaced with mock.method. Count description reads instead: txns validates the
  // record once; classifying it would read its words again. No out-of-window line may reach that step: the words of one
  // in the year before are read once more, only to see whether they have come again since (a yearly bill's have).
  const list = store.list.bind(store);
  const reads = new Map<string, number>();
  t.mock.method(store, "list", (kind: string) => list(kind).map((v) => kind !== "txn" ? v : new Proxy(v, { get(target, key) {
    if (key === "description") reads.set(v.id, (reads.get(v.id) ?? 0) + 1);
    return Reflect.get(target, key);
  } })));
  // (what was read out of the book is kept until it changes: a change that changes no answer has it read again)
  assert.ok(store.change(idOf(80), { category: "dining" }).ok);
  assert.deepEqual(read(store, "2026-11"), before);
  assert.equal(reads.get(older.id), 1);
  assert.equal(reads.get(old.id), 2);
  const future = list("txn").find((v) => v.posted === "2026-12-01")!;
  assert.equal(reads.get(future.id), 1);
  assert.ok([...reads.values()].some((n) => n > 1), "in-window lines did reach classification");
});

test("matchesSearch preserves listed's case, accents, punctuation, substrings, word order, memo and note matches", async () => {
  const { store, line } = await vault();
  const txn = line("2026-11-01", -100, { description: "Café Invented", memo: "North-Harbour", note: "With Zoë" });
  for (const [search, expected] of [["", true], ["#", true], ["CAFE", true], ["fé", true], ["zoe cafe", true], ["HARBOUR north", true], ["with café invented", true], ["not here", false], ["cafe missing", false]] as const) {
    assert.equal(matchesSearch(txn, search), expected, search);
    assert.equal(listed(store, { search }).total, Number(expected), search);
  }
  const plain = line("2026-11-02", -200);
  assert.equal(matchesSearch(plain, "invented"), true); assert.equal(matchesSearch(plain, "zoe"), false);
});

test("a paired line is never a charge that comes back, even when the person chose an expense category for it (review)", async () => {
  const { store, line } = await vault();
  // a monthly move to the person's own savings, which they put under "housing" by hand: the pair still makes it a move
  for (const m of ["08", "09", "10", "11"]) otherSide(store, line(`2026-${m}-05`, -50000, { description: "INVENTED TRANSFER TO SAVINGS", pair: idOf(900 + Number(m)), category: "housing" }), idOf(900 + Number(m)));
  const c = read(store, "2026-11").currencies[0]!;
  assert.deepEqual(c.recurring, []);
  assert.equal(c.recurringYearly, 0);
  assert.equal(c.totals.spending, 0);
  assert.equal(c.totals.movedOut, 50000);
});
