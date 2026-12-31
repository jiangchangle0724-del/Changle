/**
 * 所有人 (src/split/everyone.ts; Steve, 2026-12-30: 可以一键删除，和手动添加新的玩家，并且会弹出一个选项问你是不是要apply 到所有的账单里面):
 * somebody who comes in counted in on what was bought before, or somebody who leaves taken out of it, and each taken back
 * again to the cent. By hand, then over made-up ledgers. Run with `npx tsx tests/split-everyone.test.ts`.
 */
import { applyChange, type Change } from "../src/split/changes";
import { balances, boughtOf, expensesOf, headOf, portionsOf, roundOf, settlement, sinceSquare, type Expense, type Item, type Ledger } from "../src/split/core";
import { blankDraft, draftLike } from "../src/split/draft";
import { bears, cameIn, countIn, earlier, madeOf, takeOff, tiesOf } from "../src/split/everyone";
import { rollOf, seated } from "../src/split/lines";
import { startLedger } from "../src/split/ops";
import { readSentence } from "../src/split/sentence";
import { randomLedger, rng } from "./split/ledgers";

let failed = 0;
const ok = (cond: unknown, msg: string) => {
  if (!cond) failed++;
  console.log(cond ? "ok  " : "FAIL", msg);
};
/** The same, whatever order the keys are in. */
const canon = (x: unknown): string => JSON.stringify(x, (_k, v: unknown) => (v && typeof v === "object" && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1))) : v));
const eq = (got: unknown, want: unknown, msg: string) => ok(canon(got) === canon(want), canon(got) === canon(want) ? msg : `${msg} → ${canon(got)}, wanted ${canon(want)}`);

const DAY = 86_400_000;
const NOW = Date.UTC(2026, 11, 31, 20);
const go = (l: Ledger, ...changes: Change[]) =>
  changes.reduce((x, c) => {
    const next = applyChange(x, c);
    if (!next) ok(false, `${c.do} should go through`);
    return next ?? x;
  }, l);
let turn = 0;
const spent = (id: string, payer: string, amount: number, split: Expense["split"] | string[], more: Partial<Expense> = {}): Change => ({
  do: "expense",
  expense: { kind: "expense", id, at: ++turn, payer, amount, note: id, split: Array.isArray(split) ? { how: "equal", among: split } : split, rot: turn, ...more },
});
const paid = (id: string, from: string, to: string, amount: number): Change => ({ do: "transfer", transfer: { id, at: ++turn, from, to, amount } });
const joins = (id: string, name: string): Change => ({ do: "member", member: { id, name } });

const three = startLedger("L", "周末", "CAD", [
  { id: "a", name: "小北" },
  { id: "b", name: "小美" },
  { id: "c", name: "阿杰" },
]);
const abc = ["a", "b", "c"];

// ---------- 1. somebody comes in ----------
{
  const before = go(three, spent("火锅", "a", 9000, abc), spent("饮料", "b", 2000, ["a", "b"]), spent("民宿", "a", 40000, { how: "shares", shares: { a: 2, b: 1, c: 1 } }), spent("雪票", "c", 30000, { how: "exact", amounts: { a: 10000, b: 10000, c: 10000 } }), spent("押金", "a", 3000, abc, { refund: true }));
  const l = go(before, joins("d", "老王"));
  const found = earlier(l, ["d"]);
  eq([found.all.map((x) => [x.entry.id, x.ours]), found.typed], [[["押金", true], ["民宿", true], ["饮料", false], ["火锅", true]], 1], "what they could be counted in on, the latest first: everybody's are 都算上's, what two shared isn't, and typed amounts can't take anyone in");
  const all = countIn(l, found.all.filter((x) => x.ours).map((x) => x.entry.id), ["d"]);
  const with4 = madeOf(l, all.go);
  const split = (id: string) => (with4.entries.find((e) => e.id === id) as Expense).split;
  eq([split("火锅"), split("民宿"), split("饮料"), split("押金")], [{ how: "equal", among: ["a", "b", "c", "d"] }, { how: "shares", shares: { a: 2, b: 1, c: 1, d: 1 } }, { how: "equal", among: ["a", "b"] }, { how: "equal", among: ["a", "b", "c", "d"] }], "evenly with the rest, one share where it goes by shares, a refund too");
  eq(bears(with4, ["d"]), 2250 + 8000 - 750, "what they then bear, all told");
  eq(Object.values(balances(with4)).reduce((n, x) => n + x, 0), 0, "and it still comes to nothing");
  eq(madeOf(with4, cameIn([{ id: "d", name: "老王" }], all)), before, "撤销: everything as it was, and they are off the ledger");
  eq(madeOf(l, cameIn([{ id: "d", name: "老王" }])), before, "只算以后的, and 撤销: off the ledger");
  const two = go(before, joins("d", "老王"), joins("e", "Kevin"));
  const both = countIn(two, ["火锅"], ["d", "e"]);
  eq(both.go, [{ do: "edit", entry: "火锅", to: { payer: "a", amount: 9000, note: "火锅", split: { how: "equal", among: ["a", "b", "c", "d", "e"] } } }], "two who came in at once: one change for each expense");
  eq(earlier(madeOf(l, all.go), ["d"]).all.map((x) => x.entry.id), ["饮料"], "counted in already: not asked of again");
}

