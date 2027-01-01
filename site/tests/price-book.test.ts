/*
 * 记价本 · Price book (/tools/price). Run with `npx tsx tests/price-book.test.ts`
 *  1. A book from outside: what is kept of it, what isn't, how much fits (src/shared/priceBook.ts).
 *  2. Two phones' books put together: the same whichever way round, however often.
 *  3. What people do: write one down, put it right, take it out and back, another name (src/tools/price/book.ts).
 *  4. The lowest price: which one it is, in which unit and which money.
 *  5. The shelf while it is about one thing: today next to the lowest (price/shelf.ts), and what is said (words.ts).
 */
import { BOOK_BYTES, clean, mergeBooks, MOST_ITEMS, MOST_SEEN, nameKey, NAME_LENGTH, onShelf, readBook, type Item, type Seen } from "../src/shared/priceBook";
import { asMemo, asSeen, byName, COMMON, gelOf, GELS, inWords, lowest, newId, perOf, putBack, rename, see, seenIn, shopNow, shops, takeOut, unmet, unsee, usualUnit } from "../src/tools/price/book";
import { basisOf, judge, tagUnit } from "../src/tools/price/compare";
import { shelf, startWith, type Act, type Shelf } from "../src/tools/price/shelf";
import { aboutLine, aboutPoster, dayText, money, notedLine, unitName, W, type Lang } from "../src/tools/price/words";
import type { Rates } from "../src/tools/money";
import type { Pack } from "../src/tools/units";

let failed = 0;
function ok(cond: unknown, msg: string) {
  if (cond) console.log("ok  ", msg);
  else {
    failed++;
    console.log("FAIL", msg);
  }
}
const eq = (got: unknown, want: unknown, msg: string) => ok(JSON.stringify(got) === JSON.stringify(want), `${msg}${JSON.stringify(got) === JSON.stringify(want) ? "" : ` → ${JSON.stringify(got)}, wanted ${JSON.stringify(want)}`}`);

const NOW = Date.UTC(2026, 11, 22, 20);
// (it is that day for the words too: as the year turned, "12月12日" became "2026年12月", and this failed on every branch)
Date.now = () => NOW;
const DAY = 86_400_000;
const at = (days: number) => NOW - days * DAY;
const seen = (days: number, price: string, qty = "12", unit = "each", more: Partial<Seen> = {}): Seen => ({ at: at(days), price, qty, unit, cur: "CAD", ...more });
const item = (id: string, name: string, list: Seen[], t = Math.max(...list.map((s) => s.at), 1), made = 1_000 + id.charCodeAt(0)): Item => ({ id, name, made, t, seen: list });
const eggs = item("eggs", "鸡蛋", [seen(40, "5.99"), seen(10, "4.99", "12", "each", { where: "Costco" }), seen(2, "8.49", "18")]);

