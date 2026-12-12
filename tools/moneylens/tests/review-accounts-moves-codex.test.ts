// C43. All accounts, banks, statements and lines are invented (SEC-12).
import assert from "node:assert/strict";
import { test } from "node:test";
import { BOOK, groupOf, imports, preview, save, txns, unsureMoves } from "../src/app/ledger";
import { answerMove, choose, joinAccounts, renameAccount } from "../src/app/transactions";
import { whose } from "../src/app/whose";
import type { CsvLayout, ParsedStatement } from "../src/core/model";
import { MemoryCache, MemoryRemote } from "../src/vault/memory";
import { Store } from "../src/vault/sync";
import { idOf, testVault } from "./vaulthelp";

function file(last4: string, amount: number, description: string, institution = ""): ParsedStatement {
  return { parser: "csv", institution, account: { kind: "savings", currency: "CAD", last4 },
    lines: [{ posted: "2026-10-01", amount, description }], unread: 0, warnings: [] };
}
function add(s: Store, f: ParsedStatement) {
  const r = save(s, preview(s, f, ""), { account: { name: "Lake " + f.account.last4, kind: "savings" } });
  assert.ok(r.ok);
  return txns(s, r.account)[0]!;
}
async function setup() {
  const vault = await testVault();
  const s = await Store.open(vault, new MemoryCache());
  const a = add(s, file("1111", -500, "TRANSFER TO LAKE"));
  const b = add(s, file("2222", 500, "DEPOSIT"));
  return { vault, s, a, b };
}
async function devices() {
  const base = await setup();
  const remote = new MemoryRemote(base.vault.id);
  const other = await Store.open(base.vault, new MemoryCache());
  async function sync() {
    for (const device of [base.s, other, base.s]) assert.ok((await device.sync(remote)).ok);
  }
  await sync();
  return { ...base, other, sync };
}

test("rename, move references and retain line details, global records, layout and inherited numbers", async () => {
  const { s, a, b } = await setup();
  assert.equal(renameAccount(s, a.account, " lake 2222 ").ok, false);
  assert.ok(renameAccount(s, a.account, "Pine").ok);
  const layout: CsvLayout = { delimiter: ",", width: 3, header: true, names: ["Day", "Amount", "Memo"],
    date: 0, dateStyle: "YMD", description: [2], decimal: ".", amount: { kind: "signed", columns: [{ column: 1 }], out: "minus" } };
  assert.ok(s.change(b.account, { also: ["3333"], layout }).ok);
  assert.ok(s.change(b.id, { note: "tea", splits: [{ amount: 300, category: null }, { amount: 200, category: null }] }).ok);
  const before = s.get(b.id);
  assert.ok(s.add("goal", BOOK, { id: idOf(1), account: b.account, name: "Trip", target: 900 }).ok);
  assert.ok(s.add("rule", BOOK, { id: idOf(2), account: b.account, text: "LAKE", category: "dining" }).ok);
  assert.ok(s.add("alias", BOOK, { id: idOf(3), phrase: "LAKE", name: "Lake Cafe" }).ok);
  assert.ok(s.add("budget", BOOK, { id: idOf(4), currency: "CAD", category: "dining", amount: 900 }).ok);
  const global = () => [s.get(idOf(3)), s.get(idOf(4))];
  const held = global();
  assert.ok(joinAccounts(s, a.account, b.account).ok);
  assert.deepEqual(s.get(b.id), { ...before, account: a.account });
  assert.deepEqual(imports(s).map(i => i.account), [a.account, a.account]);
  for (const n of [1, 2]) assert.equal(s.get(idOf(n))?.account, a.account);
  assert.deepEqual(global(), held);
  assert.deepEqual(s.get(a.account)?.layout, layout);
  assert.deepEqual(s.get(a.account)?.also, ["2222", "3333"]);
  const f = file("3333", 50, "NEW");
  assert.equal(whose(s, f).to, "existing");
  assert.ok(s.change(a.account, { closed: true }).ok);
  assert.equal(whose(s, f).to, "new");
});

