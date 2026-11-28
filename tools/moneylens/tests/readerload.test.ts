// The readers in a worker of the page's own, with a clock (src/app/readerjob.ts, src/web/readerload.ts; the review of
// the import page, finding 3). The job the worker does is run here as it is; the browser's Worker is a stand-in that
// does the job on the next turn, or holds it, or fails. The browser check runs the real worker (scripts/check-app.ts).
import assert from "node:assert/strict";
import { mock, test } from "node:test";
import { readFile, readPages, reread, type Hints, type Reading } from "../src/app/importing";
import { answer, type Job } from "../src/app/readerjob";
import { makePdf } from "./pdfmake";
import { CARD_SUMMARY, CARD_TABLE } from "./pdfsamples";
import { bankV1, bytesOf } from "./samples";
import * as pdfjs from "pdfjs-dist/legacy/build/pdf.mjs";
import { pdfPages, type PdfLib } from "../src/web/pdf";

const BANK: Hints = { kind: "chequing", currency: "CAD", today: "2026-11-28" };
const CARD: Hints = { kind: "credit", currency: "CAD", today: "2026-11-28" };
const OPEN = "Date,Description,Amount\n10/01/2026,CAFE MAPLE,4.50\n10/02/2026,NORTH SHORE GROCER,82.17\n10/05/2026,PAYROLL MAPLE CO,2500.00\n";

test("the worker's job is the readers' own: a file, a PDF's pages, a file read again; and what the readers throw is a damaged file", async () => {
  // (through structured cloning, as the worker gets it and gives it back)
  const job = (j: Job): Reading => structuredClone(answer(structuredClone(j)));
  for (const bytes of [bytesOf(OPEN), bytesOf(bankV1()), makePdf([{ runs: CARD_SUMMARY }, { runs: CARD_TABLE }]), bytesOf("\x89PNG\r\n\x1a\n")]) assert.deepEqual(job({ op: "file", bytes, hints: BANK }), readFile(bytes, BANK));
  const first = readFile(bytesOf(OPEN), BANK);
  if (first.is !== "read" || !first.layout || first.text === undefined) return assert.fail("not read");
  const layout = { ...first.layout, dateStyle: "DMY" as const };
  assert.deepEqual(job({ op: "again", text: first.text, layout, hints: BANK }), reread(first.text, layout, BANK));
  const pages = await pdfPages(pdfjs as unknown as PdfLib, makePdf([{ runs: CARD_SUMMARY }, { runs: CARD_TABLE }]));
  assert.ok(pages.ok);
  if (!pages.ok) return;
  assert.deepEqual(job({ op: "pages", pages: pages.pages, hints: CARD }), readPages(pages.pages, CARD));
  // a job no reader takes, or one a reader throws on, is a damaged file, and the worker answers it
  assert.deepEqual(answer({ op: "file", bytes: null as unknown as Uint8Array, hints: BANK }), { is: "refused", why: "malformed" });
  assert.deepEqual(answer({ op: "other" } as unknown as Job), { is: "refused", why: "malformed" });
});

// ---- the loader, with a stand-in for the browser's Worker

type Listener = (event: { data?: unknown }) => void;
class FakeWorker {
  static made: FakeWorker[] = [];
  static refuse = false;
  /** What a worker does with a job: answers it on the next turn (as the readers do), or holds it. */
  static mode: "answer" | "hold" = "answer";
  private on = new Map<string, Set<Listener>>();
  terminated = false;
  sent: { id: number; job: Job }[] = [];
  constructor(readonly url: string) {
    if (FakeWorker.refuse) throw new Error("refused by the policy");
    FakeWorker.made.push(this);
  }
  addEventListener(type: string, listener: Listener): void {
    this.on.set(type, (this.on.get(type) ?? new Set()).add(listener));
  }
  fire(type: string, event: { data?: unknown } = {}): void {
    if (this.terminated) return;
    for (const listener of [...(this.on.get(type) ?? [])]) listener(event);
  }
  postMessage(message: { id: number; job: Job }): void {
    const copy = structuredClone(message);
    this.sent.push(copy);
    if (FakeWorker.mode === "answer") setImmediate(() => this.fire("message", { data: { id: copy.id, reading: answer(copy.job) } }));
  }
  terminate(): void {
    this.terminated = true;
  }
}
const g = globalThis as Record<string, unknown>;
g.Worker = FakeWorker;
g.READER_WORKER = "/assets/reader-CCCC3333.js";
const { readIn, endReader, READ_MS } = await import("../src/web/readerload");
const settle = (): Promise<void> => new Promise((resolve) => setImmediate(resolve));

test("one worker for a screen's readings, each answer to its own reading; ended with the screen, and the next file starts a new one", async () => {
  FakeWorker.mode = "answer";
  const [a, b] = await Promise.all([readIn({ op: "file", bytes: bytesOf(OPEN), hints: BANK }), readIn({ op: "file", bytes: bytesOf(bankV1()), hints: BANK })]);
  assert.equal(FakeWorker.made.length, 1);
  assert.equal(FakeWorker.made[0]!.url, "/assets/reader-CCCC3333.js");
  assert.deepEqual([a, b], [readFile(bytesOf(OPEN), BANK), readFile(bytesOf(bankV1()), BANK)]);
  endReader();
  assert.equal(FakeWorker.made[0]!.terminated, true);
  await readIn({ op: "file", bytes: bytesOf(OPEN), hints: BANK });
  assert.equal(FakeWorker.made.length, 2);
  endReader();
});

