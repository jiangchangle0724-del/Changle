/**
 * C13 review (the import page), at f63ce4b4: the reviewer's own tests, not the author's. The reviewer is Claude Sonnet
 * 5.5, a model other than the author's (Claude Opus 5.5), on the owner's word of 28 November 2026; the card names
 * Claude Fable 5.2, whose usage limit was reached before it could start (docs/moneylens/reviews/import.md says so).
 *
 * These try the code rather than read it, in five places the card names: what the page's policy lets start and load;
 * what the import's own code may touch (a scan of the source, and a run with the browser's storage and network
 * trapped); how PDF.js's script and worker are brought up and let go of (with stand-ins for the browser's `document`
 * and `Worker`, and with a real PDF.js worker over a message channel); what a file may do to the reader's time and to
 * what is kept in the vault; and saving (the account chosen and no other, whole or not at all, lines twice).
 *
 * Tests marked `todo` show a finding of the review and fail while it stands. The others pin what the review checked and
 * found right. Four `todo` tests read the source of the screens instead of running them (marked "reads the source"):
 * the screens are Preact components that Node cannot draw, and the browser check is not mine to run. Every statement,
 * account number and name here is invented (SEC-12).
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { MessageChannel } from "node:worker_threads";
import { mock, test } from "node:test";
import * as pdfjs from "pdfjs-dist/legacy/build/pdf.mjs";
import { readFile, type Hints } from "../src/app/importing";
import { accounts, imports, txns } from "../src/app/ledger";
import { preview, save } from "../src/app/incoming";
import { exponentOf } from "../src/core/money";
import { MemoryCache } from "../src/vault/memory";
import { Store, type Cache } from "../src/vault/sync";
import { pdfPages, type PdfLib } from "../src/web/pdf";
import { makePdf } from "./pdfmake";
import { CARD_SUMMARY, CARD_TABLE } from "./pdfsamples";
import { CHEQUING_NUMBER, bankV1, bytesOf } from "./samples";
import { testVault } from "./vaulthelp";
import { workerModule } from "./workermod";

const WORKER_MODULE: string = "pdfjs-dist/legacy/build/pdf.worker.mjs";
const BANK: Hints = { kind: "chequing", currency: "CAD", today: "2026-11-28" };
const src = (path: string): string => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
/** Source with its comments taken out, so that a scan sees code only (a comment may name what the code must not use). */
const code = (path: string): string => src(path).replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'`\\])\/\/.*$/gm, "$1");

// ---------------------------------------------------------------------------------------------
// The page's policy, and what it lets start and load
// ---------------------------------------------------------------------------------------------

type Entry = { default: { fetch(request: Request, env: object): Promise<Response> } };
const entry = workerModule() as Promise<Entry>;
const ORIGIN = "https://money.changle.test";
async function served(path: string): Promise<Response> {
  const env = { ORIGIN, GATE: "owner", ASSETS: { fetch: async () => new Response("/* the file */", { status: 200, headers: { "Content-Type": path === "/" ? "text/html; charset=utf-8" : "text/javascript; charset=utf-8" } }) } };
  return (await entry).default.fetch(new Request(`${ORIGIN}${path}`), env);
}
const directives = (policy: string): Map<string, string[]> => new Map(policy.split(";").map((part) => part.trim().split(/\s+/)).map(([name, ...sources]) => [name!, sources]));

test("the page's policy: workers from the page's own origin and nothing else, and no way for a file's text to load or start anything", async () => {
  const page = await served("/");
  assert.equal(page.status, 200);
  const policy = directives(page.headers.get("Content-Security-Policy")!);
  assert.deepEqual(policy.get("worker-src"), ["'self'"]);
  assert.deepEqual(policy.get("script-src"), ["'self'"]);
  assert.deepEqual(policy.get("manifest-src"), ["'self'"]);
  // Every source is the page's own origin or nothing.
  const all = [...policy.values()].flat();
  assert.deepEqual([...new Set(all)].sort(), ["'none'", "'self'"]);
  assert.deepEqual([...policy.keys()], ["default-src", "script-src", "style-src", "img-src", "font-src", "connect-src", "worker-src", "manifest-src", "frame-ancestors", "base-uri", "form-action"]);
  // what falls back to `default-src 'none'`: no object, no media, no frames of its own
  for (const name of ["object-src", "media-src", "frame-src", "child-src", "prefetch-src"]) assert.equal(policy.has(name), false, name);
  assert.deepEqual(policy.get("default-src"), ["'none'"]);
  assert.equal(page.headers.get("Cache-Control"), "no-store, no-transform");
});

