/**
 * The readers, in a worker of the page's own, with a clock (IMP-4; the review of the import page, finding 3).
 *
 * A file made to be slow keeps the worker busy, not the page: the screen answers, the fifteen minutes run, and a
 * reading past its time is given up and the worker ended with it, as a PDF's is (pdfload.ts). The readers' code is in
 * that worker's script alone (`assets/reader-<hash>.js`, built by scripts/build-app.mjs, which writes its name into
 * the app's script), loaded when a file is first read (UX-7). The page's policy lets workers come only from here
 * (`worker-src 'self'`). One worker at a time, ended with the screen (`endReader`).
 */
import type { Answer, Job } from "../app/readerjob";

/** Put here by the build: the path of the readers' worker, under /assets/. */
declare const READER_WORKER: string;
/** How long one reading may take: IMP-4's 30 seconds, as for a PDF. */
export const READ_MS = 30_000;

let worker: Worker | null = null;
let next = 0;
/** How many times the screen ended the readings: a reading asked for before the latest end is not done. */
let ends = 0;
/** One reading at a time, each with its own clock: a reading asked for while another is under way waits its turn. */
let line: Promise<unknown> = Promise.resolve();
/** The reading sent and not yet answered, by number. */
const waiting = new Map<number, (reading: Answer) => void>();

function start(): Worker {
  const made = new Worker(READER_WORKER);
  made.addEventListener("message", (event: MessageEvent) => {
    const { id, reading } = event.data as { id: number; reading: Answer };
    const done = waiting.get(id);
    waiting.delete(id);
    done?.(reading);
  });
  // a worker that cannot run (its script refused, or not found) answers nothing: the reading it has is refused
  made.addEventListener("error", () => {
    if (worker === made) stop("no-reader");
  });
  return made;
}

/** Ends the worker, and what it was reading, which is answered `why`. The next reading starts a new one. */
function stop(why: "no-reader" | "too-slow"): void {
  worker?.terminate();
  worker = null;
  const left = [...waiting.values()];
  waiting.clear();
  for (const done of left) done({ is: "refused", why });
}

/**
 * Reads in the worker, after any reading asked for before it (the review of the readers' worker, finding 1: each has
 * its own clock and its own fate). "too-slow" past `ms` from when it is sent, the worker ended; "no-reader" where no
 * worker can start, or the screen ended the readings meanwhile.
 */
export function readIn<J extends Job>(job: J, ms = READ_MS): Promise<Answer<J>> {
  const era = ends;
  const turn = line.then((): Promise<Answer> | Answer => (era === ends ? send(job, ms) : { is: "refused", why: "no-reader" }));
  line = turn.catch(() => undefined);
  // (each kind of job has its own kind of answer: readerjob.ts)
  return turn as Promise<Answer<J>>;
}

function send(job: Job, ms: number): Promise<Answer> {
  return new Promise((resolve) => {
    let reader: Worker;
    try {
      reader = worker ??= start();
    } catch {
      return resolve({ is: "refused", why: "no-reader" });
    }
    const id = ++next;
    const timer = setTimeout(() => stop("too-slow"), ms);
    waiting.set(id, (reading) => {
      clearTimeout(timer);
      resolve(reading);
    });
    reader.postMessage({ id, job });
  });
}

/** Ends the worker, and whatever it was reading or was to read: the screen went. The next file starts a new one. */
export function endReader(): void {
  ends += 1;
  stop("no-reader");
}
