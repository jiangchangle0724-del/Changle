/*
 * The Tools tab's arithmetic (src/tools/money.ts, src/tools/tz.ts). Run with `npx tsx tests/tools.test.ts`
 *  1. Typed amounts: commas, Chinese punctuation, a second decimal point, letters; the digit cap.
 *  2. Conversion through per-USD rates, and the size step for long figures.
 *  3. The world clock: wall clocks and offsets in summer and winter, a time set in a city turned
 *     back into an instant (on ordinary days and across daylight-saving changes), the day label.
 *  4. Permanent time: British Columbia and Alberta stopped falling back on 2026-11-01. A phone
 *     whose time zone tables are older would show Vancouver at UTC−8 and Calgary at UTC−7 all
 *     winter; the clock corrects that, and believes the browser everywhere else.
 */
import { capDigits, cleanAmount, convert, CURRENCIES, CURRENCY_BY_CODE, DEFAULT_CODES, isCode, sizeClass } from "../src/tools/money";
import { dayDiff, offsetMin, partsIn, PERMANENT_TIME, permanentOffset, zonedToUtc } from "../src/tools/tz";
import { amountOf, COUNT, figureDigits, isKind, keptPacks, MAX_PAST, readPast, remember, MASS, PACK_COUNT, PACK_MASS, PACK_UNITS, PACK_VOLUME, perBase, perBaseOf, plainFigure, rankPacks, UNITS, VOLUME, type Pack } from "../src/tools/units";

let failed = 0;
function ok(cond: unknown, msg: string) {
  if (cond) console.log("ok  ", msg);
  else {
    failed++;
    console.log("FAIL", msg);
  }
}
const eq = (got: unknown, want: unknown, msg: string) => ok(got === want, `${msg} → ${JSON.stringify(got)}${got === want ? "" : `, wanted ${JSON.stringify(want)}`}`);

// 1. what's typed
eq(cleanAmount("1,234.5"), "1234.5", "a comma goes");
eq(cleanAmount("12。5"), "12.5", "a Chinese full stop is a point");
eq(cleanAmount("1.2.3"), "1.23", "only the first point counts");
eq(cleanAmount("abc"), "", "letters go");
eq(cleanAmount("-5"), "5", "no minus");
eq(cleanAmount(" 1 000 "), "1000", "spaces go");
eq(capDigits("1234567890123", 12), "123456789012", "13 digits cap at 12");
eq(capDigits("1234567890.12", 12), "1234567890.12", "12 digits with a point stay");
eq(capDigits("12345678901.234", 12), "12345678901.2", "the cap eats decimals first");
eq(capDigits("123456789012.34", 12), "123456789012", "a whole part at the cap drops the point");
eq(capDigits("12.", 9), "12.", "a trailing point stays while typing");
eq(capDigits("", 9), "", "empty stays empty");

// 2. conversion
const rates = { USD: 1, CAD: 1.4, CNY: 7.2, HKD: 7.8 };
ok(Math.abs(convert(rates, 100, "CAD", "CNY") - 514.2857) < 0.001, "100 CAD → 514.29 CNY at 1.4 and 7.2");
ok(Math.abs(convert(rates, 1, "USD", "HKD") - 7.8) < 1e-9, "1 USD → 7.8 HKD");
ok(Math.abs(convert(rates, 50, "HKD", "HKD") - 50) < 1e-9, "a currency to itself");
ok(Number.isNaN(convert(rates, 1, "CAD", "EUR")), "an unknown code is NaN, not 0");
eq(sizeClass("825,194.44"), "is-long", "10 characters step down once");
eq(sizeClass("1,500,000"), "", "9 characters stay full size");
eq(sizeClass("7,015,816,750.00"), "is-longer", "16 characters step down twice");
eq(sizeClass("1299.99", [6, 8]), "is-long", "the narrower price field steps down at 7 characters");
eq(sizeClass("129999.99", [6, 8]), "is-longer", "and twice at 9");

