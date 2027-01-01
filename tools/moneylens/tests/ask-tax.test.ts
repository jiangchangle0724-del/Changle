/**
 * Asking about a tax return (ask.ts, over taxtime.ts; ACC-9): when it is due, and what of the year is for it, in the
 * words people use; what was paid in taxes, or for a doctor, is still a category's sum. Every name, shop and amount here
 * is invented (SEC-12).
 */
import assert from "node:assert/strict";
import test from "node:test";
import { ask, ideasOf } from "../src/app/ask";
import { accounts, groupOf } from "../src/app/ledger";
import { fillDemo } from "../src/app/demo";
import { openLedger } from "../src/app/relationships";
import { newId } from "../src/core/ids";
import { MemoryCache } from "../src/vault/memory";
import type { Store } from "../src/vault/sync";
import { testVault } from "./vaulthelp";

const TODAY = "2027-02-10";
async function demo(today = TODAY): Promise<Store> {
  const store = await openLedger(await testVault(), new MemoryCache());
  fillDemo(store, today);
  return store;
}
const told = (store: Store, q: string, today = TODAY) => { const a = ask(q, store, today); assert.ok(a.status === "told" && a.told.about === "tax", `${q}: ${a.status}`); return a.told; };

test("what goes on a tax return, in the words people use: the year to be filed next, its day, and what was found", async () => {
  const store = await demo();
  for (const q of ["报税", "报税要用到哪些？", "什么时候报税", "报税截止日期", "退税能退多少", "tax return", "What goes on my tax return?", "when do I file my taxes", "tax slips", "what can I claim", "can I write off anything"]) {
    const t = told(store, q);
    assert.deepEqual([t.year, t.by, t.only, t.time?.groups.map((g) => g.kind)], ["2026", "2027-04-30", undefined, ["rent", "medical", "interest"]], q);
  }
});

test("one thing of it: the rent, an RRSP, a slip's interest; found or not", async () => {
  const store = await demo();
  for (const [q, only] of [["房租可以报税吗", "rent"], ["is my rent deductible", "rent"], ["RRSP 存了多少", "rrsp"], ["how much went into my RRSP", "rrsp"], ["FHSA 存了多少", "fhsa"], ["捐款能抵税吗", "donations"], ["T5 利息", "interest"], ["学费能报税吗", "tuition"]] as const)
    assert.equal(told(store, q).only, only, q);
});

test("the year that is said, or the one whose day has not gone by", async () => {
  const store = await demo();
  for (const [q, year] of [["去年报税", "2026"], ["今年报税", "2027"], ["2025 年报税", "2025"], ["前年的报税", "2025"], ["my 2026 tax return", "2026"]] as const) assert.equal(told(store, q).year, year, q);
  // (the last day is still that year's; the day after, the next one's)
  for (const [today, year] of [["2027-04-30", "2026"], ["2027-05-01", "2027"], ["2026-12-31", "2026"], ["2027-01-01", "2026"]] as const) assert.equal(told(await demo(today), "报税", today).year, year, today);
  assert.equal(told(store, "2024 年报税").time, null);
});

test("what was paid in taxes, or for a doctor, is a sum as ever; and no shop is taken for a slip", async () => {
  const store = await demo(), card = accounts(store).find((a) => a.kind === "credit")!.id;
  assert.ok(store.add("txn", groupOf(card), { id: newId(), account: card, posted: "2027-02-03", amount: -1800, description: "T4U BUBBLE TEA", category: "dining" }).ok);
  for (const q of ["这个月交了多少税", "how much tax did I pay", "去年的医药费", "my medical expenses last year", "房租", "T4U 花了多少"]) {
    const a = ask(q, store, TODAY);
    assert.ok(!(a.status === "told" && a.told.about === "tax"), q);
  }
});

test("a tax refund is the one that came, by either language's words for it; before any has, the return it comes of", async () => {
  const store = await demo(), bank = accounts(store).find((a) => a.kind === "chequing")!.id, words = ["退税", "退税到了吗", "我的退税什么时候到的", "退税退了多少钱", "tax refund", "how much was my tax refund", "did I get my tax refund"];
  for (const q of [...words, "去年退税多少"]) assert.equal(told(store, q).back, true, q);
  const put = (posted: string, amount: number, description: string): void => assert.ok(store.add("txn", groupOf(bank), { id: newId(), account: bank, posted, amount, description }).ok);
  put("2026-05-12", 84210, "CANADA RIT");
  const came = (q: string): (string | number)[] => { const a = ask(q, store, TODAY); assert.ok(a.status === "answer", q); assert.equal(a.income, true, q); return a.results.map((r) => r.value); };
  for (const q of [...words, "去年退税多少", "how much was my tax refund last year"]) assert.deepEqual(came(q), [84210], q);
  // (this year's has not come yet; and what can come back is the return's to say)
  assert.equal(told(store, "今年退税多少").back, true);
  for (const q of ["能退多少税", "退税能退多少"]) assert.equal(told(store, q).back, undefined, q);
});

test("it is among what is worth asking while returns are filed, and not in the summer", async () => {
  assert.ok(ideasOf(await demo(), TODAY).some((i) => i.idea === "tax"));
  assert.ok(!ideasOf(await demo("2027-07-10"), "2027-07-10").some((i) => i.idea === "tax"));
});
