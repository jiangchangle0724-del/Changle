// The categories shown first where one is chosen. Invented records only (SEC-12).
import assert from "node:assert/strict";
import { test } from "node:test";
import { usualCategories } from "../src/app/usual";
import { CATEGORIES } from "../src/core/classify";

const filed = (counts: Record<string, number>, amount = -100) => Object.entries(counts).flatMap(([category, n]) => Array.from({ length: n }, () => ({ amount, category })));

test("the ones used most come first, then that direction's own in their usual order", () => {
  assert.deepEqual(usualCategories(filed({ dining: 5, fees: 2, groceries: 9 }), CATEGORIES, -1, 6), ["groceries", "dining", "fees", "housing", "utilities", "transport"]);
  assert.deepEqual(usualCategories([], CATEGORIES, -1, 3), ["housing", "utilities", "groceries"]);
  assert.deepEqual(usualCategories([], CATEGORIES, 1, 7), ["pay", "benefits", "interest", "other-income", "transfer", "card-payment", "investing"], "money in has its own, then the moves");
});

test("each direction counts its own lines; as many times, the one that comes first in the list", () => {
  const lines = [...filed({ dining: 1, housing: 1 }), ...filed({ pay: 3, dining: 8 }, 100)];
  assert.deepEqual(usualCategories(lines, CATEGORIES, -5, 2), ["housing", "dining"]);
  assert.deepEqual(usualCategories(lines, CATEGORIES, 5, 3), ["dining", "pay", "benefits"], "refunds of meals come in too");
});

test("a line not filed, a hidden category and one that is gone are never offered", () => {
  const categories = CATEGORIES.map((c) => (c.id === "dining" ? { ...c, hidden: true } : c));
  const got = usualCategories([...filed({ dining: 9, gone: 9, shopping: 1 }), { amount: -1, category: null }], categories, -1, 3);
  assert.deepEqual(got, ["shopping", "housing", "utilities"]);
});

test("a pay taken back does not make pay the first thing money goes out for", () => {
  assert.deepEqual(usualCategories(filed({ pay: 4, dining: 1 }), CATEGORIES, -1, 3), ["dining", "housing", "utilities"]);
  const all = usualCategories(filed({ pay: 4 }), CATEGORIES, -1, CATEGORIES.length);
  assert.equal(all.length, CATEGORIES.filter((c) => !c.hidden).length, "it is still there, in its own place at the end");
  assert.ok(all.indexOf("pay") > all.indexOf("transfer"));
});
