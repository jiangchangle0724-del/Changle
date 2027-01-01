/** What of a year may matter for its tax return (src/app/taxtime.ts). Every shop, school, person and amount is invented (SEC-12). */
import assert from "node:assert/strict";
import { test } from "node:test";
import { BOOK, groupOf, txns } from "../src/app/ledger";
import { countIt, fileBy, MEDICAL_FROM, RENTER_TO, rrspBy, rrspFrom, taxCsv, taxTimeOf, TAX_KINDS, TAX_LINE, type TaxKind, type TaxTime } from "../src/app/taxtime";
import { taxSeason } from "../src/app/taxseason";
import { payBack } from "../src/app/paidback";
import { MemoryCache } from "../src/vault/memory";
import { Store } from "../src/vault/sync";
import { idOf, testVault } from "./vaulthelp";

const BANK = idOf(1), CARD = idOf(2), SAVED = idOf(3), TFSA = idOf(4), SHUT = idOf(5), TODAY = "2027-02-10";
type Line = { on?: string; for?: number; what: string; category?: string; account?: string; more?: object };
let n = 100;
async function book(...lines: Line[]): Promise<Store> {
  const store = await Store.open(await testVault(), new MemoryCache());
  for (const [id, kind, name, more] of [[BANK, "chequing", "Pebble Chequing", {}], [CARD, "credit", "Pebble Visa", {}], [SAVED, "savings", "Pebble Savings", {}], [TFSA, "savings", "Pebble TFSA", {}], [SHUT, "chequing", "Old Pebble", { closed: true }]] as const)
    assert.ok(store.add("account", BOOK, { id, kind, name, currency: "CAD", ...more }).ok);
  for (const { on = "2026-06-15", for: amount = -5000, what, category, account = BANK, more } of lines)
    assert.ok(store.add("txn", groupOf(account), { id: idOf(n++), account, posted: on, amount, description: what, ...(category ? { category } : {}), ...more }).ok, what);
  return store;
}
const of = (store: Store, year = "2026"): TaxTime | null => taxTimeOf(store, year, TODAY);
/** Each line found: what it is for, a question mark where it is only offered. */
const taken = (time: TaxTime | null): Record<string, string> => Object.fromEntries((time?.groups ?? []).flatMap((g) => g.lines.map((l) => [l.txn.description, g.kind + (l.counted ? "" : "?")])));
const sum = (time: TaxTime | null, kind: TaxKind): number => time?.groups.find((g) => g.kind === kind)?.sums[0]?.amount ?? 0;

test("the days that matter: sixty days into the next year for an RRSP, the end of April for the return, a weekend's on the Monday", () => {
  assert.deepEqual(["2023", "2024", "2025", "2026"].map(rrspBy), ["2024-02-29", "2025-03-03", "2026-03-02", "2027-03-01"]);
  assert.deepEqual([rrspFrom("2026"), rrspFrom("2025")], ["2026-03-03", "2025-03-04"]);
  assert.deepEqual(["2021", "2025", "2026", "2027"].map((year) => fileBy(year)), ["2022-05-02", "2026-04-30", "2027-04-30", "2028-05-01"]);
  // (the fifteenth of June for a business; a Saturday in 2024, a Sunday in 2025)
  assert.deepEqual(["2023", "2024", "2026"].map((year) => fileBy(year, true)), ["2024-06-17", "2025-06-16", "2027-06-15"]);
  assert.deepEqual(["2027-01-31", "2027-02-01", "2027-04-30", "2027-05-01", "2026-12-31"].map(taxSeason), [null, "2026", "2026", null, null]);
});

test("every kind has its line of the return, and the two figures that change by the year are there for the year being filed", () => {
  for (const kind of TAX_KINDS) assert.match(TAX_LINE[kind], /^(?:\d{5}|BC479)$/);
  assert.ok(MEDICAL_FROM["2026"] && RENTER_TO["2026"]);
});

