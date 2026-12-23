/**
 * 从 Splitwise 搬过来 (src/split/splitwise.ts): its file read into a ledger where everyone stands exactly where they did.
 * `npx tsx tests/split-movein.test.ts`
 */
import { allot, balances, fromMinor, portionsOf, paidBy, spent, transfersOf, expensesOf, type Expense, type Ledger } from "../src/split/core";
import { applyChange, parseSent } from "../src/split/changes";
import { abroad, cellsOf, movedLedger, nameOf, readSplitwise, textOf, type MovedIn } from "../src/split/splitwise";

let fails = 0;
const eq = (got: unknown, want: unknown, what: string) => {
  const right = JSON.stringify(got) === JSON.stringify(want);
  if (!right) fails++;
  console.log(`${right ? "ok  " : "FAIL"} ${what}${right ? "" : `\n     got    ${JSON.stringify(got)}\n     wanted ${JSON.stringify(want)}`}`);
};
let n = 0;
const newId = () => `id${String(++n).padStart(6, "0")}`;
const read = (text: string, file?: string) => readSplitwise(text, file) as MovedIn;
const moved = (m: MovedIn, name = "A") => movedLedger(m, name, newId, { CAD: 1.4, USD: 1, JPY: 150, EUR: 0.9 });
/** where everyone stands, by name, written plainly */
const stands = (l: Ledger) => Object.fromEntries(l.members.map((m) => [m.name, fromMinor(balances(l)[m.id] ?? 0, l.currency === "JPY" ? 0 : 2)]));
/** an expense as it reads: who paid, who it is for and how */
const said = (l: Ledger, e: Expense) => {
  const name = (id: string) => l.members.find((m) => m.id === id)!.name;
  return `${e.date} ${e.note} ${fromMinor(e.amount, 2)} ${Object.entries(paidBy(e)).map(([id, a]) => `${name(id)} ${fromMinor(a, 2)}`).join("+")} | ${e.split.how} ${Object.entries(portionsOf(e, l)).map(([id, a]) => `${name(id)} ${fromMinor(a, 2)}`).join(" ")}`;
};

// a file as Splitwise writes it: a blank line under the headings and over the last one, which adds each person up
const FILE = `Date,Description,Category,Cost,Currency,Alice Smith,Bob Jones,小王

2026-01-03,Cabin,Hotel,420.00,CAD,280.00,-140.00,-140.00
2026-01-03,"Dinner, at Araxi",Dining out,186.00,CAD,-62.00,124.00,-62.00
2026-01-04,Gas,Gas/fuel,72.35,CAD,-24.12,-24.12,48.24
2026-01-04,"The ""big"" shop",Groceries,100.00,CAD,-20.00,-30.00,50.00
2026-01-05,Bob's ticket,General,50.00,CAD,50.00,-50.00,0.00
2026-01-06,Bob J. paid Alice S.,Payment,60.00,CAD,-60.00,60.00,0.00

2026-01-07,Total balance, , ,CAD,163.88,-60.12,-103.76
`;
{
  const m = read(FILE, "whistler-trip_2026-01-07_export.csv");
  eq([m.name, m.people, m.currency, m.lines.length, m.strange, m.idle, m.odd], ["Whistler trip", ["Alice Smith", "Bob Jones", "小王"], "CAD", 6, [], 0, 0], "a group's file: its name, its people, its currency, every line");
  const { ledger, filled, changes } = moved(m, m.name);
  eq([ledger.entries.length, changes.length, filled.name], [0, 6, "Whistler trip"], "a ledger to start, and a change for each line");
  eq(stands(filled), { "Alice Smith": "163.88", "Bob Jones": "-60.12", 小王: "-103.76" }, "everyone stands where Splitwise says they do");
  eq(
    expensesOf(filled).map((e) => said(filled, e)),
    [
      "2026-01-03 Cabin 420.00 Alice Smith 420.00 | equal Alice Smith 140.00 Bob Jones 140.00 小王 140.00",
      "2026-01-03 Dinner, at Araxi 186.00 Bob Jones 186.00 | equal Alice Smith 62.00 Bob Jones 62.00 小王 62.00",
      "2026-01-04 Gas 72.35 小王 72.35 | equal Alice Smith 24.12 Bob Jones 24.12 小王 24.11",
      '2026-01-04 The "big" shop 100.00 小王 100.00 | exact Alice Smith 20.00 Bob Jones 30.00 小王 50.00',
      "2026-01-05 Bob's ticket 50.00 Alice Smith 50.00 | equal Bob Jones 50.00",
    ],
    "who paid, and what each bears, worked back out: evenly where it was, down to whose turn the odd cent was",
  );
  eq(expensesOf(filled).map((e) => e.category), ["lodging", "food", "transport", "groceries", undefined], "its kinds are ours; General says nothing");
  eq(transfersOf(filled).map((t) => [t.amount, t.from === filled.members[1].id, t.to === filled.members[0].id, new Date(t.at).toDateString()]), [[6000, true, true, "Tue Jan 06 2026"]], "a payment is a transfer, on its day");
  const flat = (x: unknown): string => JSON.stringify(x, (_k, v) => (v && typeof v === "object" && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort()) : v));
  eq(changes.filter((change, i) => flat(parseSent({ id: `x${i}`, at: 1, change })?.change) !== flat(change)), [], "each change is one the server takes, as it is");
}

