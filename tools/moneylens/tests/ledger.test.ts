// A statement's way into the store: the preview, then what the person confirmed (IMP-6). Every value is invented.
import assert from "node:assert/strict";
import { test } from "node:test";
import { BOOK, accounts, bookOf, groupOf, imports, txns } from "../src/app/ledger";
import { preview, save } from "../src/app/incoming";
import { overviewOf } from "../src/app/overview";
import { whose } from "../src/app/whose";
import { choose, makeRule, offerRule, removeImport, removeTwice, setUnpaired, shownOf, splitLine } from "../src/app/transactions";
import type { AccountKind, ParsedLine, ParsedStatement } from "../src/core/model";
import { readStatementFile } from "../src/core/read";
import { missingOf, readShots, statementOf as billOf, type Piece } from "../src/core/shots";
import { MemoryCache, MemoryRemote } from "../src/vault/memory";
import { Store } from "../src/vault/sync";
import { bankV1, bytesOf, cardV2 } from "./samples";
import { idOf, testVault } from "./vaulthelp";

const statementOf = (text: string): ParsedStatement => {
  const read = readStatementFile(bytesOf(text));
  assert.ok(read.ok);
  return read.statements[0]!;
};

async function fresh() {
  const vault = await testVault();
  const remote = new MemoryRemote(vault.id);
  return { vault, remote, store: await Store.open(vault, new MemoryCache()) };
}

const when = new Date("2026-11-25T18:00:00Z");

test("a first statement: previewed, confirmed, saved whole, and the same on another device", async () => {
  const { vault, remote, store } = await fresh();
  const statement = statementOf(bankV1());
  assert.ok(statement.lines.length >= 3);
  const shown = preview(store, statement);
  assert.equal(shown.account, null, "the vault has no account yet: the person makes one");
  assert.deepEqual(shown.candidates, []);
  // this file states the balance it ends on and not the one it starts from: there is nothing to check a first import against
  assert.deepEqual([statement.opening, typeof statement.closing], [undefined, "number"]);
  assert.deepEqual(shown.reconciliation, { status: "unchecked", why: "no-opening", sum: statement.lines.reduce((sum, l) => sum + l.amount, 0) });
  assert.deepEqual(shown.counts, { fresh: statement.lines.length, exact: 0, likely: 0 });
  assert.equal(store.status().records, 0, "a preview changes nothing");
  const saved = save(store, shown, { account: { name: "Everyday", kind: "chequing" } }, when);
  assert.ok(saved.ok);
  assert.deepEqual([saved.added, saved.skipped], [statement.lines.length, 0]);
  const [account] = accounts(store);
  assert.deepEqual(account, { id: saved.account, kind: "chequing", currency: "CAD", name: "Everyday", ...(statement.institution ? { institution: statement.institution } : {}), last4: statement.account.last4 });
  const kept = txns(store, saved.account);
  assert.equal(kept.length, statement.lines.length);
  assert.equal(kept.reduce((sum, t) => sum + t.amount, 0), statement.lines.reduce((sum, l) => sum + l.amount, 0));
  for (const t of kept) {
    assert.equal(t.importId, saved.importId);
    assert.equal(t.parser, "ofx");
    assert.equal("balance" in t, false, "a running balance is the statement's, not the transaction's");
  }
  assert.deepEqual(imports(store), [
    { id: saved.importId, account: saved.account, parser: "ofx", at: "2026-11-25T18:00:00.000Z", lines: statement.lines.length, duplicates: 0, reconciliation: "unchecked", ...(statement.from ? { from: statement.from } : {}), ...(statement.to ? { to: statement.to } : {}), closing: statement.closing },
  ]);
  // one batch: the book and the account's transactions together
  const sent = await store.sync(remote);
  assert.ok(sent.ok);
  assert.equal(sent.sent, 2);
  const other = await Store.open(vault, new MemoryCache());
  assert.ok((await other.sync(remote)).ok);
  assert.equal(txns(other, saved.account).length, statement.lines.length);
  assert.deepEqual(accounts(other), [account]);
});

