import { balances, itemPortions, MAX_AMOUNT, portions, portionsOf, settle } from "../src/split/core";
import type { Expense, Ledger } from "../src/split/core/types";
import { randomLedger, rng } from "./split/ledgers";
import { fewest, itemizedParts, parts, standing } from "./split/second";

function check(condition: boolean, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

function same(a: Record<string, number>, b: Record<string, number>): boolean {
  return Object.keys(a).length === Object.keys(b).length
    && Object.keys(a).every((id) => Object.hasOwn(b, id) && a[id] === b[id]);
}

function compare(a: Record<string, number>, b: Record<string, number>, context: unknown) {
  check(same(a, b), JSON.stringify({ context, second: a, core: b }, null, 2));
}

// Hand-worked examples from C1 pin the independent implementation to the written rules.
const example: Ledger = {
  id: "hand", name: "", currency: "CAD",
  members: ["a", "b", "c"].map((id) => ({ id, name: id })), entries: [],
};
const expense: Expense = {
  kind: "expense", id: "e", at: 1, payer: "a", amount: 10000, note: "", rot: 0,
  split: { how: "equal", among: ["c", "b", "a"] },
};
compare(parts(expense, example), { a: 3334, b: 3333, c: 3333 }, "equal, reversed among, rot 0");
compare(parts({ ...expense, rot: 1 }, example), { a: 3333, b: 3334, c: 3333 }, "equal, rot 1");
compare(parts({ ...expense, amount: 10001, rot: 2 }, example), { a: 3334, b: 3333, c: 3334 }, "equal, wrap");
const shares: Expense = { ...expense, amount: 100, split: { how: "shares", shares: { c: 0, b: 2, a: 1 } } };
compare(parts(shares, example), { a: 34, b: 66 }, "shares, rot 0");
compare(parts({ ...shares, rot: 1 }, example), { a: 33, b: 67 }, "shares, rot 1");
compare(parts({ ...expense, amount: 1 }, example), { a: 1, b: 0, c: 0 }, "participants with zero portions remain");
compare(parts({ ...expense, split: { how: "exact", amounts: { c: 0, b: 10000 } } }, example), { b: 10000 }, "exact zero takes no part");
check(fewest([10850, 4250, 400, -7750, -7750]) === 4, "hand example: five people need four transfers");
check(fewest([100, -100, 250, -250, 30, -30]) === 3, "hand example: three independent pairs");
check(fewest([0, 0]) === 0, "zero standings need no transfers");
console.log("ok hand rules: 10 examples");

const started = performance.now();
const counts = [0, 0, 0, 0];
const times = [0, 0, 0, 0];
for (let seed = 1; seed <= 10_000; seed++) {
  const ledger = randomLedger(seed);
  let at = performance.now();
  for (const entry of ledger.entries) {
    if (entry.kind !== "expense" || entry.gone !== undefined) continue;
    compare(parts(entry, ledger), portionsOf(entry, ledger), { seed, entry, roster: ledger.members });
    counts[0] += 1;
  }
  times[0] += performance.now() - at;

  at = performance.now();
  const independent = standing(ledger);
  compare(independent, balances(ledger), { seed, ledger });
  const nets = ledger.members.map(({ id }) => independent[id]);
  check(nets.reduce((sum, net) => sum + net, 0) === 0, `seed ${seed}: standings must sum to zero`);
  counts[1] += 1;
  times[1] += performance.now() - at;

  at = performance.now();
  const moves = settle([...nets]);
  if (nets.filter((net) => net !== 0).length <= 12) {
    const minimum = fewest(nets);
    check(minimum === moves.length, JSON.stringify({ seed, ledger, nets, second: minimum, core: moves }, null, 2));
    counts[2] += 1;
  }
  times[2] += performance.now() - at;

  at = performance.now();
  const left = [...nets];
  for (const move of moves) {
    check(Number.isSafeInteger(move.amount) && move.amount > 0
      && Number.isInteger(move.from) && Number.isInteger(move.to)
      && move.from >= 0 && move.from < nets.length && move.to >= 0 && move.to < nets.length
      && move.from !== move.to, JSON.stringify({ seed, move, nets }));
    left[move.from] += move.amount;
    left[move.to] -= move.amount;
  }
  check(left.every((net) => net === 0), JSON.stringify({ seed, nets, moves, left }));
  counts[3] += 1;
  times[3] += performance.now() - at;
}
const labels = ["expense portions", "ledger standings", "fewest transfers (at most 12 nonzero)", "plans settle every member"];
labels.forEach((label, i) => console.log(`ok ${label}: ${counts[i]} compared (${times[i].toFixed(1)} ms)`));
console.log(`ok seeds 1..10000 (${(performance.now() - started).toFixed(1)} ms total)`);

// The generator uses positive removal timestamps. Also check the card's "any number",
// including zero. Start with seed 4's removed e6, then shrink to two people and one unit.
// By hand: a removed entry counts for nothing, so both standings must be zero.
const source = randomLedger(4);
const removed = source.entries.find((entry) => entry.id === "e6");
check(removed?.kind === "expense" && removed.gone !== undefined, "seed 4 must contain removed expense e6");
const minimal: Ledger = {
  ...source,
  members: source.members.filter(({ id }) => id === "m8" || id === "m14"),
  entries: [{ ...removed, amount: 1, split: { how: "exact", amounts: { m8: 1 } }, gone: 0 }],
};
const removedTransfer: Ledger = {
  ...minimal,
  entries: [{ kind: "transfer", id: "t", at: 1, from: "m8", to: "m14", amount: 1, gone: 0 }],
};
let disagreements = 0;
for (const ledger of [minimal, removedTransfer]) {
  const independent = standing(ledger);
  check(same(independent, { m8: 0, m14: 0 }), "removed entries must contribute zero by C1");
  const core = balances(ledger);
  if (!same(independent, core)) {
    disagreements += 1;
    console.error("FAIL gone: 0 counts for nothing under C1", JSON.stringify({
      sourceSeed: 4, sourceEntry: "e6", mutation: "removal timestamp changed to zero; reduced to one unit and two people",
      ledger, second: independent, core,
    }, null, 2));
  }
}
check(disagreements === 0, `${disagreements} core disagreements on hand-checked gone: 0 examples`);
console.log("ok gone: 0: 2 hand-checked ledgers");

// 一起认领: itemized expenses, made up apart from randomLedger (whose ledgers are pinned in
// tests/split.test.ts), compared with the core's parts. Some lines claimed by one, some shared by
// portions, some by nobody; split equally or by shares; any amount around what the lines add up to.
{
  let compared = 0;
  for (let seed = 1; seed <= 5000; seed++) {
    const r = rng(seed * 7919);
    const int = (lo: number, hi: number) => lo + Math.floor(r() * (hi - lo + 1));
    const ids = Array.from({ length: int(2, 9) }, (_, i) => `p${i}`);
    const ledger: Ledger = { id: "i", name: "", currency: "CAD", members: ids.map((id) => ({ id, name: id })), entries: [] };
    const items = Array.from({ length: int(1, 14) }, (_, i) => {
      const claimers = ids.filter(() => r() < (r() < 0.3 ? 0 : 0.35));
      const by = Object.fromEntries(claimers.map((id) => [id, int(1, r() < 0.8 ? 1 : 12)]));
      return { id: `i${i}`, name: `line ${i}`, amount: int(1, r() < 0.9 ? 9000 : 2_000_000), ...(claimers.length ? { by } : {}) };
    });
    const lines = items.reduce((sum, it) => sum + it.amount, 0);
    const among = ids.filter(() => r() < 0.7);
    const split = r() < 0.75 ? { how: "equal" as const, among: among.length ? among : [ids[0]] } : { how: "shares" as const, shares: Object.fromEntries(ids.map((id) => [id, int(0, 5)]).filter(([, n]) => n)) };
    if (split.how === "shares" && !Object.keys(split.shares).length) split.shares[ids[0]] = 1;
    const amount = Math.max(1, Math.round(lines * (0.7 + r() * 0.6)) + int(-3, 3));
    const expense: Expense = { kind: "expense", id: `e${seed}`, at: 1, payer: ids[0], amount, note: "", split, rot: int(0, 40), items };
    ledger.entries.push(expense);
    const core = portionsOf(expense, ledger);
    compare(itemizedParts(expense, ledger), core, { seed, expense });
    check(Object.values(core).reduce((a, n) => a + n, 0) === amount, `seed ${seed}: the parts come to the amount`);
    compared += 1;
  }
  // by hand: $69 of hot pot, $60 of lines; 小王 the beef ($30) and two of three dumplings; 阿美 the beer; Steve one dumpling
  const hand: Ledger = { id: "h", name: "", currency: "CAD", members: ["s", "w", "m"].map((id) => ({ id, name: id })), entries: [] };
  const hotpot: Expense = {
    kind: "expense", id: "h", at: 1, payer: "s", amount: 6900, note: "", rot: 0, split: { how: "equal", among: ["s", "w", "m"] },
    items: [{ id: "a", name: "beef", amount: 3000, by: { w: 1 } }, { id: "b", name: "beer", amount: 1200, by: { m: 1 } }, { id: "c", name: "dumplings", amount: 1800, by: { s: 1, w: 2 } }],
  };
  compare(itemizedParts(hotpot, hand), { s: 690, w: 4830, m: 1380 }, "hand: everything claimed, tax and tip in proportion");
  compare(itemizedParts({ ...hotpot, items: hotpot.items!.map(({ by: _by, ...it }) => it) }, hand), { s: 2300, w: 2300, m: 2300 }, "hand: nothing claimed, three ways");
  // by hand: $78.60 with nothing claimed is exactly $26.20 each, not $26.21, $26.20 and $26.19
  const cafe: Expense = { ...hotpot, amount: 7860, items: [{ id: "a", name: "poutine", amount: 2400 }, { id: "b", name: "burger", amount: 1850 }, { id: "c", name: "beer", amount: 2700 }] };
  compare(itemizedParts(cafe, hand), { s: 2620, w: 2620, m: 2620 }, "hand: nothing claimed is the split to the cent");
  // by hand: $10 for three, Steve claimed a $1 line, $2 of lines nobody's: 1·3 + 2·1 = 5, 0 + 2 = 2, 2: $10 by 5:2:2
  const odd: Expense = { ...hotpot, amount: 1000, items: [{ id: "a", name: "tea", amount: 100, by: { s: 1 } }, { id: "b", name: "rice", amount: 200 }] };
  compare(itemizedParts(odd, hand), { s: 556, w: 222, m: 222 }, "hand: the open lines as thirds, not rounded first");
  // nothing claimed, whatever the split and the turn: exactly as the split says, the odd cents the same way round
  let even = 0;
  for (let seed = 1; seed <= 3000; seed++) {
    const r = rng(seed * 104729);
    const int = (lo: number, hi: number) => lo + Math.floor(r() * (hi - lo + 1));
    const ids = Array.from({ length: int(1, 12) }, (_, i) => `p${i}`);
    const among = ids.filter(() => r() < 0.6);
    const split = r() < 0.6 ? { how: "equal" as const, among: among.length ? among : [ids[0]] } : { how: "shares" as const, shares: Object.fromEntries(ids.map((id) => [id, int(0, 999)]).filter(([, n]) => n)) };
    if (split.how === "shares" && !Object.keys(split.shares).length) split.shares[ids[0]] = 7;
    const amount = int(1, r() < 0.9 ? 100_000 : MAX_AMOUNT);
    const items = Array.from({ length: int(1, 80) }, (_, i) => ({ id: `i${i}`, name: "x", amount: int(1, r() < 0.9 ? 9000 : MAX_AMOUNT) }));
    const rot = int(0, 1000);
    const core = itemPortions(amount, items, split, rot, ids);
    const plain = portions(amount, split, rot, ids);
    if (same(core, plain)) even += 1;
    else console.error("FAIL nothing claimed isn't the split", JSON.stringify({ seed, amount, split, rot, core, plain }));
  }
  check(even === 3000, `${3000 - even} of 3000: nothing claimed differs from the split`);
  // the largest there can be: $99,999,999.99 paid, 80 lines of as much, claims by 30: still exact
  let huge = 0;
  for (let seed = 1; seed <= 300; seed++) {
    const r = rng(seed * 15485863);
    const int = (lo: number, hi: number) => lo + Math.floor(r() * (hi - lo + 1));
    const ids = Array.from({ length: 30 }, (_, i) => `p${i}`);
    const ledger: Ledger = { id: "g", name: "", currency: "CAD", members: ids.map((id) => ({ id, name: id })), entries: [] };
    const items = Array.from({ length: 80 }, (_, i) => {
      const claimers = ids.filter(() => r() < 0.1);
      return { id: `i${i}`, name: "x", amount: MAX_AMOUNT - int(0, 50), ...(claimers.length ? { by: Object.fromEntries(claimers.map((id) => [id, int(1, 99)])) } : {}) };
    });
    const expense: Expense = { kind: "expense", id: "g", at: 1, payer: ids[0], amount: MAX_AMOUNT - int(0, 999), note: "", rot: int(0, 99), split: r() < 0.5 ? { how: "equal", among: ids } : { how: "shares", shares: Object.fromEntries(ids.map((id) => [id, int(1, 999)])) }, items };
    ledger.entries.push(expense);
    const core = portionsOf(expense, ledger);
    compare(itemizedParts(expense, ledger), core, { seed, huge: true });
    if (Object.values(core).reduce((a, n) => a + n, 0) === expense.amount) huge += 1;
  }
  check(huge === 300, `${300 - huge} of 300 of the largest: the parts don't come to the amount`);
  console.log(`ok itemized expenses: ${compared} compared with the core, 4 by hand, 3000 with nothing claimed the same as the split, 300 of the largest exact`);
}