/* ---------- 1. a book from outside ---------- */
eq(readBook([eggs], NOW), [eggs], "a good book comes through as it was");
eq([readBook(null), readBook("[]"), readBook({ length: 3 }), readBook([null, 1, "x", {}, { id: "a" }])], [[], [], [], []], "and nonsense is nothing");
const odd = (patch: Record<string, unknown>) => readBook([{ ...eggs, ...patch }], NOW).length;
eq([odd({ id: "../x" }), odd({ id: "abc" }), odd({ t: "1" }), odd({ t: NOW + 3 * DAY }), odd({ name: "   " }), odd({ name: 7 }), odd({ seen: [] }), odd({ seen: "x" }), odd({ made: undefined })], [0, 0, 0, 0, 0, 0, 0, 0, 0], "a strange id, a time to come, no name or no price: left out");
const strange = (patch: Record<string, unknown>) => readBook([{ ...eggs, seen: [{ ...seen(1, "5.99"), ...patch }] }], NOW).length;
eq([strange({ price: "5.9999" }), strange({ price: "-1" }), strange({ price: "<b>" }), strange({ price: 5.99 }), strange({ qty: "0" }), strange({ qty: "12×0" }), strange({ qty: "1×2×3" }), strange({ unit: "stone" }), strange({ cur: "XYZ" }), strange({ cur: "cad" }), strange({ at: Infinity })], Array(11).fill(0), "a price, a size, a unit or a currency the tool can't have written: left out");
eq(readBook([{ ...eggs, seen: [seen(1, "5.99", "12×355", "ml", { where: "  T&T \n Metrotown \u202e " })] }], NOW)[0].seen[0], { at: at(1), price: "5.99", qty: "12×355", unit: "ml", cur: "CAD", where: "T&T Metrotown" }, "a shop is one plain line");
eq(Object.keys(readBook([{ ...eggs, hack: 1, seen: [{ ...seen(1, "5.99"), hack: 1 }] }], NOW)[0]), ["id", "name", "made", "t", "seen"], "nothing else comes along");
eq([clean("  三文鱼   柳 "), clean("a".repeat(90)).length, clean("👨‍👩‍👧蛋".repeat(20)).length > 0, clean(null)], ["三文鱼 柳", NAME_LENGTH, true, ""], "a name is a short line");
eq(readBook([{ ...eggs, seen: Array.from({ length: 30 }, (_, i) => seen(30 - i, String(i + 1))) }], NOW)[0].seen.map((s) => s.price), Array.from({ length: MOST_SEEN }, (_, i) => String(21 + i)), "the latest prices are the ones that fit");
const many = Array.from({ length: 90 }, (_, i) => item(`item${i}`, `东西${i}`, [seen(90 - i, "1.99")], at(90 - i), i + 1));
eq([readBook(many, NOW).length, readBook(many, NOW)[0].name, readBook(many, NOW).at(-1)!.name], [MOST_ITEMS, "东西30", "东西89"], "sixty things: the ones left alone longest make room");
const full = Array.from({ length: MOST_ITEMS }, (_, i) => item(`abcdefghij${String(i).padStart(4, "0")}`, `${"长".repeat(NAME_LENGTH - 2)}${String(i).padStart(2, "0")}`, Array.from({ length: MOST_SEEN }, (_, k) => seen(k + 1, "12345678.999", "1234567.999×1234567.999", "impgal", { where: "店".repeat(NAME_LENGTH) }))));
eq(readBook(full, NOW).length, MOST_ITEMS, "a book as full as they come is a good book");
ok(new TextEncoder().encode(JSON.stringify(readBook(full, NOW))).length < BOOK_BYTES * 2 && JSON.stringify(full).length < BOOK_BYTES, `and it fits: ${JSON.stringify(full).length} of ${BOOK_BYTES}`);
eq([readBook([{ id: "gone", made: 5, t: at(10), gone: true, name: "x", seen: [seen(1, "1")] }], NOW), readBook([{ id: "gone", made: 5, t: at(200), gone: true }], NOW)], [[{ id: "gone", name: "", made: 5, t: at(10), seen: [], gone: true }], []], "what was taken out is remembered for a while, without what it was");

/* ---------- 2. two phones ---------- */
const milk = item("milk", "牛奶", [seen(3, "6.29", "4", "l")]);
const later: Item = { ...eggs, t: NOW, seen: [...eggs.seen, seen(0, "3.99")] };
const same = (a: Item[], b: Item[], msg: string) => {
  const ab = mergeBooks(a, b);
  eq(mergeBooks(b, a), ab, `${msg}: the same the other way round`);
  eq(mergeBooks(ab, a), ab, `${msg}: and again`);
  eq(mergeBooks(ab, ab), ab, `${msg}: and with itself`);
  eq(readBook(ab, NOW), ab, `${msg}: and it reads back as it is`);
  return ab;
};
eq(same([eggs], [milk], "one thing each").map((i) => i.name), ["鸡蛋", "牛奶"], "both are there");
eq(same([eggs], [later], "the same thing, changed on one phone")[0].seen.length, 4, "the later one counts");
eq(same([takeOut([eggs], "eggs", NOW)[0]], [eggs], "taken out on one phone"), [{ id: "eggs", name: "", made: eggs.made, t: NOW, seen: [], gone: true }], "it is gone on both");
const twin = item("zegg", "鸡 蛋", [seen(5, "4.49")], NOW, 9_000);
const one = same([eggs], [twin], "written down on both phones before they met");
eq([onShelf(one).length, one[0].id, one[0].name, one[0].seen.map((s) => s.price)], [1, "eggs", "鸡蛋", ["5.99", "4.99", "4.49", "8.49"]], "one thing, with the prices of both");
same([eggs, milk], [later, twin, { ...milk, t: milk.t, seen: [seen(3, "6.49", "4", "l")] }], "changed at the very same moment");
same(many.slice(0, 50), many.slice(40), "more than fit");

