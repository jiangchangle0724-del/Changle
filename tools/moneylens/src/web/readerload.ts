/**
 * The readers, in a worker of the page's own, with a clock (IMP-4; the review of the import page, finding 3).
 *
 * A file made to be slow keeps the worker busy, not the page: the screen answers, the fifteen minutes run, and a
 * reading past its time is given up and the worker ended with it, as a PDF's is (pdfload.ts). The readers' code is in
 * that worker's script alone (`assets/reader-<hash>.js`, built by scripts/build-app.mjs, which writes its name into
 * the app's script), loaded when a file is first read (UX-7). The page's policy lets workers come only from here
 * (`worker-src 'self'`). One worker at a time, ended with the screen (`endReader`).
 */
import type { Reading } from "../app/importing";
import type { Job } from "../app/readerjob";

/** Put here by the build: the path of the readers' worker, under /assets/. */
declare const READER_WORKER: string;
/** How long one reading may take: IMP-4's 30 seconds, as for a PDF. */
export const READ_MS = 30_000;

let worker: Worker | null = null;
let next = 0;
/** The readings sent and not yet answered, by number. */
const waiting = new Map<number, (reading: Reading) => void>();

function start(): Worker {
  const made = new Worker(READER_WORKER);
  made.addEventListener("message", (event: MessageEvent) => {
    const { id, reading } = event.data as { id: number; reading: Reading };
    const done = waiting.get(id);
    waiting.delete(id);
    done?.(reading);
  });
  // a worker that cannot run (its script refused, or not found) answers nothing: what waits is refused
  made.addEventListener("error", () => {
    if (worker === made) endReader();
  });
  return made;
}

/** Reads in the worker. "too-slow" past `ms`, the worker ended; "no-reader" where no worker can start or it was ended meanwhile. */
export function readIn(job: Job, ms = READ_MS): Promise<Reading> {
  return new Promise((resolve) => {
    let reader: Worker;
    try {
      reader = worker ??= start();
    } catch {
      return resolve({ is: "refused", why: "no-reader" });
    }
    const id = ++next;
    const timer = setTimeout(() => {
      waiting.delete(id);
      endReader();
      resolve({ is: "refused", why: "too-slow" });
    }, ms);
    waiting.set(id, (reading) => {
      clearTimeout(timer);
      resolve(reading);
    });
    reader.postMessage({ id, job });
  });
}

/** Ends the worker, and whatever it was reading: the screen went, or a reading ran past its time. The next file starts a new one. */
export function endReader(): void {
  worker?.terminate();
  worker = null;
  const left = [...waiting.values()];
  waiting.clear();
  for (const done of left) done({ is: "refused", why: "no-reader" });
}