test("the same statement again: every line is already held, and nothing is saved", async () => {
  const { store } = await fresh();
  const statement = statementOf(bankV1());
  const first = save(store, preview(store, statement), { account: { name: "Everyday", kind: "chequing" } }, when);
  assert.ok(first.ok);
  const again = preview(store, statement);
  assert.equal(again.account?.id, first.account, "found by the last four digits the file names");
  assert.deepEqual(again.counts, { fresh: 0, exact: statement.lines.length, likely: 0 });
  assert.ok(again.rows.every((row) => row.status === "exact" && row.held));
  const before = store.changes;
  assert.deepEqual(save(store, again, { account: first.account }, when), { ok: false, why: "nothing-new" });
  assert.equal(store.changes, before);
  assert.equal(imports(store).length, 1);
});

test("a statement that overlaps the last one: only the new lines are added, and the import says how many it left", async () => {
  const { store } = await fresh();
  const statement = statementOf(bankV1());
  const first = save(store, preview(store, statement), { account: { name: "Everyday", kind: "chequing" } }, when);
  assert.ok(first.ok);
  const more: ParsedStatement = {
    ...statement,
    lines: [...statement.lines, { posted: "2026-12-01", amount: -1250, description: "INVENTED BAKERY #4" }, { posted: "2026-12-02", amount: 50000, description: "INVENTED PAYROLL" }],
    closing: statement.closing! - 1250 + 50000,
  };
  const shown = preview(store, more);
  assert.deepEqual(shown.counts, { fresh: 2, exact: statement.lines.length, likely: 0 });
  // the file still states no opening balance, but it carries on from the last import, whose closing balance is known
  assert.deepEqual(shown.reconciliation, { status: "reconciled", opening: statement.closing, closing: more.closing, sum: -1250 + 50000 });
  // a line missing between the two statements shows: the balances no longer meet
  const gap = preview(store, { ...more, closing: more.closing! - 2000 });
  assert.deepEqual([gap.reconciliation.status, gap.reconciliation.status === "mismatch" && gap.reconciliation.difference], ["mismatch", -2000]);
  // and a file that does not carry on from it (a new line dated before the last import ended) is not checked this way
  const early = preview(store, { ...more, lines: [...more.lines, { posted: "2020-01-01", amount: -1, description: "INVENTED OLD LINE" }] });
  assert.equal(early.reconciliation.status, "unchecked");
  const saved = save(store, shown, { account: first.account }, when);
  assert.ok(saved.ok);
  assert.deepEqual([saved.added, saved.skipped], [2, statement.lines.length]);
  assert.equal(txns(store, first.account).length, statement.lines.length + 2);
  assert.deepEqual(imports(store).map((i) => [i.lines, i.duplicates]).sort(), [[2, statement.lines.length], [statement.lines.length, 0]].sort());
  // a preview made for one account cannot be saved into another, or into a new one
  const card = save(store, preview(store, statementOf(cardV2())), { account: { name: "Card", kind: "credit" } }, when);
  assert.ok(card.ok);
  assert.deepEqual(save(store, shown, { account: card.account }, when), { ok: false, why: "another-account" });
  assert.deepEqual(save(store, shown, { account: { name: "New", kind: "chequing" } }, when), { ok: false, why: "another-account" });
  assert.equal(accounts(store).length, 2);
  assert.equal(txns(store, card.account).every((t) => t.account === card.account), true);
  assert.equal(txns(store).length, statement.lines.length + 2 + statementOf(cardV2()).lines.length);
});

test("a file with something too large in it is saved not at all", async () => {
  const { store } = await fresh();
  const statement = statementOf(bankV1());
  const huge: ParsedStatement = { ...statement, lines: [...statement.lines, { posted: "2026-12-01", amount: -1, description: "X".repeat(5000) }] };
  const shown = preview(store, huge);
  assert.deepEqual(save(store, shown, { account: { name: "Everyday", kind: "chequing" } }, when), { ok: false, why: "too-big" });
  assert.equal(store.status().records, 0);
  assert.equal(store.status().pending, 0);
});