/* ---------- 3. what people do ---------- */
const id = newId();
ok(/^[a-z0-9]{10}$/.test(id) && id !== newId(), "a new thing has an id of its own");
let book: Item[] = [];
let r = see(book, { id: "aaaa", name: " Salmon " }, seen(0, "12.99", "1", "lb"), NOW);
eq([r.id, r.book], ["aaaa", [{ id: "aaaa", name: "Salmon", made: NOW, t: NOW, seen: [seen(0, "12.99", "1", "lb")] }]], "the first price starts it");
book = r.book;
r = see(book, { id: "bbbb", name: "salmon" }, seen(-0.1, "9.99", "1", "lb"), NOW + 5);
eq([r.id, r.book.length, r.book[0].seen.map((s) => s.price)], ["aaaa", 1, ["12.99", "9.99"]], "a name that is there already is that thing");
r = see(r.book, { id: "aaaa", name: "Salmon" }, { ...seen(-0.1, "9.49", "1", "lb") }, NOW + 6);
eq(r.book[0].seen.map((s) => s.price), ["12.99", "9.49"], "a number put right takes the place of the wrong one");
book = seenIn(r.book, "aaaa", at(-0.1), "Costco", NOW + 7);
eq([book[0].seen[1].where, see(book, { id: "aaaa", name: "Salmon" }, seen(-0.1, "9.59", "1", "lb"), NOW + 8).book[0].seen[1].where, "where" in seenIn(book, "aaaa", at(-0.1), "", NOW + 9)[0].seen[1]], ["Costco", "Costco", false], "the shop stays with it, and can be taken back");
const taken = takeOut(book, "aaaa", NOW + 10);
eq([onShelf(taken).length, putBack(taken, book[0], NOW + 11)[0].seen.length, putBack(taken, book[0], NOW)[0].t > taken[0].t], [0, 2, true], "taken out, and put back as it was");
const back = see(taken, { id: "aaaa", name: "Salmon" }, seen(0, "1.99", "1", "lb"), NOW + 12).book;
eq([back.length, onShelf(back).length], [1, 1], "written down again it is one thing, not two with one id");
eq([unsee(book, "aaaa", at(-0.1), NOW + 13)[0].seen.map((s) => s.price), unsee(unsee(book, "aaaa", at(-0.1), NOW + 13), "aaaa", at(0), NOW + 14)[0].gone], [["12.99"], true], "a price crossed out; the last one takes the thing with it");
const two = [eggs, milk];
eq([rename(two, "eggs", "走地鸡蛋", NOW)[0].name, rename(two, "eggs", "  ", NOW)[0].name, rename(two, "eggs", "牛 奶", NOW)[0].name, rename(two, "eggs", "鸡蛋 ", NOW)[0].name], ["走地鸡蛋", "鸡蛋", "鸡蛋", "鸡蛋"], "another name, unless it is none or another thing's");
ok(rename(two, "eggs", "走地鸡蛋", eggs.t - 50)[0].t > eggs.t, "a phone whose clock is behind still says it last");
let long: Item[] = [item("long", "酱油", [seen(100, "0.99", "1", "l")])];
for (let k = 0; k < 20; k++) long = see(long, { id: "long", name: "酱油" }, seen(50 - k, "3.99", "1", "l"), NOW + k).book;
eq([long[0].seen.length, long[0].seen[0].price], [MOST_SEEN, "0.99"], "the lowest one is never pushed out by newer ones");
eq([asSeen({ price: "5.99", qty: "12×355", unit: "ml", cur: "USD" }, 5, "CAD"), asSeen({ price: "5.99", qty: "", unit: "ml" }, 5, "CAD"), asSeen({ price: "5.99", qty: "1", unit: "kg" }, 5, "CAD")?.cur], [{ at: 5, price: "5.99", qty: "12×355", unit: "ml", cur: "USD" }, null, "CAD"], "a tag as a price seen, once it is filled in");

