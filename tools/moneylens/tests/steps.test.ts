// Round steps for amounts (the budget and goal editors). Invented amounts only (SEC-12).
import assert from "node:assert/strict";
import { test } from "node:test";
import { budgetStep, goalStep, nudged, rounded } from "../src/app/steps";

test("a month's amounts go in steps of 5, 10 and 50, a goal's in wider ones, whatever the currency's smallest unit", () => {
  assert.deepEqual([500, 9999, 10000, 99999, 100000].map((n) => budgetStep(n, "CAD")), [500, 500, 1000, 1000, 5000]);
  assert.deepEqual([90, 100, 4200].map((n) => budgetStep(n, "JPY")), [5, 10, 50]);
  assert.deepEqual([90000, 100000, 500000, 5000000].map((n) => goalStep(n, "CAD")), [5000, 10000, 50000, 100000]);
  assert.deepEqual([133, 41237, 175000, 175001].map((n) => rounded(n, "CAD")), [500, 42000, 175000, 180000]);
  assert.equal(rounded(1287000, "CAD", goalStep), 1300000);
});

test("less and more go to the next round number, down the narrower step from a wider one's edge, and never to nothing", () => {
  const less = (v: string) => nudged(v, -1, "CAD", budgetStep), more = (v: string) => nudged(v, 1, "CAD", budgetStep);
  assert.deepEqual(["", "2.50", "412.37", "95.00", "990", "1000.00"].map(more), ["5.00", "5.00", "420.00", "100.00", "1000.00", "1050.00"]);
  assert.deepEqual(["1000.00", "412.37", "100.00", "10.00"].map(less), ["990.00", "410.00", "95.00", "5.00"]);
  assert.deepEqual(["5.00", "2.50", "", "abc"].map(less), ["5.00", "2.50", "", "abc"]);
  assert.equal(nudged("4200", 1, "JPY", budgetStep), "4250");
});
