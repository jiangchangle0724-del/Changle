/*
 * 两清's changes (src/split/changes.ts): what phones send and the server takes, one at a time.
 * Run with `npx tsx tests/split-changes.test.ts`
 *  1. Every made-up ledger can be built out of changes, and comes out the same.
 *  2. Once only: sent twice, sent again later, or all over again, a change counts once.
 *  3. Phones that were offline: whatever order their changes arrive in, nothing is lost, nothing
 *     is doubled, and everyone stands where the ledger says.
 *  4. Three expenses recorded with no signal (the plan's gate 2), the reply lost, sent again.
 *  5. Two phones change the same expense: the later one stands. An expense paid in another
 *     currency, changed: what is said about that currency, said null, and not said.
 *  6. What changes nothing, and that it really changes nothing.
 *  7. What arrives from the network: junk is no change, and nothing extra rides in.
 *  8. Thousands of changes of every kind, sound and not: the ledger stays sound.
 *  9. The phone's own view: the server's ledger with what is still waiting on top.
 * 10. Receipt photos: an expense carries their ids; a change that doesn't mention them leaves them.
 * 11. Tip and tax: kept to show, in the currency paid in, never more than was paid, never part of
 *     anyone's share; a change that doesn't mention them keeps them while what was paid stays.
 * 12. The day an expense was spent: a day the calendar has; a change that doesn't mention it leaves it.
 * 一起认领: an expense kept with its receipt's lines; claims made on several phones at once all count.
 */
import { balances, expensesOf, MAX_ITEMS, MAX_MEMBERS, nextRot, portionsOf, settlement, spent, type Entry, type Expense, type Item, type Ledger, type Split } from "../src/split/core";
import { accept, applyChange, isOwners, MAX_ENTRIES, MAX_FILES, MAX_LINES, parseSent, rebase, type Change, type Sent, type Took } from "../src/split/changes";
import { holds } from "../src/split/sync";
import { addExpense, PAY_MAX, removeMember, renameMember, startLedger, staying } from "../src/split/ops";
import { worldOf } from "../src/split/worldname";
import { CODE_MAX, codeKind } from "../src/split/paycode";
import { asLedger } from "../src/split/shape";
import { randomLedger, rng } from "./split/ledgers";

let failed = 0;
function ok(cond: unknown, msg: string) {
  if (cond) console.log("ok  ", msg);
  else {
    failed++;
    console.log("FAIL", msg);
  }
}
/** The same thing whatever order its fields were written in. */
const canon = (x: unknown): string =>
  JSON.stringify(x, (_k, v: unknown) => (v && typeof v === "object" && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1))) : v));
const eq = (got: unknown, want: unknown, msg: string) => ok(canon(got) === canon(want), `${msg}${canon(got) === canon(want) ? "" : ` → ${canon(got)}, wanted ${canon(want)}`}`);
const sum = (xs: number[]) => xs.reduce((a, x) => a + x, 0);
const byId = (l: Ledger) => [...l.entries].sort((a, b) => (a.id < b.id ? -1 : 1));

let made = 0;
const sent = (change: Change, at = 0): Sent => ({ id: `c${++made}`, at, change });

/** The changes that record one entry: it goes in, and if it was taken out, it is taken out. */
function recording(e: Entry): Sent[] {
  const { gone, ...rest } = e;
  const first: Change = rest.kind === "expense" ? { do: "expense", expense: rest } : { do: "transfer", transfer: { id: rest.id, at: rest.at, from: rest.from, to: rest.to, amount: rest.amount } };
  return gone === undefined ? [sent(first, e.at)] : [sent(first, e.at), sent({ do: "out", entry: e.id, at: gone }, gone)];
}
const changesOf = (l: Ledger): Sent[] => l.entries.flatMap(recording);
const empty = (l: Ledger): Ledger => ({ ...l, entries: [] });
/** A server taking these, one at a time. */
function serve(start: Ledger, changes: Sent[], seen = new Map<string, boolean>()) {
  let ledger = start;
  const took: Took[] = [];
  for (const s of changes) {
    const r = accept(ledger, seen, s);
    ledger = r.ledger;
    took.push(r.took);
  }
  return { ledger, took, seen };
}
const count = (took: Took[], what: Took) => took.filter((t) => t === what).length;

// ---------- 1. every made-up ledger, out of changes ----------
{
  let same = 0;
  let entries = 0;
  let allNew = true;
  for (let seed = 1; seed <= 400; seed++) {
    const l = randomLedger(seed);
    const built = serve(empty(l), changesOf(l));
    if (canon(built.ledger) === canon(JSON.parse(JSON.stringify(l)))) same++;
    allNew &&= built.took.every((t) => t === "new");
    entries += l.entries.length;
  }
  ok(same === 400 && allNew, `400 made-up ledgers (${entries} entries) built one change at a time come out the same, every change counting → ${same}`);
}

// ---------- 2. once only ----------
{
  let good = 0;
  for (let seed = 1; seed <= 200; seed++) {
    const r = rng(seed);
    const l = randomLedger(seed);
    const once = changesOf(l);
    const twice: Sent[] = [];
    for (const s of once) {
      twice.push(s);
      // sent again straight away, and something from earlier sent again now. (Never before its own
      // first time: a phone sends everything it has waiting, oldest first.)
      if (r() < 0.3) twice.push(s);
      if (r() < 0.3) twice.push(twice[Math.floor(r() * twice.length)]);
    }
    const a = serve(empty(l), once);
    const b = serve(empty(l), [...twice, ...once]);
    if (canon(a.ledger) === canon(b.ledger) && count(b.took, "new") === once.length && count(b.took, "nothing") === 0) good++;
  }
  ok(good === 200, `200 ledgers with changes sent twice, sent again later, and then all over again: each counts once → ${good}`);
}

// ---------- 3. phones that were offline ----------
{
  let good = 0;
  let orders = 0;
  for (let seed = 1; seed <= 200; seed++) {
    const r = rng(seed * 7);
    const l = randomLedger(seed);
    // five phones, each holding some of the entries, in the order it recorded them
    const phones: Sent[][] = [[], [], [], [], []];
    for (const e of l.entries) phones[Math.floor(r() * 5)].push(...recording(e));
    const want = { nets: canon(balances(l)), entries: canon(byId(JSON.parse(JSON.stringify(l)) as Ledger)) };
    let agree = true;
    for (let round = 0; round < 6; round++) {
      // their changes arrive shuffled together, each phone's own still in order
      const left = phones.map((p) => [...p]);
      const arriving: Sent[] = [];
      while (left.some((p) => p.length)) {
        const waiting = left.filter((p) => p.length);
        arriving.push(waiting[Math.floor(r() * waiting.length)].shift()!);
      }
      const got = serve(empty(l), arriving).ledger;
      agree &&= canon(balances(got)) === want.nets && canon(byId(got)) === want.entries && new Set(got.entries.map((e) => e.id)).size === got.entries.length;
      orders++;
    }
    if (agree) good++;
  }
  ok(good === 200, `200 ledgers recorded on five phones, their changes arriving in ${orders} different orders: nothing lost, nothing doubled, everyone stands the same → ${good}`);
}

// ---------- 4. three with no signal ----------
{
  const people = ["s", "w", "m", "j", "l"].map((id) => ({ id, name: id.toUpperCase() }));
  const five = people.map((p) => p.id);
  let server = startLedger("L", "Whistler", "CAD", people);
  const seen = new Map<string, boolean>();
  const take = (changes: Sent[]) => {
    const r = serve(server, changes, seen);
    server = r.ledger;
    return r.took;
  };
  take([sent({ do: "expense", expense: { kind: "expense", id: "e0", at: 1, payer: "w", amount: 18600, note: "晚饭", split: { how: "equal", among: five }, rot: 0 } })]);

  // Steve's phone loses its signal here, and records three more on what it has
  let phone = server;
  const offline: Sent[] = [];
  const three: Expense[] = [];
  for (const [id, amount] of [["a1", 10000], ["a2", 10001], ["a3", 333]] as const) {
    phone = addExpense(phone, { id, at: 10, payer: "s", amount, note: "", split: { how: "equal", among: ["s", "w", "m"] } });
    const expense = phone.entries[phone.entries.length - 1] as Expense;
    three.push(expense);
    offline.push(sent({ do: "expense", expense }, 10));
  }
  const shown = three.map((e) => portionsOf(e, phone));

  // meanwhile the others carry on
  take([
    sent({ do: "expense", expense: { kind: "expense", id: "b1", at: 11, payer: "m", amount: 10000, note: "", split: { how: "equal", among: ["s", "w", "m"] }, rot: nextRot(server) } }),
    sent({ do: "member", member: { id: "x", name: "Xi" } }),
    sent({ do: "transfer", transfer: { id: "t1", at: 12, from: "j", to: "w", amount: 3720 } }),
  ]);

  // the signal comes back: the three go up, the answer never arrives, so they go up again with a fourth
  const first = take(offline);
  const fourth = sent({ do: "expense", expense: { kind: "expense", id: "a4", at: 20, payer: "s", amount: 500, note: "", split: { how: "equal", among: ["s", "x"] }, rot: 7 } }, 20);
  const again = take([...offline, fourth]);
  eq([first, again], [["new", "new", "new"], ["seen", "seen", "seen", "new"]], "three recorded with no signal go up; sent again with a fourth, only the fourth is new");
  eq(server.entries.map((e) => e.id), ["e0", "b1", "t1", "a1", "a2", "a3", "a4"], "the ledger holds each of them once, after what the others did meanwhile");
  eq(three.map((e) => portionsOf(server.entries.find((x) => x.id === e.id) as Expense, server)), shown, "and everyone's share of those three is what Steve's phone showed, to the cent");
  eq(shown.map((p) => [p.s, p.w, p.m]), [[3334, 3333, 3333], [3333, 3334, 3334], [111, 111, 111]], "the odd cents taking turns as they did on his phone");
  ok(sum(Object.values(balances(server))) === 0 && server.members.length === 6, "the ledger still adds up to zero, the new person included");
  eq(rebase(server, offline), server, "the phone, with nothing new waiting, shows the server's ledger");
}

