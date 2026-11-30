/**
 * The shares the meters draw (web/app/ui/shares.ts, for meters.tsx): a share as the ring shows it,
 * and how much of a goal is saved. Every figure here is invented.
 */
import assert from "node:assert/strict";
import test from "node:test";
import { goalShare, percent } from "../web/app/ui/shares";

test("a share is a whole percentage, and never 100% before it is all there", () => {
  assert.equal(percent(0, 300), "0%");
  assert.equal(percent(1, 300), "0%");
  assert.equal(percent(150, 300), "50%");
  assert.equal(percent(29_999, 30_000), "99%");
  assert.equal(percent(30_000, 30_000), "100%");
  assert.equal(percent(45_000, 30_000), "150%");
  // (nothing to measure against: nothing is shown as spent)
  assert.equal(percent(100, 0), "0%");
});

test("how much of a goal is saved: none before its account states a balance, and never past the whole", () => {
  assert.equal(goalShare({ state: "none", currency: "CAD", target: 200_000 }), 0);
  assert.equal(goalShare({ state: "open", currency: "CAD", target: 200_000, saved: 50_000, asOf: "2026-10-31", left: 150_000 }), 25);
  assert.equal(goalShare({ state: "reached", currency: "CAD", target: 200_000, saved: 260_000, asOf: "2026-10-31", left: 0 }), 100);
  assert.equal(goalShare({ state: "open", currency: "CAD", target: 200_000, saved: -5_000, asOf: "2026-10-31", left: 205_000 }), 0);
});
