/*
 * 哪个更划算 · Better Buy (/tools/price). Run with `npx tsx tests/price.test.ts`
 *  1. The keypad: what each key does to the number being typed (src/tools/price/keys.ts).
 *  2. The sums: which one is the better buy, by how much, and how full its jar is (price/compare.ts).
 *  3. The shelf: where typing goes next, the example, a third thing, putting things back (price/shelf.ts).
 *  4. The words: the answer in both languages, amounts in units that read well (price/words.ts).
 */
import { basisOf, FULL, judge, level, modern, readAmount, roundMoney, sharedUnit, TAG_UNITS, tagUnit } from "../src/tools/price/compare";
import { keyOf, press, PRICE_ROOM, settled, SIZE_ROOM, type Key } from "../src/tools/price/keys";
import { blank, example, missing, shelf, start, type Act, type Shelf } from "../src/tools/price/shelf";
import { amountText, headline, money, roundSum, sizeText, useUpText, W, which } from "../src/tools/price/words";
import { sizeOf, type Pack } from "../src/tools/units";

let failed = 0;
function ok(cond: unknown, msg: string) {
  if (cond) console.log("ok  ", msg);
  else {
    failed++;
    console.log("FAIL", msg);
  }
}
const eq = (got: unknown, want: unknown, msg: string) => ok(JSON.stringify(got) === JSON.stringify(want), `${msg} → ${JSON.stringify(got)}${JSON.stringify(got) === JSON.stringify(want) ? "" : `, wanted ${JSON.stringify(want)}`}`);

/* ---------- 1. the keypad ---------- */
const typed = (keys: string, room = PRICE_ROOM, from = "", fresh = false) => (keys.match(/\.99|back|clear|./g) ?? []).reduce((t, k, i) => press(t, k as Key, room, fresh && i === 0), from);
eq(typed("599"), "599", "digits line up");
eq(typed("5.49"), "5.49", "and a point goes where it is typed");
eq(typed("5.4.9"), "5.49", "a second point is nothing");
eq(typed("."), "0.", "a point first is zero point");
eq(typed("007"), "7", "zeros in front go");
eq(typed("0.5"), "0.5", "but not the one before a point");
eq(typed("3.99"), "3.99", ".99 ends a round price");
eq(press("3.5", ".99", PRICE_ROOM), "3.99", "and replaces other cents");
eq(press("", ".99", PRICE_ROOM), "0.99", "on its own it is 99 cents");
eq(press("12", ".99", PRICE_ROOM, true), "12.99", "a marked price keeps its dollars");
eq(typed("1.2345"), "1.234", "three decimals: petrol is $1.649");
eq(typed("123456789012"), "12345678", "eight digits are enough for a price");
eq(press("5.99", "7", PRICE_ROOM, true), "7", "a digit in a field just picked starts a new number");
eq(press("5.99", "back", PRICE_ROOM, true), "5.9", "⌫ there mends the old one");
eq(press("5.99", ".", PRICE_ROOM, true), "0.", "a point there starts a new one too");
eq(press("5.99", "clear", PRICE_ROOM), "", "a long ⌫ clears");
eq(typed("12×355", SIZE_ROOM), "12×355", "a multipack as it is printed");
eq(typed("12××355×2", SIZE_ROOM), "12×3552", "one × is all it takes");
eq(typed("×355", SIZE_ROOM), "355", "and not first");
eq(typed("12×0.355", SIZE_ROOM), "12×0.355", "with decimals in it");
eq(typed("12×", PRICE_ROOM), "12", "a price has no ×");
eq(typed("12×355backbackbackback", SIZE_ROOM), "12", "⌫ takes the × off as well");
eq([settled("12."), settled("007"), settled("0.50"), settled("12×"), settled("12×355."), settled("")], ["12", "7", "0.50", "12", "12×355", ""], "a number read, not being typed");
eq(["5", ".", ",", "。", "x", "*", "Backspace", "Delete", "a", "Enter"].map((key) => keyOf({ key })), ["5", ".", ".", ".", "×", "×", "back", "clear", null, null], "a real keyboard's keys");

