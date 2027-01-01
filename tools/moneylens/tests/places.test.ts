/**
 * The shops in the cities' own lists (src/core/places.ts; made by scripts/places): what a name is compared as, the file
 * and its look-up, which lines they file and which they leave alone, and that they come later than the rest. The
 * restaurants and shops named here are public places in Vancouver, New Westminster, Langley, Calgary and Toronto, as their
 * cities list them.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { shorter, signs, tally, told } from "../scripts/places/build";
import { SOURCES } from "../scripts/places/sources";
import { HINTS } from "../src/app/hints";
import { bookOf, goByPlaces, groupOf, txns } from "../src/app/ledger";
import { bringPlaces } from "../src/app/local";
import { openLedger } from "../src/app/relationships";
import { DICTIONARY, WORDS } from "../src/app/shops";
import { suggest } from "../src/app/suggest";
import { taxTimeOf } from "../src/app/taxtime";
import { CATEGORIES, classify, guessFor, writtenMerchant, type Book, type Classifiable } from "../src/core/classify";
import { newId } from "../src/core/ids";
import { beginningOf, KINDS, markOf, namesIn, packedPlaces, placesOf, plainName } from "../src/core/places";
import { tidyName } from "../src/core/tidyname";
import { MemoryCache } from "../src/vault/memory";
import { testVault } from "./vaulthelp";

// (i18n marks the document's language as it is loaded)
Object.assign(globalThis, { document: { documentElement: { lang: "" } } });
const { setLang, t } = await import("../web/app/i18n");
const FILE = new Uint8Array(readFileSync(new URL("../src/app/places.bin", import.meta.url)));
const book: Book = { categories: CATEGORIES, rules: [], aliases: [], dictionary: DICTIONARY, words: WORDS, hints: HINTS, places: placesOf(FILE) };
const line = (description: string, amount = -2450): Classifiable => ({ account: "a", amount, description });
const filed = (description: string, amount?: number): string | null => classify(line(description, amount), book).category;

test("a name is compared without its spaces and marks, THE, AND, and what a company's ends with", () => {
  for (const same of [["THE SALT STRAW", "SALT AND STRAW", "SALT STRAW CO", "SALT STRAW LTD"], ["KIN S FARM MARKET", "KINS FARM MARKET INC"], ["7 ELEVEN", "7ELEVEN"]]) assert.equal(new Set(same.map((n) => plainName(n.split(" ")))).size, 1, same.join());
  assert.equal(plainName(["THE"]), "THE");
  assert.equal(beginningOf("RUSTICLLAMACO"), "~RUSTICLLAMACO");
  assert.equal(beginningOf("RUSTICLLAMACOFFEEBAR"), "~RUSTICLLAMACO");
  assert.equal(beginningOf("RUSTICLLAMA"), undefined);
});

test("what a line's shop may be called: all it names, then without where it is, and the province it says", () => {
  assert.deepEqual(namesIn({ description: "SQ *NOOK KITS VANCOUVER BC" }), { names: [["NOOK", "KITS", "VANCOUVER", "BC"], ["NOOK", "KITS", "VANCOUVER"], ["NOOK", "KITS"], ["NOOK"]], part: "BC" });
  assert.deepEqual(namesIn({ description: "POS PURCHASE TST* STRAIGHT & MARROW #2" }).names.at(-1), ["STRAIGHT", "MARROW"]);
  assert.equal(namesIn({ description: "HAVEN SOOKE BCCA" }).part, "BC");
  for (const nowhere of ["VANCOUVER BC", "MAIN STREET VANCOUVER BC", "POS PURCHASE"]) assert.deepEqual(namesIn({ description: nowhere }).names.filter((n) => !["PURCHASE", "POS"].includes(n[0]!)), [], nowhere);
});

test("the file, taken apart, says of each of its names what was put in, and of no other", () => {
  let seed = 7;
  const next = (): number => (seed = (seed * 1103515245 + 12345) % 2147483648) % 1073741824;
  const marks = (n: number): number[] => [...new Set(Array.from({ length: n }, next))].sort((a, b) => a - b);
  const named = (names: string[]): number[] => names.map((n) => markOf(plainName(n.split(" ")))).sort((a, b) => a - b);
  const groups = [{ kind: "dining", parts: 1, sure: true, marks: named(["NOOK", "ASK FOR LUIGI", "PEPPERGRASS KITCHEN"]) }, { kind: "shopping", parts: 1, sure: false, marks: named(["WELK S GENERAL STORE"]) },
    { kind: "transport", parts: 6, sure: true, marks: [...marks(3000), ...named(["HARBOUR AUTO"])].sort((a, b) => a - b) }, { kind: "education", parts: 2, sure: true, marks: [0, 1, 2, 1073741823] }];
  const found = placesOf(packedPlaces(groups)), say = (d: string, card = true, amount = -500) => found({ account: "a", amount, description: d }, card);
  assert.deepEqual(say("SQ *NOOK VANCOUVER BC"), { kind: "dining", sure: true, by: "NOOK" });
  assert.deepEqual(say("WELK'S GENERAL STORE"), { kind: "shopping", sure: false, by: "WELK S GENERAL STORE" });
  assert.deepEqual(say("HARBOUR AUTO CALGARY AB")?.kind, "transport");
  // in another part of the country it is another shop; and where no city is asked, nothing is known
  for (const other of ["NOOK TORONTO ON", "NOOK HALIFAX NS", "HARBOUR AUTO VANCOUVER BC", "NOOK AND CRANNY STORAGE", "ASK FOR", "NOO", "E-TRANSFER SENT NOOK"]) assert.equal(say(other), undefined, other);
  // money that comes in is a purchase given back only on a card
  assert.equal(say("NOOK VANCOUVER BC", false, 500), undefined);
  assert.equal(say("NOOK VANCOUVER BC", true, 500)?.kind, "dining");
  for (const bad of [Uint8Array.of(2, 0), packedPlaces(groups).subarray(0, 900)]) assert.throws(() => placesOf(bad), /places/);
  assert.throws(() => packedPlaces([{ kind: "dining", parts: 1, sure: true, marks: [5, 5] }]), /order/);
});

/** Lines as slips print them, and what each was spent on. */
const SHOPS: Record<string, string[]> = {
  dining: ["THE ACORN VANCOUVER BC", "TST* FETS WHISKEY KITCHEN VANCOUVER BC", "SQ *JETHRO'S FINE GRUB Vancouver BC", "BON'S OFF BROADWAY VANCOUVER BC", "FALAFAL KING VANCOUVER BC", "RAISU VANCOUVER BC", "PUB 340 VANCOUVER BC",
    "HEM 22 VANCOUVER BC", "FRITZ EUROPEAN FRY HOUSE VANCOUVER BC", "CHAU VEGGIE EXPRESS VANCOUVER BC", "THE IRISH HEATHER GASTRO PUB", "JAMBO GRILL VANCOUVER BC", "SIXTH STREET GRILL NEW WESTMINSTER BC", "MURRAYVILLE TOWN PUB LANGLEY BC",
    "CALGARY MOMO HOUSE CALGARY AB", "CLUCK N CLEAVER CALGARY AB", "BAG O' CRAB CALGARY AB", "THE REAL JERK TORONTO ON", "KIN KIN O-KA-NE TORONTO ON", "GERRY'S FAST FOODS TORONTO ON",
    // (the ends of these names were cut off)
    "FRITZ EUROPEAN FRY HOU VANCOUVER BC", "LONGTAIL KITCHEN NEW WESTMINST BC", "SQ *FRITZ EUROPEAN FR"],
  shopping: ["VICTORIA LAMPSHADE SHOP VANCOUVER BC", "BAAAD ANNA'S YARN STORE VANCOUVER BC"],
  groceries: ["WILLOWBROOK PRODUCE LANGLEY BC"],
  transport: ["TOKYO AUTO SALES & SERVICE VANCOUVER BC", "GERMAN CAR SPECIALIST CALGARY AB"],
  health: ["REMEDY'S RX #298 LANGLEY BC"],
};
test("shops whose names say nothing of what they sell are filed by their city's list, as slips print them", () => {
  for (const [kind, lines] of Object.entries(SHOPS)) for (const said of lines) {
    const by = classify(line(said), book);
    assert.deepEqual([by.category, by.source], [kind, "list"], said);
    assert.equal(classify(line(said), { ...book, places: undefined }).category, null, `${said}: known without the list`);
  }
  assert.equal(classify(line("THE ACORN VANCOUVER BC"), book).by, "THE ACORN");
});