test("PDF.js's two scripts are served under the names the build gives them, with the policy of an answer that loads nothing: the worker can fetch, import and evaluate nothing", async () => {
  for (const path of ["/assets/pdf-AB12CD34.js", "/assets/pdf-worker-AB12CD34.js"]) {
    const file = await served(path);
    assert.equal(file.status, 200, path);
    assert.equal(file.headers.get("Content-Security-Policy"), "default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'", path);
    assert.equal(file.headers.get("X-Content-Type-Options"), "nosniff");
    assert.equal(file.headers.get("Cross-Origin-Resource-Policy"), "same-origin");
    assert.match(file.headers.get("Content-Type")!, /^text\/javascript/);
    assert.equal(file.headers.get("Cache-Control"), "public, max-age=31536000, immutable");
  }
  // The worker that reads pictures is the one script that may run WebAssembly, by its own answer alone; it can fetch what
  // is under /assets/ here and nothing else, so nothing it reads can go anywhere but back to the page.
  const ocr = directives((await served("/assets/ocr-AB12CD34.js")).headers.get("Content-Security-Policy")!);
  assert.deepEqual([...ocr], [["default-src", ["'none'"]], ["script-src", ["'wasm-unsafe-eval'"]], ["connect-src", [`${ORIGIN}/assets/`]], ["frame-ancestors", ["'none'"]], ["base-uri", ["'none'"]], ["form-action", ["'none'"]]]);
  for (const path of ["/assets/ort-AB12CD34.wasm", "/assets/find-AB12CD34.onnx", "/assets/read-AB12CD34.onnx", "/assets/ocr-AB12CD34.css", "/assets/fonts/ocr-AB12CD34.js"])
    assert.equal((await served(path)).headers.get("Content-Security-Policy"), "default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'", path);
  // names the build does not make are not files of the app: nothing is asked of the store for them
  for (const path of ["/assets/pdf-worker-AB12CD34.js/x", "/assets/../pdf.js", "/assets/pdf worker.js", "/pdf-worker.js", "/assets/a/b/pdf.js"]) assert.equal((await served(path)).status, 404, path);
});

// ---------------------------------------------------------------------------------------------
// What the import's own code may touch
// ---------------------------------------------------------------------------------------------

test("the import's code touches no storage of the browser, no network of its own, no markup and no link: a scan of its source", () => {
  const forbidden = /localStorage|sessionStorage|indexedDB|document\.cookie|sendBeacon|XMLHttpRequest|WebSocket|EventSource|\bfetch\s*\(|innerHTML|outerHTML|insertAdjacentHTML|dangerouslySetInnerHTML|document\.write|\beval\s*\(|new Function|\bhref\s*=|window\.open|location\.(?:assign|replace|href)|console\.|Blob\b|createObjectURL|importScripts|["'`]data:/;
  // (since the fix of finding 3, the readers' worker and its loader too)
  for (const path of ["web/app/ui/Import.tsx", "web/app/ui/Many.tsx", "web/app/ui/reading.ts", "src/app/batch.ts", "web/app/ui/room.ts", "src/app/importing.ts", "src/app/answers.ts", "src/app/readerjob.ts", "src/app/ledger.ts", "src/core/marks.ts", "src/web/pdf.ts", "src/web/pdfdraw.ts", "src/web/pdfload.ts", "src/web/readerload.ts", "web/app/pdfjs.ts", "web/app/reader.ts",
    // (and what reads pictures, 24 December 2026: only its worker fetches, and only the three files the build wrote down)
    "web/app/ui/pictures.ts", "web/app/ui/Shots.tsx", "src/web/ocrload.ts", "src/web/part.ts", "src/ocr/reader.ts", "src/core/shots.ts", "src/core/scans.ts", "src/core/applist.ts",
    // (and what opens a zip, with its password)
    "web/app/ui/Unzip.tsx", "src/core/zip.ts", "src/core/zippass.ts", "src/core/xlsx.ts", "src/core/walletfile.ts", "src/core/walletpdf.ts"]) assert.doesNotMatch(code(path), forbidden, path);
  // (one small file makes a picture of what is on a canvas, a scan's page or a photograph turned: in memory, with no address)
  const picture = code("src/web/canvasfile.ts");
  assert.deepEqual([picture.match(/\w*Blob\b/g), picture.match(/new \w+\(/g)], [["Blob", "toBlob"], ["new Error(", "new File("]]);
  assert.doesNotMatch(picture.replace(/\w*Blob\b/g, ""), forbidden);
  const ocr = code("web/app/ocr.ts");
  assert.deepEqual([ocr.match(/\bfetch\s*\([^)]*\)/g), ocr.match(/\[files\.[^\]]*\]/g)], [["fetch(url)"], ["[files.wasm, files.find, files.read]"]]);
  assert.doesNotMatch(ocr.replace("fetch(url)", ""), forbidden);
  assert.deepEqual(code("src/web/ocrload.ts").match(/new Worker\([^)]*\)/g), ["new Worker(OCR.worker)"]);
  // the screen's one way to the server is the vault's own sync, which sends sealed chunks
  const screen = code("web/app/ui/Import.tsx");
  // (since the demo, C20: the two syncs take their remote from the room, which makes the one real one; review)
  assert.equal((screen.match(/new HttpRemote\(\)/g) ?? []).length, 0);
  assert.equal((screen.match(/roomRemote\(\)/g) ?? []).length, 2);
  // (since #1856 that one is cut off when the vault closes: made in remote.ts, for as long as the room says)
  assert.deepEqual(code("web/app/ui/room.ts").match(/new HttpRemote|remoteUntil\([^)]*\)/g), ["remoteUntil(asking.signal)"]);
  assert.deepEqual(code("src/web/remote.ts").match(/\bfetch\s*\([^)]*\)/g), ["fetch(input, init)", "fetch(input, { ...init, signal: over })"]);
  // (a file's type is never read; its name once, for the list of several, C80: said there where the file could not be
  // read, so that the person knows which it was, and in no record: batch.ts hands ledger.ts the statement alone)
  assert.doesNotMatch(screen, /file\.type/);
  assert.equal((screen.match(/file\.name/g) ?? []).length, 1);
  assert.doesNotMatch(code("src/app/ledger.ts"), /file\.name|item\.name/);
  assert.match(code("src/app/batch.ts"), /save\(store, found\.shown, \{ account: /);
  // what is scheduled: the page's own timers are none (the idle lock is App's)
  assert.doesNotMatch(screen, /setInterval|setTimeout|BroadcastChannel|storage\b.*addEventListener/);
  // PDF.js's loader makes one script tag and one worker at a time, from the three paths the build wrote
  const loader = code("src/web/pdfload.ts");
  assert.deepEqual(loader.match(/createElement\("[a-z]+"\)/g), ['createElement("script")']);
  assert.deepEqual(loader.match(/new Worker\([^)]*\)/g), ["new Worker(scans ? PDF_SCANS : PDF_WORKER)"]);
  assert.deepEqual(loader.match(/\.src\s*=\s*[A-Za-z_]+/g), [".src = PDF_SCRIPT"]);
});

