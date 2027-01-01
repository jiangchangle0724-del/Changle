/**
 * PDF.js for the app's page, loaded only when a PDF is chosen (it is larger than the rest of the app together).
 *
 * The page's policy lets scripts and workers come only from the page's own origin (`script-src 'self'`,
 * `worker-src 'self'`, src/server/worker.ts): PDF.js is a script of the app's own (`assets/pdf-<hash>.js`, which puts
 * itself on `globalThis.MoneyLensPdf`), and its worker another (`assets/pdf-worker-<hash>.js`), both built by
 * scripts/build-app.mjs, which also writes their names into the app's script. No blob, no data URL, nothing from
 * elsewhere. The parsing runs in the worker (IMP-4); a worker that ran past its time is ended (`end`), so that it does
 * not keep the next file waiting, and whatever it was still reading goes with it.
 */
import type { PdfLib } from "./pdf";

/** Put here by the build: the paths of PDF.js and of its worker, under /assets/; and of the worker for scans, which has what opens scanners' pictures in it too (web/app/pdfscans.ts). */
declare const PDF_SCRIPT: string;
declare const PDF_WORKER: string;
declare const PDF_SCANS: string;

/** What the worker says first, once it is up (the build adds it at the end of the worker's script). */
export const PDF_UP = "moneylens-reader-up";
/** How long a worker may take to come up before the page says it cannot read PDFs here. */
const UP_MS = 15_000;

type Pdfjs = PdfLib & { GlobalWorkerOptions: { workerPort: Worker | null } };
type Loaded = { lib: PdfLib; worker: Worker; scans: boolean };

let script: Promise<Pdfjs> | null = null;
let loaded: Loaded | null = null;

function pdfjs(): Promise<Pdfjs> {
  if (script) return script;
  script = new Promise<Pdfjs>((resolve, reject) => {
    const tag = document.createElement("script");
    tag.src = PDF_SCRIPT;
    tag.addEventListener("load", () => {
      const lib = (globalThis as { MoneyLensPdf?: Pdfjs }).MoneyLensPdf;
      if (lib) resolve(lib);
      else reject(new Error("no-pdf-reader"));
    });
    tag.addEventListener("error", () => reject(new Error("no-pdf-reader")));
    document.head.append(tag);
  });
  // (a script that failed to load may load next time: the network came back)
  script.catch(() => (script = null));
  return script;
}

/** A worker still coming up gives up with this: the screen that wanted it may go first. */
let giveUp: (() => void) | null = null;
/** The one start under way, which every caller meanwhile waits for (two would make two workers). */
let coming: { scans: boolean; lib: Promise<PdfLib> } | null = null;
/** How many times the reader was ended: a start begun before the latest end does not finish. */
let ends = 0;

/**
 * PDF.js with its worker up. Rejected when either cannot start here: the page then says it cannot read PDFs in this
 * browser. `scans`: with the worker for a scan. There is one worker at a time: asked for the other, the one there is ends.
 */
export function pdfReader(scans = false): Promise<PdfLib> {
  if (loaded?.scans === scans) return Promise.resolve(loaded.lib);
  if (loaded || (coming && coming.scans !== scans)) endPdfReader();
  if (!coming) {
    const mine = { scans, lib: start(ends, scans).finally(() => { if (coming === mine) coming = null; }) };
    coming = mine;
  }
  return coming.lib;
}

async function start(era: number, scans: boolean): Promise<PdfLib> {
  const lib = await pdfjs();
  // (the screen went while the script was loading: no worker is started for nobody)
  if (era !== ends) throw new Error("no-pdf-reader");
  const worker = await new Promise<Worker>((resolve, reject) => {
    let made: Worker;
    try {
      made = new Worker(scans ? PDF_SCANS : PDF_WORKER);
    } catch {
      return reject(new Error("no-pdf-reader"));
    }
    const fail = (): void => {
      clearTimeout(timer);
      made.removeEventListener("message", up);
      made.terminate();
      giveUp = null;
      reject(new Error("no-pdf-reader"));
    };
    const timer = setTimeout(fail, UP_MS);
    made.addEventListener("error", fail);
    const up = (event: MessageEvent): void => {
      if (event.data !== PDF_UP) return;
      clearTimeout(timer);
      made.removeEventListener("message", up);
      giveUp = null;
      resolve(made);
    };
    made.addEventListener("message", up);
    giveUp = fail;
  });
  lib.GlobalWorkerOptions.workerPort = worker;
  loaded = { lib, worker, scans };
  return lib;
}

/** Ends the worker, and with it whatever it was reading; a worker still coming up is ended too. The next PDF starts a new one. */
export function endPdfReader(): void {
  ends += 1;
  // (a start under way gives up; the next screen's is a new one, not that one: the review of the fixes, finding 5)
  coming = null;
  giveUp?.();
  if (!loaded) return;
  loaded.worker.terminate();
  (loaded.lib as Pdfjs).GlobalWorkerOptions.workerPort = null;
  loaded = null;
}