// 2a. the currency list
eq(new Set(CURRENCIES.map((c) => c.code)).size, CURRENCIES.length, "every code once");
ok(DEFAULT_CODES.every((c) => isCode(c)) && DEFAULT_CODES.length === 4, "the four default rows are real currencies");
ok(CURRENCIES.every((c) => c.zh && c.en && c.symbol && (c.decimals === 0 || c.decimals === 2)), "every currency has both names, a symbol and 0 or 2 decimals");
eq(CURRENCY_BY_CODE.JPY.decimals, 0, "yen without cents");
eq(CURRENCY_BY_CODE.KRW.decimals, 0, "won without cents");
ok(!isCode("EUR ") && !isCode("eur") && !isCode(42) && isCode("EUR"), "isCode is exact");
ok(Math.abs(convert({ USD: 1, CAD: 1.4, JPY: 155 }, 100, "CAD", "JPY") - 11071.43) < 0.01, "100 CAD → 11,071 JPY at 1.4 and 155");

// 2b. two packs, which is the better buy
const near = (got: number | null, want: number, msg: string) => ok(got !== null && Math.abs(got - want) < 0.005, `${msg} → ${got}`);
near(perBase({ price: "5.99", qty: "454", unit: "g" }, PACK_MASS), 13.19, "454 g for $5.99 is $13.19 per kg");
near(perBase({ price: "11.99", qty: "1", unit: "kg" }, PACK_MASS), 11.99, "1 kg for $11.99 is $11.99 per kg");
near(perBase({ price: "4.5", qty: "1", unit: "lb" }, PACK_MASS), 9.92, "a pound for $4.50 is $9.92 per kg");
near(perBase({ price: "3", qty: "2", unit: "jin" }, PACK_MASS), 3, "two 斤 for $3 is $3 per kg");
near(perBase({ price: "2.49", qty: "946", unit: "ml" }, PACK_VOLUME), 2.63, "946 mL for $2.49 is $2.63 per litre");
near(perBase({ price: "4", qty: "1", unit: "gal" }, PACK_VOLUME), 1.06, "a US gallon for $4 is $1.06 per litre");
eq(perBase({ price: "", qty: "454", unit: "g" }, PACK_MASS), null, "no price, no answer");
eq(perBase({ price: "5.99", qty: "0", unit: "g" }, PACK_MASS), null, "a zero size, no answer");
eq(perBase({ price: "5.99", qty: "454", unit: "nonsense" }, PACK_MASS), perBase({ price: "5.99", qty: "454", unit: "g" }, PACK_MASS), "an unknown unit counts as the first one");
const g = (price: string, qty: string, unit = "g", count = ""): Pack => ({ price, qty, unit, count });
const r1 = rankPacks([g("5.99", "454"), g("11.99", "1", "kg")], PACK_MASS).verdict;
ok(r1?.best.join() === "1" && r1.next === 0 && r1.pct === 9 && Math.abs(r1.save - 1.2033) < 0.001, `454 g at $5.99 vs 1 kg at $11.99: B wins by 9%, $1.20 a kg → ${JSON.stringify(r1)}`);
const r2 = rankPacks([g("10", "1", "kg"), g("10.02", "1", "kg")], PACK_MASS).verdict;
ok(r2?.best.join() === "0,1" && r2.next === null && r2.pct === 0, `$10 vs $10.02 per kg counts as the same → ${JSON.stringify(r2)}`);
const r3 = rankPacks([g("2", "500", "ml"), g("5", "1", "l")], PACK_VOLUME).verdict;
ok(r3?.best.join() === "0" && r3.pct === 20, `500 mL at $2 vs 1 L at $5: A wins by 20% → ${JSON.stringify(r3)}`);
eq(rankPacks([g("2", "", "ml"), g("5", "1", "l")], PACK_VOLUME).verdict, null, "half filled in, no verdict yet");
const r4 = rankPacks([g("2", "", "ml"), g("5", "1", "l"), g("", ""), g("4.5", "1", "l")], PACK_VOLUME);
ok(r4.verdict?.best.join() === "3" && r4.verdict.next === 1 && r4.verdict.pct === 10, `the packs not filled in are left out: D beats B by 10% → ${JSON.stringify(r4.verdict)}`);
ok(r4.per[0] === null && r4.per[2] === null && r4.per[1] === 5, "and each filled pack still gets its own price per litre");
// a multipack: 12 cans of 355 mL for $7.99 against a 2 L bottle for $3.29
near(perBase(g("7.99", "355", "ml", "12"), PACK_VOLUME), 1.8756, "12 × 355 mL for $7.99 is $1.88 a litre");
eq(perBase(g("7.99", "355", "ml", ""), PACK_VOLUME), perBase(g("7.99", "355", "ml", "1"), PACK_VOLUME), "no count is one");
eq(perBase(g("7.99", "355", "ml", "0"), PACK_VOLUME), null, "a count of 0, no answer");
const r5 = rankPacks([g("7.99", "355", "ml", "12"), g("3.29", "2", "l"), g("1.49", "355", "ml")], PACK_VOLUME).verdict;
ok(r5?.best.join() === "1" && r5.next === 0 && r5.pct === 12, `the 2 L bottle beats the 12-pack (the next cheapest) by 12% → ${JSON.stringify(r5)}`);
const r6 = rankPacks([g("3", "1", "kg"), g("3.01", "1", "kg"), g("4", "1", "kg")], PACK_MASS).verdict;
ok(r6?.best.join() === "0,1" && r6.next === 2 && r6.pct === 25, `two within half a percent share the win, the saving is against the third → ${JSON.stringify(r6)}`);