// ---------- 5. two phones, one expense ----------
{
  const l = startLedger("L", "x", "CAD", [{ id: "a", name: "A" }, { id: "b", name: "B" }]);
  const start = applyChange(l, { do: "expense", expense: { kind: "expense", id: "e", at: 1, payer: "a", amount: 1000, note: "", split: { how: "equal", among: ["a", "b"] }, rot: 0 } })!;
  const to = (amount: number): Change => ({ do: "edit", entry: "e", to: { payer: "a", amount, note: "", split: { how: "equal", among: ["a", "b"] } } });
  const ab = serve(start, [sent(to(2000)), sent(to(3000))]);
  const ba = serve(start, [sent(to(3000)), sent(to(2000))]);
  eq([(ab.ledger.entries[0] as Expense).amount, (ba.ledger.entries[0] as Expense).amount, ab.took, ba.took], [3000, 2000, ["new", "new"], ["new", "new"]], "two phones change the same expense: the one that arrives second stands, and both are in the log");
  eq(serve(ab.ledger, [sent(to(3000))]).took, ["nothing"], "a change to what it already says changes nothing");
  const out = serve(start, [sent({ do: "out", entry: "e", at: 5 }), sent({ do: "out", entry: "e", at: 9 }), sent(to(4000))]);
  eq([out.took, out.ledger.entries[0]], [["new", "nothing", "new"], { ...(start.entries[0] as Expense), amount: 4000, gone: 5 }], "taken out twice keeps the first time; changed while it is out, it is still out");
  eq(serve(out.ledger, [sent({ do: "back", entry: "e" }), sent({ do: "back", entry: "e" })]).took, ["new", "nothing"], "put back once");
  const refused = sent({ do: "rename", member: "a", name: "B" });
  const twice = serve(start, [refused, sent(to(5000)), refused, refused]);
  eq(twice.took, ["nothing", "new", "nothing", "nothing"], "a change that changed nothing says so every time it is sent, so a phone whose answer was lost still learns it didn't stick");

  // paid in another currency: 30 US dollars at 1.40, which counts for 42 Canadian
  const usd = { currency: "USD", amount: 3000, rate: "1.40" };
  const said = { payer: "a", note: "", split: { how: "equal", among: ["a", "b"] } as Split };
  const abroad = applyChange(l, { do: "expense", expense: { kind: "expense", id: "e", at: 1, ...said, amount: 4200, rot: 0, paidIn: usd } })!;
  const now = (x: Ledger | null) => (x ? { amount: (x.entries[0] as Expense).amount, paidIn: (x.entries[0] as Expense).paidIn ?? "none" } : "nothing changed");
  const edit = (to: Omit<Partial<Expense>, "paidIn"> & { paidIn?: Expense["paidIn"] | null }, from = abroad) => now(applyChange(from, { do: "edit", entry: "e", to: { ...said, amount: 4200, ...to } }));
  eq(edit({ amount: 4900, paidIn: { currency: "USD", amount: 3500, rate: "1.40" } }), { amount: 4900, paidIn: { currency: "USD", amount: 3500, rate: "1.40" } }, "an expense paid in another currency is changed to 35 dollars: the change says both amounts, and both are kept");
  eq(edit({ paidIn: { currency: "USD", amount: 3000, rate: "1.39" }, amount: 4170 }), { amount: 4170, paidIn: { currency: "USD", amount: 3000, rate: "1.39" } }, "the rate alone is changed");
  eq(edit({ amount: 4200, paidIn: { currency: "JPY", amount: 4600, rate: "0.00913" } }), { amount: 4200, paidIn: { currency: "JPY", amount: 4600, rate: "0.00913" } }, "the currency is changed, and the amount it counts for happens to stay");
  eq(edit({ amount: 4200, paidIn: null }), { amount: 4200, paidIn: "none" }, "said null, it is an expense in the ledger's own currency from then on, even at the same amount");
  eq(edit({ amount: 5000, paidIn: null }), { amount: 5000, paidIn: "none" }, "and at another amount");
  eq(edit({ note: "lunch" }), { amount: 4200, paidIn: usd }, "a change that says nothing about the currency (a page from before) and leaves the amount alone: the other currency stays");
  eq(edit({ amount: 5000 }), { amount: 5000, paidIn: "none" }, "one that says nothing and changes the amount: the other currency goes, since 30 dollars no longer comes to it");
  eq(edit({}), "nothing changed", "one that says nothing and changes nothing is no change");
  eq(edit({ paidIn: usd }), "nothing changed", "nor is one that says what the expense already says");
  eq(edit({ paidIn: { currency: "USD", amount: 3000, rate: "1.40" }, amount: 4200 }, applyChange(abroad, { do: "out", entry: "e", at: 9 })!), "nothing changed", "(taken out or not)");
  eq(edit({ amount: 4200, paidIn: usd }, start), { amount: 4200, paidIn: usd }, "an expense in the ledger's currency can be changed into one paid in another");
  eq(
    [edit({ paidIn: { currency: "USD", amount: 3000, rate: "0" } }), edit({ paidIn: { currency: "USD", amount: 0, rate: "1.40" } }), edit({ paidIn: { currency: "USD", amount: 30.5, rate: "1.40" } }), edit({ amount: 5000, paidIn: { currency: "USD", amount: 3000, rate: "x" } })],
    ["nothing changed", "nothing changed", "nothing changed", "nothing changed"],
    "a change whose other currency isn't sound (no rate, nothing paid, half a cent) changes nothing at all, the amount included",
  );
  const kept = (applyChange(abroad, { do: "edit", entry: "e", to: { ...said, amount: 4900, paidIn: { currency: "USD", amount: 3500, rate: "1.40", extra: 1 } as Expense["paidIn"] } })!.entries[0] as Expense).paidIn;
  eq(Object.keys(kept ?? {}).sort(), ["amount", "currency", "rate"], "only the three things an other currency has are kept");
  const two = serve(abroad, [sent({ do: "edit", entry: "e", to: { ...said, amount: 5000 } }), sent({ do: "edit", entry: "e", to: { ...said, amount: 4170, paidIn: { currency: "USD", amount: 3000, rate: "1.39" } } })]);
  eq([two.took, now(two.ledger)], [["new", "new"], { amount: 4170, paidIn: { currency: "USD", amount: 3000, rate: "1.39" } }], "an old page and a new one change the same expense: the one that arrives second stands, whole");
}

// ---------- 6. what changes nothing ----------
{
  const people = Array.from({ length: MAX_MEMBERS }, (_, i) => ({ id: `p${i}`, name: `P${i}` }));
  const full = startLedger("L", "x", "CAD", people);
  const three = startLedger("L", "x", "CAD", people.slice(0, 3));
  const e = (over: Partial<Expense>): Change => ({ do: "expense", expense: { kind: "expense", id: "n", at: 1, payer: "p0", amount: 100, note: "", split: { how: "equal", among: ["p0", "p1"] }, rot: 0, ...over } });
  const base = serve(three, [sent(e({ id: "e1" })), sent({ do: "transfer", transfer: { id: "t1", at: 2, from: "p1", to: "p0", amount: 50 } })]).ledger;
  const no: [string, Change, Ledger?][] = [
    ["an expense paid by someone not in the ledger", e({ payer: "zz" })],
    ["an expense of nothing", e({ amount: 0 })],
    ["an expense of half a cent", e({ amount: 0.5 })],
    ["an expense shared with nobody", e({ split: { how: "equal", among: [] } })],
    ["typed amounts that don't add up", e({ split: { how: "exact", amounts: { p0: 60, p1: 30 } } })],
    ["a turn below zero", e({ rot: -1 })],
    ["a turn that isn't whole", e({ rot: 1.5 })],
    ["a time that isn't a number", e({ at: Number.NaN })],
    ["an id already in the ledger", e({ id: "e1" })],
    ["an expense with a transfer's id", e({ id: "t1" })],
    ["a rate that isn't one", e({ paidIn: { currency: "USD", amount: 100, rate: "abc" } })],
    ["a change to an expense that isn't there", { do: "edit", entry: "zz", to: { payer: "p0", amount: 5, note: "", split: { how: "equal", among: ["p0"] } } }],
    ["a change to a transfer", { do: "edit", entry: "t1", to: { payer: "p0", amount: 5, note: "", split: { how: "equal", among: ["p0"] } } }],
    ["a change that isn't sound", { do: "edit", entry: "e1", to: { payer: "p0", amount: -5, note: "", split: { how: "equal", among: ["p0"] } } }],
    ["taking out what isn't there", { do: "out", entry: "zz", at: 1 }],
    ["putting back what isn't out", { do: "back", entry: "e1" }],
    ["paying yourself back", { do: "transfer", transfer: { id: "t2", at: 3, from: "p0", to: "p0", amount: 5 } }],
    ["a transfer with an id already there", { do: "transfer", transfer: { id: "e1", at: 3, from: "p0", to: "p1", amount: 5 } }],
    ["a person with no name", { do: "member", member: { id: "q", name: "  " } }],
    ["a person with someone else's name", { do: "member", member: { id: "q", name: "p1" } }],
    ["a person who is already in", { do: "member", member: { id: "p1", name: "New" } }],
    [`person ${MAX_MEMBERS + 1}`, { do: "member", member: { id: "q", name: "New" } }, full],
    ["renaming to someone else's name", { do: "rename", member: "p0", name: "P1" }],
    ["renaming to the same name", { do: "rename", member: "p0", name: " P0 " }],
    ["renaming someone who isn't there", { do: "rename", member: "zz", name: "Q" }],
    ["taking off someone an entry names", { do: "remove", member: "p0" }],
    ["taking off someone who isn't there", { do: "remove", member: "zz" }],
    ["taking off the last one", { do: "remove", member: "p0" }, startLedger("L", "x", "CAD", people.slice(0, 1))],
    ["the little world its name already asks for, asked for again", { do: "world", world: null }],
    ["a ledger with no name", { do: "title", name: "   " }],
    ["the ledger's own name", { do: "title", name: "x" }],
    ["settling up with someone who isn't there", { do: "hub", member: "zz" }],
    ["back to the fewest when it already is", { do: "hub", member: null }],
  ];
  const wrong = no.filter(([, c, l = base]) => applyChange(l, c) !== null || accept(l, new Map(), sent(c)).ledger !== l || accept(l, new Map(), sent(c)).took !== "nothing");
  ok(!wrong.length, `${no.length} changes that change nothing leave the very same ledger${wrong.length ? `: not ${wrong.map(([name]) => name).join("; ")}` : ""}`);
  eq(serve(base, [sent({ do: "remove", member: "p2" }), sent({ do: "member", member: { id: "q", name: " Qi  " } }), sent({ do: "rename", member: "q", name: "Qiu" }), sent({ do: "title", name: " 周末 " })]).ledger, { ...base, name: "周末", members: [...base.members.slice(0, 2), { id: "q", name: "Qiu" }] }, "and the ones that are allowed: someone no entry names goes, someone joins, is renamed, the ledger is renamed");
  let big = three;
  for (let i = 0; i < MAX_ENTRIES; i++) big = applyChange(big, e({ id: `x${i}`, amount: 1 + i }))!;
  ok(big.entries.length === MAX_ENTRIES && applyChange(big, e({ id: "over" })) === null && applyChange(big, { do: "transfer", transfer: { id: "over", at: 1, from: "p0", to: "p1", amount: 1 } }) === null, `a ledger holds ${MAX_ENTRIES} entries and no more`);
}