test("a town whose name a slip cut at its thirteenth letter is where the shop is, and no part of its name", () => {
  for (const [said, name] of [["QUILLFEATHER TOYS NEW WESTMINST BC", "QUILLFEATHER TOYS"], ["SQ *QUILLFEATHER NORTH VANCOUV BC", "QUILLFEATHER"], ["QUILLFEATHER WEST VANCOUVE", "QUILLFEATHER"], ["QUILLFEATHER PORT COQUITLA BC", "QUILLFEATHER"]] as const) assert.deepEqual([writtenMerchant(said), tidyName(said).toUpperCase()], [name, name]);
  assert.equal(classify(line("LONGTAIL KITCHEN NEW WESTMINST BC"), book).by, "LONGTAIL KITCHEN");
});

test("in another part of the country, or over the border, it is another shop of the same name", () => {
  for (const other of ["THE ACORN TORONTO ON", "THE ACORN HALIFAX NS", "THE ACORN SEATTLE WA", "THE ACORN OAKLAND CA", "THE REAL JERK VANCOUVER BC"]) assert.deepEqual([filed(other), guessFor(line(other), book)], [null, null], other);
  for (const here of ["THE ACORN VANCOUVER CA", "THE ACORN NEW WESTMINSTER CA", "THE ACORN VANCOUVER BCCA", "THE ACORN VANCOUVER BC CA", "THE ACORN VANCOUVER"]) assert.equal(filed(here), "dining", here);
});

