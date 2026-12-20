/**
 * C14 review (the fixes for the import page's review and the third look at erasing), at 69e78eb1: the reviewer's own
 * tests, not the author's. The reviewer is Claude Sonnet 5.5, a model other than the author's (Claude Opus 5.5), on the
 * owner's word of 28 November 2026 (docs/moneylens/reviews/import-fixes.md says so).
 *
 * C49 removed the retired waiting-erasure checks. Remaining: column marks (`headerMark`); saving when this
 * device's copy cannot be written; PDF.js's loader, in every order of start, end and "up".
 *
 * Tests marked `todo` show a finding of the review and fail while it stands. The others pin what the review checked and
 * found right. Two tests read the source of a screen (marked so): the screens are Preact components that Node cannot
 * draw, and the browser check is not mine to run. Every id, name, number and account here is invented (SEC-12).
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { newId } from "../src/core/ids";
import { readAnyCsv, readCsvAs } from "../src/core/anycsv";
import { headerMark } from "../src/core/marks";
import type { CsvLayout } from "../src/core/model";
import { afterSaving } from "../src/app/saving";
import { MemoryCache, MemoryRemote } from "../src/vault/memory";
import { Store, type Cache } from "../src/vault/sync";
import { testVault } from "./vaulthelp";

const A = "ureviewfixes1";
const T0 = Date.UTC(2026, 10, 28, 14, 0, 0);
const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const src = (path: string): string => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

const HOLDER_CSV = ["Date,Description for Jordan Q Example,Amount", "2026-10-01,Coffee,-4.50", "2026-10-02,Payroll,1200.00", "2026-10-03,Books,-31.25"].join("\n");

test("a kept layout holds a mark of each column's name and none of its words: a header that names its holder is not in it", () => {
  const read = readAnyCsv(HOLDER_CSV, { kind: "chequing", currency: "CAD", today: "2026-11-28" });
  assert.equal(read.ok, true);
  if (!read.ok) return;
  const kept = JSON.stringify(read.layout);
  for (const word of ["Jordan", "Example", "jordan", "Description"]) assert.ok(!kept.includes(word), `the layout keeps "${word}"`);
  assert.deepEqual(read.layout.names!.every((name) => /^~[0-9a-f]{16}$/.test(name)), true);
  assert.equal(read.layout.names!.length, 3);
});

test("what a mark matches: the same name in any case, spacing and punctuation, and a long number masked as it is shown; not another name", () => {
  assert.equal(headerMark("Date"), headerMark("  DATE "));
  assert.equal(headerMark("Posting Date"), headerMark("posting-date"));
  assert.equal(headerMark("Amount (CAD)"), headerMark("amount  cad"));
  assert.notEqual(headerMark("Date"), headerMark("Dates"));
  assert.notEqual(headerMark("Debit"), headerMark("Credit"));
  assert.notEqual(headerMark("Amount"), headerMark("Amount CAD"));
  // a name past 40 characters is cut at 40 before it is marked (as it was before marks): two that differ only after it match
  const forty = "Transaction description with a long tail";
  assert.equal(forty.length, 40);
  assert.equal(headerMark(`${forty} one`), headerMark(`${forty} two`));
  // a number inside a name is cut to its last four digits first
  assert.equal(headerMark("Account 99900012345"), headerMark("Account 99900022345"));
  assert.notEqual(headerMark("Account 99900012345"), headerMark("Account 99900012346"));
  // empty and blank names are marks like any other (a column with no header)
  assert.equal(headerMark(""), headerMark("   "));
  assert.match(headerMark(""), /^~[0-9a-f]{16}$/);
  // text in other scripts is told apart
  assert.notEqual(headerMark("日期"), headerMark("金额"));
});

test("a file of the same bank reads with the layout kept for it; a file whose names differ does not match it; the same words in another order do not match", () => {
  const first = readAnyCsv(HOLDER_CSV, { kind: "chequing", currency: "CAD", today: "2026-11-28" });
  assert.equal(first.ok, true);
  if (!first.ok) return;
  const next = HOLDER_CSV.replace("2026-10-01", "2026-11-01").replace("2026-10-02", "2026-11-02").replace("2026-10-03", "2026-11-03");
  assert.equal(readCsvAs(next, first.layout, { currency: "CAD", today: "2026-11-28" }).ok, true);
  const upper = next.split("\n")[0]!.toUpperCase();
  assert.equal(readCsvAs([upper, ...next.split("\n").slice(1)].join("\n"), first.layout, { currency: "CAD", today: "2026-11-28" }).ok, true);
  const renamed = next.replace("Description for Jordan Q Example", "Description for Someone Else");
  const refused = readCsvAs(renamed, first.layout, { currency: "CAD", today: "2026-11-28" });
  assert.deepEqual(refused.ok ? null : refused.error, "layout-unclear");
  const swapped = next.replace("Date,Description for Jordan Q Example,Amount", "Description for Jordan Q Example,Date,Amount");
  assert.equal(readCsvAs(swapped, first.layout, { currency: "CAD", today: "2026-11-28" }).ok, false);
});

test("a layout kept before marks matches by its words, in any case; one that is a mark is not taken for words", () => {
  const first = readAnyCsv(HOLDER_CSV, { kind: "chequing", currency: "CAD", today: "2026-11-28" });
  assert.equal(first.ok, true);
  if (!first.ok) return;
  const old: CsvLayout = { ...first.layout, names: ["Date", "description for jordan q example", "Amount"] };
  const read = readCsvAs(HOLDER_CSV, old, { currency: "CAD", today: "2026-11-28" });
  assert.equal(read.ok, true);
  const wrong: CsvLayout = { ...first.layout, names: ["Date", "Details", "Amount"] };
  assert.equal(readCsvAs(HOLDER_CSV, wrong, { currency: "CAD", today: "2026-11-28" }).ok, false);
});

test("finding 2: a layout kept before marks is handed back with its words, so the page saves it again with them: a header that named its holder stays in the vault for good", () => {
  const first = readAnyCsv(HOLDER_CSV, { kind: "chequing", currency: "CAD", today: "2026-11-28" });
  assert.equal(first.ok, true);
  if (!first.ok) return;
  const old: CsvLayout = { ...first.layout, names: ["Date", "Description for Jordan Q Example", "Amount"] };
  const read = readCsvAs(HOLDER_CSV, old, { currency: "CAD", today: "2026-11-28" });
  assert.equal(read.ok, true);
  if (!read.ok) return;
  // Import.tsx keeps `reading.layout` with the account (ledger.save: store.change(account, { layout })): what is handed back is what is kept
  assert.ok(!JSON.stringify(read.layout).includes("Jordan"), "the layout handed back for saving still holds the header's words");
});

test("what is shown or kept of a header besides the layout: the preview cuts names to 40 characters with long numbers masked, and nothing else in the app's records keeps them", () => {
  const records = ["src/app/ledger.ts", "src/core/model.ts"].map(src).join("\n");
  assert.doesNotMatch(records.replace(/\/\*[\s\S]*?\*\//g, ""), /names\s*:/, "a record keeps column names");
  const seen = readAnyCsv("Date,Account 99900012345678,Amount\n2026-10-01,x,-1.00\n2026-10-02,y,2.00", { kind: "chequing", currency: "CAD", today: "2026-11-28" });
  if (seen.ok) assert.ok(!JSON.stringify(seen.layout).includes("9990001"));
});

// ---------------------------------------------------------------------------------------------
// 4. Saving when this device's copy cannot be written
// ---------------------------------------------------------------------------------------------

/**
 * Import.tsx's `keep`, from the line `await store.flush()` on: what the screen is told, given what happened. Written
 * out here from the source (the test below checks the source still says this), since the screen cannot be drawn on Node.
 */