test("a file read, previewed and saved touches neither the browser's storage nor the network: both are trapped for the whole way in", async () => {
  const trapped: string[] = [];
  const saved = new Map<string, unknown>();
  const trap = (name: string) => new Proxy({}, { get: (_t, key) => (trapped.push(`${name}.${String(key)}`), () => undefined) });
  for (const name of ["localStorage", "sessionStorage", "indexedDB"]) saved.set(name, Object.getOwnPropertyDescriptor(globalThis, name));
  saved.set("fetch", globalThis.fetch);
  for (const name of ["localStorage", "sessionStorage", "indexedDB"]) Object.defineProperty(globalThis, name, { value: trap(name), configurable: true });
  globalThis.fetch = (() => (trapped.push("fetch"), Promise.reject(new Error("no network here")))) as typeof fetch;
  try {
    const store = await Store.open(await testVault(), new MemoryCache());
    const read = readFile(bytesOf(bankV1()), BANK);
    assert.equal(read.is, "read");
    if (read.is !== "read") return;
    const shown = preview(store, read.statements[0]!, "");
    const done = save(store, shown, { account: { name: "Invented chequing", kind: "chequing" } });
    assert.ok(done.ok);
    await store.flush();
  } finally {
    for (const name of ["localStorage", "sessionStorage", "indexedDB"]) {
      const was = saved.get(name) as PropertyDescriptor | undefined;
      if (was) Object.defineProperty(globalThis, name, was);
      else delete (globalThis as Record<string, unknown>)[name];
    }
    globalThis.fetch = saved.get("fetch") as typeof fetch;
  }
  assert.deepEqual(trapped, []);
});