test("a refused final removal rolls back earlier writes", async () => {
  const { s, a, b } = await setup();
  const snapshot = () => ["account", "txn", "import"].map(k => s.list(k));
  const before = snapshot();
  s.remove = () => ({ ok: false, why: "full" });
  assert.equal(joinAccounts(s, a.account, b.account).ok, false);
  assert.deepEqual(snapshot(), before);
});

test("one offer per line, stale answers, currency, account, split and filing guards", async () => {
  const { s, a, b } = await setup();
  const c = add(s, file("3333", 500, "CASH"));
  assert.equal(unsureMoves(s).length, 1);
  assert.ok(s.change(c.account, { currency: "USD" }).ok);
  assert.ok(s.change(b.id, { account: a.account }).ok);
  assert.deepEqual(unsureMoves(s), []);
  assert.ok(s.change(b.id, { account: b.account, splits: [{ amount: 500, category: null }] }).ok);
  assert.deepEqual(unsureMoves(s), []);
  assert.ok(s.change(b.id, { splits: undefined }).ok);
  assert.ok(choose(s, b.id, "other-income").ok);
  assert.equal(answerMove(s, a.id, b.id, true).ok, false);
  assert.ok(choose(s, b.id, null).ok);
  assert.ok(s.add("rule", BOOK, { id: idOf(1), account: b.account, text: "DEPOSIT", category: "other-income" }).ok);
  assert.deepEqual(unsureMoves(s), []);
  assert.ok(s.remove(idOf(1)).ok);
  assert.ok(s.add("alias", BOOK, { id: idOf(2), phrase: "DEPOSIT", name: "Lake", category: "other-income" }).ok);
  assert.deepEqual(unsureMoves(s), []);
});

test("a concurrent import retains a live owner", { todo: "finding 1" }, async () => {
  const { s, a, b, other, sync } = await devices();
  assert.ok(joinAccounts(s, a.account, b.account).ok);
  const r = save(other, preview(other, file("2222", 21, "TEA"), b.account), { account: b.account });
  assert.ok(r.ok);
  await sync();
  assert.equal(s.get(r.importId)?.account, a.account);
});

test("opposite merges leave a survivor", { todo: "finding 1" }, async () => {
  const { s, a, b, other, sync } = await devices();
  assert.ok(joinAccounts(s, a.account, b.account).ok);
  assert.ok(joinAccounts(other, b.account, a.account).ok);
  await sync();
  assert.ok(txns(s).every(t => s.get(t.account)));
});

test("concurrent merges retain both inherited numbers", { todo: "finding 1" }, async () => {
  const { s, a, b, other, sync } = await devices();
  const c = add(s, file("3333", 19, "TEA"));
  await sync();
  assert.ok(joinAccounts(s, a.account, b.account).ok);
  assert.ok(joinAccounts(other, a.account, c.account).ok);
  await sync();
  assert.deepEqual(s.get(a.account)?.also, ["2222", "3333"]);
});

test("concurrent confirmations keep reciprocal pairs", { todo: "finding 2" }, async () => {
  const { s, a, b, other, sync } = await devices();
  const c = add(other, file("3333", 500, "CASH"));
  assert.ok(other.change(b.account, { closed: true }).ok);
  assert.ok(answerMove(s, a.id, b.id, true).ok);
  assert.ok(answerMove(other, a.id, c.id, true).ok);
  await sync();
  for (const t of txns(s)) if (t.pair) assert.equal(s.get(t.pair)?.pair, t.id);
});

test("joining paired accounts cannot leave an internal pair", { todo: "finding 3" }, async () => {
  const { s, a, b } = await setup();
  assert.ok(answerMove(s, a.id, b.id, true).ok);
  if (joinAccounts(s, a.account, b.account).ok) assert.ok(txns(s).every(t => !t.pair));
});