// several who paid: evenly shared, what each put in comes out; any other way, where each one stands still does
{
  const m = read(`Date,Description,Category,Cost,Currency,A,B,C
2026-02-01,Tickets,Sports,100.00,CAD,26.67,6.66,-33.33
2026-02-02,Van,Car,100.00,CAD,45.00,15.00,-60.00
`);
  const { filled } = moved(m);
  eq(expensesOf(filled).map((e) => said(filled, e)), ["2026-02-01 Tickets 100.00 A 60.01+B 39.99 | equal A 33.34 B 33.33 C 33.33", "2026-02-02 Van 100.00 A 85.00+B 15.00 | exact A 40.00 C 60.00"], "two who paid");
  eq(stands(filled), { A: "71.67", B: "21.66", C: "-93.33" }, "and they stand where they did");
}

// what isn't moved, and is said
{
  const m = read(`Date,Description,Category,Cost,Currency,A,B
2026-03-01,Tuk-tuk,Taxi,300.00,LKR,150.00,-150.00
2026-03-01,Massage,General,500.00,LKR,-250.00,250.00
2026-03-02,Coffee for me,Dining out,5.00,CAD,0.00,0.00
2026-03-02,Broken,General,40.00,CAD,20.00,-5.00
2026-03-03,Lunch,Dining out,40.00,CAD,20.00,-20.00
`);
  eq([m.strange, m.idle, m.odd, m.lines.length], [[{ currency: "LKR", n: 2 }], 1, 1, 1], "a currency no ledger settles in, one's own coffee, a line that doesn't add up: counted, not guessed at");
}

// two currencies: the one most lines are in, the others at a rate, kept beside what was paid
{
  const m = read(`Date,Description,Category,Cost,Currency,A,B,C
2026-04-01,Ramen,Dining out,3000.00,JPY,2000.00,-1000.00,-1000.00
2026-04-02,Flights,Plane,900.00,CAD,-300.00,600.00,-300.00
2026-04-02,Taxi,Taxi,60.00,CAD,40.00,-20.00,-20.00
2026-04-02,Snacks,Dining out,12.00,CAD,8.00,-4.00,-4.00
2026-04-02,Socks,Clothing,9.00,CAD,-3.00,-3.00,6.00
2026-04-03,A paid B,Payment,1500,JPY,1500,-1500,0
2026-04-03,Two cards,General,1000,JPY,367,300,-667
`);
  eq([m.currency, abroad(m)], ["CAD", ["JPY"]], "most lines are in dollars; the yen need a rate");
  const { filled, changes } = moved(m);
  const [ramen] = expensesOf(filled);
  eq([ramen.amount, ramen.paidIn, Object.values(portionsOf(ramen, filled))], [2800, { currency: "JPY", amount: 3000, rate: "0.0093333" }, [934, 933, 933]], "¥3,000 at today's rate, and what was paid in yen kept with it");
  eq([changes.length, transfersOf(filled)[0].amount, Object.values(balances(filled)).reduce((a, b) => a + b, 0)], [7, 1400, 0], "a payment in yen too, and it all still comes to nothing");
  const both = expensesOf(filled).at(-1)!;
  eq([both.note, Object.keys(paidBy(both)).length, Object.values(paidBy(both)).reduce((a, b) => a + b, 0)], ["Two cards", 2, both.amount], "two who paid in yen: what each put in still adds up");
  eq(movedLedger(m, "A", newId, null).changes.length, 4, "with no rate to be had, only the dollars (the screen waits for one)");
}

