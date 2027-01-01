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
import { goBy } from "../src/app/onemoney";
import { countAgain, countFor, noTrip, tripAfterAll, tripsOf, type Trip } from "../src/app/trips";
import { whereOf } from "../src/app/whereabouts";
import { addDays } from "../src/core/dates";
import { newId } from "../src/core/ids";
import { RateTable } from "../src/core/rates";
import { MemoryCache } from "../src/vault/memory";
import type { Store } from "../src/vault/sync";
import { atHome, aYear, AWAY, emptyBook, inChinaFor, withAlipay } from "./triphelp";
import { testVault } from "./vaulthelp";

(globalThis as { document?: unknown }).document ??= { documentElement: {} };
const { setLang } = await import("../web/app/i18n"), { insightText } = await import("../web/app/ui/Insights"), { whenText } = await import("../web/app/ui/TripKeep");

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
  // parked and charged by an app in one week, and a ferry and a campsite booked from the province's capital on one day
  for (const day of ["2026-08-03", "2026-08-05", "2026-08-07"]) { put(day, 900, "FLO QUEBEC QC", { category: "transport" }); put(day, 600, "HONKMOBILE TORONTO ON", { category: "transport" }); }
  put("2026-05-04", 7200, "BC FERRIES VICTORIA BC", { category: "transport" }); put("2026-05-04", 7000, "BC PARKS VICTORIA BC", { category: "travel" });
  for (const day of ["2026-06-02", "2026-06-03", "2026-06-05"]) put(day, 1500, "MOSSGATE EV POWER OTTAWA ON", { category: "transport" });
  // three of them in one week, which looks the most like it
  put("2026-10-05", 5200, "INKWELL BOOKS TORONTO ON", { category: "shopping" }); put("2026-10-06", 8100, "BIRCHLANE OUTFITTERS TORONTO ON", { category: "shopping" }); put("2026-10-07", 3300, "TASSELPOUCH.CA MISSISSAUGA ON", { category: "shopping" });
  assert.deepEqual(tripsOf(store).map(said), []);
});

test("a web shop's line in the days of a trip is no part of it, and its town no place of it; the next country is", async () => {
  const { store, put } = await aYear(), tofino = (): Trip => tripsOf(store).find((t) => t.places[0]!.en === "Tofino")!, was = tofino();
  put("2026-07-05", 4400, "INKWELL BOOKS TORONTO ON", { category: "shopping" }); put("2026-07-06", 5200, "BIRCHLANE OUTFITTERS MONTREAL QC", { category: "shopping" }); put("2026-07-04", 3100, "SPROUTBOX MEALS HONG KONG HKG", { category: "groceries" });
  assert.deepEqual([said(tofino()), tofino().sums[0]!.spent, tripsOf(store).length], [said(was), was.sums[0]!.spent, 6]);
  // from one country straight on to the next is one trip; Europe, said only by its money, is no place beside its own towns
  const far = await emptyBook(), eat = { category: "dining" };
  atHome(far, "2026-06-01", "2026-12-20", [["2026-09-05", "2026-09-12"], ["2026-10-20", "2026-10-22"]]);
  for (const [day, line] of [["05", "KOMOREBI NOODLES TOKYO JPN"], ["06", "HOSHI CURRY TOKYO JPN"], ["08", "PAPERLEAF SWEETS KYOTO JPN"], ["10", "JADE KITE DUMPLINGS TAIPEI TWN"], ["11", "LANTERN HOUSE TEA TAIPEI TWN"], ["12", "FROSTBUN BAKERY TAINAN TWN"]]) far.put(`2026-09-${day}`, 1100, line!, eat);
  for (const [day, line] of [["20", "EMBERWICK CAFE PARIS FRA"], ["21", "VELVETSPOON BISTRO PARIS FRA"], ["22", "FROSTBUN BAKERY PARIS FRA"]]) far.put(`2026-10-${day}`, 1900, line!, eat);
  far.put("2026-10-21", 2500, "GULLPIER MUSEUM", { category: "entertainment", foreign: { currency: "EUR", amount: -1700 } as never });
  assert.deepEqual(tripsOf(far.store).map((t) => [said(t), t.lands?.map((l) => l.en)]), [["10-20 10-22 Paris", ["France"]], ["09-05 09-12 Tokyo, Taipei, Kyoto, Tainan", ["Japan", "Taiwan"]]]);
  assert.equal(tripsOf(far.store)[0]!.sums[0]!.spent, 3 * 1900 + 2500);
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
  const { store, put } = await aYear();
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
  // a ferry that was booked some weeks before is asked about as well
  const ferry = put("2026-06-20", 9100, "BC FERRIES VICTORIA BC", { category: "transport" });
  assert.deepEqual(trip("Tofino").offered.map((o) => o.txn.id), [ferry]);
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
  // dinners by the sea are why more went on eating out; what was spent at home is not
  const book = await emptyBook();
  atHome(book, "2026-01-02", "2026-07-20", [["2026-07-03", "2026-07-06"]]);
  for (const [day, line] of [["2026-07-03", "TIDEBELL FISH HOUSE TOFINO BC"], ["2026-07-04", "KELPHOUSE RESTAURANT TOFINO BC"], ["2026-07-05", "FOGSPOON SUPPER CLUB TOFINO BC"]] as const) book.put(day, 21000, line, { category: "dining" });
  book.put("2026-07-10", 39000, "QUILLCRATE HOME VANCOUVER BC", { category: "shopping" });
  // (a month of some lines is looked at, one of a few is not)
  for (let n = 1; n <= 20; n++) if (n < 3 || n > 6) book.put(`2026-07-${String(n).padStart(2, "0")}`, 300, "PAPERRAIL TRANSIT VANCOUVER BC", { category: "transport" });
  const rises = visibleInsights(book.store, insightsOf(book.store, "2026-07-20")).visible.filter((i) => i.kind === "rise");
  assert.deepEqual(rises.map((i) => (i.kind === "rise" ? [i.category, i.away?.trip.places[0]!.en, i.away?.amount] : [])).sort(), [["dining", "Tofino", 63000], ["shopping", undefined, undefined]]);
  // and how it is said, in both languages
  for (const [lang, trip, rise] of [["zh", "去了托菲诺 Tofino，3 天一共花了 $630.00", "其中 $630.00 是去托菲诺 Tofino 时花的。"], ["en", "Tofino: 3 days away, $630.00 in all", "$630.00 of it was in Tofino."]] as const) {
    setLang(lang);
    const all = insightsOf(book.store, "2026-07-20"), text = (kind: string, category?: string): string => insightText(all.find((i) => i.kind === kind && (!category || ("category" in i && i.category === category)))!, (id) => id ?? "", "2026-07-20", new Set());
    assert.equal(text("trip"), trip);
    assert.ok(text("rise", "dining").endsWith(rise), text("rise", "dining"));
  }
});