/* ---------- 2. the sums ---------- */
eq([sizeOf("750"), sizeOf("12×355"), sizeOf("2×1.5"), sizeOf(""), sizeOf("12×"), sizeOf("0"), sizeOf("."), sizeOf("1×2×3")], [750, 4260, 3, 0, 0, 0, 0, 0], "a size as one number");
const p = (price: string, qty: string, unit = "ml", cur = "CAD"): Pack => ({ price, qty, unit, cur });
const near = (got: number | null | undefined, want: number, msg: string) => ok(got != null && Math.abs(got - want) < 0.005, `${msg} → ${got}`);
const oil = judge([p("5.99", "750"), p("6.62", "1", "l")], null);
eq([oil.verdict, oil.best, oil.next, oil.pct, oil.useUp, oil.small], ["win", [1], 0, 17, 83, false], "750 mL for $5.99 or a litre for $6.62: the litre, 17% less, if 83% of it gets used");
near(oil.save, 1.3667, "a litre at the other's price would be $1.37 more");
const small = judge([p("5.49", "355"), p("12.49", "650")], null);
eq([small.verdict, small.best, small.pct, small.useUp, small.small], ["win", [0], 19, null, true], "the small bottle can win, and then there is nothing to use up");
eq(judge([p("7.99", "12×355"), p("3.29", "2", "l")], null).pct, 12, "a 12-pack of cans against a bottle");
eq(judge([p("5", "1", "l"), p("5", "1000")], null).verdict, "same", "a litre is a thousand millilitres");
eq(judge([p("5", "500", "g"), p("5", "500")], null).verdict, "kinds", "grams and millilitres don't compare");
eq(judge([p("", ""), p("", "")], null).verdict, "none", "nothing filled in");
eq(judge([p("5", "500"), p("5", "")], null).verdict, "one", "one filled in");
eq(judge([p("0", "500"), p("5", "500")], null).best, [0], "something given away wins");
const border = [p("5.99", "1", "gal", "USD"), p("6.49", "4", "l", "CAD")];
eq(judge(border, null).verdict, "rates", "two currencies wait for a rate");
const over = judge(border, { USD: 1, CAD: 1.4 });
eq([over.verdict, over.cur, over.best], ["win", "USD", [1]], "and with one, a US gallon at US$5.99 loses to 4 L at $6.49, in the first one's money");
near(over.per[1], 6.49 / 1.4 / 4, "$6.49 for 4 L is US$1.16 a litre");
const five = judge([p("5", "1", "lb"), p("4", "1", "lb"), p("4.01", "1", "lb"), p("", ""), p("6", "1", "lb")], null);
eq([five.best, five.next, five.pct], [[1, 2], 0, 20], "of four, two within half a percent share it; the empty one is left out");
eq([level(oil, 1), Math.round((level(oil, 0) / FULL) * 100)], [FULL, 83], "the best jar is full, the other as much as the same money buys");
eq([level(judge([p("1", "10000"), p("100", "1")], null), 1), level(judge([p("5", "500"), p("", "")], null), 1)], [0.05, 0], "a little is still seen, and nothing is nothing");
eq([roundMoney([5.49, 12.49], 2), roundMoney([0.79, 3], 2), roundMoney([249, 999], 2), roundMoney([1280, 900], 0), roundMoney([60], 0), roundMoney([], 2)], [5, 1, 200, 500, 100, 1], "a round sum no dearer than the cheapest");
eq([sharedUnit([p("1", "1", "lb"), p("2", "2", "lb")])?.id, sharedUnit([p("1", "1", "lb"), p("2", "2", "kg")]), sharedUnit([p("1", "1", "g"), p("2", "2", "g")])], ["lb", null, null], "all in pounds reads in pounds; grams have better units");
eq([basisOf("mass", undefined, [p("1", "1", "lb"), p("2", "2", "lb")]).id, basisOf("mass", undefined, [p("1", "454", "g")]).id, basisOf("mass", "jin", []).id, basisOf("volume", "jin", []).id], ["lb", "100g", "jin", "100ml"], "per pound when all are, else per 100 g, unless one was picked");
{
  // half a kilo and two litres can't be compared, and each still says what it costs by its own kind
  const both = [p("7.99", "500", "g"), p("3.29", "2", "l")];
  const look = judge(both, null);
  eq([look.verdict, ...look.kinds.map((k) => basisOf(k, undefined, both).id)], ["kinds", "100g", "100ml"], "by weight and by volume, each its own unit");
}
{
  const say = (packs: Pack[], lang: "zh" | "en") => {
    const { title, line } = headline(lang, judge(packs, null), packs, () => ({ price: "", unit: "" }));
    return `${title} ${line}`;
  };
  const meat = p("7.99", "500", "g");
  const eggs = p("4.99", "12", "each");
  const milk = p("3.29", "2", "l");
  eq([say([meat, eggs], "zh"), say([meat, eggs], "en")], ["这两样没法比 一个按重量，一个按个数。换成同一种单位再试。", "Can't compare these Weight and count don't mix. Use one kind of unit."], "two kinds are named");
  eq([say([meat, eggs, milk], "zh"), say([meat, eggs, milk], "en")], ["这几样没法比 有的按重量，有的按个数，有的按容量。换成同一种单位再试。", "Can't compare these Weight and count and volume don't mix. Use one kind of unit."], "and three");
}
eq([readAmount(0.6259, "volume", null).unit.id, readAmount(1.25, "volume", null).unit.id, readAmount(0.9996, "mass", null).unit.id], ["ml", "l", "kg"], "millilitres below a litre");
eq([modern({ price: "7.99", qty: "355", unit: "ml", count: "12" }).qty, modern({ price: "1", qty: "2", unit: "l", count: "" }).qty, modern({ price: "1", qty: "2", unit: "l", count: "1" }).qty], ["12×355", "2", "2"], "a pack kept before: how many moves in front");
ok(new Set(TAG_UNITS.map((u) => u.id)).size === TAG_UNITS.length && TAG_UNITS.every((u) => tagUnit(u.id) === u && u.zh && u.en), "every unit once, with both names");

