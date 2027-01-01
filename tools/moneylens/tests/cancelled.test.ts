/**
 * What the person says they cancelled (cancelled.ts, cancelling.ts; ACC-12): nothing expects it from that day on, what it
 * took before stays where it was, and what it takes all the same is the first thing the home says. Every name, shop and
 * amount here is invented (SEC-12).
 */
import assert from "node:assert/strict";
import test from "node:test";
import { ask } from "../src/app/ask";
import { monthPlan } from "../src/app/calendar";
import { cancelledOf } from "../src/app/cancelled";
import { chargedAgain, comesRound, giveUp, takeUp } from "../src/app/cancelling";
import { fillDemo } from "../src/app/demo";
import { insightsOf, visibleInsights } from "../src/app/insights";
import { aheadOf, isLeft, leftToSpend } from "../src/app/left";
import { accounts, groupOf } from "../src/app/ledger";
import { overviewOf } from "../src/app/overview";
import { openLedger } from "../src/app/relationships";
import { newId } from "../src/core/ids";
import { MemoryCache } from "../src/vault/memory";
import type { Value } from "../src/vault/records";
import type { Store } from "../src/vault/sync";
import { testVault } from "./vaulthelp";

const TODAY = "2026-12-21", CLOUD = "绒云 RUFFLECLOUD", PHONE = "萤线电话 GLOWTHREAD PHONE";
async function demo(today = TODAY): Promise<{ store: Store; put: (posted: string, description: string, amount: number) => void }> {
  const store = await openLedger(await testVault(), new MemoryCache());
  fillDemo(store, today);
  const card = accounts(store).find((a) => a.kind === "credit")!.id;
  return { store, put: (posted, description, amount) => void assert.ok(store.add("txn", groupOf(card), { id: newId(), account: card, posted, description, amount }).ok) };
}
const due = (store: Store, today = TODAY): string[] => aheadOf(store, today, "2027-01-31").flatMap((a) => a.items).map((d) => d.name.split(" ")[0]!);
const kinds = (store: Store, today: string): string[] => visibleInsights(store, insightsOf(store, today)).visible.map((i) => i.kind);
const recurring = (store: Store, month: string, today = TODAY) => overviewOf(store, { month, today }).currencies[0]!;

test("cancelled, it is not to come any more: not in what comes next, nor in a year of what keeps coming; what it took stays", async () => {
  const { store } = await demo(), [cloud] = comesRound(store, CLOUD, "CAD", TODAY);
  assert.ok(cloud && cloud.typical === 1299 && cloud.rhythm === "monthly" && due(store).includes("绒云"));
  const before = recurring(store, "2026-12");
  assert.ok(giveUp(store, cloud, TODAY));
  assert.deepEqual([due(store).includes("绒云"), comesRound(store, CLOUD, "CAD", TODAY)], [false, []]);
  const after = recurring(store, "2026-12");
  assert.deepEqual([after.recurring.length, after.recurringYearly], [before.recurring.length - 1, before.recurringYearly - 12 * 1299]);
  assert.equal(after.totals.spending, before.totals.spending, "what was spent was spent");
  // December's calendar has it on its day; January's has not
  const on = (month: string) => monthPlan(store, TODAY, month)[0]!.days.flatMap((d) => d.items).filter((d) => d.name.startsWith("绒云")).map((d) => [d.day, d.landed]);
  assert.deepEqual([on("2026-12"), on("2027-01")], [[["2026-12-09", true]], []]);
  // a month looked back on is as it was then
  assert.ok(recurring(store, "2026-11").recurring.some((r) => r.merchant.startsWith("绒云")));
  // Ask tells it among what was cancelled, by the last it took
  for (const q of ["我取消了哪些订阅", "which subscriptions have I cancelled"]) {
    const stopped = ask(q, store, TODAY);
    assert.ok(stopped.status === "told" && stopped.told.about === "stopped", q);
    assert.deepEqual(stopped.told.items.flatMap((i) => i.lines.map((l) => [l.posted, l.amount])), [["2026-12-09", -1299]]);
  }
  // and Ask leaves it out of what is paid for by the month
  const a = ask("我有哪些订阅", store, TODAY);
  assert.ok(a.status === "answer" && !a.results[0]!.series!.some((s) => s.merchant.startsWith("绒云")) && a.results[0]!.series!.some((s) => s.merchant.startsWith("铃蕨")));
});

