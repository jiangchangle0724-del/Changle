import assert from "node:assert/strict";
import test from "node:test";
import { build } from "esbuild";
import { readFileSync } from "node:fs";
import { fillDemo } from "../src/app/demo";
import { transactionsCsv } from "../src/app/export";
import { readFile } from "../src/app/importing";
import { questionsOf } from "../src/app/answers";
import { accounts, bookOf, imports, txns } from "../src/app/ledger";
import { overviewOf } from "../src/app/overview";
import { listed, removeTwice, twice } from "../src/app/transactions";
import { classify } from "../src/core/classify";
import { parseCsv } from "../src/core/csv";
import { addDays, addMonths } from "../src/core/dates";
import { reconcile } from "../src/core/reconcile";
import { MemoryCache, MemoryRemote } from "../src/vault/memory";
import { Store } from "../src/vault/sync";
import { HttpRemote } from "../src/web/remote";
import { isDemo, openRoom, roomRemote, sampleStatement, setDemoRoom } from "../web/app/ui/room";
import { testVault } from "./vaulthelp";

async function filled(today = "2026-11-28") {
  const vault = await testVault();
  const store = await Store.open(vault, new MemoryCache());
  fillDemo(store, today);
  return { vault, store };
}
const picture = (store: Store) => ["account", "txn", "import", "rule", "alias"].map((kind) => store.list(kind).sort((a, b) => a.id.localeCompare(b.id)));

test("the invented vault is deterministic and follows the supplied day, including month/year and leap-day edges", async () => {
  const a = (await filled()).store, b = (await filled()).store;
  assert.deepEqual(picture(a), picture(b));
  assert.notDeepEqual(picture(a), picture((await filled("2026-12-01")).store));
  for (const today of ["2026-11-28", "2027-01-01", "2028-02-29", "2028-03-31"]) {
    const { store } = await filled(today);
    const held = accounts(store), lines = txns(store), history = imports(store);
    assert.deepEqual(held.map((a) => a.kind), ["chequing", "credit", "savings"]);
    assert.ok(held.every((a) => a.currency === "CAD"));
    assert.ok(lines.every((l) => l.posted <= today));
    assert.ok(history.every((i) => i.at.slice(0, 10) <= today && i.to! <= today));
    const first = `${today.slice(0, 7)}-01`;
    for (const a of held) {
      assert.equal(lines.filter((l) => l.account === a.id && l.importId === undefined).length, 1);
      for (let n = -3; n <= 0; n++) assert.ok(history.some((i) => i.account === a.id && i.from === addMonths(first, n)));
    }
    // Every statement's line count, date range and stated balances are checked against the actual saved lines.
    for (const i of history) {
      const own = lines.filter((l) => l.importId === i.id);
      assert.equal(own.length, i.lines);
      assert.ok(own.length > 0);
      assert.equal(i.duplicates, 0);
      assert.equal(i.reconciliation, "reconciled");
      assert.ok(own.every((l) => l.account === i.account && l.posted >= i.from! && l.posted <= i.to!));
      assert.equal(reconcile(own, i.opening, i.closing).status, "reconciled");
    }
    // The three completed months really have two pay days; the current one never invents future pay.
    for (let n = -3; n <= 0; n++) {
      const month = addMonths(first, n).slice(0, 7);
      assert.equal(lines.filter((l) => l.category === "pay" && l.posted.startsWith(month)).length, n < 0 || today.slice(8) >= "15" ? 2 : 1);
    }
  }
  assert.notDeepEqual(picture(a), picture((await filled(addDays("2026-11-28", 1))).store));
});

test("the actual ledger finds copies of one complete statement, a split, a note, a working rule and alias", async () => {
  const { store } = await filled();
  const copies = twice(store);
  assert.equal(copies.length, 1);
  const copy = copies[0]!.txn;
  const kept = txns(store).find((l) => l.id === copies[0]!.keeps)!;
  assert.equal(copy.description, kept.description);
  assert.notEqual(copy.importId, kept.importId);
  const records = imports(store).filter((i) => [copy.importId, kept.importId].includes(i.id));
  assert.equal(records.length, 2);
  assert.deepEqual(records.map(({ id, ...r }) => r)[0], records.map(({ id, ...r }) => r)[1]);
  assert.ok(listed(store).rows.some((r) => r.txn.id === copy.id));
  const split = txns(store).filter((l) => l.splits);
  assert.equal(split.length, 1);
  assert.equal(split[0]!.splits!.reduce((n, p) => n + p.amount, 0), split[0]!.amount);
  assert.ok(split[0]!.note);
  const book = bookOf(store);
  assert.equal(book.rules.length, 1); assert.equal(book.aliases.length, 1);
  const classified = listed(store).rows.map((r) => r.classified);
  assert.ok(classified.some((c) => c.source === "rule" && c.category === "subscriptions"));
  assert.ok(classified.some((c) => c.source === "alias" && c.category === "groceries"));
  assert.ok(removeTwice(store, copies.map((c) => c.txn.id)).ok);
  assert.deepEqual(twice(store), []);
});

