/**
 * 示例账本: three ledgers to try everything on (Steve, 2027-01-02: 做出来三个示例账单供玩家编辑), each showing something else of
 * 两清: a weekend away, half settled; one hotpot, shared by what each of them ate; a flat, a month squared and the next one
 * begun. They are whole ledgers, changed like any other, and never leave the phone they are tried on (store.ts keeps
 * them; syncing.ts sends nothing of them). Here is how each begins: nothing of a phone's or a server's.
 */
import type { Lang } from "../i18n";
import { settlement, type Expense, type Ledger } from "./core";
import { addExpense, addTransfer, paidId, startLedger } from "./ops";
import { FIRST_WORLDS, SAMPLE_NAMES, say } from "./words";

/** Their addresses, /split/<one of these>, in the order they are offered. (The first is the one 两清 has had since 2026-11: links to it are about.) */
export const SAMPLES = ["sample", "sample-hotpot", "sample-flat"] as const;
export type SampleId = (typeof SAMPLES)[number];
export const isSample = (id: string): id is SampleId => (SAMPLES as readonly string[]).includes(id);
/** Who you are in each. */
export const SAMPLE_ME = "s";

const MADE: Record<SampleId, (lang: Lang, now: number) => Ledger> = { sample: trip, "sample-hotpot": hotpot, "sample-flat": flat };
export const sampleLedger = (id: SampleId, lang: Lang, now: number): Ledger => MADE[id](lang, now);

// Calendar days, even over a clock change. Today's entries never lie in the future.
const before = (now: number) => (days: number, hour: number) => {
  const date = new Date(now);
  date.setHours(hour, 0, 0, 0);
  return date.setDate(date.getDate() - days);
};
/** What the first page calls a ledger of this little world (FirstTime.tsx): the example is the one on its turntable. */
const called = (world: string, lang: Lang) => FIRST_WORLDS.find(([w]) => w === world)![1][lang];

/** The weekend from the screen tests, extended into a three-day trip. */
function trip(lang: Lang, now: number): Ledger {
  let ledger = startLedger("sample", called("snow", lang), "CAD", [
    { id: SAMPLE_ME, name: SAMPLE_NAMES.s },
    { id: "w", name: say(lang, "sampleWang") },
    { id: "m", name: say(lang, "sampleMei") },
    { id: "j", name: SAMPLE_NAMES.j },
    { id: "l", name: say(lang, "sampleLi") },
  ]);
  const split = { how: "equal" as const, among: ledger.members.map((m) => m.id) };
  const earlier = before(now);
  const today = new Date(now).setHours(0, 0, 0, 0);
  ledger = addExpense(ledger, { id: "gas", at: earlier(2, 10), note: say(lang, "sampleGas"), category: "transport", payer: SAMPLE_ME, amount: 12000, split });
  ledger = addExpense(ledger, {
    id: "stay", at: earlier(2, 15), note: say(lang, "catLodging"), category: "lodging",
    payer: "w", payers: { w: 34000, [SAMPLE_ME]: 16000 }, amount: 50000, split,
  });
  ledger = addExpense(ledger, { id: "groceries", at: earlier(2, 17), note: say(lang, "catGroceries"), category: "groceries", payer: "l", amount: 6500, split });
  ledger = addExpense(ledger, { id: "lifts", at: earlier(1, 9), note: say(lang, "sampleLifts"), category: "fun", payer: "j", amount: 20000, split });
  ledger = addExpense(ledger, {
    id: "coffee", at: earlier(1, 14), note: say(lang, "sampleCoffee"), category: "food",
    payer: "m", amount: 3500, paidIn: { currency: "USD", amount: 2500, rate: "1.4" }, split,
  });
  ledger = addExpense(ledger, { id: "dinner", at: earlier(1, 19), note: say(lang, "dinner"), category: "food", payer: "w", amount: 18600, split });
  ledger = addExpense(ledger, { id: "breakfast", at: today, note: say(lang, "breakfast"), category: "food", payer: "m", amount: 8150, split });

  // Pay a real step between friends, leaving your $42.50 in the plan. (An hour ago: nothing in it was done just now, lesson.ts)
  const step = settlement(ledger).steps.find((s) => s.to === "w")!;
  return addTransfer(ledger, { ...step, at: Math.max(today, now - 3_600_000), id: paidId(ledger, step) });
}