// ---------- 7. what arrives from the network ----------
{
  let round = 0;
  let total = 0;
  for (let seed = 1; seed <= 100; seed++) {
    for (const s of changesOf(randomLedger(seed))) {
      total++;
      if (canon(parseSent(JSON.parse(JSON.stringify(s)))) === canon(JSON.parse(JSON.stringify(s)))) round++;
    }
  }
  ok(round === total, `${total} changes sent as text arrive as the same changes → ${round}`);
  const good = { id: "c", at: 1, change: { do: "expense", expense: { kind: "expense", id: "e", at: 1, payer: "a", amount: 100, note: "x", split: { how: "equal", among: ["a"] }, rot: 0 } } };
  const edited = { payer: "a", amount: 100, note: "x", split: { how: "equal", among: ["a"] } };
  const junk: unknown[] = [
    null, 7, "x", [], {}, { id: "c" }, { ...good, id: "has space" }, { ...good, id: "x".repeat(65) }, { ...good, at: "1" }, { ...good, at: null }, { ...good, change: null }, { ...good, change: { do: "nope" } },
    { ...good, change: { do: "expense" } }, { ...good, change: { do: "expense", expense: { ...good.change.expense, rot: "0" } } }, { ...good, change: { do: "expense", expense: { ...good.change.expense, note: 5 } } },
    { ...good, change: { do: "expense", expense: { ...good.change.expense, note: "x".repeat(401) } } }, { ...good, change: { do: "expense", expense: { ...good.change.expense, split: { how: "equal", among: "a" } } } },
    { ...good, change: { do: "expense", expense: { ...good.change.expense, split: { how: "shares", shares: { a: "1" } } } } }, { ...good, change: { do: "expense", expense: { ...good.change.expense, split: { how: "exact", amounts: { "a b": 1 } } } } },
    { ...good, change: { do: "expense", expense: { ...good.change.expense, paidIn: { currency: "usd", amount: 1, rate: "1" } } } }, { ...good, change: { do: "expense", expense: { ...good.change.expense, split: { how: "equal", among: Array.from({ length: MAX_MEMBERS + 1 }, (_, i) => `p${i}`) } } } },
    { ...good, change: { do: "edit", entry: "e" } }, { ...good, change: { do: "edit", entry: "e", to: { ...edited, paidIn: 5 } } }, { ...good, change: { do: "edit", entry: "e", to: { ...edited, paidIn: "USD" } } }, { ...good, change: { do: "edit", entry: "e", to: { ...edited, paidIn: [] } } },
    { ...good, change: { do: "edit", entry: "e", to: { ...edited, paidIn: { currency: "USD", amount: "5", rate: "1" } } } }, { ...good, change: { do: "edit", entry: "e", to: { ...edited, paidIn: { currency: "US", amount: 5, rate: "1" } } } }, { ...good, change: { do: "edit", entry: "e", to: { ...edited, paidIn: { currency: "USD", amount: 5, rate: 1.4 } } } },
    { ...good, change: { do: "edit", entry: "e", to: { ...edited, paidIn: { currency: "USD", amount: 5, rate: "1".repeat(21) } } } }, { ...good, change: { do: "expense", expense: { ...good.change.expense, paidIn: null } } },
    { ...good, change: { do: "out", entry: "e" } }, { ...good, change: { do: "back" } }, { ...good, change: { do: "transfer", transfer: { id: "t", at: 1, from: "a", to: "b" } } },
    { ...good, change: { do: "member", member: { id: "m" } } }, { ...good, change: { do: "rename", member: "m" } }, { ...good, change: { do: "remove" } }, { ...good, change: { do: "title" } }, { ...good, change: { do: "title", name: 5 } },
  ];
  const read = junk.map((j) => {
    try {
      return parseSent(j);
    } catch {
      return "threw";
    }
  });
  ok(read.every((x) => x === null), `${junk.length} things that aren't changes are read as none, and none of them crashes it`);
  const loaded = parseSent({ ...good, extra: 1, change: { ...good.change, extra: 2, expense: { ...good.change.expense, gone: 5, extra: 3, split: { how: "equal", among: ["a"], extra: 4 }, paidIn: { currency: "USD", amount: 5, rate: "1.4", extra: 5 } } } });
  eq(loaded, { ...good, change: { do: "expense", expense: { ...good.change.expense, paidIn: { currency: "USD", amount: 5, rate: "1.4" } } } }, "only a change's own fields are read: nothing extra rides in, and an expense can't arrive already taken out");
  const asSent = (to: object) => parseSent({ id: "c", at: 1, change: { do: "edit", entry: "e", to } })?.change;
  eq(
    [asSent(edited), asSent({ ...edited, paidIn: null }), asSent({ ...edited, extra: 1, rot: 3, paidIn: { currency: "USD", amount: 5, rate: "1.4", extra: 2 } })],
    [{ do: "edit", entry: "e", to: edited }, { do: "edit", entry: "e", to: { ...edited, paidIn: null } }, { do: "edit", entry: "e", to: { ...edited, paidIn: { currency: "USD", amount: 5, rate: "1.4" } } }],
    "a change to an expense arrives saying nothing about another currency, saying there is none, or saying which: each as it was sent, with nothing extra",
  );
  ok(!("paidIn" in (asSent(edited) as { to: object }).to), "(said nothing is nothing there at all, not a null)");
  // who made it: an id, kept as it came; anything else, as if it said nobody
  const by = (x: unknown) => parseSent({ ...good, by: x });
  eq([by("w")?.by, by("x".repeat(64))?.by], ["w", "x".repeat(64)], "who made a change arrives with it");
  for (const x of [5, "", "has space", "x".repeat(65), null, ["w"], { id: "w" }]) {
    const read = by(x);
    ok(!!read && !("by" in read) && canon(read) === canon(good), `who made it said as ${JSON.stringify(x)}: the change arrives, saying nobody`);
  }
}

// ---------- 8. anything at all ----------
{
  const names = ["Ann", "Bo", "Cy", "Di", "Ed", "", "  ", "ann", "Fay"];
  let changes = 0;
  let took = 0;
  const broken: string[] = [];
  for (let seed = 1; seed <= 300; seed++) {
    const r = rng(seed * 13);
    const int = (lo: number, hi: number) => lo + Math.floor(r() * (hi - lo + 1));
    const pick = <X>(xs: X[]): X => xs[int(0, xs.length - 1)];
    let l = empty(randomLedger(seed));
    const seen = new Map<string, boolean>();
    const who = () => (r() < 0.08 ? "ghost" : pick(l.members).id);
    const entry = () => (l.entries.length && r() < 0.9 ? pick(l.entries).id : "nope");
    const amount = () => pick([int(1, 50_000), int(1, 50_000), 0, -5, 1.5, 9_999_999_999, 10_000_000_000]);
    const split = (cost: number): Split => {
      const among = [...new Set(Array.from({ length: int(0, 5) }, who))];
      const how = r();
      if (how < 0.4) return { how: "equal", among };
      if (how < 0.7) return { how: "shares", shares: Object.fromEntries(among.map((id) => [id, pick([1, 2, 3, 0, 1000, 1.5])])) };
      // typed amounts, right most of the time
      const each = among.length ? Math.floor(cost / among.length) : 0;
      return { how: "exact", amounts: Object.fromEntries(among.map((id, i) => [id, i === 0 ? cost - each * (among.length - 1) - (r() < 0.2 ? 1 : 0) : each])) };
    };
    for (let i = 0; i < 60; i++) {
      const roll = r();
      const cost = amount();
      const edit = { payer: who(), amount: cost, note: pick(["", "午饭", "x".repeat(60)]), split: split(cost) };
      const c: Change =
        roll < 0.4 ? { do: "expense", expense: { kind: "expense", id: r() < 0.9 ? `e${i}` : entry(), at: i, ...edit, rot: pick([0, 3, int(0, 500), -1, 2.5]) } }
        : roll < 0.5 ? { do: "edit", entry: entry(), to: edit }
        : roll < 0.58 ? { do: "out", entry: entry(), at: pick([0, i, -1]) }
        : roll < 0.64 ? { do: "back", entry: entry() }
        : roll < 0.76 ? { do: "transfer", transfer: { id: r() < 0.9 ? `t${i}` : entry(), at: i, from: who(), to: who(), amount: cost } }
        : roll < 0.86 ? { do: "member", member: { id: r() < 0.9 ? `n${i}` : who(), name: pick(names) } }
        : roll < 0.92 ? { do: "rename", member: who(), name: pick(names) }
        : roll < 0.96 ? { do: "remove", member: who() }
        : roll < 0.98 ? { do: "away", member: who(), away: r() < 0.7 }
        : { do: "title", name: pick(["", "周末", "x".repeat(50)]) };
      const before = l;
      const got = accept(l, seen, sent(c, i));
      l = got.ledger;
      changes++;
      if (got.took === "new") took++;
      const lowered = l.members.map((m) => m.name.toLowerCase());
      const sound =
        (got.took === "new") === (l !== before) &&
        sum(Object.values(balances(l))) === 0 &&
        new Set(l.entries.map((x) => x.id)).size === l.entries.length &&
        new Set(l.members.map((m) => m.id)).size === l.members.length &&
        new Set(lowered).size === lowered.length && lowered.every((n) => n.length > 0) &&
        l.members.length >= 1 && l.members.length <= MAX_MEMBERS &&
        expensesOf(l).every((x) => sum(Object.values(portionsOf(x, l))) === x.amount) &&
        l.entries.filter((x) => x.kind === "expense").length === expensesOf(l).length + l.entries.filter((x) => x.kind === "expense" && x.gone !== undefined).length &&
        canon(asLedger(JSON.parse(JSON.stringify(l)))) === canon(l);
      if (!sound && broken.length < 3) broken.push(`seed ${seed}, change ${i}: ${JSON.stringify(c)}`);
    }
  }
  ok(!broken.length && took > changes / 4, `${changes} changes of every kind, sound and not, to 300 ledgers (${took} counted): after each one the ledger adds up to zero, every expense that is in is sound, names and ids are one of a kind, and it can be kept and read back${broken.length ? ` → ${broken.join(" | ")}` : ""}`);
}

// ---------- 9. the phone's own view ----------
{
  let good = 0;
  for (let seed = 1; seed <= 100; seed++) {
    const l = randomLedger(seed);
    const all = changesOf(l);
    const cut = Math.floor(all.length / 2);
    const server = serve(empty(l), all.slice(0, cut)).ledger;
    if (canon(rebase(server, all.slice(cut))) === canon(serve(server, all.slice(cut)).ledger)) good++;
  }
  ok(good === 100, `100 phones with changes still waiting show what the server will hold once they arrive → ${good}`);
  const server = startLedger("L", "x", "CAD", [{ id: "a", name: "A" }, { id: "b", name: "B" }, { id: "c", name: "Cy" }]);
  const waiting = [sent({ do: "rename", member: "a", name: "Cy" }), sent({ do: "expense", expense: { kind: "expense", id: "e", at: 1, payer: "a", amount: 300, note: "", split: { how: "equal", among: ["a", "b", "c"] }, rot: 0 } })];
  eq(rebase(server, waiting), { ...server, entries: [(waiting[1].change as Extract<Change, { do: "expense" }>).expense] }, "a waiting change that no longer fits (the name was taken meanwhile) is left out, and the rest still shows");
}

// ---------- 10. receipt photos ----------
{
  const start = startLedger("P", "照片", "CAD", [{ id: "a", name: "A" }, { id: "b", name: "B" }]);
  const among: Split = { how: "equal", among: ["a", "b"] };
  const lunch = { kind: "expense" as const, id: "e1", at: 1, payer: "a", amount: 3000, note: "午饭", split: among, rot: 0 };
  const said = { payer: "a", amount: 3000, note: "午饭", split: among };
  const read = (change: unknown) => parseSent({ id: "c", at: 1, change })?.change ?? null;

  // what arrives: a list of ids, at most MAX_FILES, none twice; anything else is no change at all
  eq(read({ do: "expense", expense: { ...lunch, files: ["f1", "f2"] } }), { do: "expense", expense: { ...lunch, files: ["f1", "f2"] } }, "an expense with two photos is read with them, in their order");
  eq(read({ do: "expense", expense: { ...lunch, files: [] } }), { do: "expense", expense: lunch }, "an empty list is no photos");
  const ten = Array.from({ length: MAX_FILES }, (_, i) => `f${i}`);
  eq((read({ do: "expense", expense: { ...lunch, files: ten } }) as Extract<Change, { do: "expense" }> | null)?.expense.files?.length, MAX_FILES, `${MAX_FILES} photos, the most one expense keeps`);
  for (const files of [[...ten, "f99"], ["f1", "f1"], ["a b"], [7], "f1", { f: 1 }, null]) eq(read({ do: "expense", expense: { ...lunch, files } }), null, `photos said as ${JSON.stringify(files)}: not a change`);
  eq(read({ do: "edit", entry: "e1", to: { ...said, files: ["f3"] } }), { do: "edit", entry: "e1", to: { ...said, files: ["f3"] } }, "an edit that says the photos");
  eq(read({ do: "edit", entry: "e1", to: { ...said, files: null } }), { do: "edit", entry: "e1", to: { ...said, files: null } }, "an edit that says there are none");
  eq(read({ do: "edit", entry: "e1", to: said }), { do: "edit", entry: "e1", to: said }, "an edit that doesn't say");
  eq(read({ do: "edit", entry: "e1", to: { ...said, files: ["f1", "f1"] } }), null, "an edit with a photo twice: not a change");

  // what they do
  const withTwo = applyChange(start, { do: "expense", expense: { ...lunch, files: ["f1", "f2"] } })!;
  eq((withTwo.entries[0] as Expense).files, ["f1", "f2"], "recorded with its photos");
  eq((applyChange(start, { do: "expense", expense: lunch })!.entries[0] as Expense).files, undefined, "recorded without: no `files` at all");
  const kept = applyChange(withTwo, { do: "edit", entry: "e1", to: { ...said, amount: 3500 } })!;
  eq([(kept.entries[0] as Expense).amount, (kept.entries[0] as Expense).files], [3500, ["f1", "f2"]], "an edit that doesn't mention them (a page from before photos) keeps them");
  eq((applyChange(withTwo, { do: "edit", entry: "e1", to: { ...said, files: ["f2", "f3"] } })!.entries[0] as Expense).files, ["f2", "f3"], "an edit that says them sets them");
  const none = applyChange(withTwo, { do: "edit", entry: "e1", to: { ...said, files: null } })!;
  eq([(none.entries[0] as Expense).files, "files" in none.entries[0]], [undefined, false], "an edit that says none takes them all off");
  eq((applyChange(withTwo, { do: "edit", entry: "e1", to: { ...said, files: [] } })!.entries[0] as Expense).files, undefined, "and so does an empty list");
  eq(applyChange(withTwo, { do: "edit", entry: "e1", to: { ...said, files: ["f1", "f2"] } }), null, "an edit to the photos it already has changes nothing");
  eq(applyChange(start, { do: "edit", entry: "e1", to: { ...said, files: null } }), null, "and neither does taking none off an expense that has none");
  eq(balances(none), balances(withTwo), "photos change nobody's share");
  // sent and taken by the server, as any change is
  const served = serve(start, [sent({ do: "expense", expense: { ...lunch, files: ["f1"] } }), sent({ do: "edit", entry: "e1", to: { ...said, note: "午饭和茶" } })]);
  eq([(served.ledger.entries[0] as Expense).files, (served.ledger.entries[0] as Expense).note, served.took], [["f1"], "午饭和茶", ["new", "new"]], "the server takes them, and a later edit about the note keeps them");
  eq(asLedger(JSON.parse(JSON.stringify(served.ledger)))?.entries[0], served.ledger.entries[0], "and a phone reads them back from the server's ledger");
  eq(asLedger({ ...served.ledger, entries: [{ ...served.ledger.entries[0], files: "f1" }] })?.entries, [], "a ledger whose photos aren't a list leaves that entry out");
}