/* ---------- the names on offer ---------- */
ok(COMMON.every((c) => tagUnit(c.unit).id === c.unit && nameKey(c.zh) === nameKey(c.en)) && new Set(COMMON.map((c) => nameKey(c.zh))).size === COMMON.length, "every common thing has a unit a tag can be in, and is one thing by either of its names");
eq([usualUnit("鸡蛋"), usualUnit(" eggs "), usualUnit("soysauce"), usualUnit("洗发水")], ["each", "each", "ml", undefined], "its usual unit, in either language");
eq([gelOf("鸡蛋") === gelOf("Eggs"), gelOf("洗发水") === gelOf("洗发水"), GELS.includes(gelOf("洗发水"))], [true, true, true], "a jar's color goes by its name");
eq([unmet(two).some((c) => c.zh === "鸡蛋"), unmet(two)[0].zh], [false, "大米"], "what is in the book isn't offered again");
eq([shops("zh", two).slice(0, 3), shops("en", two).slice(0, 3)], [["Costco", "大统华", "Superstore"], ["Costco", "T&T", "Superstore"]], "shops, in the language of the page");
const tnt = seenIn(two, "milk", at(3), "T&T", NOW);
eq([shops("zh", tnt)[0], shops("zh", tnt).filter((x) => x === "大统华" || x === "T&T").length], ["大统华", 1], "one picked in the other language is there once, by its name in this one");
const own = [item("eggs", "鸡蛋", [seen(3, "4.99", "12", "each", { where: "大统华" })]), item("oats", "Rolled oats", [seen(2, "3.49", "900", "g", { where: "costco" }), seen(1, "3.99", "900", "g", { where: "街角小店" })])];
eq(inWords(own, "en").map((i) => [i.name, ...i.seen.map((s) => s.where)]), [["Eggs", "T&T"], ["Rolled oats", "Costco", "街角小店"]], "the page's language for what has a name in both; one's own words stay");
eq([inWords(inWords(own, "en"), "zh").map((i) => i.name), byName(own, "eggs")?.id, see(own, { id: "new1", name: "Eggs" }, seen(0, "3.99"), NOW).id], [["鸡蛋", "Rolled oats"], "eggs", "eggs"], "and it is one thing by either name");
const both = mergeBooks([item("aaaa", "鸡蛋", [seen(3, "4.99")])], [item("bbbb", "Eggs", [seen(2, "5.99")])]);
eq([onShelf(both).length, onShelf(both)[0].seen.length], [1, 2], "one phone in Chinese and one in English: still one thing, with the prices of both");
eq([shopNow(two, NOW), shopNow(two, at(10) + 60_000), shopNow(seenIn(two, "eggs", at(2), "丰泰", NOW), at(2) + 3_600_000), shopNow([], NOW)], [undefined, undefined, "丰泰", undefined], "a shop said an hour ago is still the shop; one from last week isn't");

/* ---------- 4. the lowest ---------- */
eq([lowest(eggs)?.price, lowest(eggs, null, at(10))?.price, lowest({ seen: [] })], ["4.99", "8.49", null], "12 for $4.99 beats 18 for $8.49");
eq(lowest(item("x", "x", [seen(9, "4.99"), seen(3, "4.99")]))?.at, at(3), "the same price twice: the later one");
eq(lowest(item("x", "x", [seen(9, "0.10", "1", "lb"), seen(3, "4.99")]))?.price, "4.99", "one by weight doesn't stand against one by the piece");
const RATES = { USD: 1, CAD: 1.4, CNY: 7 } as unknown as Rates;
const abroad = item("x", "x", [seen(9, "10", "1", "kg", { cur: "CNY" }), seen(3, "4.99", "1", "kg")]);
eq([lowest(abroad, RATES)?.cur, lowest(abroad)?.cur], ["CNY", "CAD"], "another money counts once there is a rate for it");
ok(Math.abs(perOf(seen(1, "12", "2", "kg", { cur: "CNY" }), "CAD", RATES)! - 1.2) < 1e-9 && perOf(seen(1, "12", "2", "kg", { cur: "CNY" }), "CAD") === null, "12 yuan for two kilos is $1.20 a kilo; without a rate nobody knows");