test("an inherited number does not acquire the survivor's bank", { todo: "finding 4" }, async () => {
  const { s, a, b } = await setup();
  assert.ok(s.change(a.account, { institution: "Pine" }).ok);
  assert.ok(s.change(b.account, { institution: "Lake" }).ok);
  assert.ok(joinAccounts(s, a.account, b.account).ok);
  assert.equal(whose(s, file("2222", 90, "CAFE", "Pine")).to, "new");
});

test("closing after a number suggestion invalidates its preview", { todo: "finding 5" }, async () => {
  const { s, a, b } = await setup();
  assert.ok(joinAccounts(s, a.account, b.account).ok);
  const f = file("2222", 90, "CAFE");
  const found = whose(s, f);
  assert.ok(found.to === "existing");
  const shown = preview(s, f, found.account.id);
  assert.ok(s.change(a.account, { closed: true }).ok);
  assert.equal(save(s, shown, { account: a.account }).ok, false);
});

test("a filed investment is not offered", { todo: "finding 6" }, async () => {
  const { s, a } = await setup();
  assert.ok(choose(s, a.id, "investing").ok);
  assert.equal(unsureMoves(s).length, 0);
});

test("rejecting one candidate leaves a later true match eligible", { todo: "finding 7" }, async () => {
  const { s, a, b } = await setup();
  assert.ok(answerMove(s, a.id, b.id, false).ok);
  assert.deepEqual(unsureMoves(s), []);
  const c = add(s, file("3333", 500, "TRANSFER FROM LAKE"));
  assert.equal(s.get(a.id)?.pair, c.id);
});

test("a second CSV layout stays recognisable", { todo: "finding 8" }, async () => {
  const { s, a, b } = await setup();
  const layout: CsvLayout = { delimiter: ",", width: 3, header: true, names: ["Day", "Amount", "Memo"],
    date: 0, dateStyle: "YMD", description: [2], decimal: ".", amount: { kind: "signed", columns: [{ column: 1 }], out: "minus" } };
  assert.ok(s.change(a.account, { layout: { ...layout, names: ["Date", "Value", "Memo"] } }).ok);
  assert.ok(s.change(b.account, { layout }).ok);
  assert.ok(joinAccounts(s, a.account, b.account).ok);
  const f = file("2222", 90, "CAFE");
  delete f.account.last4;
  assert.equal(whose(s, f, layout).to, "existing");
});

// Count date accesses separately so the regression check does not depend on CPU speed.
test("20,000 lines: repeated amounts should not scan every distant date", { todo: "finding 9" }, async t => {
  for (const repeated of [false, true]) {
    const s = await Store.open(await testVault(), new MemoryCache());
    for (const n of [1, 2]) {
      const account = idOf(n);
      assert.ok(s.add("account", BOOK, { id: account, name: "Lake " + n, currency: "CAD", kind: "savings" }).ok);
      for (let i = 0; i < 10000; i++) {
        const posted = new Date(Date.UTC(2020, 0, 1 + i % 2000)).toISOString().slice(0, 10);
        const amount = (n === 1 ? -1 : 1) * (repeated && i < 1000 ? 500 : 1000 + i);
        assert.ok(s.add("txn", groupOf(account), { id: idOf(n * 10000 + i), account, posted, amount,
          description: n === 1 && i < 1000 ? "TRANSFER TO LAKE" : "LAKE" }).ok);
      }
    }
    const times = [];
    for (let run = 0; run < 4; run++) {
      const start = performance.now();
      const pairs = unsureMoves(s);
      const elapsed = performance.now() - start;
      assert.equal(pairs.length, 1000);
      if (run) times.push(Math.round(elapsed));
    }
    t.diagnostic((repeated ? "Repeated" : "Distinct") + " ms: " + times.join(", "));
    if (!repeated) continue;
    const list = s.list.bind(s);
    let reads = 0;
    s.list = kind => list(kind).map(v => kind !== "txn" ? v : new Proxy(v, {
      get(target, field) {
        if (field === "posted") reads++;
        return Reflect.get(target, field);
      },
    }));
    unsureMoves(s);
    assert.ok(reads < 1_000_000, reads + " date reads for 1,000 outflows");
  }
});
