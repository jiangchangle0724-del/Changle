// What kind of merchant the bank itself says a line's is (src/core/trade.ts): read from the exports and statements that
// print it, filed by where it leaves no doubt, and filled in for lines saved before it was read. The trades are the card
// networks' and the banks' own words for them; every shop, number and amount is invented (SEC-12).
import assert from "node:assert/strict";
import { test } from "node:test";
import { isPlain, nothingNew, ready, saveTogether, type FoundItem, type Target } from "../src/app/batch";
import { DICTIONARY } from "../src/app/dictionary";
import { maybeTrade } from "../src/app/hints";
import { readFile, type Reading } from "../src/app/importing";
import { accounts, bookOf, imports, txns } from "../src/app/ledger";
import { preview, save } from "../src/app/incoming";
import { choose } from "../src/app/transactions";
import { suggest } from "../src/app/suggest";
import { whose } from "../src/app/whose";
import { readCsvAs } from "../src/core/anycsv";
import { CATEGORIES, classify, type Book } from "../src/core/classify";
import type { CsvLayout, ParsedStatement } from "../src/core/model";
import { readPdfStatement } from "../src/core/pdfstatement";
import { tradeOf } from "../src/core/trade";
import { MemoryCache } from "../src/vault/memory";
import { Store } from "../src/vault/sync";
import { headed } from "./pdflayouts";
import { bytesOf } from "./samples";
import { testVault } from "./vaulthelp";

const today = "2026-12-28", book: Book = { categories: CATEGORIES, rules: [], aliases: [], dictionary: DICTIONARY };
const again = async (text: string, as: { kind: "chequing" | "savings" | "credit"; currency: string; layout?: CsvLayout }): Promise<Reading> => readFile(bytesOf(text), { ...as, today });
const whoseIs = (store: Store) => (statement: ParsedStatement, layout?: CsvLayout): Target => {
  const found = whose(store, statement, layout);
  return found.to === "existing" ? { held: found.account, because: found.because } : { fresh: found.account, because: found.because };
};
const reading = (text: string): Reading & { is: "read" } => {
  const read = readFile(bytesOf(text), { currency: "CAD", today });
  assert.equal(read.is, "read");
  return read as Reading & { is: "read" };
};