// 2c. every unit is a field: the price typed in one, the others converted; small prices keep three digits
const unit = (list: typeof MASS, id: string) => list.find((u) => u.id === id)!;
near(perBaseOf("1.75", unit(VOLUME, "gal")) * unit(VOLUME, "l").size, 0.4623, "$1.75 a US gallon is $0.46 a litre");
near(perBaseOf("0.5", unit(VOLUME, "l")) * unit(VOLUME, "gal").size, 1.8927, "and $0.50 typed in the litre box is $1.89 a US gallon");
near(perBaseOf("12.99", unit(MASS, "lb")) * unit(MASS, "jin").size, 14.32, "$12.99 a pound is $14.32 a 斤");
eq(perBaseOf("", unit(MASS, "kg")), 0, "an empty field is 0, not NaN");
eq(perBaseOf("abc", unit(MASS, "kg")), 0, "and so is nonsense");
eq(figureDigits(0.4623, 2), 2, "46 cents keeps two decimals");
eq(figureDigits(0.1, 2), 2, "so does a dime");
eq(figureDigits(0.01367, 2), 4, "a cent and a bit gets four");
eq(figureDigits(0.00012, 2), 6, "never more than six");
eq(figureDigits(8.27, 0), 2, "under ten yen gets two");
eq(figureDigits(1500, 0), 0, "yen above ten, none");
eq(figureDigits(0, 2), 2, "zero is the currency's own");
eq(plainFigure(1.892705892, 2), "1.89", "a field takes two decimals");
eq(plainFigure(0.013671875, 2), "0.0137", "or three significant digits below a dime");
eq(plainFigure(0.004, 2), "0.004", "trailing zeros go");
eq(plainFigure(1.5, 2), "1.50", "but not below the currency's own");
eq(plainFigure(0, 2), "0.00", "zero");
eq(plainFigure(12345.678, 2), "12345.68", "no thousands separators in a field");
eq(plainFigure(2481.4, 0), "2481", "yen without decimals");
eq(plainFigure(8.0, 0), "8", "a round yen figure has no point");

// 2d. things sold by the item: eggs, toilet rolls
near(perBaseOf("4.99", unit(COUNT, "dozen")), 0.4158, "$4.99 a dozen is $0.42 an egg");
near(perBaseOf("4.99", unit(COUNT, "dozen")) * unit(COUNT, "100").size, 41.58, "and $41.58 a hundred");
const eggs = rankPacks([g("4.99", "12", "each"), g("10.99", "30", "each"), g("9.49", "2", "dozen")], PACK_COUNT).verdict;
ok(eggs?.best.join() === "1" && eggs.next === 2 && eggs.pct === 7 && Math.abs(eggs.save - 0.0291) < 0.001, `30 eggs for $10.99 beat two dozen for $9.49 by 7% → ${JSON.stringify(eggs)}`);
near(perBase(g("12.99", "6", "each", "4"), PACK_COUNT), 0.5413, "4 packs of 6 rolls for $12.99 is $0.54 a roll");
ok(isKind("count") && isKind("mass") && !isKind("pieces") && !isKind(undefined), "the three kinds, nothing else");
ok((["mass", "volume", "count"] as const).every((k) => UNITS[k].length >= 4 && PACK_UNITS[k].length >= 2 && UNITS[k][0].size > 0), "every kind has its units and pack units");
ok(UNITS.mass.every((u) => u.zh && u.en) && UNITS.count.every((u) => u.zh && u.en) && PACK_COUNT.every((u) => u.zh && u.en), "every unit has both names");