test("the real overview discovers monthly subscriptions, a varying phone bill and the yearly charge; paired moves are not spending", async () => {
  for (const today of ["2026-11-28", "2027-01-01", "2028-02-29"]) {
    const { store } = await filled(today);
    const view = overviewOf(store, { today });
    assert.equal(view.month, today.slice(0, 7));
    const cad = view.currencies[0]!;
    for (const merchant of ["RUFFLECLOUD", "BELLFERN"]) assert.ok(cad.recurring.some((r) => r.merchant.toUpperCase().includes(merchant) && r.rhythm === "monthly"));
    assert.ok(cad.recurring.some((r) => r.merchant.toUpperCase().includes("GLOWTHREAD") && r.varies && r.rhythm === "monthly"));
    assert.ok(cad.recurring.some((r) => r.merchant.toUpperCase().includes("MOSSPARCEL") && r.rhythm === "yearly" && r.yearly === 7200));
    const lines = txns(store);
    const moves = lines.filter((l) => l.pair);
    // two pairs a month (four lines), the card's on the 8th and the savings' on the 16th: five whole months, and this one's so far
    const come = Number(today.slice(8)), here = (come >= 8 ? 1 : 0) + (come >= 16 ? 1 : 0);
    assert.equal(moves.length, 20 + 2 * here);
    const moved = moves.filter((l) => l.amount > 0 && l.posted.startsWith(today.slice(0, 7))).reduce((n, l) => n + l.amount, 0);
    const book = bookOf(store);
    for (const l of moves) {
      const other = lines.find((t) => t.id === l.pair)!;
      assert.equal(other.pair, l.id);
      assert.equal(other.amount, -l.amount);
      assert.notEqual(other.account, l.account);
      assert.equal(classify(l, book).source, "pair");
    }
    assert.ok(moves.some((l) => classify(l, book).category === "card-payment"));
    assert.ok(moves.some((l) => classify(l, book).category === "transfer"));
    assert.equal(cad.totals.movedOut, moved);
    assert.equal(cad.totals.movedIn, moved);
    // Without the pair flags these debits would inflate spending by exactly the moves' amount.
    for (const l of moves) assert.ok(store.change(l.id, { pair: undefined, pairKind: undefined }).ok);
    const unpaired = overviewOf(store, { today }).currencies[0]!;
    assert.equal(unpaired.totals.spending - cad.totals.spending, moved);
  }
});

test("CSV exports every line, every split part, notes, copies and hand-entered entries in both languages", async () => {
  const { store } = await filled();
  const lines = txns(store);
  for (const lang of ["zh", "en"] as const) {
    const csv = transactionsCsv(store, lang);
    assert.equal(csv.charCodeAt(0), 0xfeff);
    const rows = parseCsv(csv).slice(1);
    assert.equal(rows.length, lines.reduce((n, l) => n + (l.splits?.length ?? 1), 0));
    for (const l of lines) assert.ok(rows.some((r) => r[0] === l.posted && r[2] === l.description));
    assert.equal(rows.filter((r) => r[11] === (lang === "en" ? "Entered by hand" : "手记")).length, 3);
    assert.equal(rows.filter((r) => r[9] === "1/2" || r[9] === "2/2").length, 2);
  }
});

test("the sample CSV goes through the real reader with no unresolved questions; demo code and invented money stay out of the app bundle", async () => {
  // Take the sample's literal from its entry so this exercises the file actually offered by the button.
  const entry = readFileSync("web/demo/main.tsx", "utf8");
  const literal = /`(Date,Description,Debit,Credit[\s\S]+?)`/.exec(entry)![1]!;
  const csv = literal.replaceAll("${today}", "2026-11-28").replaceAll("\\n", "\n");
  const result = readFile(new TextEncoder().encode(csv), { kind: "chequing", currency: "CAD", today: "2026-11-28" });
  assert.equal(result.is, "read");
  if (result.is !== "read") assert.fail("sample not read");
  assert.equal(result.statements.length, 1);
  assert.deepEqual(result.statements[0]!.lines.map((l) => l.amount), [-1250, 200]);
  assert.deepEqual(questionsOf(result.statements[0]!), []);
  const bundled = await build({ entryPoints: ["web/app/main.tsx", "web/demo/main.tsx"], outdir: "dist/demo-test-unused", write: false, bundle: true, metafile: true, jsx: "automatic", jsxImportSource: "preact", loader: { ".md": "text" }, define: { PDF_SCRIPT: '"/assets/pdf.js"', PDF_WORKER: '"/assets/pdf-worker.js"', READER_WORKER: '"/assets/reader.js"', APP_VERSION: '"test"' } });
  const outputs = Object.entries(bundled.metafile!.outputs);
  const app = outputs.find(([, o]) => o.entryPoint === "web/app/main.tsx")![1];
  const demo = outputs.find(([, o]) => o.entryPoint === "web/demo/main.tsx")![1];
  for (const path of ["src/app/demo.ts", "web/app/ui/Demo.tsx", "src/vault/memory.ts"]) {
    // The real cache already uses MemoryCache, but it must never include the demo's MemoryRemote implementation.
    if (!path.endsWith("memory.ts")) assert.ok(!Object.hasOwn(app.inputs, path), path);
    assert.ok(Object.hasOwn(demo.inputs, path), path);
  }
  assert.ok(!Object.hasOwn(demo.inputs, "web/app/ui/App.tsx"));
  const appText = bundled.outputFiles!.find((o) => o.path.replaceAll("\\", "/").endsWith("app/main.js"))!.text;
  assert.ok(!appText.includes("Cloudpebble"));
  assert.ok(!appText.includes("class MemoryRemote"));
});