/** The card networks' own words for the kinds of merchant there are, their public list, and what each is here. */
const KINDS: Record<string, string> = {
  groceries: "Wholesale Clubs|Grocery Stores, Supermarkets|Freezer and Locker Meat Provisioners|Candy, Nut, and Confectionery Stores|Dairy Products Stores|Bakeries|Miscellaneous Food Stores - Convenience Stores and Specialty Markets",
  dining: "Caterers|Eating Places, Restaurants|Drinking Places (Alcoholic Beverages), Bars, Taverns, Nightclubs and Cocktail Lounges|Fast Food Restaurants",
  transport: "Local/Suburban Commuter Passenger Transportation|Taxicabs and Limousines|Bus Lines|Toll and Bridge Fees|Transportation Services (not elsewhere classified)|Motor Vehicle Supplies and New Parts|Petroleum and Petroleum Products|Car and Truck Dealers (New and Used) Sales, Service, Repairs, Parts, and Leasing|Automotive Tire Stores|Automotive Parts and Accessories Stores|Service Stations (with or without ancillary services)|Automated Fuel Dispensers|Electric Vehicle Charging|Motorcycle Shops and Dealers|Automobile Parking Lots and Garages|Automotive Body Repair Shops|Tire Retreading and Repair Shops|Automotive Paint Shops|Automotive Service Shops (Non-Dealer)|Car Washes|Towing Services",
  travel: "Passenger Railways|Steamship and Cruise Lines|Airlines, Air Carriers|Travel Agencies and Tour Operations|Package Tour Operators|Direct Marketing - Travel-Related Arrangement Services|Hotels, Motels, Resorts|Lodging - Hotels, Motels, Resorts, Central Reservation Services|Trailer Parks and Campgrounds|Car Rental Agencies|Automobile Rental Agency|Motor Home and Recreational Vehicle Rentals",
  utilities: "Telecommunications Equipment including telephone sales|Telecommunication Services|Utilities - Electric, Gas, Water and Sanitary|Fuel Dealers - Fuel Oil, Wood, Coal, and Liquefied Petroleum|Telephone Service/Equipment",
  health: "Ambulance Services|Drugs, Drug Proprietaries, and Druggist Sundries|Drug Stores and Pharmacies|Doctors and Physicians (not elsewhere classified)|Dentists and Orthodontists|Osteopaths|Chiropractors|Optometrists and Ophthalmologists|Opticians, Optical Goods, and Eyeglasses|Podiatrists and Chiropodists|Nursing and Personal Care Facilities|Hospitals|Medical and Dental Laboratories|Medical Services and Health Practitioners (not elsewhere classified)",
  shopping: "Office and Commercial Furniture|Hardware, Equipment, and Supplies|Precious Stones and Metals, Watches and Jewelry|Stationery, Office Supplies, Printing and Writing Paper|Home Supply Warehouse Stores|Lumber and Building Materials Stores|Hardware Stores|Nurseries and Lawn and Garden Supply Stores|Duty Free Stores|Discount Stores|Department Stores|Variety Stores|Miscellaneous General Merchandise|Men's and Boys' Clothing and Accessories Stores|Women's Ready-To-Wear Stores|Children's and Infants' Wear Stores|Family Clothing Stores|Sports and Riding Apparel Stores|Shoe Stores|Furniture, Home Furnishings, and Equipment Stores|Miscellaneous Home Furnishing Specialty Stores|Household Appliance Stores|Electronics Stores|Music Stores - Musical Instruments, Pianos, and Sheet Music|Used Merchandise and Secondhand Stores|Bicycle Shops - Sales and Service|Sporting Goods Stores|Book Stores|Stationery Stores, Office and School Supply Stores|Jewelry Stores, Watches, Clocks, and Silverware Stores|Hobby, Toy, and Game Shops|Camera and Photographic Supply Stores|Luggage and Leather Goods Stores|Sewing, Needlework, Fabric and Piece Goods Stores|Artist's Supply and Craft Shops|Cosmetic Stores|Electric Razor Stores - Sales and Service|Pet Shops, Pet Foods and Supplies Stores|Clothing Rental - Costumes, Uniforms, Formal Wear|Electronics Repair Shops",
  entertainment: "Digital Goods: Games|Government-Owned Lotteries|Betting, including Lottery Tickets, Casino Gaming Chips, Off-Track Betting, and Wagers at Race Tracks|Motion Picture Theaters|Theatrical Producers (except Motion Pictures) and Ticket Agencies|Bands, Orchestras, and Miscellaneous Entertainers (not elsewhere classified)|Billiard and Pool Establishments|Bowling Alleys|Tourist Attractions and Exhibits|Public Golf Courses|Video Game Arcades/Establishments|Amusement Parks, Circuses, Carnivals, and Fortune Tellers|Aquariums, Seaquariums, Dolphinariums, and Zoos|Recreation Services (not elsewhere classified)",
  education: "Elementary and Secondary Schools|Colleges, Universities, Professional Schools, and Junior Colleges|Correspondence Schools|Business and Secretarial Schools|Trade and Vocational Schools|Schools and Educational Services (not elsewhere classified)",
  subscriptions: "Digital Goods: Media, Books, Movies, Music|Digital Goods: Applications (Excludes Games)|Direct Marketing - Continuity/Subscription Merchants", family: "Child Care Services",
  insurance: "Insurance Sales, Underwriting, and Premiums|Direct Marketing - Insurance Services", gifts: "Florists|Charitable and Social Service Organizations|Religious Organizations", taxes: "Tax Payments",
  "health?": "Massage Parlors|Health and Beauty Spas|Membership Clubs (Sports, Recreation, Athletic), Country Clubs, and Private Golf Courses", "education?": "Dance Halls, Studios and Schools", "entertainment?": "Commercial Sports, Professional Sports Clubs, Athletic Fields, and Sports Promoters",
  "subscriptions?": "Cable, Satellite and Other Pay Television and Radio Services|Cable, Satellite, and Other Pay Television/Radio/Streaming Services|Computer Network/Information Services|Computers and Computer Peripheral Equipment and Software|Computer Software Stores|Computer Programming, Data Processing, and Integrated Systems Design Services|Information Retrieval Services",
  "groceries?": "Package Stores - Beer, Wine, and Liquor",
  "housing?": "Landscaping and Horticultural Services|General Contractors - Residential and Commercial|Heating, Plumbing, and Air Conditioning Contractors|Electrical Contractors|Real Estate Agents and Managers - Rentals|Exterminating and Disinfecting Services|Cleaning, Maintenance, and Janitorial Services|Public Warehousing and Storage - Farm Products, Refrigerated Goods, Household Goods, and Storage",
  "shopping?": "Women's Accessory and Specialty Shops|Glass, Paint, and Wallpaper Stores|Floor Covering Stores|Antique Shops - Sales, Repairs, and Restoration Services|Gift, Card, Novelty and Souvenir Shops|Glassware/Crystal Stores|Direct Marketing - Catalog Merchant|Direct Marketing - Other Direct Marketers (not elsewhere classified)|Religious Goods Stores|Stamp and Coin Stores|Tent and Awning Shops|Miscellaneous and Specialty Retail Shops",
  "": "Veterinary Services|Motor Freight Carriers and Trucking - Local and Long Distance, Moving and Storage Companies, and Local Delivery Services|Courier Services|Airports, Flying Fields, and Airport Terminals|Money Transfer|Wire Transfers and Money Orders|Electrical Parts and Equipment|Mobile Home Dealers|Camper, Recreational and Utility Trailer Dealers|Truck and Utility Trailer Rentals|Swimming Pools - Sales and Service|Financial Institutions - Manual Cash Disbursements|Financial Institutions - Merchandise, Services, and Debt Repayment|Non-Financial Institutions - Foreign Currency, Non-Fiat Currency (for example: Cryptocurrency), Money Orders (not Money Transfer), Travelers Cheques, and Debt Repayment|Security Brokers/Dealers|Payment Service Provider|Laundry, Cleaning, and Garment Services|Dry Cleaners|Photographic Studios|Barber and Beauty Shops|Funeral Services and Crematories|Tax Preparation Services|Counseling Services - Debt, Marriage, and Personal|Advertising Services|Computer Maintenance, Repair and Services (not elsewhere classified)|Equipment, Tool, Furniture, and Appliance Rental and Leasing|Business Services (not elsewhere classified)|Air Conditioning and Refrigeration Repair Shops|Miscellaneous Repair Shops and Related Services|Legal Services and Attorneys|Civic, Social, and Fraternal Associations|Testing Laboratories (Non-Medical Testing)|Accounting, Auditing, and Bookkeeping Services|Professional Services (not elsewhere classified)|Fines|Government Services (not elsewhere classified)|Postal Services - Government Only",
};
/** And the banks' own, shorter ones, in either of the country's languages. */
const BANKS: Record<string, string> = {
  groceries: "Grocery|Groceries|Merchandise & Supplies-Groceries|Épiceries et supermarchés", dining: "Restaurants|Dining|Restaurant-Bar & Café", transport: "Gas|Gas/Automotive|Auto & Transport|Transportation|Public Transportation and Parking|Essence et stationnement", travel: "Travel|Hotel-Motel|Airfare|Lodging|Voyages",
  utilities: "Phone/Cable|Internet|Bills & Utilities|Communications-Cable & Internet Comm", health: "Drug Store|Health Care|Health & Fitness|Santé", shopping: "Merchandise|Merchandise & Supplies-Internet Purchase|Furniture|Home Improvement|Shopping|Magasinage", entertainment: "Entertainment", education: "Education", insurance: "Insurance", gifts: "Gifts & Donations", housing: "Mortgage & Rent|Rent", fees: "Fee/Interest Charge|Fees & Adjustments", taxes: "Taxes",
  "groceries?": "Retail and Grocery", "dining?": "Food & Dining|Food & Drink", "entertainment?": "Hotel, Entertainment and Recreation", "health?": "Health and Education|Health & Wellness", "travel?": "Travel/Entertainment", "subscriptions?": "Recurring Bill Payments|Bills and Subscriptions", "shopping?": "Home and Office Improvement|Personal and Household Expenses|Household",
  "": "Other|Other Services|Professional and Financial Services|Foreign Currency Transactions|Payment/Credit|Transfers|Pets|Miscellaneous||constructor",
};

