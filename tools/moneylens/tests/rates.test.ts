/** Exchange rates (src/core/rates.ts, src/server/rates.ts): the Bank's answer read, a year of them checked, a day looked up, an amount told. The figures are made up. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { RATED, RateTable, yearOf, type YearOfRates } from "../src/core/rates";
import { askBank, keptFor, read, yearAsked } from "../src/server/rates";

const row = (d: string, of: Record<string, string>) => ({ d, ...Object.fromEntries(Object.entries(of).map(([code, v]) => [`FX${code}CAD`, { v }])) });
const BANK = { terms: { url: "x" }, observations: [row("2026-01-02", { CNY: "0.2000", USD: "1.4000", JPY: "0.009000" }), row("2026-01-05", { CNY: "0.2100", JPY: "0.009100" }), row("2026-03-02", { CNY: "0.2200", USD: "1.5000", JPY: "0.009200" })] };
const year = (of: Record<string, (number | null)[]>, days = ["01-02", "01-05", "03-02"], y = 2026): YearOfRates => ({ year: y, days, rates: of });

test("the Bank's answer is a year of its days, each currency's figure on each, none where it gave none", () => {
  const found = read(BANK, 2026)!;
  assert.deepEqual(found.days, ["01-02", "01-05", "03-02"]);
  assert.deepEqual([found.rates.CNY, found.rates.USD, found.rates.EUR], [[0.2, 0.21, 0.22], [1.4, null, 1.5], [null, null, null]]);
  // (what the page is given is read there again: a currency with no figure at all is not among them)
  assert.deepEqual(Object.keys(yearOf(JSON.parse(JSON.stringify(found)), 2026)!.rates).sort(), ["CNY", "JPY", "USD"]);
  for (const nothing of [null, 7, {}, { observations: [] }, { observations: "x" }, { observations: [row("2025-01-02", { CNY: "0.2" })] }, { observations: [row("2026-01-02", { CNY: "n/a" })] }]) assert.equal(read(nothing, 2026), null, JSON.stringify(nothing));
});

test("the server asks for a whole year of every currency, waits only so long, and says nothing came when it did not", async () => {
  const asked: string[] = [];
  const answer = (body: string, status = 200) => (async (url: string | URL | Request) => { asked.push(String(url)); return new Response(body, { status }); }) as typeof fetch;
  assert.deepEqual((await askBank(2026, answer(JSON.stringify(BANK))))!.days.length, 3);
  assert.equal(asked[0], `https://www.bankofcanada.ca/valet/observations/${RATED.map((c) => `FX${c}CAD`).join(",")}/json?start_date=2026-01-01&end_date=2026-12-31`);
  assert.equal(await askBank(2026, answer("<html>", 200)), null);
  assert.equal(await askBank(2026, answer(JSON.stringify(BANK), 500)), null);
  assert.equal(await askBank(2026, answer(" ".repeat(400_001) + JSON.stringify(BANK))), null);
  assert.equal(await askBank(2026, (async () => { throw new TypeError("offline"); }) as typeof fetch), null);
});

test("which years can be asked for, and how long each is kept", () => {
  const now = new Date("2026-12-24T12:00:00Z");
  assert.deepEqual(["/rates/2026", "/rates/2017", "/rates/2016", "/rates/2027", "/rates/2026/", "/rates/", "/rates/26", "/rates/2026.json", "/api/rates/2026"].map((path) => yearAsked(path, now)), [2026, 2017, null, null, null, null, null, null, null]);
  assert.ok(keptFor(2025, now) > keptFor(2026, now) && keptFor(2026, now) <= 6 * 3600);
});

test("a year that is not one is refused, whoever kept it", () => {
  const good = year({ CNY: [0.2, 0.21, 0.22] });
  assert.ok(yearOf(good, 2026));
  for (const [bad, y] of [[good, 2025], [null, 2026], [[], 2026], [year({}), 2026], [year({ CNY: [0.2] }), 2026], [year({ CNY: [0.2, -1, 0.2] }), 2026], [year({ CNY: [0.2, "0.2" as unknown as number, 0.2] }), 2026], [year({ CNY: [0.2, 0.2, 0.2] }, ["01-05", "01-02", "03-02"]), 2026], [year({ CNY: [0.2, 0.2, 0.2] }, ["01-02", "02-30", "03-02"]), 2026], [year({ XXX: [1, 1, 1] }), 2026]] as const) assert.equal(yearOf(bad, y), null, JSON.stringify(bad));
});

test("a day goes by its own rate, or by the last one before it", () => {
  const table = new RateTable([year({ CNY: [0.2, 0.21, 0.22], USD: [1.4, null, 1.5] }), year({ CNY: [0.19] }, ["12-31"], 2025)]);
  const cny = (day: string) => table.on("CNY", day);
  assert.deepEqual(["2020-01-01", "2025-12-31", "2026-01-01", "2026-01-02", "2026-01-04", "2026-01-05", "2026-03-01", "2026-03-02", "2030-01-01"].map(cny), [0.19, 0.19, 0.19, 0.2, 0.2, 0.21, 0.21, 0.22, 0.22]);
  assert.deepEqual([table.on("USD", "2026-01-05"), table.on("CAD", "2026-01-05"), table.on("EUR", "2026-01-05")], [1.4, 1, null]);
  assert.deepEqual([table.has("CNY"), table.has("CAD"), table.has("EUR"), table.to], [true, true, false, "2026-03-02"]);
});

test("an amount is told to the nearest cent, whichever way it went, in currencies of other small units too", () => {
  const table = new RateTable([year({ CNY: [0.2144], USD: [1.4377], JPY: [0.00888] }, ["12-23"])]), on = "2026-12-24";
  assert.deepEqual([table.told(1250, "CNY", "CAD", on), table.told(-1250, "CNY", "CAD", on), table.told(1000, "CAD", "CNY", on)], [268, -268, 4664]);
  assert.equal(table.told(100000, "CNY", "USD", on), Math.round(1000 * 0.2144 / 1.4377 * 100));
  // (the yen has no cents: ¥1,200 is 1200 of its smallest unit)
  assert.deepEqual([table.told(1200, "JPY", "CAD", on), table.told(1066, "CAD", "JPY", on)], [1066, 1200]);
  assert.deepEqual([table.told(5, "CAD", "CAD", on), table.told(5, "EUR", "CAD", on)], [5, null]);
  assert.ok(Object.is(table.told(-1, "CNY", "CAD", on), 0), "a cent that rounds away is nothing, not minus nothing");
});