/** What the screen says after saving: saving.ts's `afterSaving`, which the screen calls (since the fixes of findings 3 and 4). */
const sayAfter = (kept: boolean, synced: Awaited<ReturnType<Store["sync"]>> | null, pending: number, locked = false, keeps = true): string => afterSaving({ kept, synced, pending, locked, keeps }).sent;

test("(reads the source) the decision above is the screen's: `keep` says what saving.ts's afterSaving says, with this device's keeping", () => {
  const screen = src("web/app/ui/Import.tsx");
  const keep = screen.slice(screen.indexOf("const keep = async"), screen.indexOf("/** Done, and back"));
  assert.match(keep, /afterSaving\(\{ kept, synced, pending: store\.status\(\)\.pending, locked: remote\.locked, keeps: room\.cache === "ok" \}\)/);
});

/** A cache that can be made to refuse. */
class Refusing implements Cache {
  readonly inner = new MemoryCache();
  saves = 0;
  constructor(private readonly refuses: (n: number) => boolean) {}
  load() {
    return this.inner.load();
  }
  async save(vault: string, change: Parameters<Cache["save"]>[1]): Promise<void> {
    if (this.refuses(++this.saves)) throw new DOMException("refused", "QuotaExceededError");
    return this.inner.save(vault, change);
  }
  clear() {
    return this.inner.clear();
  }
}