// started alone, everything put down for oneself, and then the others: it is everybody's
{
  const alone = go(startLedger("L", "晚饭", "CAD", [{ id: "a", name: "小北" }]), spent("晚饭", "a", 9000, ["a"]), spent("奶茶", "a", 900, ["a"]));
  const l = go(alone, joins("b", "小美"), joins("c", "阿杰"));
  eq(earlier(l, ["b", "c"]).all.map((x) => x.ours), [true, true], "started alone, then the others came in: both of them are everybody's");
}

// a ledger kept for months: what was squared up already isn't 都算上's, but can be picked
{
  const old = go(three, spent("十一月", "a", 9000, abc), paid("p1", "b", "a", 3000), paid("p2", "c", "a", 3000), spent("十二月", "a", 9900, abc));
  eq([roundOf(old).map((e) => e.id), sinceSquare(old).length], [["十二月"], 0], "this round's: what came after everyone was square");
  const l = go(old, joins("d", "老王"));
  eq(earlier(l, ["d"]).all.map((x) => [x.entry.id, x.ours]), [["十二月", true], ["十一月", false]], "last month's was settled: only this one's is everybody's to share");
  const square = go(old, paid("p3", "b", "a", 3300), paid("p4", "c", "a", 3300));
  eq(roundOf(square).map((e) => e.id), ["十二月", "p3", "p4"], "everyone square now: the round that just ended");
}

// somebody who isn't counted any more doesn't have to be in it for it to be everybody's
{
  const gone = go(three, spent("火锅", "a", 9000, abc), { do: "away", member: "c", away: true }, spent("早饭", "a", 3000, ["a", "b"]), joins("d", "老王"));
  eq(earlier(gone, ["d"]).all.map((x) => [x.entry.id, x.ours]), [["早饭", true], ["火锅", true]], "shared by all who are still counted");
}

// by its receipt: they share the lines nobody had
{
  const items: Item[] = [
    { id: "i1", name: "烤鸭", amount: 6000, by: { a: 1 } },
    { id: "i2", name: "春卷", amount: 3000 },
  ];
  const l = go(three, spent("酒楼", "a", 9000, abc, { items }), joins("d", "老王"));
  const next = madeOf(l, countIn(l, ["酒楼"], ["d"]).go);
  eq([portionsOf(next.entries[0] as Expense, next), (next.entries[0] as Expense).items], [{ a: 6750, b: 750, c: 750, d: 750 }, items], "who had which line stays, and the rest is for four");
}

