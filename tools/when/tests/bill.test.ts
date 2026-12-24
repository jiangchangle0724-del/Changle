// 算账: what a gathering came to (src/engine/bill.ts, over 两清's own sums), who may put it on the ticket
// and who is told what opens it (src/room/event.ts), and the words for the group.
// Run with `npx tsx --test tests/bill.test.ts`.
import assert from "node:assert/strict";
import { test } from "node:test";
import { billOf } from "../src/engine/bill";
import { linkCard } from "../src/engine/card";
import { billSaid, billText, type Tone } from "../src/engine/copy";
import { slotBegins, slotEnds } from "../src/engine/slots";
import { spaced } from "../src/engine/text";
import type { Lang } from "../src/engine/types";
import { EventRoom, memoryStore } from "../src/room/event";
import type { Entry, Ledger } from "../../../site/src/split/core";

const PEOPLE = ["mei", "wang", "bei", "kev", "jia", "may"];
let n = 0;
const paid = (amount: number, payer: string, more: Partial<Extract<Entry, { kind: "expense" }>> = {}): Entry => ({ kind: "expense", id: `e${++n}`, at: n, payer, amount, split: { how: "equal", among: PEOPLE }, rot: 0, ...more }) as Entry;
const back = (from: string, to: string, amount: number): Entry => ({ kind: "transfer", id: `t${++n}`, at: n, from, to, amount }) as Entry;
const ledger = (entries: Entry[], more: Partial<Ledger> = {}): Ledger => ({ id: "led", name: "周五火锅", currency: "CAD", createdAt: 0, members: PEOPLE.map((id) => ({ id, name: id })), entries, ...more }) as Ledger;

test("one of them paid for everybody: what each one's part is, and who owes whom", () => {
  const one = ledger([paid(21240, "mei")]);
  assert.deepEqual(billOf(one, "mei"), { currency: "CAD", total: 21240, n: 1, people: 6, payers: ["mei"], each: { amount: 3540, of: 6 }, owes: [], owed: 17700, left: 0, clear: false });
  assert.deepEqual(billOf(one, "wang"), { currency: "CAD", total: 21240, n: 1, people: 6, payers: ["mei"], each: { amount: 3540, of: 6 }, owes: [{ to: "mei", amount: 3540 }], owed: 0, left: 0, clear: false });
});

test("an odd cent is still 'each', and what I'm shown is my own part", () => {
  const odd = ledger([paid(10000, "mei")]);
  const parts = PEOPLE.map((id) => billOf(odd, id).each!.amount);
  assert.equal(parts.reduce((a, b) => a + b, 0), 10000);
  assert.ok(Math.max(...parts) - Math.min(...parts) <= 1);
  for (const id of PEOPLE.slice(1)) assert.equal(billOf(odd, id).owes[0].amount, billOf(odd, id).each!.amount);
});

test("shared unevenly there is no 'each'; nor when it is all one person's", () => {
  assert.equal(billOf(ledger([paid(10000, "mei"), paid(5000, "kev", { split: { how: "equal", among: ["kev", "jia"] } })]), "wang").each, null);
  assert.equal(billOf(ledger([paid(10000, "mei", { split: { how: "equal", among: ["jia"] } })]), "jia").each, null);
  // someone who has no part in it is shown the others'
  assert.deepEqual(billOf(ledger([paid(9000, "mei", { split: { how: "equal", among: ["mei", "kev", "jia"] } })]), "wang").each, { amount: 3000, of: 3 });
});

test("several things paid for: whoever paid the most comes first, a refund comes off", () => {
  const many = ledger([paid(3000, "wang"), paid(12000, "mei"), paid(6000, "wang"), paid(1500, "kev", { refund: true })]);
  const bill = billOf(many, "jia");
  assert.equal(bill.total, 19500);
  assert.equal(bill.n, 4);
  assert.deepEqual(bill.payers, ["mei", "wang"], "whoever got money back paid nothing");
});