test("every kind of merchant there is, and what it is here: a category it plainly is, a guess where it covers two or says little, or nothing", () => {
  for (const [is, kinds] of [...Object.entries(KINDS), ...Object.entries(BANKS)]) {
    const [category, guess] = is.endsWith("?") ? [null, is.slice(0, -1)] : [is || null, null];
    for (const kind of kinds.split("|")) for (const said of [kind, kind.toUpperCase()]) assert.deepEqual([tradeOf(said), maybeTrade(said)], [category, guess], said);
    assert.ok(!is || CATEGORIES.some((c) => c.id === is.replace("?", "")), is);
  }
});

const HEAD = "Date,Posted Date,Reference Number,Activity Type,Card Number,Merchant Category Description,Merchant Name,Merchant City,Amount";
const row = (day: string, n: number, trade: string, who: string, amount: string): string => `${day},${day},"""55134420000000000${n}""",TRANS,************1234,${trade},${who},VANCOUVER,${amount}`;
const TRADED = `${HEAD}\n${row("2026-12-01", 1, '"Grocery Stores, Supermarkets"', "PEARBELL CORNER", "$12.34")}\n${row("2026-12-03", 2, "Fast Food Restaurants", "DUSKFOG", "$6.25")}\n${row("2026-12-04", 3, "Payment Service Provider", "HOLLYHOCK", "$31.00")}\n${row("2026-12-05", 4, "Department Stores", "TIM HORTONS #12", "$4.50")}\n${row("2026-12-09", 5, "", '"PAYMENT, THANK YOU"', "-$200.00")}\n`;