// ---------- 2. somebody leaves ----------
{
  const items: Item[] = [
    { id: "i1", name: "烤鸭", amount: 6000, by: { a: 1, c: 2 } },
    { id: "i2", name: "春卷", amount: 3000, by: { c: 1 } },
  ];
  const l = go(
    three,
    { do: "pay", member: "c", pay: "jie@example.com" },
    spent("火锅", "a", 9001, abc),
    spent("民宿", "b", 40000, { how: "shares", shares: { a: 2, b: 1, c: 1 } }),
    spent("酒楼", "a", 9000, abc, { items }),
    spent("饮料", "b", 2000, ["a", "b"]),
    { do: "hub", member: "c" },
  );
  const off = takeOff(l, "c")!;
  eq([off.n, off.amount], [3, (portionsOf(l.entries[0] as Expense, l).c ?? 0) + 10000 + 7000], "in three of them, and what that came to for them");
  const next = madeOf(l, off.go);
  eq([next.members.map((m) => m.id), next.entries.map((e) => (e as Expense).split), (next.entries[2] as Expense).items!.map((it) => it.by ?? null), "hub" in next], [["a", "b"], [{ how: "equal", among: ["a", "b"] }, { how: "shares", shares: { a: 2, b: 1 } }, { how: "equal", among: ["a", "b"] }, { how: "equal", among: ["a", "b"] }], [{ a: 1 }, null], false], "off the ledger: the others share it, their lines are nobody's, and nobody pays through them");
  eq(Object.values(balances(next)).reduce((n, x) => n + x, 0), 0, "and it still comes to nothing");
  eq(madeOf(next, off.back), l, "撤销: everything as it was, their 收款方式, their place, their lines and who everyone pays through included");
  const last = off.go.at(-1);
  eq(last, { do: "remove", member: "c", name: "阿杰" }, "the record can still say who it was");
}

// in the middle of the roster: the odd cents are whose they were
{
  const l = go(three, spent("一", "a", 1000, abc), spent("二", "c", 1000, abc), spent("三", "a", 1000, abc));
  const off = takeOff(l, "b")!;
  eq(madeOf(madeOf(l, off.go), off.back), l, "somebody in the middle: back in the middle");
  eq(balances(madeOf(madeOf(l, off.go), off.back)), balances(l), "to the cent");
}

// what holds somebody
{
  const l = go(three, spent("火锅", "c", 9000, abc), spent("打车", "a", 3000, { how: "exact", amounts: { a: 1000, c: 2000 } }), spent("口罩", "a", 500, ["c"]), paid("p", "c", "a", 100), spent("补", "a", 100, ["c"], { offset: true }), spent("带", "a", 100, ["c"], { carried: { from: "old", name: "上一本" } }));
  const ties = tiesOf(l, "c")!;
  eq([ties.paid.map((e) => e.id), ties.typed.map((e) => e.id), ties.alone.map((e) => e.id), ties.moved, ties.changed, ties.brought], [["火锅"], ["打车"], ["口罩"], 1, 1, 1], "money they paid, an amount typed as theirs, what is only theirs, a transfer, an amount changed, and what was brought from another ledger");
  eq([takeOff(l, "c"), takeOff(l, "zz"), tiesOf(l, "b")], [null, null, null], "then they can't be taken out of it; somebody else can");
  const several = go(three, spent("聚餐", "a", 9000, ["a", "b"], { payers: { a: 4000, c: 5000 } }));
  eq(tiesOf(several, "c")?.paid.length, 1, "one of several who paid: held too");
  const out = go(three, spent("火锅", "c", 9000, abc), { do: "out", entry: "火锅", at: 99 });
  eq([tiesOf(out, "c"), takeOff(out, "c")?.n], [null, 0], "what was deleted holds nobody");
  const only = startLedger("L", "x", "CAD", [{ id: "a", name: "A" }]);
  eq(takeOff(only, "a"), null, "the last one stays");
}

// 代付: whoever they paid for, or who paid for them
{
  const covers = (id: string, who: string, by: string): Change => spent(id, who, 100, [by], { offset: true, covers: true, category: "other" });
  const l = go(three, joins("d", "老王"), spent("火锅", "a", 12000, ["a", "b", "c", "d"]), covers("x", "c", "b"));
  eq(headOf(l, "c"), "b", "小美 pays for 阿杰");
  const off = takeOff(l, "b")!;
  const next = madeOf(l, off.go);
  eq([headOf(next, "c"), settlement(next).steps.map((s) => `${s.from}>${s.to} ${s.amount}`).sort()], ["c", ["c>a 4000", "d>a 4000"]], "whoever paid for him gone: he pays his own again");
  eq(headOf(madeOf(next, off.back), "c"), "b", "撤销: one again");
  const theirs = takeOff(l, "c")!;
  eq([madeOf(madeOf(l, theirs.go), theirs.back), madeOf(l, theirs.go).members.length], [l, 3], "who is paid for gone, and back");
}