/* ---------- 5. the shelf about one thing ---------- */
const play = (s: Shelf, ...acts: (Act | string)[]) => acts.reduce<Shelf>((x, a) => shelf(x, typeof a === "string" ? { t: "key", key: a as never } : a), s);
const first = startWith(null, "CAD", "each");
eq([first.packs.length, first.at], [1, { i: 0, f: "price" }], "the first time there is one tag");
const told = play(first, "5", ".99", { t: "next" }, "1", "2", { t: "next" });
eq([told.packs, told.at], [[{ price: "5.99", qty: "12", unit: "each", cur: "CAD" }], null], "a price and a size, and it is done");
eq([play(told, { t: "clear" }).packs.length, play(told, { t: "hide" }).packs.length, play(told, { t: "remove", i: 0 }).packs.length], [1, 1, 1], "it stays one tag");
const memo = asMemo(lowest(eggs)!);
eq(memo, { price: "4.99", qty: "12", unit: "each", cur: "CAD", memo: at(10), where: "Costco" }, "what is remembered says when and where");
const next = startWith(memo, "USD");
eq([next.packs[0].memo, next.packs[1], next.at], [at(10), { price: "", qty: "", unit: "each", cur: "CAD" }, { i: 1, f: "price" }], "after that, today's tag is next to it, in its money and unit");
const now2 = play(next, "3", ".99", { t: "next" }, "1", "2", { t: "next" });
eq([now2.at, now2.packs[1].price], [null, "3.99"], "today's is filled in");
eq([play(now2, { t: "at", at: { i: 0, f: "price" } }) === now2, play(now2, { t: "remove", i: 0 }) === now2, play(now2, { t: "clear" }).packs[0].memo], [true, true, at(10)], "nobody types over what is remembered, or clears it");
eq(play(next, { t: "cur", code: "USD", all: true }).packs.map((x) => x.cur), ["CAD", "USD"], "or turns its money into another");
const snap = play(next, { t: "read", packs: [{ price: "4.49", qty: "12", unit: "each", cur: "CAD" }] });
eq([snap.packs.map((x) => x.price), snap.at], [["4.99", "4.49"], null], "a tag read off a photo is today's");
eq(play(next, { t: "read", packs: [{ price: "4.49", qty: "12", unit: "each" }, { price: "6.49", qty: "18", unit: "each" }] }).packs.map((x) => x.price), ["4.99", "4.49", "6.49"], "two of them stand next to what is remembered");
eq(play(now2, { t: "clear" }, { t: "undo" }).packs.map((x) => x.price), ["4.99", "3.99"], "cleared, and put back");