// 2e. a whole pack's price in the big field: $5.99 for 750 mL
near(perBaseOf("5.99", unit(VOLUME, "ml"), 750), 7.9867, "$5.99 for 750 mL is $7.99 a litre");
near(perBaseOf("12.99", unit(COUNT, "each"), 24) * 12, 6.495, "$12.99 for 24 rolls is $6.50 a dozen");
near(perBaseOf("8", unit(MASS, "g"), 454), 17.62, "$8 for 454 g is $17.62 a kg");
eq(perBaseOf("8", unit(MASS, "g"), 0), perBaseOf("8", unit(MASS, "g"), 1), "an amount of 0 counts as 1");
eq([amountOf(""), amountOf("0"), amountOf("750"), amountOf("abc"), amountOf(undefined)].join(), "1,1,750,1,1", "the amount: empty, zero or nonsense is 1");
ok(MASS[0].id === "g" && MASS[0].tiny && VOLUME[0].id === "ml" && VOLUME[0].tiny && MASS.filter((u) => u.tiny).length === 1, "grams and millilitres are chips for a pack's size, never boxes");
eq(PACK_MASS.filter((u) => u.id === "g").length, 1, "a pack's size lists grams once");
eq(PACK_MASS[0].id + PACK_VOLUME[0].id, "gml", "and first");

// 2f. 最近比过的: comparisons kept after 清空
const cmp = (at: number, price: string) => ({ at, kind: "volume" as const, cur: "CAD", packs: [g(price, "355", "ml", "12"), g("3.29", "2", "l")] });
let past = remember([], cmp(1, "7.99"));
past = remember(past, cmp(2, "8.49"));
past = remember(past, cmp(3, "7.99"));
eq(past.map((e) => e.at).join(), "3,2", "the same packs again move to the top instead of being kept twice");
for (let i = 4; i < 12; i++) past = remember(past, cmp(i, String(i)));
eq(past.length, MAX_PAST, "five at most");
eq(past[0].at, 11, "newest first");
eq(keptPacks([g("1", ""), g("", ""), g("", "2")]).length, 2, "a pack with nothing typed isn't kept");
eq(readPast("nonsense").length + readPast(null).length, 0, "nothing kept reads as an empty list");
const read = readPast([cmp(5, "1"), { at: 9, kind: "pieces", cur: "CAD", packs: [] }, { at: 7, kind: "mass", cur: "CAD", packs: [g("1", "1"), null] }, cmp(8, "2")]);
eq(read.map((e) => e.at).join(), "8,5", "badly formed entries and single packs are dropped, newest first");

// 3. the world clock
const T = Date.UTC(2026, 6, 15, 12, 0); // 2026-07-15 12:00Z, summer
const W = Date.UTC(2026, 0, 15, 12, 0); // 2026-01-15 12:00Z, winter
eq(offsetMin("Asia/Shanghai", T), 480, "China is UTC+8 in July");
eq(offsetMin("Asia/Shanghai", W), 480, "China is UTC+8 in January");
eq(offsetMin("Europe/London", T), 60, "London is UTC+1 in July");
eq(offsetMin("Europe/London", W), 0, "London is UTC in January");
eq(offsetMin("Australia/Sydney", T), 600, "Sydney is UTC+10 in July");
eq(offsetMin("Australia/Sydney", W), 660, "Sydney is UTC+11 in January");
eq(offsetMin("America/Los_Angeles", W), -480, "Los Angeles is UTC−8 in January");
eq(offsetMin("Asia/Kolkata", T), 330, "New Delhi is UTC+5:30");
const tokyo = partsIn("Asia/Tokyo", T);
ok(tokyo.year === 2026 && tokyo.month === 7 && tokyo.day === 15 && tokyo.hour === 21 && tokyo.minute === 0 && tokyo.weekday === 3, `Tokyo reads Wed 2026-07-15 21:00 → ${JSON.stringify(tokyo)}`);
const midnight = partsIn("Asia/Tokyo", Date.UTC(2026, 6, 15, 15, 0));
eq(midnight.hour, 0, "midnight is hour 0, never 24");
eq(midnight.day, 16, "and the next day");