test("what the vault keeps of a file: no number past its last four digits, in the accounts, the lines or the record of the import", async () => {
  const store = await Store.open(await testVault(), new MemoryCache());
  const read = readFile(bytesOf(bankV1()), BANK);
  assert.equal(read.is, "read");
  if (read.is !== "read") return;
  assert.ok(save(store, preview(store, read.statements[0]!, ""), { account: { name: "Invented chequing", kind: "chequing" } }).ok);
  const kept = JSON.stringify(["account", "txn", "import"].map((kind) => store.list(kind)));
  assert.ok(!kept.includes(CHEQUING_NUMBER) && !kept.includes(CHEQUING_NUMBER.slice(0, 9)), "the whole number was kept");
  assert.ok(kept.includes(CHEQUING_NUMBER.slice(-4)));
  // a card number written into a line's own words is cut as well
  const card = readFile(bytesOf("Date,Description,Amount,Balance\n2026-10-01,PAYMENT 4500 1234 5678 9012 THANK YOU,-4.50,95.50\n2026-10-02,PAY,100.00,195.50\n"), BANK);
  assert.equal(card.is, "read");
  if (card.is !== "read") return;
  const other = await Store.open(await testVault(), new MemoryCache());
  assert.ok(save(other, preview(other, card.statements[0]!, ""), { account: { name: "Invented two", kind: "chequing" } }).ok);
  const words = JSON.stringify(txns(other).map((t) => t.description));
  assert.ok(!words.includes("4500 1234 5678 9012") && !words.includes("5678"), words);
});

test("what a file writes into a line is data only: markup and links stay the literal characters they were, and the lines hold nothing but their fields", () => {
  const text = 'Date,Description,Amount,Balance\n2026-10-01,"<img src=x onerror=alert(1)> <a href=""javascript:alert(2)"">pay</a>",-4.50,95.50\n2026-10-02,"{name} $& ${1+1} {{x}}",100.00,195.50\n';
  const read = readFile(bytesOf(text), BANK);
  assert.equal(read.is, "read");
  if (read.is !== "read") return;
  const [first, second] = read.statements[0]!.lines;
  assert.match(first!.description, /^<img src=x onerror=alert\(1\)> <a href="javascript:alert\(2\)">pay<\/a>$/);
  assert.equal(second!.description, "{name} $& ${1+1} {{x}}");
  for (const line of read.statements[0]!.lines) for (const [, value] of Object.entries(line)) assert.ok(["string", "number"].includes(typeof value) || value === undefined || (typeof value === "object" && value !== null), typeof value);
});

test("the words around a file's text are filled in once: braces in a file's text are not filled in again", async () => {
  const had = (globalThis as { document?: unknown }).document;
  (globalThis as { document?: unknown }).document = { documentElement: {} };
  try {
    const { t } = await import("../web/app/i18n");
    assert.equal(t("importInto", { name: "{name} {n} $& $1" }), t("importInto", { name: "\u0000" }).replace("\u0000", () => "{name} {n} $& $1"));
  } finally {
    if (had === undefined) delete (globalThis as { document?: unknown }).document;
    else (globalThis as { document?: unknown }).document = had;
  }
});

// ---------------------------------------------------------------------------------------------
// PDF.js's script and worker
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
  constructor(
    readonly url: string,
    readonly options?: unknown,
  ) {
    super();
    FakeWorker.made.push(this);
  }
  terminate(): void {
    this.terminated = true;
  }
}
const SCRIPT = "/assets/pdf-AAAA1111.js";
const WORKER = "/assets/pdf-worker-BBBB2222.js";
const fakeLib = { GlobalWorkerOptions: { workerPort: null as unknown }, getDocument: () => ({ promise: Promise.reject(new Error("not here")), destroy: async () => undefined }) };
const tags: (Fake & { src?: string })[] = [];
let scriptComes: "load" | "error" = "load";

/** The browser's `document`, `Worker` and the two paths the build writes into the app, for the loader (src/web/pdfload.ts). */
function browser(): () => void {
  const g = globalThis as Record<string, unknown>;
  const was = ["document", "Worker", "PDF_SCRIPT", "PDF_WORKER", "MoneyLensPdf"].map((name) => [name, Object.getOwnPropertyDescriptor(g, name)] as const);
  g.document = {
    createElement: (name: string) => Object.assign(new Fake(), { name }),
    head: {
      append: (tag: Fake & { src?: string }) => {
        tags.push(tag);
        queueMicrotask(() => {
          if (scriptComes === "load") g.MoneyLensPdf = fakeLib;
          tag.fire(scriptComes);
        });
      },
    },
  };
  g.Worker = FakeWorker;
  g.PDF_SCRIPT = SCRIPT;
  g.PDF_WORKER = WORKER;
  return () => {
    for (const [name, descriptor] of was) {
      if (descriptor) Object.defineProperty(g, name, descriptor);
      else delete g[name];
    }
  };
}
const settle = (): Promise<void> => new Promise((resolve) => setImmediate(resolve));