test("the preview says what each new line would be filed under, and why", async () => {
  const { store } = await fresh();
  const statement = statementOf(bankV1());
  const plain = preview(store, statement);
  const target = statement.lines.find((line) => line.amount < 0)!;
  const word = target.description.split(" ")[0]!;
  assert.deepEqual(store.add("rule", BOOK, { id: idOf(1), category: "groceries", text: word }), { ok: true });
  // something in the book that is not a rule at all is passed over
  assert.deepEqual(store.add("rule", BOOK, { id: idOf(2), nonsense: true }), { ok: true });
  assert.equal(bookOf(store).rules.length, 1);
  const ruled = preview(store, statement);
  const row = ruled.rows[statement.lines.indexOf(target)]!;
  assert.deepEqual([row.classified.category, row.classified.source, row.classified.by], ["groceries", "rule", idOf(1)]);
  assert.notDeepEqual(plain.rows[statement.lines.indexOf(target)]!.classified, row.classified);
});

test("records that are not what their kind says are left out, not trusted", async () => {
  const { store } = await fresh();
  store.add("account", BOOK, { id: idOf(1), kind: "chequing", currency: "CAD", name: "Real" });
  store.add("account", BOOK, { id: idOf(2), kind: "brokerage", currency: "CAD", name: "Not a kind this version knows" });
  store.add("account", BOOK, { id: idOf(3), name: 7 });
  store.add("txn", groupOf(idOf(1)), { id: idOf(10), account: idOf(1), posted: "2026-10-03", amount: -500, description: "INVENTED" });
  store.add("txn", groupOf(idOf(1)), { id: idOf(11), account: idOf(1), posted: "03/10/2026", amount: -500, description: "INVENTED" });
  store.add("txn", groupOf(idOf(1)), { id: idOf(12), account: idOf(1), posted: "2026-10-03", amount: 1.5, description: "INVENTED" });
  store.add("import", BOOK, { id: idOf(20), account: "nope", parser: "ofx", at: "x", lines: 1 });
  assert.deepEqual(accounts(store).map((a) => a.id), [idOf(1)]);
  assert.deepEqual(txns(store).map((t) => t.id), [idOf(10)]);
  assert.deepEqual(imports(store), []);
  // a statement in another currency than the account picked is not saved into it
  const statement = { ...statementOf(bankV1()), account: { currency: "USD" } };
  const shown = preview(store, statement, idOf(1));
  assert.deepEqual(save(store, shown, { account: idOf(1) }, when), { ok: false, why: "wrong-account" });
});

// C40: invented statements for moves between accounts.
const move = (amount: number, posted = "2026-08-10", description = "Invented transfer") => ({ amount, posted, description });
function importMoves(store: Store, kind: AccountKind, ...lines: ParsedLine[]) {
  const shown = preview(store, { parser: "invented", account: { kind, currency: "CAD" }, lines, unread: 0, warnings: [] });
  const saved = save(store, shown, { account: { name: "Invented " + kind, kind } });
  assert.ok(saved.ok);
  return txns(store, saved.account)[0]!;
}

for (const incomingFirst of [true, false]) test("sure moves appear only after both imports, incoming first: " + incomingFirst, async () => {
  const { store } = await fresh();
  const incoming = () => importMoves(store, "savings", move(7321));
  const outgoing = () => importMoves(store, "chequing", move(-7321));
  const first = incomingFirst ? incoming() : outgoing();
  assert.equal(first.pair, undefined);
  const second = incomingFirst ? outgoing() : incoming();
  assert.equal(second.pair, first.id);
  assert.equal(store.get(first.id)?.pair, second.id);
  const { income, spending, movedIn, movedOut } = overviewOf(store, { today: "2026-08-31" }).currencies[0]!.totals;
  assert.deepEqual([income, spending, movedIn, movedOut], [0, 0, 7321, 7321]);
  assert.equal(shownOf(store, first.id)?.classified.category, "transfer");
  assert.ok(removeImport(store, first.importId!).ok);
  assert.equal(store.get(second.id)?.pair, undefined);
});

test("closest day wins once, a later statement cannot steal a pair and one clue is insufficient", async () => {
  const { store } = await fresh();
  importMoves(store, "savings", move(100, "2026-08-06"), move(100, "2026-08-11"), move(200, "2026-08-10", "Invented shop"));
  importMoves(store, "chequing", move(-100), move(-200));
  importMoves(store, "savings", move(100));
  assert.deepEqual(txns(store).filter((t) => t.pair).map((t) => t.posted).sort(), ["2026-08-10", "2026-08-11"]);
});

