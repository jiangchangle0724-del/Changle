// Pictures of a payment app's bill, chosen on this device and read on it (Steve, 24 December 2026): each is opened,
// what is written on it is read by the worker (src/web/ocrload.ts), and from all of them together come the payments
// (src/core/shots.ts), as a statement like any other. No picture is sent anywhere or kept: the page holds the chosen
// files while the statement is looked at, to show the part of a picture a line was read from.
import type { Reading } from "../../../src/app/importing";
import type { Day } from "../../../src/core/dates";
import type { ParsedLine } from "../../../src/core/model";
import { dayTaken, readShots, statementOf, type Bill, type Piece, type Shot, type Where } from "../../../src/core/shots";
import { slicesOf } from "../../../src/ocr/reader";
import { NoReading, startOcr, type Ocr } from "../../../src/web/ocrload";
import { todayHere } from "./common";

export const isPicture = (file: File): boolean => file.type.startsWith("image/") || /\.(?:png|jpe?g|webp|hei[cf])$/i.test(file.name);

/** What the preview says of a statement read from pictures, beside its lines. */
export type ShotNotes = Pick<Bill, "app" | "back" | "returned"> & { files: readonly File[]; where: Map<string, Where> };
/** By a statement's own list of lines, which stays the same list from the reading to the preview. */
export const notesOf = new WeakMap<readonly ParsedLine[], ShotNotes>();

/** How far the reading is: which picture, how much of what reads them has come (the first time), what is on it so far. */
export type Went = { n: number; of: number; part: number; fetching: number | null; picture: ImageBitmap | null; pieces: readonly Piece[]; found: number };

/** Wider than any phone's own screen: a larger picture is made smaller first. */
const WIDEST = 1440;
/** The day a moment falls on here. */
const dayAt = (time: number): Day => {
  const at = new Date(time);
  return `${at.getFullYear()}-${String(at.getMonth() + 1).padStart(2, "0")}-${String(at.getDate()).padStart(2, "0")}`;
};

/** A part of a picture's rows as dots. */
function dots(picture: ImageBitmap, width: number, from: number, to: number, scale: number): ImageData {
  const canvas = document.createElement("canvas"), height = to - from;
  canvas.width = width;
  canvas.height = height;
  const draw = canvas.getContext("2d", { willReadFrequently: true })!;
  // (a picture you can see through is on white, as it is shown)
  draw.fillStyle = "white";
  draw.fillRect(0, 0, width, height);
  draw.drawImage(picture, 0, from / scale, picture.width, height / scale, 0, 0, width, height);
  const { data } = draw.getImageData(0, 0, width, height);
  // (an iPhone counts a canvas against the page until it is let go of)
  canvas.width = canvas.height = 0;
  return { data, width, height } as ImageData;
}

/**
 * Reads the chosen pictures, one after the other, and answers as the reading of a file does: a statement for each app
 * there is a bill of, or why not. `here`: whether the screen still waits; once it does not, the answer is null. `stop`:
 * puts the worker away at once, in the middle of a picture.
 */
export function readPictures(files: readonly File[], here: () => boolean, went: (now: Went) => void): { done: Promise<Reading | null>; stop: () => void } {
  let ocr: Ocr | undefined;
  return { done: readAll(files, here, went, (started) => (ocr = started)), stop: () => ocr?.end() };
}

async function readAll(files: readonly File[], here: () => boolean, went: (now: Went) => void, started: (ocr: Ocr) => void): Promise<Reading | null> {
  const today = todayHere(), shots: Shot[] = [];
  let ocr: Ocr | undefined, fetching: number | null = 0, now: Went = { n: 1, of: files.length, part: 0, fetching, picture: null, pieces: [], found: 0 };
  const say = (next: Partial<Went>): void => { if (here()) went((now = { ...now, ...next })); };
  const count = (more: readonly Shot[]): number => { const read = readShots(more); return read.ok ? read.bills.reduce((n, bill) => n + bill.paid.length, 0) : 0; };
  try {
    for (const [i, file] of files.entries()) {
      let picture: ImageBitmap;
      try {
        picture = await createImageBitmap(file);
      } catch {
        return here() ? { is: "refused", why: "no-picture" } : null;
      }
      if (!here()) return null;
      const width = Math.min(WIDEST, picture.width), scale = width / picture.width, slices = slicesOf(width, Math.round(picture.height * scale)), pieces: Piece[] = [];
      // (nothing is fetched for a picture that cannot be opened)
      if (!ocr) started((ocr = startOcr((part) => { if (fetching !== null) say({ fetching: (fetching = part) }); })));
      const day = dayTaken({ name: file.name, lastModified: file.lastModified, bytes: new Uint8Array(await file.slice(0, 65_536).arrayBuffer()) }, today, dayAt);
      now.picture?.close();
      say({ n: i + 1, part: 0, picture, pieces: [] });
      for (const [s, { from, to, keep }] of slices.entries()) {
        const down = (p: Piece): Piece => ({ ...p, y: p.y + from / width, y1: p.y1 + from / width }), before = [...pieces], sofar: Piece[] = [];
        pieces.push(...(await ocr.read(dots(picture, width, from, to, scale), [keep[0] - from, keep[1] - from], (part, piece) => {
          fetching = null;
          if (piece) sofar.push(down(piece));
          say({ fetching, part: (s + part) / slices.length, pieces: [...before, ...sofar] });
        })).map(down));
        if (!here()) return null;
      }
      shots.push({ pieces, height: picture.height / picture.width, day });
      say({ part: 1, pieces, found: count(shots) });
    }
  } catch (error) {
    return here() ? { is: "refused", why: error instanceof NoReading ? "no-picture-reader" : "no-picture" } : null;
  } finally {
    ocr?.end();
    now.picture?.close();
  }
  const read = readShots(shots);
  if (!read.ok) return { is: "refused", why: read.why === "no-lines" ? "no-payments" : "not-a-bill" };
  return { is: "read", from: "shots", statements: read.bills.map((bill) => {
    const { statement, where } = statementOf(bill);
    notesOf.set(statement.lines, { app: bill.app, back: bill.back, returned: bill.returned, files, where });
    return statement;
  }) };
}
