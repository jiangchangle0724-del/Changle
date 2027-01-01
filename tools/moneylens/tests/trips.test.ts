/**
 * Trips (trips.ts, whereabouts.ts; ACC-13): found in what the slips say, with nothing to set up; what is no trip is not
 * told as one; and the person's word on it counts. Every name, shop and amount here is invented (SEC-12); towns are real.
 */
import assert from "node:assert/strict";
import test from "node:test";
import { fillDemo } from "../src/app/demo";
import { insightsOf, visibleInsights } from "../src/app/insights";
import { accounts, groupOf } from "../src/app/ledger";
import { openLedger } from "../src/app/relationships";
import { listed } from "../src/app/transactions";
import { countAgain, countFor, noTrip, tripAfterAll, tripsOf, type Trip } from "../src/app/trips";
import { whereOf } from "../src/app/whereabouts";
import { addDays } from "../src/core/dates";
import { newId } from "../src/core/ids";
import { MemoryCache } from "../src/vault/memory";
import type { Store } from "../src/vault/sync";
import { atHome, aYear, AWAY, emptyBook } from "./triphelp";
import { testVault } from "./vaulthelp";

const said = (t: Trip): string => `${t.from.slice(5)} ${t.to.slice(5)} ${t.places.map((p) => p.en).join(", ")}`;
const at = (description: string, more: object = {}): string | undefined => whereOf({ description, ...more } as never)?.area.id;

test("a slip says where the shop is, in the many ways slips do; and a website's or a name's does not", () => {
  const LINES: readonly (readonly [string, string | undefined])[] = [
    ["VELVETSPOON MEAL VANCOUVER BC", "Metro Vancouver"], ["VELVETSPOON MEAL BURNABY BC CA", "Metro Vancouver"], ["SQ *FOGSPOON COFFEE Tofino BC", "Tofino"], ["TST* KELPHOUSE Ucluelet BC", "Tofino"], ["LANTERN GAS C01234 HOPE BC", "Hope"],
    ["SNOWPIPE HOTEL WHISTLER BC CAN", "Whistler"], ["TIDEBELL FISH TOFINOBC", "Tofino"], ["MOSSGATE DINER KELOWNA BC 55421", "Kelowna"], ["REEDWATER INN SALT SPRING ISLAND BC", "Salt Spring Island"], ["GRANARY HALL TORONTO ON", "Greater Toronto"],
    ["GULLPIER CHOWDER SEATTLE WA", "Seattle"], ["GULLPIER CHOWDER SEATTLE WA USA", "Seattle"], ["KOMOREBI NOODLES TOKYO JPN", "Tokyo"], ["KOMOREBI NOODLES KYOTO JP", "Kyoto"], ["LANTERN HOUSE LONDON GBR", "London"], ["LANTERN HOUSE LONDON ON", "London"],
    ["EMBERWICK CAFE PARIS FR", "Paris"], ["JADE KITE DUMPLINGS TAIPEI TWN", "Taipei"], ["QUILLCRATE HOME MONTREAL QC", "Montréal"],
    // the sum in the money that was paid in, after the place
    ["KOMOREBI NOODLES OSAKA JPN FOREIGN CURRENCY 1,200.00 JPY", "Osaka"],
    // (no place is said)
    ["VELVETSPOON MEAL", undefined], ["GLOWCAB RIDE", undefined], ["INTERAC E-TRANSFER FROM JUNIPER FALLOW", undefined], ["TASSELPOUCH SUNDRIES LTD", undefined], ["MOONBURROW RENT", undefined], ["DUSKFOG COFFEE HOUSE", undefined],
  ];
  for (const [line, place] of LINES) assert.equal(at(line), place, line);
  // a town the app does not know is called as its slip calls it; and only the money says the country
  assert.deepEqual(whereOf({ description: "LANTERN GAS WELLSPRINGS BC" } as never), { area: { id: "WELLSPRINGS BC", in: "BC", zh: "", en: "Wellsprings" }, named: false });
  assert.equal(at("KOMOREBI NOODLES", { foreign: { currency: "JPY" } }), "Japan");
  assert.equal(at("GULLPIER CHOWDER", { foreign: { currency: "USD" } }), undefined, "what is paid in US dollars may be a website's");
  // what stands on the line under it counts too
  assert.equal(at("VELVETSPOON MEAL", { memo: "VICTORIA BC" }), "Victoria");
});