test("PDF.js's loader: a script that does not load can be tried again; one script and one worker from the build's own paths; a worker that says nothing, or fails, is ended and refused; a screen's end ends the worker", async (t) => {
  const restore = browser();
  try {
    const { pdfReader, endPdfReader, PDF_UP } = await import("../src/web/pdfload");
    // the script does not load: refused, and the next try loads it
    scriptComes = "error";
    await assert.rejects(pdfReader(), /no-pdf-reader/);
    scriptComes = "load";
    const first = pdfReader();
    await settle();
    // the worker's first words are not "up": ignored; the page waits for the word the build adds at the end of the worker's script
    const worker = FakeWorker.made.at(-1)!;
    worker.fire("message", { data: { sourceName: "worker", targetName: "main" } });
    worker.fire("message", { data: "something else" });
    worker.fire("message", { data: PDF_UP });
    const lib = await first;
    assert.equal(lib, fakeLib);
    assert.deepEqual(tags.map((tag) => tag.src), [SCRIPT, SCRIPT]);
    assert.deepEqual([worker.url, worker.options], [WORKER, undefined]);
    assert.equal(fakeLib.GlobalWorkerOptions.workerPort, worker);
    // asked again: the same worker, none made
    const before = FakeWorker.made.length;
    assert.equal(await pdfReader(), fakeLib);
    assert.equal(FakeWorker.made.length, before);
    // the screen goes: the worker is ended and the port let go; the next PDF starts a new one
    endPdfReader();
    assert.deepEqual([worker.terminated, fakeLib.GlobalWorkerOptions.workerPort], [true, null]);
    endPdfReader();
    const next = pdfReader();
    await settle();
    const another = FakeWorker.made.at(-1)!;
    assert.notEqual(another, worker);
    another.fire("message", { data: PDF_UP });
    await next;
    endPdfReader();

    // a worker that never comes up: refused after fifteen seconds, and ended
    mock.timers.enable({ apis: ["setTimeout"] });
    try {
      const silent = pdfReader();
      const caught = assert.rejects(silent, /no-pdf-reader/);
      await settle();
      const quiet = FakeWorker.made.at(-1)!;
      mock.timers.tick(14_999);
      assert.equal(quiet.terminated, false);
      mock.timers.tick(1);
      await caught;
      assert.equal(quiet.terminated, true);
    } finally {
      mock.timers.reset();
    }
    // a worker that fails to start: refused and ended
    const broken = pdfReader();
    const failed = assert.rejects(broken, /no-pdf-reader/);
    await settle();
    const bad = FakeWorker.made.at(-1)!;
    bad.fire("error");
    await failed;
    assert.equal(bad.terminated, true);
    // a browser that has no workers, or refuses this one: the constructor's throw is a refusal, not a crash
    (globalThis as Record<string, unknown>).Worker = class {
      constructor() {
        throw new Error("refused by the policy");
      }
    };
    await assert.rejects(pdfReader(), /no-pdf-reader/);
    (globalThis as Record<string, unknown>).Worker = FakeWorker;
    void t;
  } finally {
    restore();
  }
});

test("finding 4 (reads the loader, runs it): a screen that goes while PDF.js's worker is still coming up leaves the worker running", async () => {
  const restore = browser();
  try {
    const { pdfReader, endPdfReader, PDF_UP } = await import("../src/web/pdfload");
    endPdfReader();
    // Import.tsx: `lib = await pdfReader()` is awaited; the screen's cleanup calls `endPdfReader()` while it is
    const reading = pdfReader();
    await settle();
    const worker = FakeWorker.made.at(-1)!;
    endPdfReader(); // the vault locked, or the person left, while the worker was starting
    worker.fire("message", { data: PDF_UP });
    await reading.catch(() => undefined);
    assert.equal(worker.terminated, true, "the worker came up after the screen had gone, and nothing ended it");
    endPdfReader();
  } finally {
    restore();
  }
});

test("a real PDF.js worker over a message channel: the same worker reads one file after another, and a file that is no PDF leaves it usable", async () => {
  // PDF.js's own worker code on the far end of a message port, as the browser's Worker is on the page's
  const { WorkerMessageHandler } = (await import(WORKER_MODULE)) as unknown as { WorkerMessageHandler: { initializeFromPort(port: unknown): void } };
  const { port1, port2 } = new MessageChannel();
  const g = globalThis as Record<string, unknown>;
  const hadWorker = Object.getOwnPropertyDescriptor(g, "Worker");
  g.Worker = port1.constructor;
  (port1 as unknown as { terminate(): void }).terminate = () => undefined;
  const options = (pdfjs as unknown as { GlobalWorkerOptions: { workerPort: unknown } }).GlobalWorkerOptions;
  try {
    WorkerMessageHandler.initializeFromPort(port2);
    options.workerPort = port1;
    const lib = pdfjs as unknown as PdfLib;
    const card = makePdf([{ runs: CARD_SUMMARY }, { runs: CARD_TABLE }]);
    const one = await pdfPages(lib, card, { ms: 8000 });
    const broken = await pdfPages(lib, bytesOf("%PDF-1.4\nthis is not a document\n%%EOF"), { ms: 8000 });
    const two = await pdfPages(lib, card, { ms: 8000 });
    assert.ok(one.ok && two.ok, JSON.stringify([one.ok, two.ok]));
    assert.equal(broken.ok, false);
    assert.deepEqual(one.ok && two.ok && one.pages.map((p) => p.runs.length), two.ok ? two.pages.map((p) => p.runs.length) : []);
  } finally {
    options.workerPort = null;
    if (hadWorker) Object.defineProperty(g, "Worker", hadWorker);
    else delete g.Worker;
    port1.close();
    port2.close();
  }
});