// ---------- 11. tip and tax ----------
{
  const start = startLedger("T", "小费", "CAD", [{ id: "a", name: "A" }, { id: "b", name: "B" }]);
  const among: Split = { how: "equal", among: ["a", "b"] };
  const dinner = { kind: "expense" as const, id: "e1", at: 1, payer: "a", amount: 12300, note: "晚饭", split: among, rot: 0 };
  const said = { payer: "a", amount: 12300, note: "晚饭", split: among };
  const read = (change: unknown) => parseSent({ id: "c", at: 1, change })?.change ?? null;
  const one = (l: Ledger | null) => (l?.entries[0] ?? null) as Expense | null;
  const has = (l: Ledger | null) => [one(l)?.tip ?? "none", one(l)?.tax ?? "none", !!l && "tip" in l.entries[0], !!l && "tax" in l.entries[0]];

  // what arrives: whole numbers of the smallest units; 0 is none; anything else is no change at all
  eq(read({ do: "expense", expense: { ...dinner, tip: 1800, tax: 500 } }), { do: "expense", expense: { ...dinner, tip: 1800, tax: 500 } }, "an expense with a tip and tax is read with them");
  eq(read({ do: "expense", expense: { ...dinner, tip: 0, tax: 0 } }), { do: "expense", expense: dinner }, "a tip or tax of 0 is none");
  for (const tip of [-1, 1.5, "1800", null, Number.NaN, Number.POSITIVE_INFINITY, [1800], { n: 1 }]) eq(read({ do: "expense", expense: { ...dinner, tip } }), null, `a tip said as ${JSON.stringify(tip)}: not a change`);
  eq(read({ do: "expense", expense: { ...dinner, tax: "500" } }), null, "a tax that isn't a number: not a change");
  eq(read({ do: "edit", entry: "e1", to: { ...said, tip: 2000, tax: null } }), { do: "edit", entry: "e1", to: { ...said, tip: 2000, tax: null } }, "an edit that says the tip, and that there is no tax");
  eq(read({ do: "edit", entry: "e1", to: { ...said, tip: 0 } }), { do: "edit", entry: "e1", to: { ...said, tip: null } }, "an edit that says a tip of 0 says there is none");
  eq(read({ do: "edit", entry: "e1", to: said }), { do: "edit", entry: "e1", to: said }, "an edit that doesn't say");
  eq(read({ do: "edit", entry: "e1", to: { ...said, tax: -5 } }), null, "an edit with a tax below 0: not a change");
  eq(read({ do: "edit", entry: "e1", to: { ...said, tip: "18" } }), null, "an edit with a tip that isn't a number: not a change");

  // what they do
  const both = applyChange(start, { do: "expense", expense: { ...dinner, tip: 1800, tax: 500 } });
  eq(has(both), [1800, 500, true, true], "recorded with its tip and tax");
  eq(has(applyChange(start, { do: "expense", expense: dinner })), ["none", "none", false, false], "recorded without: no `tip` or `tax` at all");
  eq(applyChange(start, { do: "expense", expense: { ...dinner, tip: 11900, tax: 500 } }), null, "a tip and tax that come to more than was paid: not recorded");
  eq(has(applyChange(start, { do: "expense", expense: { ...dinner, tip: 11800, tax: 500 } })).slice(0, 2), [11800, 500], "ones that come to all of it are");
  for (const tip of [1.5, -100, Number.NaN]) eq(applyChange(start, { do: "expense", expense: { ...dinner, tip } }), null, `a tip of ${tip}: not recorded`);
  eq(balances(both!), balances(applyChange(start, { do: "expense", expense: dinner })!), "the tip and tax change nobody's share");
  // paid in another currency: in that currency, and no more than was paid in it
  const usd = { ...dinner, amount: 16000, paidIn: { currency: "USD", amount: 12000, rate: "1.3333" } };
  eq(has(applyChange(start, { do: "expense", expense: { ...usd, tip: 1800, tax: 900 } })).slice(0, 2), [1800, 900], "paid in another currency: kept as said (in that currency)");
  eq(applyChange(start, { do: "expense", expense: { ...usd, tip: 11000, tax: 1500 } }), null, "and what they can't come to more than is what was paid in it (US$120.00), not the ledger's $160.00");

  // edits: said, said null, not said
  eq(has(applyChange(both!, { do: "edit", entry: "e1", to: { ...said, note: "晚饭和酒" } })).slice(0, 2), [1800, 500], "an edit that doesn't mention them, what was paid the same: they stay");
  eq(has(applyChange(both!, { do: "edit", entry: "e1", to: { ...said, amount: 13000 } })), ["none", "none", false, false], "an edit that doesn't mention them, the amount changed (a page from before them): they go, read off a total it no longer has");
  eq(has(applyChange(both!, { do: "edit", entry: "e1", to: { ...said, amount: 13000, tip: 2500, tax: 500 } })).slice(0, 2), [2500, 500], "an edit that says them sets them");
  eq(has(applyChange(both!, { do: "edit", entry: "e1", to: { ...said, tip: null } })), ["none", 500, false, true], "an edit that says no tip takes the tip off, and keeps the tax it didn't mention");
  eq(has(applyChange(both!, { do: "edit", entry: "e1", to: { ...said, tip: null, tax: null } })), ["none", "none", false, false], "and one that says neither takes both off");
  eq(applyChange(both!, { do: "edit", entry: "e1", to: { ...said, tip: 1800, tax: 500 } }), null, "an edit to what they already are changes nothing");
  eq(applyChange(both!, { do: "edit", entry: "e1", to: { ...said, amount: 2000, tip: 1800, tax: 500 } }), null, "one that says them with an amount they no longer fit in changes nothing");
  eq(applyChange(both!, { do: "edit", entry: "e1", to: { ...said, tip: 1.5 } }), null, "and nor does one with half a cent of tip");
  const usdTip = applyChange(start, { do: "expense", expense: { ...usd, tip: 1800 } })!;
  eq(has(applyChange(usdTip, { do: "edit", entry: "e1", to: { ...said, amount: 16000, paidIn: null } })), ["none", "none", false, false], "paid in the ledger's currency after all, the amount the same: the tip, in US dollars, goes");
  eq(has(applyChange(usdTip, { do: "edit", entry: "e1", to: { ...said, amount: 16200, paidIn: { currency: "USD", amount: 12000, rate: "1.35" } } })).slice(0, 1), [1800], "the rate changed, what was paid in US dollars the same: the tip stays");
  eq(has(applyChange(usdTip, { do: "edit", entry: "e1", to: { ...said, amount: 17000, paidIn: { currency: "USD", amount: 12500, rate: "1.36" } } })).slice(0, 1), ["none"], "what was paid in US dollars changed: it goes");
  eq(has(applyChange(usdTip, { do: "edit", entry: "e1", to: { ...said, amount: 2300, paidIn: { currency: "CNY", amount: 12000, rate: "0.1917" } } })).slice(0, 1), ["none"], "paid in yuan instead, the same number of them: it goes too (it was dollars)");

  // sent and taken by the server, as any change is, and read back by a phone
  const served = serve(start, [sent({ do: "expense", expense: { ...dinner, tip: 1800, tax: 500 } }), sent({ do: "edit", entry: "e1", to: { ...said, note: "晚饭和茶" } })]);
  eq([...has(served.ledger).slice(0, 2), served.took], [1800, 500, ["new", "new"]], "the server takes them, and a later edit about the note keeps them");
  eq(asLedger(JSON.parse(JSON.stringify(served.ledger)))?.entries[0], served.ledger.entries[0], "and a phone reads them back from the server's ledger");
  eq(asLedger({ ...served.ledger, entries: [{ ...served.ledger.entries[0], tip: "1800" }] })?.entries, [], "a ledger whose tip isn't a number leaves that entry out");
  eq(asLedger({ ...served.ledger, entries: [{ ...served.ledger.entries[0], tax: null }] })?.entries, [], "and so does one whose tax is null");
}

// ---------- 12. the day it was spent ----------
{
  const start = startLedger("D", "日期", "CAD", [{ id: "a", name: "A" }, { id: "b", name: "B" }]);
  const among: Split = { how: "equal", among: ["a", "b"] };
  const lunch = { kind: "expense" as const, id: "e1", at: 1, payer: "a", amount: 2000, note: "午饭", split: among, rot: 0 };
  const said = { payer: "a", amount: 2000, note: "午饭", split: among };
  const read = (change: unknown) => parseSent({ id: "c", at: 1, change })?.change ?? null;
  const day = (l: Ledger | null) => (l ? ((l.entries[0] as Expense).date ?? ("date" in l.entries[0] ? "there, empty" : "none")) : "not taken");

  // what arrives
  eq(read({ do: "expense", expense: { ...lunch, date: "2026-11-12" } }), { do: "expense", expense: { ...lunch, date: "2026-11-12" } }, "an expense with the day it was spent is read with it");
  for (const bad of ["2026-02-30", "2026-13-01", "2026-1-5", "26-11-12", "2026/11/12", "1999-12-31", "2101-01-01", "", null, 20261112, ["2026-11-12"]]) eq(read({ do: "expense", expense: { ...lunch, date: bad } }), null, `a day said as ${JSON.stringify(bad)}: not a change`);
  eq([read({ do: "expense", expense: { ...lunch, date: "2000-01-01" } }) !== null, read({ do: "expense", expense: { ...lunch, date: "2100-12-31" } }) !== null, read({ do: "expense", expense: { ...lunch, date: "2028-02-29" } }) !== null], [true, true, true], "the first and last days it takes, and a leap day");
  eq(read({ do: "edit", entry: "e1", to: { ...said, date: "2026-11-13" } }), { do: "edit", entry: "e1", to: { ...said, date: "2026-11-13" } }, "an edit that says a day");
  eq(read({ do: "edit", entry: "e1", to: { ...said, date: null } }), { do: "edit", entry: "e1", to: { ...said, date: null } }, "an edit that says none");
  eq(read({ do: "edit", entry: "e1", to: { ...said, date: "2026-02-29" } }), null, "an edit to a day the calendar hasn't (2026 is no leap year): not a change");

  // what they do
  const dated = applyChange(start, { do: "expense", expense: { ...lunch, date: "2026-11-12" } });
  eq(day(dated), "2026-11-12", "recorded with its day");
  eq(day(applyChange(start, { do: "expense", expense: lunch })), "none", "recorded without one: no `date` at all");
  eq(applyChange(start, { do: "expense", expense: { ...lunch, date: "2026-11-31" } }), null, "a day the calendar hasn't: not recorded");
  eq(balances(dated!), balances(applyChange(start, { do: "expense", expense: lunch })!), "the day changes nobody's share");
  eq(day(applyChange(dated!, { do: "edit", entry: "e1", to: { ...said, amount: 2500, note: "午饭和茶" } })), "2026-11-12", "an edit that doesn't mention it leaves it, whatever else it changes");
  eq(day(applyChange(dated!, { do: "edit", entry: "e1", to: { ...said, date: "2026-11-10" } })), "2026-11-10", "one that says another day changes it");
  eq(day(applyChange(dated!, { do: "edit", entry: "e1", to: { ...said, date: null } })), "none", "one that says none takes it off");
  eq(applyChange(dated!, { do: "edit", entry: "e1", to: { ...said, date: "2026-11-12" } }), null, "one to the day it already has changes nothing");
  eq(applyChange(dated!, { do: "edit", entry: "e1", to: { ...said, date: "2026-04-31" } }), null, "and one to a day the calendar hasn't changes nothing");

  // sent and taken by the server, and read back by a phone
  const served = serve(start, [sent({ do: "expense", expense: { ...lunch, date: "2026-11-12" } }), sent({ do: "edit", entry: "e1", to: { ...said, note: "午饭和茶" } })]);
  eq([day(served.ledger), served.took], ["2026-11-12", ["new", "new"]], "the server takes it, and a later edit about the note keeps it");
  eq(asLedger(JSON.parse(JSON.stringify(served.ledger)))?.entries[0], served.ledger.entries[0], "and a phone reads it back");
  eq(asLedger({ ...served.ledger, entries: [{ ...served.ledger.entries[0], date: "2026-11-31" }] })?.entries, [], "a ledger with a day the calendar hasn't leaves that entry out");
}