/* ---------- 3. the shelf ---------- */
const run = (s: Shelf, ...acts: Act[]) => acts.reduce(shelf, s);
const keys = (text: string): Act[] => (text.match(/\.99|./g) ?? []).map((key) => ({ t: "key", key: key as Key }));
const next: Act = { t: "next" };
const unit = (id: string): Act => ({ t: "unit", id });
let s = run(start("CAD"), ...keys("5.99"), next);
eq([s.at, s.packs[0].price], [{ i: 0, f: "qty" }, "5.99"], "after a price, its size");
s = run(s, ...keys("750"), unit("ml"));
eq([s.at, s.packs[0].qty, s.packs[0].unit, s.packs[1].unit], [{ i: 1, f: "price" }, "750", "ml", "ml"], "a unit ends a size: on to the other's price, which starts in the same unit");
s = run(s, ...keys("6.62"), next, ...keys("1"));
eq([s.at, s.fix], [{ i: 1, f: "qty" }, false], "the last number is still being typed");
s = run(s, unit("l"));
eq([s.at, judge(s.packs, null).best], [null, [1]], "its unit finishes it: the keypad goes, the answer is there");
let f = run(s, { t: "at", at: { i: 0, f: "price" } });
eq([f.fresh, f.fix], [true, true], "a filled field tapped is marked, and is being put right");
f = run(f, ...keys("3"), next);
eq([f.packs[0].price, f.at], ["3", null], "the first digit replaces it, and done is done");
eq(run(start("CAD"), next).nudge, 1, "next with nothing typed: a shake");
eq(run(start("CAD"), ...keys("12.99"), next, unit("lb")).packs[0].qty, "1", "$12.99, a pound: nobody types the 1");
eq(run(start("CAD"), ...keys("12.99"), next, unit("g")).at, { i: 0, f: "qty" }, "grams alone wait for how many");
eq([example("CAD").sample, judge(example("CAD").packs, null).best], [true, [0]], "a first visit sees an example, where the small one wins");
const own = run(example("CNY"), { t: "at", at: { i: 1, f: "price" } }, ...keys("9"));
eq([own.sample, own.packs[0].price, own.packs[1].price, own.packs[1].cur], [false, "", "9", "CNY"], "which goes at the first tap");
const three = run(s, { t: "add" }, ...keys("4"), next, ...keys("400"), unit("ml"));
eq([three.packs.length, three.at, judge(three.packs, null).best], [3, null, [1]], "a third thing, in turn");
eq(run(three, { t: "remove", i: 1 }).packs.map((x) => x.price), ["5.99", "4"], "and one taken away");
eq(run(s, { t: "add" }, { t: "hide" }).packs.length, 2, "one added and left empty is gone with the keypad");
const cleared = run(s, { t: "clear" });
eq([cleared.packs.every((x) => !x.price && !x.qty), cleared.packs[0].unit, cleared.at], [true, "ml", { i: 0, f: "price" }], "cleared, it starts over, in the unit it was in");
eq([run(cleared, { t: "undo" }).packs[1].price, run(cleared, ...keys("1"), { t: "undo" }).packs[1].price], ["6.62", ""], "and can be put back until something is typed");
const us = run(start("CAD"), { t: "cur", code: "USD" }, ...keys("5"), next, unit("gal"), { t: "cur", code: "CAD" });
eq([us.packs[0].cur, us.packs[1].cur, us.cur], ["USD", "CAD", "USD"], "each has its own currency; the empty ones follow the last one picked");
eq(run(start("CAD"), { t: "cur", code: "CNY", all: true }).packs.map((x) => x.cur), ["CNY", "CNY"], "without rates it is one currency for all");
const shot = run(example("CAD"), { t: "read", packs: [p("7.99", "12×355"), p("3.29", "2", "l")] });
eq([shot.sample, shot.at, judge(shot.packs, null).best], [false, null, [1]], "two tags off a photo are the whole shelf");
const half = run(start("CAD"), { t: "read", packs: [{ price: "7.99", qty: "12×355", unit: "ml" }] });
eq([half.packs[0].qty, half.packs[0].cur, half.at], ["12×355", "CAD", { i: 1, f: "price" }], "one tag waits for the other");
eq(run(half, { t: "read", packs: [{ price: "3.29", qty: "2", unit: "l" }] }).packs.map((x) => x.price), ["7.99", "3.29"], "which a second photo can be");
eq(run(s, { t: "read", packs: [{ price: "1", qty: "1", unit: "l" }] }).packs.length, 3, "with both filled in, one more photo is a third thing");
eq(missing([blank("CAD"), blank("CAD")], { i: 1, f: "qty" }), { i: 0, f: "price" }, "after the last field comes the first empty one");
eq(run({ ...start("CAD"), at: null }, ...keys("5")).packs[0].price, "", "a key with no field picked does nothing here");