// saved again by a spreadsheet, or in another language
{
  const excel = read("Date;Description;Category;Cost;Currency;A;B\r\n25.06.2024;Essen;Restaurant;1.234,50;EUR;617,25;-617,25\r\n26.06.2024;A hat B bezahlt;Zahlung;10,00;EUR;10,00;-10,00\r\n;Gesamtsaldo;;;EUR;627,25;-627,25\r\n");
  eq([excel.lines.map((l) => [l.what, l.day, l.amount]), excel.currency], [[["expense", "2024-06-25", 123450], ["transfer", "2024-06-26", 1000]], "EUR"], "semicolons, a comma for the point, days first, a payment in German");
  const us = read("Date,Description,Category,Cost,Currency,A,B\n,,,,,,\n7/31/18,May expenses,General,\"2,270.76\",USD,2270.76,-2270.76\n8/1/18,Rent,Rent,500,USD,-500,500\n3/31/19,Total balance, , ,USD,1770.76,-1770.76\n");
  eq(us.lines.map((l) => [l.day, l.amount]), [["2018-07-31", 227076], ["2018-08-01", 50000]], "7/31/18, a comma in the thousands, commas for a blank line");
  eq(read("Fecha,Descripción,Categoría,Costo,Moneda,Ana López,Luis Pérez\n2026-05-01,Ana L. pagó a Luis P.,Abono,20.00,CAD,20.00,-20.00\n").lines[0].what, "transfer", "a payment in a language not in the list: both are named in it");
}
{
  eq(textOf(new TextEncoder().encode("日期").buffer as ArrayBuffer), "日期", "UTF-8");
  eq(textOf(new Uint8Array([0xc8, 0xd5, 0xc6, 0xda]).buffer), "日期", "what a Chinese Excel saves");
  eq(cellsOf('a,"b,""c""\nd",e\r\n\r\nf,g,h'), [["a", 'b,"c"\nd', "e"], ["f", "g", "h"]], "quotes, a comma and a line break inside them, blank lines");
}
// not one of Splitwise's: said, never half read
for (const [what, text] of [["nothing", ""], ["a letter", "Dear Alice,\nthank you, for everything, and more, and more, and so on\n"], ["another table", "Name,Phone\nA,1\n"], ["one with a line of headings only", "Date,Description,Category,Cost,Currency,A,B\n"], ["a zip (an .xlsx)", "PK\u0003\u0004\u0014\u0000,,,,,,\n"], ["a bank's", "Date,Description,Category,Debit,Credit,Balance\n2026-01-01,Coffee,Food,5.00,,100.00\n"]] as const) eq(readSplitwise(text), null, `${what} isn't one`);