// ---------- 13. where it was bought and how it was paid ----------
{
  const start = startLedger("P", "地点", "CAD", [{ id: "a", name: "A" }, { id: "b", name: "B" }]);
  const among: Split = { how: "equal", among: ["a", "b"] };
  const lunch = { kind: "expense" as const, id: "e1", at: 1, payer: "a", amount: 2000, note: "午饭", split: among, rot: 0 };
  const said = { payer: "a", amount: 2000, note: "午饭", split: among };
  const read = (change: unknown) => parseSent({ id: "c", at: 1, change })?.change ?? null;
  const lines = (l: Ledger | null) => (l ? (({ merchant, place, payment }) => ({ merchant, place, payment }))(l.entries[0] as Expense) : "not taken");
  const shop = { merchant: "McDonald's", place: "Aldergrove, BC", payment: "Mastercard" };

  // what arrives
  eq(read({ do: "expense", expense: { ...lunch, ...shop } }), { do: "expense", expense: { ...lunch, ...shop } }, "an expense with its business, place and what paid is read with them");
  eq(read({ do: "expense", expense: { ...lunch, merchant: "  McDonald's\n Gloucester  ", place: "", payment: "Visa" } }), { do: "expense", expense: { ...lunch, merchant: "McDonald's Gloucester", payment: "Visa" } }, "made one plain line each; one with nothing in it is none");
  eq(read({ do: "expense", expense: { ...lunch, merchant: "x".repeat(60) } })?.do === "expense" && (read({ do: "expense", expense: { ...lunch, merchant: "x".repeat(60) } }) as { expense: Expense }).expense.merchant?.length, 40, "cut to 40 letters, as a note is");
  for (const bad of [12, true, ["Visa"], { name: "Visa" }]) eq(read({ do: "expense", expense: { ...lunch, payment: bad } }), null, `what paid said as ${JSON.stringify(bad)}: not a change`);
  eq(read({ do: "edit", entry: "e1", to: { ...said, place: "Langley, BC" } }), { do: "edit", entry: "e1", to: { ...said, place: "Langley, BC" } }, "an edit that says a place");
  eq(read({ do: "edit", entry: "e1", to: { ...said, merchant: null } }), { do: "edit", entry: "e1", to: { ...said, merchant: null } }, "an edit that says none");
  eq(read({ do: "edit", entry: "e1", to: { ...said, merchant: 7 } }), null, "an edit with a number for a name: not a change");

  // what they do
  const kept = applyChange(start, { do: "expense", expense: { ...lunch, ...shop } });
  eq(lines(kept), shop, "recorded with them");
  eq(Object.keys(applyChange(start, { do: "expense", expense: lunch })!.entries[0]).filter((k) => ["merchant", "place", "payment"].includes(k)), [], "recorded without them: none of them at all");
  eq(balances(kept!), balances(applyChange(start, { do: "expense", expense: lunch })!), "they change nobody's share");
  eq(lines(applyChange(kept!, { do: "edit", entry: "e1", to: { ...said, amount: 2500, note: "午饭和茶" } })), shop, "an edit that doesn't mention them leaves them, whatever else it changes");
  eq(lines(applyChange(kept!, { do: "edit", entry: "e1", to: { ...said, merchant: "Tim Hortons", payment: "" } })), { merchant: "Tim Hortons", place: "Aldergrove, BC", payment: undefined }, "one that says another name changes it; one that says nothing takes it off");
  eq(lines(applyChange(kept!, { do: "edit", entry: "e1", to: { ...said, place: null } })), { ...shop, place: undefined }, "null takes it off too");
  eq(applyChange(kept!, { do: "edit", entry: "e1", to: { ...said, ...shop } }), null, "one to what they already say changes nothing");
  eq(applyChange(kept!, { do: "edit", entry: "e1", to: { ...said, merchant: " McDonald's " } }), null, "nor one that only adds spaces");

  // sent and taken by the server, and read back by a phone
  const served = serve(start, [sent({ do: "expense", expense: { ...lunch, ...shop } }), sent({ do: "edit", entry: "e1", to: { ...said, note: "午饭和茶" } })]);
  eq([lines(served.ledger), served.took], [shop, ["new", "new"]], "the server takes them, and a later edit about the note keeps them");
  eq(asLedger(JSON.parse(JSON.stringify(served.ledger)))?.entries[0], served.ledger.entries[0], "and a phone reads them back");
  eq(asLedger({ ...served.ledger, entries: [{ ...served.ledger.entries[0], payment: 5 }] })?.entries, [], "a ledger with a number for what paid leaves that entry out");
}

// ---------- 收款方式: someone's way of being paid, set, changed, taken off ----------
{
  const start = startLedger("p", "周末", "CAD", [{ id: "s", name: "Steve" }, { id: "w", name: "小王" }, { id: "m", name: "阿美" }]);
  const set = applyChange(start, { do: "pay", member: "s", pay: "  steve@example.com  " });
  eq(set?.members[0], { id: "s", name: "Steve", pay: "steve@example.com" }, "set for someone, tidied");
  eq([applyChange(set!, { do: "pay", member: "s", pay: "steve@example.com " }), applyChange(start, { do: "pay", member: "zz", pay: "x" }), applyChange(start, { do: "pay", member: "w", pay: "  " })], [null, null, null], "nothing changes: the same again, someone who isn't there, nothing to take off");
  eq(applyChange(set!, { do: "pay", member: "s", pay: "604 555 0101" })?.members[0].pay, "604 555 0101", "changed: a phone number");
  const off = applyChange(set!, { do: "pay", member: "s", pay: " " });
  eq([off?.members[0], "pay" in (off?.members[0] ?? {})], [{ id: "s", name: "Steve" }, false], "nothing left once tidied: taken off, not left empty");
  eq(applyChange(start, { do: "pay", member: "s", pay: "a".repeat(200) })?.members[0].pay?.length, PAY_MAX, `at most ${PAY_MAX} characters kept`);
  eq([renameMember(set!, "s", "Steve J").members[0].pay, removeMember(set!, "s").members.map((m) => m.id)], ["steve@example.com", ["w", "m"]], "renamed, it stays with them; taken off the roster, it goes with them");
  eq(balances(set!), balances(start), "it changes nobody's money");
  // sent and taken by the server, and read back by a phone
  const served = serve(start, [sent({ do: "pay", member: "s", pay: "steve@example.com" }), sent({ do: "pay", member: "s", pay: "steve@example.com" })]);
  eq([served.ledger.members[0].pay, served.took], ["steve@example.com", ["new", "nothing"]], "the server takes it once; the same again is nothing");
  eq(asLedger(JSON.parse(JSON.stringify(served.ledger)))?.members[0], { id: "s", name: "Steve", pay: "steve@example.com" }, "and a phone reads it back");
  eq(asLedger({ ...served.ledger, members: [{ id: "s", name: "Steve", pay: 5 }, ...served.ledger.members.slice(1)] })?.members[0], { id: "s", name: "Steve" }, "a 收款方式 that isn't words is let go, and the person kept");
  const good = { id: "c-pay", at: 1, change: { do: "pay", member: "s", pay: "x@y.z" } };
  eq(parseSent(good)?.change, { do: "pay", member: "s", pay: "x@y.z" }, "read off the network");
  eq([parseSent({ ...good, change: { do: "pay", member: "s" } }), parseSent({ ...good, change: { do: "pay", member: "s", pay: 5 } }), parseSent({ ...good, change: { do: "pay", member: "s s", pay: "x" } }), parseSent({ ...good, change: { do: "pay", member: "s", pay: "x".repeat(401) } })], [null, null, null, null], "not without one, not a number, not a made-up member id, not past what is read at all");
}

// ---------- 收款码: the text inside someone's payment QR code, set, changed, taken off ----------
{
  const start = startLedger("q", "周末", "CAD", [{ id: "s", name: "Steve" }, { id: "w", name: "小王" }, { id: "m", name: "阿美" }]);
  const wx = "wxp://f2f0Ab3dEf-Gh_ij1KlMnOp2QrStUvWxYz";
  const ali = "HTTPS://QR.ALIPAY.COM/FKX18208ABCDEFGHIJ";
  eq(
    [wx, ali, "https://qr.alipay.com/fkx12345abcde", "https://qr.95516.com/00010000/01116734", "https://paypal.me/stevej", "https://www.paypal.com/paypalme/stevej/25", "https://paypal.me/stevej/12.50CAD?country.x=CA", "https://www.paypal.com/signin?returnUri=https://evil.example", "weixin://wxpay/bizpayurl?pr=abc", "https://evil.example/qr.alipay.com/fkx123456", "http://qr.alipay.com/fkx123456", "wxp://short", `wxp://${"a".repeat(CODE_MAX)}`, " wxp://f2f0Ab3dEf "].map(codeKind),
    ["wechat", "alipay", "alipay", "unionpay", "paypal", "paypal", "paypal", null, null, null, null, null, null, null],
    "the kinds taken: WeChat's wxp://, Alipay's (in capitals too), UnionPay's, PayPal's own; not another page of PayPal's, not another link, not plain http, not too short or too long, not with spaces round it",
  );
  const set = applyChange(start, { do: "code", member: "s", code: `  ${wx}  ` });
  eq(set?.members[0], { id: "s", name: "Steve", code: wx }, "set for someone, as read (spaces round it dropped)");
  eq(
    [applyChange(set!, { do: "code", member: "s", code: wx }), applyChange(start, { do: "code", member: "zz", code: wx }), applyChange(start, { do: "code", member: "w", code: " " }), applyChange(start, { do: "code", member: "w", code: "https://evil.example/pay" }), applyChange(set!, { do: "code", member: "s", code: "not a code" })],
    [null, null, null, null, null],
    "nothing changes: the same again, someone who isn't there, nothing to take off, a link of another kind (and the one they had stays)",
  );
  const both = applyChange(applyChange(set!, { do: "pay", member: "s", pay: "steve@example.com" })!, { do: "code", member: "s", code: ali });
  eq(both?.members[0], { id: "s", name: "Steve", code: ali, pay: "steve@example.com" }, "changed to Alipay's, beside a 收款方式");
  const off = applyChange(both!, { do: "code", member: "s", code: "" });
  eq([off?.members[0], applyChange(both!, { do: "pay", member: "s", pay: "" })?.members[0]], [{ id: "s", name: "Steve", pay: "steve@example.com" }, { id: "s", name: "Steve", code: ali }], "each taken off on its own leaves the other");
  eq([renameMember(set!, "s", "Steve J").members[0].code, removeMember(set!, "s").members.map((m) => m.id), balances(set!)], [wx, ["w", "m"], balances(start)], "renamed, it stays with them; taken off the roster, it goes with them; it changes nobody's money");
  // sent and taken by the server, and read back by a phone
  const served = serve(start, [sent({ do: "code", member: "s", code: wx }), sent({ do: "code", member: "s", code: wx }), sent({ do: "code", member: "w", code: "https://evil.example/pay" })]);
  eq([served.ledger.members.map((m) => m.code ?? null), served.took], [[wx, null, null], ["new", "nothing", "nothing"]], "the server takes it once; the same again, or a link of another kind, is nothing");
  eq(asLedger(JSON.parse(JSON.stringify(served.ledger)))?.members[0], { id: "s", name: "Steve", code: wx }, "and a phone reads it back");
  eq(
    [asLedger({ ...served.ledger, members: [{ id: "s", name: "Steve", code: "https://evil.example/pay" }, ...served.ledger.members.slice(1)] })?.members[0], asLedger({ ...served.ledger, members: [{ id: "s", name: "Steve", code: 5 as unknown as string }, ...served.ledger.members.slice(1)] })?.members[0]],
    [{ id: "s", name: "Steve" }, { id: "s", name: "Steve" }],
    "a 收款码 not of a kind taken, or not words, is let go, and the person kept",
  );
  const good = { id: "c-code", at: 1, change: { do: "code", member: "s", code: wx } };
  eq(parseSent(good)?.change, { do: "code", member: "s", code: wx }, "read off the network");
  eq([parseSent({ ...good, change: { do: "code", member: "s" } }), parseSent({ ...good, change: { do: "code", member: "s", code: 5 } }), parseSent({ ...good, change: { do: "code", member: "s s", code: wx } })], [null, null, null], "not without one, not a number, not a made-up member id");
  eq([holds(served.ledger, { do: "code", member: "s", code: ` ${wx}` }), holds(served.ledger, { do: "code", member: "w", code: wx }), holds(start, { do: "code", member: "w", code: "" })], [true, false, true], "a phone sees its change stuck when the ledger has it as it was sent (or has none, for one taken off)");
}