// a wall clock back to an instant
eq(zonedToUtc("Asia/Tokyo", 2026, 7, 15, 21, 0), T, "Tokyo 21:00 on July 15 is 12:00Z");
eq(zonedToUtc("America/Los_Angeles", 2026, 1, 15, 4, 0), W, "Los Angeles 04:00 on January 15 is 12:00Z");
eq(zonedToUtc("Australia/Sydney", 2026, 1, 15, 23, 0), W, "Sydney 23:00 on January 15 is 12:00Z");
// London springs forward 2026-03-29 at 01:00 UTC and falls back 2026-10-25 at 01:00 UTC
eq(zonedToUtc("Europe/London", 2026, 3, 29, 0, 30), Date.UTC(2026, 2, 29, 0, 30), "London 00:30 just before springing forward");
eq(zonedToUtc("Europe/London", 2026, 3, 29, 3, 0), Date.UTC(2026, 2, 29, 2, 0), "London 03:00 just after springing forward");
eq(zonedToUtc("Europe/London", 2026, 10, 25, 3, 0), Date.UTC(2026, 9, 25, 3, 0), "London 03:00 after falling back");
const gap = zonedToUtc("Europe/London", 2026, 3, 29, 1, 30); // a time that never happened
ok(gap >= Date.UTC(2026, 2, 29, 0, 30) && gap <= Date.UTC(2026, 2, 29, 1, 30), "a time inside the spring-forward gap lands within the hour around it");
for (const tz of ["Asia/Tokyo", "Europe/Paris", "America/New_York", "Australia/Sydney", "Asia/Kolkata"]) {
  let bad = 0;
  for (let day = 0; day < 400; day += 7) {
    const ms = Date.UTC(2026, 0, 1, 9, 0) + day * 86400000;
    const p = partsIn(tz, ms);
    if (zonedToUtc(tz, p.year, p.month, p.day, p.hour, p.minute) !== ms) bad++;
  }
  eq(bad, 0, `${tz}: a shown time turned back into its instant, 58 weeks (mismatches)`);
}
const a = partsIn("Asia/Tokyo", Date.UTC(2026, 11, 31, 20, 0));
const b = partsIn("America/Vancouver", Date.UTC(2026, 11, 31, 20, 0));
eq(dayDiff(a, b), 1, "Tokyo is a day ahead of Vancouver across New Year");