test("what its words leave no doubt of is counted; what may be something else is offered; the rest is not there", async () => {
  const store = await book(
    { what: "FERNBANK DENTAL CENTRE" }, { what: "OTTERLY OPTICAL" }, { what: "MOSSGATE PHYSIO" }, { what: "FERNPETAL PHARMACY" }, { what: "蕨瓣药房" , category: "health" }, { what: "STONESTEP FITNESS" }, { what: "云杉瑜伽", category: "health" },
    { what: "QUILL HOSPITAL FOUNDATION DONATION", category: "gifts" }, { what: "麦垛慈善捐款" }, { what: "TULLEKNOT FLORIST" }, { what: "GOFUNDME OTTER" },
    { what: "PEARBELL DAYCARE SOCIETY" }, { what: "HAYBALE SUMMER CAMP", category: "family" }, { what: "小灯幼儿园", category: "family" }, { what: "TOYBARN", category: "family" },
    { what: "LANTERN UNIVERSITY", for: -520000 }, { what: "LANTERN UNIVERSITY BOOKSTORE", category: "education" }, { what: "WHISKER DRIVING SCHOOL" }, { what: "LANTERN TUITION FEE", for: -100000 },
    { what: "MOONBURROW RENT", for: -175000 }, { what: "LOCKER RENT", for: -9000, category: "housing" }, { what: "TIDEPOOL STRATA FEES", for: -42000 }, { what: "E-TRANSFER SENT OTTO BRAMBLE", for: -160000, category: "housing" }, { what: "MORTGAGE PAYMENT", for: -250000 },
    { what: "RRSP CONTRIBUTION QUILL", for: -300000 }, { what: "RRSP LOAN PAYMENT", for: -20000 }, { what: "FHSA DEPOSIT QUILL", for: -800000 }, { what: "QUILLTRADE", for: -50000, category: "investing" },
    { what: "BURLEY OTTER MOVERS", for: -90000 }, { what: "UNION DUES LOCAL 12" }, { what: "CANADA REVENUE AGENCY", for: -80000 }, { what: "PROPERTY TAX", for: -300000 },
    { what: "PEBBLE SUSHI" }, { what: "HAYBALE MARKET" },
  );
  assert.deepEqual(taken(of(store)), {
    "MOONBURROW RENT": "rent", "E-TRANSFER SENT OTTO BRAMBLE": "rent",
    "FERNBANK DENTAL CENTRE": "medical", "OTTERLY OPTICAL": "medical", "MOSSGATE PHYSIO": "medical", "FERNPETAL PHARMACY": "medical?", "蕨瓣药房": "medical?",
    "PEARBELL DAYCARE SOCIETY": "childcare", "HAYBALE SUMMER CAMP": "childcare?", "小灯幼儿园": "childcare",
    "LANTERN UNIVERSITY": "tuition", "LANTERN TUITION FEE": "tuition",
    "QUILL HOSPITAL FOUNDATION DONATION": "donations", "麦垛慈善捐款": "donations", "GOFUNDME OTTER": "donations?",
    "RRSP CONTRIBUTION QUILL": "rrsp", "QUILLTRADE": "rrsp?", "FHSA DEPOSIT QUILL": "fhsa", "BURLEY OTTER MOVERS": "moving?", "UNION DUES LOCAL 12": "dues", "CANADA REVENUE AGENCY": "paid",
  });
});

test("what came back is taken off: a refund, and what an insurer paid", async () => {
  const store = await book(
    { what: "FERNBANK DENTAL", for: -42000 }, { what: "FERNBANK DENTAL", for: 2000, on: "2026-07-01" }, { what: "SUN LIFE CLAIM", for: 25000 }, { what: "SUN LIFE PAYOUT", for: 900000 }, { what: "GREEN SHIELD", for: -6000, category: "insurance" }, { what: "OTTER AUTO INSURANCE", for: -12000 },
  );
  const time = of(store)!;
  assert.deepEqual([sum(time, "medical"), taken(time)["SUN LIFE PAYOUT"], taken(time)["GREEN SHIELD"], taken(time)["OTTER AUTO INSURANCE"]], [42000 - 2000 - 25000 + 6000, "medical?", "medical", undefined]);
});