// what people and files are called
{
  const people = (names: string) => read(`Date,Description,Category,Cost,Currency,${names}\n2026-01-01,x,General,10,CAD,5,-5\n`).people;
  eq(people("Alexandrina Montgomery-Smythe,Bob"), ["Alexandrina M", "Bob"], "one too long: the first name and an initial");
  eq(people("Sam,sam"), ["Sam", "sam 2"], "two alike: told apart");
  eq(["whistler-trip_2026-01-07_export.csv", "export.csv", "Our House (1).csv", "合租 2026-01-07.csv", "splitwise-expenses.csv", "NYC_2026-02-01_export.csv"].map(nameOf), ["Whistler trip", "", "Our House", "合租", "", "NYC"], "a ledger's name out of its file's");
}
{
  const many = (people: number, lines: number) => readSplitwise(`Date,Description,Category,Cost,Currency,${Array.from({ length: people }, (_, i) => `P${i}`).join()}\n${Array.from({ length: lines }, () => `2026-01-01,x,General,10,CAD,5,-5${",0".repeat(people - 2)}`).join("\n")}`);
  eq([many(31, 1), many(2, 2001)], [{ people: 31, lines: 1 }, { people: 2, lines: 2001 }], "more than one ledger holds: said, not cut");
}

// thousands of ledgers made up, written out as Splitwise would, and moved: everyone stands where they did, to the cent
{
  let seed = 7;
  const r = (k: number) => {
    seed = (seed + 0x6d2b79f5) | 0;
    let x = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) % k;
  };
  let wrong = 0;
  let lines = 0;
  let evenly = 0;
  for (let t = 0; t < 3000; t++) {
    const people = 2 + r(7);
    const total = Array<number>(people).fill(0);
    const rows: string[] = [];
    let cost = 0;
    for (let i = 0; i < 1 + r(12); i++) {
      const amount = 1 + r(r(3) ? 40000 : 300);
      const paid = Array<number>(people).fill(0);
      const bears = Array<number>(people).fill(0);
      if (r(8) === 0) {
        const from = r(people);
        paid[from] = amount;
        bears[(from + 1 + r(people - 1)) % people] = amount;
        rows.push(["2026-05-01", "x", "Payment", amount, paid, bears] as unknown as string);
      } else {
        const some = Array.from({ length: people }, () => (r(4) ? 1 : 0));
        if (!some.some(Boolean)) some[0] = 1;
        allot(amount, r(3) ? some : some.map((x) => x * (1 + r(5))), r(9)).forEach((x, k) => (bears[k] = x));
        const payers = Array<number>(people).fill(0);
        for (let k = 0; k <= (r(6) ? 0 : 1 + r(2)); k++) payers[r(people)] = 1 + r(3);
        allot(amount, payers, r(5)).forEach((x, k) => (paid[k] = x));
        rows.push(["2026-05-01", "x", "General", amount, paid, bears] as unknown as string);
        cost += paid.every((x, k) => x === bears[k]) ? 0 : amount;
      }
      paid.forEach((x, k) => (total[k] += x - bears[k]));
    }
    const text = `Date,Description,Category,Cost,Currency,${total.map((_, k) => `P${k}`).join()}\n\n${rows.map((x) => { const [d, w, c, a, p, b] = x as unknown as [string, string, string, number, number[], number[]]; return [d, w, c, fromMinor(a, 2), "CAD", ...p.map((v, k) => fromMinor(v - b[k], 2))].join(); }).join("\n")}\n\n2026-05-02,Total balance, , ,CAD,${total.map((x) => fromMinor(x, 2)).join()}\n`;
    const m = read(text);
    if (!m) {
      if (rows.length) wrong++;
      continue;
    }
    const { filled, changes, ledger } = moved(m);
    lines += changes.length;
    evenly += expensesOf(filled).filter((e) => e.split.how === "equal").length;
    const right = JSON.stringify(filled.members.map((p) => balances(filled)[p.id] ?? 0)) === JSON.stringify(total) && changes.length + m.idle === rows.length && !m.odd && spent(filled) === cost && JSON.stringify(changes.reduce((l, c) => applyChange(l, c)!, ledger)) === JSON.stringify(filled);
    if (!right && ++wrong <= 3) console.log(text, stands(filled), total);
  }
  eq(wrong, 0, `3,000 groups made up, ${lines} lines moved (${evenly} of them shared evenly): everyone stands where they did, and as much was spent`);
}

console.log(fails ? `\n${fails} failure(s)` : "\nall passed");
if (fails) process.exit(1);