test("a reading past its time is given up: refused too-slow, its worker ended, and the next file gets a new worker", async () => {
  FakeWorker.mode = "hold";
  mock.timers.enable({ apis: ["setTimeout"] });
  try {
    const before = FakeWorker.made.length;
    const slow = readIn({ op: "file", bytes: bytesOf(OPEN), hints: BANK });
    // (a reading is sent on its turn: the next turn of the page's loop)
    await settle();
    const worker = FakeWorker.made.at(-1)!;
    assert.equal(FakeWorker.made.length, before + 1);
    mock.timers.tick(READ_MS - 1);
    assert.equal(worker.terminated, false);
    mock.timers.tick(1);
    assert.deepEqual(await slow, { is: "refused", why: "too-slow" });
    assert.equal(worker.terminated, true);
    // an answer that comes after is nobody's
    worker.fire("message", { data: { id: worker.sent[0]!.id, reading: { is: "pdf" } } });
    FakeWorker.mode = "answer";
    assert.deepEqual(await readIn({ op: "file", bytes: bytesOf(OPEN), hints: BANK }), readFile(bytesOf(OPEN), BANK));
    assert.equal(FakeWorker.made.length, before + 2);
    endReader();
  } finally {
    mock.timers.reset();
    FakeWorker.mode = "answer";
  }
});

test("a screen that goes while a file is being read: the worker is ended, and the reading is refused, not left waiting", async () => {
  FakeWorker.mode = "hold";
  try {
    const waiting = readIn({ op: "file", bytes: bytesOf(OPEN), hints: BANK });
    await settle();
    const worker = FakeWorker.made.at(-1)!;
    endReader();
    assert.equal(worker.terminated, true);
    assert.deepEqual(await waiting, { is: "refused", why: "no-reader" });
  } finally {
    FakeWorker.mode = "answer";
  }
});

test("a worker that cannot run, or cannot be made: what waits is refused no-reader, and the page goes on", async () => {
  FakeWorker.mode = "hold";
  try {
    const waiting = readIn({ op: "file", bytes: bytesOf(OPEN), hints: BANK });
    await settle();
    const worker = FakeWorker.made.at(-1)!;
    worker.fire("error");
    assert.deepEqual(await waiting, { is: "refused", why: "no-reader" });
    assert.equal(worker.terminated, true);
    FakeWorker.refuse = true;
    assert.deepEqual(await readIn({ op: "file", bytes: bytesOf(OPEN), hints: BANK }), { is: "refused", why: "no-reader" });
  } finally {
    FakeWorker.refuse = false;
    FakeWorker.mode = "answer";
  }
  assert.deepEqual(await readIn({ op: "file", bytes: bytesOf(OPEN), hints: BANK }), readFile(bytesOf(OPEN), BANK));
  endReader();
});

test("readings asked for at once take turns, each with its own clock: the first past its time does not take the second with it, and the screen's end refuses both", async () => {
  FakeWorker.mode = "hold";
  mock.timers.enable({ apis: ["setTimeout"] });
  try {
    const first = readIn({ op: "file", bytes: bytesOf(OPEN), hints: BANK });
    await settle();
    mock.timers.tick(20_000);
    const second = readIn({ op: "file", bytes: bytesOf(OPEN), hints: BANK });
    await settle();
    // the second waits its turn: nothing more is sent while the first is in the worker
    assert.equal(FakeWorker.made.at(-1)!.sent.length, 1);
    mock.timers.tick(10_000);
    assert.deepEqual(await first, { is: "refused", why: "too-slow" });
    await settle();
    // its turn: a new worker, and thirty seconds of its own
    const its = FakeWorker.made.at(-1)!;
    assert.deepEqual([its.terminated, its.sent.length], [false, 1]);
    mock.timers.tick(READ_MS - 1);
    assert.equal(its.terminated, false);
    mock.timers.tick(1);
    assert.deepEqual(await second, { is: "refused", why: "too-slow" });
    // the screen's end refuses what is under way and what waits its turn, and the next screen's readings are done
    const under = readIn({ op: "file", bytes: bytesOf(OPEN), hints: BANK });
    const queued = readIn({ op: "file", bytes: bytesOf(OPEN), hints: BANK });
    await settle();
    endReader();
    assert.deepEqual(await Promise.all([under, queued]), [{ is: "refused", why: "no-reader" }, { is: "refused", why: "no-reader" }]);
    FakeWorker.mode = "answer";
    assert.deepEqual(await readIn({ op: "file", bytes: bytesOf(OPEN), hints: BANK }), readFile(bytesOf(OPEN), BANK));
    endReader();
  } finally {
    mock.timers.reset();
    FakeWorker.mode = "answer";
  }
});

