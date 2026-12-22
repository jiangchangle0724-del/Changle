// C64. Invented months, accounts and lines only (SEC-12).
import assert from "node:assert/strict";
import test from "node:test";
import { fillDemo } from "../src/app/demo";
import { BOOK, bookOf, groupOf } from "../src/app/ledger";
import { overviewOf, type Share } from "../src/app/overview";
import { listed } from "../src/app/transactions";
import { CATEGORIES } from "../src/core/classify";
import { summarize } from "../src/core/analytics";
import { MemoryCache } from "../src/vault/memory";
import { Store } from "../src/vault/sync";
import { idOf, testVault } from "./vaulthelp";
import type { FlowBand } from "../web/app/ui/overview-charts";

// i18n marks the document's language at import. The drawing itself needs no browser.
Object.defineProperty(globalThis, "document", { configurable: true, value: { documentElement: {} } });
const { moneyFlow, flowLayout } = await import("../web/app/ui/overview-charts");
Reflect.deleteProperty(globalThis, "document");

const month = "2026-11", today = "2026-11-28";
const amounts = (bands: FlowBand[]) => bands.map((b) => b.amount);
const balanced = (sides: NonNullable<ReturnType<typeof moneyFlow>>) => {
  const sum = (bands: FlowBand[]) => amounts(bands).reduce((a, b) => a + b, 0);
  assert.equal(sum(sides.in), sum(sides.out));
  assert.ok([...sides.in, ...sides.out].every((b) => b.amount > 0));
};
function flow(income: Share[], spending: Share[]) {
  const entries = [...income, ...spending.map((s) => ({ ...s, amount: -s.amount }))].map((r) => ({ ...r, currency: "CAD", posted: today }));
  const totals = summarize(entries, (id) => CATEGORIES.find((c) => c.id === id)?.kind)?.CAD!;
  return moneyFlow({ income, spending, totals, currency: "CAD" }, month, CATEGORIES);
}
const pay = (amount: number) => ({ category: "pay", amount });
const rent = (amount: number) => ({ category: "housing", amount });

test("C64: one currency at a time, own moves left out, only the required balance band opens the month's lines", async () => {
  const store = await Store.open(await testVault(), new MemoryCache());
  fillDemo(store, today);
  const account = idOf(9001);
  assert.ok(store.add("account", BOOK, { id: account, currency: "USD", kind: "chequing", name: "Invented" }).ok);
  for (const [i, row] of [pay(100), rent(-145), pay(20)].entries()) {
    assert.ok(store.add("txn", groupOf(account), { ...row, id: idOf(9010 + i), account, posted: i === 2 ? "2026-10-01" : today, description: "INVENTED" }).ok);
  }
  const views = overviewOf(store, { month, today }).currencies;
  assert.deepEqual(views.map((v) => v.currency), ["CAD", "USD"]);
  const [cad, usd] = views.map((v) => moneyFlow(v, month, bookOf(store).categories)!);
  balanced(cad!);
  balanced(usd!);
  assert.ok(views[0]!.totals.movedOut > 0);
  assert.deepEqual(amounts(cad!.in), [490000, 235]);
  assert.equal(cad!.out.at(-1)!.type, "kept");
  assert.equal(cad!.out.at(-1)!.amount, 167642);
  assert.deepEqual(usd!.in.map((b) => [b.type, b.amount]), [["category", 100], ["savings", 45]]);
  assert.deepEqual(amounts(usd!.out), [145]);
  const open = (band: FlowBand) => band.picks.map((share) => listed(store, { share }).spent);
  assert.deepEqual(open(cad!.out.at(-1)!), [490000, 235]);
  assert.deepEqual(open(usd!.in.at(-1)!), [145]);
  assert.deepEqual(open(usd!.in[0]!), [100]);
  const other = cad!.out.find((b) => b.type === "other")!;
  assert.equal(other.amount, 26913);
  assert.deepEqual(open(other), [9198, 8600, 5600, 2240, 1275]);
  assert.deepEqual(open(cad!.out[1]!), [52800]); // includes just the grocery part of a split
});

test("C64: equal totals need no balance, one-sided or nonpositive months have no drawing", () => {
  const even = flow([pay(200)], [rent(200)])!;
  balanced(even);
  assert.deepEqual([...even.in, ...even.out].map((b) => b.type), ["category", "category"]);
  assert.equal(flow([pay(100)], []), null);
  assert.equal(flow([], [rent(100)]), null);
  assert.equal(flow([pay(100)], [rent(-1)]), null);
});

test("C64: refunds and returned income run the other way and keep the original LinePick", () => {
  const result = flow([pay(500), { category: "interest", amount: -40 }], [rent(390), { category: "health", amount: -10 }])!;
  balanced(result);
  assert.deepEqual(amounts(result.in), [500, 10]);
  assert.deepEqual(amounts(result.out), [390, 40, 80]);
  assert.deepEqual(result.in[1]!.picks, [{ category: "health", currency: "CAD", month }]);
  assert.deepEqual(result.out[1]!.picks, [{ category: "interest", kind: "income", currency: "CAD", month }]);
});

test("C64: keep the six largest on either side, collecting the rest including unsorted in Other", () => {
  const rows = (kind: string) => [1, 8, 7, 5, 2, 3, 6, 4].map((amount) => ({ category: amount === 1 ? null : kind + amount, amount }));
  const result = flow(rows("source"), rows("use"))!;
  balanced(result);
  for (const side of [result.in, result.out]) {
    assert.deepEqual(amounts(side), [8, 7, 6, 5, 4, 3, 3]);
    assert.equal(side[6]!.type, "other");
    assert.deepEqual(side[6]!.picks.map((p) => p.category), [side === result.in ? "source2" : "use2", null]);
  }
});

test("C64: fixed SVG geometry; every band, the tiny one too, has a label row of its own beside the picture", () => {
  const sides = flow([pay(100)], [rent(75), { category: "dining", amount: 5 }])!;
  const drawing = flowLayout(sides);
  assert.deepEqual(flowLayout(sides), drawing);
  // Ignore floating-point noise below a thousandth of an SVG unit, without rounding money or the drawing.
  const snapshot = (path: string) => path.replace(/\d+\.\d+/g, (v) => String(Number(Number(v).toFixed(3))));
  assert.deepEqual([...drawing.in, ...drawing.out].map(({ path, slot }) => [snapshot(path), slot]), [
    // (C74: the middle pool takes 84% of the height, from 8% to 92%)
    ["M0 4 H6 C48 4 52 22.4 100 22.4 V257.6 C52 257.6 48 276 6 276 H0 Z", 2],
    ["M0 0 H6 C48 0 52 22.4 100 22.4 V198.8 C52 198.8 48 204 6 204 H0 Z", 1],
    ["M0 208 H6 C48 208 52 198.8 100 198.8 V210.56 C52 210.56 48 221.6 6 221.6 H0 Z", 3],
    ["M0 225.6 H6 C48 225.6 52 210.56 100 210.56 V257.6 C52 257.6 48 280 6 280 H0 Z", 4],
  ]);
  assert.equal(drawing.rows, 5);
  for (let n = 1; n <= 12; n++) {
    const rows = Array.from({ length: n }, (_, i) => ({ category: `example${i}`, amount: 100 }));
    const placed = flowLayout(flow([pay(n * 100)], rows)!);
    const slots = placed.out.map((b) => b.slot);
    assert.equal(placed.rows, Math.max(5, placed.out.length), `${n} rows`);
    assert.ok(slots.every((slot, i) => slot >= 0 && slot < placed.rows && (i === 0 || slot > slots[i - 1]!)), `${n}: ${slots}`);
  }
});