/** One dinner by its receipt's lines: who had which, the beer two each for the two who drank; tip and tax as everything else. Then tea for all, and a taxi two of them shared. */
function hotpot(lang: Lang, now: number): Ledger {
  let ledger = startLedger("sample-hotpot", called("dinner", lang), "CAD", [
    { id: SAMPLE_ME, name: SAMPLE_NAMES.s },
    { id: "m", name: say(lang, "sampleMei") },
    { id: "j", name: SAMPLE_NAMES.j },
    { id: "l", name: say(lang, "sampleLi") },
  ]);
  const all = ledger.members.map((m) => m.id);
  const each = (...ids: string[]) => Object.fromEntries(ids.map((id) => [id, 1]));
  const earlier = before(now);
  const items = [
    { id: "broth", name: say(lang, "sampleBroth"), amount: 2800, by: each(...all) },
    { id: "beef", name: say(lang, "sampleBeef"), amount: 3600, by: each(SAMPLE_ME, "j", "l") },
    { id: "shrimp", name: say(lang, "sampleShrimp"), amount: 1900, by: each("m", "l") },
    { id: "greens", name: say(lang, "sampleGreens"), amount: 1700, by: each(...all) },
    { id: "beer", name: say(lang, "sampleBeer"), amount: 2400, by: { [SAMPLE_ME]: 1, j: 2 } },
  ];
  ledger = addExpense(ledger, {
    id: "hotpot", at: earlier(1, 20), note: say(lang, "sampleHotpot"), category: "food",
    payer: "l", amount: 14880, tax: 620, tip: 1860, items, split: { how: "equal", among: all },
  });
  ledger = addExpense(ledger, { id: "tea", at: earlier(1, 22), note: say(lang, "sampleTea"), category: "food", payer: "m", amount: 2600, split: { how: "equal", among: all } });
  return addExpense(ledger, { id: "ride", at: earlier(1, 23), note: say(lang, "sampleRide"), category: "transport", payer: SAMPLE_ME, amount: 3200, split: { how: "equal", among: [SAMPLE_ME, "j"] } });
}

/** A flat: last month squared up, so it is behind them all; this month's bills as they come, and the rent due again. */
function flat(lang: Lang, now: number): Ledger {
  let ledger = startLedger("sample-flat", called("home", lang), "CAD", [
    { id: SAMPLE_ME, name: SAMPLE_NAMES.s },
    { id: "w", name: say(lang, "sampleWang") },
    { id: "l", name: say(lang, "sampleLi") },
  ]);
  const all = ledger.members.map((m) => m.id);
  const earlier = before(now);
  const put = (id: string, days: number, hour: number, note: string, category: Expense["category"], payer: string, amount: number, split: Expense["split"] = { how: "equal", among: all }) => {
    ledger = addExpense(ledger, { id, at: earlier(days, hour), note, category, payer, amount, split });
  };
  // (the bigger room pays more)
  put("rent", 33, 9, say(lang, "sampleRent"), "lodging", SAMPLE_ME, 285000, { how: "exact", amounts: { [SAMPLE_ME]: 105000, w: 90000, l: 90000 } });
  put("hydro", 30, 12, say(lang, "sampleHydro"), "lodging", "w", 9600);
  put("costco", 27, 16, say(lang, "sampleCostco"), "groceries", "l", 16830);
  settlement(ledger).steps.forEach((step, i) => {
    ledger = addTransfer(ledger, { from: step.from, to: step.to, amount: step.amount, at: earlier(25, 18) + i, id: paidId(ledger, step) });
  });
  put("net", 9, 10, say(lang, "sampleNet"), "lodging", "l", 7500);
  put("again", 4, 15, say(lang, "sampleCostco"), "groceries", SAMPLE_ME, 14220);
  return ledger;
}
