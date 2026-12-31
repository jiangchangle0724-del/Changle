// Sixty invented households, each paid its own way and with bills that come round in every way they do in Canada, among
// thirty shops that keep no rhythm: nearly all that is due in the next weeks is told, near its day, and next to nothing
// that is not. Every name and amount is made up here (SEC-12).
import assert from "node:assert/strict";
import { test } from "node:test";
import { aheadOf, type Due } from "../src/app/left";
import { groupOf } from "../src/app/ledger";
import { openLedger } from "../src/app/relationships";
import { addDays, addMonths, daysBetween, type Day } from "../src/core/dates";
import { newId } from "../src/core/ids";
import { dayOfSlot } from "../src/core/rhythm";
import { MemoryCache } from "../src/vault/memory";
import { testVault } from "./vaulthelp";

/** What comes round: its days (some past the last statement), and what it is each time. */
type Comes = { name: string; words: string; on: "bank" | "card"; days: Day[]; amount: (i: number) => number; category: string; pay?: true };
const SHOPS = "PEARBELL QUILLMOSS DUSKFOG MOSSBANK FERNGATE OTTERLY TIDEPOOL MAPLEWICK BRAMBLE SKYLARK CLOVERLY HOLLOWAY JUNIPERA KESTREL LANTERNE MARIGOLD NETTLES ORCHARDIA PUFFINRY QUARTZ RIVERBED SORRELLE THISTLES UMBERLY VIOLETTA WRENFIELD YARROWAY ZEPHYRUS ACORNIA BLUEBELL".split(" ");
const WHAT = [["GROCER", "groceries", 1200, 14000], ["NOODLE", "restaurants", 1500, 5000], ["CAFE", "restaurants", 450, 1200], ["HAIR STUDIO", "health", 3500, 3500], ["HARDWARE", "shopping", 900, 15000], ["FUEL", "transport", 4500, 8000], ["CINEMA", "entertainment", 1650, 3300]] as const;

function household(random: () => number, today: Day): { comes: Comes[]; shops: { words: string; day: Day; amount: number; category: string }[]; start: Day } {
  const int = (a: number, b: number): number => a + Math.floor(random() * (b - a + 1)), pick = <T,>(list: readonly T[]): T => list[int(0, list.length - 1)]!, maybe = (p: number): boolean => random() < p;
  const months = int(5, 26), start = addMonths(`${today.slice(0, 7)}-01`, -months);
  const on = (slot: number, { step = 1, weekend = 0, late = 0 }: { step?: number; weekend?: -1 | 0 | 1; late?: number } = {}): Day[] =>
    Array.from({ length: Math.ceil((months + 13) / step) }, (_, i) => addDays(dayOfSlot(addMonths(start, i * step).slice(0, 7), slot, weekend), int(0, late)));
  const every = (n: number): Day[] => Array.from({ length: Math.ceil((months * 31 + 60) / n) }, (_, i) => addDays(start, 3 + i * n));
  const about = (cents: number, by: number): ((i: number) => number) => { const kept = new Map<number, number>(); return (i) => kept.get(i) ?? (kept.set(i, Math.round(cents * (1 + (random() * 2 - 1) * by))), kept.get(i)!); };
  const season = (cents: number, by: number, step: number): ((i: number) => number) => (i) => Math.round(cents * (1 + by * Math.cos(((i * step) / 12) * 2 * Math.PI)));
  const comes: Comes[] = [], home = int(110, 260) * 1000;
  const mortgage = { name: "HEARTHSTONE", words: "HEARTHSTONE MORTGAGE", on: "bank", category: "housing" } as const, day = (): number => int(2, 28);
  comes.push(pick<() => Comes>([
    () => ({ name: "ALDER", words: "ALDER COURT RENT", on: "bank", days: on(1, { late: 1 }), amount: () => home, category: "housing" }),
    () => ({ ...mortgage, days: [...on(1, { weekend: 1 }), ...on(15, { weekend: 1 })].sort(), amount: () => home / 2 }),
    () => ({ ...mortgage, days: [...on(16, { weekend: 1 }), ...on(31, { weekend: 1 })].sort(), amount: () => home / 2 }),
    () => ({ ...mortgage, days: every(14), amount: () => home / 2 }), () => ({ ...mortgage, days: on(day(), { weekend: 1 }), amount: () => home }),
  ])());
  const some: [number, () => Comes][] = [
    [0.9, () => ({ name: "PINWHEEL", words: "PINWHEEL MOBILE", on: "card", days: on(day(), { late: 1 }), amount: about(6780, pick([0, 0.06, 0.15])), category: "utilities" })],
    [0.8, () => ({ name: "GLOWFERN", words: "GLOWFERN HYDRO", on: "bank", days: on(day(), { step: 2, late: 2 }), amount: season(14000, 0.45, 2), category: "utilities" })],
    [0.5, () => ({ name: "BLUEFLAME", words: "BLUEFLAME GAS", on: "bank", days: on(day(), { late: 1 }), amount: season(9000, 0.6, 1), category: "utilities" })],
    [0.5, () => ({ name: "RAINCITY", words: "RAINCITY UTILITIES", on: "bank", days: on(day(), { step: 4, late: 2 }), amount: about(31000, 0.2), category: "utilities" })],
    [0.5, () => ({ name: "WILLOW", words: "WILLOW MUTUAL INSURANCE", on: "card", days: on(day(), { step: 12 }), amount: (i) => 145000 + i * 4000, category: "insurance" })],
    [0.5, () => ({ name: "NUTHATCH", words: "NUTHATCH FITNESS", on: "card", days: every(14), amount: () => 2415, category: "health" })],
    [0.5, () => ({ name: "TINWHISTLE", words: "TINWHISTLE PREPAID", on: "card", days: every(pick([28, 30])), amount: () => 3400, category: "utilities" })],
    [0.8, () => ({ name: "STREAMBOX", words: "STREAMBOX.CA", on: "card", days: on(day()), amount: () => 1899, category: "subscriptions" })],
  ];
  for (const [p, make] of some) if (maybe(p)) comes.push(make());
  const pays: (() => Day[])[] = [() => every(7), () => every(14), () => [...on(15, { weekend: -1 }), ...on(31, { weekend: -1 })].sort(), () => [...on(1, { weekend: -1 }), ...on(15, { weekend: -1 })].sort(), () => on(31, { weekend: -1 }), () => on(25, { weekend: -1 })];
  comes.push({ name: "BRIGHT", words: "BRIGHT FOUNDRY PAYROLL", on: "bank", days: pick(pays)(), amount: about(260000, pick([0, 0.03, 0.15])), category: "pay", pay: true });
  const shops = SHOPS.flatMap((shop) => {
    const [what, category, low, high] = pick(WHAT), gap = pick([4, 9, 15, 25, 40, 70, 110]), visits = [];
    for (let d = addDays(start, int(0, gap)); d <= today; d = addDays(d, Math.max(1, Math.round(-Math.log(1 - random()) * gap)))) visits.push({ words: `${shop} ${what}`, day: d, amount: int(low, high), category });
    return visits;
  });
  return { comes, shops, start };
}