test("it is read from the column that has it, whatever that is called, from a memo of rewards, and from a statement's own column", () => {
  assert.deepEqual(reading(TRADED).statements[0]!.lines.map((l) => [l.description, l.trade, l.memo]), [["PEARBELL CORNER", "Grocery Stores, Supermarkets", undefined], ["DUSKFOG", "Fast Food Restaurants", undefined], ["HOLLYHOCK", "Payment Service Provider", undefined], ["TIM HORTONS #12", "Department Stores", undefined], ["PAYMENT, THANK YOU", undefined, undefined]]);
  for (const name of ["Category", "Spend Category", "Merchant Category", "Transaction category", "Expense Category", "Catégorie"]) {
    const text = `Transaction Date,Posted Date,Description,${name},Debit,Credit\n2026-12-01,2026-12-02,PEARBELL CORNER,Groceries,12.34,\n2026-12-03,2026-12-04,DUSKFOG,Dining,6.25,\n2026-12-09,2026-12-10,PAYMENT - THANK YOU,Payment/Credit,,200.00\n`;
    assert.deepEqual(reading(text).statements[0]!.lines.map((l) => [l.description, l.trade, l.memo]), [["PEARBELL CORNER", "Groceries", undefined], ["DUSKFOG", "Dining", undefined], ["PAYMENT - THANK YOU", "Payment/Credit", undefined]], name);
  }
  const memo = "Transaction date,Transaction,Name,Memo,Amount\n12/1/2026,DEBIT,PEARBELL CORNER VANCOUVER BC,Rewards earned: 0.25 ~ Category: Grocery,-12.34\n12/3/2026,DEBIT,DUSKFOG VANCOUVER BC,Rewards earned: 0.06 ~ Category: Restaurant,-6.25\n12/9/2026,CREDIT,PAYMENT - THANK YOU,,200.00\n";
  assert.deepEqual(reading(memo).statements[0]!.lines.map((l) => l.trade), ["Grocery", "Restaurant", undefined]);
  const pdf = readPdfStatement(headed(), { currency: "CAD" });
  assert.ok(pdf.ok);
  assert.deepEqual(pdf.statements[0]!.lines.map((l) => l.trade), ["Retail and Grocery", "Retail and Grocery", undefined, "Retail and Grocery", "Retail and Grocery", "Retail and Grocery", "Retail and Grocery"]);
});

test("a layout kept before it was read still finds it by its name, and one a person made of other columns is left alone", () => {
  const { layout, text } = reading(TRADED);
  assert.equal(layout!.trade, 5);
  const { trade: _trade, ...before } = layout!;
  const read = readCsvAs(text!, before, { kind: "credit", currency: "CAD", today });
  assert.ok(read.ok);
  assert.deepEqual([read.layout.trade, read.statements[0]!.lines[1]!.trade], [5, "Fast Food Restaurants"]);
  const worded = readCsvAs(text!, { ...before, description: [6, 5] }, { kind: "credit", currency: "CAD", today });
  assert.ok(worded.ok);
  assert.deepEqual([worded.layout.trade, worded.statements[0]!.lines[1]!.memo, worded.statements[0]!.lines[1]!.trade], [undefined, "Fast Food Restaurants", undefined]);
});

