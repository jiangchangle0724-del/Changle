/**
 * 别的玩家点进去，看得到哪一笔有没有他 (Steve, 2027-01-01): who is looking at a ledger that can only be looked at, what of it
 * the phone keeps, and what an expense came to for everyone. Run with npx tsx tests/split-looking.test.ts
 */
import assert from "node:assert/strict";
import { balances, portionsOf, type Expense, type Ledger } from "../src/split/core";
import { inviteLink, keyFrom, viewAsFrom, viewKeyFrom, viewLink } from "../src/split/invite";
import { lookAs, lookAt, lookedAs } from "../src/split/looking";
import { forOne } from "../src/split/viewKey";
import { randomLedger, rng } from "./split/ledgers";

// ---------- the link for one of them ----------
{
  const view = "v".repeat(43);
  const link = viewLink("https://changle.ca", "led-ger_1", view);
  const hers = new URL(forOne(link, "m-_9"));
  assert.equal(viewAsFrom(hers.hash), "m-_9", "a reminder's link says whom it is for");
  assert.equal(viewKeyFrom(hers.hash), view, "and opens the ledger as the plain one does");
  assert.equal(keyFrom(hers.hash), null, "to look at, and no more");
  assert.ok(!hers.search.includes("m-_9") && !hers.pathname.includes("m-_9"), "only after the #: in no server's log");
  assert.equal(viewAsFrom(new URL(link).hash), null, "the group's says nobody");
  assert.equal(viewAsFrom(`#v=${view}&as=b。`), "b", "a full stop stuck to it is none of it");
  for (const hash of ["", "#as=", `#v=${view}&was=b`, new URL(inviteLink("https://changle.ca", "led-ger_1", "k".repeat(43))).hash]) assert.equal(viewAsFrom(hash), null, `${hash || "nothing"} says nobody`);
}

// ---------- what the phone keeps ----------
{
  const kept = new Map<string, string>();
  let full = false;
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: {
      getItem: (k: string) => kept.get(k) ?? null,
      setItem: (k: string, v: string) => {
        if (full) throw new Error("full");
        kept.set(k, v);
      },
    },
  });
  assert.equal(lookedAs("one"), undefined, "never said: asked");
  lookAs("one", "b");
  lookAs("two", "");
  assert.deepEqual([lookedAs("one"), lookedAs("two"), lookedAs("three")], ["b", "", undefined], "who they are, or only looking, ledger by ledger");
  assert.deepEqual([...kept.values()].map((v) => JSON.parse(v)), [{ one: "b", two: "" }], "and nothing else of it is kept");
  for (let i = 0; i < 59; i++) lookAs(`more${i}`, "a");
  assert.deepEqual([lookedAs("one"), lookedAs("two"), lookedAs("more58")], [undefined, "", "a"], "sixty ledgers, the latest");
  lookAs("two", "c");
  lookAs("late", "a");
  assert.deepEqual([lookedAs("two"), lookedAs("more0")], ["c", undefined], "one said again is a late one");
  full = true;
  lookAs("four", "a");
  assert.equal(lookedAs("four"), undefined, "a phone that keeps nothing: asked again, and nothing breaks");
  for (const odd of ["not json", "null", "[1]", '{"one":3}']) {
    kept.set([...kept.keys()][0], odd);
    assert.equal(lookedAs("one"), undefined, `${odd} is nobody`);
  }
  Object.defineProperty(globalThis, "localStorage", { configurable: true, get: () => { throw new Error("no storage"); } });
  assert.equal(lookedAs("one"), undefined);
  lookAs("one", "a");
}

// ---------- an expense, for everyone ----------
const ledger: Ledger = { v: 1, id: "l", name: "跨年", currency: "CAD", at: 0, members: ["a", "b", "c", "d"].map((id) => ({ id, name: id })), entries: [] } as Ledger;
const meal: Expense = { kind: "expense", id: "e", at: 1, note: "", amount: 1001, payer: "a", rot: 0, split: { how: "equal", among: ["a", "b"] } };
assert.deepEqual(lookAt(meal, ledger, "b"), { paid: [["a", 1001]], shared: [["b", 500], ["a", 501]], out: ["c", "d"] }, "theirs first, then as everyone sits");
assert.deepEqual(lookAt(meal, ledger, "c"), { paid: [["a", 1001]], shared: [["a", 501], ["b", 500]], out: ["d"] }, "not in on it: nowhere in it, and not told a second time who isn't");
assert.deepEqual(lookAt(meal, ledger).out, ["c", "d"], "nobody in particular looking: everyone who isn't in on it");
assert.deepEqual(lookAt({ ...meal, payers: { a: 700, d: 301 } }, ledger, "d").paid, [["d", 301], ["a", 700]], "several paid: each with what they did");
assert.deepEqual(lookAt({ ...meal, amount: 1, split: { how: "equal", among: ["a", "b", "c"] } }, ledger, "b"), { paid: [["a", 1]], shared: [["b", 0], ["a", 1], ["c", 0]], out: ["d"] }, "a part that comes to nothing is a part too");
assert.deepEqual(lookAt(meal, { ...ledger, members: ledger.members.map((m) => (m.id === "c" ? { ...m, away: true } : m)) } as Ledger, "a").out, ["d"], "somebody who isn't counted any more isn't missed from it");
{
  const items = [{ id: "i1", name: "奶茶", amount: 600, by: { c: 2, d: 1 } }, { id: "i2", name: "面", amount: 401, by: { b: 1 } }];
  const { shared, out } = lookAt({ ...meal, items }, ledger, "c");
  assert.deepEqual([shared.map(([id]) => id), out], [["c", "b", "d"], ["a"]], "by its receipt: those who had a line of it, not those it was split between");
}
// in ledgers of every kind: what is listed is what the sums count, all of it, once each
{
  const r = rng(20270101);
  let seen = 0;
  for (let i = 0; i < 300; i++) {
    const l = randomLedger(r);
    for (const e of l.entries) {
      if (e.kind !== "expense") continue;
      for (const me of [undefined, l.members[0].id]) {
        const { paid, shared, out } = lookAt(e, l, me);
        const parts = portionsOf(e, l);
        for (const [id, n] of shared) assert.equal(n, parts[id]);
        assert.equal(shared.reduce((a, [, n]) => a + n, 0), e.amount, "the parts come to the expense");
        assert.equal(paid.reduce((a, [, n]) => a + n, 0), e.amount, "and so does what was paid");
        assert.equal(new Set([...shared.map(([id]) => id), ...out]).size, shared.length + out.length, "nobody is both in on it and not");
        if (me && shared.some(([id]) => id === me)) assert.equal(shared[0][0], me);
        seen++;
      }
    }
    void balances(l);
  }
  assert.ok(seen > 500, `${seen} looked at`);
}
console.log("ok  a link for one of them, who is looking kept and nothing else, and an expense's people: who paid, who is in on it and for how much, who isn't");