/** What `keep` does after `save(...)`: flush, then sync, each caught as the screen catches them. */
async function afterSave(store: Store, remote: MemoryRemote | { offline: true }) {
  let kept = true;
  try {
    await store.flush();
  } catch {
    kept = false;
  }
  let synced: Awaited<ReturnType<Store["sync"]>> | null;
  try {
    synced = await store.sync("offline" in remote ? { pull: async () => Promise.reject(new Error("offline")), push: async () => Promise.reject(new Error("offline")) } : remote);
  } catch {
    synced = null;
  }
  return { kept, synced, pending: store.status().pending, said: sayAfter(kept, synced, store.status().pending) };
}
const addLines = (store: Store): void => {
  for (let i = 0; i < 4; i++) assert.equal(store.add("txn", "t/review-account", { id: newId(), account: "review-account", day: "2026-10-01", amount: -100 - i, description: `Invented line ${i}` }).ok, true);
};

test("a copy that cannot be written at all: the screen says it may not be saved, and nothing reached the server; the lines are only in the page's memory", async () => {
  const vault = await testVault();
  const remote = new MemoryRemote(vault.id);
  const store = await Store.open(vault, new Refusing(() => true));
  addLines(store);
  const out = await afterSave(store, remote);
  assert.deepEqual([out.kept, out.synced === null, out.said], [false, true, "savedUnsure"]);
  const server = await remote.pull(vault.id, 0);
  assert.deepEqual([server.ok, server.ok ? server.chunks.length : -1], [true, 0]);
  // and the copy holds nothing a later opening could send
  const again = await Store.open(vault, new Refusing(() => false));
  assert.equal(again.status().records, 0);
});

test("a copy that refuses once and then writes: if the sync sends everything, the screen says 'sent' and the server has the lines", async () => {
  const vault = await testVault();
  const remote = new MemoryRemote(vault.id);
  const cache = new Refusing((n) => n === 1);
  const store = await Store.open(vault, cache);
  addLines(store);
  const out = await afterSave(store, remote);
  assert.deepEqual([out.kept, out.said, out.pending], [false, "savedSent", 0]);
  const server = await remote.pull(vault.id, 0);
  assert.ok(server.ok && server.chunks.length >= 1);
  const reopened = await Store.open(vault, cache.inner);
  assert.equal(reopened.status().records, 4);
});

test("a copy that writes, with the server out of reach: never 'sent'; the lines are in the copy, and are found there after", async () => {
  const vault = await testVault();
  const cache = new Refusing(() => false);
  const store = await Store.open(vault, cache);
  addLines(store);
  const out = await afterSave(store, { offline: true });
  assert.deepEqual([out.kept, out.said], [true, "savedPending"]);
  assert.ok(out.pending > 0);
  assert.equal((await Store.open(vault, cache.inner)).status().records, 4);
});

test("finding 3: a copy that writes the first time and refuses the second, after the server took the lines: the screen says 'may not be saved' of lines that are saved on the device and on the server", async () => {
  const vault = await testVault();
  const remote = new MemoryRemote(vault.id);
  // saves: 1 = the flush, 2 = the write before the push; 3 = the write after the server took the chunk
  const cache = new Refusing((n) => n >= 3);
  const store = await Store.open(vault, cache);
  addLines(store);
  const out = await afterSave(store, remote);
  const server = await remote.pull(vault.id, 0);
  const onServer = server.ok && server.chunks.length > 0;
  const onDevice = (await Store.open(vault, cache.inner)).status().records === 4;
  assert.ok(onServer && onDevice, "the case is not the one meant");
  assert.notEqual(out.said, "savedUnsure", "the lines are on the server and in the device's copy, and the screen says they may not be saved");
});

test("(reads the source) finding 4: the import screen never looks at whether this device keeps anything (`room.cache`), so in a window that keeps nothing it says 'saved on this device' of lines that go with the screen", () => {
  const screen = src("web/app/ui/Import.tsx").replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'`\\])\/\/.*$/gm, "$1");
  assert.match(screen, /room\.cache|\.cache === "none"/, "Import.tsx does not read room.cache: the Home screen says cacheNone, the import screen says nothing");
});

test("a window that keeps nothing: what 'saved on this device' means there (the copy is in memory, and a new opening starts empty)", async () => {
  const vault = await testVault();
  const store = await Store.open(vault, new MemoryCache());
  addLines(store);
  await store.flush();
  assert.equal(store.status().records, 4);
  // the screen goes, and room.ts's next opening makes a new MemoryCache: nothing is found
  assert.equal((await Store.open(vault, new MemoryCache())).status().records, 0);
});

// ---------------------------------------------------------------------------------------------
// 5. PDF.js's loader: one worker, ended with the screen, whatever the order
// ---------------------------------------------------------------------------------------------