test("weeks in China, where everything is paid with a telephone: known by the days that nothing was eaten at home, and its cities by their metros", async () => {
  const book = await emptyBook(), pay = withAlipay(book);
  atHome(book, "2026-01-02", "2026-08-30", [["2026-05-10", "2026-05-29"]]);
  inChinaFor(pay, "2026-05-10", "2026-05-29", (day) => (day < "2026-05-18" ? "北京地铁" : day < "2026-05-25" ? "上海申通地铁" : "滴滴出行"));
  // a hotel there by card; its flight, and a train that was booked from home
  book.put("2026-05-12", 21000, "MOSSGATE HOTEL BEIJING CHN", { category: "travel" });
  book.put("2026-03-02", 158000, "KITEWING AIRLINES WINNIPEG MB", { category: "travel" });
  const train = pay("2026-05-02", 55300, "铁路12306", { category: "transport" });
  // a noodle shop in Richmond takes it too; and dinner is sent to the parents
  pay("2026-02-07", 9800, "雾灯小馆", { category: "dining" }); pay("2026-02-08", 4200, "雾灯小馆", { category: "dining" }); pay("2026-06-20", 7600, "美团外卖", { category: "dining" });
  const [trip, ...more] = tripsOf(book.store);
  assert.equal(more.length, 0);
  assert.equal(said(trip!), "05-10 05-29 Beijing, Shanghai");
  assert.deepEqual(trip!.lands, [{ zh: "中国", en: "China" }]);
  assert.equal(trip!.lines.length, 20 + 10 + 6 + 1, "what was eaten, ridden and bought, and the hotel; not the gym at home or the web shops");
  assert.deepEqual(trip!.offered.map((o) => o.txn.description), ["KITEWING AIRLINES WINNIPEG MB"]);
  assert.ok(!trip!.lines.some((l) => l.txn.id === train));
  // told in dollars where there are rates to tell it by, with the hotel; each by itself where there are none
  assert.deepEqual(trip!.sums.map((s) => s.currency).sort(), ["CAD", "CNY"]);
  goBy(new RateTable([{ year: 2026, days: ["01-02"], rates: { CNY: [0.2] } }]));
  try {
    const sums = tripsOf(book.store)[0]!.sums, yuan = trip!.sums.find((s) => s.currency === "CNY")!.spent;
    assert.equal(sums.length, 1);
    assert.equal(sums[0]!.currency, "CAD");
    assert.ok(Math.abs(sums[0]!.spent - (21000 + yuan * 0.2)) < 40, "to a cent a line");
  } finally { goBy(null); }
});