test("card on either side, manual choice, separation, undo and future imports", async () => {
  const { store } = await fresh();
  const a = importMoves(store, "credit", move(100));
  const b = importMoves(store, "chequing", move(-100));
  for (const line of [a, b]) assert.equal(shownOf(store, line.id)?.classified.category, "card-payment");
  assert.ok(choose(store, b.id, "groceries").ok);
  assert.equal(shownOf(store, b.id)?.classified.category, "groceries");
  assert.ok(setUnpaired(store, a.id, b.id, true).ok);
  assert.ok(setUnpaired(store, a.id, b.id, false).ok);
  assert.equal(store.get(a.id)?.pair, b.id);
  assert.equal(store.get(b.id)?.pair, a.id);
  assert.equal(store.get(b.id)?.unpaired, undefined);
  assert.ok(setUnpaired(store, b.id, a.id, true).ok);
  assert.deepEqual([store.get(a.id)?.notWith, store.get(b.id)?.notWith], [[b.id], [a.id]]);
  // a later import: those two are never paired again, but the card's line may pair with a true other half (C46);
  // the chequing line the person filed as groceries is theirs, and stays as they filed it (CLS-1)
  importMoves(store, "savings", move(100), move(-100));
  const later = txns(store).filter((t) => t.id !== a.id && t.id !== b.id && t.amount === -100);
  assert.equal(later.length, 1);
  assert.equal(store.get(a.id)?.pair, later[0]!.id);
  assert.equal(store.get(b.id)?.pair, undefined);
  for (const line of [a, b]) assert.equal(store.get(line.id)?.unpaired, undefined);
});

test("removing an imported copy frees its partner", async () => {
  const { store } = await fresh();
  const a = importMoves(store, "savings", move(100));
  const b = importMoves(store, "chequing", move(-100));
  // An earlier import from another device arrives after pairing.
  const earlier = idOf(901);
  assert.ok(store.add("import", BOOK, { ...store.get(b.importId!)!, id: earlier, at: "2026-01-01T00:00:00Z" }).ok);
  assert.ok(store.add("txn", groupOf(b.account), { ...move(-100), id: idOf(902), account: b.account, importId: earlier }).ok);
  assert.equal(store.get(a.id)?.pair, b.id);
  assert.ok(removeTwice(store, [b.id]).ok);
  assert.equal(store.get(a.id)?.pair, undefined);
});

// The review of C40 (Claude, 2026-12-12): a guess never overrides what the person said (CLS-1). A line already
// paired stays a move in the totals whatever it is filed as (tests/overview.test.ts): the ledger says so (whyUserPair).
test("a line the person has spoken for is not paired by a guess", async () => {
  const totalsOf = (store: Store) => overviewOf(store, { today: "2026-08-31" }).currencies[0]!.totals;
  {
    // their own choice
    const { store } = await fresh();
    const rent = importMoves(store, "chequing", move(-100));
    assert.ok(choose(store, rent.id, "housing").ok);
    importMoves(store, "savings", move(100));
    assert.ok(txns(store).every((t) => t.pair === undefined));
    assert.deepEqual([totalsOf(store).spending, totalsOf(store).movedOut], [100, 0]);
  }
  {
    // cut into parts of their own
    const { store } = await fresh();
    const cut = importMoves(store, "chequing", move(-100));
    assert.ok(splitLine(store, cut.id, [{ category: "groceries", amount: -60 }, { category: "shopping", amount: -40 }]).ok);
    importMoves(store, "savings", move(100));
    assert.ok(txns(store).every((t) => t.pair === undefined));
    assert.deepEqual(totalsOf(store).byCategory, { groceries: 60, shopping: 40 });
  }
  {
    // their own rule
    const { store } = await fresh();
    importMoves(store, "chequing", move(-100, "2026-08-10", "Invented transfer Hollyhock"));
    assert.ok(makeRule(store, offerRule(store, "HOLLYHOCK", "housing")!.rule).ok);
    importMoves(store, "savings", move(100));
    assert.ok(txns(store).every((t) => t.pair === undefined));
  }
  {
    // said to be a move by hand: the other side is still found
    const { store } = await fresh();
    const out = importMoves(store, "chequing", move(-100));
    assert.ok(choose(store, out.id, "transfer").ok);
    const into = importMoves(store, "savings", move(100));
    assert.equal(store.get(out.id)?.pair, into.id);
    assert.deepEqual([totalsOf(store).income, totalsOf(store).spending, totalsOf(store).movedIn, totalsOf(store).movedOut], [0, 0, 100, 100]);
  }
});