test("it files a line the dictionary does not know, after everything the person said; where it covers two, it is offered", async () => {
  const line = (description: string, trade: string, more = {}) => ({ account: "a", amount: -1234, description, trade, ...more });
  assert.deepEqual(classify(line("PEARBELL CORNER", "Grocery Stores, Supermarkets"), book), { category: "groceries", source: "kind", by: "Grocery Stores, Supermarkets" });
  // (what a merchant is known for before what its terminal was set up as)
  assert.deepEqual([classify(line("TIM HORTONS #12", "Department Stores"), book)].map((c) => [c.category, c.source]), [["dining", "dictionary"]]);
  assert.equal(classify(line("PEARBELL CORNER", "Grocery Stores, Supermarkets"), { ...book, rules: [{ id: "r", text: "PEARBELL", category: "family" }] }).category, "family");
  assert.equal(classify(line("PEARBELL CORNER", "Grocery Stores, Supermarkets", { category: "gifts" }), book).category, "gifts");
  assert.equal(classify(line("PEARBELL CORNER", "Grocery Stores, Supermarkets"), { ...book, categories: CATEGORIES.filter((c) => c.id !== "groceries") }).category, null);
  assert.equal(classify(line("PEARBELL CORNER", "Retail and Grocery"), book).category, null);
  const store = await Store.open(await testVault(), new MemoryCache()), { statements, layout } = reading(TRADED);
  assert.ok(save(store, preview(store, statements[0]!, ""), { account: { name: "Card", kind: "credit" }, layout: layout! }).ok);
  const some = txns(store).find((t) => t.description === "HOLLYHOCK")!;
  assert.deepEqual(suggest({ ...some, trade: "Retail and Grocery" }, store).map((g) => [g.category, g.by, g.confidence]), [["groceries", "Retail and Grocery", "maybe"]]);
  assert.deepEqual(suggest(some, store), []);
});

/** The lines as they were saved before: the same file, read without it. */
async function savedBefore(): Promise<Store> {
  const store = await Store.open(await testVault(), new MemoryCache()), { statements, layout } = reading(TRADED), { trade: _trade, ...before } = layout!;
  const bare: ParsedStatement = { ...statements[0]!, lines: statements[0]!.lines.map(({ trade: _, ...line }) => line) };
  assert.ok(save(store, preview(store, bare, ""), { account: { name: "Card", kind: "credit" }, layout: before }).ok);
  return store;
}

test("brought in again, a file saved before fills in what was not read then, and files those lines; once", async () => {
  const store = await savedBefore(), card = accounts(store)[0]!.id, { statements } = reading(TRADED);
  const filed = (): (string | null)[] => ["PEARBELL CORNER", "DUSKFOG", "HOLLYHOCK", "TIM HORTONS #12"].map((who) => classify(txns(store).find((t) => t.description === who)!, bookOf(store)).category);
  assert.deepEqual(filed(), [null, null, null, "dining"]);
  // one the person has filed is theirs, and nothing is written on it
  assert.ok(choose(store, txns(store).find((t) => t.description === "DUSKFOG")!.id, "family").ok);
  const shown = preview(store, statements[0]!, card);
  assert.deepEqual([shown.counts, shown.fills.map((f) => [f.trade, f.category])], [{ fresh: 0, exact: 5, likely: 0 }, [["Grocery Stores, Supermarkets", "groceries"]]]);
  const lines = txns(store).length, before = imports(store).length;
  assert.deepEqual(save(store, shown, { account: card }), { ok: true, account: card, added: 0, skipped: 5, filled: 1 });
  assert.deepEqual([filed(), txns(store).length, imports(store).length], [["groceries", "family", null, "dining"], lines, before], "no line and no import is added");
  const after = preview(store, statements[0]!, card);
  assert.deepEqual([after.fills, save(store, after, { account: card })], [[], { ok: false, why: "nothing-new" }]);
});

test("among several files it goes in with the rest at one press; new lines beside it are saved as ever", async () => {
  const store = await savedBefore(), january = TRADED.replaceAll("2026-12", "2026-11").replaceAll("5513442", "5513443");
  const items: FoundItem[] = [];
  for (const text of [TRADED, january, `${TRADED}${row("2026-12-10", 6, "Bakeries", "BELLFERN", "$8.00")}\n`]) {
    const read = reading(text);
    items.push({ key: items.length, at: "found", ...(await ready(store, { from: "csv", statement: read.statements[0]!, layout: read.layout!, text: read.text! }, whoseIs(store), again)) });
  }
  assert.deepEqual(items.map((item) => [isPlain(item), nothingNew(item), item.shown.counts.fresh, item.shown.fills.length]), [[true, false, 0, 2], [true, false, 5, 0], [true, false, 1, 2]]);
  const now = await saveTogether(store, items, whoseIs(store), again, () => true);
  assert.deepEqual(now.items.map((item) => (item.at === "saved" ? [item.added, item.filled] : item.at)).slice(0, 2), [[0, 2], [5, 0]]);
  assert.ok(txns(store).every((t) => t.description === "HOLLYHOCK" || t.description.startsWith("PAYMENT") || classify(t, bookOf(store)).category !== null));
});