test("seven weeks in China with nothing at all on the card at home: its statements are here, and say so", async () => {
  const book = await emptyBook(), pay = withAlipay(book), { store, card } = book;
  const shops = ["VELVETSPOON MEAL", "DUSKFOG COFFEE", "SPROUTLAMP MARKET"];
  for (let day = "2026-01-02", n = 0; day <= "2026-10-30"; day = addDays(day, 2), n++) if (day < "2026-06-28" || day > "2026-08-18") book.put(day, 1500, `${shops[n % 3]} BURNABY BC`, { category: "dining" });
  inChinaFor(pay, "2026-06-30", "2026-08-16", () => "兰州轨道交通");
  assert.deepEqual(tripsOf(store).map(said), [], "nothing says that the card's statements of those weeks are here");
  for (const [from, to] of [["2026-06-13", "2026-07-12"], ["2026-07-13", "2026-08-12"], ["2026-08-13", "2026-09-12"]] as const) store.add("import", groupOf(card), { id: newId(), account: card, at: `${to}T20:00:00.000Z`, from, to, parser: "pdf", added: 0, lines: 0 } as never);
  assert.deepEqual(tripsOf(store).map(said), ["06-30 08-16 Lanzhou"]);
});

test("a telephone at home pays in yuan too: no weeks in China where meals go on at home, where a card's statements are missing, or where a card says Tokyo", async () => {
  // twice a week, all year, at the tables that take it
  const often = await emptyBook(), a = withAlipay(often);
  atHome(often, "2026-01-02", "2026-06-30");
  for (let day = "2026-01-04", n = 0; day < "2026-06-28"; day = addDays(day, 1 + (n++ % 3) * 2)) a(day, 5200, ["雾灯小馆", "云朵面馆"][n % 2]!, { category: "dining" });
  assert.deepEqual(tripsOf(often.store).map(said), []);
  // the card's statements of May and June were not brought in
  const gap = await emptyBook(), b = withAlipay(gap);
  atHome(gap, "2026-01-02", "2026-04-28"); atHome(gap, "2026-07-02", "2026-08-30");
  inChinaFor(b, "2026-05-08", "2026-06-20", () => "滴滴出行");
  assert.deepEqual(tripsOf(gap.store).map(said), []);
  // nor after the last of them
  const late = await emptyBook(), c = withAlipay(late);
  atHome(late, "2026-01-02", "2026-04-28"); inChinaFor(c, "2026-05-02", "2026-05-20", () => "滴滴出行");
  assert.deepEqual(tripsOf(late.store).map(said), []);
  // somebody who has nothing but the app
  const only = await emptyBook(); inChinaFor(withAlipay(only), "2026-01-02", "2026-06-20", () => "北京地铁");
  assert.deepEqual(tripsOf(only.store).map(said), []);
  // a week in Tokyo, and the telephone pays there as well: it is of the trip
  const year = await aYear(), d = withAlipay(year), was = tripsOf(year.store).map(said);
  for (const day of ["2026-09-05", "2026-09-06", "2026-09-07", "2026-09-08", "2026-09-10"]) d(day, 8800, "雾灯小馆", { category: "dining" });
  // (and a dinner for somebody in China, paid from the mountains, is not of those)
  d("2026-02-14", 8800, "云朵面馆", { category: "dining" });
  assert.deepEqual(tripsOf(year.store).map(said), was);
  const has = (id: string): number => tripsOf(year.store).find((t) => t.places.some((p) => p.id === id))!.lines.filter((l) => l.account.wallet).length;
  assert.deepEqual([has("Tokyo"), has("Whistler")], [5, 0]);
});

test("a trip's picture says its days with their year, in either language, over New Year too", () => {
  const plain = (s: string): string => s.replace(/[\u00a0\u202f]/g, " ");
  const CASES = [
    [{ from: "2026-07-03", to: "2026-07-06", days: 4 }, "2026 年 7 月 3 日 – 6 日 · 4 天", "July 3 – 6, 2026 · 4 days"],
    [{ from: "2026-08-30", to: "2026-09-02", days: 4 }, "2026 年 8 月 30 日 – 9 月 2 日 · 4 天", "August 30 – September 2, 2026 · 4 days"],
    [{ from: "2026-08-15", to: "2026-08-15", days: 1 }, "2026 年 8 月 15 日", "August 15, 2026"],
    [{ from: "2026-12-29", to: "2027-01-02", days: 5 }, "2026 年 12 月 29 日 – 1 月 2 日 · 5 天", "December 29, 2026 – January 2, 2027 · 5 days"],
  ] as const;
  try {
    for (const [trip, zh, en] of CASES) { setLang("zh"); assert.equal(plain(whenText(trip)), zh); setLang("en"); assert.equal(plain(whenText(trip)), en); }
  } finally { setLang("zh"); }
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