test("a friend's part of what is counted comes off it: half of the rent of a home that is shared (ACC-10)", async () => {
  const store = await book(
    { what: "MOONBURROW RENT", on: "2026-06-01", for: -175000 }, { what: "E-TRANSFER FROM ODA BRINDLE", on: "2026-06-02", for: 87500 }, { what: "E-TRANSFER FROM MIRA FERNSBY", on: "2026-06-03", for: 2500 },
    { what: "MOONBURROW RENT 12", on: "2026-12-31", for: -175000 }, { what: "E-TRANSFER FROM PIPPIN THISTLE", on: "2027-01-01", for: 87500 }, { what: "PEBBLE SUSHI", on: "2026-06-02" },
  );
  const line = (words: string) => txns(store).find((t) => t.description.includes(words))!.id, listed = () => of(store)!.groups.find((g) => g.kind === "rent")!.lines;
  for (const [who, what] of [["ODA", "MOONBURROW RENT"], ["MIRA", "PEBBLE SUSHI"], ["PIPPIN", "MOONBURROW RENT 12"]] as const)
    assert.ok(payBack(store, line(who), txns(store).find((t) => t.description === what)!.id).ok);
  assert.deepEqual(taken(of(store)), { "MOONBURROW RENT": "rent", "E-TRANSFER FROM ODA BRINDLE": "rent", "MOONBURROW RENT 12": "rent" }, "what came in January is not of this year");
  assert.equal(sum(of(store), "rent"), 262500);
  // it goes with the rent, and can be left out by itself
  const rent = () => listed().find((l) => l.txn.description === "MOONBURROW RENT")!, half = () => listed().find((l) => l.txn.description.includes("ODA"))!;
  assert.ok(countIt(store, half(), "rent", false));
  assert.deepEqual([half().counted, sum(of(store), "rent")], [false, 350000]);
  assert.ok(countIt(store, half(), "rent", true));
  assert.equal(txns(store).find((t) => t.id === line("ODA"))!.tax, undefined);
  assert.ok(countIt(store, rent(), "rent", false));
  assert.deepEqual([half().counted, sum(of(store), "rent")], [false, 175000]);
});

test("the person has the last word, and saying what would be so anyway keeps nothing", async () => {
  const store = await book({ what: "FERNPETAL PHARMACY", for: -3000 }, { what: "FERNBANK DENTAL", for: -20000 });
  const line = (what: string) => of(store)!.groups[0]!.lines.find((l) => l.txn.description === what)!, said = (what: string) => txns(store).find((t) => t.description === what)!.tax;
  assert.deepEqual([sum(of(store), "medical"), of(store)!.groups[0]!.n, of(store)!.groups[0]!.offered], [20000, 1, 1]);
  assert.ok(countIt(store, line("FERNPETAL PHARMACY"), "medical", true) && countIt(store, line("FERNBANK DENTAL"), "medical", false));
  assert.deepEqual([sum(of(store), "medical"), said("FERNPETAL PHARMACY"), said("FERNBANK DENTAL")], [3000, "medical", "no"]);
  assert.ok(countIt(store, line("FERNPETAL PHARMACY"), "medical", false) && countIt(store, line("FERNBANK DENTAL"), "medical", true));
  assert.deepEqual([sum(of(store), "medical"), said("FERNPETAL PHARMACY"), said("FERNBANK DENTAL")], [20000, undefined, undefined]);
  // (one that was never found can be put in, and what is not a kind says nothing)
  const more = await book({ what: "HEDGE WITCH CLINICAL NOTES", more: { tax: "medical" } }, { what: "PEBBLE SUSHI", more: { tax: "no" } }, { what: "OTTER TAXI", more: { tax: "something newer" } });
  assert.deepEqual(taken(of(more)), { "HEDGE WITCH CLINICAL NOTES": "medical" });
});

test("a year is its own twelve months, by the day a payment was made; an RRSP's runs sixty days on, and begins where the last one ended", async () => {
  const store = await book(
    { what: "A DENTAL", on: "2025-12-31" }, { what: "B DENTAL", on: "2026-01-01" }, { what: "C DENTAL", on: "2026-12-31" }, { what: "D DENTAL", on: "2027-01-01" }, { what: "E DENTAL", on: "2027-01-02", more: { date: "2026-12-31" } },
    { what: "RRSP A", on: "2026-03-02" }, { what: "RRSP B", on: "2026-03-03" }, { what: "RRSP C", on: "2027-02-05" }, { what: "FHSA A", on: "2027-01-05" }, { what: "FHSA B", on: "2026-01-05" },
  );
  assert.deepEqual(Object.keys(taken(of(store))).sort(), ["B DENTAL", "C DENTAL", "E DENTAL", "FHSA B", "RRSP B", "RRSP C"]);
  assert.deepEqual(Object.keys(taken(of(store, "2025"))).sort(), ["A DENTAL", "RRSP A"]);
});