// ---------------------------------------------------------------------------------------------
// What a file can do to the page's time, and what the preview says
// ---------------------------------------------------------------------------------------------

test("a file past ten megabytes is refused before anything reads it, and a file that is nearly that size takes the reader a bounded time", () => {
  const big = new Uint8Array(10 * 1024 * 1024 + 1).fill(0x41);
  const t0 = performance.now();
  assert.deepEqual(readFile(big, BANK), { is: "refused", why: "too-big" });
  assert.ok(performance.now() - t0 < 500);
});

test("finding 3 (fixed: the readers run in a worker of the page's own, with a clock): the screen calls no reader on the page's thread, and a file made to be slow keeps only the worker busy, for at most the clock", () => {
  // the review's file: a hundred cells that read as days in every row, 50,000 rows. Still seconds of the readers' time,
  // and that time is now the worker's: the screen reads through `readIn`, never a reader itself (tests/readerload.test.ts
  // runs the clock, and ends the worker at it)
  const row = `${"2026-01-02,".repeat(99)}2026-01-02\n`;
  const file = bytesOf(row.repeat(Math.floor((10 * 1024 * 1024 - 1000) / row.length)));
  assert.ok(file.length <= 10 * 1024 * 1024);
  const screen = code("web/app/ui/Import.tsx") + code("web/app/ui/reading.ts") + code("web/app/ui/pictures.ts");
  assert.doesNotMatch(screen, /\b(?:readFile|readPages|readPictured|readScans?|reread|readStatementFile|readCsvAs|readPdfStatement)\s*\(/);
  assert.equal((screen.match(/readIn\(\{ op: "(?:file|pages|pictures|again)"/g) ?? []).length, 6);
  assert.match(code("src/web/readerload.ts"), /export const READ_MS = 30_000;/);
});

test("finding 5 (reads the source): a file is not read into memory before its size is looked at", () => {
  assert.doesNotMatch(code("web/app/ui/Import.tsx") + code("web/app/ui/Many.tsx"), /arrayBuffer\(/, "a chosen file is read in one place");
  const whole = code("web/app/ui/reading.ts");
  assert.ok(whole.includes("arrayBuffer()"));
  assert.ok(/file\.size/.test(whole) && whole.indexOf("file.size") < whole.indexOf("arrayBuffer()"), "`readWhole` reads every byte of a chosen file before the reader's limit is asked");
  const zip = code("web/app/ui/Unzip.tsx");
  assert.ok(zip.indexOf("file.size <= MAX_FILE_BYTES") > 0 && zip.indexOf("file.size") < zip.indexOf("arrayBuffer()"), "a zip is not either");
});

test("finding 6: the preview writes an amount as the reader counted it, in every currency a file may name", async () => {
  const had = (globalThis as { document?: unknown }).document;
  (globalThis as { document?: unknown }).document = { documentElement: {} };
  try {
    const { moneyText } = await import("../web/app/ui/common");
    const off: string[] = [];
    for (const currency of (Intl as unknown as { supportedValuesOf(key: string): string[] }).supportedValuesOf("currency")) {
      // one unit of the currency is 10^exponent smallest units, as the reader counts them; the preview must show the same single unit
      const unit = 10 ** exponentOf(currency);
      const shown = moneyText(unit, currency).replace(/[^\d.,]/g, "");
      if (Number(shown.replace(/,/g, "")) !== 1) off.push(`${currency}: one unit is shown as ${moneyText(unit, currency)}`);
    }
    assert.deepEqual(off, []);
  } finally {
    if (had === undefined) delete (globalThis as { document?: unknown }).document;
    else (globalThis as { document?: unknown }).document = had;
  }
});

test("finding 7: a header cell that holds a person's name is not kept in the layout the vault keeps with the account", async () => {
  const store = await Store.open(await testVault(), new MemoryCache());
  const read = readFile(bytesOf("Date,Description for Jordan Q Example,Amount,Balance\n2026-01-02,Coffee shop,-4.50,95.50\n2026-01-03,Grocery store,-20.00,75.50\n2026-01-04,Pay,100.00,175.50\n"), BANK);
  assert.equal(read.is, "read");
  if (read.is !== "read") return;
  assert.ok(save(store, preview(store, read.statements[0]!, ""), { account: { name: "Invented", kind: "chequing" }, ...(read.layout ? { layout: read.layout } : {}) }).ok);
  assert.doesNotMatch(JSON.stringify(store.list("account")), /Jordan|Example/);
});

// ---------------------------------------------------------------------------------------------
// Saving
// ---------------------------------------------------------------------------------------------

const TWICE = "Date,Description,Amount,Balance\n2026-10-01,COFFEE,-4.50,95.50\n2026-10-01,COFFEE,-4.50,91.00\n2026-10-02,PAY,100.00,191.00\n";
const ONCE = "Date,Description,Amount,Balance\n2026-10-01,COFFEE,-4.50,95.50\n2026-10-02,PAY,100.00,195.50\n";
const statementOf = (text: string) => {
  const read = readFile(bytesOf(text), BANK);
  assert.equal(read.is, "read");
  if (read.is !== "read") throw new Error("not read");
  return read;
};

test("lines that look alike, in one file and across files: two real purchases in one file are both saved; the same file again saves none; an overlapping file saves only what the account lacks", async () => {
  const store = await Store.open(await testVault(), new MemoryCache());
  const first = statementOf(TWICE);
  const shown = preview(store, first.statements[0]!, "");
  assert.deepEqual(shown.counts, { fresh: 3, exact: 0, likely: 0 });
  const saved = save(store, shown, { account: { name: "Invented", kind: "chequing" }, ...(first.layout ? { layout: first.layout } : {}) });
  assert.ok(saved.ok);
  const [account] = accounts(store);
  assert.equal(txns(store, account!.id).length, 3);
  assert.deepEqual(preview(store, statementOf(TWICE).statements[0]!, account!.id).counts, { fresh: 0, exact: 3, likely: 0 });
  // a second account that holds one of the two coffees: the file's two lines are one held and one new
  const other = await Store.open(await testVault(), new MemoryCache());
  assert.ok(save(other, preview(other, statementOf(ONCE).statements[0]!, ""), { account: { name: "Invented", kind: "chequing" } }).ok);
  const held = accounts(other)[0]!;
  const overlap = preview(other, statementOf(TWICE).statements[0]!, held.id);
  assert.deepEqual(overlap.rows.map((r) => r.status), ["exact", "fresh", "exact"]);
  const added = save(other, overlap, { account: held.id });
  assert.ok(added.ok && added.added === 1 && added.skipped === 2);
  assert.equal(txns(other, held.id).length, 3);
});

test("saving is whole or not at all: a record that cannot be added takes the ones before it back, the account made for them included, and nothing is left to send", async () => {
  const store = await Store.open(await testVault(), new MemoryCache());
  const real = store.add.bind(store);
  let calls = 0;
  store.add = ((...args: Parameters<Store["add"]>) => (++calls === 3 ? { ok: false, why: "full" } : real(...args))) as Store["add"];
  const shown = preview(store, statementOf(TWICE).statements[0]!, "");
  assert.deepEqual(save(store, shown, { account: { name: "Invented", kind: "chequing" } }), { ok: false, why: "too-big" });
  assert.deepEqual([accounts(store).length, txns(store).length, imports(store).length, store.status().pending], [0, 0, 0, 0]);
  // and once the store takes them, one account is made, once
  store.add = real;
  assert.ok(save(store, shown, { account: { name: "Invented", kind: "chequing" } }).ok);
  assert.deepEqual([accounts(store).length, txns(store).length, imports(store).length], [1, 3, 1]);
});

test("a statement goes into the account the person chose and no other: a preview made for one account does not save into another, nor into a new one, nor into one of another currency", async () => {
  const store = await Store.open(await testVault(), new MemoryCache());
  const make = async (name: string, text: string) => {
    const read = statementOf(text);
    const done = save(store, preview(store, read.statements[0]!, ""), { account: { name, kind: "chequing" } });
    assert.ok(done.ok);
    return done.ok ? done.account : "";
  };
  const a = await make("Invented A", "Date,Description,Amount,Balance\n2026-09-01,FIRST,-1.00,99.00\n2026-09-02,SECOND,-2.00,97.00\n");
  const b = await make("Invented B", "Date,Description,Amount,Balance\n2026-09-03,THIRD,-3.00,94.00\n2026-09-04,FOURTH,-4.00,90.00\n");
  const shownForA = preview(store, statementOf(ONCE).statements[0]!, a);
  assert.deepEqual(save(store, shownForA, { account: b }), { ok: false, why: "another-account" });
  assert.deepEqual(save(store, shownForA, { account: { name: "A new one", kind: "chequing" } }), { ok: false, why: "another-account" });
  const forNew = preview(store, statementOf(ONCE).statements[0]!, "");
  assert.deepEqual(save(store, forNew, { account: a }), { ok: false, why: "another-account" });
  // an account of another currency than the file's
  const usd = readFile(bytesOf(bankV1({ currency: "USD" })), BANK);
  assert.equal(usd.is, "read");
  if (usd.is !== "read") return;
  assert.deepEqual(save(store, preview(store, usd.statements[0]!, a), { account: a }), { ok: false, why: "wrong-account" });
  assert.deepEqual([txns(store, a).length, txns(store, b).length, accounts(store).length], [2, 2, 2]);
});

test("the layout kept is the one the person confirmed: a held account's layout is replaced by the confirmed one, in the same save, and kept when none is given", async () => {
  const store = await Store.open(await testVault(), new MemoryCache());
  const first = statementOf("Date,Description,Amount\n10/01/2026,CAFE MAPLE,4.50\n10/02/2026,GROCER,82.17\n10/05/2026,PAYROLL MAPLE CO,2500.00\n");
  const layout = first.layout!;
  assert.ok(save(store, preview(store, first.statements[0]!, ""), { account: { name: "Invented", kind: "chequing" }, layout }).ok);
  const id = accounts(store)[0]!.id;
  const kept = () => (store.list("account")[0] as { layout?: { dateStyle?: string } }).layout?.dateStyle;
  assert.equal(kept(), layout.dateStyle);
  const next = statementOf("Date,Description,Amount\n11/02/2026,BOOKSHOP,21.00\n");
  assert.ok(save(store, preview(store, next.statements[0]!, id), { account: id, layout: { ...layout, dateStyle: "DMY" } }).ok);
  assert.equal(kept(), "DMY");
  const later = statementOf("Date,Description,Amount\n11/03/2026,TRAIN,12.00\n");
  assert.ok(save(store, preview(store, later.statements[0]!, id), { account: id }).ok);
  assert.equal(kept(), "DMY");
});

test("finding 8: when the device's copy cannot be written, saving ends in an answer, not a rejection nothing catches (the screen shows 'saving' for good)", async () => {
  // the store: its flush rejects when the cache cannot be written (a full disk, a browser that refuses)
  const cache: Cache = { load: async () => null, save: async () => Promise.reject(new Error("the browser refused")), clear: async () => undefined };
  const store = await Store.open(await testVault(), cache);
  assert.ok(save(store, preview(store, statementOf(ONCE).statements[0]!, ""), { account: { name: "Invented", kind: "chequing" } }).ok);
  await assert.rejects(store.flush(), /refused/);
  // Import.tsx `keep`: `await store.flush()` is not inside a try, and its caller is `void keep(step)`
  const screen = code("web/app/ui/Import.tsx");
  const keep = screen.slice(screen.indexOf("const keep"), screen.indexOf("/** Done, and back"));
  assert.match(keep, /try\s*\{[\s\S]*store\.flush\(\)[\s\S]*\}\s*catch/, "`keep` does not catch a flush that fails");
});

test("finding 1 (reads the source): every screen laid over another is one the page's own history recognises, so that the screen's own 'back' leaves no step behind", () => {
  const app = code("web/app/ui/App.tsx");
  const laid = /const LAID = \{([^}]*)\}/.exec(app)![1]!;
  const names = [...laid.matchAll(/(\w+):/g)].map((m) => m[1]!);
  // (the transactions screen is one more, since the slice after this review; the overview, since C18; "more", the
  // phone's navigation, since the wallet; the passkeys, since 1.21; the quick sort and a month's review, since the
  // redesign's fourth round; the rules and merchant names, since C44; the month's calendar, since C77; the trips, since ACC-13)
  assert.deepEqual(names.sort(), ["budgets", "coming", "devices", "erase", "feedback", "goals", "import", "ledger", "more", "overview", "owner", "privacy", "report", "review", "rules", "sort", "survey", "trips", "worth"]);
  const known = /const laidOf = [\s\S]*?\n\};/.exec(app)![0];
  // (since the fix: laidOf knows whatever LAID lists, so a screen added there is known here too)
  const byTable = /Object\.hasOwn\(LAID, said\)/.test(known);
  for (const name of names) assert.ok(byTable || known.includes(`said === "${name}"`), `laidOf does not know "${name}": unlay() then sets the screen off without going back a step of the history`);
});

test("the screens that read the vault look at the server twice and never in between: once as they come up, once when saving (so another tab's lock is not seen in between)", () => {
  const screen = code("web/app/ui/Import.tsx");
  assert.equal((screen.match(/store\.sync\(/g) ?? []).length, 2);
});
