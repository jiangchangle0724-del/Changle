/** A month as a flower (src/app/bloom.ts): what a petal is worth, how many there are, and how they are shared. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { bloomOf, linePetals, MOST_PETALS, MOST_SEEDS, spentPetals, worthOf, yearBloom } from "../src/app/bloom";
import type { MonthSum } from "../src/app/month";

const month = (shares: [string | null, number][], income = 0, name = "2026-12"): MonthSum => {
  const spending = shares.reduce((sum, [, amount]) => sum + amount, 0);
  return { month: name, spending, income, net: income - spending, lines: shares.length, shares: shares.map(([category, amount]) => ({ category, amount })) };
};
const DECEMBER: [string | null, number][] = [["housing", 175_000], ["groceries", 48_585], ["dining", 28_610], ["shopping", 15_020], ["utilities", 13_800], ["transport", 10_450], ["subscriptions", 9_198], ["gifts", 8_600], ["entertainment", 5_600], ["health", 2_240], [null, 1_275]];

test("a petal is worth a round amount, the same for every month that stands beside, and there is room for all of them", () => {
  assert.equal(worthOf([month(DECEMBER, 490_235)]), 5_000);
  assert.equal(worthOf([month([["dining", 900]])]), 100, "never less than one of the currency's own");
  for (const top of [1, 99, 100, 9_000, 9_001, 18_000, 45_001, 123_456, 9_999_999, 1_234_567_890]) {
    const months = [month([["housing", top]], top * 3), month([["housing", Math.ceil(top / 7)]], 0)], worth = worthOf(months);
    assert.match(String(worth), /^(?:[125]|25)0*$/);
    for (const m of months) { const b = bloomOf(m, worth); assert.ok(b.petals >= 1 && b.petals <= MOST_PETALS && b.seeds <= MOST_SEEDS, `${top}: ${b.petals} ${b.seeds}`); }
    assert.ok(worth === 100 || bloomOf(months[0]!, worth).petals > MOST_PETALS / 2.6 || bloomOf(months[0]!, worth).seeds > MOST_SEEDS / 2.6, `${top}: a full flower, not a bare one`);
  }
});

test("the petals add up to the month, each category its share, the largest outside", () => {
  const { petals, parts, seeds, known } = bloomOf(month(DECEMBER, 490_235), 5_000);
  assert.deepEqual(parts.map((p) => [p.category, p.petals]), [["housing", 35], ["groceries", 10], ["dining", 6], ["shopping", 3], ["utilities", 3], ["transport", 2], ["subscriptions", 2], ["gifts", 2], ["entertainment", 1], ["health", 0], [null, 0]]);
  assert.equal(parts.reduce((sum, p) => sum + p.petals, 0), petals);
  assert.equal(petals, Math.round(318_378 / 5_000));
  assert.deepEqual([seeds, known], [Math.round((490_235 - 318_378) / 5_000), true]);
});

test("shares as uneven as they come still add up", () => {
  let seed = 7;
  const next = (): number => ((seed = (seed * 1_103_515_245 + 12_345) % 2_147_483_648), seed / 2_147_483_648);
  for (let i = 0; i < 500; i++) {
    const shares = Array.from({ length: 1 + Math.floor(next() * 17) }, (_, k): [string, number] => [`c${k}`, 1 + Math.floor(next() ** 4 * 400_000)]).sort((a, b) => b[1] - a[1]);
    const m = month(shares, Math.floor(next() * 900_000)), b = bloomOf(m, worthOf([m]));
    assert.equal(b.parts.reduce((sum, p) => sum + p.petals, 0), b.petals);
    for (const p of b.parts) assert.ok(Math.abs(p.petals - p.amount / m.spending * b.petals) < 1, "nobody is off by a petal");
  }
});

test("nothing spent is no flower; a refund is no petal; more spent than came in leaves no seed", () => {
  assert.deepEqual(bloomOf(month([]), 5_000), { month: "2026-12", worth: 5_000, parts: [], petals: 0, seeds: 0, known: false });
  assert.equal(worthOf([]), 100);
  assert.deepEqual(bloomOf(month([["dining", 300], ["shopping", -9_000]]), 5_000).parts.map((p) => [p.category, p.petals]), [["dining", 1]]);
  assert.deepEqual((({ seeds, known }) => [seeds, known])(bloomOf(month([["housing", 300_000]], 200_000), 5_000)), [0, true]);
  assert.deepEqual((({ seeds, known }) => [seeds, known])(bloomOf(month([["housing", 300_000]]), 5_000)), [0, false], "with no pay in the records nothing is said of what was kept");
});

test("the year's petals are the months' own: none is made up and none is lost", () => {
  const months = [month([["housing", 175_000], ["dining", 9_000]], 300_000, "2026-10"), month([["housing", 175_000], ["travel", 110_000]], 300_000, "2026-11"), month([["dining", 21_000]], 0, "2026-12")];
  const by = new Map<string | null, number>();
  for (const m of months) for (const s of m.shares) by.set(s.category, (by.get(s.category) ?? 0) + s.amount);
  const year = month([...by].sort((a, b) => b[1] - a[1]), 600_000, "2026"), { bloom, from } = yearBloom(year, months, 10_000);
  assert.equal(from.length, bloom.petals);
  const of = (category: string): number[] => { let at = 0; for (const p of bloom.parts) { if (p.category === category) return from.slice(at, at + p.petals); at += p.petals; } return []; };
  assert.deepEqual([...new Set(of("travel"))], [1], "the trip's petals all come from the month of the trip");
  assert.ok(Math.abs(of("housing").filter((m) => m === 0).length - of("housing").filter((m) => m === 1).length) <= 1);
  assert.ok(of("dining").every((m) => m !== 1) && of("dining").includes(2));
});

test("what was just imported makes a flower of its own: its categories from the outside in, nothing where nothing was spent", () => {
  const petals = spentPetals([{ category: "groceries", amount: 21_210 }, { category: null, amount: 5_600 }, { category: "dining", amount: 1_845 }]);
  assert.deepEqual([...new Set(petals)], ["groceries", null, "dining"]);
  assert.ok(petals.length > MOST_PETALS / 2.6 && petals.length <= MOST_PETALS, String(petals.length));
  assert.deepEqual(spentPetals([]), []);
  assert.deepEqual(spentPetals([{ category: "dining", amount: 40 }]), ["dining"], "a few cents are a petal");
});

test("the lines of a sort as petals: the first one filed at the heart, those that wait round the outside", () => {
  const lines = ["dining", "dining", "shopping", ...Array<null>(9).fill(null)];
  assert.deepEqual(linePetals(lines), [...lines].reverse(), "a petal a line");
  assert.deepEqual(linePetals([]), []);
  // a few lines still make a flower, each as many petals as another
  for (const n of [1, 2, 3, 5, 7]) {
    const petals = linePetals(Array.from({ length: n }, (_, i) => String(i))), each = petals.length / n;
    assert.ok(petals.length >= 8 && Number.isInteger(each), `${n}: ${petals.length}`);
    assert.deepEqual(petals, Array.from({ length: petals.length }, (_, i) => String(n - 1 - Math.floor(i / each))));
  }
  // and of hundreds, one in so many: filing goes on turning petals, the last line the last of them
  const many = (filed: number): (string | null)[] => linePetals(Array.from({ length: 500 }, (_, i) => (i < filed ? "dining" : null)));
  const turned = Array.from({ length: 501 }, (_, filed) => many(filed).filter(Boolean).length);
  assert.equal(many(0).length, 72);
  assert.deepEqual([turned[0], turned[500]], [0, 72]);
  assert.ok(turned.every((n, i) => i === 0 || (n >= turned[i - 1]! && n - turned[i - 1]! <= 1)));
  assert.equal(many(499).filter(Boolean).length, 72, "a petal turns with the first line it stands for");
});