// ---------- 分类: an expense's kind, kept, changed, taken off ----------
{
  const start = startLedger("k", "周末", "CAD", [{ id: "s", name: "Steve" }, { id: "w", name: "小王" }]);
  const gas: Expense = { kind: "expense", id: "e1", at: 1, payer: "s", amount: 5800, note: "", merchant: "Petro-Canada", split: { how: "equal", among: ["s", "w"] }, rot: 0, category: "transport" };
  const kept = applyChange(start, { do: "expense", expense: gas });
  eq((kept?.entries[0] as Expense).category, "transport", "recorded with a kind: kept");
  eq("category" in (applyChange(start, { do: "expense", expense: { ...gas, category: "petrol" as Expense["category"] } })?.entries[0] ?? {}), false, "a kind there isn't: the expense is kept, without it");
  const said = { payer: "s", amount: 5800, note: "", split: gas.split };
  eq((applyChange(kept!, { do: "edit", entry: "e1", to: { ...said, category: "fun" } })?.entries[0] as Expense).category, "fun", "an edit to another kind changes it");
  eq("category" in (applyChange(kept!, { do: "edit", entry: "e1", to: { ...said, category: null } })?.entries[0] ?? {}), false, "null takes it off");
  eq(applyChange(kept!, { do: "edit", entry: "e1", to: { ...said, merchant: "Petro-Canada" } }), null, "an edit that doesn't mention it (and changes nothing else) changes nothing: it stays");
  eq((applyChange(kept!, { do: "edit", entry: "e1", to: { ...said, amount: 6000 } })?.entries[0] as Expense).category, "transport", "an edit about something else leaves it");
  eq(applyChange(kept!, { do: "edit", entry: "e1", to: { ...said, category: "petrol" as Expense["category"] } }), null, "an edit to a kind there isn't: as unsaid, so it stays (and nothing changed)");
  eq(balances(kept!), balances(applyChange(start, { do: "expense", expense: { ...gas, category: undefined } })!), "it changes nobody's share");
  // over the network: a kind there is goes through; one there isn't is as good as unsaid
  const good = { id: "c-k", at: 1, change: { do: "expense", expense: { ...gas } } };
  eq((parseSent(good)?.change as { expense: Expense }).expense.category, "transport", "read off the network with it");
  eq("category" in (parseSent({ ...good, change: { do: "expense", expense: { ...gas, category: "petrol" } } })?.change as { expense: Expense }).expense, false, "a kind this side doesn't know: the expense comes through without it");
  eq([(parseSent({ id: "c-e", at: 1, change: { do: "edit", entry: "e1", to: { ...said, category: null } } })?.change as { to: Record<string, unknown> }).to.category === null, "category" in (parseSent({ id: "c-e", at: 1, change: { do: "edit", entry: "e1", to: { ...said, category: "petrol" } } })?.change as { to: Record<string, unknown> }).to], [true, false], "an edit: null comes through to take it off; a kind it doesn't know, as unsaid");
  const served = serve(start, [sent({ do: "expense", expense: gas })]);
  eq((asLedger(JSON.parse(JSON.stringify(served.ledger)))?.entries[0] as Expense).category, "transport", "the server keeps it, and a phone reads it back");
  eq(asLedger({ ...served.ledger, entries: [{ ...served.ledger.entries[0], category: "spaceflight" }] })?.entries.map((e) => [e.id, "category" in e]), [["e1", false]], "a ledger saying a kind this phone doesn't know: the expense kept, without it");
}

// ---------- 退款: money that came back, shared the other way round ----------
{
  const start = startLedger("r", "周末", "CAD", [{ id: "s", name: "Steve" }, { id: "w", name: "小王" }, { id: "m", name: "阿美" }]);
  const three = { how: "equal" as const, among: ["s", "w", "m"] };
  const hotel: Expense = { kind: "expense", id: "e1", at: 1, payer: "s", amount: 30000, note: "酒店", split: three, rot: 0 };
  const back: Expense = { kind: "expense", id: "e2", at: 2, payer: "s", amount: 9000, note: "退了一晚", split: three, rot: 1, refund: true };
  const alone = applyChange(start, { do: "expense", expense: back })!;
  eq([(alone.entries[0] as Expense).refund, balances(alone), spent(alone)], [true, { s: -6000, w: 3000, m: 3000 }, -9000], "a refund alone: Steve got $90 back, so he holds each one's $30 of it, $60 that isn't his");
  const both = applyChange(applyChange(start, { do: "expense", expense: hotel })!, { do: "expense", expense: back })!;
  const cheaper = applyChange(start, { do: "expense", expense: { ...hotel, amount: 21000 } })!;
  eq([balances(both), spent(both), settlement(both).steps], [balances(cheaper), 21000, settlement(cheaper).steps], "a $300 hotel and $90 of it back: everyone stands as if the hotel was $210, and the plan is the same");
  const tipped = applyChange(start, { do: "expense", expense: { ...back, tip: 500, tax: 300 } })!;
  eq(["tip" in tipped.entries[0], "tax" in tipped.entries[0]], [false, false], "a refund keeps no tip or tax");
  // an edit turns one into the other, or leaves it
  const said = { payer: "s", amount: 9000, note: "退了一晚", split: three };
  const asExpense = applyChange(both, { do: "edit", entry: "e2", to: { ...said, refund: null } })!;
  eq(["refund" in asExpense.entries[1], balances(asExpense)], [false, balances(applyChange(applyChange(start, { do: "expense", expense: hotel })!, { do: "expense", expense: { ...back, refund: undefined } })!)], "null: an expense again, and everyone stands as one");
  const tippedLunch = applyChange(start, { do: "expense", expense: { ...hotel, tip: 1500 } })!;
  const turned = applyChange(tippedLunch, { do: "edit", entry: "e1", to: { payer: "s", amount: 30000, note: "酒店", split: three, refund: true } })!;
  eq([(turned.entries[0] as Expense).refund, "tip" in turned.entries[0]], [true, false], "true: a refund, and its tip goes");
  eq((applyChange(both, { do: "edit", entry: "e2", to: { ...said, note: "退了一晚房费" } })!.entries[1] as Expense).refund, true, "an edit that doesn't say: it stays a refund");
  // over the network: true, or (for an edit) null; anything else isn't a change at all
  const sentBack = (refund: unknown) => parseSent({ id: "c-r", at: 1, change: { do: "expense", expense: { ...back, refund } } });
  eq([(sentBack(true)?.change as { expense: Expense }).expense.refund, sentBack("yes"), sentBack(false), sentBack(1), "refund" in ((sentBack(undefined)?.change as { expense: Expense }).expense)], [true, null, null, null, false], "a new one: refund true goes through; yes, false or 1 make it no change; none, an expense");
  const sentEdit = (refund: unknown) => parseSent({ id: "c-e", at: 1, change: { do: "edit", entry: "e2", to: { ...said, refund } } });
  eq([(sentEdit(true)?.change as { to: Record<string, unknown> }).to.refund, (sentEdit(null)?.change as { to: Record<string, unknown> }).to.refund === null, sentEdit("no"), "refund" in (sentEdit(undefined)?.change as { to: Record<string, unknown> }).to], [true, true, null, false], "an edit: true or null go through; anything else isn't a change");
  const served = serve(start, [sent({ do: "expense", expense: hotel }), sent({ do: "expense", expense: back })]);
  eq(balances(asLedger(JSON.parse(JSON.stringify(served.ledger)))!), balances(both), "the server keeps it, and a phone reads it back the same");
  eq(asLedger({ ...served.ledger, entries: [served.ledger.entries[0], { ...served.ledger.entries[1], refund: "yes" }] })?.entries.map((e) => "refund" in e), [false, false], "a ledger saying refund some other way: nothing this phone reads as one");
}