test("a year: the six times they were away, where, for how long and what each took; and nothing else", async () => {
  const { store } = await aYear(), trips = tripsOf(store);
  assert.deepEqual(trips.map(said).reverse(), ["02-14 02-15 Whistler", "04-03 04-07 Kelowna, Hope, Merritt, Penticton", "07-03 07-06 Tofino, Port Alberni", "08-15 08-15 Seattle, Tulalip", "09-05 09-12 Tokyo, Kyoto, Osaka", "11-10 11-12 Greater Toronto"]);
  const [toronto, japan, seattle, tofino, okanagan, whistler] = trips as [Trip, Trip, Trip, Trip, Trip, Trip];
  assert.ok(trips.every((t) => t.home?.id === "Metro Vancouver"));
  assert.deepEqual(japan.lands, [{ zh: "日本", en: "Japan" }]);
  assert.equal(tofino.lands, undefined);
  // the room paid for in June is in that very place, the ferry is the way there, and the ride has no town on its slip: all of it
  assert.deepEqual([tofino.sums[0]!.spent, tofino.lines.length, tofino.offered.length], [42000 + 2870 + 6400 + 5100 + 1800 + 9200 + 3400 + 3480, 8, 0]);
  assert.deepEqual(tofino.sums[0]!.days.map((d) => d.spent), [9270, 6900, 12680, 3400], "the room is of no day of it");
  assert.deepEqual(tofino.sums[0]!.shares.map((s) => [s.category, s.amount]), [["travel", 42000], ["dining", 19500], ["transport", 12750]]);
  assert.deepEqual(tofino.stops.map((day) => day.map((a) => a.en)), [["Port Alberni"], ["Tofino"], ["Tofino"], ["Tofino"]]);
  assert.deepEqual([whistler.sums[0]!.spent, okanagan.days, seattle.days, toronto.sums[0]!.spent], [24900, 5, 1, 10900]);
  // the flight's line has the airline's own town: it is asked about, for the trip that needed one
  assert.deepEqual(trips.flatMap((t) => t.offered.map((o) => [t.places[0]!.en, o.txn.description])), [["Tokyo", "KITEWING AIRLINES WINNIPEG MB"]]);
  // the phone and the gym go on at home whoever is away, and are no part of any of them
  assert.ok(!trips.some((t) => t.lines.some((l) => /GLOWTHREAD|FERNSTEP|RUFFLECLOUD/.test(l.txn.description))));
});

test("what is bought on the web, from a town where its company is, is no trip; nor what is charged there every month", async () => {
  const book = await emptyBook(), { store, put } = book;
  atHome(book, "2026-01-02", "2026-12-30");
  for (let m = 1; m <= 12; m++) {
    const month = `2026-${String(m).padStart(2, "0")}`;
    put(`${month}-03`, 4900, "SPROUTBOX MEALS MONTREAL QC", { category: "groceries" });
    put(`${month}-04`, 1900, "MOONMIRROR PLAY SAN FRANCISCO CA", { category: "entertainment" });
    put(`${month}-20`, 2500, "PAYPAL *EMBERWICK BELLEVUE WA", { category: "shopping" });
  }
  // three of them in one week, which looks the most like it
  put("2026-10-05", 5200, "INKWELL BOOKS TORONTO ON", { category: "shopping" }); put("2026-10-06", 8100, "BIRCHLANE OUTFITTERS TORONTO ON", { category: "shopping" }); put("2026-10-07", 3300, "TASSELPOUCH.CA MISSISSAUGA ON", { category: "shopping" });
  assert.deepEqual(tripsOf(store).map(said), []);
});