// ---------- 3. 以后不算: what is recorded next starts without them ----------
{
  const l = go(three, spent("火锅", "a", 9000, abc), { do: "away", member: "b", away: true });
  eq([blankDraft(l, "a", NOW).among, blankDraft(l, "b", NOW).payer], [["a", "c"], "b"], "a new expense starts with the others; whoever holds the phone still pays");
  eq(draftLike(l.entries[0] as Expense, l, NOW + DAY).among, ["a", "c"], "one like another too");
  const shares = go(l, spent("民宿", "a", 9000, { how: "shares", shares: { a: 2, b: 1 } }), spent("他的", "a", 900, ["b"]));
  eq([draftLike(shares.entries.at(-2) as Expense, shares, NOW).shares, draftLike(shares.entries.at(-1) as Expense, shares, NOW).among], [{ a: 2 }, ["b"]], "by shares as well; theirs alone stays theirs");
  eq([rollOf(l).map((m) => m.id), seated(l, "c").map((m) => m.id), seated(l, "b").map((m) => m.id)], [["a", "c", "b"], ["c", "a", "b"], ["b", "a", "c"]], "in every list they come last, but on their own phone");
  const say = (text: string) => readSentence(text, l.members, "a", 3, "2026-12-31").among;
  eq([say("火锅 90 大家平分"), say("火锅 90 我和小美平分"), say("火锅 90 除了阿杰大家平分")], [["a", "c"], ["a", "b"], ["a"]], "said in a sentence: 大家 is whoever is still counted, and by name they are in it");
}

// ---------- 4. over made-up ledgers ----------
{
  let [came, left, held] = [0, 0, 0];
  let wrong = 0;
  const sum = (l: Ledger) => Object.values(balances(l)).reduce((n, x) => n + x, 0);
  const oops = (seed: number, what: string) => {
    if (++wrong < 5) console.log("FAIL", seed, what);
  };
  for (let seed = 1; seed <= 1500; seed++) {
    const r = rng(seed * 7 + 1);
    const l = randomLedger(seed);
    const n = 1 + Math.floor(r() * 2);
    const news = Array.from({ length: n }, (_, i) => ({ id: `new${i}`, name: `新${i}` }));
    const wider = madeOf(l, news.map((m): Change => ({ do: "member", member: m })));
    if (wider.members.length === l.members.length + n) {
      came++;
      const ids = news.map((m) => m.id);
      const some = earlier(wider, ids).all.filter((x) => (r() < 0.5 ? true : x.ours)).map((x) => x.entry.id);
      const both = countIn(wider, some, ids);
      const next = madeOf(wider, both.go);
      if (sum(next) !== 0) oops(seed, "comes to nothing");
      if (expensesOf(next).length !== expensesOf(l).length || some.some((id) => ids.some((x) => !(portionsOf(next.entries.find((e) => e.id === id) as Expense, next)[x] !== undefined || (next.entries.find((e) => e.id === id) as Expense).amount < next.members.length)))) oops(seed, "every one of them has a part of each");
      if (canon(madeOf(next, cameIn(news, both))) !== canon(l)) oops(seed, "taken back, as it was");
    }
    for (const m of l.members) {
      const off = takeOff(l, m.id);
      if (!off) {
        held++;
        if (!tiesOf(l, m.id) && l.members.length > 1) oops(seed, `${m.id}: nothing holds them, and still they can't go`);
        continue;
      }
      left++;
      const next = madeOf(l, off.go);
      if (next.members.some((x) => x.id === m.id) || next.members.length !== l.members.length - 1) oops(seed, `${m.id} is gone`);
      if (sum(next) !== 0 || boughtOf(next).length !== boughtOf(l).length || boughtOf(next).some((e, i) => e.amount !== boughtOf(l)[i].amount)) oops(seed, `${m.id}: everything bought is still there and comes to nothing`);
      if (canon(madeOf(next, off.back)) !== canon(l)) oops(seed, `${m.id}: back, as it was`);
      if (r() < 0.9) break;
    }
  }
  if (wrong) failed += wrong;
  ok(!wrong && came > 1000 && left > 300, `over made-up ledgers: ${came} times people came in and were counted in, ${left} times somebody left, each taken back to the letter (${held} were held by something)`);
}

console.log(failed ? `\n${failed} failure(s)` : "\nall passed");
process.exit(failed ? 1 : 0);