test("room defaults to HTTP, then the demo's one setup shares a memory store, cache and always-open remote across screens", async () => {
  assert.equal(isDemo(), false);
  assert.ok(roomRemote() instanceof HttpRemote);
  assert.notEqual(roomRemote(), roomRemote(), "real screens retain their own HTTP status");
  assert.throws(sampleStatement);
  const { vault, store } = await filled();
  const remote = Object.assign(new MemoryRemote(vault.id), { signedOut: null, locked: false });
  setDemoRoom({ vault, store, remote, sample: () => new File(["invented"], "demo.csv") });
  assert.equal(isDemo(), true);
  assert.equal(roomRemote(), remote);
  const importing = roomRemote();
  assert.deepEqual(await importing.pull(vault.id, 0), await remote.pull(vault.id, 0));
  assert.equal(importing.signedOut, null); assert.equal(importing.locked, false);
  assert.throws(() => setDemoRoom({ vault, store, remote, sample: sampleStatement }));
  assert.equal(sampleStatement().name, "demo.csv");
  const a = await openRoom(vault), b = await openRoom(vault);
  assert.notEqual(a, "taken"); assert.notEqual(b, "taken");
  if (a === "taken" || b === "taken") assert.fail("memory is never held by another tab");
  assert.equal(a.store, store); assert.equal(b.store, store); assert.equal(a.cache, "none");
  assert.ok((await store.sync(importing)).ok);
  assert.equal(remote.signedOut, null); assert.equal(remote.locked, false);
  a.release(); b.release();
  assert.deepEqual(picture((await openRoom(vault) as typeof a).store), picture(store));
  await assert.rejects(openRoom(await testVault()));
});

test("no two of the demo's months are alike, the card is paid off every month, and nothing is owed but this month's", async () => {
  const { store } = await filled("2026-11-28");
  const months = ["2026-06", "2026-07", "2026-08", "2026-09", "2026-10", "2026-11"].map((month) => overviewOf(store, { today: "2026-11-28", month }).currencies[0]!.totals.spending);
  assert.equal(new Set(months).size, 6);
  assert.ok(Math.max(...months) > Math.min(...months) * 1.3, `the months look alike: ${months.join(", ")}`);
  const card = accounts(store).find((a) => a.kind === "credit")!.id;
  const payments = txns(store).filter((l) => l.account === card && l.pair).sort((a, b) => a.posted.localeCompare(b.posted));
  assert.equal(payments.length, 6);
  for (const paid of payments.slice(1)) {
    const month = addMonths(`${paid.posted.slice(0, 7)}-01`, -1).slice(0, 7);
    const put = txns(store).filter((l) => l.account === card && !l.pair && l.posted.startsWith(month)).reduce((n, l) => n - l.amount, 0);
    assert.equal(paid.amount, put, month);
  }
});

test("on every day of a month, what the demo says comes round is what was meant to, and nothing else", async () => {
  const meant = ["RENT", "TRANSIT", "INTERNET", "PHONE", "RUFFLECLOUD", "BELLFERN", "MOSSPARCEL"];
  for (let i = 0, today = "2026-12-01"; i < 31; i++, today = addDays(today, 1)) {
    const { store } = await filled(today);
    const found = overviewOf(store, { today }).currencies[0]!.recurring.filter((r) => r.active).map((r) => r.merchant.toUpperCase());
    assert.deepEqual(found.filter((m) => !meant.some((k) => m.includes(k))), [], today);
    assert.deepEqual(meant.filter((k) => !found.some((m) => m.includes(k))), [], today);
  }
});