test("what is left to spend goes up by what will not be taken, and nobody wonders why it does not come", async () => {
  const today = "2026-12-05", { store } = await demo(today), left = (): number => leftToSpend(store, today).find(isLeft)!.left, was = left();
  assert.ok(giveUp(store, comesRound(store, CLOUD, "CAD", today)[0]!, today));
  assert.equal(left() - was, 1299);
  // (with nothing said of it, a charge that is ten days late is asked about)
  for (const said of [false, true]) {
    const late = await demo("2026-12-08");
    if (said) giveUp(late.store, comesRound(late.store, CLOUD, "CAD", "2026-12-08")[0]!, "2026-12-08");
    for (const day of ["2026-12-20", "2026-12-21", "2026-12-22"]) late.put(day, "芽灯 SPROUTLAMP", -2000);
    const chequing = accounts(late.store).find((a) => a.kind === "chequing")!.id;
    assert.ok(late.store.add("txn", groupOf(chequing), { id: newId(), account: chequing, posted: "2026-12-22", description: "芽灯 SPROUTLAMP", amount: -100 }).ok);
    const stopped = insightsOf(late.store, "2026-12-23").filter((i) => i.kind === "stopped").map((i) => ("merchant" in i ? i.merchant.split(" ")[0] : ""));
    assert.equal(stopped.includes("绒云"), !said, String(said));
  }
});

test("charged all the same: said first, expected again, and either cancelled once more or still used", async () => {
  const { store, put } = await demo(), later = "2027-01-12";
  giveUp(store, comesRound(store, CLOUD, "CAD", TODAY)[0]!, TODAY);
  assert.deepEqual([chargedAgain(store, later), kinds(store, later)[0]], [[], "waiting"]);
  // (its price has gone up, and it is the same; another thing from there is not)
  put("2027-01-03", CLOUD, -8900);
  assert.deepEqual(chargedAgain(store, later), []);
  put("2027-01-09", CLOUD, -1399);
  assert.deepEqual(chargedAgain(store, later).map(({ charge }) => [charge.posted, charge.amount]), [["2027-01-09", -1399]]);
  const [first] = visibleInsights(store, insightsOf(store, later)).visible;
  assert.ok(first?.kind === "again");
  assert.deepEqual([first.amount, first.day, first.pick], [1399, "2027-01-09", { merchant: first.merchant, currency: "CAD" }]);
  const [again] = comesRound(store, CLOUD, "CAD", later);
  assert.equal(again?.next, "2027-02-09");
  // cancelled once more, from that day: one word kept, not two
  assert.ok(giveUp(store, again!, later));
  assert.deepEqual([cancelledOf(store).map((c) => [c.on, c.amount]), chargedAgain(store, later), comesRound(store, CLOUD, "CAD", later)], [[[later, 1399]], [], []]);
  // still used after all
  assert.ok(takeUp(store, cancelledOf(store)[0]!.id));
  assert.deepEqual([cancelledOf(store), comesRound(store, CLOUD, "CAD", later).length], [[], 1]);
});

test("a bill that varies is known by its name alone; and one whose merchant is named later is still it", async () => {
  const { store, put } = await demo(), later = "2027-01-14";
  const [phone] = comesRound(store, PHONE, "CAD", TODAY);
  assert.ok(phone!.varies && giveUp(store, phone!, TODAY));
  assert.ok(store.add("alias", "profile", { id: newId(), phrase: "萤线电话 GLOWTHREAD PHONE", name: "家里的电话" }).ok);
  assert.ok(!due(store).includes("家里的电话"));
  put("2027-01-12", PHONE, -12900);
  assert.deepEqual(chargedAgain(store, later).map(({ charge }) => [charge.merchant, charge.amount]), [["家里的电话", -12900]]);
});

test("another device's word that makes no sense is no word", async () => {
  const { store } = await demo();
  for (const word of [{ cancelled: 5 }, { cancelled: newId(), on: "soon", amount: 100 }, { cancelled: newId(), on: TODAY, amount: "a lot" }, { cancelled: "gone", name: "Nobody", currency: "CAD", on: TODAY, amount: 100 }])
    assert.ok(store.add("notice", "profile", { id: newId(), ...word } as Value).ok);
  assert.equal(cancelledOf(store).length, 1);
  assert.ok(due(store).includes("绒云") && !kinds(store, TODAY).includes("again"));
});