test("interest is reported, but not inside a registered account, nor what a card charged; a slip is expected from fifty dollars", async () => {
  const store = await book(
    { what: "INTEREST PAID", for: 4100, account: SAVED }, { what: "INTEREST EARNED", for: 1900, account: SAVED }, { what: "CREDIT INTEREST", for: 300, account: BANK }, { what: "INTEREST PAID A", for: 9000, account: TFSA, category: "interest" }, { what: "INTEREST CHARGES", for: -2500, account: CARD },
  );
  const time = of(store)!;
  assert.deepEqual([sum(time, "interest"), time.groups.map((g) => g.kind), time.slips], [6300, ["interest"], [{ slip: "T5", from: ["Pebble Savings"] }]]);
});

test("the slips to expect, and from whom", async () => {
  const store = await book(
    { what: "CLOUDPEBBLE PAYROLL", for: 245000 }, { what: "CLOUDPEBBLE PAYROLL", for: 245000, on: "2026-07-15" }, { what: "KESTREL FOODS PAYROLL", for: 90000 }, { what: "CANADA EI", for: 120000 }, { what: "CANADA CPP", for: 80000 },
    { what: "LANTERN UNIVERSITY", for: -520000 }, { what: "FHSA QUILL", for: -100000 }, { what: "RRSP QUILL", for: -100000 }, { what: "MOONBURROW RENT", for: -175000 }, { what: "PEARBELL DAYCARE" }, { what: "OTTER CHARITY" },
  );
  const slips = of(store)!.slips;
  assert.deepEqual(slips.map((s) => s.slip), ["T4", "T4E", "T4A(P)", "T2202", "T4FHSA", "rrsp", "donations", "childcare", "landlord"]);
  assert.equal(slips[0]!.from.length, 2);
  assert.match(slips[0]!.from.join(), /cloudpebble/i);
  // (pay alone is something to say)
  assert.deepEqual(of(await book({ what: "CLOUDPEBBLE PAYROLL", for: 245000 }))?.groups, []);
});

test("a line divided by the person counts for its part; a closed account and another currency's sums stay apart", async () => {
  const store = await book(
    { what: "HAYBALE SUPERSTORE", for: -10000, more: { splits: [{ category: "groceries", amount: -7000 }, { category: "health", amount: -3000 }] } },
    { what: "FERNBANK DENTAL", for: -8000, account: SHUT },
  );
  assert.deepEqual([sum(of(store), "medical"), of(store)!.groups.length], [3000, 1]);
  assert.ok(store.add("account", BOOK, { id: idOf(9), kind: "credit", name: "Dollar Card", currency: "USD" }).ok);
  assert.ok(store.add("txn", groupOf(idOf(9)), { id: idOf(n++), account: idOf(9), posted: "2026-05-05", amount: -2000, description: "BORDER DENTAL" }).ok);
  assert.deepEqual(of(store)!.groups[0]!.sums.map((s) => [s.currency, s.amount]).sort(), [["CAD", 3000], ["USD", 2000]]);
});

test("nothing found, nothing said", async () => {
  assert.equal(of(await book({ what: "PEBBLE SUSHI" })), null);
  assert.equal(of(await book()), null);
});

test("the table to hand on: what is counted and no more, each kind's sum under it, and no formula", async () => {
  const store = await book({ what: "=FERNBANK DENTAL", for: -42050, on: "2026-03-04", more: { note: "crown, upper left" } }, { what: "MOSSGATE PHYSIO", for: -9000, on: "2026-02-03" }, { what: "FERNPETAL PHARMACY", for: -3000 });
  const csv = taxCsv(of(store)!, "en", (kind) => kind.toUpperCase(), () => "Pebble Chequing");
  const rows = csv.replace(/^\uFEFF/, "").trimEnd().split("\r\n");
  assert.deepEqual(rows.length, 4);
  assert.match(rows[1]!, /^MEDICAL,33099,2026-02-03,[^,]+,MOSSGATE PHYSIO,90\.00,CAD,Pebble Chequing,$/);
  assert.match(rows[2]!, /,'=FERNBANK DENTAL,420\.50,CAD,Pebble Chequing,"crown, upper left"$/);
  assert.equal(rows[3], "MEDICAL,33099,,Total,,510.50,CAD,,");
});
