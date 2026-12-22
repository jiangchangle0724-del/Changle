/*
 * The currency page's keypad, till and year of rates (src/tools/sum.ts, src/tools/notes). Run with
 * `npx tsx tests/money.test.ts`
 *  1. The keypad: what each key does to what's typed, and what a sum comes to.
 *  2. Tax and tip in British Columbia, to the cent.
 *  3. The Bank of Canada's daily rates: any pair from its Canadian-dollar series, the year's shape.
 */
import { convert, CURRENCIES } from "../src/tools/money";
import { bill, NONE, TAXES, TIPS } from "../src/tools/notes/extras";
import { NOTES } from "../src/tools/notes/note";
import { daysOf, lastMonths, shapeOf } from "../src/tools/notes/trend";
import { keyOf, prettySum, pressKey, sumOf, type Key } from "../src/tools/sum";

let failed = 0;
function ok(cond: unknown, msg: string) {
  if (cond) console.log("ok  ", msg);
  else {
    failed++;
    console.log("FAIL", msg);
  }
}
const eq = (got: unknown, want: unknown, msg: string) => ok(got === want, `${msg} → ${JSON.stringify(got)}${got === want ? "" : `, wanted ${JSON.stringify(want)}`}`);

// 1. the keypad
const type = (keys: string, start = "", o = {}) => (keys.match(/00|[0-9.+×<C]/g) ?? []).reduce((t, k) => pressKey(t, ({ "<": "back", C: "clear" } as Record<string, Key>)[k] ?? (k as Key), o), start);
eq(type("1299"), "1299", "digits go one after another");
eq(type("12.99"), "12.99", "with a point");
eq(type("12.999"), "12.99", "and no more cents than there are");
eq(type("1.2.3"), "1.23", "only one point");
eq(type(".5"), "0.5", "a point alone starts at zero");
eq(type("007"), "7", "no zeros in front");
eq(type("00"), "0", "two zeros are one");
eq(type("100"), "100", "but a hundred is a hundred");
eq(type("5."), "5.", "a point waits for its digits");
eq(type("1500", "", { decimals: 0 }), "1500", "yen");
eq(type("15.5", "", { decimals: 0 }), "155", "have no point");
eq(type("1234567890123"), "123456789012", "twelve digits at most");
eq(pressKey("100", "5", { fresh: true }), "5", "a number not typed yet gives way to a digit");
eq(pressKey("100", "+", { fresh: true }), "100+", "but a sign goes on with it");
eq(pressKey("100", "back", { fresh: true }), "10", "and so does delete");
eq(type("12.99+3×2"), "12.99+3×2", "a sum");
eq(type("5++×3"), "5×3", "a second sign takes the first one's place");
eq(type("+5"), "5", "and none comes first");
eq(type("5.+3"), "5+3", "a point left hanging goes");
eq(type("12.99+0.5"), "12.99+0.5", "the second amount has a point of its own");
eq(type("12+<<"), "1", "delete goes back over a sign");
eq(type("123C"), "", "clear");
eq(pressKey("5", "+", { ops: false }), "5", "no sums where a field takes a number only");
eq(sumOf("12.99+3×2"), 18.990000000000002, "× comes before +");
eq(sumOf("12.99+"), 12.99, "a sign still waiting doesn't count");
eq(sumOf(""), 0, "nothing is zero");
eq(sumOf("5."), 5, "nor does a hanging point");
eq(prettySum("1299+35.5×2"), "1,299 + 35.5 × 2", "a sum as it's read");
eq(prettySum("1234567.5"), "1,234,567.5", "thousands, not in the cents");
eq(prettySum("12+"), "12 +", "with its sign waiting");
eq(["7", "*", "x", ",", "Backspace", "Escape", "a", "Enter"].map((key) => keyOf({ key })).join(), "7,×,×,.,back,clear,,", "a computer's keys");
eq(keyOf({ key: "0", metaKey: true }), null, "a shortcut isn't a digit");

// 2. the till
eq(bill(100, { tax: 12, tip: 0 }).total, 112, "$100 of goods is $112 (5% GST and 7% PST)");
eq(bill(100, { tax: 5, tip: 18 }).total, 123, "a $100 meal with an 18% tip is $123");
eq(JSON.stringify(bill(23.45, { tax: 5, tip: 15 })), JSON.stringify({ price: 23.45, tax: 1.17, tip: 3.52, total: 28.14 }), "each line to the cent, and they add up");
eq(bill(19.999, NONE).total, 19.999, "nothing added, nothing rounded");
ok(TAXES.every((tax) => TIPS.every((tip) => { const b = bill(37.8, { tax, tip }); return Math.abs(b.price + b.tax + b.tip - b.total) < 1e-9; })), "the lines always add up to the total");

// 3. a year of rates
const raw = {
  observations: [
    { d: "2025-12-22", FXCNYCAD: { v: "0.1954" }, FXUSDCAD: { v: "1.3748" } },
    { d: "2026-06-22", FXCNYCAD: { v: "0.2000" }, FXUSDCAD: { v: "1.4000" } },
    { d: "2026-11-23", FXCNYCAD: { v: "0.2100" } },
    { d: "2026-12-21", FXCNYCAD: { v: "0.2146" }, FXUSDCAD: { v: "1.4394" } },
  ],
};
const cny = daysOf(raw, "CAD", "CNY");
eq(cny.map((d) => d.rate.toFixed(4)).join(), "5.1177,5.0000,4.7619,4.6598", "Canadian dollars in yuan");
eq(daysOf(raw, "CNY", "CAD")[0].rate, 0.1954, "and the other way round, the Bank's own figure");
eq(daysOf(raw, "USD", "CNY").map((d) => d.rate.toFixed(4)).join(), "7.0358,7.0000,6.7074", "two others through the Canadian dollar, on the days both have");
eq(daysOf({}, "CAD", "CNY").length, 0, "no answer, no days");
const s = shapeOf(cny, 4.6518)!;
ok(s.low.on === "2026-12-21" && s.high.on === "2025-12-22" && s.below === 0 && s.count === 4 && Math.abs(s.change + 0.091) < 0.001, `the year's lowest, highest and where today stands → ${JSON.stringify(s)}`);
eq(shapeOf(cny.slice(0, 1), 5), null, "one day has no shape");
eq(lastMonths(cny, 1).length, 2, "the last month");
eq(lastMonths(cny, 12).length, 4, "the last year");

// every currency has its banknote
ok(CURRENCIES.every((c) => NOTES[c.code]?.ink.length === 3), "every currency has a banknote");
ok(Number.isFinite(convert({ USD: 1, CAD: 1.44, CNY: 6.7 }, sumOf("12.99+3×2"), "CAD", "CNY")), "a sum converts");

console.log(failed ? `\n${failed} failed` : "\nall good");
process.exit(failed ? 1 : 0);