test("a place gone to week after week is no trip; the same shops on every trip to one place are still signs of being there", async () => {
  const weekly = await emptyBook();
  atHome(weekly, "2026-01-02", "2026-08-30");
  for (let day = "2026-02-07"; day <= "2026-08-29"; day = addDays(day, 7)) { weekly.put(day, 1500, "MOSSGATE DINER SQUAMISH BC", { category: "dining" }); weekly.put(day, 5200, "LANTERN GAS #77 SQUAMISH BC", { category: "transport" }); }
  assert.deepEqual(tripsOf(weekly.store).map(said), []);
  const seldom = await emptyBook();
  atHome(seldom, "2025-01-02", "2026-12-30");
  for (const day of ["2025-02-15", "2025-06-20", "2025-10-11", "2026-02-14", "2026-07-18"]) { seldom.put(day, 1500, "DUSKFOG COFFEE VICTORIA BC", { category: "dining" }); seldom.put(addDays(day, 1), 5200, "LANTERN GAS #77 VICTORIA BC", { category: "transport" }); }
  assert.equal(tripsOf(seldom.store).length, 5);
});

test("somebody who moved has another home from then on; one whose statements name no town has none, and is only seen abroad", async () => {
  const moved = await emptyBook();
  atHome(moved, "2026-01-02", "2026-05-31", [], "TORONTO ON");
  atHome(moved, "2026-06-01", "2026-12-20", [["2026-10-10", "2026-10-12"]]);
  moved.put("2026-10-10", 2500, "MAPLESHADE THAI TORONTO ON", { category: "dining" }); moved.put("2026-10-11", 2700, "GRANARY HALL TORONTO ON", { category: "groceries" }); moved.put("2026-10-12", 1100, "DUSKFOG COFFEE TORONTO ON", { category: "dining" });
  const trips = tripsOf(moved.store).filter((t) => t.from < "2026-05-20" || t.from > "2026-06-15");
  assert.deepEqual(trips.map(said), ["10-10 10-12 Greater Toronto"]);
  assert.equal(trips[0]!.home?.id, "Metro Vancouver");
  const silent = await emptyBook();
  for (let day = "2026-01-02"; day < "2026-06-01"; day = addDays(day, 2)) silent.put(day, 1400, "VELVETSPOON MEAL", { category: "dining" });
  for (const day of ["2026-03-10", "2026-03-11", "2026-03-12"]) { silent.put(day, 900, "KOMOREBI NOODLES TOKYO JPN", { category: "dining" }); silent.put(day, 2000, "MOSSGATE DINER NANAIMO BC", { category: "dining" }); }
  assert.deepEqual(tripsOf(silent.store).map((t) => [said(t), t.home]), [["03-10 03-12 Tokyo", undefined]]);
});

test("the person's word: added, left out, not for this one but for the next, no trip at all; each taken back", async () => {
  const { store } = await aYear();
  const trip = (place: string): Trip => tripsOf(store).find((t) => t.places.some((p) => p.en === place))!;
  // the flight was for Japan: it counts from then on, on no day of it
  const [flight] = trip("Tokyo").offered, before = trip("Tokyo").sums[0]!.spent;
  assert.ok(countFor(store, trip("Tokyo"), flight!, true));
  assert.deepEqual([trip("Tokyo").sums[0]!.spent - before, trip("Tokyo").offered.length, trip("Tokyo").sums[0]!.days[0]!.spent], [134000, 0, 2700]);
  assert.ok(countAgain(store, flight!));
  assert.deepEqual([trip("Tokyo").sums[0]!.spent, trip("Tokyo").offered.length], [before, 1]);
  // it was not for Japan: for the next far one, then; and not for that one either, so it is asked about no more
  assert.ok(countFor(store, trip("Tokyo"), flight!, false));
  assert.deepEqual([trip("Tokyo").offered.length, trip("Greater Toronto").offered.map((o) => o.txn.id)], [0, [flight!.txn.id]]);
  assert.ok(countFor(store, trip("Greater Toronto"), trip("Greater Toronto").offered[0]!, false));
  assert.deepEqual(tripsOf(store).flatMap((t) => t.offered), []);
  // a line that was not of it
  const ride = trip("Tofino").lines.find((l) => l.txn.description === "GLOWCAB RIDE")!, whole = trip("Tofino").sums[0]!.spent;
  assert.ok(countFor(store, trip("Tofino"), ride, false));
  assert.equal(whole - trip("Tofino").sums[0]!.spent, 3480);
  assert.ok(countAgain(store, ride));
  assert.equal(trip("Tofino").sums[0]!.spent, whole);
  // the line it is known by left out: it is still the same trip, on the same days, and no longer by way of that town
  const first = trip("Tofino").lines.find((l) => l.txn.id === trip("Tofino").id)!;
  assert.equal(first.txn.description, "LANTERN GAS #031 PORT ALBERNI BC");
  assert.ok(countFor(store, trip("Tofino"), first, false));
  assert.deepEqual([whole - trip("Tofino").sums[0]!.spent, trip("Tofino").from, trip("Tofino").places.map((p) => p.en), trip("Tofino").id], [6400, "2026-07-03", ["Tofino"], first.txn.id]);
  // and the last of it: a day less
  assert.ok(countFor(store, trip("Tofino"), trip("Tofino").lines[0]!, false));
  assert.deepEqual([trip("Tofino").to, trip("Tofino").days], ["2026-07-05", 3]);
  // no trip, and one after all
  const id = noTrip(store, trip("Seattle"));
  assert.ok(id !== null && trip("Seattle") === undefined && tripsOf(store).length === 5);
  assert.ok(tripAfterAll(store, id!));
  assert.ok(trip("Seattle"));
});