type Listener = (event: { data?: unknown }) => void;
class Fake {
  private on = new Map<string, Set<Listener>>();
  addEventListener(type: string, listener: Listener): void {
    this.on.set(type, (this.on.get(type) ?? new Set()).add(listener));
  }
  removeEventListener(type: string, listener: Listener): void {
    this.on.get(type)?.delete(listener);
  }
  fire(type: string, event: { data?: unknown } = {}): void {
    for (const listener of [...(this.on.get(type) ?? [])]) listener(event);
  }
}
class FakeWorker extends Fake {
  static made: FakeWorker[] = [];
  terminated = false;
  constructor(readonly url: string) {
    super();
    FakeWorker.made.push(this);
  }
  terminate(): void {
    this.terminated = true;
  }
}
const fakeLib = { GlobalWorkerOptions: { workerPort: null as unknown }, getDocument: () => ({ promise: Promise.reject(new Error("not here")), destroy: async () => undefined }) };
const tags: Fake[] = [];
const settle = (): Promise<void> => new Promise((resolve) => setImmediate(resolve));
/** The browser's document and Worker, with the script that loads only when the test says so. */
function browser(): { fresh: () => Promise<typeof import("../src/web/pdfload")>; loadScript: (n?: number) => void; restore: () => void } {
  const g = globalThis as Record<string, unknown>;
  const was = ["document", "Worker", "PDF_SCRIPT", "PDF_WORKER", "MoneyLensPdf"].map((name) => [name, Object.getOwnPropertyDescriptor(g, name)] as const);
  g.document = { createElement: () => new Fake(), head: { append: (tag: Fake) => tags.push(tag) } };
  g.Worker = FakeWorker;
  g.PDF_SCRIPT = "/assets/pdf-AAAA1111.js";
  g.PDF_WORKER = "/assets/pdf-worker-BBBB2222.js";
  delete g.MoneyLensPdf;
  let n = 0;
  return {
    fresh: () => import(`../src/web/pdfload.ts?review=${Date.now()}-${n++}`) as Promise<typeof import("../src/web/pdfload")>,
    loadScript: (at = tags.length - 1) => {
      g.MoneyLensPdf = fakeLib;
      tags[at]!.fire("load");
    },
    restore: () => {
      for (const [name, descriptor] of was) {
        if (descriptor) Object.defineProperty(g, name, descriptor);
        else delete g[name];
      }
    },
  };
}

test("the loader in every order of start, end and 'up': one worker for any number of starts, none left running, none made for nobody", async () => {
  const b = browser();
  try {
    const { pdfReader, endPdfReader, PDF_UP } = await b.fresh();
    const made = (): number => FakeWorker.made.length;
    // start, up, end
    const one = pdfReader();
    const two = pdfReader();
    b.loadScript();
    await settle();
    const w1 = FakeWorker.made.at(-1)!;
    w1.fire("message", { data: PDF_UP });
    assert.deepEqual(await Promise.all([one, two]), [fakeLib, fakeLib]);
    endPdfReader();
    assert.deepEqual([w1.terminated, fakeLib.GlobalWorkerOptions.workerPort], [true, null]);
    // start, end (worker coming up), up late: ended, refused, nothing loaded
    const three = pdfReader();
    await settle();
    const w2 = FakeWorker.made.at(-1)!;
    const refused = assert.rejects(three, /no-pdf-reader/);
    endPdfReader();
    w2.fire("message", { data: PDF_UP });
    await refused;
    assert.deepEqual([w2.terminated, fakeLib.GlobalWorkerOptions.workerPort], [true, null]);
    // end with nothing started, twice: nothing
    const before = made();
    endPdfReader();
    endPdfReader();
    assert.equal(made(), before);
    // start, end before the script is up: no worker is made at all
    const fourth = await b.fresh();
    delete (globalThis as Record<string, unknown>).MoneyLensPdf;
    const tagsBefore = tags.length;
    const four = fourth.pdfReader();
    const refusedAgain = assert.rejects(four, /no-pdf-reader/);
    fourth.endPdfReader();
    b.loadScript(tagsBefore);
    await refusedAgain;
    await settle();
    assert.equal(made(), before);
  } finally {
    b.restore();
  }
});

test("finding 5: a screen that ends while PDF.js's script is loading, and another that starts before the script is up, is refused for no reason: the second start joins the first, which gives up", async () => {
  const b = browser();
  try {
    const { pdfReader, endPdfReader, PDF_UP } = await b.fresh();
    // screen one chose a PDF, then the person left; screen two (the person came back at once) chooses a PDF
    const first = pdfReader();
    first.catch(() => undefined);
    endPdfReader();
    const second = pdfReader();
    b.loadScript();
    await settle();
    // the second screen is alive and wants a reader: a worker should be coming up for it
    const worker = FakeWorker.made.at(-1);
    if (worker) worker.fire("message", { data: PDF_UP });
    await assert.doesNotReject(second, "the second screen was told that its browser cannot read PDFs");
    endPdfReader();
  } finally {
    b.restore();
  }
});