/* ---------- what is said ---------- */
// (as the page says that day today: in another year, the year and the month; the days themselves are checked below)
const day10 = { zh: dayText("zh", at(10)), en: dayText("en", at(10)) };
const told2 = (packs: Pack[], lang: Lang = "zh", noted = true, name = "鸡蛋") => {
  const look = judge(packs, null);
  const per = (i: number) => {
    const u = basisOf(look.kinds[i], undefined, packs);
    return { price: look.per[i] === null ? "" : money(lang, look.per[i]! * u.size, look.cur), unit: unitName(lang, u, 1) };
  };
  const { title, line } = aboutLine(lang, name, look, packs, per, noted);
  return { said: [title, line], per, look };
};
const tag = (price: string, qty = "12", unit = "each"): Pack => ({ price, qty, unit, cur: "CAD" });
eq(told2([tag("", "")]).said, ["鸡蛋今天多少钱？", "填好价格和分量，就记下来了。"], "the first time: what is it today");
eq(told2([tag("5.99")]).said, ["记下了", "鸡蛋每个 $0.50。下次点一下，就能比。"], "and it is written down");
eq(told2([tag("5.99")], "zh", false).said[0], "每个 $0.50", "or it isn't, and then nobody says so");
eq(told2([memo, tag("", "")]).said, ["鸡蛋今天多少钱？", "记过的最低价是每个 $0.42。"], "after that, with the lowest so far");
eq(told2([memo, tag("3.99")]).said, ["真便宜", "照记过的最低价，这份要 $4.99，省 $1.00。"], "cheaper than ever: a real deal, and what it would have been");
eq(told2([memo, tag("5.99")]).said, ["不算便宜", "照记过的最低价，这份只要 $4.99。"], "dearer: not one, and what it could be");
eq(told2([memo, tag("7.49", "18")]).said, ["和最低价一样", `每个 $0.42，和${day10.zh}那次一样便宜。`], "the same by the piece");
eq(told2([memo, tag("2.99", "1", "lb")]).said, ["这回没法比", "上次按个数记的，今天按重量。换成同一种单位再试。"], "by weight today: they can't be held against each other");
eq([told2([memo, tag("3.99")], "en", true, "Eggs").said, told2([memo, tag("5.99")], "en", true, "Eggs").said, told2([memo, tag("7.49", "18")], "en", true, "Eggs").said, told2([memo, tag("", "")], "en", true, "Eggs").said, told2([tag("5.99")], "en", true, "Eggs").said], [["A real deal", "At your best price it would be $4.99. You save $1.00."], ["Not a deal", "At your best price this one would be $4.99."], ["Same low price", `$0.42 per item, the same as on ${day10.en}.`], ["Eggs today?", "Your best so far is $0.42 per item."], ["Saved", "Eggs, $0.50 per item. Next time, one tap compares it."]], "and in English");
eq([told2([tag("", "")], "zh", true, "有机散养走地鸡蛋一打").said[0], told2([tag("", "")], "en", true, "Extra virgin olive oil").said[0]], ["有机散养走地鸡蛋…今天多少钱？", "Extra virgin… today?"], "a long name is cut, so the question stays on its line");
const shot = (lang: Lang, name: string, shop?: string) => {
  const packs = [memo, tag("3.99")];
  const { per, look } = told2(packs, lang);
  return Object.values(aboutPoster(lang, name, shop, look, packs, per));
};
eq([shot("zh", "鸡蛋", "大统华"), shot("zh", "鸡蛋", "Costco"), shot("zh", "鸡蛋"), shot("en", "Eggs", "T&T")], [["鸡蛋真便宜", "今天大统华每个 $0.33，以前最低 $0.42。"], ["鸡蛋真便宜", "今天 Costco 每个 $0.33，以前最低 $0.42。"], ["鸡蛋真便宜", "今天每个 $0.33，以前最低 $0.42。"], ["Eggs: a real deal", "$0.33 per item today at T&T. Best before: $0.42."]], "on a picture for somebody else it says what, where and how much");
eq([notedLine("zh", "每个 $0.30", null, 0), notedLine("zh", "每个 $0.30", "每个 $0.42", 27), notedLine("zh", "每个 $0.50", "每个 $0.42", -1), notedLine("zh", "每个 $0.42", "每个 $0.42", 0)], ["每个 $0.30，这是头一回记它。", "每个 $0.30，比以前的最低价低 27%。", "每个 $0.50，以前最低是每个 $0.42。", "每个 $0.42，和以前的最低价一样。"], "out of a comparison: how it stands next to the lowest before");
const JUNE = new Date(2026, 5, 7, 12).getTime();
eq([dayText("zh", JUNE, false, JUNE + 3_600_000), dayText("zh", JUNE, false, JUNE + 40 * DAY), dayText("zh", JUNE, true, JUNE + 40 * DAY), dayText("zh", JUNE, true, JUNE + 400 * DAY), dayText("zh", JUNE, false, JUNE + 400 * DAY), dayText("en", JUNE, false, JUNE + 40 * DAY)], ["今天", "6月7日", "6/7", "2026/6", "2026年6月", "Jun 7"], "a day, as short as its tag");
ok(Object.values(W).every((w) => w.zh && w.en), "everything in both languages");

console.log(failed ? `\n${failed} FAILED` : "\nall ok");
process.exit(failed ? 1 : 0);