test("a line whose trip is gone counts as any other; what is filed in parts, or came back, counts as it does elsewhere", async () => {
  const { store, card, put } = await aYear();
  const whistler = (): Trip => tripsOf(store).find((t) => t.places[0]!.en === "Whistler")!, was = whistler().sums[0]!.spent;
  const mixed = put("2026-02-15", 6000, "SPROUTLAMP MARKET WHISTLER BC");
  assert.ok(store.change(mixed, { splits: [{ category: "groceries", amount: -4000 }, { category: "gifts", amount: -2000 }] }).ok);
  assert.ok(store.add("txn", groupOf(card), { id: newId(), account: card, posted: "2026-02-15", amount: 900, description: "FROSTBUN BAKERY WHISTLER BC", category: "dining" }).ok);
  assert.equal(whistler().sums[0]!.spent, was + 6000 - 900);
  assert.deepEqual(whistler().sums[0]!.shares.map((s) => [s.category, s.amount]), [["travel", 18900], ["dining", 5100], ["groceries", 4000], ["gifts", 2000]]);
  // (said to be of a trip that is not there)
  const stray = put("2026-03-10", 700, "VELVETSPOON MEAL VANCOUVER BC", { category: "dining", trip: "nobody-knows-it" });
  assert.ok(!tripsOf(store).some((t) => t.lines.some((l) => l.txn.id === stray)) && tripsOf(store).length === AWAY.length);
});

test("the home tells of a trip for some weeks after it, and says when it is why more was spent", async () => {
  const { store } = await aYear(), on = (day: string) => visibleInsights(store, insightsOf(store, day)).visible;
  const told = on("2026-07-20").find((i) => i.kind === "trip");
  assert.ok(told?.kind === "trip" && told.trip.places[0]!.en === "Tofino" && told.amount === told.trip.sums[0]!.spent);
  assert.ok(!on("2026-10-31").some((i) => i.kind === "trip" && i.trip.places[0]!.en === "Tofino"));
  // (the same finding in the month after it: put away once, it stays away)
  assert.equal(on("2026-08-05").find((i) => i.kind === "trip")!.id, told.id);
  const more = on("2026-07-20").find((i) => i.kind === "rise" && i.category === "dining");
  if (more?.kind === "rise") assert.equal(more.away?.trip.places[0]!.en, "Tofino");
});

test("the demo has two trips, whatever day it is opened", async () => {
  for (const today of ["2026-12-26", "2027-01-01", "2027-02-28", "2027-05-31", "2027-08-15", "2028-02-29"]) {
    const store: Store = await openLedger(await testVault(), new MemoryCache());
    fillDemo(store, today);
    const trips = tripsOf(store);
    assert.deepEqual(trips.map((t) => [t.places.map((p) => p.en), t.days, t.sums[0]!.spent, t.offered.length]), [[["Tofino", "Port Alberni"], 3, 68325, 1], [["Whistler"], 2, 11530, 0]], today);
    assert.ok(listed(store, { search: "WAVELOFT" }).total === 1 && accounts(store).length === 3);
  }
});