test("people pay each other back: how many are left, and when it's all square", () => {
  const start = [paid(21240, "mei")];
  const some = ledger([...start, back("wang", "mei", 3540), back("bei", "mei", 3540)]);
  assert.equal(billOf(some, "mei").left, 3);
  assert.equal(billOf(some, "mei").owed, 3540 * 3);
  assert.deepEqual([billOf(some, "wang").owes, billOf(some, "wang").clear], [[], false]);
  const all = ledger([...start, ...PEOPLE.slice(1).map((id) => back(id, "mei", 3540))]);
  for (const id of PEOPLE) assert.deepEqual([billOf(all, id).clear, billOf(all, id).owes, billOf(all, id).owed, billOf(all, id).left], [true, [], 0, 0]);
  // a ledger with nothing in it isn't square: there's nothing to be square about
  assert.equal(billOf(ledger([]), "mei").clear, false);
  // nor is one with a single person in it: there's nobody to be square with yet
  const alone = ledger([paid(6000, "mei", { split: { how: "equal", among: ["mei"] } })], { members: [{ id: "mei", name: "小美" }] });
  assert.deepEqual([billOf(alone, "mei").clear, billOf(alone, "mei").people, billOf(alone, "mei").each], [false, 1, null]);
  // something paid for after that: open again
  assert.equal(billOf(ledger([...all.entries, paid(600, "wang")]), "mei").clear, false);
});

// ---------- the ticket ----------
const NOW = Date.UTC(2026, 10, 13, 2, 0);
const SAT = "2026-11-21";
const KEY = "k".repeat(43);
function room() {
  const store = memoryStore();
  const r = new EventRoom(store);
  r.create({ code: "abcdefgh", title: "周五火锅", days: [SAT], grain: "periods", hostHash: "host", adminHash: "x", adminSalt: "x", now: NOW, today: "2026-11-12" });
  let k = 0;
  const join = (key: string, name: string) => r.saveMine({ keyHash: key, newId: () => `p${++k}`, name, answers: { [`${SAT}:eve`]: 2 }, now: NOW });
  join("host", "小美");
  join("wang", "老王");
  join("bei", "小北");
  return { r, store, settle: () => r.hostAct("host", { do: "settle", slot: `${SAT}:eve` }, NOW) };
}

test("someone who was there puts the ledger on the ticket; everyone is told that there is one, not what opens it", () => {
  const { r, store, settle } = room();
  assert.deepEqual(r.putLedger("wang", { id: "ledger1", key: KEY, people: ["p1", "p2"] }, NOW), { ok: false, error: "bad" }, "not before a time is set");
  settle();
  assert.equal(r.state()!.ledger, null);
  assert.deepEqual(r.putLedger("stranger", { id: "ledger1", key: KEY, people: ["p1"] }, NOW), { ok: false, error: "forbidden" });
  assert.deepEqual(r.putLedger("wang", { id: "ledger1", key: KEY, people: ["p1", "p2", "p2", "somebody added there", 7] }, NOW + 5), { ok: true });
  assert.deepEqual(r.state()!.ledger, { id: "ledger1", by: "p2", people: ["p2", "p1"], at: NOW + 5 }, "whoever isn't one of the gathering's is left out");
  assert.ok(!JSON.stringify(r.state()).includes(KEY), "the key is told to nobody here");
  // it survives the server starting again
  assert.deepEqual(new EventRoom(store).ledgerFor("host"), { ok: true, id: "ledger1", key: KEY });
});