// ---------- 几个人一起付: what each of several paid ----------
{
  const start = startLedger("p", "周末", "CAD", [{ id: "s", name: "Steve" }, { id: "w", name: "小王" }, { id: "m", name: "阿美" }]);
  const three = { how: "equal" as const, among: ["s", "w", "m"] };
  const dinner: Expense = { kind: "expense", id: "e1", at: 1, payer: "s", amount: 18600, note: "晚饭", split: three, rot: 0, payers: { s: 10000, w: 8600 } };
  const l = applyChange(start, { do: "expense", expense: dinner })!;
  eq([(l.entries[0] as Expense).payers, balances(l), settlement(l).steps.map((x) => [x.from, x.to, x.amount])], [{ s: 10000, w: 8600 }, { s: 3800, w: 2400, m: -6200 }, [["m", "s", 3800], ["m", "w", 2400]]], "Steve paid $100 of it and 小王 $86: each is owed what they paid less their $62");
  const off: [string, Partial<Expense>][] = [
    ["not adding up to it", { payers: { s: 10000, w: 8000 } }],
    ["one alone", { payers: { s: 18600 } }],
    ["the payer not among them", { payer: "m" }],
    ["someone not in the ledger", { payers: { s: 10000, x: 8600 } }],
    ["one paying nothing", { payers: { s: 18600, w: 0 } }],
    ["paid in another currency", { paidIn: { currency: "USD", amount: 13300, rate: "1.40" } }],
  ];
  eq(off.filter(([, more]) => applyChange(start, { do: "expense", expense: { ...dinner, ...more } }) !== null).map(([why]) => why), [], "not taken: payers not adding up to it, one alone, the payer not among them, someone not in the ledger, one paying nothing, another currency");
  // edits: changed, taken off, left; a page from before them changes the amount or who paid: they go
  const said = { payer: "s", amount: 18600, note: "晚饭", split: three };
  eq(balances(applyChange(l, { do: "edit", entry: "e1", to: { ...said, payers: { s: 9000, w: 9600 } } })!), { s: 2800, w: 3400, m: -6200 }, "changed: what each paid now");
  const alone = applyChange(l, { do: "edit", entry: "e1", to: { ...said, payers: null } })!;
  eq(["payers" in alone.entries[0], balances(alone)], [false, { s: 12400, w: -6200, m: -6200 }], "null: Steve paid it all");
  eq((applyChange(l, { do: "edit", entry: "e1", to: { ...said, note: "火锅" } })!.entries[0] as Expense).payers, { s: 10000, w: 8600 }, "an edit that doesn't say, and keeps the amount and the payer: they stay");
  const dearer = applyChange(l, { do: "edit", entry: "e1", to: { ...said, amount: 20000 } })!;
  eq(["payers" in dearer.entries[0], balances(dearer).s], [false, 20000 - 6667], "a page from before changes the amount: they no longer come to it, so they go, and Steve paid it all");
  eq("payers" in applyChange(l, { do: "edit", entry: "e1", to: { ...said, payer: "w" } })!.entries[0], false, "or changes who paid: they go too");
  eq(applyChange(l, { do: "edit", entry: "e1", to: { ...said, payers: { s: 9000, w: 9000 } } }), null, "changed to ones that don't add up: not taken");
  // someone who paid can't be taken off, though they share none of it
  const paidOnly = applyChange(start, { do: "expense", expense: { ...dinner, split: { how: "equal", among: ["s", "m"] } } })!;
  eq(applyChange(paidOnly, { do: "remove", member: "w" }), null, "小王 paid some of it: he can't be taken off the ledger");
  // over the network: a record of ids and amounts, or (for an edit) null; anything else isn't a change at all
  const sentNew = (payers: unknown) => parseSent({ id: "c-p", at: 1, change: { do: "expense", expense: { ...dinner, payers } } });
  eq([(sentNew({ s: 10000, w: 8600 })?.change as { expense: Expense }).expense.payers, sentNew("s"), sentNew({ s: 18600 }), sentNew({ s: "100", w: 8600 }), sentNew(null), "payers" in (sentNew(undefined)?.change as { expense: Expense }).expense], [{ s: 10000, w: 8600 }, null, null, null, null, false], "a new one: payers come through; a name, one alone, a sum as words or null make it no change; none, one payer");
  const sentEdit = (payers: unknown) => parseSent({ id: "c-q", at: 1, change: { do: "edit", entry: "e1", to: { ...said, payers } } });
  eq([(sentEdit({ s: 9000, w: 9600 })?.change as { to: Record<string, unknown> }).to.payers, (sentEdit(null)?.change as { to: Record<string, unknown> }).to.payers === null, sentEdit([1, 2])], [{ s: 9000, w: 9600 }, true, null], "an edit: payers or null come through; anything else isn't a change");
  const served = serve(start, [sent({ do: "expense", expense: dinner })]);
  eq(balances(asLedger(JSON.parse(JSON.stringify(served.ledger)))!), balances(l), "the server keeps them, and a phone reads them back the same");
}

// ---------- 一起认领: an expense kept with its receipt's lines, each claimed on its own phone ----------
{
  const start = startLedger("c", "火锅", "CAD", [{ id: "s", name: "Steve" }, { id: "w", name: "小王" }, { id: "m", name: "阿美" }]);
  const three = { how: "equal" as const, among: ["s", "w", "m"] };
  // $60 of lines, $69 paid with tax and tip
  const lines: Item[] = [
    { id: "a", name: "牛肉", amount: 3000 },
    { id: "b", name: "啤酒", amount: 1200 },
    { id: "c", name: "饺子", amount: 1800 },
  ];
  const hotpot: Expense = { kind: "expense", id: "h", at: 1, payer: "s", amount: 6900, note: "火锅", split: three, rot: 0, items: lines };
  const l0 = applyChange(start, { do: "expense", expense: hotpot })!;
  const parts = (l: Ledger) => portionsOf(l.entries.find((e) => e.id === "h") as Expense, l);
  eq([(l0.entries[0] as Expense).items, parts(l0)], [lines, { s: 2300, w: 2300, m: 2300 }], "kept with its lines; nobody has claimed anything yet: shared three ways, as its split says");
  const claim = (l: Ledger, item: string, member: string, portion: number) => applyChange(l, { do: "claim", entry: "h", item, member, portion });
  const one = claim(l0, "a", "w", 1)!;
  eq(parts(one), { s: 1150, w: 4600, m: 1150 }, "小王 had the beef: he bears it and his part of the rest; the lines nobody claimed are still shared three ways");
  let l = claim(claim(claim(one, "b", "m", 1)!, "c", "s", 1)!, "c", "w", 2)!;
  eq([parts(l), balances(l)], [{ s: 690, w: 4830, m: 1380 }, { s: 6210, w: -4830, m: -1380 }], "everything claimed (the dumplings two to one): each bears what they had, and tax and tip in proportion");
  eq(claim(l, "c", "w", 2), null, "the same claim again changes nothing");
  l = claim(l, "c", "w", 0)!;
  eq([(l.entries[0] as Expense).items![2].by, parts(l)], [{ s: 1 }, { s: 2070, w: 3450, m: 1380 }], "0: 小王 had none of the dumplings after all, and Steve had them all");
  const off: [string, Ledger | null][] = [
    ["a line it hasn't", claim(l, "z", "w", 1)],
    ["an expense there isn't", applyChange(l, { do: "claim", entry: "x", item: "a", member: "w", portion: 1 })],
    ["someone not in the ledger", claim(l, "a", "x", 1)],
    ["a hundred portions", claim(l, "a", "m", 100)],
    ["half a portion", claim(l, "a", "m", 1.5)],
    ["less than none", claim(l, "a", "m", -1)],
    ["an expense taken out", applyChange(applyChange(l, { do: "out", entry: "h", at: 5 })!, { do: "claim", entry: "h", item: "a", member: "m", portion: 1 })],
  ];
  eq(off.filter(([, got]) => got !== null).map(([why]) => why), [], "no claim: on a line it hasn't, an expense there isn't, for someone not in it, a hundred or half a portion or less than none, on an expense taken out");
  // several phones at once: whatever order they arrive in, every claim counts
  const claims: Sent[] = [
    { id: "k1", at: 2, change: { do: "claim", entry: "h", item: "a", member: "w", portion: 1 }, by: "w" },
    { id: "k2", at: 2, change: { do: "claim", entry: "h", item: "b", member: "m", portion: 1 }, by: "m" },
    { id: "k3", at: 2, change: { do: "claim", entry: "h", item: "c", member: "s", portion: 1 }, by: "s" },
    { id: "k4", at: 3, change: { do: "claim", entry: "h", item: "c", member: "w", portion: 2 }, by: "w" },
  ];
  const orders = [[0, 1, 2, 3], [3, 2, 1, 0], [1, 3, 0, 2], [2, 0, 3, 1, 0, 3]];
  eq(orders.map((order) => parts(serve(l0, order.map((i) => claims[i])).ledger)), orders.map(() => ({ s: 690, w: 4830, m: 1380 })), "four claims from three phones, in any order, twice over: all of them count, once");
  // an edit to the lines keeps whoever had a line it still has, whatever the editing phone thought
  const said = { payer: "s", amount: 6900, note: "火锅", split: three };
  const fixed: Item[] = [{ id: "a", name: "肥牛", amount: 3200 }, { id: "b", name: "啤酒", amount: 1000, by: { s: 1 } }, { id: "d", name: "可乐", amount: 600, by: { m: 1 } }];
  const edited = applyChange(l, { do: "edit", entry: "h", to: { ...said, items: fixed } })!;
  eq((edited.entries[0] as Expense).items, [{ id: "a", name: "肥牛", amount: 3200, by: { w: 1 } }, { id: "b", name: "啤酒", amount: 1000, by: { m: 1 } }, { id: "d", name: "可乐", amount: 600, by: { m: 1 } }], "lines edited: a line it had keeps who had it (the editing phone's say is passed by), a new line comes with whoever it says, a line taken off goes");
  eq((applyChange(l, { do: "edit", entry: "h", to: { ...said, note: "涮锅" } })!.entries[0] as Expense).items, (l.entries[0] as Expense).items, "an edit that doesn't say: the lines stay, claims and all");
  const plain = applyChange(l, { do: "edit", entry: "h", to: { ...said, items: null } })!;
  eq(["items" in plain.entries[0], parts(plain)], [false, { s: 2300, w: 2300, m: 2300 }], "null: not split by lines any more, shared as its split says");
  // what holds
  eq([holds(l, claims[1].change), holds(l0, claims[1].change), holds(edited, { do: "edit", entry: "h", to: { ...said, items: fixed } })], [true, false, true], "a claim holds when the ledger says that much; an edit to the lines holds whoever had them");
  // not taken
  const bad: [string, Partial<Expense>][] = [
    ["split by amounts", { split: { how: "exact", amounts: { s: 6900 } } }],
    ["a refund", { refund: true }],
    ["no lines", { items: [] }],
    ["two lines with one id", { items: [lines[0], { ...lines[1], id: "a" }] }],
    ["a line with no name", { items: [{ ...lines[0], name: "  " }] }],
    ["a line of nothing", { items: [{ ...lines[0], amount: 0 }] }],
    ["a line with an id that isn't one", { items: [{ ...lines[0], id: "a b" }] }],
    ["someone not in the ledger had one", { items: [{ ...lines[0], by: { x: 1 } }] }],
    ["a portion of a hundred", { items: [{ ...lines[0], by: { w: 100 } }] }],
    ["too many lines", { items: Array.from({ length: MAX_ITEMS + 1 }, (_, i) => ({ id: `i${i}`, name: "x", amount: 1 })) }],
  ];
  eq(bad.filter(([, more]) => applyChange(start, { do: "expense", expense: { ...hotpot, ...more } }) !== null).map(([why]) => why), [], "not taken: split by amounts, a refund, no lines, one id twice, a line with no name or of nothing or a bad id, someone not in it, a hundred portions, too many lines");
  eq((applyChange(start, { do: "expense", expense: { ...hotpot, items: [{ id: "a", name: `  ${"牛".repeat(70)}  `, amount: 100 }] } })!.entries[0] as Expense).items![0].name, "牛".repeat(60), "a long name is cut to 60, as kept");
  // someone who had something can't be taken off; a ledger holds MAX_LINES lines in all
  eq(applyChange(applyChange(start, { do: "expense", expense: { ...hotpot, split: { how: "equal", among: ["s", "w"] }, items: [{ ...lines[0], by: { m: 1 } }] } })!, { do: "remove", member: "m" }), null, "阿美 had a line, though the split doesn't name her: she can't be taken off");
  const many = (n: number, id: string): Expense => ({ ...hotpot, id, items: Array.from({ length: n }, (_, i) => ({ id: `i${i}`, name: "x", amount: 1 })) });
  let full = start;
  for (let n = 0, i = 0; n < MAX_LINES; n += Math.min(MAX_ITEMS, MAX_LINES - n), i++) full = applyChange(full, { do: "expense", expense: many(Math.min(MAX_ITEMS, MAX_LINES - n), `f${i}`) })!;
  const most = applyChange(full, { do: "edit", entry: "f0", to: { ...said, items: Array.from({ length: MAX_ITEMS - 1 }, (_, i) => ({ id: `i${i}`, name: "x", amount: 1 })) } });
  eq([full.entries.reduce((n, e) => n + ((e as Expense).items?.length ?? 0), 0), applyChange(full, { do: "expense", expense: many(1, "g") }), applyChange(full, { do: "expense", expense: { ...hotpot, id: "g", items: undefined } }) !== null, most !== null && applyChange(most, { do: "edit", entry: "f0", to: { ...said, items: (full.entries[0] as Expense).items! } }) !== null, applyChange(full, { do: "edit", entry: "f37", to: { ...said, items: Array.from({ length: MAX_ITEMS }, (_, i) => ({ id: `i${i}`, name: "x", amount: 1 })) } })], [MAX_LINES, null, true, true, null], `a ledger with ${MAX_LINES} lines takes no more: no expense with lines (one without, yes), no edit adding lines (one taking some off and putting them back, yes)`);
  // over the network
  const sentClaim = (c: Record<string, unknown>) => parseSent({ id: "k", at: 1, change: { do: "claim", entry: "h", item: "a", member: "w", portion: 1, ...c } });
  eq([sentClaim({})?.change, sentClaim({ item: "a b" }), sentClaim({ portion: "1" }), sentClaim({ member: undefined }), sentClaim({ extra: 1 })?.change], [{ do: "claim", entry: "h", item: "a", member: "w", portion: 1 }, null, null, null, { do: "claim", entry: "h", item: "a", member: "w", portion: 1 }], "a claim comes through as itself; a bad line id, a portion in words or nobody isn't one; nothing extra rides in");
  const sentNew = (items: unknown) => parseSent({ id: "c-i", at: 1, change: { do: "expense", expense: { ...hotpot, items } } });
  eq([(sentNew(lines)?.change as { expense: Expense }).expense.items, sentNew("牛肉"), sentNew([{ id: "a", name: "牛肉" }]), sentNew([{ ...lines[0], by: { w: "1" } }]), sentNew([{ ...lines[0], extra: 1 }]) && (sentNew([{ ...lines[0], extra: 1 }])!.change as { expense: Expense }).expense.items], [lines, null, null, null, [lines[0]]], "lines come through; words, a line with no amount or a portion in words make it no change; nothing extra rides in");
  const served = serve(start, [sent({ do: "expense", expense: hotpot }), ...claims]);
  const read = asLedger(JSON.parse(JSON.stringify(served.ledger)))!;
  eq([balances(read), balances(served.ledger)], [{ s: 6210, w: -4830, m: -1380 }, { s: 6210, w: -4830, m: -1380 }], "the server keeps the lines and the claims, and a phone reads them back the same");
  const damaged = asLedger({ ...read, entries: [{ ...read.entries[0], items: [{ id: "a", name: 7 }] }] })!;
  eq(["items" in damaged.entries[0], parts(damaged)], [false, { s: 2300, w: 2300, m: 2300 }], "lines damaged in storage: left out, and the expense is shared as its split says");
}