test("sixty households: what is due in the next weeks is told, near its day, and next to nothing that is not", async () => {
  let seed = 20261231;
  const random = (): number => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  let due = 0, near = 0, onDay = 0;
  const wrong: string[] = [], unasked: string[] = [];
  for (let k = 0; k < 60; k++) {
    const today = addDays("2026-01-04", Math.floor(random() * 350)), { comes, shops, start } = household(random, today);
    const store = await openLedger(await testVault(), new MemoryCache()), ids = { bank: newId(), card: newId() };
    for (const kind of ["bank", "card"] as const) assert.ok(store.add("account", "book", { id: ids[kind], kind: kind === "bank" ? "chequing" : "credit", name: kind, currency: "CAD" }).ok);
    // the bank's statement goes to the end of last month, the card's to some days ago
    const to = { bank: addDays(`${today.slice(0, 7)}-01`, -1), card: addDays(today, -Math.floor(random() * 25)) };
    const put = (on: "bank" | "card", posted: Day, description: string, amount: number, category: string): void => {
      if (posted >= start && posted <= to[on]) assert.ok(store.add("txn", groupOf(ids[on]), { id: newId(), account: ids[on], posted, description, amount, category }).ok);
    };
    for (const c of comes) c.days.forEach((d, i) => put(c.on, d, c.words, (c.pay ? 1 : -1) * c.amount(i), c.category));
    for (const s of shops) put("card", s.day, s.words, -s.amount, s.category);
    const said: Due[] = aheadOf(store, today, addDays(today, 30)).flatMap((a) => a.items);
    for (const c of comes) {
      const own = said.filter((d) => d.name.toUpperCase().includes(c.name)), had = c.days.filter((d) => d >= start && d <= to[c.on]);
      // (a day or two from now it may be thought to have gone by already, in a statement not in yet)
      if (had.length >= (c.name === "WILLOW" ? 2 : c.name === "HEARTHSTONE" || c.pay ? 4 : 3)) for (const day of c.days.filter((d) => d > addDays(today, 2) && d <= addDays(today, 24))) {
        const off = Math.min(...own.map((d) => Math.abs(daysBetween(d.day, day))));
        due++;
        if (off <= 3) near++;
        else wrong.push(`${k} ${c.name} ${day}: ${own.map((d) => d.day).join(" ") || "nothing"}`);
        if (off === 0) onDay++;
      }
    }
    unasked.push(...said.filter((d) => !comes.some((c) => d.name.toUpperCase().includes(c.name))).map((d) => `${k} ${d.name} ${d.day}`));
  }
  assert.ok(due > 300, String(due));
  assert.ok(near >= due * 0.985, `${near} of ${due}: ${wrong.join("; ")}`);
  assert.ok(onDay >= due * 0.7, `to the day ${onDay} of ${due}`);
  assert.ok(unasked.length <= 6, unasked.join("; "));
});
