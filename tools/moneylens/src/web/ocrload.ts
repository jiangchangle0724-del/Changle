/**
 * The reading of pictures, in a worker of the page's own (Steve, 24 December 2026): what the page needs of it.
 *
 * Reading what is written on a picture takes two small networks and what runs them, eleven megabytes in all, fetched
 * from this origin the first time a picture is chosen and kept by the browser after that. They are in a worker with
 * nothing else (`assets/ocr-<hash>.js`, web/app/ocr.ts), which is sent the picture's dots and answers with pieces of
 * text. No picture leaves the device. The worker is ended as soon as the pictures are read, since it holds a good deal
 * of memory, or with the screen.
 */
import type { Piece } from "../core/shots";
import type { Fall, Picture } from "../ocr/reader";

/** Put here by the build: the paths of the worker and of what it fetches, under /assets/, and how large those are. */
declare const OCR: { worker: string; wasm: string; find: string; read: string; sizes: [number, number, number] };

/** What the worker is told: what to fetch, then a picture at a time (`keep`: which of its rows' lines to read). */
export type OcrFiles = { files: { wasm: string; find: string; read: string }; sizes: readonly [number, number, number] };
export type ToOcr = OcrFiles | { id: number; picture: Picture; keep: readonly [number, number] };
export type FromOcr = { is: "fetching"; part: number } | { is: "up" } | { is: "leans"; id: number; fall: Fall } | { is: "reading"; id: number; part: number; piece?: Piece } | { is: "read"; id: number; pieces: Piece[] } | { is: "failed" };

/** Nothing heard for this long, and it is given up: a fetch that stands still, or a phone that cannot. */
export const QUIET_MS = 45_000;

export class NoReading extends Error {}

export type Ocr = {
  /** What is written on a picture's rows. `went`: how far along it is, from 0 to 1, and what was just read. `leans`: told how far the page on it does. */
  read(picture: Picture, keep: readonly [number, number], went: (part: number, piece?: Piece) => void, leans?: (fall: Fall) => void): Promise<Piece[]>;
  end(): void;
};

/** Starts the worker. `fetching`: how much of what it needs has come, from 0 to 1. Every promise is refused with `NoReading` once it cannot go on. */
export function startOcr(fetching: (part: number) => void): Ocr {
  const worker = new Worker(OCR.worker);
  let over = false, quiet: ReturnType<typeof setTimeout> | undefined, id = 0;
  let now: { id: number; went: (part: number, piece?: Piece) => void; leans?: ((fall: Fall) => void) | undefined; done: (pieces: Piece[]) => void } | null = null;
  const lost = new Set<(why: Error) => void>();
  const end = (): void => {
    over = true;
    clearTimeout(quiet);
    worker.terminate();
    for (const refuse of lost) refuse(new NoReading("the reading of pictures ended"));
    lost.clear();
  };
  /** (while it is waited for, something has to be heard from it now and then) */
  const listen = (): void => {
    clearTimeout(quiet);
    if (lost.size) quiet = setTimeout(end, QUIET_MS);
  };
  const waited = <T>(begin: (done: (value: T) => void) => void): Promise<T> => new Promise<T>((resolve, reject) => {
    if (over) return reject(new NoReading("the reading of pictures ended"));
    lost.add(reject);
    begin((value) => { lost.delete(reject); listen(); resolve(value); });
    listen();
  });
  let rise = (): void => undefined;
  worker.onerror = end;
  worker.onmessage = (event: MessageEvent) => {
    const said = event.data as FromOcr;
    listen();
    if (said.is === "fetching") fetching(said.part);
    else if (said.is === "up") rise();
    else if (said.is === "failed") end();
    else if (now?.id === said.id) said.is === "reading" ? now.went(said.part, said.piece) : said.is === "leans" ? now.leans?.(said.fall) : now.done(said.pieces);
  };
  const up = waited<void>((done) => {
    rise = () => done();
    worker.postMessage({ files: { wasm: OCR.wasm, find: OCR.find, read: OCR.read }, sizes: OCR.sizes } satisfies ToOcr);
  });
  up.catch(() => undefined);
  return {
    end,
    async read(picture, keep, went, leans) {
      await up;
      return waited<Piece[]>((done) => {
        now = { id: ++id, went, leans, done };
        worker.postMessage({ id, picture, keep } satisfies ToOcr, [picture.data.buffer as ArrayBuffer]);
      });
    },
  };
}
