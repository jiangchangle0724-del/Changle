// PDF.js's loader (src/web/pdfload.ts) as the screens use it: one worker however many ask at once, and a screen's end
// that comes while the script or the worker is still coming up ends the start too. The browser's document, Worker and
// the two paths the build writes are stand-ins here; the browser check runs the real ones (scripts/check-app.ts).
import assert from "node:assert/strict";
import { test } from "node:test";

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
const lib = { GlobalWorkerOptions: { workerPort: null as unknown }, getDocument: () => ({ promise: Promise.reject(new Error("not here")), destroy: async () => undefined }) };
/** The script tags added, each loaded when the test says so. */
const tags: Fake[] = [];
const g = globalThis as Record<string, unknown>;
g.document = { createElement: () => new Fake(), head: { append: (tag: Fake) => tags.push(tag) } };
g.Worker = FakeWorker;
g.PDF_SCRIPT = "/assets/pdf-AAAA1111.js";
g.PDF_WORKER = "/assets/pdf-worker-BBBB2222.js";
g.PDF_SCANS = "/assets/pdf-scans-CCCC3333.js";
const loaded = (tag: Fake): void => {
  g.MoneyLensPdf = lib;
  tag.fire("load");
};
const settle = (): Promise<void> => new Promise((resolve) => setImmediate(resolve));
const { pdfReader, endPdfReader, PDF_UP } = await import("../src/web/pdfload");

test("two screens asking at once get one worker, and the same PDF.js", async () => {
  const one = pdfReader();
  const two = pdfReader();
  assert.equal(tags.length, 1);
  loaded(tags[0]!);
  await settle();
  assert.equal(FakeWorker.made.length, 1);
  FakeWorker.made[0]!.fire("message", { data: PDF_UP });
  assert.deepEqual(await Promise.all([one, two]), [lib, lib]);
  assert.equal(lib.GlobalWorkerOptions.workerPort, FakeWorker.made[0]);
  // asked again once it is up: the same, nothing new made
  assert.equal(await pdfReader(), lib);
  assert.equal(FakeWorker.made.length, 1);
  endPdfReader();
  assert.deepEqual([FakeWorker.made[0]!.terminated, lib.GlobalWorkerOptions.workerPort], [true, null]);
});

test("a screen's end while the worker is coming up ends it at once, and the start is refused; the next start makes a new one", async () => {
  const before = FakeWorker.made.length;
  const coming = pdfReader();
  const refused = assert.rejects(coming, /no-pdf-reader/);
  await settle();
  const worker = FakeWorker.made.at(-1)!;
  assert.equal(FakeWorker.made.length, before + 1);
  endPdfReader();
  assert.equal(worker.terminated, true);
  await refused;
  // the word "up" coming late changes nothing
  worker.fire("message", { data: PDF_UP });
  assert.equal(lib.GlobalWorkerOptions.workerPort, null);
  const next = pdfReader();
  await settle();
  const another = FakeWorker.made.at(-1)!;
  assert.notEqual(another, worker);
  another.fire("message", { data: PDF_UP });
  assert.equal(await next, lib);
  endPdfReader();
});

test("a screen's end while PDF.js's script is still loading: no worker is started for nobody, and the start is refused", async () => {
  // a script that has not loaded yet (the first start's script is loaded, so this needs a loader that has not: a
  // fresh copy of the module)
  const fresh = (await import(`../src/web/pdfload.ts?fresh=${Date.now()}`)) as typeof import("../src/web/pdfload");
  const before = FakeWorker.made.length;
  const tagsBefore = tags.length;
  delete g.MoneyLensPdf;
  const coming = fresh.pdfReader();
  const refused = assert.rejects(coming, /no-pdf-reader/);
  assert.equal(tags.length, tagsBefore + 1);
  fresh.endPdfReader();
  loaded(tags.at(-1)!);
  await refused;
  await settle();
  assert.equal(FakeWorker.made.length, before, "a worker was started after the screen had gone");
});

test("a start given up by an end does not undo the start after it: a screen asking meanwhile joins that one, and one worker is made", async () => {
  const fresh = (await import(`../src/web/pdfload.ts?joined=${Date.now()}`)) as typeof import("../src/web/pdfload");
  const before = FakeWorker.made.length;
  delete g.MoneyLensPdf;
  const first = fresh.pdfReader();
  const refused = assert.rejects(first, /no-pdf-reader/);
  fresh.endPdfReader();
  const second = fresh.pdfReader();
  // the script comes: the first start gives up, the second goes on and starts its worker
  loaded(tags.at(-1)!);
  await refused;
  await settle();
  // a third screen asks while the second's worker is coming up: it waits for that one
  const third = fresh.pdfReader();
  await settle();
  assert.equal(FakeWorker.made.length, before + 1, "two workers for one start");
  FakeWorker.made.at(-1)!.fire("message", { data: PDF_UP });
  assert.deepEqual(await Promise.all([second, third]), [lib, lib]);
  fresh.endPdfReader();
});

test("a scan has a worker of its own, one at a time: asked for the other, the one that is there or coming ends", async () => {
  const before = FakeWorker.made.length, made = (): FakeWorker[] => FakeWorker.made.slice(before), up = (): void => FakeWorker.made.at(-1)!.fire("message", { data: PDF_UP });
  const text = pdfReader();
  await settle();
  up();
  await text;
  const scan = pdfReader(true);
  assert.equal(made()[0]!.terminated, true);
  await settle();
  // (two screens at once: one worker, as for the other)
  const also = pdfReader(true);
  await settle();
  up();
  assert.deepEqual(await Promise.all([scan, also]), [lib, lib]);
  assert.deepEqual(made().map((worker) => worker.url), ["/assets/pdf-worker-BBBB2222.js", "/assets/pdf-scans-CCCC3333.js"]);
  assert.equal(lib.GlobalWorkerOptions.workerPort, made()[1]);
  // back to a PDF with text while the scan's is still there; and one asked for while the other is still coming up
  const next = pdfReader();
  const given = assert.rejects(next, /no-pdf-reader/);
  await settle();
  const last = pdfReader(true);
  await given;
  await settle();
  up();
  assert.equal(await last, lib);
  assert.deepEqual(made().map((worker) => [worker.url.slice(8, 17), worker.terminated]), [["pdf-worke", true], ["pdf-scans", true], ["pdf-worke", true], ["pdf-scans", false]]);
  endPdfReader();
});