test("only the people in it are told what opens it", () => {
  const { r, settle } = room();
  settle();
  assert.deepEqual(r.ledgerFor("host"), { ok: false, error: "forbidden" }, "there is none yet");
  r.putLedger("wang", { id: "ledger1", key: KEY, people: ["p1"] }, NOW);
  assert.deepEqual(r.ledgerFor("host"), { ok: true, id: "ledger1", key: KEY });
  assert.deepEqual(r.ledgerFor("wang"), { ok: true, id: "ledger1", key: KEY }, "whoever put it there is in it");
  assert.deepEqual(r.ledgerFor("bei"), { ok: false, error: "forbidden" }, "at the gathering, but not in the ledger");
  assert.deepEqual(r.ledgerFor("stranger"), { ok: false, error: "forbidden" });
  assert.deepEqual(r.ledgerFor(null), { ok: false, error: "forbidden" });
});

test("a phone whose browser has cleared its key comes with a new one, and is who it was by the cookie that has the old", () => {
  const { r, settle } = room();
  settle();
  assert.deepEqual(r.putLedger("new", { id: "ledger1", key: KEY, people: ["p1"] }, NOW, "wang"), { ok: true });
  assert.equal(r.state()!.ledger!.by, "p2");
  assert.deepEqual(r.ledgerFor("new", "host"), { ok: true, id: "ledger1", key: KEY });
  assert.deepEqual(r.ledgerFor("bei", "wang"), { ok: false, error: "forbidden" }, "somebody else has this phone now, who isn't in it");
  assert.deepEqual(r.ledgerFor("new", "another"), { ok: false, error: "forbidden" });
});

test("one ledger is enough: another is refused, unless someone in it says the first can't be opened any more", () => {
  const { r, settle } = room();
  settle();
  r.putLedger("wang", { id: "ledger1", key: KEY, people: ["p1"] }, NOW);
  const v = r.state()!.v;
  assert.deepEqual(r.putLedger("wang", { id: "ledger1", key: KEY, people: ["p1"] }, NOW + 9), { ok: true }, "the same one again: its first answer was lost on the way");
  assert.equal(r.state()!.v, v, "and nothing changes for it");
  const other = { id: "ledger2", key: "m".repeat(43), people: ["p1", "p3"] };
  assert.deepEqual(r.putLedger("host", other, NOW), { ok: false, error: "exists" });
  assert.deepEqual(r.putLedger("bei", { ...other, instead: true }, NOW), { ok: false, error: "exists" }, "someone who isn't in it can't tell");
  assert.deepEqual(r.putLedger("host", { ...other, instead: true }, NOW), { ok: true });
  assert.deepEqual(r.state()!.ledger!.people, ["p1", "p3"]);
  assert.deepEqual(r.ledgerFor("wang"), { ok: false, error: "forbidden" });
});

test("what isn't a ledger's id or key is turned away", () => {
  const { r, settle } = room();
  settle();
  for (const bad of [{ id: "ledger1", key: "short", people: [] }, { id: "../../x", key: KEY, people: [] }, { id: 7, key: KEY, people: [] }, { id: "ledger1", key: KEY }, {}]) assert.deepEqual(r.putLedger("host", bad, NOW), { ok: false, error: "bad" });
  assert.equal(r.state()!.ledger, null);
  assert.deepEqual(new EventRoom(memoryStore()).putLedger("host", { id: "ledger1", key: KEY, people: [] }, NOW), { ok: false, error: "gone" });
});

// ---------- when ----------
test("算账 is there from when it begins: its start where one is set, its period's otherwise, a whole day's from midnight", () => {
  const at = (h: number, m = 0) => Date.UTC(2026, 11, 26, h + 7, m);
  const day = "2026-12-26" as const;
  assert.equal(slotBegins({ day, part: "eve" }, "periods"), at(18));
  assert.equal(slotBegins({ day, part: "eve", from: 19 * 60 + 30 }, "periods"), at(19, 30));
  assert.equal(slotBegins({ day, part: "noon" }, "periods"), at(11));
  assert.equal(slotBegins({ day, part: "day" }, "day"), at(0));
  assert.equal(slotBegins({ day, part: "pm" }, "half"), at(13), "asked by the half day, before the periods came in");
  assert.equal(slotEnds(day, "day", "day"), at(24));
  assert.equal(slotEnds(day, "eve", "periods"), at(23, 59));
});