test("one word with nothing that says where it is, and what is paid on a website, is only offered", () => {
  for (const said of ["RAISU", "PAYPAL *RAISU", "PAYPAL *FALAFAL KING"]) assert.deepEqual([filed(said), guessFor(line(said), book)?.category], [null, "dining"], said);
  assert.equal(filed("SQ *RAISU"), "dining");
});

test("the person's own word, the app's own list and the words that say what a place is come first", () => {
  const was = "THE ACORN VANCOUVER BC";
  assert.equal(classify(line(was), { ...book, rules: [{ id: "r", category: "gifts", text: "ACORN" }] }).category, "gifts");
  assert.equal(classify({ ...line(was), category: "travel" }, book).category, "travel");
  assert.equal(filed("ROGERS ARENA VANCOUVER BC"), "entertainment");
  assert.equal(filed("LANGARA COLLEGE VANCOUVER BC"), "education");
  // (people file a van they rented each their own way: the app knows its name and asks, and the list only offers)
  assert.deepEqual([filed("U-HAUL VANCOUVER BC"), guessFor(line("U-HAUL VANCOUVER BC"), { ...book, hints: [] })?.category], [null, "transport"]);
  // and money sent to a person is never a shop's, nor what one of them pays
  for (const sent of ["E-TRANSFER SENT RAISU", "INTERAC E-TRANSFER SENT TO FALAFAL KING"]) assert.deepEqual([filed(sent), guessFor(line(sent), book)], [null, null], sent);
  assert.equal(filed(was, 120000), null, "a cook's pay");
});

test("what is not sure is offered, and files nothing", () => {
  const one = { ...book, places: placesOf(packedPlaces([{ kind: "shopping", parts: 1, sure: false, marks: [markOf("WELKSMISCELLANY")] }])) }, t = line("WELK'S MISCELLANY VANCOUVER BC");
  assert.equal(classify(t, one).category, null);
  assert.deepEqual(guessFor(t, one), { category: "shopping", by: "WELK S MISCELLANY", listed: true });
});

test("they come after the book is open: the same lines are filed then, and the guesses are asked again", async () => {
  const store = await openLedger(await testVault(), new MemoryCache()), account = newId();
  assert.ok(store.add("account", "profile", { id: account, kind: "credit", name: "Card", currency: "CAD" }).ok);
  assert.ok(store.add("txn", groupOf(account), { id: newId(), account, posted: "2026-12-03", amount: -3200, description: "PEPPERGRASS & SONS VANCOUVER BC" }).ok);
  assert.ok(store.add("txn", groupOf(account), { id: newId(), account, posted: "2026-12-04", amount: -3200, description: "WELK'S MISCELLANY VANCOUVER BC" }).ok);
  const kinds = (): (string | null)[] => txns(store).sort((a, b) => (a.posted < b.posted ? -1 : 1)).map((t) => classify(t, bookOf(store)).category), guess = (): string | undefined => suggest(txns(store).find((t) => t.posted === "2026-12-04")!, store)[0]?.category;
  assert.deepEqual([kinds(), guess()], [[null, null], undefined]);
  const g = globalThis as unknown as { PLACES?: string; fetch: typeof fetch }, was = g.fetch;
  g.PLACES = "/assets/places-AAAA1111.bin";
  const file = packedPlaces([{ kind: "dining", parts: 1, sure: true, marks: [markOf("PEPPERGRASSSONS")] }, { kind: "shopping", parts: 1, sure: false, marks: [markOf("WELKSMISCELLANY")] }]);
  try {
    g.fetch = (async () => new Response("gone", { status: 404 })) as typeof fetch;
    await assert.rejects(bringPlaces(), /404/);
    assert.deepEqual(kinds(), [null, null]);
    g.fetch = (async (path: string) => (assert.equal(path, g.PLACES), new Response(Uint8Array.from(file)))) as unknown as typeof fetch;
    assert.equal(await bringPlaces(), true);
  } finally { g.fetch = was; }
  assert.deepEqual([kinds(), guess()], [["dining", null], "shopping"]);
  assert.equal(goByPlaces(bookOf(store).places!), false, "nothing is made again for what was there");
});