/** An invented picture of a payment app's list, as what is written on it: a name, a time and an amount for each row. */
const picture = (rows: readonly (readonly [string, string, string])[], sums = ""): Piece[] => {
  const at = (text: string, x: number, y: number, x1: number, tall = 0.05): Piece => ({ x, y, x1, y1: y + tall, text, sure: 1 });
  return [at("全部账单", 0.04, 0.2, 0.2), ...(sums ? [at("2026年12月", 0.04, 0.3, 0.3), at(sums, 0.04, 0.37, 0.6, 0.035)] : []), ...rows.flatMap(([name, time, amount], i) => [at(name, 0.17, 0.5 + i * 0.2, 0.5), at(amount, 0.8, 0.5 + i * 0.2, 0.96), at(time, 0.17, 0.57 + i * 0.2, 0.36, 0.035)])];
};
const billFrom = (rows: readonly (readonly [string, string, string])[], sums?: string): ParsedStatement => {
  const read = readShots([{ pieces: picture(rows, sums), height: 2.17, day: "2026-12-24" }]);
  assert.ok(read.ok);
  return billOf(read.bills[0]!).statement;
};

test("a payment app's bill read off pictures: into an account of its own, the next picture adds only what is new, and a line left out is not saved", async () => {
  const { store } = await fresh();
  // (the person's own account in yuan at a bank is not the app's)
  store.add("account", BOOK, { id: idOf(901), name: "Invented yuan account", kind: "chequing", currency: "CNY" });
  const first = billFrom([["地铁出行", "12月22日 08:12", "-2.40"], ["云朵咖啡", "12月21日 16:48", "-25.50"], ["认错的一行", "12月20日 10:00", "-8.00"]], "支出¥27.90 收入¥0.00");
  const to = whose(store, first);
  assert.ok(to.to === "new" && to.account.wallet === "wechat" && to.account.name === "WeChat Pay" && to.because === "file", JSON.stringify(to));
  const shown = preview(store, first, "");
  assert.deepEqual([shown.counts, shown.rows.map((row) => row.classified.category)], [{ fresh: 3, exact: 0, likely: 0 }, [null, "dining", "transport"]]);
  const saved = save(store, shown, { account: { name: "微信支付", kind: "chequing" }, without: [0] }, when);
  assert.ok(saved.ok && saved.added === 2 && saved.skipped === 1);
  if (!saved.ok) return;
  assert.deepEqual(accounts(store).find((a) => a.id === saved.account), { id: saved.account, name: "微信支付", kind: "chequing", currency: "CNY", wallet: "wechat" });
  // (what was left out is in the month's sum no more, and the sum says so)
  assert.equal(missingOf(first.months![0]!, txns(store, saved.account)), null);

  // later in the day: the same list a little further on, with a second ride at the same price
  const next = billFrom([["地铁出行", "12月22日 18:40", "-2.40"], ["地铁出行", "12月22日 08:12", "-2.40"], ["云朵咖啡", "12月21日 16:48", "-25.50"]], "支出¥60.30 收入¥0.00");
  const same = whose(store, next);
  assert.deepEqual([same.to, same.account], ["existing", accounts(store).find((a) => a.id === saved.account)]);
  const again = preview(store, next, saved.account);
  assert.deepEqual([again.counts, again.rows.map((row) => row.status)], [{ fresh: 1, exact: 2, likely: 0 }, ["exact", "exact", "fresh"]]);
  assert.ok(save(store, again, { account: saved.account }, when).ok);
  assert.equal(txns(store, saved.account).length, 3);
  assert.equal(missingOf(next.months![0]!, txns(store, saved.account)), 3000);
  assert.deepEqual(imports(store).map((r) => r.parser), ["wechat-shot", "wechat-shot"]);
});