// ---------- the words ----------
test("what the slip says of it in a line", () => {
  const each = { amount: "$35.40", of: 6 };
  assert.equal(billSaid({ n: 1, payers: ["小美"], each }, "zh"), "小美付的，6 个人每人 $35.40");
  assert.equal(billSaid({ n: 1, payers: ["May"], each }, "en"), "paid by May, $35.40 each for 6");
  assert.equal(billSaid({ n: 3, payers: ["小美", "Kevin"], each: null }, "zh"), "3 笔，小美、Kevin 付的");
  assert.equal(billSaid({ n: 3, payers: ["May", "Jo", "Kev"], each: null }, "en"), "3 expenses, paid by May, Jo and Kev");
  assert.equal(billSaid({ n: 9, payers: ["a", "b", "c", "d"], each: null }, "zh"), "9 笔，4 个人付的");
  assert.equal(billSaid({ n: 9, payers: ["a", "b", "c", "d"], each: null }, "en"), "9 expenses, paid by 4 people");
  assert.equal(billSaid({ n: 0, payers: [], each: null }, "zh"), "");
});

test("a name in Latin letters has a space between it and the Chinese beside it, and none beside anything else", () => {
  assert.equal(spaced("Kevin", "给", ""), " Kevin");
  assert.equal(spaced("Kevin", "", "付"), "Kevin ");
  assert.equal(spaced("阿May", "给", "付"), "阿May ");
  assert.equal(spaced("小美", "给", "付"), "小美");
  assert.equal(spaced("Kevin", " ", "，"), "Kevin");
  assert.equal(spaced("", "给", "付"), "");
});

const TITLE = '周末，"一起聚🙂';
const URL_ = "https://changle.ca/when/abcd2345?from=friend";
for (const tone of ["plain", "easy", "funny"] as Tone[])
  for (const lang of ["zh", "en"] as Lang[])
    test(`the bill for the group / ${tone} / ${lang}: three short ones, each with the total, who paid and the link`, () => {
      const words = { title: TITLE, url: URL_, total: "$212.40", n: 1, payers: ["小美"], each: { amount: "$35.40", of: 6 } };
      const texts = [0, 1, 2].map((pick) => billText(words, tone, lang, pick));
      assert.equal(new Set(texts).size, 3);
      for (const text of texts) {
        const [first, body, last, ...more] = text.split("\n");
        assert.ok(first.includes(TITLE));
        assert.equal(last, URL_);
        assert.deepEqual(more, []);
        for (const said of ["$212.40", "小美", "$35.40"]) assert.ok(body.includes(said), said);
        assert.ok([...body].length <= (lang === "zh" ? 70 : 220), body);
        assert.doesNotMatch(body, /\p{Extended_Pictographic}/u);
      }
      const later = billText({ ...words, left: 2 }, tone, lang);
      assert.equal(later.split("\n")[2], lang === "zh" ? "还有 2 个人没转。" : "2 still to pay.");
      assert.equal(billText({ ...words, left: 0 }, tone, lang), texts[0]);
    });

test("a link to it says that the bill is in, once it is", () => {
  const settled = { day: "2026-12-26" as const, part: "eve" as const, at: 0 };
  const on = { id: "ledger1", by: "p1", people: ["p1"], at: 0 };
  assert.deepEqual(linkCard({ title: "吃火锅", settled, ledger: on }), { title: "吃火锅 · 账单出来了", line: "点开看看你该给谁多少。", picture: "hotpot" });
  assert.equal(linkCard({ title: "Hot pot", settled, ledger: on }).title, "Hot pot · The bill's in");
  assert.equal(linkCard({ title: "吃火锅", settled, ledger: null }).title, "吃火锅 · 12月26日 周六 晚上");
  // chosen again after that: it asks again
  assert.equal(linkCard({ title: "吃火锅", settled: null, ledger: on }).title, "吃火锅 · 你什么时候有空？");
});