/* ---------- 4. the words ---------- */
const per = () => ({ price: "$0.66", unit: "100 毫升" });
const zh = headline("zh", oil, [p("5.99", "750"), p("6.62", "1", "l")], per);
eq([zh.title, zh.line], ["右边更划算", "同样买 1 升，省 $1.37。"], "the answer in Chinese");
const en = headline("en", oil, [p("5.99", "750"), p("6.62", "1", "l")], per);
eq([en.title, en.line], ["The right one wins", "Same 1 L for $1.37 less."], "and in English");
eq(headline("zh", small, [p("5.49", "355"), p("12.49", "650")], per).line, "小的反而便宜。同样买 355 毫升，省 $1.33。", "the small one winning is worth saying");
eq(headline("zh", five, Array(5).fill(p("5", "1", "lb")), per).title, "第 2 个和第 3 个一样划算", "a tie at the top names both");
eq([which("zh", 1, 2), which("zh", 1, 3), which("en", 3, 4)], ["右边", "中间", "number 4"], "left and right, the middle, then numbers");
eq([useUpText("zh", oil, 2), useUpText("en", oil, 2), useUpText("zh", small, 2)], ["右边量大，用掉 83% 以上才真的省。", "Only cheaper if you use up 83% of it.", null], "a big pack has to be used up");
eq([money("en", 1234.5, "CAD"), money("zh", 0.01367, "CAD"), money("zh", 2481.4, "JPY"), roundSum("zh", 5, "USD")], ["$1,234.50", "$0.0137", "JP¥2,481", "US$5"], "money");
eq([sizeText("zh", p("1", "12×355")), sizeText("en", p("1", "1", "each")), sizeText("en", p("1", "12", "each")), amountText("zh", 0.626, "volume", null), amountText("en", 1.25, "mass", null)], ["12 × 355 毫升", "1 item", "12 items", "626 毫升", "1.25 kg"], "sizes and amounts");
ok(Object.values(W).every((w) => w.zh.trim() && w.en.trim()), "every word is there in both languages");

const nothing = judge([p("", ""), p("", "")], null);
eq([headline("zh", nothing, [p("", ""), p("", "")], () => ({ price: "", unit: "" })).line, headline("zh", nothing, [p("", ""), p("", "")], () => ({ price: "", unit: "" }), false).line], ["照着价签打数字，或者直接拍一张。", "照着价签，把价格和分量打进来。"], "nobody who can't have a photo read is told to take one");

console.log(failed ? `\n${failed} failed` : "\nall good");
process.exit(failed ? 1 : 0);