// 4. permanent time in BC and Alberta
const van = PERMANENT_TIME["America/Vancouver"];
const edm = PERMANENT_TIME["America/Edmonton"];
eq(van.from, Date.UTC(2026, 10, 1, 9), "old tables fall back in Vancouver at 02:00 PDT on 2026-11-01");
eq(edm.from, Date.UTC(2026, 10, 1, 8), "old tables fall back in Calgary at 02:00 MDT on 2026-11-01");
eq(permanentOffset("America/Vancouver", Date.UTC(2026, 11, 1), -480), -420, "an old table's −8 for Vancouver in December becomes −7");
eq(permanentOffset("America/Edmonton", Date.UTC(2027, 0, 20), -420), -360, "an old table's −7 for Calgary in January becomes −6");
eq(PERMANENT_TIME["America/Winnipeg"].from, Date.UTC(2026, 10, 1, 7), "old tables fall back in Winnipeg at 02:00 CDT on 2026-11-01");
eq(permanentOffset("America/Winnipeg", Date.UTC(2026, 11, 22), -360), -300, "an old table's −6 for Winnipeg in December becomes −5");
eq(permanentOffset("America/Vancouver", Date.UTC(2026, 11, 1), -420), null, "a table that already knows is left alone");
eq(permanentOffset("America/Vancouver", Date.UTC(2026, 6, 1), -420), null, "nothing changes before 2026-11-01");
eq(permanentOffset("America/Vancouver", van.from - 1, -480), null, "nor a millisecond before the old fall-back");
eq(permanentOffset("America/Vancouver", van.from, -480), -420, "but from that instant on");
eq(permanentOffset("America/Vancouver", Date.UTC(2031, 0, 1), -480), null, "after 2030 the browser is believed again");
eq(permanentOffset("America/Los_Angeles", Date.UTC(2026, 11, 1), -480), null, "Los Angeles still falls back");
eq(permanentOffset("America/Toronto", Date.UTC(2026, 11, 1), -300), null, "so does Toronto");
// whatever tables this machine has, the clocks come out right
eq(offsetMin("America/Vancouver", Date.UTC(2026, 11, 1, 20)), -420, "Vancouver on 2026-12-01 is UTC−7");
eq(offsetMin("America/Edmonton", Date.UTC(2026, 11, 1, 20)), -360, "Calgary on 2026-12-01 is UTC−6");
eq(offsetMin("America/Vancouver", Date.UTC(2027, 0, 15, 20)), -420, "Vancouver in January 2027 is UTC−7");
eq(offsetMin("America/Vancouver", Date.UTC(2027, 6, 15, 20)), -420, "and in July 2027");
eq(offsetMin("America/Los_Angeles", Date.UTC(2026, 11, 1, 20)), -480, "Seattle's side of the border is UTC−8 in December");
const dec = partsIn("America/Vancouver", Date.UTC(2026, 11, 1, 20, 30)); // 20:30Z
ok(dec.hour === 13 && dec.minute === 30 && dec.day === 1 && dec.weekday === 2, `Vancouver reads Tue 2026-12-01 13:30 at 20:30Z → ${JSON.stringify(dec)}`);
const cal = partsIn("America/Edmonton", Date.UTC(2027, 0, 1, 5, 0)); // 05:00Z
ok(cal.hour === 23 && cal.day === 31 && cal.month === 12 && cal.year === 2026 && cal.weekday === 4, `Calgary reads Thu 2026-12-31 23:00 at 05:00Z on New Year's Day → ${JSON.stringify(cal)}`);
eq(zonedToUtc("America/Vancouver", 2026, 12, 1, 13, 30), Date.UTC(2026, 11, 1, 20, 30), "Vancouver 13:30 on 2026-12-01 is 20:30Z");
eq(zonedToUtc("America/Edmonton", 2026, 12, 31, 23, 0), Date.UTC(2027, 0, 1, 5, 0), "Calgary 23:00 on New Year's Eve is 05:00Z");
eq(offsetMin("America/Vancouver", Date.UTC(2026, 10, 1, 9)) - offsetMin("America/Los_Angeles", Date.UTC(2026, 10, 1, 9)), 60, "from 2026-11-01 Vancouver is an hour ahead of Los Angeles");

// This machine's tables may already know; to see the correction itself at work, pretend Los Angeles
// (which really does fall back to −8) went permanent too, then take the pretence away.
PERMANENT_TIME["America/Los_Angeles"] = { from: Date.UTC(2026, 10, 1, 9), until: Date.UTC(2030, 0, 1), stale: -480, fixed: -420 };
eq(offsetMin("America/Los_Angeles", Date.UTC(2026, 11, 1, 20)), -420, "pretend-permanent Los Angeles: the −8 the tables give becomes −7");
const la = partsIn("America/Los_Angeles", Date.UTC(2026, 11, 1, 20, 30));
ok(la.hour === 13 && la.minute === 30 && la.day === 1 && la.month === 12 && la.weekday === 2, `pretend-permanent Los Angeles reads Tue 2026-12-01 13:30 at 20:30Z → ${JSON.stringify(la)}`);
const laMidnight = partsIn("America/Los_Angeles", Date.UTC(2026, 11, 2, 7, 0)); // 07:00Z = 00:00 at −7
ok(laMidnight.hour === 0 && laMidnight.day === 2 && laMidnight.weekday === 3, `pretend-permanent Los Angeles reads Wed 2026-12-02 00:00 at 07:00Z → ${JSON.stringify(laMidnight)}`);
eq(zonedToUtc("America/Los_Angeles", 2026, 12, 1, 13, 30), Date.UTC(2026, 11, 1, 20, 30), "pretend-permanent Los Angeles 13:30 is 20:30Z");
eq(offsetMin("America/Los_Angeles", Date.UTC(2026, 6, 1, 20)), -420, "pretend-permanent Los Angeles in July is −7 as before");
eq(offsetMin("America/Los_Angeles", Date.UTC(2026, 10, 1, 8, 59)), -420, "a minute before the old fall-back, still −7");
delete PERMANENT_TIME["America/Los_Angeles"];
eq(offsetMin("America/Los_Angeles", Date.UTC(2026, 11, 1, 20)), -480, "pretence over: Los Angeles is −8 again");

console.log(failed ? `\n${failed} failed` : "\nall good");
process.exit(failed ? 1 : 0);