// ---------- 都转给一个人 (2026-12-20) ----------
{
  const l = startLedger("L", "x", "CAD", [
    { id: "a", name: "A" },
    { id: "b", name: "B" },
    { id: "c", name: "C" },
  ]);
  const through = applyChange(l, { do: "hub", member: "b" })!;
  eq([through.hub, holds(through, { do: "hub", member: "b" }), applyChange(through, { do: "hub", member: "b" })], ["b", true, null], "everyone settles up with B: set once, and setting it again changes nothing");
  const back = applyChange(through, { do: "hub", member: null })!;
  eq(["hub" in back, holds(back, { do: "hub", member: null }), holds(back, { do: "hub", member: "b" })], [false, true, false], "back to the fewest transfers: nothing left behind");
  eq("hub" in applyChange(through, { do: "remove", member: "b" })!, false, "B taken off the ledger: the fewest transfers again");
  const sentHub = (member: unknown) => parseSent({ id: "h", at: 1, change: { do: "hub", member } });
  eq([sentHub("b")?.change, sentHub(null)?.change, sentHub(undefined), sentHub(7), sentHub("a b")], [{ do: "hub", member: "b" }, { do: "hub", member: null }, null, null, null], "over the network: a person or nobody; anything else is no change");
  const served = serve(l, [sent({ do: "hub", member: "c" })]).ledger;
  eq([served.hub, asLedger(JSON.parse(JSON.stringify(served)))?.hub, asLedger({ ...served, hub: "zz" })?.hub], ["c", "c", undefined], "the server keeps it, a phone reads it back, someone not in the ledger is left out");

  // 锁定怎么转 (Steve, 2026-12-30): whoever started the ledger keeps it one way, and nobody else changes it
  const kept = applyChange(through, { do: "way", member: "b", kept: true })!;
  eq([kept.hub, kept.kept, applyChange(kept, { do: "hub", member: "c" }), applyChange(kept, { do: "hub", member: null })], ["b", true, null, null], "kept as it is: whoever it goes through can't be changed the way anybody could");
  const fewest = applyChange(kept, { do: "way", member: null, kept: true })!;
  eq(["hub" in fewest, fewest.kept, applyChange(fewest, { do: "hub", member: "c" })], [false, true, null], "kept at the fewest transfers, by its owner");
  const open = applyChange(fewest, { do: "way", member: null, kept: false })!;
  eq(["kept" in open, applyChange(open, { do: "hub", member: "c" })?.hub], [false, "c"], "anybody's to change again: nothing left behind");
  eq([applyChange(kept, { do: "way", member: "b", kept: true }), applyChange(l, { do: "way", member: "zz", kept: true }), applyChange(l, { do: "way", member: null, kept: false })], [null, null, null], "the same again, or through someone who isn't there, changes nothing");
  eq([holds(kept, { do: "way", member: "b", kept: true }), holds(through, { do: "way", member: "b", kept: true }), holds(kept, { do: "way", member: null, kept: true })], [true, false, false], "a phone knows whether it is so already");
  const sentWay = (member: unknown, k: unknown) => parseSent({ id: "h", at: 1, change: { do: "way", member, kept: k } })?.change ?? null;
  eq([sentWay("b", true), sentWay(null, false), sentWay("b", undefined), sentWay("b", 1), sentWay(undefined, true)], [{ do: "way", member: "b", kept: true }, { do: "way", member: null, kept: false }, null, null, null], "over the network: which way, and whether it is kept");
  eq([isOwners({ do: "way", member: null, kept: true }), isOwners({ do: "hub", member: null })], [true, false], "only whoever started it makes that one");
  eq([asLedger(JSON.parse(JSON.stringify(kept)))?.kept, asLedger({ ...kept, kept: "yes" })?.kept], [true, undefined], "a phone reads it back");
  eq(applyChange(kept, { do: "remove", member: "b" }), { ...l, members: l.members.filter((m) => m.id !== "b"), kept: true }, "whoever it went through taken off: the fewest, and still kept");
}

// ---------- 以后不算 TA (Steve, 2026-12-30: 可以一键删除…问你是不是要apply 到所有的账单里面) ----------
{
  const l = applyChange(startLedger("L", "x", "CAD", [{ id: "a", name: "A" }, { id: "b", name: "B" }, { id: "c", name: "C" }]), { do: "pay", member: "b", pay: "b@example.com" })!;
  const spent = applyChange(l, { do: "expense", expense: { kind: "expense", id: "e", at: 1, payer: "a", amount: 900, note: "", split: { how: "equal", among: ["a", "b", "c"] }, rot: 0 } })!;
  const left = applyChange(spent, { do: "away", member: "b", away: true })!;
  eq([left.members[1], staying(left), staying(spent)], [{ id: "b", name: "B", pay: "b@example.com", away: true }, ["a", "c"], ["a", "b", "c"]], "B left out from here on: still on the ledger, with everything said of them, and not among those a new expense starts with");
  eq([balances(left), settlement(left)], [balances(spent), settlement(spent)], "what they are in so far stands, and so does what they have to pay");
  const later = applyChange(left, { do: "expense", expense: { kind: "expense", id: "f", at: 2, payer: "a", amount: 200, note: "", split: { how: "equal", among: ["a", "b"] }, rot: 0 } });
  eq(later?.entries.length, 2, "ticked all the same, they share it");
  const again = applyChange(left, { do: "away", member: "b", away: false })!;
  eq([again, applyChange(left, { do: "away", member: "b", away: true }), applyChange(spent, { do: "away", member: "b", away: false }), applyChange(spent, { do: "away", member: "zz", away: true })], [spent, null, null, null], "counted again: nothing left behind; the same again, or somebody who isn't there, changes nothing");
  eq(staying({ ...left, members: left.members.map((m) => ({ ...m, away: true as const })) }), ["a", "b", "c"], "everybody left out: a new expense starts with all of them");
  eq([holds(left, { do: "away", member: "b", away: true }), holds(spent, { do: "away", member: "b", away: true }), holds(spent, { do: "away", member: "zz", away: true }), holds(spent, { do: "away", member: "zz", away: false })], [true, false, true, false], "a phone knows whether it is so already; for somebody gone from the ledger it is");
  const asSent = (member: unknown, away: unknown) => parseSent({ id: "h", at: 1, change: { do: "away", member, away } })?.change ?? null;
  eq([asSent("b", true), asSent("b", false), asSent("b", undefined), asSent("b", 1), asSent(null, true)], [{ do: "away", member: "b", away: true }, { do: "away", member: "b", away: false }, null, null, null], "over the network: who, and whether");
  eq([asLedger(JSON.parse(JSON.stringify(left)))?.members[1], asLedger({ ...left, members: [{ id: "b", name: "B", away: "yes" }] })?.members[0]], [left.members[1], { id: "b", name: "B" }], "a phone reads it back");
  const renamed = applyChange(left, { do: "rename", member: "b", name: "Bea" })!;
  eq(renamed.members[1].away, true, "renamed: still left out");
}

// taken off, and put back where they were: everything is as it was, the odd cents too
{
  const l = startLedger("L", "x", "CAD", [{ id: "a", name: "A" }, { id: "b", name: "B" }, { id: "c", name: "C" }]);
  const off = applyChange(l, { do: "remove", member: "b", name: "B" })!;
  const put = (before?: string) => applyChange(off, { do: "member", member: { id: "b", name: "B" }, ...(before ? { before } : {}) })!.members.map((m) => m.id);
  eq([put("c"), put("a"), put(), put("zz")], [["a", "b", "c"], ["b", "a", "c"], ["a", "c", "b"], ["a", "c", "b"]], "right before somebody, or at the end; before somebody who isn't there, at the end too");
  const parsed = (before: unknown) => parseSent({ id: "h", at: 1, change: { do: "member", member: { id: "b", name: "B", away: true }, before } })?.change;
  eq([parsed("c"), parsed(undefined), parsed(7)], [{ do: "member", member: { id: "b", name: "B" }, before: "c" }, { do: "member", member: { id: "b", name: "B" } }, { do: "member", member: { id: "b", name: "B" } }], "over the network: whom before, when it is somebody's id; and nothing else said of them comes along");
}

// ---------- 小世界 (2026-12-21) ----------
{
  const l = startLedger("L", "惠斯勒周末", "CAD", [{ id: "a", name: "A" }]);
  eq([worldOf(l), "world" in l], ["snow", false], "started alone, its name asks for the snowy mountain and nothing is written down");
  const sea = applyChange(l, { do: "world", world: "sea" })!;
  eq([worldOf(sea), holds(sea, { do: "world", world: "sea" }), applyChange(sea, { do: "world", world: "sea" })], ["sea", true, null], "another picked: set once, and setting it again changes nothing");
  eq(worldOf(applyChange(sea, { do: "title", name: "火锅" })!), "sea", "the ledger renamed: what was picked stays");
  const back = applyChange(sea, { do: "world", world: null })!;
  eq(["world" in back, worldOf(back), holds(back, { do: "world", world: null })], [false, "snow", true], "back to what the name asks for: nothing left behind");
  const over = (world: unknown) => parseSent({ id: "h", at: 1, change: { do: "world", world } })?.change ?? null;
  eq([over("city"), over(null), over(7), over(undefined), over(""), over("Mars"), over("<b>"), over("a".repeat(17))], [{ do: "world", world: "city" }, { do: "world", world: null }, null, null, null, null, null, null], "over the network: a world, or none; anything else is no change");
  const mars = over("mars")!;
  eq([mars, worldOf(applyChange(l, mars)!), holds(applyChange(l, mars)!, mars)], [{ do: "world", world: "mars" }, "snow", true], "one added since this side was built: kept, and the one its name asks for is shown");
  const served = serve(l, [sent({ do: "world", world: "party" })]).ledger;
  eq([served.world, asLedger(JSON.parse(JSON.stringify(served)))?.world, asLedger({ ...served, world: "mars" })?.world], ["party", "party", undefined], "the server keeps it, a phone reads it back, one with no picture here is left out");
  eq(applyChange(l, { do: "member", member: { id: "b", name: "B" } })?.members.length, 2, "started alone, then someone comes in");
}

if (failed) {
  console.log(`\n${failed} failure(s)`);
  process.exit(1);
}
console.log("\nall passed");
