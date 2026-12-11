// A month gone by, as its review tells it (src/app/review.ts). Every statement here is invented (SEC-12).
import assert from "node:assert/strict";
import { test } from "node:test";
import { setBudget } from "../src/app/budgets";
import { readFile } from "../src/app/importing";
import { preview, save } from "../src/app/ledger";
import { reviewDue, reviewOf, reviewable } from "../src/app/review";
import { MemoryCache } from "../src/vault/memory";
import { Store } from "../src/vault/sync";
import { bytesOf } from "./samples";
import { testVault } from "./vaulthelp";

const HINTS = { kind: "chequing" as const, currency: "CAD", today: "2026-12-02" };
const STATEMENT = [
  "Date,Description,Amount,Balance",
  "2026-10-03,TIM HORTONS #1234,-5.00,995.00",
  "2026-10-10,SAVE ON FOODS #88,-100.00,895.00",
  "2026-10-15,PAYROLL MAPLE CO,2000.00,2895.00",
  "2026-11-02,TIM HORTONS #1234,-4.00,2891.00",
  "2026-11-03,TIM HORTONS #77,-6.00,2885.00",
  "2026-11-10,SAVE ON FOODS #88,-150.00,2735.00",
  "2026-11-15,PAYROLL MAPLE CO,2000.00,4735.00",
  "2026-11-20,LANTERN NUTHATCH HOUSE #12,-30.00,4705.00",
].join("\n");

async function filled(): Promise<Store> {
  const store = await Store.open(await testVault(), new MemoryCache());
  const read = readFile(bytesOf(STATEMENT), HINTS);
  if (read.is !== "read") throw new Error("not read");
  assert.ok(save(store, preview(store, read.statements[0]!, ""), { account: { name: "Invented chequing", kind: "chequing" } }).ok);
  return store;
}

test("a month's review: what was spent and came in against the month before, where it went, its busiest day and its still days", async () => {
  const store = await filled();
  const [review, ...more] = reviewOf(store, "2026-11");
  assert.equal(more.length, 0);
  assert.ok(review);
  assert.equal(review.currency, "CAD");
  assert.deepEqual([review.spending, review.income, review.before], [19000, 200000, 10500]);
  // where it went: groceries, then what nothing filed, then dining
  assert.deepEqual(review.shares, [
    { category: "groceries", amount: 15000 },
    { category: null, amount: 3000 },
    { category: "dining", amount: 1000 },
  ]);
  // day by day, added up: thirty days, ending at the month's spending; and October's the same way
  assert.equal(review.pace.length, 30);
  assert.equal(review.pace.at(-1), 19000);
  assert.equal(review.previous.length, 31);
  assert.equal(review.previous.at(-1), 10500);
  assert.deepEqual(review.busiest, { day: "2026-11-10", amount: 15000 });
  // spent on four days (pay day spends nothing); the longest still run is the month's last ten days
  assert.equal(review.still, 26);
  assert.deepEqual(review.run, { from: "2026-11-21", days: 10 });
  // unlike the three months before (only October's 100.00, so a usual of a third of it): groceries rose; dining's few
  // dollars are too small a change to be said
  assert.deepEqual(review.changes, [{ kind: "rise", category: "groceries", currency: "CAD", now: 15000, usual: 3333 }]);
  assert.equal(review.recurring, null);
  assert.deepEqual(review.budgets, []);
});

test("a month's review counts the budgets as they are now against the month's spending; the month before has nothing to be set against", async () => {
  const store = await filled();
  assert.ok(setBudget(store, { category: "groceries", currency: "CAD", amount: 10000 }).ok);
  assert.ok(setBudget(store, { category: "dining", currency: "CAD", amount: 5000 }).ok);
  const [review] = reviewOf(store, "2026-11");
  assert.deepEqual(review!.budgets.map((p) => [p.category, p.spent, p.state]), [["groceries", 15000, "over"], ["dining", 1000, "within"]]);
  const [october] = reviewOf(store, "2026-10");
  assert.equal(october!.before, null);
  assert.deepEqual(october!.shares.map((s) => s.category), ["groceries", "dining"]);
  // a month with no lines has no review
  assert.deepEqual(reviewOf(store, "2026-09"), []);
});

test("which month is offered, and which can be reviewed: last month in this one's first week, if it had lines; those gone by, the latest first", async () => {
  const store = await filled();
  assert.equal(reviewDue(store, "2026-12-02"), "2026-11");
  assert.equal(reviewDue(store, "2026-12-07"), "2026-11");
  assert.equal(reviewDue(store, "2026-12-08"), null);
  assert.equal(reviewDue(store, "2026-11-03"), "2026-10");
  assert.equal(reviewDue(store, "2026-10-01"), null, "September had no lines");
  assert.deepEqual(reviewable(store, "2026-12-02"), ["2026-11", "2026-10"]);
  assert.deepEqual(reviewable(store, "2026-11-15"), ["2026-10"]);
});