test("what a list calls a clinic is offered for the tax list, and counted only when the person says so", async () => {
  const store = await openLedger(await testVault(), new MemoryCache()), account = newId();
  assert.ok(store.add("account", "profile", { id: account, kind: "credit", name: "Card", currency: "CAD" }).ok);
  for (const [posted, description] of [["2026-05-04", "PROGRESSION CLINIC VANCOUVER BC"], ["2026-05-05", "SMITH DENTAL VANCOUVER BC"]] as const) assert.ok(store.add("txn", groupOf(account), { id: newId(), account, posted, amount: -9000, description }).ok);
  goByPlaces(book.places!);
  const medical = taxTimeOf(store, "2026", "2027-01-02")?.groups.find((g) => g.kind === "medical");
  assert.deepEqual(medical?.lines.map((l) => [l.txn.description.split(" ")[0], l.sure, l.counted]).sort(), [["PROGRESSION", false, false], ["SMITH", true, true]]);
});

test("the names a licence gives: without numbers, brackets and the part of town; and what two lists say of one", () => {
  assert.deepEqual(signs("FRESHSLICE #12 - Kerrisdale (2019)"), ["FRESHSLICE - Kerrisdale", "FRESHSLICE"]);
  assert.deepEqual(signs("FISHIN HOLE (THE)"), ["FISHIN HOLE"]);
  assert.deepEqual(signs("Harbour Grill/Harbour Catering"), ["Harbour Grill", "Harbour Catering"]);
  assert.deepEqual(shorter("KOSOO KOREAN RESTAURANT".split(" ")), { words: ["KOSOO"], sure: false });
  assert.deepEqual(shorter("HARBOUR LANTERN SEAFOOD RESTAURANT".split(" ")), { words: ["HARBOUR", "LANTERN"], sure: true });
  assert.equal(shorter("THE CAFE".split(" ")), null);
  const row = (name: string, kind: string, sure: boolean, from: string, part: "BC" | "AB" | "ON" = "BC") => ({ name, kind, sure, from, part });
  const say = (...rows: ReturnType<typeof row>[]) => { const all = tally(rows); return told(all.get("PEPPERGRASS")!); };
  assert.deepEqual(say(row("Peppergrass", "dining", true, "a"), row("PEPPERGRASS LTD", "shopping", false, "b")), { kind: "dining", sure: true, parts: 1 });
  assert.deepEqual(say(row("Peppergrass", "dining", true, "a"), row("Peppergrass", "dining", true, "b", "ON")), { kind: "dining", sure: true, parts: 5 });
  assert.equal(say(row("Peppergrass", "dining", true, "a"), row("Peppergrass", "transport", true, "b")), null);
});

test("every city whose list is used is named on the page of rules and names, and its licence in the notices, in the words it asks for", () => {
  const notices = readFileSync(new URL("../web/app/licences/places.txt", import.meta.url), "utf8"), towns = [...new Set(SOURCES.map((s) => s.from.replace(/^(?:City|Township) of /, "").replace(/,.*/, "")))];
  for (const { licence, from } of SOURCES) assert.ok(notices.includes(`Contains information licensed under the ${licence.replace("–", "-")}.\n`), from);
  setLang("en");
  for (const town of towns) assert.ok(t("placesNote").includes(town), town);
  assert.match(t("placesNote"), /seven cities/);
  setLang("zh");
  assert.match(t("placesNote"), /七个城市/);
  assert.deepEqual([towns.length, t("placesNote").match(/温哥华|本拿比|新西敏|兰里|基洛纳|卡尔加里|多伦多/g)?.length], [7, 7]);
});

test("the file is small, and has what it should: every kind, and the three parts of the country", () => {
  assert.ok(FILE.length < 100_000, `${FILE.length} bytes`);
  const kinds = new Set<string>();
  for (let g = 0, at = 2; g < FILE[1]!; g++, at += 7) kinds.add(KINDS[FILE[at]!]!);
  assert.deepEqual([...kinds].sort(), [...KINDS].sort());
});
